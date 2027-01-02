using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class StaffSupplyService
{
    public Task<object> RecordPersonalUse(long balanceId,PersonalMaterialUseRequest input,CancellationToken ct)=>atomic.Run<object>(async()=>{
        Output.Key(input.OperationKey);await Lock(db,ct);
        var balance=await db.StaffSupplyBalances.SingleOrDefaultAsync(b=>b.BalanceId==balanceId,ct)
            ??throw new ApiException(404,"SUPPLY_BALANCE_NOT_FOUND");
        var allocation=await LoadAllocation(balance.AllocationId,ct);
        await OwnHoldingAccess(allocation.BranchId,ct);
        Output.Require(allocation.UserId==actor.Id,"SUPPLY_OWNER_REQUIRED",403);
        var payload=JsonSerializer.Serialize(new{balanceId,input});
        var retry=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="StaffSupplyBalance"
            &&a.Action=="PERSONAL_USE"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(retry!=null){Output.Require(retry.BeforeJson==payload,"IDEMPOTENCY_KEY_REUSED");return new{balanceId,alreadyApplied=true};}
        Output.Version(balance.RowVersion,input.RowVersion);
        var itemCode=await db.InventoryItems.Where(i=>i.ItemId==balance.ItemId).Select(i=>i.Code).SingleAsync(ct);
        if(await access.HasRole("HK_STAFF",allocation.BranchId,ct))
            Output.Require(!WorkService.CleaningMaterials.Any(i=>!i.Linen&&i.Code==itemCode),"ROOM_AMENITY_CHECKLIST_REQUIRED",409);
        var assignment=await db.WorkdayAssignments.SingleAsync(a=>a.AssignmentId==allocation.AssignmentId,ct);
        Output.Require(assignment.Status=="WORKING"&&assignment.EndedAt==null,"ACTIVE_SHIFT_REQUIRED");
        // HK retains custody until manual closure, including finishing work after the scheduled end.
        await AllocationActive(allocation,ct,allowFinishing:true);
        Output.Require(input.Quantity>0&&SupplyMath.ValidQuantity(input.Quantity),"INVALID_USAGE_QUANTITIES",400);
        Output.Require(input.Note==null||input.Note.Length<=2000,"NOTE_TOO_LONG",400);
        Output.Require(await db.ItemLifecycleProfiles.AsNoTracking().AnyAsync(p=>p.BranchId==allocation.BranchId
            &&p.ItemId==balance.ItemId&&p.Classification=="CONSUMABLE",ct),"CONSUMABLE_CLASSIFICATION_REQUIRED");
        var available=await StockBatchAccounting.StaffAvailable(db,balance,Now,ct);
        Output.Require(input.Quantity<=available,"STAFF_SUPPLIES_INSUFFICIENT");
        SupplyMath.RequireWhole(input.Quantity,available);
        balance.Used+=input.Quantity;
        var ledger=new StaffSupplyLedger{BalanceId=balanceId,Kind="USE",Quantity=input.Quantity,
            OperationKey=input.OperationKey,ActorUserId=actor.Id,OccurredAt=Now};
        db.StaffSupplyLedgers.Add(ledger);
        await db.SaveChangesAsync(ct);
        await new StockBatchAccounting(db,clock).Consume(ledger,ct);
        audit.Add("StaffSupplyBalance",balanceId,"PERSONAL_USE",allocation.BranchId,
            before:JsonSerializer.Deserialize<JsonElement>(payload),after:new{input.Quantity,input.Note,allocation.AssignmentId},key:input.OperationKey);
        await db.SaveChangesAsync(ct);
        return new{balanceId,alreadyApplied=false};
    },ct);
}
