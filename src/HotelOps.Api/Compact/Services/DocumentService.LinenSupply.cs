using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Entities;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;
public sealed partial class DocumentService
{
    private async Task ValidateLinenRequestLines(InventoryDocument document,long item,decimal quantity,long unit,CancellationToken ct)
    {
        var marker=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="LinenSupplyRequest"&&a.EntityKey==document.DocumentId.ToString()
            &&a.Action=="CREATED"&&a.BranchId==document.BranchId&&a.ActorUserId==document.CreatedBy,ct);
        if(marker==null)return;
        using var json=JsonDocument.Parse(marker.AfterJson!);
        var expected=json.RootElement.GetProperty("lines").EnumerateArray().SingleOrDefault(l=>l.GetProperty("ItemId").GetInt64()==item);
        Output.Require(expected.ValueKind==JsonValueKind.Object&&quantity>0&&decimal.Truncate(quantity)==quantity
            &&quantity<=expected.GetProperty("Quantity").GetDecimal(),"LINEN_AUTHORIZED_QUANTITY_EXCEEDED",409);
        Output.Require(await db.InventoryItems.AnyAsync(i=>i.ItemId==item&&i.BaseUnitId==unit,ct),"UNIT_MISMATCH",400);
    }

    internal async Task ValidateLinenFulfillment(InventoryDocument document,CancellationToken ct)
    {
        var marker=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="LinenSupplyRequest"&&a.EntityKey==document.DocumentId.ToString()
            &&a.Action=="CREATED"&&a.BranchId==document.BranchId&&a.ActorUserId==document.CreatedBy,ct);
        if(marker==null)return;
        using var json=JsonDocument.Parse(marker.AfterJson!);
        var workId=json.RootElement.GetProperty("workId").GetInt64();
        Output.Require(await db.WorkItems.AnyAsync(w=>w.WorkId==workId&&w.BranchId==document.BranchId&&w.CreatedBy==document.CreatedBy
            &&w.Kind=="INTERNAL_REQUEST"&&!WorkRules.Terminal.Contains(w.Status),ct),"LINEN_REQUEST_NO_LONGER_ACTIVE",409);
        var lines=await db.InventoryDocumentLines.AsNoTracking().Where(l=>l.DocumentId==document.DocumentId).ToArrayAsync(ct);
        Output.Require(lines.Select(l=>l.ItemId).Distinct().Count()==lines.Length,"DUPLICATE_LINE_ITEM",409);
        foreach(var line in lines)await ValidateLinenRequestLines(document,line.ItemId,line.RequestedQty??line.ActualQty,line.UnitId,ct);
    }
    // Only the validated LINEN coordinator calls this path. No client capability flag.
    internal async Task<long> RequestLinenSupply(long branch,long department,long workId,long duty,
        string reason,IReadOnlyList<SupplyIssueQuantity> lines,bool initial,CancellationToken ct)
    {
        await access.Require("MR_CREATE",branch,true,ct);
        Output.Require(await access.HasRole("HK_STAFF",branch,ct),"REFILL_REQUESTER_REQUIRED",403);
        Output.Require(await db.WorkItems.AnyAsync(w=>w.WorkId==workId&&w.BranchId==branch&&w.Kind=="INTERNAL_REQUEST"&&w.CreatedBy==actor.Id&&!WorkRules.Terminal.Contains(w.Status),ct),"SOURCE_WORK_UNAVAILABLE");
        var ids=lines.Select(l=>l.ItemId).ToArray();
        var candidates=await (from p in db.InventoryPolicies.AsNoTracking() join w in db.Warehouses on p.WarehouseId equals w.WarehouseId
            where p.BranchId==branch&&w.BranchId==branch&&w.IsActive&&ids.Contains(p.ItemId) select new{p.WarehouseId,p.ItemId}).ToArrayAsync(ct);
        var warehouses=candidates.GroupBy(x=>x.WarehouseId).Where(g=>ids.All(id=>g.Any(i=>i.ItemId==id))).Select(g=>g.Key).ToArray();
        Output.Require(warehouses.Length==1,"LINEN_WAREHOUSE_UNAVAILABLE");
        // The immutable link below connects the IR to a personal-custody MR. SourceWorkId
        // remains null: that field selects the separate maintenance/room fulfillment path.
        var created=(ResourceDto)await Create(new(branch,"MATERIAL_REQUEST",department,warehouses[0],null,null,null,null,reason,null),ct);
        var id=Convert.ToInt64(created.Fields["documentId"]);
        audit.Add("LinenSupplyRequest",id,"CREATED",branch,after:new{workId,duty,lines},key:Guid.NewGuid());
        audit.Add("PersonalMaterialRequest",id,"REQUESTED",branch,after:new{AssignmentId=duty,Initial=initial},key:Guid.NewGuid());
        await db.SaveChangesAsync(ct);
        var document=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id,ct);
        foreach(var line in lines){
            var unit=await db.InventoryItems.Where(i=>i.ItemId==line.ItemId).Select(i=>i.BaseUnitId).SingleAsync(ct);
            await Line(id,null,new(Convert.ToBase64String(document.RowVersion),line.ItemId,unit,line.Quantity,null,null),ct);
        }
        await Act(id,"submit",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),ct);
        return id;
    }

    private async Task CancelLinkedLinenWork(InventoryDocument document, Guid key, DateTime now, CancellationToken ct)
    {
        var marker=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="LinenSupplyRequest"
            && a.EntityKey==document.DocumentId.ToString() && a.Action=="CREATED"
            && a.BranchId==document.BranchId && a.ActorUserId==document.CreatedBy)
            .Select(a=>a.AfterJson).SingleOrDefaultAsync(ct);
        if(marker==null)return;
        using var payload=JsonDocument.Parse(marker);
        var workId=payload.RootElement.GetProperty("workId").GetInt64();
        var work=await db.WorkItems.SingleOrDefaultAsync(w=>w.WorkId==workId && w.BranchId==document.BranchId
            && w.Kind=="INTERNAL_REQUEST" && w.CreatedBy==document.CreatedBy,ct);
        if(work==null||WorkRules.Terminal.Contains(work.Status))return;
        var previous=work.Status;
        var reason=document.Status=="REJECTED" ? $"Phiếu #{document.DocumentId} bị từ chối" : $"Phiếu #{document.DocumentId} đã hủy";
        // Work intervals must close before either the assignment or its work item.
        foreach(var interval in await db.WorkIntervals.Where(t=>t.WorkId==workId&&t.ClosedAt==null).ToArrayAsync(ct)){
            interval.ClosedAt=interval.EffectiveEndedAt=now;
            interval.ClosedBy=actor.Id;
            interval.CloseReason="CANCEL";
        }
        await db.SaveChangesAsync(ct);
        foreach(var assignment in await db.WorkAssignments.Where(a=>a.WorkId==workId&&a.AssignmentStatus=="ACTIVE").ToArrayAsync(ct)){
            assignment.AssignmentStatus="CANCELLED";
            assignment.EndedAt=now;
        }
        work.Status=WorkRules.Transition(work.Kind,previous,"cancel");
        db.WorkEvents.Add(new WorkEvent{BranchId=work.BranchId,WorkId=workId,ActorUserId=actor.Id,EventType="CANCEL",
            OperationKey=key,FromStatus=previous,ToStatus=work.Status,Reason=reason,OccurredAt=now,ProgressPercent=work.ProgressPercent});
        audit.Add("Work",workId,"CANCEL",work.BranchId,after:new{work.Status,reason},key:key);
    }

    private async Task<bool> IsAuthorizedLinenLine(InventoryDocument document,long itemId,CancellationToken ct)
    {
        if(document.SourceWorkId!=null||document.ReceivingRoomId!=null||document.CreatedBy!=actor.Id)return false;
        var marker=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="LinenSupplyRequest"&&a.EntityKey==document.DocumentId.ToString()&&a.Action=="CREATED"&&a.BranchId==document.BranchId&&a.ActorUserId==actor.Id,ct);
        if(marker?.AfterJson==null)return false;
        using var payload=JsonDocument.Parse(marker.AfterJson);
        if(!payload.RootElement.GetProperty("lines").EnumerateArray().Any(l=>l.GetProperty("ItemId").GetInt64()==itemId))return false;
        var workId=payload.RootElement.GetProperty("workId").GetInt64();
        var duty=payload.RootElement.GetProperty("duty").GetInt64();
        if(!await db.WorkItems.AnyAsync(w=>w.WorkId==workId&&w.BranchId==document.BranchId&&w.Kind=="INTERNAL_REQUEST"&&w.CreatedBy==actor.Id&&!WorkRules.Terminal.Contains(w.Status),ct)
            ||!await db.WorkdayAssignments.AnyAsync(a=>a.AssignmentId==duty&&a.UserId==actor.Id&&a.Status=="WORKING"&&a.EndedAt==null,ct))return false;
        return await (from i in db.InventoryItems join c in db.ReferenceValues on i.CategoryId equals c.ReferenceId
            join u in db.ReferenceValues on i.BaseUnitId equals u.ReferenceId join p in db.ItemLifecycleProfiles on i.ItemId equals p.ItemId
            where i.ItemId==itemId&&i.IsActive&&c.IsActive&&c.Code=="LINEN"&&u.IsActive&&u.Code=="P0-EACH"&&p.BranchId==document.BranchId&&p.Classification=="REUSABLE" select i.ItemId).AnyAsync(ct);
    }
}
