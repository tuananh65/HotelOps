using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class StaffSupplyService
{
    private sealed record ReceiptSnapshot(string Payload,long AllocationId);

    public async Task<object> Handovers(long branchId,CancellationToken ct)
    {
        await OwnHoldingAccess(branchId,ct);
        var issues=await (from d in db.InventoryDocuments.AsNoTracking()
            join request in db.InventoryDocuments on d.SourceDocumentId equals request.DocumentId
            where d.BranchId==branchId&&d.Kind=="ISSUE"&&d.PostedAt!=null&&d.ReceivingRoomId==null
                &&request.Kind=="MATERIAL_REQUEST"&&request.CreatedBy==actor.Id
            orderby d.DocumentId descending select d).Take(100).ToArrayAsync(ct);
        var result=new List<object>();
        foreach(var issue in issues){
            var lines=await db.InventoryDocumentLines.AsNoTracking().Where(l=>l.DocumentId==issue.DocumentId).ToArrayAsync(ct);
            var quantities=new List<object>();
            foreach(var line in lines){
                var received=await Received(line.LineId,ct);
                quantities.Add(new{line.LineId,line.ItemId,issued=line.BaseQty,received,outstanding=line.BaseQty-received});
            }
            result.Add(new{issue.DocumentId,issue.DocumentNo,issue.SourceDocumentId,issue.PostedAt,lines=quantities});
        }
        return result;
    }

    private async Task<decimal> Received(long lineId,CancellationToken ct)
    {
        var consumable=await db.StaffSupplyLedgers.Where(l=>l.DocumentLineId==lineId&&l.Kind=="ADDITIONAL").SumAsync(l=>(decimal?)l.Quantity,ct)??0;
        var reusable=await db.ReusableMovements.Where(m=>m.DocumentLineId==lineId&&m.Kind=="RECEIPT")
            .SumAsync(m=>(decimal?)m.Quantity,ct)??0;
        return consumable+reusable;
    }

    public Task<object> Receive(long documentId,ConfirmMaterialReceiptRequest input,CancellationToken ct)=>atomic.Run<object>(async()=>{
        Output.Key(input.OperationKey);await Lock(db,ct);
        var issue=await db.InventoryDocuments.SingleOrDefaultAsync(d=>d.DocumentId==documentId,ct)??throw new ApiException(404,"DOCUMENT_NOT_FOUND");
        await OwnHoldingAccess(issue.BranchId,ct);
        var request=await db.InventoryDocuments.SingleOrDefaultAsync(d=>d.DocumentId==issue.SourceDocumentId,ct);
        Output.Require(issue.Kind=="ISSUE"&&issue.PostedAt!=null&&issue.ReceivingRoomId==null&&request?.Kind=="MATERIAL_REQUEST","EMPLOYEE_ISSUE_REQUIRED");
        Output.Require(request!.CreatedBy==actor.Id,"SUPPLY_OWNER_REQUIRED",403);
        Output.Require(input.Lines.Count is >0 and <=100&&input.Lines.Select(l=>l.LineId).Distinct().Count()==input.Lines.Count
            &&input.Lines.All(l=>l.Quantity>=0&&SupplyMath.ValidQuantity(l.Quantity)),"INVALID_RECEIPT_QUANTITIES",400);
        var payload=JsonSerializer.Serialize(new{documentId,lines=input.Lines.OrderBy(l=>l.LineId),input.DiscrepancyReason});
        var prior=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="MaterialReceipt"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(prior!=null){var saved=JsonSerializer.Deserialize<ReceiptSnapshot>(prior.AfterJson!)!;
            Output.Require(saved.Payload==payload,"IDEMPOTENCY_KEY_REUSED");return new{allocationId=saved.AllocationId,alreadyApplied=true};}
        Output.Require(!await db.StockMovements.AnyAsync(m=>m.ReversalOfMovementId!=null&&db.StockMovements.Any(o=>o.MovementId==m.ReversalOfMovementId&&db.InventoryDocumentLines.Any(l=>l.LineId==o.LineId&&l.DocumentId==documentId)),ct),"ISSUE_REVERSED");
        var shift=await (from a in db.WorkdayAssignments join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
            where a.UserId==actor.Id&&s.BranchId==issue.BranchId&&a.Status=="WORKING"&&a.StartedAt!=null&&a.EndedAt==null
            select a).SingleOrDefaultAsync(ct);
        Output.Require(shift!=null,"ACTIVE_SHIFT_REQUIRED");
        await HotelOps.Api.Compact.Security.ShiftCommandAccess.Require(db,actor.Id,issue.BranchId,Now,ct);
        var allocation=await db.StaffSupplyAllocations.SingleOrDefaultAsync(a=>a.AssignmentId==shift!.AssignmentId,ct);
        if(allocation==null){allocation=new StaffSupplyAllocation{BranchId=issue.BranchId,UserId=actor.Id,AssignmentId=shift!.AssignmentId,Status="OPEN",CreatedAt=Now};
            db.StaffSupplyAllocations.Add(allocation);await db.SaveChangesAsync(ct);}
        Output.Require(allocation.Status!="CLOSED","SUPPLY_ALLOCATION_CLOSED");
        var lines=await db.InventoryDocumentLines.Where(l=>l.DocumentId==documentId).ToArrayAsync(ct);
        Output.Require(input.Lines.Count==lines.Length&&input.Lines.All(l=>lines.Any(s=>s.LineId==l.LineId)),"ALL_RECEIPT_LINES_REQUIRED",400);
        foreach(var selected in input.Lines){
            var line=lines.Single(l=>l.LineId==selected.LineId);var received=await Received(line.LineId,ct);
            Output.Require(selected.Quantity<=line.BaseQty-received,"RECEIPT_EXCEEDS_OUTSTANDING");
            if(selected.Quantity<line.BaseQty-received)Output.Reason(input.DiscrepancyReason);
            if(selected.Quantity==0)continue;
            var profile=await db.ItemLifecycleProfiles.SingleAsync(p=>p.BranchId==issue.BranchId&&p.ItemId==line.ItemId,ct);
            if(profile.Classification=="REUSABLE"){
                Output.Require(decimal.Truncate(selected.Quantity)==selected.Quantity,"INVALID_SUPPLY_QUANTITY",400);
                var accounting=new ReusableAccounting(db,clock);
                var transit=await accounting.Position(issue.BranchId,line.ItemId,"IN_TRANSIT",null,actor.Id,null,ct);
                var holding=await accounting.Position(issue.BranchId,line.ItemId,"STAFF_HOLDING",null,actor.Id,null,ct);
                await accounting.Move(transit,holding,selected.Quantity,actor.Id,input.OperationKey,"RECEIPT",input.DiscrepancyReason??"Employee physical receipt",ct,documentLine:line.LineId,postWarehouse:false);
            }else{
                Output.Require(profile.Classification=="CONSUMABLE","CONSUMABLE_CLASSIFICATION_REQUIRED");
                var unit=await db.InventoryItems.Where(i=>i.ItemId==line.ItemId).Select(i=>i.BaseUnitId).SingleAsync(ct);
                var balance=await db.StaffSupplyBalances.SingleOrDefaultAsync(b=>b.AllocationId==allocation.AllocationId&&b.ItemId==line.ItemId,ct);
                if(balance==null){balance=new StaffSupplyBalance{AllocationId=allocation.AllocationId,ItemId=line.ItemId,WarehouseId=issue.SourceWarehouseId!.Value,UnitId=unit};
                    db.StaffSupplyBalances.Add(balance);await db.SaveChangesAsync(ct);}
                Output.Require(balance.WarehouseId==issue.SourceWarehouseId,"STAFF_WAREHOUSE_MISMATCH");
                balance.AdditionalIssued+=selected.Quantity;
                var ledger=new StaffSupplyLedger{BalanceId=balance.BalanceId,Kind="ADDITIONAL",Quantity=selected.Quantity,DocumentLineId=line.LineId,
                    ActorUserId=actor.Id,OperationKey=new Guid(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes($"{input.OperationKey}:{line.LineId}"))[..16]),OccurredAt=Now};
                db.StaffSupplyLedgers.Add(ledger);await db.SaveChangesAsync(ct);
                await new StockBatchAccounting(db,clock).Receive(ledger,ct);
            }
        }
        audit.Add("MaterialReceipt",documentId,"RECEIVED",issue.BranchId,after:new ReceiptSnapshot(payload,allocation.AllocationId),key:input.OperationKey);
        await db.SaveChangesAsync(ct);return new{allocationId=allocation.AllocationId,alreadyApplied=false};
    },ct);
}
