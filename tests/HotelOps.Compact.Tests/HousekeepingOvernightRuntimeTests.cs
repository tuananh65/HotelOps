using System.Reflection;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class HousekeepingOvernightRuntimeTests
{
    private const string Zone = "Asia/Ho_Chi_Minh";
    private static IQueryable<WorkdayAssignment> Current(IQueryable<WorkdayAssignment> assignments,
        IQueryable<WorkdayShift> shifts, DateTime local) =>
        (IQueryable<WorkdayAssignment>)typeof(WorkService).GetMethod("CleaningShiftsAt", BindingFlags.NonPublic | BindingFlags.Static)!
            .Invoke(null, [assignments, shifts, 1L, local, Utc(local)])!;
    private static DateTime Utc(DateTime local) => TimeZoneInfo.ConvertTimeToUtc(local, TimeZoneInfo.FindSystemTimeZoneById(Zone));
    private static WorkdayShift Night() => new() { ShiftId = 1, BranchId = 1, StartMinute = 960, EndMinute = 1500, IsActive = true };
    private static WorkdayAssignment Duty(DateOnly date) => new() { AssignmentId = 1, ShiftId = 1, WorkDate = date,
        Status = "WORKING", StartedAt = ShiftExpiryService.Boundary(date, 960, Zone) };

    [Theory]
    [InlineData("2026-12-06", "2026-12-07T00:00:00", true)]
    [InlineData("2026-12-06", "2026-12-07T00:30:00", true)]
    [InlineData("2026-12-06", "2026-12-07T00:59:59", true)]
    [InlineData("2026-12-06", "2026-12-07T01:00:00", false)]
    [InlineData("2026-12-31", "2027-01-01T00:30:00", true)]
    [InlineData("2026-12-31", "2027-01-01T01:00:00", false)]
    [InlineData("2026-12-06", "2026-12-07T16:30:00", false)]
    public void CurrentCleaningDutyUsesStartDateAcrossWeekAndYear(string workDate, string localTime, bool expected)
    {
        var date = DateOnly.Parse(workDate);
        var local = DateTime.Parse(localTime);
        Assert.Equal(expected, Current(new[] { Duty(date) }.AsQueryable(), new[] { Night() }.AsQueryable(), local).Any());
        Assert.Equal(expected, ShiftCommandAccess.Covers(date, 960, 1500, Zone, Utc(local)));
    }

    [Fact]
    public void CurrentCleaningDutyRejectsFutureAttendanceClosedRetiredAndOtherBranch()
    {
        var now = new DateTime(2026, 12, 7, 0, 30, 0);
        var date = new DateOnly(2026, 12, 6);
        var shift = Night();
        var day = Duty(date);
        bool Eligible() => Current(new[] { day }.AsQueryable(), new[] { shift }.AsQueryable(), now).Any();
        Assert.True(Eligible());
        day.StartedAt = Utc(now).AddSeconds(1); Assert.False(Eligible());
        day.StartedAt = Duty(date).StartedAt;
        day.Status = "PLANNED"; Assert.False(Eligible());
        day.Status = "WORKING"; day.EndedAt = Utc(now); Assert.False(Eligible());
        day.EndedAt = null; shift.IsActive = false; Assert.False(Eligible());
        shift.IsActive = true; shift.BranchId = 2; Assert.False(Eligible());
        shift.BranchId = 1; day.WorkDate = date.AddDays(1); Assert.False(Eligible());
    }

    [Fact]
    public void AttendanceQueryTranslatesToSqlWithoutClientEvaluation()
    {
        using var db = new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>()
            .UseSqlServer("Server=localhost;Database=TranslationOnly;Integrated Security=true;TrustServerCertificate=true").Options);
        var sql = Current(db.WorkdayAssignments, db.WorkdayShifts, new(2027, 1, 1, 0, 30, 0)).ToQueryString();
        Assert.Contains("work_date", sql);
        Assert.Contains("end_minute", sql);
        Assert.Contains("OR", sql);
    }

    [Theory]
    [InlineData("2026-12-07T00:00:00", true)]
    [InlineData("2026-12-07T00:30:00", true)]
    [InlineData("2026-12-07T00:59:59", true)]
    [InlineData("2026-12-07T01:00:00", false)]
    public void MidnightOverlapEndsAtOneAndUsesPreviousWorkDate(string localTime, bool overlap)
    {
        var previous = new DateOnly(2026, 12, 6);
        var today = previous.AddDays(1);
        Assert.Equal(overlap, HousekeepingDispatchEvaluator.Overlaps(Utc(DateTime.Parse(localTime)), [
            (ShiftExpiryService.Boundary(previous, 960, Zone), ShiftExpiryService.Boundary(previous, 1500, Zone)),
            (ShiftExpiryService.Boundary(today, 0, Zone), ShiftExpiryService.Boundary(today, 540, Zone))]));
    }

    [Fact]
    public void OvernightDispatchReservesTenMinutesExactlyOnceAndKeepsUnfinishedWorkBlocking()
    {
        var date = new DateOnly(2026, 12, 31);
        var start = ShiftExpiryService.Boundary(date, 960, Zone);
        var end = ShiftExpiryService.Boundary(date, 1500, Zone);
        var now = end.AddMinutes(-30);
        var twenty = HousekeepingDispatchEvaluator.Project(now, start, end, now, 20);
        Assert.Equal(end.AddMinutes(-10), twenty!.EndAt);
        Assert.Null(HousekeepingDispatchEvaluator.Project(now, start, end, now, 25));
        Assert.Null(HousekeepingDispatchEvaluator.Project(end, start, end, end, 20));
        Assert.Equal("CLEANING_UNFINISHED_OVERDUE", HousekeepingDispatchEvaluator.EvaluateLoad(now,
            [new(1, true, now.AddMinutes(-30), now)]).Blocker);
        Assert.False(ShiftExpiryService.TryExpire(Duty(date), 1500, Zone, end, "HK_STAFF"));
    }
}

[Collection("Note2511 SQL")]
public sealed class HousekeepingRetiredTemplateRuntimeTests
{
    [HousekeepingDispatchDatabaseFact]
    public async Task RetiredExpiredDutyAllowsExistingWorkToPauseAndResumeButNeverNewDispatch()
    {
        await using var f = await HousekeepingDispatchFixture.Open();
        var ct = HousekeepingDispatchFixture.Ct;
        var work = await f.Create(await f.NewRoom());
        await f.Start(work);
        f.Clock.Now = ShiftExpiryService.Boundary(f.Duty.WorkDate, f.Shift.EndMinute, "UTC");
        f.Shift.IsActive = false;
        await f.Db.SaveChangesAsync(ct);
        await f.Login(f.Staff);
        Assert.True(await CleaningContinuationAccess.CanFinishExisting(f.Db, f.Actor, f.Clock, work.WorkId, f.Branch, ct));
        Assert.False(await ShiftCommandAccess.CanOperate(f.Db, f.Staff, f.Branch, f.Clock.Now, ct, "CLEANING_EXECUTE", true));
        await f.Work.Act(work.WorkId, "pause", HousekeepingDispatchFixture.Action(work) with { Reason = "Continued historical duty" }, ct);
        await f.Work.Act(work.WorkId, "resume", HousekeepingDispatchFixture.Action(work), ct);
        Assert.Equal("IN_PROGRESS", work.Status);
        Assert.Equal("WORKING", f.Duty.Status);
        Assert.Null(f.Duty.EndedAt);
        await f.Login(f.Supervisor);
        var dispatch = await f.Work.CleaningDispatch(f.Branch, (await f.NewRoom()).RoomId, 20, ct);
        Assert.DoesNotContain(dispatch.Candidates, c => c.UserId == f.Staff);
    }
}
