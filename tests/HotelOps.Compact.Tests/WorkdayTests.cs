using HotelOps.Api.Compact.Services;
using Xunit;
namespace HotelOps.Compact.Tests;
public sealed class WorkdayTests
{
    [Theory]
    [InlineData("2026-12-06")]
    [InlineData("2026-11-30")]
    [InlineData("2026-12-31")]
    public void OvernightOverlapWorksInBothDirectionsAcrossWeekMonthAndYear(string date)
    {
        var day=DateOnly.Parse(date); const string zone="Asia/Ho_Chi_Minh";
        Assert.True(WorkdayService.ScheduledWindowsOverlap(day,960,1500,zone,day.AddDays(1),0,540,zone));
        Assert.True(WorkdayService.ScheduledWindowsOverlap(day.AddDays(1),0,540,zone,day,960,1500,zone));
        Assert.False(WorkdayService.ScheduledWindowsOverlap(day,960,1500,zone,day.AddDays(1),60,540,zone));
        Assert.False(WorkdayService.ScheduledWindowsOverlap(day,960,1500,zone,day.AddDays(2),0,540,zone));
    }

    [Fact]
    public void DifferentBranchTimezonesCompareRealInstants()
    {
        var day=new DateOnly(2026,12,7);
        // 16:00-01:00 Vietnam is 09:00-18:00 UTC.
        Assert.True(WorkdayService.ScheduledWindowsOverlap(day,960,1500,"Asia/Ho_Chi_Minh",day,600,660,"UTC"));
        Assert.False(WorkdayService.ScheduledWindowsOverlap(day,960,1500,"Asia/Ho_Chi_Minh",day,1080,1140,"UTC"));
    }
    [Theory]
    [InlineData("2026-11-22T16:59:59Z","2026-11-22")]
    [InlineData("2026-11-22T17:00:00Z","2026-11-23")]
    [InlineData("2026-12-31T17:00:00Z","2027-01-01")]
    public void CurrentDayUsesBranchTimezoneRatherThanUtc(string instant,string expected)
        => Assert.Equal(DateOnly.Parse(expected),WorkdayService.LocalDate(DateTimeOffset.Parse(instant),"Asia/Ho_Chi_Minh"));
}
