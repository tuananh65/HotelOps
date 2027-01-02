using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class StaffSupplyService
{
    private sealed record ReturnShift(long? AssignmentId, string Name, DateOnly WorkDate);

    public async Task<object> Returns(long branchId,CancellationToken ct)
    {
        var keeper=await access.HasRole("STOREKEEPER",branchId,ct)&&await access.Allows("STOCK_RETURN_POST",branchId,ct:ct);
        if(!keeper)await OwnHoldingAccess(branchId,ct);
        var rows=await (from row in db.AuditLogs.AsNoTracking()
            join user in db.Users on row.ActorUserId equals user.UserId
            where row.BranchId==branchId && row.EntityType=="MaterialReturn" && row.Action=="REQUESTED"
                && (keeper || row.ActorUserId==actor.Id)
            let closed=db.AuditLogs.Any(a=>a.EntityType=="MaterialReturn" && a.EntityKey==row.AuditId.ToString() && a.Action=="SHIFT_CLOSED")
            orderby row.AuditId descending
            select new {row.AuditId,row.OccurredAt,row.AfterJson,row.ActorUserId,row.OperationKey,user.FullName,closed}).ToArrayAsync(ct);
        // Only the end-of-shift audit binds requests (including reusable items) to a duty.
        var shifts = new Dictionary<(long UserId, Guid OperationKey), ReturnShift>();
        var shiftReturns = await (from allocation in db.StaffSupplyAllocations.AsNoTracking()
            join log in db.AuditLogs on allocation.AllocationId.ToString() equals log.EntityKey
            join duty in db.WorkdayAssignments on allocation.AssignmentId equals duty.AssignmentId
            join shift in db.WorkdayShifts on duty.ShiftId equals shift.ShiftId
            where allocation.BranchId == branchId && shift.BranchId == branchId && duty.UserId == allocation.UserId
                && (keeper || allocation.UserId == actor.Id)
                && log.EntityType == "StaffSupplyAllocation" && log.Action == "SHIFT_RETURN_REQUESTED"
                && log.BranchId == branchId && log.ActorUserId == allocation.UserId
            select new { allocation.AssignmentId, allocation.UserId, allocation.Status, shift.Name, duty.WorkDate, log.AfterJson }).ToArrayAsync(ct);
        foreach (var shift in shiftReturns)
        {
            using var payload = JsonDocument.Parse(shift.AfterJson!);
            if (!payload.RootElement.TryGetProperty("requests", out var keys)) continue;
            var info = new ReturnShift(keeper && shift.Status != "CLOSED" ? shift.AssignmentId : null, shift.Name, shift.WorkDate);
            foreach (var key in keys.EnumerateArray())
                shifts[(shift.UserId, key.GetGuid())] = info;
        }
        var counts=await db.AuditLogs.AsNoTracking().Where(a=>a.BranchId==branchId && a.EntityType=="MaterialReturn"
            && a.Action=="CONFIRMED" && (keeper || db.AuditLogs.Any(r=>r.AuditId.ToString()==a.EntityKey && r.ActorUserId==actor.Id)))
            .Select(a=>new{a.EntityKey,a.AfterJson}).ToArrayAsync(ct);
        var confirmedById=counts.GroupBy(c=>c.EntityKey).ToDictionary(g=>g.Key,
            g=>g.Sum(c=>JsonSerializer.Deserialize<JsonElement>(c.AfterJson!).GetProperty("quantity").GetDecimal()));
        var result=new List<object>();
        var history=0;
        foreach(var row in rows){
            var request=JsonSerializer.Deserialize<RequestMaterialReturnRequest>(row.AfterJson!)!;
            var confirmed=confirmedById.GetValueOrDefault(row.AuditId.ToString());
            if((row.closed || confirmed>=request.Quantity) && ++history>100)continue;
            var itemName=request.PositionId!=null
                ?await (from p in db.ReusablePositions join i in db.InventoryItems on p.ItemId equals i.ItemId where p.PositionId==request.PositionId select i.Name).SingleAsync(ct)
                :await (from b in db.StaffSupplyBalances join i in db.InventoryItems on b.ItemId equals i.ItemId where b.BalanceId==request.BalanceId select i.Name).SingleAsync(ct);
            var shift = row.ActorUserId is long userId ? shifts.GetValueOrDefault((userId, row.OperationKey)) : null;
            result.Add(new{returnId=row.AuditId,createdAt=row.OccurredAt,assignmentId=shift?.AssignmentId,shiftName=shift?.Name,workDate=shift?.WorkDate,
                request.PositionId,request.BalanceId,request.Quantity,confirmed,request.Condition,request.Reason,
                userId=row.ActorUserId,employee=row.FullName,itemName,shiftClosed=row.closed,canConfirm=keeper&&!row.closed&&confirmed<request.Quantity});
        }
        return result;
    }
    public Task<object> RequestReturn(RequestMaterialReturnRequest input,CancellationToken ct)=>atomic.Run<object>(async()=>{
        Output.Key(input.OperationKey);await Lock(db,ct);Output.Reason(input.Reason);
        Output.Require(input.Quantity>0&&SupplyMath.ValidQuantity(input.Quantity)&&input.Condition is "GOOD" or "DAMAGED" or "DIRTY" or "EXPIRED" or "QUARANTINED","INVALID_RETURN_QUANTITY_OR_CONDITION",400);
        if(input.PositionId!=null)return await RequestReusableReturn(input,ct);
        Output.Require(input.WarehouseId==null,"INVALID_RETURN_SOURCE",400);
        var balance=await db.StaffSupplyBalances.SingleOrDefaultAsync(b=>b.BalanceId==input.BalanceId,ct)??throw new ApiException(404,"SUPPLY_BALANCE_NOT_FOUND");
        var allocation=await LoadAllocation(balance.AllocationId,ct);
        await OwnHoldingAccess(allocation.BranchId,ct);Output.Require(allocation.UserId==actor.Id,"SUPPLY_OWNER_REQUIRED",403);
        var payload=JsonSerializer.Serialize(input);
        var prior=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="MaterialReturn"&&a.Action=="REQUESTED"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(prior!=null){Output.Require(prior.AfterJson==payload,"IDEMPOTENCY_KEY_REUSED");return new{returnId=prior.AuditId,alreadyApplied=true};}
        await RequireNoPendingCount(actor.Id,allocation.BranchId,ct);
        Output.Require(allocation.Status!="CLOSED"&&input.Quantity<=SupplyMath.Remaining(balance)-balance.Reserved,"RETURN_EXCEEDS_AVAILABLE");
        SupplyMath.RequireWhole(input.Quantity,SupplyMath.Remaining(balance)-balance.Reserved);
        audit.Add("MaterialReturn",balance.BalanceId,"REQUESTED",allocation.BranchId,after:input,key:input.OperationKey);
        await db.SaveChangesAsync(ct);
        var id=await db.AuditLogs.Where(a=>a.EntityType=="MaterialReturn"&&a.Action=="REQUESTED"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey).Select(a=>a.AuditId).SingleAsync(ct);
        return new{returnId=id,alreadyApplied=false};
    },ct);

    public Task<object> ConfirmReturn(long returnId,ConfirmMaterialReturnRequest input,CancellationToken ct)=>atomic.Run<object>(async()=>{
        Output.Key(input.OperationKey);await Lock(db,ct);
        var requested=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.AuditId==returnId&&a.EntityType=="MaterialReturn"&&a.Action=="REQUESTED",ct)
            ??throw new ApiException(404,"RETURN_REQUEST_NOT_FOUND");
        var request=JsonSerializer.Deserialize<RequestMaterialReturnRequest>(requested.AfterJson!)!;
        if(request.PositionId!=null)return await ConfirmReusableReturn(requested,request,input,ct);
        var balance=await db.StaffSupplyBalances.SingleAsync(b=>b.BalanceId==request.BalanceId,ct);
        var allocation=await LoadAllocation(balance.AllocationId,ct);
        await access.RequireRolePermission("STOREKEEPER","STOCK_RETURN_POST",allocation.BranchId,ct);
        var payload=JsonSerializer.Serialize(new{returnId,input});
        var retry=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="MaterialReturn"&&a.Action=="CONFIRMED"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(retry!=null){Output.Require(retry.BeforeJson==payload,"IDEMPOTENCY_KEY_REUSED");return new{returnId,alreadyApplied=true};}
        Output.Require(!await db.AuditLogs.AnyAsync(a=>a.EntityType=="MaterialReturn"&&a.EntityKey==returnId.ToString()&&a.Action=="SHIFT_CLOSED",ct),"RETURN_EXCEEDS_AVAILABLE");
        Output.Require(input.Quantity>0&&SupplyMath.ValidQuantity(input.Quantity)&&input.Condition is "GOOD" or "DAMAGED" or "DIRTY" or "EXPIRED" or "QUARANTINED","INVALID_RETURN_QUANTITY_OR_CONDITION",400);
        Output.Require(input.Condition!="GOOD"||request.Condition=="GOOD","RETURN_CONDITION_REQUIRES_REVIEW");
        var confirmations=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="MaterialReturn"&&a.EntityKey==returnId.ToString()&&a.Action=="CONFIRMED").Select(a=>a.AfterJson).ToArrayAsync(ct);
        var confirmed=confirmations.Sum(j=>JsonDocument.Parse(j!).RootElement.GetProperty("quantity").GetDecimal());
        Output.Require(input.Quantity<=request.Quantity-confirmed,"RETURN_EXCEEDS_REQUEST");
        SupplyMath.RequireWhole(input.Quantity,request.Quantity-confirmed);
        Output.Require(allocation.Status!="CLOSED"&&input.Quantity<=SupplyMath.Remaining(balance)-balance.Reserved,"RETURN_EXCEEDS_AVAILABLE");
        var lines=await documents.PostStaffSupply(allocation,[(balance,input.Quantity)],"RETURN",input.OperationKey,null,ct,returnCondition:input.Condition);
        balance.Returned+=input.Quantity;Ledger(balance,"RETURN",input.Quantity,input.OperationKey,documentLineId:lines[balance.BalanceId]);
        audit.Add("MaterialReturn",returnId,"CONFIRMED",allocation.BranchId,before:JsonSerializer.Deserialize<JsonElement>(payload),after:new{quantity=input.Quantity,input.Condition,lineId=lines[balance.BalanceId]},key:input.OperationKey);
        await db.SaveChangesAsync(ct);
        await FinishCountIfComplete(requested,input.OperationKey,ct);
        return new{returnId,alreadyApplied=false};
    },ct);
}
