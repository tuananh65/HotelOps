using HotelOps.Api.Compact.Services;
using Xunit;
using Rules = HotelOps.Api.Compact.Services.HousekeepingDispatchEvaluator;

namespace HotelOps.Compact.Tests;

public sealed class HousekeepingDispatchEvaluatorTests
{
    private static DateTime At(int hour, int minute = 0) => new(2026, 12, 6, hour, minute, 0, DateTimeKind.Utc);

    [Fact]
    public void PreviousShiftCannotFitThirtyMinutesAfterCurrentRoomButNewShiftCan()
    {
        var load = Rules.EvaluateLoad(At(4, 20), [new(1, true, At(4), At(4, 30))]);
        Assert.Null(load.Blocker);
        Assert.Null(Rules.Project(At(4, 20), At(1), At(5), load.AvailableAt!.Value, 30));
        var next = Rules.Project(At(4, 20), At(4), At(9), At(4, 20), 30);
        Assert.Equal(At(4, 50), next!.EndAt);
    }

    [Theory]
    [InlineData(15, 30, true)]
    [InlineData(16, 30, false)]
    [InlineData(25, 20, true)]
    [InlineData(30, 25, false)]
    [InlineData(30, 30, false)]
    public void ExactlyEnoughReservesFifteenMinutesOnce(int minute, int duration, bool eligible)
    {
        var now = At(4, minute);
        var result = Rules.Project(now, At(1), At(5), now, duration);
        Assert.Equal(eligible, result != null);
        if (result != null) Assert.Equal(At(4, 45), result.EndAt);
    }

    [Fact]
    public void FutureShiftAndEndedShiftNeverReceiveImmediateAssignments()
    {
        Assert.Null(Rules.Project(At(3, 59), At(4), At(9), At(4), 30));
        Assert.Null(Rules.Project(At(5), At(1), At(5), At(5), 20));
    }

    [Fact]
    public void AcceptedButUnstartedJobStillNeedsItsFullDuration()
    {
        var jobs = new Rules.Job[] { new(10, true, At(4), At(4, 30)), new(11, false, At(4, 30), At(5)) };
        var load = Rules.EvaluateLoad(At(4, 20), jobs);
        Assert.Null(load.Blocker);
        Assert.Equal(10, load.CurrentWorkId);
        Assert.Equal(11, load.NextWorkId);
        Assert.Equal(At(5), load.AvailableAt);
    }

    [Fact]
    public void MultipleWaitingJobsAreSummedButConcurrentActiveJobsAreBlocked()
    {
        var jobs = new Rules.Job[] { new(1, false, At(4, 20), At(4, 50)), new(2, false, At(4, 50), At(5, 20)) };
        Assert.Equal(At(5, 20), Rules.EvaluateLoad(At(4, 20), jobs).AvailableAt);
        Assert.Equal("CLEANING_LEGACY_OVERLOAD", Rules.EvaluateLoad(At(4, 20), jobs.Select(j => j with { Started = true })).Blocker);
    }

    [Fact]
    public void MissingHistoricalDurationStillWarnsAboutNewRoomsNearShiftEnd()
    {
        var now = At(7, 55);
        var waiting = new Rules.Job(2, false, now, now.AddMinutes(30));
        var load = Rules.EvaluateLoad(now, [new(1, true, null, null), waiting]);
        Assert.Equal("CLEANING_ESTIMATE_UNKNOWN", load.Blocker);
        var warning = Rules.Workload(now, At(8), 7, load, waiting)!;
        Assert.True(warning.EstimateUncertain);
        Assert.True(warning.OverCapacity);
        Assert.True(warning.CanTransfer);
        Assert.Equal(60, warning.RemainingMinutes);
    }

    [Fact]
    public void ExpiredOrUnknownEstimateCannotBeTreatedAsIdle()
    {
        Assert.Equal("CLEANING_UNFINISHED_OVERDUE", Rules.EvaluateLoad(At(4, 20), [new(1, true, At(3, 50), At(4, 20))]).Blocker);
        Assert.Equal("CLEANING_ESTIMATE_UNKNOWN", Rules.EvaluateLoad(At(4, 20), [new(1, true, null, At(4, 30))]).Blocker);
        Assert.Equal("CLEANING_ESTIMATE_UNKNOWN", Rules.EvaluateLoad(At(4, 20), [new(1, false, At(4, 20), null)]).Blocker);
        Assert.Equal("CLEANING_ESTIMATE_UNKNOWN", Rules.EvaluateLoad(At(4, 20), [new(1, false, At(4, 20), At(4, 37))]).Blocker);
    }

    [Theory]
    [InlineData("CLEANING", "ASSIGNED", true)]
    [InlineData("REWORK", "PENDING_ACCEPTANCE", true)]
    [InlineData("REWORK", "ACCEPTED", true)]
    [InlineData("CLEANING", "ON_HOLD", true)]
    [InlineData("CLEANING", "PENDING_INSPECTION", false)]
    [InlineData("CLEANING", "REWORK_REQUIRED", false)]
    [InlineData("REWORK", "PENDING_REINSPECTION", false)]
    [InlineData("CLEANING", "CANCELLED", false)]
    [InlineData("CLEANING", "COMPLETED", false)]
    [InlineData("MAINTENANCE", "IN_PROGRESS", false)]
    public void OnlyUnfinishedCleaningAndReworkOccupySlots(string kind, string status, bool occupies)
    {
        Assert.Equal(occupies, Rules.OccupiesSlot(kind, status, null));
        Assert.False(Rules.OccupiesSlot(kind, status, At(4)));
    }

    [Fact]
    public void EarlyCompletionCancellationOrReassignmentReleasesCapacityWithoutEditingOldDeadlines()
    {
        var queued = new Rules.Job(2, false, At(4, 30), At(5));
        var active = new Rules.Job(1, true, At(4), At(4, 30));
        Assert.Equal(At(5), Rules.EvaluateLoad(At(4, 20), [active, queued]).AvailableAt);
        Assert.Equal(At(4, 50), Rules.EvaluateLoad(At(4, 20), [queued]).AvailableAt);
        Assert.Equal(At(4, 20), Rules.EvaluateLoad(At(4, 20), []).AvailableAt);
        Assert.Equal(At(5), queued.DueAt);
        Assert.Equal(At(4, 30), active.DueAt);
    }

    [Fact]
    public void ForecastCanPlaceMultipleSequentialRoomsUntilCutoff()
    {
        var forecast = Rules.ForecastQueue(At(4, 20), [new(1, At(4, 30), At(6, 5))],
            [new(101, 30), new(102, 30), new(103, 20), new(104, 20)]);
        Assert.Equal(new DateTime?[] { At(5), At(5, 30), At(5, 50), null }, forecast.Select(f => f.EndAt));
        Assert.Equal(new long?[] { 1, 1, 1, null }, forecast.Select(f => f.UserId));
    }

    [Fact]
    public void GreedyForecastUsesEarliestFinishAndAddsEachRoomOnlyOnce()
    {
        var forecast = Rules.ForecastQueue(At(4, 20), [new(1, At(4, 40), At(6)), new(2, At(4, 20), At(6))],
            [new(101, 30), new(102, 30), new(103, 30)]);
        Assert.Equal(new long?[] { 2, 1, 2 }, forecast.Select(f => f.UserId));
        Assert.Equal(new DateTime?[] { At(4, 50), At(5, 10), At(5, 20) }, forecast.Select(f => f.EndAt));
    }

    [Fact]
    public void RunningAndQueuedJobsLeaveRoomForMoreWorkWhenTimeAllows()
    {
        var load = Rules.EvaluateLoad(At(4, 20), [new(1, true, At(4), At(4, 30)), new(2, false, At(4, 30), At(5))]);
        var forecast = Rules.ForecastQueue(At(4, 20), [new(1, load.AvailableAt!.Value, At(6))], [new(101, 20), new(102, 20)]);
        Assert.All(forecast, f => Assert.NotNull(f.UserId));
    }

    [Fact]
    public void NextJobUsesEarliestDeadlineAcrossCleaningAndRework()
    {
        var load = Rules.EvaluateLoad(At(4), [
            new(1, false, null, null),
            new(2, false, At(4, 20), At(4, 50)),
            new(3, false, At(4), At(4, 20)),
            new(4, true, At(3, 45), At(4, 5))]);
        Assert.Equal(4, load.CurrentWorkId);
        Assert.Equal(3, load.NextWorkId);
    }

    [Fact]
    public void WorkedTimeExcludesPausesAndWaitingRoomsCountEvenWhenOverdue()
    {
        var now = At(4, 20);
        var load = Rules.EvaluateLoad(now, [
            new(1, true, At(4), At(4, 30), Worked: TimeSpan.FromMinutes(10)),
            new(2, false, At(3), At(3, 20)),
            new(3, false, At(4, 30), At(4, 55))]);
        Assert.Equal(At(5, 25), load.AvailableAt);
        Assert.Equal("CLEANING_UNFINISHED_OVERDUE", load.Blocker);
        Assert.Equal(2, load.NextWorkId);
    }

    [Fact]
    public void WorkloadWarnsOnlyBeyondReturnCutoffAndOffersOnlyQueuedRoomsForTransfer()
    {
        var now = At(6, 45);
        var current = new Rules.Job(1, true, At(6, 35), At(7, 5), Worked: TimeSpan.FromMinutes(10));
        var queued = new Rules.Job(2, false, At(7, 5), At(7, 25));
        var last = new Rules.Job(3, false, At(7, 25), At(7, 45));
        var load = Rules.EvaluateLoad(now, [current, queued, last]);
        var fits = Rules.Workload(now, At(8), 7, load, queued)!;
        Assert.Equal(60, fits.RemainingMinutes);
        Assert.Equal(60, fits.AvailableMinutes);
        Assert.Equal(fits.CutoffAt, fits.ExpectedEndAt);
        Assert.False(fits.OverCapacity);
        Assert.False(fits.CanTransfer);

        var delayed = Rules.EvaluateLoad(now, [current with { Worked = TimeSpan.FromMinutes(5) }, queued, last]);
        var warning = Rules.Workload(now, At(8), 7, delayed, last)!;
        Assert.Equal(2, warning.QueuedCount);
        Assert.Equal(65, warning.RemainingMinutes);
        Assert.Equal(At(7, 50), warning.ExpectedEndAt);
        Assert.True(warning.OverCapacity);
        Assert.True(warning.CanTransfer);
        Assert.False(Rules.Workload(now, At(8), 7, delayed, current)!.CanTransfer);
    }

    [Fact]
    public void SupportAllowsIdleOrRunningLocalJobAndUsesItsRemainingTime()
    {
        var idle = Rules.EvaluateSupportLoad(At(4, 20), []);
        Assert.Null(idle.Blocker);
        Assert.Equal(At(4, 20), idle.AvailableAt);
        var busy = Rules.EvaluateSupportLoad(At(4, 20), [new(1, true, At(4), At(4, 30), IsCurrentLocalWork: true)]);
        Assert.Null(busy.Blocker);
        Assert.Equal(1, busy.CurrentWorkId);
        Assert.Null(busy.NextWorkId);
        Assert.Equal(At(4, 30), busy.AvailableAt);
        Assert.Equal(At(4, 50), Rules.Project(At(4, 20), At(1), At(5, 5), busy.AvailableAt!.Value, 20)!.EndAt);
        Assert.Null(Rules.Project(At(4, 20), At(1), At(5, 5), busy.AvailableAt.Value, 25));
        Assert.Null(Rules.Project(At(4, 20), At(1), At(5, 5), busy.AvailableAt.Value, 30));
    }

    [Theory]
    [InlineData(false, false)]
    [InlineData(true, false)]
    public void SupportRejectsUnresolvedNonlocalJob(bool started, bool currentLocal)
    {
        var load = Rules.EvaluateSupportLoad(At(4, 20), [new(1, started, At(4), At(4, 30), IsCurrentLocalWork: currentLocal)]);
        Assert.Equal("CLEANING_SUPPORT_DUTY_MISMATCH", load.Blocker);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void ExistingSupportBlocksAnotherRegardlessOfStartedStateOrCurrentDuty(bool started)
    {
        var load = Rules.EvaluateSupportLoad(At(4, 20), [new(1, started, At(4), At(4, 30), IsCrossFloorSupport: true)]);
        Assert.Equal("CLEANING_SUPPORT_ALREADY_ASSIGNED", load.Blocker);
        Assert.Null(load.AvailableAt);
    }

    [Fact]
    public void SupportIncludesLocalQueueAndKeepsOneRunningJobLimit()
    {
        var current = new Rules.Job(1, true, At(4), At(4, 30), IsCurrentLocalWork: true);
        var next = new Rules.Job(2, false, At(4, 30), At(5), IsCurrentLocalWork: true);
        var load = Rules.EvaluateSupportLoad(At(4, 20), [current, next]);
        Assert.Null(load.Blocker);
        Assert.Equal(At(5), load.AvailableAt);
        Assert.Equal("CLEANING_LEGACY_OVERLOAD", Rules.EvaluateSupportLoad(At(4, 20), [current, current with { WorkId = 2 }]).Blocker);
    }

    [Fact]
    public void SupportRetainsOverdueAndUnknownEstimateGuardsForRunningLocalWork()
    {
        Assert.Equal("CLEANING_UNFINISHED_OVERDUE", Rules.EvaluateSupportLoad(At(4, 20),
            [new(1, true, At(3, 50), At(4, 20), IsCurrentLocalWork: true)]).Blocker);
        Assert.Equal("CLEANING_ESTIMATE_UNKNOWN", Rules.EvaluateSupportLoad(At(4, 20),
            [new(1, true, null, At(4, 30), IsCurrentLocalWork: true)]).Blocker);
    }
}
