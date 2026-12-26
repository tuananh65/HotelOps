using System.Text.Json;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    // Acquire the same locks as manual dispatch before the first serializable room read.
    internal async Task LockDeparture(CancellationToken ct)
    {
        await LockCleaningWorkday(ct);
        await StaffSupplyService.Lock(db, ct);
    }

    internal async Task QueueDepartureCleaning(Room room, Guid departureKey, long? receptionist, CancellationToken ct)
    {
        if (!await RoomsNeedingCleaning(room.BranchId).AnyAsync(r => r.RoomId == room.RoomId, ct)) return;
        await QueueFloorCleaning(room, departureKey, receptionist, ct);
    }

    private async Task<DispatchStaff?> FloorCleaner(Room room, DateTime at, CancellationToken ct)
    {
        var floor = await HousekeepingFloorPairs.ResolveRoomFloor(db, room.BranchId, room.RoomId, ct);
        if (floor == null) return null;

        DispatchSnapshot snapshot;
        try
        {
            snapshot = await DispatchState(room.BranchId, null, ct, at);
        }
        catch (ApiException error) when (error.Code is "HOUSEKEEPING_FLOORS_UNAVAILABLE" or "HOUSEKEEPING_FLOOR_ORDER_INVALID")
        {
            // Leave the dirty room in the unassigned queue when no reliable duty can be resolved.
            return null;
        }

        // On older overlapping schedules, keep responsibility with the earlier shift until it ends.
        // Workload determines the estimate, never whether a floor owner receives their room.
        return snapshot.Staff.Where(s => s.Pair.Floors.Any(f => f.LocationId == floor))
            .OrderBy(s => s.Start)
            .ThenBy(s => HousekeepingDispatchEvaluator.EvaluateLoad(snapshot.Now, s.Jobs).AvailableAt ?? DateTime.MaxValue)
            .ThenBy(s => s.AssignmentId).FirstOrDefault();
    }

    private async Task QueueFloorCleaning(Room room, Guid operationKey, long? initiatedBy, CancellationToken ct,
        WorkItem? issue = null, WorkItem? parent = null)
    {
        var at = issue?.VerifiedAt ?? Now;
        var owner = await FloorCleaner(room, at, ct);
        if (owner == null && issue == null) return;
        var duty = owner == null ? null : await (from day in db.WorkdayAssignments.AsNoTracking()
            join shift in db.WorkdayShifts on day.ShiftId equals shift.ShiftId
            where day.AssignmentId == owner.AssignmentId && shift.BranchId == room.BranchId
            select new { day.CreatedBy, shift.DepartmentId }).SingleAsync(ct);
        // As with scheduled work, the duty creator supplies required user FKs for a system source.
        // PMS audits retain a null actor, independently of the signed-in HTTP principal.
        var creator = initiatedBy ?? duty!.CreatedBy;
        var kind = parent == null ? "CLEANING" : "REWORK";
        var reason = issue == null ? "Tự động giao theo tầng khi khách trả phòng" : "Trưởng bảo trì yêu cầu dọn lại phòng sau sửa chữa";
        var work = new WorkItem
        {
            BranchId = room.BranchId, RoomId = room.RoomId, TurnoverNo = room.TurnoverNo,
            DepartmentId = duty?.DepartmentId ?? parent?.DepartmentId, WorkNo = Guid.NewGuid().ToString("N"),
            Kind = kind, ParentWorkId = parent?.WorkId, Status = WorkRules.Initial(kind),
            Title = issue == null ? $"Dọn phòng {room.Code}" : $"Dọn lại phòng {room.Code} sau bảo trì",
            CreatedBy = creator, CreatedAt = at
        };
        if (owner != null)
        {
            var load = HousekeepingDispatchEvaluator.EvaluateLoad(at, owner.Jobs);
            var duration = await RoomCleaningTime.ForType(db, room.BranchId, room.RoomTypeId, ct);
            var start = load.AvailableAt ?? at.AddMinutes(HousekeepingDispatchEvaluator.DefaultDurationMinutes * owner.Jobs.Length);
            work.PlannedStartAt = start;
            work.DueAt = start.AddMinutes(duration);
        }
        db.WorkItems.Add(work);
        await db.SaveChangesAsync(ct);
        if (parent == null) room.CurrentCleaningWorkId = work.WorkId;
        if (issue != null)
        {
            db.WorkLinks.Add(new WorkLink { BranchId = room.BranchId, SourceWorkId = work.WorkId,
                TargetWorkId = issue.WorkId, Relation = "SOURCE", CreatedBy = creator, CreatedAt = at });
            Event(work, "CREATED", operationKey, reason, null);
        }
        if (owner == null)
        {
            await notifications.ForPermission(room.BranchId, "CLEANING_ASSIGN", "CLEANING_ASSIGNMENT_REQUIRED",
                $"{work.Title} · Chưa có người trực đúng tầng, cần phân công", work.WorkId, null, Guid.NewGuid(), ct);
            return;
        }

        var source = issue != null ? "MAINTENANCE" : initiatedBy == null ? PmsRoomChange.SourceCode : "RECEPTION";
        var dispatch = JsonSerializer.Serialize(new
        {
            source, departureKey = issue == null ? operationKey : (Guid?)null, issueId = issue?.WorkId,
            room.RoomId, room.TurnoverNo, work.PlannedStartAt, work.DueAt,
            assigneeUserId = owner.UserId, WorkdayAssignmentId = owner.AssignmentId, IsCrossFloorSupport = false
        });
        var assignmentKey = Guid.NewGuid();
        if (issue == null) RecordEvent("CREATED", Guid.NewGuid(), null);
        var initial = work.Status;
        work.Status = kind == "CLEANING" ? "ASSIGNED" : "PENDING_ACCEPTANCE";
        db.WorkAssignments.Add(new WorkAssignment
        {
            WorkId = work.WorkId, BranchId = room.BranchId, AssigneeUserId = owner.UserId,
            WorkdayAssignmentId = owner.AssignmentId, IsCrossFloorSupport = false,
            AssignedBy = creator, AssignedAt = at, AssignmentStatus = "ACTIVE", Reason = reason
        });
        RecordAudit("CLEANING_DISPATCH", assignmentKey, dispatch);
        RecordEvent("ASSIGN", assignmentKey, initial);
        notifications.Add(room.BranchId, owner.UserId, "WORK_ASSIGNED",
            issue == null ? $"{work.Title} sau khi khách rời phòng" : work.Title, work.WorkId, null, assignmentKey, ack: true);

        void RecordEvent(string type, Guid key, string? from)
        {
            if (initiatedBy != null)
            {
                Event(work, type, key, reason, from);
                return;
            }
            db.WorkEvents.Add(new WorkEvent
            {
                BranchId = work.BranchId, WorkId = work.WorkId, ActorUserId = creator, EventType = type,
                OperationKey = key, FromStatus = from, ToStatus = work.Status, Reason = reason,
                OccurredAt = at, ProgressPercent = work.ProgressPercent, SnapshotJson = dispatch
            });
            RecordAudit(type, key, JsonSerializer.Serialize(new { work.Status, reason, source, departureKey = operationKey }));
        }

        void RecordAudit(string action, Guid key, string afterJson) => db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = initiatedBy, BranchId = work.BranchId, EntityType = "Work", EntityKey = work.WorkId.ToString(),
            Action = action, OperationKey = key, AfterJson = afterJson, OccurredAt = at
        });
    }
}
