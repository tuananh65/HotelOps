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
            else
            {
                var allocation = await (from a in db.StaffSupplyAllocations.AsNoTracking()
                    join d in db.WorkdayAssignments on a.AssignmentId equals d.AssignmentId
                    join s in db.WorkdayShifts on d.ShiftId equals s.ShiftId
                    where a.UserId == actor.Id && a.Status != "CLOSED"
                    orderby a.AllocationId
                    select new { a.AllocationId, a.AssignmentId, d.WorkDate, s.Name }).FirstOrDefaultAsync(ct);
                if (allocation != null)
                {
                    var allocationKey = allocation.AllocationId.ToString();
                    var scheduled = await db.AuditLogs.AsNoTracking()
                        .Where(a => a.EntityType == "StaffSupplyAllocation" && a.EntityKey == allocationKey && a.Action == "RETURN_SCHEDULED")
                        .OrderBy(a => a.AuditId).Select(a => (DateTime?)a.OccurredAt).FirstOrDefaultAsync(ct);
                    block = new("SUPPLY_RETURN_PENDING", allocation.AssignmentId, allocation.WorkDate, allocation.Name,
                        scheduled.HasValue ? StaffSupplyService.ReturnDeadline(scheduled.Value) : null);
                }
                else if (await supplies.HasPendingMissingCustody(actor.Id, ct))
                    block = new("SUPPLY_VERIFICATION_PENDING");
            }
        }
        return new { canOperate, reason = canOperate ? null : "ACTIVE_SHIFT_REQUIRED", block, checkedAt = now };
    }
}

public sealed record ShiftAccessBlock(string Code, long? AssignmentId = null, DateOnly? WorkDate = null,
    string? ShiftName = null, DateTime? ReturnDueAt = null);
