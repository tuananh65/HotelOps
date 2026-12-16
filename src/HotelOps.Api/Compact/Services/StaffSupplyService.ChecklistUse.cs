using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class StaffSupplyService
{
    internal async Task<long[]> CommitChecklistUse(WorkItem work,WorkAssignment assignment,long? materialDuty,long item,long unit,decimal quantity,CancellationToken ct)
    {
        Output.Require(db.Database.CurrentTransaction!=null,"SUPPLY_TRANSACTION_REQUIRED");
        Output.Require(work.Kind is "CLEANING" or "REWORK"&&work.Status=="IN_PROGRESS"
            &&assignment.WorkId==work.WorkId&&assignment.AssigneeUserId==actor.Id&&assignment.AssignmentStatus=="ACTIVE"&&assignment.EndedAt==null,"CURRENT_ASSIGNEE_REQUIRED",403);
        await Lock(db,ct);
        var balances=await (from b in db.StaffSupplyBalances join a in db.StaffSupplyAllocations on b.AllocationId equals a.AllocationId
            where a.BranchId==work.BranchId&&a.UserId==actor.Id&&a.AssignmentId==materialDuty&&a.Status!="CLOSED"
                &&b.ItemId==item&&b.UnitId==unit orderby b.BalanceId select b).ToArrayAsync(ct);
        var ids=new List<long>();
        foreach(var balance in balances){
            var used=Math.Min(quantity,await StockBatchAccounting.StaffAvailable(db,balance,Now,ct));
            if(used<=0)continue;
            balance.Used+=used;
            var ledger=new StaffSupplyLedger{BalanceId=balance.BalanceId,Kind="USE",Quantity=used,WorkId=work.WorkId,
                OperationKey=Guid.NewGuid(),ActorUserId=actor.Id,OccurredAt=Now};
            db.StaffSupplyLedgers.Add(ledger);await db.SaveChangesAsync(ct);
            await new StockBatchAccounting(db,clock).Consume(ledger,ct);
            ids.Add(ledger.LedgerId);quantity-=used;if(quantity==0)break;
        }
        Output.Require(quantity==0,"STAFF_SUPPLIES_INSUFFICIENT");
        return ids.ToArray();
    }
}
