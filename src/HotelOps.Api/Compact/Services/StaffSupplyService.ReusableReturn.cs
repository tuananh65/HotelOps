using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class StaffSupplyService
{
    private async Task<object> RequestReusableReturn(RequestMaterialReturnRequest input,CancellationToken ct)
    {
        Output.Require(input.BalanceId==0&&input.WarehouseId!=null&&decimal.Truncate(input.Quantity)==input.Quantity,"INVALID_RETURN_SOURCE",400);
        var position=await db.ReusablePositions.SingleOrDefaultAsync(p=>p.PositionId==input.PositionId,ct)??throw new ApiException(404,"CUSTODY_NOT_FOUND");
        await OwnHoldingAccess(position.BranchId,ct);
        Output.Require(position.UserId==actor.Id,"SUPPLY_OWNER_REQUIRED",403);
        var payload=JsonSerializer.Serialize(input);
        var prior=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="MaterialReturn"&&a.Action=="REQUESTED"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(prior!=null){Output.Require(prior.AfterJson==payload,"IDEMPOTENCY_KEY_REUSED");return new{returnId=prior.AuditId,alreadyApplied=true};}
        await RequireNoPendingCount(actor.Id,position.BranchId,ct);
        Output.Require(position.Status is "STAFF_HOLDING" or "DIRTY" or "DAMAGED","RETURN_SOURCE_UNAVAILABLE");
        Output.Require(position.Status=="STAFF_HOLDING"||input.Condition!="GOOD","RETURN_CONDITION_REQUIRES_REVIEW");
        Output.Require(input.Quantity<=position.Quantity,"RETURN_EXCEEDS_AVAILABLE");
        Output.Require(await db.Warehouses.AnyAsync(w=>w.WarehouseId==input.WarehouseId&&w.BranchId==position.BranchId&&w.IsActive,ct),"WAREHOUSE_UNAVAILABLE");
        audit.Add("MaterialReturn",position.PositionId,"REQUESTED",position.BranchId,after:input,key:input.OperationKey);
        await db.SaveChangesAsync(ct);
        var id=await db.AuditLogs.Where(a=>a.EntityType=="MaterialReturn"&&a.Action=="REQUESTED"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey).Select(a=>a.AuditId).SingleAsync(ct);
        return new{returnId=id,alreadyApplied=false};
    }

    private async Task<object> ConfirmReusableReturn(AuditLog requested,RequestMaterialReturnRequest request,ConfirmMaterialReturnRequest input,CancellationToken ct)
    {
        var source=await db.ReusablePositions.SingleAsync(p=>p.PositionId==request.PositionId,ct);
        await access.RequireRolePermission("STOREKEEPER","STOCK_RETURN_POST",source.BranchId,ct);
        var returnId=requested.AuditId;
        var payload=JsonSerializer.Serialize(new{returnId,input});
        var retry=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="MaterialReturn"&&a.Action=="CONFIRMED"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(retry!=null){Output.Require(retry.BeforeJson==payload,"IDEMPOTENCY_KEY_REUSED");return new{returnId,alreadyApplied=true};}
        Output.Require(!await db.AuditLogs.AnyAsync(a=>a.EntityType=="MaterialReturn"&&a.EntityKey==returnId.ToString()&&a.Action=="SHIFT_CLOSED",ct),"RETURN_EXCEEDS_AVAILABLE");
        Output.Require(input.Quantity>0&&SupplyMath.ValidQuantity(input.Quantity)&&decimal.Truncate(input.Quantity)==input.Quantity
            &&input.Condition is "GOOD" or "DAMAGED" or "DIRTY" or "EXPIRED" or "QUARANTINED","INVALID_RETURN_QUANTITY_OR_CONDITION",400);
        Output.Require(source.UserId==requested.ActorUserId&&source.Status is "STAFF_HOLDING" or "DIRTY" or "DAMAGED","RETURN_SOURCE_UNAVAILABLE");
        Output.Require(input.Condition!="GOOD"||(request.Condition=="GOOD"&&source.Status=="STAFF_HOLDING"),"RETURN_CONDITION_REQUIRES_REVIEW");
        Output.Require(await db.Warehouses.AnyAsync(w=>w.WarehouseId==request.WarehouseId&&w.BranchId==source.BranchId&&w.IsActive,ct),"WAREHOUSE_UNAVAILABLE");
        var confirmations=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="MaterialReturn"&&a.EntityKey==returnId.ToString()&&a.Action=="CONFIRMED").Select(a=>a.AfterJson).ToArrayAsync(ct);
        var confirmed=confirmations.Sum(j=>JsonDocument.Parse(j!).RootElement.GetProperty("quantity").GetDecimal());
        Output.Require(input.Quantity<=request.Quantity-confirmed,"RETURN_EXCEEDS_REQUEST");
        Output.Require(input.Quantity<=source.Quantity,"RETURN_EXCEEDS_AVAILABLE");
        // V2 has no reusable QUARANTINED/EXPIRED positions: keep these in DAMAGED
        // with their exact reported condition in the immutable return audit.
        var overdue=await ReusableShelfLifePolicy.Overdue(db,source.BranchId,source.ItemId,Now,ct);
        var status=input.Condition=="GOOD"&&!overdue?"READY":input.Condition=="DIRTY"?"DIRTY":"DAMAGED";
        var accounting=new ReusableAccounting(db,clock);
        var destination=await accounting.Position(source.BranchId,source.ItemId,status,request.WarehouseId,null,null,ct);
        var proposals=await ReusableAccounting.ReservedWriteOffs(db).Where(w=>w.PositionId==source.PositionId).ToArrayAsync(ct);
        if(proposals.Length>0 && input.Quantity>source.Quantity-proposals.Sum(p=>p.Quantity)){
            Output.Require(status=="DAMAGED" && input.Quantity==source.Quantity,"RETURN_DAMAGED_BATCH_REQUIRED");
            foreach(var proposal in proposals)proposal.PositionId=destination.PositionId;
            await db.SaveChangesAsync(ct);
        }
        await accounting.Move(source,destination,input.Quantity,actor.Id,input.OperationKey,"RECOVERY",request.Reason,ct);
        audit.Add("MaterialReturn",returnId,"CONFIRMED",source.BranchId,before:JsonSerializer.Deserialize<JsonElement>(payload),after:new{quantity=input.Quantity,input.Condition,request.PositionId,destinationPositionId=destination.PositionId},key:input.OperationKey);
        await db.SaveChangesAsync(ct);
        await FinishCountIfComplete(requested,input.OperationKey,ct);
        return new{returnId,alreadyApplied=false};
    }
}
