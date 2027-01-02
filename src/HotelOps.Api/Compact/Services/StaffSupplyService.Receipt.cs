using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class StaffSupplyService
{
    internal const string FullReceiptReason = "Nhân viên đã nhận đủ vật tư";
    private sealed record ReceiptSnapshot(string Payload, long AllocationId,
        IReadOnlyDictionary<long, string>? Shortages = null);

    public async Task<object> Handovers(long branchId,CancellationToken ct)
    {
        await OwnHoldingAccess(branchId,ct);
        return await OpenHandovers(branchId,null,ct);
    }

    private sealed record HandoverLine(long LineId,long ItemId,string ItemName,decimal? Issued,decimal Received,decimal? Outstanding);
    private sealed record Handover(long DocumentId,string DocumentNo,long? SourceDocumentId,DateTime? PostedAt,HandoverLine[] Lines);

    private async Task<Handover[]> OpenHandovers(long branchId,long? workId,CancellationToken ct)
    {
        var rows=await (from issue in db.InventoryDocuments.AsNoTracking()
            join request in db.InventoryDocuments on issue.SourceDocumentId equals request.DocumentId
            join line in db.InventoryDocumentLines on issue.DocumentId equals line.DocumentId
            join item in db.InventoryItems on line.ItemId equals item.ItemId
            where issue.BranchId==branchId && request.BranchId==branchId && issue.Kind=="ISSUE"
                && issue.PostedAt!=null && issue.ReceivingRoomId==null && request.Kind=="MATERIAL_REQUEST"
                && request.CreatedBy==actor.Id && (workId==null||request.SourceWorkId==workId) && !db.StockMovements.Any(m=>m.LineId==line.LineId &&
                    db.StockMovements.Any(r=>r.ReversalOfMovementId==m.MovementId))
            let received=(db.StaffSupplyLedgers.Where(l=>l.DocumentLineId==line.LineId && l.Kind=="ADDITIONAL")
                    .Sum(l=>(decimal?)l.Quantity)??0) +
                (db.ReusableMovements.Where(m=>m.DocumentLineId==line.LineId && m.Kind=="RECEIPT")
                    .Sum(m=>(decimal?)m.Quantity)??0)
            orderby issue.DocumentId descending,line.LineNo
            select new {issue.DocumentId,issue.DocumentNo,issue.SourceDocumentId,issue.PostedAt,
                line.LineId,line.ItemId,itemName=item.Name,issued=line.BaseQty,received,outstanding=line.BaseQty-received}).ToArrayAsync(ct);
        return rows.GroupBy(r=>new{r.DocumentId,r.DocumentNo,r.SourceDocumentId,r.PostedAt})
            .Where(g=>g.Any(r=>r.outstanding>0)).Select(g=>new Handover(g.Key.DocumentId,g.Key.DocumentNo,g.Key.SourceDocumentId,g.Key.PostedAt,
                g.Select(r=>new HandoverLine(r.LineId,r.ItemId,r.itemName,r.issued,r.received,r.outstanding)).ToArray())).ToArray();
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
        Output.Require(issue.Kind=="ISSUE"&&issue.PostedAt!=null&&issue.ReceivingRoomId==null&&request?.Kind=="MATERIAL_REQUEST"&&request.BranchId==issue.BranchId,"EMPLOYEE_ISSUE_REQUIRED");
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
        // An outstanding issue may be collected on a later active shift by its original owner.
        await RequireNoPendingCount(actor.Id,issue.BranchId,ct);
        var lines = await db.InventoryDocumentLines.Where(l => l.DocumentId == documentId).ToDictionaryAsync(l => l.LineId, ct);
        Output.Require(input.Lines.Count == lines.Count && input.Lines.All(l => lines.ContainsKey(l.LineId)), "ALL_RECEIPT_LINES_REQUIRED", 400);
        var hasLineReasons = input.Lines.Any(l => l.DiscrepancyReason != null);
        var shortages = new Dictionary<long, string>();
        foreach (var selected in input.Lines)
        {
            var outstanding = lines[selected.LineId].BaseQty - await Received(selected.LineId, ct);
            Output.Require(selected.Quantity <= outstanding, "RECEIPT_EXCEEDS_OUTSTANDING");
            SupplyMath.RequireWhole(selected.Quantity, outstanding.GetValueOrDefault());
            if (selected.Quantity < outstanding)
            {
                // Zero receipts have no movement, so the audit must also identify each short line.
                shortages[selected.LineId] = Output.Reason(hasLineReasons ? selected.DiscrepancyReason : input.DiscrepancyReason);
            }
        }
        var allocation=await db.StaffSupplyAllocations.SingleOrDefaultAsync(a=>a.AssignmentId==shift!.AssignmentId,ct);
        if(allocation==null){allocation=new StaffSupplyAllocation{BranchId=issue.BranchId,UserId=actor.Id,AssignmentId=shift!.AssignmentId,Status="OPEN",CreatedAt=Now};
            db.StaffSupplyAllocations.Add(allocation);await db.SaveChangesAsync(ct);}
        Output.Require(allocation.Status!="CLOSED","SUPPLY_ALLOCATION_CLOSED");
        foreach (var selected in input.Lines.Where(l => l.Quantity > 0))
        {
            var reason = shortages.GetValueOrDefault(selected.LineId, FullReceiptReason);
            await CreditReceiptLine(issue, lines[selected.LineId], allocation, selected.Quantity, input.OperationKey, reason, ct);
        }
        audit.Add("MaterialReceipt",documentId,"RECEIVED",issue.BranchId,after:new ReceiptSnapshot(payload,allocation.AllocationId,shortages),key:input.OperationKey);
        await db.SaveChangesAsync(ct);
        if(request.Status=="FULLY_ISSUED"&&!await DocumentService.AwaitingReceipt(db,[request.DocumentId]).AnyAsync(ct))
            await documents.CompleteReceivedRequest(request,input.OperationKey,ct);
        return new{allocationId=allocation.AllocationId,alreadyApplied=false};
    },ct);

    internal async Task ValidatePersonalIssue(InventoryDocument issue,InventoryDocument request,CancellationToken ct)
    {
        await documents.ValidateLinenFulfillment(request,ct);
        Output.Require(db.Database.CurrentTransaction!=null,"SUPPLY_TRANSACTION_REQUIRED");
        await access.RequireRolePermission("STOREKEEPER","STOCK_ISSUE_POST",issue.BranchId,ct);
        Output.Require(issue.PostedBy==actor.Id&&issue.PostedAt!=null&&issue.Kind=="ISSUE"&&issue.SourceDocumentId==request.DocumentId
            &&request.ReceivingRoomId==null&&request.SourceWorkId==null,"EMPLOYEE_ISSUE_REQUIRED");
        var provenance=await db.AuditLogs.AsNoTracking().SingleAsync(a=>a.EntityType=="PersonalMaterialRequest"&&a.Action=="REQUESTED"
            &&a.EntityKey==request.DocumentId.ToString()&&a.ActorUserId==request.CreatedBy&&a.BranchId==request.BranchId,ct);
        using var context=JsonDocument.Parse(provenance.AfterJson!);
        var assignmentId=context.RootElement.GetProperty("AssignmentId").GetInt64();
        Output.Require(await (from assignment in db.WorkdayAssignments join shift in db.WorkdayShifts on assignment.ShiftId equals shift.ShiftId
            join role in db.Roles on shift.RoleId equals role.RoleId
            where assignment.AssignmentId==assignmentId&&assignment.UserId==request.CreatedBy&&assignment.Status=="WORKING"
                &&assignment.StartedAt!=null&&assignment.StartedAt<=Now&&assignment.EndedAt==null&&shift.BranchId==issue.BranchId
                &&shift.IsActive&&role.IsActive&&role.Code=="HK_STAFF" select assignment.AssignmentId).AnyAsync(ct),"ACTIVE_SHIFT_REQUIRED",403);
        await HotelOps.Api.Compact.Security.ShiftCommandAccess.Require(db,request.CreatedBy,issue.BranchId,Now,ct,"MR_CREATE",true);
        // The issue settles coordination only. Receipt still requires the employee's count.
        await documents.CompleteLinkedLinenWork(request, issue.PostedAt!.Value, ct);
    }

    private async Task CreditReceiptLine(InventoryDocument issue,InventoryDocumentLine line,StaffSupplyAllocation allocation,
        decimal quantity,Guid key,string reason,CancellationToken ct)
    {
            var profile=await db.ItemLifecycleProfiles.SingleAsync(p=>p.BranchId==issue.BranchId&&p.ItemId==line.ItemId,ct);
            if(profile.Classification=="REUSABLE"){
                Output.Require(decimal.Truncate(quantity)==quantity,"INVALID_SUPPLY_QUANTITY",400);
                var accounting=new ReusableAccounting(db,clock);
                var transit=await accounting.Position(issue.BranchId,line.ItemId,"IN_TRANSIT",null,allocation.UserId,null,ct);
                var holding=await accounting.Position(issue.BranchId,line.ItemId,"STAFF_HOLDING",null,allocation.UserId,null,ct);
                await accounting.Move(transit,holding,quantity,actor.Id,key,"RECEIPT",reason,ct,documentLine:line.LineId,postWarehouse:false);
            }else{
                Output.Require(profile.Classification=="CONSUMABLE","CONSUMABLE_CLASSIFICATION_REQUIRED");
                var unit=await db.InventoryItems.Where(i=>i.ItemId==line.ItemId).Select(i=>i.BaseUnitId).SingleAsync(ct);
                var balance=await db.StaffSupplyBalances.SingleOrDefaultAsync(b=>b.AllocationId==allocation.AllocationId&&b.ItemId==line.ItemId,ct);
                if(balance==null){balance=new StaffSupplyBalance{AllocationId=allocation.AllocationId,ItemId=line.ItemId,WarehouseId=issue.SourceWarehouseId!.Value,UnitId=unit};
                    db.StaffSupplyBalances.Add(balance);await db.SaveChangesAsync(ct);}
                Output.Require(balance.WarehouseId==issue.SourceWarehouseId,"STAFF_WAREHOUSE_MISMATCH");
                balance.AdditionalIssued+=quantity;
                var ledger=new StaffSupplyLedger{BalanceId=balance.BalanceId,Kind="ADDITIONAL",Quantity=quantity,DocumentLineId=line.LineId,
                    ActorUserId=actor.Id,OperationKey=new Guid(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes($"{key}:{line.LineId}"))[..16]),OccurredAt=Now};
                db.StaffSupplyLedgers.Add(ledger);await db.SaveChangesAsync(ct);
                await new StockBatchAccounting(db,clock).Receive(ledger,ct);
            }
    }
}
