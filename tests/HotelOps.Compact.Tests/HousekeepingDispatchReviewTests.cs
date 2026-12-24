using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Xunit;
using static HotelOps.Compact.Tests.HousekeepingDispatchFixture;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class HousekeepingDispatchReviewTests
{
    private static ActionRequest Reassign(WorkItem work, long helper, int? legacyDuration = null) =>
        new(Convert.ToBase64String(work.RowVersion), Guid.NewGuid(), UserId: helper,
            DurationMinutes: legacyDuration, IsCrossFloorSupport: true);

    private static async Task<(WorkItem Current, WorkItem Target, long Helper, WorkdayAssignment Duty)> OverloadedReassignment(HousekeepingDispatchFixture f)
    {
        var helper = await f.NewUser("HK_STAFF");
        var duty = await f.AddDuty(helper, f.Shift, f.Pairs[1]);
        var current = await f.Create(await f.NewRoom());
        await f.Start(current);
        var target = await f.Create(await f.NewRoom());
        f.Clock.Now = current.DueAt!.Value.AddMinutes(1);
        return (current, target, helper, duty);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task SupportReassignmentKeepsSavedDurationAfterTypeChangeAndPersistsNewProvenance()
    {
        await using var f = await Open();
        var seed = await OverloadedReassignment(f);
        var original = await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == seed.Target.WorkId, Ct);
        var currentDue = seed.Current.DueAt;
        await f.SetCleaningMinutes(20);
        var result = await f.Work.CleaningDispatch(f.Branch, seed.Target.RoomId!.Value, 25, Ct, seed.Target.WorkId, support: true);
        Assert.Equal(30, result.DurationMinutes);
        Assert.True(result.CanRequestAssistance);
        var candidate = Assert.Single(result.Candidates);
        Assert.Equal(seed.Helper, candidate.UserId);
        Assert.Equal(f.Clock.Now, candidate.ExpectedStartAt);
        Assert.Equal(f.Clock.Now.AddMinutes(30), candidate.ExpectedEndAt);
        await f.Work.Act(seed.Target.WorkId, "assign", Reassign(seed.Target, seed.Helper, 25), Ct);
        Assert.Equal("REASSIGNED", original.AssignmentStatus);
        Assert.Equal(f.Duty.AssignmentId, original.WorkdayAssignmentId);
        var assigned = await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == seed.Target.WorkId && a.AssignmentStatus == "ACTIVE", Ct);
        Assert.Equal(seed.Helper, assigned.AssigneeUserId);
        Assert.Equal(seed.Duty.AssignmentId, assigned.WorkdayAssignmentId);
        Assert.True(assigned.IsCrossFloorSupport);
        var persisted = await f.Db.WorkItems.AsNoTracking().SingleAsync(w => w.WorkId == seed.Target.WorkId, Ct);
        Assert.Equal(candidate.ExpectedStartAt, persisted.PlannedStartAt);
        Assert.Equal(candidate.ExpectedEndAt, persisted.DueAt);
        Assert.Equal(currentDue, seed.Current.DueAt);
        Assert.Empty((await f.Work.CleaningDispatchBoard(f.Branch, false, Ct)).Groups.SelectMany(g => g.WaitingRooms));
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task ReassignmentSupportIsIndependentOfScheduledNextShift()
    {
        await using var f = await Open();
        var seed = await OverloadedReassignment(f);
        await f.Login(f.Manager);
        var later = await f.NewShift("HK_STAFF", 480, 960, f.Shift.ShiftId);
        await f.AddDuty(await f.NewUser("HK_STAFF"), later, f.Pairs[1], working: false);
        f.Clock.Now = f.Clock.Now.Date.AddMinutes(f.Shift.EndMinute - 45);
        await f.Login(f.Supervisor);
        var result = await f.Work.CleaningDispatch(f.Branch, seed.Target.RoomId!.Value, 30, Ct, seed.Target.WorkId, support: true);
        Assert.False(result.OverlapActive);
        Assert.True(result.CanRequestAssistance);
        Assert.Equal(seed.Helper, Assert.Single(result.Candidates).UserId);
        await f.Work.Act(seed.Target.WorkId, "assign", Reassign(seed.Target, seed.Helper), Ct);
        Assert.Equal(seed.Helper, (await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == seed.Target.WorkId && a.AssignmentStatus == "ACTIVE", Ct)).AssigneeUserId);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task ManualSupportReassignmentRemainsAllowedAfterOriginalPairBecomesAvailable()
    {
        await using var f = await Open();
        var seed = await OverloadedReassignment(f);
        Assert.Single((await f.Work.CleaningDispatch(f.Branch, seed.Target.RoomId!.Value, 30, Ct, seed.Target.WorkId, support: true)).Candidates);
        var request = Reassign(seed.Target, seed.Helper);
        await f.Work.Act(seed.Current.WorkId, "cancel", new(Convert.ToBase64String(seed.Current.RowVersion), Guid.NewGuid(),
            Reason: "Release original pair for stale dispatch regression"), Ct);
        await f.Work.Act(seed.Target.WorkId, "assign", request, Ct);
        Assert.Equal(f.Clock.Now, seed.Target.PlannedStartAt);
        Assert.Equal(f.Clock.Now.AddMinutes(30), seed.Target.DueAt);
        Assert.Equal(seed.Helper, (await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == seed.Target.WorkId && a.AssignmentStatus == "ACTIVE", Ct)).AssigneeUserId);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task ReassignmentForecastUsesSavedDurationAndCountsTargetExactlyOnce()
    {
        await using var f = await Open();
        await f.Login(f.Manager);
        var helper = await f.NewUser("HK_STAFF");
        await f.AddDuty(helper, f.Shift, f.Pairs[1]);
        f.Clock.Now = f.Clock.Now.Date.AddMinutes(f.Shift.EndMinute - 70);
        await f.Login(f.Supervisor);
        var current = await f.Create(await f.NewRoom());
        await f.Start(current);
        await f.SetCleaningMinutes(25);
        var target = await f.Create(await f.NewRoom());
        await f.SetCleaningMinutes(30);
        // The original pair is busy until 07:20 while the helper is free. Both shifts end at 08:00.
        f.Clock.Now = f.Clock.Now.AddMinutes(5);
        foreach (var legacyDuration in new int?[] { null, 20, 25, 30 })
        {
            var forecast = await f.Work.CleaningDispatch(f.Branch, target.RoomId!.Value, legacyDuration, Ct, target.WorkId);
            Assert.Equal(25, forecast.DurationMinutes);
            var ordinary = Assert.Single(forecast.Candidates);
            Assert.Equal(f.Staff, ordinary.UserId);
            Assert.Equal(current.DueAt, ordinary.ExpectedStartAt);
            Assert.Equal(current.DueAt!.Value.AddMinutes(25), ordinary.ExpectedEndAt);
            var support = await f.Work.CleaningDispatch(f.Branch, target.RoomId.Value, legacyDuration, Ct, target.WorkId, support: true);
            Assert.Equal(25, support.DurationMinutes);
            Assert.True(support.CanRequestAssistance);
            var candidate = Assert.Single(support.Candidates);
            Assert.Equal(helper, candidate.UserId);
            Assert.Equal(f.Clock.Now.AddMinutes(25), candidate.ExpectedEndAt);
        }
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task ReassignmentRetainsQueueArrivalAndDoesNotRequeueOtherAssignments()
    {
        await using var f = await Open();
        f.Clock.Now = f.Clock.Now.Date.AddMinutes(f.Shift.EndMinute - 46);
        var target = await f.Create(await f.NewRoom());
        f.Clock.Now = f.Clock.Now.AddSeconds(1);
        await f.NewRoom();
        f.Clock.Now = f.Clock.Now.Date.AddMinutes(f.Shift.EndMinute - 45);
        var forecast = await f.Work.CleaningDispatch(f.Branch, target.RoomId!.Value, 30, Ct, target.WorkId, support: true);
        // Manual support is available independently of queue forecast; no other-floor staff exists here.
        Assert.True(forecast.CanRequestAssistance);
        Assert.Empty(forecast.Candidates);
        Assert.Contains(forecast.RejectionReasons, r => r.Code == "CLEANING_NO_ELIGIBLE_FLOOR_STAFF");
        Assert.Single((await f.Work.CleaningDispatchBoard(f.Branch, false, Ct)).Groups.SelectMany(g => g.WaitingRooms));
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task PersonalBoardKeepsOvertimeCurrentAndAcceptedNextWithOnlyRecordedFloorScope()
    {
        await using var f = await Open();
        var current = await f.Create(await f.NewRoom());
        await f.Start(current);
        await f.SetCleaningMinutes(20);
        var next = await f.Create(await f.NewRoom());
        await f.Login(f.Staff);
        await f.Work.Act(next.WorkId, "accept", Action(next), Ct);
        await f.Login(f.Supervisor);
        var other = await f.NewUser("HK_STAFF");
        await f.AddDuty(other, f.Shift, f.Pairs[1]);
        var otherWork = await f.Create(await f.NewRoom(1), other);
        var ownWaiting = await f.NewRoom();
        var foreignWaiting = await f.NewRoom(1);
        f.Clock.Now = new DateTime(2026, 12, 6, 9, 1, 0, DateTimeKind.Utc);
        f.Duty.Status = "ENDED";
        f.Duty.EndedAt = f.Clock.Now;
        await f.Db.SaveChangesAsync(Ct);
        await f.Login(f.Staff);
        var personal = await f.Work.CleaningDispatchBoard(f.Branch, true, Ct);
        Assert.Equal(current.WorkId, personal.CurrentWorkId);
        Assert.Equal(next.WorkId, personal.NextWorkId);
        Assert.NotEqual(otherWork.WorkId, personal.CurrentWorkId);
        var group = Assert.Single(personal.Groups);
        Assert.Equal(f.Pairs[0].Key, group.Key);
        Assert.Empty(group.Staff);
        var waiting = Assert.Single(group.WaitingRooms);
        Assert.Equal(ownWaiting.RoomId, waiting.RoomId);
        Assert.False(waiting.CanRequestAssistance);
        Assert.DoesNotContain(personal.Groups.SelectMany(g => g.WaitingRooms), r => r.RoomId == foreignWaiting.RoomId);
        Assert.Empty(personal.UnmappedRooms);
        // Supervisor authority is separate from candidate eligibility; give the supervisor an active later shift.
        await f.Login(f.Manager);
        var supervisorShift = await f.NewShift("HOUSEKEEPING_SUPERVISOR", 541, 780);
        var oldDuty = await f.Db.WorkdayAssignments.SingleAsync(a => a.UserId == f.Supervisor && a.Status == "WORKING", Ct);
        oldDuty.Status = "ENDED";
        oldDuty.EndedAt = f.Clock.Now;
        await f.Db.SaveChangesAsync(Ct);
        await f.AddDuty(f.Supervisor, supervisorShift, null);
        await f.Login(f.Supervisor);
        var candidates = await f.Work.CleaningDispatch(f.Branch, ownWaiting.RoomId, 20, Ct);
        Assert.DoesNotContain(candidates.Candidates, c => c.UserId == f.Staff);
        await Assert.ThrowsAsync<ApiException>(() => f.Create(ownWaiting));
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task OvertimeSupportWorkKeepsOriginalDutyPairRatherThanSupportedRoomFloor()
    {
        await using var f = await Open();
        var seed = await OverloadedReassignment(f);
        await f.Work.Act(seed.Target.WorkId, "assign", Reassign(seed.Target, seed.Helper), Ct);
        await f.Login(seed.Helper);
        await f.Work.Act(seed.Target.WorkId, "accept", Action(seed.Target), Ct);
        await f.Work.Act(seed.Target.WorkId, "start", Action(seed.Target), Ct);
        var ownWaiting = await f.NewRoom(1);
        var supportedPairWaiting = await f.NewRoom();
        f.Clock.Now = new DateTime(2026, 12, 6, 9, 1, 0, DateTimeKind.Utc);
        var personal = await f.Work.CleaningDispatchBoard(f.Branch, true, Ct);
        Assert.Equal(seed.Target.WorkId, personal.CurrentWorkId);
        var group = Assert.Single(personal.Groups);
        Assert.Equal(f.Pairs[1].Key, group.Key);
        Assert.Equal(ownWaiting.RoomId, Assert.Single(group.WaitingRooms).RoomId);
        Assert.DoesNotContain(group.WaitingRooms, r => r.RoomId == supportedPairWaiting.RoomId);
        Assert.Empty(group.Staff);
        Assert.All(group.WaitingRooms, r => Assert.False(r.CanRequestAssistance));
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task LegacyPersonalWorkKeepsIdsWithoutInventingFloorProvenance()
    {
        await using var f = await Open();
        // The patched clone retains a real pre-patch assignment. Do not disable the provenance trigger to fabricate one.
        var legacy = await (from a in f.Db.WorkAssignments.AsNoTracking()
            join w in f.Db.WorkItems on a.WorkId equals w.WorkId
            where a.AssignmentStatus == "ACTIVE" && a.WorkdayAssignmentId == null
                && w.Kind == "CLEANING" && w.Status == "ASSIGNED" && w.CompletedAt == null
            orderby a.AssignmentId
            select new { a.AssignmentId, a.WorkId, a.AssigneeUserId, a.BranchId, a.RowVersion }).FirstOrDefaultAsync(Ct);
        Assert.NotNull(legacy);
        f.Clock.Now = new DateTime(2026, 12, 6, 9, 1, 0, DateTimeKind.Utc);
        await f.Login(legacy.AssigneeUserId);
        var personal = await f.Work.CleaningDispatchBoard(legacy.BranchId, true, Ct);
        Assert.Null(personal.CurrentWorkId);
        Assert.Equal(legacy.WorkId, personal.NextWorkId);
        Assert.Empty(personal.Groups);
        Assert.Empty(personal.UnmappedRooms);
        var unchanged = await f.Db.WorkAssignments.AsNoTracking().SingleAsync(a => a.AssignmentId == legacy.AssignmentId, Ct);
        Assert.Null(unchanged.WorkdayAssignmentId);
        Assert.Equal(legacy.RowVersion, unchanged.RowVersion);
    }
}
