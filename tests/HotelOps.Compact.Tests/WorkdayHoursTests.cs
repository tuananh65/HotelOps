using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class WorkdayHoursTests
{
    [Fact]
    public void OvernightNineHoursCountFullyOnStartDateAndFiveShiftsWarnAtFortyFiveHours()
    {
        var sunday=new DateOnly(2027,1,3);
        var overnight=Assert.Single(WorkdayService.HourWarnings([], [sunday], 1500-960));
        Assert.Equal(sunday,overnight.From); Assert.Equal(sunday,overnight.To);
        Assert.Equal(540,overnight.AddedMinutes); Assert.Equal(480,overnight.LimitMinutes);
        var dates=Enumerable.Range(0,5).Select(new DateOnly(2026,12,28).AddDays).ToArray();
        var warnings=WorkdayService.HourWarnings([],dates,540);
        Assert.Equal(5,warnings.Count(w=>w.Period=="DAY"));
        var week=Assert.Single(warnings,w=>w.Period=="WEEK");
        Assert.Equal(2700,week.TotalMinutes); Assert.Equal(2400,week.LimitMinutes);
        Assert.Empty(WorkdayService.HourWarnings([new(sunday,540)],[sunday.AddDays(1)],480));
    }
    [Fact]
    public void LegacyHousekeepingNineHourShiftDoesNotRequireDailyConfirmation()
    {
        Assert.Empty(WorkdayService.HourWarnings([], [new DateOnly(2026, 12, 8)], 540, enforceDailyLimit: false));
    }

    [Fact]
    public void HousekeepingRequiresConfirmationOnlyWhenExceedingFortyHours()
    {
        var dates = Enumerable.Range(0, 6).Select(new DateOnly(2026, 12, 7).AddDays).ToArray();
        Assert.Empty(WorkdayService.HourWarnings([], dates[..5], 480, enforceDailyLimit: false));
        var warning = Assert.Single(WorkdayService.HourWarnings([], dates, 480, enforceDailyLimit: false));
        Assert.Equal("WEEK", warning.Period);
        Assert.Equal(2880, warning.TotalMinutes);
        Assert.Equal(2400, warning.LimitMinutes);
    }

    private static readonly DateOnly Monday = new(2026, 11, 23);
    [Fact]
    public void ExactlyEightPerDayAndFortyPerWeekNeedsNoOverride() => Assert.Empty(
        WorkdayService.HourWarnings([], Enumerable.Range(0, 5).Select(Monday.AddDays).ToArray(), 480));
    [Fact]
    public void SixthEightHourDayWarnsWeeklyWithoutDailyWarning()
    {
        var warning = Assert.Single(WorkdayService.HourWarnings([], Enumerable.Range(0, 6).Select(Monday.AddDays).ToArray(), 480));
        Assert.Equal("WEEK", warning.Period); Assert.Equal(2880, warning.TotalMinutes); Assert.Equal(2400, warning.LimitMinutes);
    }
    [Fact]
    public void ExistingDifferentShiftsCountTowardDailyAndWeeklyLimits()
    {
        var existing = Enumerable.Range(0, 5).Select(d => new ScheduledMinutes(Monday.AddDays(d), 480)).ToArray();
        var warnings = WorkdayService.HourWarnings(existing, [Monday.AddDays(4)], 60);
        Assert.Equal(2, warnings.Length); Assert.Equal(540, warnings[0].TotalMinutes); Assert.Equal(2460, warnings[1].TotalMinutes);
    }
    [Fact]
    public void AdjacentWeeksAreNotCombined()
    {
        var existing = Enumerable.Range(0, 5).Select(d => new ScheduledMinutes(Monday.AddDays(d), 480)).ToArray();
        Assert.Empty(WorkdayService.HourWarnings(existing, [Monday.AddDays(7)], 480));
    }
    [Theory]
    [InlineData(2026, 11, 30, 2026, 12, 6)]
    [InlineData(2026, 12, 28, 2027, 1, 3)]
    public void WeekAcrossMonthOrYearIsAccepted(int y,int m,int d,int endY,int endM,int endD)
    {
        var first = new DateOnly(y,m,d); var last = new DateOnly(endY,endM,endD);
        Assert.Equal(new[]{first,last}, WorkdayService.SchedulingDates([first,last], first));
        Assert.Equal(first, WorkdayService.WeekStart(last));
    }
    [Fact]
    public void UnrelatedMonthsStillRejected()
    {
        var error = Assert.Throws<ApiException>(() => WorkdayService.SchedulingDates([new(2026,11,23),new(2026,12,7)], Monday));
        Assert.Equal("SHIFT_ONE_MONTH_OR_WEEK_REQUIRED", error.Code);
    }
}
