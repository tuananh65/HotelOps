using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Entities;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;
public sealed partial class DocumentService
{
    // Older and mid-shift requests reference an internal work item. For a verified
    // initial kit, PersonalLines holds the other authorized rows on this same document.
    private sealed record LinenAuthorization(long Duty, SupplyIssueQuantity[] Lines,
        long? WorkId, SupplyIssueQuantity[]? PersonalLines);

    private async Task<LinenAuthorization?> LinenSource(InventoryDocument document, CancellationToken ct)
    {
        var json=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="LinenSupplyRequest"
            && a.EntityKey==document.DocumentId.ToString() && a.Action=="CREATED"
            && a.BranchId==document.BranchId && a.ActorUserId==document.CreatedBy)
            .Select(a=>a.AfterJson).SingleOrDefaultAsync(ct);
        if(json==null)return null;
        var source=JsonSerializer.Deserialize<LinenAuthorization>(json,JsonSerializerOptions.Web);
        Output.Require(source is { Duty: > 0, Lines.Length: > 0 } &&
            (source.WorkId is > 0 ? source.PersonalLines==null : source.WorkId==null && source.PersonalLines!=null),
            "LINEN_REQUEST_NO_LONGER_ACTIVE",409);
        return source;
    }

    private Task<bool> LinenSourceActive(InventoryDocument document, LinenAuthorization source, CancellationToken ct)
    {
        if(source.WorkId is long workId)
            return db.WorkItems.AnyAsync(w=>w.WorkId==workId&&w.BranchId==document.BranchId&&w.CreatedBy==document.CreatedBy
                &&w.Kind=="INTERNAL_REQUEST"&&!WorkRules.Terminal.Contains(w.Status),ct);
        return db.WorkdayAssignments.AnyAsync(a=>a.AssignmentId==source.Duty&&a.UserId==document.CreatedBy
            &&a.Status=="WORKING"&&a.EndedAt==null,ct);
    }

    private async Task ValidateLinenRequestLines(InventoryDocument document,long item,decimal quantity,long unit,CancellationToken ct)
    {
        var source=await LinenSource(document,ct);
        if(source!=null)await ValidateAuthorizedLine(source,document.BranchId,item,quantity,unit,ct);
    }

    private async Task ValidateAuthorizedLine(LinenAuthorization source,long branch,long item,decimal quantity,long unit,CancellationToken ct)
    {
        var linen=source.Lines.SingleOrDefault(l=>l.ItemId==item);
        var expected=linen ?? source.PersonalLines?.SingleOrDefault(l=>l.ItemId==item);
        Output.Require(expected!=null && quantity>0 && quantity<=expected.Quantity,"LINEN_AUTHORIZED_QUANTITY_EXCEEDED",409);
        if(decimal.Truncate(quantity)!=quantity)
        {
            Output.Require(linen==null,"LINEN_AUTHORIZED_QUANTITY_EXCEEDED",409);
            Output.Require(await db.ItemLifecycleProfiles.AnyAsync(p=>p.ItemId==item&&p.BranchId==branch&&p.Classification=="CONSUMABLE",ct),
                "SUPPLY_WHOLE_QUANTITY_REQUIRED",400);
        }
        Output.Require(await db.InventoryItems.AnyAsync(i=>i.ItemId==item&&i.BaseUnitId==unit,ct),"UNIT_MISMATCH",400);
    }

    internal async Task ValidateLinenFulfillment(InventoryDocument document,CancellationToken ct)
    {
        var source=await LinenSource(document,ct);
        if(source==null)return;
        Output.Require(await LinenSourceActive(document,source,ct),"LINEN_REQUEST_NO_LONGER_ACTIVE",409);
        // The original kit stays immutable. Only the keeper's audited additions are authorized alongside it.
        var approval = await db.AuditLogs.AsNoTracking().Where(a => a.EntityType == "InitialIssue"
            && a.EntityKey == document.DocumentId.ToString() && a.Action == "APPROVED" && a.BranchId == document.BranchId)
            .Select(a => a.AfterJson).SingleOrDefaultAsync(ct);
        if (approval != null)
        {
            var extras = JsonSerializer.Deserialize<InitialIssueRequest>(approval)!.ExtraItems;
            source = source with { PersonalLines = [..source.PersonalLines ?? [], ..extras] };
        }
        var lines=await db.InventoryDocumentLines.AsNoTracking().Where(l=>l.DocumentId==document.DocumentId).ToArrayAsync(ct);
        Output.Require(lines.Select(l=>l.ItemId).Distinct().Count()==lines.Length,"DUPLICATE_LINE_ITEM",409);
        foreach(var line in lines)
            await ValidateAuthorizedLine(source,document.BranchId,line.ItemId,line.RequestedQty??line.ActualQty,line.UnitId,ct);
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

    private Task CancelLinkedLinenWork(InventoryDocument document, Guid key, DateTime now, CancellationToken ct)
        => FinishLinkedLinenWork(document, key, now, false, ct);

    internal Task CompleteLinkedLinenWork(InventoryDocument document, DateTime now, CancellationToken ct)
        => FinishLinkedLinenWork(document, Guid.NewGuid(), now, true, ct);

    private async Task FinishLinkedLinenWork(InventoryDocument document, Guid key, DateTime now, bool issued, CancellationToken ct)
    {
        var source=await LinenSource(document,ct);
        if(source?.WorkId is not long workId)return;
        if (issued && await db.VMaterialFulfillments.AnyAsync(
            f => f.DocumentId == document.DocumentId && f.MissingBaseQty > 0, ct)) return;
        var work=await db.WorkItems.SingleOrDefaultAsync(w=>w.WorkId==workId && w.BranchId==document.BranchId
            && w.Kind=="INTERNAL_REQUEST" && w.CreatedBy==document.CreatedBy,ct);
        if(work==null||WorkRules.Terminal.Contains(work.Status))return;
        var previous=work.Status;
        var action = issued ? "COMPLETE" : "CANCEL";
        var reason = issued ? $"Phiếu #{document.DocumentId} đã xuất đủ đồ vải"
            : document.Status=="REJECTED" ? $"Phiếu #{document.DocumentId} bị từ chối" : $"Phiếu #{document.DocumentId} đã hủy";
        // Work intervals must close before either the assignment or its work item.
        foreach(var interval in await db.WorkIntervals.Where(t=>t.WorkId==workId&&t.ClosedAt==null).ToArrayAsync(ct)){
            interval.ClosedAt=interval.EffectiveEndedAt=now;
            interval.ClosedBy=actor.Id;
            interval.CloseReason=action;
        }
        await db.SaveChangesAsync(ct);
        foreach(var assignment in await db.WorkAssignments.Where(a=>a.WorkId==workId&&a.AssignmentStatus=="ACTIVE").ToArrayAsync(ct)){
            assignment.AssignmentStatus=issued ? "COMPLETED" : "CANCELLED";
            assignment.EndedAt=now;
        }
        if (issued)
        {
            work.Status = "CLOSED";
            work.ProgressPercent = 100;
            work.CompletedAt = work.ClosedAt = now;
            work.CompletionNote = reason;
        }
        else work.Status=WorkRules.Transition(work.Kind,previous,"cancel");
        db.WorkEvents.Add(new WorkEvent{BranchId=work.BranchId,WorkId=workId,ActorUserId=actor.Id,EventType=action,
            OperationKey=key,FromStatus=previous,ToStatus=work.Status,Reason=reason,OccurredAt=now,ProgressPercent=work.ProgressPercent});
        audit.Add("Work",workId,action,work.BranchId,after:new{work.Status,reason},key:key);
    }

    private async Task<bool> IsAuthorizedLinenLine(InventoryDocument document,long itemId,CancellationToken ct)
    {
        if(document.SourceWorkId!=null||document.ReceivingRoomId!=null||document.CreatedBy!=actor.Id)return false;
        var source=await LinenSource(document,ct);
        if(source==null || !source.Lines.Any(l=>l.ItemId==itemId) || !await LinenSourceActive(document,source,ct))return false;
        if(source.WorkId!=null && !await db.WorkdayAssignments.AnyAsync(a=>a.AssignmentId==source.Duty
            &&a.UserId==actor.Id&&a.Status=="WORKING"&&a.EndedAt==null,ct))return false;
        return await (from i in db.InventoryItems join c in db.ReferenceValues on i.CategoryId equals c.ReferenceId
            join u in db.ReferenceValues on i.BaseUnitId equals u.ReferenceId join p in db.ItemLifecycleProfiles on i.ItemId equals p.ItemId
            where i.ItemId==itemId&&i.IsActive&&c.IsActive&&c.Code=="LINEN"&&u.IsActive&&u.Code=="P0-EACH"&&p.BranchId==document.BranchId&&p.Classification=="REUSABLE" select i.ItemId).AnyAsync(ct);
    }
}
