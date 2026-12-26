using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    private sealed record DispatchStaff(long UserId, string EmployeeCode, string FullName,
        long AssignmentId, long ShiftId, string ShiftName, DateTime Start, DateTime End,
        HousekeepingFloorPairDto Pair, HousekeepingDispatchEvaluator.Job[] Jobs);
    private sealed record DispatchSnapshot(DateTime Now, string Zone, HousekeepingFloorPairDto[] Pairs,
        DispatchStaff[] Staff);
    private sealed record DispatchQueueRoom(CleaningDispatchRoomDto Room, long? FloorId, int Priority);
    private sealed record PersonalDispatchState(HousekeepingFloorPairDto[] Pairs, HousekeepingDispatchEvaluator.Job[] Jobs);

    // Match the attendance writers' transaction lock before taking the supply lock.
    private Task LockCleaningWorkday(CancellationToken ct) => db.Database.ExecuteSqlRawAsync(
        "DECLARE @r int; EXEC @r=sys.sp_getapplock @Resource=N'HotelOps.Workday',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000; IF @r<0 THROW 51410,'Workday lock unavailable.',1;", ct);

    private async Task RequireDispatchAuthority(long branchId, CancellationToken ct)
    {
        await RequireWorkMutation("CLEANING", branchId, ct);
        await access.RequireRolePermission("HOUSEKEEPING_SUPERVISOR", "CLEANING_ASSIGN", branchId, ct);
        await access.Require("CLEANING_VIEW", branchId, ct: ct);
    }

    private sealed record SupportDuty(long WorkId, long AssignmentId, string Floors);

    private async Task<SupportDuty[]> SupportDuties(long[] workIds, bool activeOnly, CancellationToken ct)
    {
        if (workIds.Length == 0) return [];
        var rows = await (from a in db.WorkAssignments.AsNoTracking()
            where workIds.Contains(a.WorkId) && a.IsCrossFloorSupport == true
                && (!activeOnly || a.AssignmentStatus == "ACTIVE")
            join day in db.WorkdayAssignments on a.WorkdayAssignmentId equals day.AssignmentId into days
            from duty in days.DefaultIfEmpty()
            select new {
                a.WorkId, a.AssignmentId,
                First = db.Locations.Where(l => l.BranchId == a.BranchId && l.LocationId == duty.FirstFloorLocationId)
                    .Select(l => l.Name).FirstOrDefault(),
                Second = db.Locations.Where(l => l.BranchId == a.BranchId && l.LocationId == duty.SecondFloorLocationId)
                    .Select(l => l.Name).FirstOrDefault()
            }).ToArrayAsync(ct);
        return rows.Select(row => new SupportDuty(row.WorkId, row.AssignmentId,
            row.First == null ? "Chưa rõ tầng phụ trách" : row.Second == null ? row.First : $"{row.First} – {row.Second}")).ToArray();
    }

    private sealed record DispatchJob(long UserId, long BranchId, long? DutyId, long RoomLocationId,
        string Status, HousekeepingDispatchEvaluator.Job Job);

    private async Task<DispatchJob[]> DispatchJobs(long[] ids, DateTime now, long? exceptWorkId, CancellationToken ct)
    {
        if (ids.Length == 0) return [];
        // Every active duty consumes time. Only the current assignment's intervals count after a transfer.
        var jobs = await (from a in db.WorkAssignments.AsNoTracking()
            join w in db.WorkItems on a.WorkId equals w.WorkId
            where ids.Contains(a.AssigneeUserId) && a.AssignmentStatus == "ACTIVE" && w.WorkId != exceptWorkId
                && (w.Kind == "CLEANING" || w.Kind == "REWORK") && w.CompletedAt == null
                && (w.Status == "ASSIGNED" || w.Status == "PENDING_ACCEPTANCE" || w.Status == "ACCEPTED" || w.Status == "IN_PROGRESS" || w.Status == "ON_HOLD")
            orderby a.AssignedAt, a.AssignmentId
            select new { a.AssigneeUserId, a.WorkdayAssignmentId, a.IsCrossFloorSupport,
                w.BranchId, w.WorkId, w.Status, w.PlannedStartAt, w.DueAt, w.ActualStartAt,
                RoomLocationId = db.Rooms.Where(r => r.RoomId == w.RoomId && r.BranchId == w.BranchId)
                    .Select(r => r.LocationId).FirstOrDefault(),
                Intervals = db.WorkIntervals.Where(i => i.AssignmentId == a.AssignmentId)
                    .Select(i => new { i.EffectiveStartedAt, i.EffectiveEndedAt }).ToArray() }).ToArrayAsync(ct);
        return jobs.Select(w => {
            var started = w.Status is "IN_PROGRESS" or "ON_HOLD" || w.Intervals.Length != 0;
            var worked = w.Intervals.Length == 0 ? now - w.ActualStartAt
                : TimeSpan.FromTicks(w.Intervals.Sum(i => ((i.EffectiveEndedAt ?? now) - i.EffectiveStartedAt).Ticks));
            var job = new HousekeepingDispatchEvaluator.Job(w.WorkId, started, w.PlannedStartAt, w.DueAt,
                w.IsCrossFloorSupport == true, Worked: worked);
            return new DispatchJob(w.AssigneeUserId, w.BranchId, w.WorkdayAssignmentId, w.RoomLocationId, w.Status, job);
        }).ToArray();
    }

    private async Task<Dictionary<long, CleaningWorkloadDto>> CleaningWorkloads(long branchId, long[] workIds, CancellationToken ct)
    {
        if (workIds.Length == 0) return [];
        var now = Now;
        var duties = await (from a in db.WorkAssignments.AsNoTracking()
            join day in db.WorkdayAssignments on a.WorkdayAssignmentId equals day.AssignmentId
            join shift in db.WorkdayShifts on day.ShiftId equals shift.ShiftId
            join branch in db.Branches on shift.BranchId equals branch.BranchId
            where workIds.Contains(a.WorkId) && a.AssignmentStatus == "ACTIVE" && a.BranchId == branchId
                && day.UserId == a.AssigneeUserId && shift.BranchId == branchId
            select new { a.WorkId, day.UserId, day.WorkDate, shift.EndMinute, branch.Timezone }).ToArrayAsync(ct);
        var jobs = await DispatchJobs(duties.Select(d => d.UserId).Distinct().ToArray(), now, null, ct);
        var workload = new Dictionary<long, CleaningWorkloadDto>();
        foreach (var staff in jobs.Where(j => j.BranchId == branchId).GroupBy(j => j.UserId))
        {
            var load = HousekeepingDispatchEvaluator.EvaluateLoad(now, staff.Select(j => j.Job));
            foreach (var duty in duties.Where(d => d.UserId == staff.Key))
            {
                var item = staff.SingleOrDefault(j => j.Job.WorkId == duty.WorkId);
                if (item == null) continue;
                var shiftEnd = ShiftExpiryService.Boundary(duty.WorkDate, duty.EndMinute, duty.Timezone);
                var forecast = HousekeepingDispatchEvaluator.Workload(now, shiftEnd, duty.UserId, load, item.Job);
                if (forecast != null) workload[duty.WorkId] = forecast;
            }
        }
        return workload;
    }

    private async Task<DispatchSnapshot> DispatchState(long branchId, long? exceptWorkId, CancellationToken ct, DateTime? at = null)
    {
        var now = at ?? Now;
        var zoneName = await db.Branches.AsNoTracking().Where(b => b.BranchId == branchId && b.IsActive)
            .Select(b => b.Timezone).SingleOrDefaultAsync(ct) ?? throw new ApiException(404, "BRANCH_NOT_FOUND");
        var zone = TimeZoneInfo.FindSystemTimeZoneById(zoneName);
        var date = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(now, zone));
        var previousDate = date.AddDays(-1);
        var pairs = await HousekeepingFloorPairs.Load(db, branchId, ct);
        var shifts = await (from a in db.WorkdayAssignments.AsNoTracking()
            join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
            join role in db.Roles on s.RoleId equals role.RoleId
            join u in db.Users on a.UserId equals u.UserId
            where s.BranchId == branchId && s.IsActive && role.IsActive && role.Code == "HK_STAFF"
                && (a.WorkDate == date || a.WorkDate == previousDate) && a.Status == "WORKING" && a.StartedAt != null && a.StartedAt <= now && a.EndedAt == null
                && u.AccountStatus == "ACTIVE" && u.EmploymentStatus == "ACTIVE" && u.DeletedAt == null
                && db.Departments.Any(d => d.DepartmentId == s.DepartmentId && d.BranchId == branchId && d.IsActive)
                && db.UserRoles.Any(ur => ur.UserId == u.UserId && ur.RoleId == role.RoleId && ur.BranchId == branchId
                    && ur.AssignedAt <= now && ur.RevokedAt == null && (ur.ExpiresAt == null || ur.ExpiresAt > now))
                && db.Memberships.Any(m => m.UserId == u.UserId && m.BranchId == branchId && m.Kind == "BRANCH_ACCESS"
                    && m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now))
                && db.Memberships.Any(m => m.UserId == u.UserId && m.BranchId == branchId && m.Kind == "EMPLOYMENT"
                    && m.DepartmentId == s.DepartmentId && m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now))
                && db.RolePermissions.Any(g => g.RoleId == role.RoleId && (g.DataScope == "ALL" || g.DataScope == "BRANCH" || g.DataScope == "OWN")
                    && db.Permissions.Any(p => p.PermissionId == g.PermissionId && p.Code == "CLEANING_VIEW" && p.IsActive))
                && db.RolePermissions.Any(g => g.RoleId == role.RoleId && (g.DataScope == "ALL" || g.DataScope == "BRANCH" || g.DataScope == "OWN")
                    && db.Permissions.Any(p => p.PermissionId == g.PermissionId && p.Code == "CLEANING_EXECUTE" && p.IsActive))
                && !db.UserRoles.Any(ur => ur.UserId == u.UserId && (ur.BranchId == null || ur.BranchId == branchId)
                    && ur.AssignedAt <= now && ur.RevokedAt == null && (ur.ExpiresAt == null || ur.ExpiresAt > now)
                    && db.Roles.Any(r => r.RoleId == ur.RoleId && r.IsActive && r.Code == "OWNER"))
            select new { a.AssignmentId, a.UserId, a.WorkDate, a.FirstFloorLocationId, a.SecondFloorLocationId,
                s.ShiftId, s.Name, s.StartMinute, s.EndMinute, u.EmployeeCode, u.FullName }).ToArrayAsync(ct);
        var live = shifts.Select(s => new { Row = s,
                Start = TimeZoneInfo.ConvertTimeToUtc(s.WorkDate.ToDateTime(TimeOnly.MinValue).AddMinutes(s.StartMinute), zone),
                End = TimeZoneInfo.ConvertTimeToUtc(s.WorkDate.ToDateTime(TimeOnly.MinValue).AddMinutes(s.EndMinute), zone) })
            .Where(s => s.Start <= now && now < s.End).ToArray();
        var ids = live.Select(s => s.Row.UserId).Distinct().ToArray();
        var loads = await DispatchJobs(ids, now, exceptWorkId, ct);
        var locations = await db.Locations.AsNoTracking().Where(l => l.BranchId == branchId).ToArrayAsync(ct);
        var staff = new List<DispatchStaff>();
        foreach (var s in live)
        {
            var pair = pairs.SingleOrDefault(p => p.FirstFloorLocationId == s.Row.FirstFloorLocationId && p.SecondFloorLocationId == s.Row.SecondFloorLocationId);
            // Legacy unknown floor scope and overlapping assignments are not actionable.
            if (pair == null || live.Count(x => x.Row.UserId == s.Row.UserId) != 1) continue;
            staff.Add(new(s.Row.UserId, s.Row.EmployeeCode, s.Row.FullName, s.Row.AssignmentId, s.Row.ShiftId,
                s.Row.Name, s.Start, s.End, pair, loads.Where(w => w.UserId == s.Row.UserId)
                    .Select(w => w.Job with {
                        IsCurrentLocalWork = !w.Job.IsCrossFloorSupport && w.DutyId == s.Row.AssignmentId
                            && w.BranchId == branchId && w.Status != "ON_HOLD"
                            && pair.Floors.Any(f => f.LocationId == HousekeepingFloorPairs.ResolveFloor(locations, w.RoomLocationId))
                    }).ToArray()));
        }
        return new(now, zoneName, pairs, staff.ToArray());
    }

    private async Task<DispatchQueueRoom[]> DispatchQueue(long branchId, CancellationToken ct, long? reassignedWorkId = null)
    {
        var rooms = await db.Rooms.AsNoTracking().Where(r => r.BranchId == branchId && r.IsActive).ToArrayAsync(ct);
        var cleaningTimes = await RoomCleaningTime.ForTypes(db, branchId, rooms.Select(r => r.RoomTypeId), ct);
        var locations = await db.Locations.AsNoTracking().Where(l => l.BranchId == branchId).ToArrayAsync(ct);
        var needing = await RoomsNeedingCleaning(branchId).Select(r => r.RoomId).ToArrayAsync(ct);
        var works = await db.WorkItems.AsNoTracking().Where(w => w.BranchId == branchId
            && (w.Kind == "CLEANING" || w.Kind == "REWORK") && !WorkRules.Terminal.Contains(w.Status)).ToArrayAsync(ct);
        var activeAssignments = await db.WorkAssignments.AsNoTracking().Where(a => a.BranchId == branchId && a.AssignmentStatus == "ACTIVE")
            .Select(a => a.WorkId).ToArrayAsync(ct);
        var openIssues = await CleaningWithOpenIssues(branchId).ToArrayAsync(ct);
        var afterRework = await CleaningAfterRework(branchId).ToArrayAsync(ct);
        var priorities = await db.ReferenceValues.AsNoTracking().Where(v => v.Kind == "PRIORITY").ToDictionaryAsync(v => v.ReferenceId, v => v.SortOrder, ct);
        var arrivals = await db.RoomEvents.AsNoTracking().Where(e => e.BranchId == branchId)
            .GroupBy(e => new { e.RoomId, e.TurnoverNo }).Select(g => new { g.Key.RoomId, g.Key.TurnoverNo, At = g.Max(e => e.OccurredAt) }).ToArrayAsync(ct);
        // A departure recorded by the PMS has no room event; its queue entry time comes from audit.
        var waiting = needing.Select(id => id.ToString()).ToArray();
        var departures = (await db.AuditLogs.AsNoTracking().Where(a => a.BranchId == branchId && a.ActorUserId == null
                && a.EntityType == PmsRoomChange.EntityType && PmsRoomChange.Departures.Contains(a.Action) && waiting.Contains(a.EntityKey))
            .Select(a => new { a.EntityKey, a.AfterJson, a.OccurredAt }).ToArrayAsync(ct))
            .Select(a => new { a.EntityKey, a.OccurredAt, PmsRoomChange.Read(a.AfterJson)?.TurnoverNo }).ToArray();
        var result = new List<DispatchQueueRoom>();
        foreach (var room in rooms)
        {
            var current = works.Where(w => w.RoomId == room.RoomId && w.TurnoverNo == room.TurnoverNo).ToArray();
            // Reassignment forecasts release this work from its assignee and queue exactly this room once.
            var work = current.FirstOrDefault(w => w.WorkId == reassignedWorkId)
                ?? current.FirstOrDefault(w => !activeAssignments.Contains(w.WorkId)
                && (w.Status == "PENDING_ASSIGNMENT" || w.Kind == "REWORK" && w.Status == "PENDING_ACCEPTANCE"));
            var parent = current.FirstOrDefault(w => w.Kind == "CLEANING" && w.Status == "REWORK_REQUIRED"
                && !openIssues.Contains(w.WorkId) && !afterRework.Contains(w.WorkId)
                && !current.Any(c => c.Kind == "REWORK" && c.Status != "PENDING_REINSPECTION"));
            if (work == null && parent == null && !needing.Contains(room.RoomId)) continue;
            var minutes = HousekeepingDispatchEvaluator.Duration(work?.PlannedStartAt, work?.DueAt);
            var arrival = work?.CreatedAt ?? parent?.CompletedAt ?? arrivals.FirstOrDefault(a => a.RoomId == room.RoomId && a.TurnoverNo == room.TurnoverNo)?.At
                ?? departures.Where(d => d.EntityKey == room.RoomId.ToString() && d.TurnoverNo == room.TurnoverNo).Select(d => (DateTime?)d.OccurredAt).Max()
                ?? room.CreatedAt;
            var floor = HousekeepingFloorPairs.ResolveFloor(locations, room.LocationId);
            result.Add(new(new(room.RoomId, room.Code, room.Code, work?.WorkId, work?.Kind ?? (parent == null ? "CLEANING" : "REWORK"),
                arrival, minutes ?? cleaningTimes[room.RoomTypeId], false, false, false, null, null, null, work?.ParentWorkId ?? parent?.WorkId), floor,
                (work?.PriorityId ?? parent?.PriorityId) is long priority && priorities.TryGetValue(priority, out var order) ? order : int.MaxValue));
        }
        return result.OrderBy(r => r.Priority).ThenBy(r => r.Room.QueueEnteredAt).ThenBy(r => r.Room.RoomId).ToArray();
    }

    private static CleaningDispatchCandidateDto Readiness(DispatchSnapshot snapshot, DispatchStaff staff,
        HousekeepingDispatchEvaluator.Load load, HousekeepingDispatchEvaluator.Projection? projection = null, bool support = false) =>
        new(staff.UserId, staff.EmployeeCode, staff.FullName, staff.AssignmentId, staff.ShiftId, staff.ShiftName,
            staff.Start, staff.End, staff.Pair, load.CurrentWorkId != null, load.CurrentWorkId, load.NextWorkId,
            projection?.StartAt ?? load.AvailableAt, projection?.EndAt,
            projection?.RemainingMinutes ?? (load.AvailableAt is DateTime available
                ? Math.Max(0, (HousekeepingDispatchEvaluator.Cutoff(staff.End) - available).TotalMinutes) : 0),
            support, load.Blocker, load.QueuedCount);

    private async Task<PersonalDispatchState> PersonalDispatch(long branchId, DispatchSnapshot snapshot, CancellationToken ct)
    {
        // Continuation belongs to the assigned employee even after attendance or the shift has ended.
        var assignments = await (from a in db.WorkAssignments.AsNoTracking()
            join w in db.WorkItems on a.WorkId equals w.WorkId
            where a.AssigneeUserId == actor.Id && a.BranchId == branchId && w.BranchId == branchId
                && a.AssignmentStatus == "ACTIVE" && (w.Kind == "CLEANING" || w.Kind == "REWORK") && w.CompletedAt == null
                && (w.Status == "ASSIGNED" || w.Status == "PENDING_ACCEPTANCE" || w.Status == "ACCEPTED" || w.Status == "IN_PROGRESS" || w.Status == "ON_HOLD")
            orderby a.AssignedAt, a.AssignmentId
            select new { a.WorkdayAssignmentId, w.WorkId, w.PlannedStartAt, w.DueAt,
                Started = w.Status == "IN_PROGRESS" || w.Status == "ON_HOLD"
                    || db.WorkIntervals.Any(i => i.AssignmentId == a.AssignmentId) }).ToArrayAsync(ct);
        var dutyIds = assignments.Where(a => a.WorkdayAssignmentId != null).Select(a => a.WorkdayAssignmentId!.Value).Distinct().ToArray();
        var duties = await (from a in db.WorkdayAssignments.AsNoTracking()
            join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
            where dutyIds.Contains(a.AssignmentId) && a.UserId == actor.Id && s.BranchId == branchId
            select new { a.FirstFloorLocationId, a.SecondFloorLocationId }).ToArrayAsync(ct);
        var floors = await db.Locations.AsNoTracking().Where(l => l.BranchId == branchId && l.Kind == "FLOOR")
            .Select(l => new HousekeepingFloorDto(l.LocationId, l.Name, l.FloorNumber)).ToDictionaryAsync(l => l.LocationId, ct);
        var pairs = snapshot.Staff.Where(s => s.UserId == actor.Id).Select(s => s.Pair).ToList();
        foreach (var duty in duties)
        {
            // Reconstruct only recorded IDs; changed floor order must not rewrite historical duty scope.
            if (duty.FirstFloorLocationId is not long first || !floors.TryGetValue(first, out var firstFloor)) continue;
            var recorded = new List<HousekeepingFloorDto> { firstFloor };
            if (duty.SecondFloorLocationId is long second)
            {
                if (!floors.TryGetValue(second, out var secondFloor)) continue;
                recorded.Add(secondFloor);
            }
            pairs.Add(new(string.Join("-", recorded.Select(f => f.LocationId)), string.Join(" – ", recorded.Select(f => f.Name)),
                first, duty.SecondFloorLocationId, recorded.ToArray()));
        }
        return new(pairs.DistinctBy(p => p.Key).ToArray(), assignments.Select(a => new HousekeepingDispatchEvaluator.Job(
            a.WorkId, a.Started, a.PlannedStartAt is DateTime start ? DateTime.SpecifyKind(start, DateTimeKind.Utc) : null,
            a.DueAt is DateTime due ? DateTime.SpecifyKind(due, DateTimeKind.Utc) : null)).ToArray());
    }

    private static CleaningDispatchBoardDto BuildDispatchBoard(DispatchSnapshot snapshot, DispatchQueueRoom[] queue,
        long? personalUserId, PersonalDispatchState? personal = null)
    {
        var groups = new List<CleaningDispatchGroupDto>();
        foreach (var pair in personal?.Pairs ?? snapshot.Pairs)
        {
            var staff = snapshot.Staff.Where(s => s.Pair.Key == pair.Key).ToArray();
            if (personalUserId != null && personal == null && !staff.Any(s => s.UserId == personalUserId)) continue;
            var rooms = queue.Where(r => pair.Floors.Any(f => f.LocationId == r.FloorId)).ToArray();
            var workers = staff.Select(s => new { Staff = s, Load = HousekeepingDispatchEvaluator.EvaluateLoad(snapshot.Now, s.Jobs) })
                .Where(x => x.Load.Blocker == null && x.Load.AvailableAt != null)
                .Select(x => new HousekeepingDispatchEvaluator.Worker(x.Staff.UserId, x.Load.AvailableAt!.Value, x.Staff.End));
            var forecast = HousekeepingDispatchEvaluator.ForecastQueue(snapshot.Now, workers,
                rooms.Select(r => new HousekeepingDispatchEvaluator.QueueJob(r.Room.RoomId, r.Room.DurationMinutes))).ToDictionary(f => f.Key);
            var waiting = rooms.Select(r => {
                var f = forecast[r.Room.RoomId]; var over = f.UserId == null;
                return r.Room with { OverCapacity = over, CanRequestAssistance = personalUserId == null,
                    Reason = over ? "CLEANING_PAIR_OVER_CAPACITY" : null,
                    ExpectedStartAt = f.StartAt, ExpectedEndAt = f.EndAt };
            }).ToArray();
            groups.Add(new(pair.Key, pair.Label, pair.FirstFloorLocationId, pair.SecondFloorLocationId,
                staff.Where(s => personalUserId == null || s.UserId == personalUserId)
                    .Select(s => Readiness(snapshot, s, HousekeepingDispatchEvaluator.EvaluateLoad(snapshot.Now, s.Jobs))).ToArray(),
                waiting, waiting.Count(r => r.OverCapacity)));
        }
        var own = snapshot.Staff.FirstOrDefault(s => s.UserId == personalUserId);
        var ownLoad = personal != null ? HousekeepingDispatchEvaluator.EvaluateLoad(snapshot.Now, personal.Jobs)
            : own == null ? null : HousekeepingDispatchEvaluator.EvaluateLoad(snapshot.Now, own.Jobs);
        var unmapped = personalUserId == null ? queue.Where(r => !snapshot.Pairs.Any(p => p.Floors.Any(f => f.LocationId == r.FloorId)))
            .Select(r => r.Room with { OverCapacity = true, Reason = "CLEANING_ROOM_FLOOR_UNKNOWN" }).ToArray() : [];
        return new(groups.ToArray(), false, snapshot.Now, snapshot.Zone, ownLoad?.CurrentWorkId, ownLoad?.NextWorkId, unmapped);
    }

    public async Task<CleaningDispatchBoardDto> CleaningDispatchBoard(long branchId, bool personal, CancellationToken ct)
    {
        if (personal)
        {
            await access.Require("CLEANING_VIEW", branchId, true, ct);
            Output.Require(await access.HasRole("HK_STAFF", branchId, ct), "HK_STAFF_REQUIRED", 403);
        }
        else await RequireDispatchAuthority(branchId, ct);
        var snapshot = await DispatchState(branchId, null, ct);
        var own = personal ? await PersonalDispatch(branchId, snapshot, ct) : null;
        return BuildDispatchBoard(snapshot, await DispatchQueue(branchId, ct), personal ? actor.Id : null, own);
    }

    private async Task ValidateDispatchContext(long branchId, long roomId, long? workId, long? parentWorkId, CancellationToken ct)
    {
        var room = await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r => r.RoomId == roomId && r.BranchId == branchId && r.IsActive, ct)
            ?? throw new ApiException(409, "ROOM_UNAVAILABLE");
        if (workId != null)
        {
            var work = await Load(workId.Value, "assign", ct);
            Output.Require(work.BranchId == branchId && work.RoomId == roomId && work.Kind is "CLEANING" or "REWORK", "WORK_SCOPE_MISMATCH", 403);
            Output.Require(parentWorkId == null || work.ParentWorkId == parentWorkId, "CLEANING_PARENT_REQUIRED");
            Output.Require(work.TurnoverNo == room.TurnoverNo, "ROOM_CYCLE_NO_LONGER_CURRENT");
            Output.Require(work.Status is "PENDING_ASSIGNMENT" or "ASSIGNED" or "PENDING_ACCEPTANCE" or "ACCEPTED" or "IN_PROGRESS" or "ON_HOLD", "ASSIGNMENT_NOT_ALLOWED");
        }
        else if (parentWorkId != null)
        {
            var parent = await Load(parentWorkId.Value, "read", ct);
            Output.Require(parent.BranchId == branchId && parent.RoomId == roomId && parent.TurnoverNo == room.TurnoverNo
                && parent.Kind == "CLEANING" && parent.Status == "REWORK_REQUIRED", "REWORK_REQUIRES_FAILED_INSPECTION");
            Output.Require(!await db.WorkItems.AnyAsync(w => w.ParentWorkId == parentWorkId && w.Kind == "REWORK" && !WorkRules.Terminal.Contains(w.Status)
                && !(w.Status == "PENDING_REINSPECTION" && db.WorkItems.Any(i => i.ParentWorkId == parentWorkId && i.Kind == "INSPECTION" && i.Status == "FAILED" && i.WorkId > w.WorkId && i.VerifiedAt >= w.CompletedAt)), ct), "HOUSEKEEPING_WORK_ALREADY_ACTIVE");
        }
        else Output.Require(await RoomsNeedingCleaning(branchId).AnyAsync(r => r.RoomId == roomId, ct), "ROOM_NO_LONGER_NEEDS_CLEANING");
    }

    public async Task<CleaningDispatchDto> CleaningDispatch(long branchId, long roomId, int? durationMinutes,
        CancellationToken ct, long? workId = null, long? parentWorkId = null, bool support = false)
    {
        await RequireDispatchAuthority(branchId, ct);
        await ValidateDispatchContext(branchId, roomId, workId, parentWorkId, ct);
        // Older clients send durationMinutes. Only the saved schedule or room type determines the projection.
        return await EvaluateDispatch(branchId, roomId, workId, support, ct);
    }

    private async Task<int> DispatchMinutes(long branchId, long roomId, long? workId, CancellationToken ct)
    {
        if (workId != null)
        {
            var work = await db.WorkItems.AsNoTracking()
                .Where(w => w.BranchId == branchId && w.RoomId == roomId && w.WorkId == workId)
                .Select(w => new { w.PlannedStartAt, w.DueAt }).SingleAsync(ct);
            if (HousekeepingDispatchEvaluator.Duration(work.PlannedStartAt, work.DueAt) is int saved)
                return saved;
        }
        var type = await db.Rooms.AsNoTracking()
            .Where(r => r.RoomId == roomId && r.BranchId == branchId && r.IsActive)
            .Select(r => (long?)r.RoomTypeId).SingleOrDefaultAsync(ct)
            ?? throw new ApiException(409, "ROOM_UNAVAILABLE");
        return await RoomCleaningTime.ForType(db, branchId, type, ct);
    }

    private async Task<CleaningDispatchDto> EvaluateDispatch(long branchId, long roomId,
        long? workId, bool support, CancellationToken ct, long? selectedUserId = null)
    {
        var durationMinutes = await DispatchMinutes(branchId, roomId, workId, ct);
        if (workId != null)
        {
            var started = await db.WorkAssignments.AsNoTracking().AnyAsync(a => a.WorkId == workId
                && a.BranchId == branchId && a.AssignmentStatus == "ACTIVE"
                && (db.WorkIntervals.Any(i => i.AssignmentId == a.AssignmentId)
                    || db.WorkItems.Any(w => w.WorkId == a.WorkId && (w.Status == "IN_PROGRESS" || w.Status == "ON_HOLD"))), ct);
            Output.Require(!started, "ASSIGNMENT_NOT_ALLOWED");
        }
        var snapshot = await DispatchState(branchId, workId, ct);
        var floorId = await HousekeepingFloorPairs.ResolveRoomFloor(db, branchId, roomId, ct);
        var pair = snapshot.Pairs.SingleOrDefault(p => p.Floors.Any(f => f.LocationId == floorId));
        var canSupport = pair != null;
        var reasons = new Dictionary<string, int>();
        var excluded = new List<ExcludedDispatchCandidateDto>();
        void Reject(string code, DispatchStaff? staff = null)
        {
            reasons[code] = reasons.GetValueOrDefault(code) + 1;
            if (staff != null && selectedUserId == null)
            {
                var message = DispatchReason(code);
                if (code == "CLEANING_UNFINISHED_OVERDUE" && staff.Jobs.Min(j => j.DueAt) is DateTime due)
                    message = $"Việc chưa xong đã trễ {Math.Ceiling((snapshot.Now - due).TotalMinutes)} phút. Cần xử lý trước khi giao thêm phòng.";
                excluded.Add(new(staff.UserId, staff.EmployeeCode, staff.FullName, code, message));
            }
        }
        var candidates = new List<CleaningDispatchCandidateDto>();
        if (pair == null) Reject("CLEANING_ROOM_FLOOR_UNKNOWN");
        else foreach (var staff in snapshot.Staff)
        {
            if (selectedUserId != null && staff.UserId != selectedUserId) continue;
            if (support ? staff.Pair.Key == pair.Key : staff.Pair.Key != pair.Key) continue;
            var load = support ? HousekeepingDispatchEvaluator.EvaluateSupportLoad(snapshot.Now, staff.Jobs)
                : HousekeepingDispatchEvaluator.EvaluateLoad(snapshot.Now, staff.Jobs);
            if (load.Blocker != null) { Reject(load.Blocker, staff); continue; }
            var projection = HousekeepingDispatchEvaluator.Project(snapshot.Now, staff.Start, staff.End, load.AvailableAt!.Value, durationMinutes);
            if (projection == null) { Reject("CLEANING_SHIFT_TIME_INSUFFICIENT", staff); continue; }
            candidates.Add(Readiness(snapshot, staff, load, projection, support));
        }
        if (candidates.Count == 0 && reasons.Count == 0) Reject("CLEANING_NO_ELIGIBLE_FLOOR_STAFF");
        var targetNumber = pair?.Floors.SingleOrDefault(f => f.LocationId == floorId)?.FloorNumber;
        return new(candidates.OrderBy(c => c.ExpectedEndAt).ThenBy(c => targetNumber == null ? int.MaxValue :
                c.FloorPair.Floors.Min(f => f.FloorNumber == null ? int.MaxValue : Math.Abs(f.FloorNumber.Value - targetNumber.Value)))
            .ThenBy(c => c.UserId).ToArray(), reasons.Select(r => new CleaningDispatchRejectionDto(r.Key, DispatchReason(r.Key), r.Value)).ToArray(),
            snapshot.Now, snapshot.Zone, false, canSupport, excluded.ToArray(), DurationMinutes: durationMinutes);
    }

    private async Task<CleaningDispatchCandidateDto> RequireDispatchAssignee(long userId, long branchId, long? roomId,
        long? workId, bool support, CancellationToken ct)
    {
        await RequireDispatchAuthority(branchId, ct);
        Output.Require(roomId != null, "CLEANING_ROOM_REQUIRED", 400);
        var result = await EvaluateDispatch(branchId, roomId!.Value, workId, support, ct, userId);
        return result.Candidates.SingleOrDefault(c => c.UserId == userId)
            ?? throw new ApiException(409, result.RejectionReasons.FirstOrDefault()?.Code ?? "CLEANING_ASSIGNEE_UNAVAILABLE");
    }

    private static string DispatchReason(string code) => code switch
    {
        "CLEANING_LEGACY_OVERLOAD" => "Nhân viên đang có nhiều việc chưa hoàn thành vượt giới hạn.",
        "CLEANING_UNFINISHED_OVERDUE" => "Công việc chưa hoàn thành đã quá hạn; chưa thể nhận thêm phòng.",
        "CLEANING_ESTIMATE_UNKNOWN" => "Công việc đang giao chưa có ước tính thời gian hợp lệ.",
        "CLEANING_SUPPORT_DUTY_MISMATCH" => "Nhân viên có việc tạm dừng hoặc ngoài phạm vi tầng của ca hiện tại.",
        "CLEANING_SHIFT_TIME_INSUFFICIENT" => $"Không đủ thời gian hoàn thành trước {HousekeepingDispatchEvaluator.ReturnBufferMinutes} phút trả đồ cuối ca.",
        "CLEANING_ROOM_FLOOR_UNKNOWN" => "Phòng chưa thuộc cặp tầng hợp lệ trong cấu trúc khách sạn.",
        "CLEANING_SUPPORT_ALREADY_ASSIGNED" => "Nhân viên đang có một công việc hỗ trợ chưa hoàn thành.",
        _ => "Chưa có nhân viên buồng phòng đủ quyền, đang trong ca và được phân cặp tầng phù hợp."
    };
}
