using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Xunit;
using static HotelOps.Compact.Tests.HousekeepingDispatchFixture;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class HousekeepingDispatchDatabaseTests
{
    [HousekeepingDispatchDatabaseFact]
    public async Task WorkdayRequiresCanonicalBranchFloorPairBeforeSavingDuty()
    {
        await using var f = await Open();
        var employee = await f.NewUser("HK_STAFF");
        await f.Login(f.Manager);
        var date = DateOnly.FromDateTime(f.Clock.Now);
        var version = Convert.ToBase64String(f.Shift.RowVersion);
        Assert.Equal("HOUSEKEEPING_FLOOR_ASSIGNMENTS_REQUIRED", (await Assert.ThrowsAsync<ApiException>(() =>
            f.Workday.Assign(new(f.Shift.ShiftId, employee, date, version, Guid.NewGuid()), Ct))).Code);
        Assert.Equal("HOUSEKEEPING_FLOOR_PAIR_INVALID", (await Assert.ThrowsAsync<ApiException>(() =>
            f.Workday.Assign(new(f.Shift.ShiftId, employee, date, version, Guid.NewGuid(), FirstFloorLocationId: f.Pairs[0].FirstFloorLocationId,
                SecondFloorLocationId: f.Pairs[1].FirstFloorLocationId), Ct))).Code);
        var foreign = await f.Db.Locations.FirstAsync(l => l.BranchId != f.Branch && l.Kind == "FLOOR" && l.IsActive, Ct);
        Assert.Equal("HOUSEKEEPING_FLOOR_PAIR_INVALID", (await Assert.ThrowsAsync<ApiException>(() =>
            f.Workday.Assign(new(f.Shift.ShiftId, employee, date, version, Guid.NewGuid(), FirstFloorLocationId: foreign.LocationId), Ct))).Code);
        Assert.False(await f.Db.WorkdayAssignments.AnyAsync(d => d.UserId == employee, Ct));
        await f.Workday.Assign(new(f.Shift.ShiftId, employee, date, version, Guid.NewGuid(), FirstFloorLocationId: f.Pairs[0].FirstFloorLocationId,
            SecondFloorLocationId: f.Pairs[0].SecondFloorLocationId, HoursAcknowledgement: await f.HoursToken(employee, f.Shift, date)), Ct);
        var duty = await f.Db.WorkdayAssignments.SingleAsync(d => d.UserId == employee, Ct);
        Assert.Equal(f.Pairs[0].FirstFloorLocationId, duty.FirstFloorLocationId);
        Assert.Equal(f.Pairs[0].SecondFloorLocationId, duty.SecondFloorLocationId);
        Assert.Equal("PLANNED", duty.Status);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task SqlSnapshotAt0715UsesCurrentFinish0725AndCutoff0745()
    {
        await using var f = await Open();
        var second = await f.NewUser("HK_STAFF");
        await f.AddDuty(second, f.Shift, f.Pairs[0]);
        f.Clock.Now = f.Clock.Now.Date.AddMinutes(f.Shift.EndMinute - 65);
        var work = await f.Create(await f.NewRoom());
        await f.Start(work);
        f.Clock.Now = f.Clock.Now.AddMinutes(20);
        var waiting = await f.NewRoom();
        var thirty = await f.Work.CleaningDispatch(f.Branch, waiting.RoomId, 20, Ct);
        Assert.Equal(30, thirty.DurationMinutes);
        Assert.Equal(f.Clock.Now, thirty.ServerNow);
        Assert.DoesNotContain(thirty.Candidates, c => c.UserId == f.Staff);
        Assert.Contains(thirty.Candidates, c => c.UserId == second && c.ExpectedStartAt == f.Clock.Now);
        await f.SetCleaningMinutes(20);
        var twenty = await f.Work.CleaningDispatch(f.Branch, waiting.RoomId, null, Ct);
        Assert.Equal(20, twenty.DurationMinutes);
        var candidate = Assert.Single(twenty.Candidates, c => c.UserId == f.Staff);
        Assert.Equal(f.Clock.Now.AddMinutes(10), candidate.ExpectedStartAt);
        Assert.Equal(f.Clock.Now.AddMinutes(30), candidate.ExpectedEndAt);
        var assigned = await f.Create(waiting, f.Staff);
        Assert.Equal(candidate.ExpectedStartAt, assigned.PlannedStartAt);
        Assert.Equal(candidate.ExpectedEndAt, assigned.DueAt);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task SupervisorSeesFullLoadThroughSearchAndCanTransferOnlyUnstartedRooms()
    {
        await using var f = await Open();
        var helper = await f.NewUser("HK_STAFF");
        await f.AddDuty(helper, f.Shift, f.Pairs[1]);
        var cutoff = f.Clock.Now.Date.AddMinutes(f.Shift.EndMinute - 15);
        f.Clock.Now = cutoff.AddMinutes(-70);
        var current = await f.Create(await f.NewRoom());
        var waiting = await f.NewRoom();
        await f.SetCleaningMinutes(20);
        var target = await f.Create(waiting);
        await f.Create(await f.NewRoom());
        await f.Create(await f.NewRoom(1), helper);

        async Task<CleaningWorkloadDto> LoadRoom(string roomCode)
        {
            var page = await f.Work.CleaningQueue(f.Branch, "all", 1, Ct, search: roomCode);
            var item = Assert.Single(JsonSerializer.SerializeToElement(page).GetProperty("items").EnumerateArray());
            return item.GetProperty("workload").Deserialize<CleaningWorkloadDto>()!;
        }

        Assert.False((await LoadRoom(waiting.Code)).OverCapacity);
        f.Clock.Now = f.Clock.Now.AddMinutes(5);
        await f.Start(current);
        f.Clock.Now = f.Clock.Now.AddMinutes(10);
        var load = await LoadRoom(waiting.Code);
        var offPage = JsonSerializer.SerializeToElement(await f.Work.CleaningQueue(f.Branch, "all", 2, Ct));
        Assert.Empty(offPage.GetProperty("items").EnumerateArray());
        var alert = Assert.Single(offPage.GetProperty("overloadAlerts").EnumerateArray());
        Assert.Equal(f.Staff, alert.GetProperty("workload").Deserialize<CleaningWorkloadDto>()!.AssigneeUserId);
        Assert.Equal(new CleaningWorkloadDto(f.Staff, 2, 60, 55, cutoff.AddMinutes(5), cutoff, true, true), load);
        var transfer = new ActionRequest(Convert.ToBase64String(current.RowVersion), Guid.NewGuid(),
            UserId: helper, IsCrossFloorSupport: true);
        var denied = await Assert.ThrowsAsync<ApiException>(() => f.Work.Act(current.WorkId, "assign", transfer, Ct));
        Assert.Equal("ASSIGNMENT_NOT_ALLOWED", denied.Code);
        var candidate = Assert.Single((await f.Work.CleaningDispatch(f.Branch, waiting.RoomId, null, Ct, target.WorkId, support: true)).Candidates);
        Assert.Equal(f.Clock.Now.AddMinutes(20), candidate.ExpectedStartAt);
        await f.Work.Act(target.WorkId, "assign", transfer with
            { RowVersion = Convert.ToBase64String(target.RowVersion), OperationKey = Guid.NewGuid() }, Ct);
        var reassigned = await LoadRoom(waiting.Code);
        var refreshed = JsonSerializer.SerializeToElement(await f.Work.CleaningQueue(f.Branch, "all", 1, Ct));
        Assert.Empty(refreshed.GetProperty("overloadAlerts").EnumerateArray());
        Assert.Equal(helper, reassigned.AssigneeUserId);
        Assert.False(reassigned.OverCapacity);
        Assert.Equal(40, reassigned.RemainingMinutes);
        Assert.Equal(2, reassigned.QueuedCount);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task ReassignmentAndCancellationReleaseSlotsUsingPersistedAssignments()
    {
        await using var f = await Open();
        var other = await f.NewUser("HK_STAFF"); await f.AddDuty(other, f.Shift, f.Pairs[0]);
        var work = await f.Create(await f.NewRoom());
        var firstAssignment = await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == work.WorkId, Ct);
        await f.Work.Act(work.WorkId, "assign", new(Convert.ToBase64String(work.RowVersion), Guid.NewGuid(), UserId: other, DurationMinutes: 20), Ct);
        Assert.Equal("REASSIGNED", firstAssignment.AssignmentStatus);
        Assert.NotNull(firstAssignment.EndedAt);
        var room = await f.NewRoom();
        var candidates = (await f.Work.CleaningDispatch(f.Branch, room.RoomId, 30, Ct)).Candidates;
        Assert.Equal(f.Clock.Now, Assert.Single(candidates, c => c.UserId == f.Staff).ExpectedStartAt);
        Assert.Equal(work.DueAt, Assert.Single(candidates, c => c.UserId == other).ExpectedStartAt);
        await f.Work.Act(work.WorkId, "cancel", new(Convert.ToBase64String(work.RowVersion), Guid.NewGuid(), Reason: "Dispatch test cancellation"), Ct);
        Assert.Equal("CANCELLED", work.Status);
        Assert.False(await f.Db.WorkAssignments.AnyAsync(a => a.WorkId == work.WorkId && a.AssignmentStatus == "ACTIVE", Ct));
        var result = await f.Work.CleaningDispatch(f.Branch, room.RoomId, 30, Ct);
        Assert.Equal(new[] { f.Staff, other }.Order(), result.Candidates.Select(c => c.UserId).Order());
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task DispatchPersistsScheduleAndShiftProvenanceAndRejectsDuplicateTurnover()
    {
        await using var f = await Open();
        var room = await f.NewRoom();
        await f.SetCleaningMinutes(25);
        var board = await f.Work.CleaningDispatchBoard(f.Branch, false, Ct);
        var waiting = Assert.Single(board.Groups.SelectMany(g => g.WaitingRooms));
        Assert.Equal(25, waiting.DurationMinutes);
        Assert.False(waiting.EstimatedDuration);
        var before = await f.Work.CleaningDispatch(f.Branch, room.RoomId, 20, Ct);
        Assert.Equal(25, before.DurationMinutes);
        var candidate = Assert.Single(before.Candidates);
        Assert.Equal(f.Staff, candidate.UserId);
        Assert.Equal(f.Clock.Now, candidate.ExpectedStartAt);
        Assert.Equal(f.Clock.Now.AddMinutes(25), candidate.ExpectedEndAt);
        Assert.Equal(waiting.ExpectedEndAt, candidate.ExpectedEndAt);
        var work = await f.Create(room, legacyDuration: 20);
        Assert.Equal(candidate.ExpectedStartAt, work.PlannedStartAt);
        Assert.Equal(candidate.ExpectedEndAt, work.DueAt);
        var assignment = await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == work.WorkId, Ct);
        Assert.Equal(f.Duty.AssignmentId, assignment.WorkdayAssignmentId);
        Assert.False(assignment.IsCrossFloorSupport);
        Assert.Equal(room.TurnoverNo, work.TurnoverNo);
        var denied = await Assert.ThrowsAsync<ApiException>(() => f.Create(room));
        Assert.Equal("ROOM_NO_LONGER_NEEDS_CLEANING", denied.Code);
        Assert.Equal(1, await f.Db.WorkItems.CountAsync(w => w.RoomId == room.RoomId && w.TurnoverNo == room.TurnoverNo, Ct));
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task AcceptedNextWorkAndThirdRoomShareSequentialQueue()
    {
        await using var f = await Open();
        var current = await f.Create(await f.NewRoom());
        await f.Start(current);
        await f.SetCleaningMinutes(20);
        var next = await f.Create(await f.NewRoom());
        Assert.Equal(current.DueAt, next.PlannedStartAt);
        Assert.Equal(current.DueAt!.Value.AddMinutes(20), next.DueAt);
        await f.Login(f.Staff);
        await f.Work.Act(next.WorkId, "accept", Action(next), Ct);
        await f.Login(f.Supervisor);
        await f.SetCleaningMinutes(30);
        var room = await f.NewRoom();
        var candidates = await f.Work.CleaningDispatch(f.Branch, room.RoomId, null, Ct);
        var available = Assert.Single(candidates.Candidates);
        Assert.Equal(next.DueAt, available.ExpectedStartAt);
        Assert.Equal(1, available.QueuedCount);
        var board = await f.Work.CleaningDispatchBoard(f.Branch, false, Ct);
        var waiting = Assert.Single(board.Groups.SelectMany(g => g.WaitingRooms));
        Assert.False(waiting.OverCapacity);
        Assert.True(waiting.CanRequestAssistance);
        Assert.Equal(next.DueAt, waiting.ExpectedStartAt);
        Assert.Equal(next.DueAt!.Value.AddMinutes(30), waiting.ExpectedEndAt);
        var third = await f.Create(room);
        Assert.Equal(waiting.ExpectedStartAt, third.PlannedStartAt);
        Assert.Equal(3, await f.Db.WorkAssignments.CountAsync(a => a.AssigneeUserId == f.Staff && a.AssignmentStatus == "ACTIVE", Ct));
        await f.Login(f.Staff);
        var error = await Assert.ThrowsAsync<ApiException>(() => f.Work.Act(third.WorkId, "start", Action(third), Ct));
        Assert.Equal("ACTIVE_WORK_IN_PROGRESS", error.Code);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task PendingInspectionDoesNotConsumeCleaningSlotAndHistoricalDeadlineIsUnchanged()
    {
        await using var f = await Open();
        var work = await f.Create(await f.NewRoom());
        var deadline = work.DueAt;
        // Seed a persisted completion snapshot; the material/photo completion workflow has its own V3 tests.
        work.Status = "PENDING_INSPECTION"; work.CompletedAt = f.Clock.Now;
        await f.Db.SaveChangesAsync(Ct);
        await f.SetCleaningMinutes(20);
        var room = await f.NewRoom();
        var result = await f.Work.CleaningDispatch(f.Branch, room.RoomId, null, Ct);
        var candidate = Assert.Single(result.Candidates);
        Assert.Null(candidate.CurrentWorkId); Assert.Null(candidate.NextWorkId);
        Assert.Equal(f.Clock.Now, candidate.ExpectedStartAt);
        await f.Create(room);
        Assert.Equal(deadline, (await f.Db.WorkItems.AsNoTracking().SingleAsync(w => w.WorkId == work.WorkId, Ct)).DueAt);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task WrongFloorAndForeignRoomAreRejectedAndPersonalBoardContainsOnlyOwnPairAndStaff()
    {
        await using var f = await Open();
        var other = await f.NewUser("HK_STAFF");
        await f.AddDuty(other, f.Shift, f.Pairs[1]);
        var ownRoom = await f.NewRoom(); var otherRoom = await f.NewRoom(1);
        var candidates = await f.Work.CleaningDispatch(f.Branch, ownRoom.RoomId, 30, Ct);
        Assert.Equal(f.Staff, Assert.Single(candidates.Candidates).UserId);
        await Assert.ThrowsAsync<ApiException>(() => f.Create(ownRoom, other));
        var foreignRoom = await f.Db.Rooms.FirstAsync(r => r.BranchId != f.Branch && r.IsActive, Ct);
        Assert.Equal("ROOM_UNAVAILABLE", (await Assert.ThrowsAsync<ApiException>(() => f.Work.CleaningDispatch(f.Branch, foreignRoom.RoomId, 30, Ct))).Code);
        await f.Login(f.Staff);
        var personal = await f.Work.CleaningDispatchBoard(f.Branch, true, Ct);
        var group = Assert.Single(personal.Groups);
        Assert.Equal(f.Pairs[0].Key, group.Key);
        Assert.Equal(f.Staff, Assert.Single(group.Staff).UserId);
        Assert.Equal(ownRoom.RoomId, Assert.Single(group.WaitingRooms).RoomId);
        Assert.DoesNotContain(personal.Groups.SelectMany(g => g.WaitingRooms), r => r.RoomId == otherRoom.RoomId);
        Assert.Empty(personal.UnmappedRooms);
        Assert.Equal(403, (await Assert.ThrowsAsync<ApiException>(() => f.Work.CleaningDispatchBoard(f.Branch, false, Ct))).Status);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task RevokedRoleExpiredMembershipAndInactiveAccountAreExcludedFromSqlCandidates()
    {
        await using var f = await Open();
        var room = await f.NewRoom();
        var revoked = await f.NewUser("HK_STAFF"); var expired = await f.NewUser("HK_STAFF"); var inactive = await f.NewUser("HK_STAFF");
        foreach (var user in new[] { revoked, expired, inactive }) await f.AddDuty(user, f.Shift, f.Pairs[0]);
        (await f.Db.UserRoles.SingleAsync(r => r.UserId == revoked, Ct)).RevokedAt = f.Clock.Now;
        (await f.Db.Memberships.SingleAsync(m => m.UserId == expired && m.Kind == "EMPLOYMENT", Ct)).ValidTo = f.Clock.Now;
        (await f.Db.Users.SingleAsync(u => u.UserId == inactive, Ct)).EmploymentStatus = "INACTIVE";
        await f.Db.SaveChangesAsync(Ct);
        Assert.Equal(f.Staff, Assert.Single((await f.Work.CleaningDispatch(f.Branch, room.RoomId, 20, Ct)).Candidates).UserId);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task FutureShiftDoesNotDispatchUntilStarted()
    {
        await using var f = await Open();
        var futureUser = await f.NewUser("HK_STAFF");
        await f.Login(f.Manager);
        var next = await f.NewShift("HK_STAFF", 480, 960, f.Shift.ShiftId);
        var date = DateOnly.FromDateTime(f.Clock.Now);
        await f.Workday.Assign(new(next.ShiftId, futureUser, date, Convert.ToBase64String(next.RowVersion), Guid.NewGuid(), FirstFloorLocationId: f.Pairs[0].FirstFloorLocationId, SecondFloorLocationId: f.Pairs[0].SecondFloorLocationId,
            HoursAcknowledgement: await f.HoursToken(futureUser, next, date)), Ct);
        await f.Login(f.Supervisor);
        var room = await f.NewRoom();
        Assert.DoesNotContain((await f.Work.CleaningDispatch(f.Branch, room.RoomId, 30, Ct)).Candidates, c => c.UserId == futureUser);
        Assert.Equal("PLANNED", (await f.Db.WorkdayAssignments.SingleAsync(d => d.UserId == futureUser, Ct)).Status);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task OverdueWorkBlocksNewAssignmentWithoutMovingItsDeadline()
    {
        await using var f = await Open();
        var current = await f.Create(await f.NewRoom()); await f.Start(current);
        var originalDue = current.DueAt;
        f.Clock.Now = originalDue!.Value.AddMinutes(1);
        var room = await f.NewRoom();
        var result = await f.Work.CleaningDispatch(f.Branch, room.RoomId, 20, Ct);
        Assert.Empty(result.Candidates);
        Assert.Contains(result.RejectionReasons, r => r.Code == "CLEANING_UNFINISHED_OVERDUE");
        Assert.Equal("CLEANING_UNFINISHED_OVERDUE", (await Assert.ThrowsAsync<ApiException>(() => f.Create(room))).Code);
        Assert.Equal(originalDue, (await f.Db.WorkItems.AsNoTracking().SingleAsync(w => w.WorkId == current.WorkId, Ct)).DueAt);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task ManualAssistanceAllowsAvailableLocalPairAndPersistsOriginalDuty()
    {
        await using var f = await Open();
        var helper = await f.NewUser("HK_STAFF"); var helperDuty = await f.AddDuty(helper, f.Shift, f.Pairs[1]);
        var room = await f.NewRoom();
        var manual = await f.Work.CleaningDispatch(f.Branch, room.RoomId, 30, Ct, support: true);
        Assert.True(manual.CanRequestAssistance);
        Assert.Equal(helper, Assert.Single(manual.Candidates).UserId);
        // One room takes 30 minutes; at 07:15 one can fit before 07:45, the second cannot.
        f.Clock.Now = f.Clock.Now.Date.AddMinutes(f.Shift.EndMinute - 45);
        var second = await f.NewRoom();
        var board = await f.Work.CleaningDispatchBoard(f.Branch, false, Ct);
        var over = Assert.Single(board.Groups[0].WaitingRooms, r => r.OverCapacity);
        Assert.Equal(second.RoomId, over.RoomId); Assert.True(over.CanRequestAssistance); Assert.False(board.OverlapActive);
        var support = Assert.Single((await f.Work.CleaningDispatch(f.Branch, second.RoomId, 30, Ct, support: true)).Candidates);
        Assert.Equal(helper, support.UserId);
        var work = await f.Create(second, helper, support: true);
        var assignment = await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == work.WorkId, Ct);
        Assert.True(assignment.IsCrossFloorSupport); Assert.Equal(helperDuty.AssignmentId, assignment.WorkdayAssignmentId);
        Assert.Equal(f.Pairs[1].FirstFloorLocationId, helperDuty.FirstFloorLocationId);
        Assert.Equal(f.Clock.Now.AddMinutes(30), work.DueAt);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task PlannedLaterDutyDoesNotTriggerAnOverlapRule()
    {
        await using var f = await Open();
        var helper = await f.NewUser("HK_STAFF"); await f.AddDuty(helper, f.Shift, f.Pairs[1]);
        await f.Login(f.Manager);
        var next = await f.NewShift("HK_STAFF", 480, 960, f.Shift.ShiftId);
        var later = await f.NewUser("HK_STAFF"); await f.AddDuty(later, next, f.Pairs[1], working: false);
        await f.Login(f.Supervisor);
        f.Clock.Now = f.Clock.Now.Date.AddMinutes(f.Shift.EndMinute - 45);
        await f.NewRoom(); var room = await f.NewRoom();
        var board = await f.Work.CleaningDispatchBoard(f.Branch, false, Ct);
        Assert.False(board.OverlapActive);
        Assert.Contains(board.Groups.SelectMany(g => g.WaitingRooms), r => r.OverCapacity && r.CanRequestAssistance);
        var result = await f.Work.CleaningDispatch(f.Branch, room.RoomId, 30, Ct, support: true);
        Assert.True(result.CanRequestAssistance);
        Assert.Equal(helper, Assert.Single(result.Candidates).UserId);
        await f.Create(room, helper, support: true);
    }
}
