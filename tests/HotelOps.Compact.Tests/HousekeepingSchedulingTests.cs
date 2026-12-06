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

    [Theory]
    [InlineData(240, 540, true)]
    [InlineData(250, 540, false)]
    [InlineData(290, 540, false)]
    [InlineData(300, 540, false)]
    [InlineData(239, 540, false)]
    [InlineData(240, 300, false)]
    public void SuccessorOverlapsExactlySixtyMinutesNotTenMinuteHandover(int start, int end, bool valid)
    {
        var previous = new WorkdayShift { BranchId = 4, DepartmentId = 3, RoleId = 2, StartMinute = 60, EndMinute = 300, IsActive = true };
        if (valid) WorkdayService.ValidateSuccessiveHousekeepingShift(previous, 4, 3, 2, start, end);
        else Assert.Equal("HOUSEKEEPING_SHIFT_OVERLAP_60_REQUIRED", Assert.Throws<ApiException>(() =>
            WorkdayService.ValidateSuccessiveHousekeepingShift(previous, 4, 3, 2, start, end)).Code);
    }

    [Fact]
    public void SuccessorCannotBorrowPredecessorFromAnotherScopeOrInactiveTemplate()
    {
        var previous = new WorkdayShift { BranchId = 4, DepartmentId = 3, RoleId = 2, StartMinute = 60, EndMinute = 300, IsActive = true };
        Assert.Throws<ApiException>(() => WorkdayService.ValidateSuccessiveHousekeepingShift(previous, 5, 3, 2, 240, 540));
        Assert.Throws<ApiException>(() => WorkdayService.ValidateSuccessiveHousekeepingShift(previous, 4, 9, 2, 240, 540));
        Assert.Throws<ApiException>(() => WorkdayService.ValidateSuccessiveHousekeepingShift(previous, 4, 3, 8, 240, 540));
        previous.IsActive = false;
        Assert.Throws<ApiException>(() => WorkdayService.ValidateSuccessiveHousekeepingShift(previous, 4, 3, 2, 240, 540));
    }
}
