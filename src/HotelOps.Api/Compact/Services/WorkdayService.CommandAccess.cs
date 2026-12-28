using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Security;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkdayService
{
    public async Task<object> CommandAccess(long branchId,CancellationToken ct)
    {
        await access.Eligible(actor.Id,branchId,ct);
        var now = Now;
        var canOperate = await ShiftCommandAccess.CanOperate(db, actor.Id, branchId, now, ct);
        ShiftAccessBlock? block = null;
        if (!canOperate)
        {
            // Activation is blocked by previous custody in any branch, but expose only
            // the current employee's records. This explanation never grants access.
            var working = await (from a in db.WorkdayAssignments.AsNoTracking()
                join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
                join b in db.Branches on s.BranchId equals b.BranchId
                where a.UserId == actor.Id && a.Status == "WORKING" && a.EndedAt == null
                orderby a.WorkDate, a.AssignmentId
                select new { a.AssignmentId, a.WorkDate, s.Name, s.BranchId, s.EndMinute, b.Timezone }).FirstOrDefaultAsync(ct);
            if (working != null)
            {
                var expired = ShiftExpiryService.Boundary(working.WorkDate, working.EndMinute, working.Timezone) <= now;
                block = new(expired ? "PREVIOUS_SHIFT_OPEN" : working.BranchId != branchId ? "OTHER_BRANCH_SHIFT" : "SHIFT_NOT_ELIGIBLE",
                    working.AssignmentId, working.WorkDate, working.Name);
            }
            else if (await supplies.HasPendingMissingCustody(actor.Id, ct))
            {
                block = new("SUPPLY_VERIFICATION_PENDING");
            }
            else
            {
                var timezone = await db.Branches.AsNoTracking().Where(b => b.BranchId == branchId)
                    .Select(b => b.Timezone).SingleAsync(ct);
                var housekeeping = from s in db.WorkdayShifts.AsNoTracking()
                    join r in db.Roles on s.RoleId equals r.RoleId
                    where r.Code == "HK_STAFF"
                    select s;
                block = await ScheduledShiftNotices(db.WorkdayAssignments.AsNoTracking(), housekeeping,
                    actor.Id, branchId, now, timezone).FirstOrDefaultAsync(ct);
            }
        }
        return new { canOperate, reason = canOperate ? null : "ACTIVE_SHIFT_REQUIRED", block, checkedAt = now };
    }

    public static IQueryable<ShiftAccessBlock> ScheduledShiftNotices(IQueryable<WorkdayAssignment> assignments,
        IQueryable<WorkdayShift> shifts, long userId, long branchId, DateTime now, string timezone)
    {
        var local = TimeZoneInfo.ConvertTimeFromUtc(now, TimeZoneInfo.FindSystemTimeZoneById(timezone));
        var today = DateOnly.FromDateTime(local);
        var minute = local.Hour * 60 + local.Minute;
        // A later assignment on the same day takes precedence over an earlier completed shift.
        return from a in assignments
            join s in shifts on a.ShiftId equals s.ShiftId
            where a.UserId == userId && s.BranchId == branchId && a.WorkDate == today
                && ((a.Status == "PLANNED" && s.IsActive && s.EndMinute > minute && a.StartedAt == null && a.EndedAt == null)
                    || (a.Status == "ENDED" && a.StartedAt != null && a.EndedAt >= a.StartedAt && a.EndedAt <= now))
            orderby a.Status == "PLANNED" descending, s.StartMinute
            select new ShiftAccessBlock(a.Status == "PLANNED" ? "SHIFT_NOT_STARTED" : "SHIFT_ENDED_TODAY",
                a.AssignmentId, a.WorkDate, s.Name, null);
    }
}

public sealed record ShiftAccessBlock(string Code, long? AssignmentId = null, DateOnly? WorkDate = null,
    string? ShiftName = null, DateTime? ReturnDueAt = null);
