using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    internal async Task<long?> ReceiveBf04Replenishment(RequestWorkflow flow,ReplenishmentDelivery decision,Guid key,string? note,CancellationToken ct)
    {
        Output.Require(db.Database.CurrentTransaction!=null&&flow.Status=="PENDING_RECEIPT"&&flow.RequestType==RequestWorkflowService.ReplenishmentType
            &&await Bf04Replenishment.IsCurrent(db,flow.DocumentId,ct),"BF04_DELIVERY_PLAN_REQUIRED");
        await access.RequireRolePermission("STOREKEEPER","REPLENISHMENT_RECEIVE",flow.BranchId,ct);
        await access.RequireRolePermission("STOREKEEPER","STOCK_RECEIPT_POST",flow.BranchId,ct);
        var source=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==flow.DocumentId,ct);
        Output.Require(source.Kind=="REPLENISHMENT"&&source.ApprovedBy==null&&source.ApprovedAt==null&&source.ClosedAt==null
            &&source.Status is "REQUESTED" or "PARTIALLY_RECEIVED"&&source.DestinationWarehouseId==flow.WarehouseId&&source.BranchId==flow.BranchId,"BF04_SOURCE_MISMATCH");
        var accepted=decision.Lines.Where(l=>l.AcceptedQuantity>0).ToArray();
        InventoryDocument? receipt=null;var lines=new List<InventoryDocumentLine>();
        if(accepted.Length>0){
            receipt=new InventoryDocument{BranchId=flow.BranchId,DocumentNo=Guid.NewGuid().ToString("N"),Kind="RECEIPT",Status="DRAFT",SourceDocumentId=source.DocumentId,SourceWorkId=flow.WorkId,
                DestinationWarehouseId=flow.WarehouseId,DestinationBranchId=flow.BranchId,CreatedBy=actor.Id,CreatedAt=clock.GetUtcNow().UtcDateTime,SupplierName=decision.SupplierName,Reason=note};
            db.InventoryDocuments.Add(receipt);await db.SaveChangesAsync(ct);
            var originals=await db.InventoryDocumentLines.Where(l=>l.DocumentId==source.DocumentId).ToArrayAsync(ct);
            foreach(var entry in accepted){
                var original=originals.Single(l=>l.ItemId==entry.RequestedItemId);
                var line=new InventoryDocumentLine{BranchId=flow.BranchId,DocumentId=receipt.DocumentId,LineNo=lines.Count+1,ItemId=original.ItemId,UnitId=original.UnitId,UnitKind="UOM",
                    ConversionFactor=1,ActualQty=entry.AcceptedQuantity,SourceLineId=original.LineId};
                db.InventoryDocumentLines.Add(line);lines.Add(line);
            }
            await db.SaveChangesAsync(ct);
        }
        // A rejected delivery is durable evidence with no receipt; an accepted decision and posting
        // share the caller's transaction. The filtered key is supplier delivery identity, not HTTP key.
        decision=decision with{ReceiptId=receipt?.DocumentId};
        await Bf04Replenishment.Add(db,source,Bf04Replenishment.Delivery,decision.Identity,actor.Id,clock.GetUtcNow().UtcDateTime,decision,ct);
        if(receipt!=null){
            await Post(receipt,lines.ToArray(),new(Convert.ToBase64String(receipt.RowVersion),key,note),ct);
            await Event(receipt,"WORKFLOW_RECEIVED",key,note,ct);
        }
        return receipt?.DocumentId;
    }

    private async Task<bool> Bf04ReceiptAcceptance(InventoryDocument receipt,InventoryDocument? source,InventoryDocumentLine[] lines,CancellationToken ct)
    {
        if(receipt.Kind!="RECEIPT"||source?.Kind!="REPLENISHMENT"||!await Bf04Replenishment.IsCurrent(db,source.DocumentId,ct))return false;
        var events=await db.DocumentEvents.AsNoTracking().Where(e=>e.DocumentId==source.DocumentId&&e.EventType==Bf04Replenishment.Delivery).Select(e=>e.SnapshotJson).ToArrayAsync(ct);
        var decision=events.Select(j=>JsonSerializer.Deserialize<ReplenishmentDelivery>(j!)!).SingleOrDefault(d=>d.ReceiptId==receipt.DocumentId);
        Output.Require(decision!=null&&decision.ReceiverId==actor.Id&&source.ApprovedBy==null&&source.ApprovedAt==null
            &&await db.RequestWorkflows.AnyAsync(r=>r.DocumentId==source.DocumentId&&r.WorkId==receipt.SourceWorkId&&r.BranchId==receipt.BranchId&&r.WarehouseId==receipt.DestinationWarehouseId&&r.Status=="PENDING_RECEIPT",ct),"BF04_DELIVERY_DECISION_REQUIRED");
        var accepted=decision!.Lines.Where(l=>l.AcceptedQuantity>0).ToArray();
        Output.Require(accepted.Length==lines.Length&&accepted.All(a=>a.Condition=="GOOD"&&a.RequestedItemId==a.DeliveredItemId&&a.AcceptedQuantity<=a.DeliveredQuantity
            &&lines.Count(l=>l.ItemId==a.RequestedItemId&&l.ActualQty*l.ConversionFactor==a.AcceptedQuantity)==1),"BF04_DELIVERY_DECISION_MISMATCH");
        foreach(var entry in accepted){
            var line=lines.Single(l=>l.ItemId==entry.RequestedItemId);
            var original=await db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==source.DocumentId&&l.LineId==line.SourceLineId,ct);
            var used=await (from movement in db.StockMovements join child in db.InventoryDocumentLines on movement.LineId equals child.LineId
                where child.SourceLineId==original.LineId&&!db.StockMovements.Any(r=>r.ReversalOfMovementId==movement.MovementId) select (decimal?)movement.SignedBaseQty).SumAsync(ct)??0;
            if(used+entry.AcceptedQuantity>original.RequestedQty*original.ConversionFactor)Output.Require(entry.AcceptExcess&&!string.IsNullOrWhiteSpace(entry.Reason),"BF04_EXCESS_DECISION_REQUIRED");
        }
        return true;
    }
}
