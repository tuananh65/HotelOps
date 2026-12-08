using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class HousekeepingSchedulingTests
{
    private static readonly DateOnly Day = new(2026, 12, 7);
    private static HousekeepingFloorPairDto[] Pairs => HousekeepingFloorPairs.Build([
        new(81, "Tầng 5", 5), new(30, "Tầng 1", 1), new(7, "Tầng 3", 3)]);

    [Fact]
    public void RealFloorOrderDeterminesPairsAndOddFinalFloorIsSingleton()
    {
        var pairs = Pairs;
        Assert.Equal(2, pairs.Length);
        Assert.Equal(30, pairs[0].FirstFloorLocationId);
        Assert.Equal(7, pairs[0].SecondFloorLocationId);
        Assert.Equal("Tầng 1 – Tầng 3", pairs[0].Label);
        Assert.Equal(81, pairs[1].FirstFloorLocationId);
        Assert.Null(pairs[1].SecondFloorLocationId);
        Assert.Single(pairs[1].Floors);
    }

    [Fact]
    public void UnknownAndAmbiguousFloorOrderCannotBeGuessed()
    {
        Assert.Equal("HOUSEKEEPING_FLOORS_UNAVAILABLE", Assert.Throws<ApiException>(() => HousekeepingFloorPairs.Build([])).Code);
        Assert.Equal("HOUSEKEEPING_FLOOR_ORDER_INVALID", Assert.Throws<ApiException>(() =>
            HousekeepingFloorPairs.Build([new(1, "Tầng A", null)])).Code);
        Assert.Throws<ApiException>(() => HousekeepingFloorPairs.Build([new(1, "A", 1), new(2, "B", 1)]));
        Assert.Throws<ApiException>(() => HousekeepingFloorPairs.Build([new(1, "A", 1), new(1, "B", 2)]));
    }

    [Fact]
    public void FloorScopeMustMatchOneWholeCanonicalPair()
    {
        Assert.Equal(Pairs[0].Key, HousekeepingFloorPairs.RequirePair(Pairs, 30, 7).Key);
        Assert.Equal(Pairs[1].Key, HousekeepingFloorPairs.RequirePair(Pairs, 81, null).Key);
        foreach (var invalid in new (long?, long?)[] { (30, null), (7, 30), (30, 81), (30, 30), (999, null), (null, null) })
            Assert.Equal("HOUSEKEEPING_FLOOR_PAIR_INVALID", Assert.Throws<ApiException>(() =>
                HousekeepingFloorPairs.RequirePair(Pairs, invalid.Item1, invalid.Item2)).Code);
    }

    [Fact]
    public void RoomAreaAncestryResolvesActualFloorInsteadOfRoomCodes()
    {
        Location[] rows = [
            new() { LocationId = 800, BranchId = 4, Kind = "AREA", ParentLocationId = 15, IsActive = true },
            new() { LocationId = 15, BranchId = 4, Kind = "AREA", ParentLocationId = 20, IsActive = true },
            new() { LocationId = 20, BranchId = 4, Kind = "FLOOR", FloorNumber = 9, Code = "NotARoomNumber", IsActive = true }];
        Assert.Equal(20, HousekeepingFloorPairs.ResolveFloor(rows, 800));
        rows[2].BranchId = 99;
        Assert.Null(HousekeepingFloorPairs.ResolveFloor(rows, 800));
        rows[2].BranchId = 4; rows[2].IsActive = false;
        Assert.Null(HousekeepingFloorPairs.ResolveFloor(rows, 800));
        rows[1].ParentLocationId = 800;
        Assert.Null(HousekeepingFloorPairs.ResolveFloor(rows, 800));
        Assert.Null(HousekeepingFloorPairs.ResolveFloor(rows, 999));
    }

    [Fact]
    public void BatchRequiresExactlyOneFloorScopeForEveryEmployeeAndDay()
    {
        WorkdayFloorAssignmentDto[] selection = [new(10, Day, 30, 7), new(11, Day, 81),
            new(10, Day.AddDays(1), 81), new(11, Day.AddDays(1), 30, 7)];
        var result = WorkdayService.ValidateFloorSelection(true, [10, 11], [Day, Day.AddDays(1)], selection, Pairs);
        Assert.Equal(4, result.Count);
        Assert.Equal(81, result[(10, Day.AddDays(1))].FirstFloorLocationId);
        Assert.Throws<ApiException>(() => WorkdayService.ValidateFloorSelection(true, [10, 11], [Day, Day.AddDays(1)], selection[..3], Pairs));
        Assert.Throws<ApiException>(() => WorkdayService.ValidateFloorSelection(true, [10], [Day], null, Pairs));
    }

    [Fact]
    public void DuplicateOutOfSelectionAndNonHousekeepingScopesAreRejected()
    {
        Assert.Equal("FLOOR_ASSIGNMENT_DUPLICATE", Assert.Throws<ApiException>(() =>
            WorkdayService.ValidateFloorSelection(true, [10, 11], [Day], [new(10, Day, 30, 7), new(10, Day, 81)], Pairs)).Code);
        Assert.Equal("FLOOR_ASSIGNMENT_OUT_OF_SELECTION", Assert.Throws<ApiException>(() =>
            WorkdayService.ValidateFloorSelection(true, [10], [Day], [new(11, Day, 30, 7)], Pairs)).Code);
        Assert.Throws<ApiException>(() => WorkdayService.ValidateFloorSelection(true, [10], [Day], [new(10, Day.AddDays(1), 30, 7)], Pairs));
        Assert.Throws<ApiException>(() => WorkdayService.ValidateFloorSelection(true, [10], [Day], [null!], Pairs));
        Assert.Equal("FLOOR_ASSIGNMENTS_HOUSEKEEPING_ONLY", Assert.Throws<ApiException>(() =>
            WorkdayService.ValidateFloorSelection(false, [10], [Day], [new(10, Day, 30, 7)], Pairs)).Code);
        Assert.Empty(WorkdayService.ValidateFloorSelection(false, [10], [Day], null, []));
    }

    private static HousekeepingCycleShiftRequest[] Cycle => [new("Night", 0, 540, 4), new("Day", 480, 1020, 4), new("Evening", 960, 1500, 4)];

    [Fact]
    public void CanonicalCycleCoversEveryMinuteWithExactlyOneHourAtEveryHandover()
    {
        WorkdayService.ValidateHousekeepingCycle(Cycle.Reverse().ToArray());
        var coverage = Enumerable.Range(0, 1440).Select(minute => Cycle.Count(s =>
            (minute >= s.StartMinute && minute < s.EndMinute) || minute + 1440 < s.EndMinute)).ToArray();
        Assert.All(coverage, count => Assert.InRange(count, 1, 2));
        Assert.Equal(180, coverage.Count(count => count == 2));
        Assert.All(Cycle, shift => Assert.Equal(540, shift.EndMinute - shift.StartMinute));
        Assert.Equal(new[] {60, 60, 60}, Cycle.Select((shift, i) => shift.EndMinute - (Cycle[(i + 1) % 3].StartMinute + (i == 2 ? 1440 : 0))).ToArray());
    }

    [Theory]
    [InlineData(0, -1)] [InlineData(0, 1)]
    [InlineData(1, -1)] [InlineData(1, 1)]
    [InlineData(2, -1)] [InlineData(2, 1)]
    public void FiftyNineAndSixtyOneMinuteOverlapAreRejectedAtEveryBoundary(int index, int delta)
    {
        var shifts = Cycle;
        shifts[index] = shifts[index] with { EndMinute = shifts[index].EndMinute + delta };
        Assert.Equal("HOUSEKEEPING_CYCLE_INVALID", Assert.Throws<ApiException>(() => WorkdayService.ValidateHousekeepingCycle(shifts)).Code);
    }

    [Fact]
    public void CycleRejectsMissingExtraDuplicatedNullOrInvalidDefinitions()
    {
        foreach (var shifts in new HousekeepingCycleShiftRequest[]?[] {null, [], Cycle[..2], [..Cycle, Cycle[0]], [Cycle[0], Cycle[0], Cycle[2]], [Cycle[0], null!, Cycle[2]]})
            Assert.Equal("HOUSEKEEPING_CYCLE_INVALID", Assert.Throws<ApiException>(() => WorkdayService.ValidateHousekeepingCycle(shifts)).Code);
        var invalid = Cycle; invalid[0] = invalid[0] with { Capacity = 0 };
        Assert.Equal("INVALID_SHIFT_DEFINITION", Assert.Throws<ApiException>(() => WorkdayService.ValidateHousekeepingCycle(invalid)).Code);
        invalid = Cycle; invalid[1] = invalid[1] with { Name = " " };
        Assert.Equal("SHIFT_NAME_REQUIRED", Assert.Throws<ApiException>(() => WorkdayService.ValidateHousekeepingCycle(invalid)).Code);
    }

    [Fact]
    public void CompleteActiveSnapshotAndEveryVersionMustMatch()
    {
        byte[] version = [1, 2, 3, 4, 5, 6, 7, 8];
        WorkdayShift[] active = [new() { ShiftId = 11, RowVersion = version }, new() { ShiftId = 13, RowVersion = version }];
        WorkdayShiftVersion[] snapshot = [new(13, Convert.ToBase64String(version)), new(11, Convert.ToBase64String(version))];
        WorkdayService.ValidateCycleSnapshot(active, snapshot);
        foreach (var invalid in new WorkdayShiftVersion[]?[] { null, [], snapshot[..1], [..snapshot, snapshot[0]], [snapshot[0], new(99, snapshot[0].RowVersion)] })
            Assert.Equal("SHIFT_CONFIGURATION_CHANGED", Assert.Throws<ApiException>(() => WorkdayService.ValidateCycleSnapshot(active, invalid)).Code);
        snapshot[0] = snapshot[0] with { RowVersion = Convert.ToBase64String(new byte[8]) };
        Assert.Equal("STALE_ROW_VERSION", Assert.Throws<ApiException>(() => WorkdayService.ValidateCycleSnapshot(active, snapshot)).Code);
    }
}
