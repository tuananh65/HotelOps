using Microsoft.EntityFrameworkCore;
using HotelOps.Api.Compact.Infrastructure;

namespace HotelOps.Api.Compact.Services;

public sealed partial class StaffSupplyService
{
    public async Task<object> LinenCustody(long branch,long duty,CancellationToken ct)
    {
        await OwnHoldingAccess(branch,ct);
        Output.Require(await (from a in db.WorkdayAssignments join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
            join r in db.Roles on s.RoleId equals r.RoleId
            where a.AssignmentId==duty&&a.UserId==actor.Id&&s.BranchId==branch&&r.Code=="HK_STAFF"&&a.Status=="WORKING"&&a.EndedAt==null
            select a.AssignmentId).AnyAsync(ct),"SUPPLY_OWNER_REQUIRED",403);
        var items=await (from i in db.InventoryItems.AsNoTracking() join c in db.ReferenceValues on i.CategoryId equals c.ReferenceId
            join p in db.ItemLifecycleProfiles on i.ItemId equals p.ItemId
            where c.Code=="LINEN"&&p.BranchId==branch&&p.Classification=="REUSABLE"
            orderby i.Name select new{i.ItemId,i.Code,i.Name}).ToArrayAsync(ct);
        var rows=new List<object>();
        foreach(var item in items){
            var value=await CleanLinenCustody.Read(db,branch,actor.Id,duty,item.ItemId,Now,ct);
            rows.Add(new{item.ItemId,item.Code,item.Name,value.Received,value.Placed,value.Returned,value.Remaining,value.UnverifiedQuantity});
        }
        return new{assignmentId=duty,items=rows};
    }
}
