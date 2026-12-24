using HotelOps.Api.Compact.Entities;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkdayService
{
    public static bool ScheduledWindowsOverlap(DateOnly firstDate, int firstStart, int firstEnd, string firstTimezone,
        DateOnly secondDate, int secondStart, int secondEnd, string secondTimezone) =>
        ShiftExpiryService.Boundary(firstDate, firstStart, firstTimezone) < ShiftExpiryService.Boundary(secondDate, secondEnd, secondTimezone)
        && ShiftExpiryService.Boundary(secondDate, secondStart, secondTimezone) < ShiftExpiryService.Boundary(firstDate, firstEnd, firstTimezone);

    private async Task<long[]> BusyUsers(WorkdayShift shift, DateOnly date, CancellationToken ct) =>
        (await OverlappingAssignments(shift, date, ct)).Select(row => row.UserId).Distinct().ToArray();

    private sealed record Overlap(long UserId, long BranchId, string Name, DateOnly WorkDate, int StartMinute, int EndMinute);

    private async Task<Overlap[]> OverlappingAssignments(WorkdayShift shift, DateOnly date, CancellationToken ct)
    {
        var timezone = await db.Branches.AsNoTracking().Where(b => b.BranchId == shift.BranchId).Select(b => b.Timezone).SingleAsync(ct);
        var start = ShiftExpiryService.Boundary(date, shift.StartMinute, timezone);
        var end = ShiftExpiryService.Boundary(date, shift.EndMinute, timezone);
        // A shift lasts at most 24 hours. Two extra UTC dates cover both the preceding
        // overnight start and every branch timezone, including opposite date-line offsets.
        var earliest = DateOnly.FromDateTime(start).AddDays(-2);
        var latest = DateOnly.FromDateTime(end).AddDays(2);
        var rows = await (from a in db.WorkdayAssignments.AsNoTracking()
            join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
            join b in db.Branches on s.BranchId equals b.BranchId
            where a.Status != "CANCELLED" && a.WorkDate >= earliest && a.WorkDate <= latest
            select new { a.UserId, s.BranchId, s.Name, a.WorkDate, s.StartMinute, s.EndMinute, b.Timezone }).ToArrayAsync(ct);
        // Timezone conversion runs after SQL materialization; no non-translatable helper
        // is embedded in EF predicates. ENDED remains part of the employee's schedule.
        return rows.Where(row => start < ShiftExpiryService.Boundary(row.WorkDate, row.EndMinute, row.Timezone)
            && ShiftExpiryService.Boundary(row.WorkDate, row.StartMinute, row.Timezone) < end)
            .Select(row => new Overlap(row.UserId, row.BranchId, row.Name, row.WorkDate, row.StartMinute, row.EndMinute)).ToArray();
    }
}
