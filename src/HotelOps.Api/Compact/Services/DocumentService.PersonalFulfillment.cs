using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    private async Task<bool> WasMaterialDecisionApplied(InventoryDocument request,ActionRequest input,bool issue,CancellationToken ct)
    {
        var prior=await db.DocumentEvents.AsNoTracking().SingleOrDefaultAsync(e=>e.DocumentId==request.DocumentId
            &&e.ActorUserId==actor.Id&&e.OperationKey==input.OperationKey,ct);
        if(prior==null)return false;
        Output.Require(prior.EventType==(issue?"APPROVE":"REJECT")&&prior.Reason==input.Reason,"IDEMPOTENCY_KEY_REUSED");
        if(issue)Output.Require(await PostedIssueFor(request.DocumentId,input.OperationKey).AnyAsync(ct),"IDEMPOTENCY_KEY_REUSED");
        return true;
    }

    internal IQueryable<InventoryDocument> PostedIssueFor(long requestId,Guid key)=>
        db.InventoryDocuments.Where(i=>i.SourceDocumentId==requestId&&i.Kind=="ISSUE"&&i.PostedAt!=null
            &&db.DocumentEvents.Any(e=>e.DocumentId==i.DocumentId&&e.EventType=="POST"&&e.ActorUserId==actor.Id&&e.OperationKey==key));

    private async Task IssueApprovedRequest(InventoryDocument source,InventoryDocumentLine[] lines,ActionRequest input,CancellationToken ct)
    {
        // Preserve the source work, room and warehouse and revalidate every line.
        var quantities=lines.Select(l=>new DerivedLineRequest(l.LineId,l.ApprovedQty!.Value)).ToArray();
        var derived=(ResourceDto)await DeriveDraft(source.DocumentId,new(Convert.ToBase64String(source.RowVersion),
            Guid.NewGuid(),"ISSUE",source.SourceWarehouseId,"Thủ kho duyệt và xuất vật tư",quantities),lines.Length,ct);
        var issueId=Convert.ToInt64(derived.Fields["documentId"]);
        var issue=await Load(issueId,"post",ct);
        var issueLines=await db.InventoryDocumentLines.Where(l=>l.DocumentId==issueId).OrderBy(l=>l.LineNo).ToArrayAsync(ct);
        await Post(issue,issueLines,input,ct);
        Output.Require(source.Status=="FULLY_ISSUED","SOURCE_QUANTITY_EXCEEDED");
        await Event(issue,"POST",input.OperationKey,null,ct);
        if(!await IsPersonalRequest(source,ct)){
            notifications.Add(source.BranchId,source.CreatedBy,"DOCUMENT_POST",$"Phiếu #{source.DocumentId} · Đã xuất đủ vật tư. Hãy xác nhận thực nhận",null,source.DocumentId,input.OperationKey);
            await db.SaveChangesAsync(ct);
        }
    }

    // Persisted request provenance keeps manual technician and room issues on their existing routes.
    private Task<bool> IsPersonalRequest(InventoryDocument request,CancellationToken ct)=>
        request.Kind!="MATERIAL_REQUEST"||request.ReceivingRoomId!=null||request.SourceWorkId!=null?Task.FromResult(false):
        db.AuditLogs.AnyAsync(a=>a.EntityType=="PersonalMaterialRequest"&&a.Action=="REQUESTED"
            &&a.EntityKey==request.DocumentId.ToString()&&a.ActorUserId==request.CreatedBy&&a.BranchId==request.BranchId,ct);

    private async Task<object> ConfirmPersonalIssue(long id,ActionRequest input,CancellationToken ct,
        IReadOnlyDictionary<long,decimal>? quantities=null)
    {
        Output.Key(input.OperationKey);await StaffSupplyService.Lock(db,ct);
        var source=await Load(id,"confirm-issue",ct);
        var workRequest=await IsWorkRequest(source,ct);
        Output.Require(workRequest||await IsPersonalRequest(source,ct),"EMPLOYEE_ISSUE_REQUIRED");
        var prior=await db.DocumentEvents.AsNoTracking().SingleOrDefaultAsync(e=>e.DocumentId==id
            &&e.ActorUserId==actor.Id&&e.OperationKey==input.OperationKey,ct);
        if(prior!=null){Output.Require(prior.EventType=="ISSUE_CONFIRMED","IDEMPOTENCY_KEY_REUSED");return Output.Record(source);}
        Output.Version(source.RowVersion,input.RowVersion);
        Output.Require(source.ApprovedBy!=null&&source.Status is "APPROVED" or "PARTIALLY_ISSUED"&&source.ClosedAt==null,"APPROVED_REQUEST_REQUIRED");
        if(workRequest)Output.Require(await db.WorkItems.AnyAsync(w=>w.WorkId==source.SourceWorkId&&!WorkRules.Terminal.Contains(w.Status),ct),"SOURCE_WORK_UNAVAILABLE");
        var selected=new List<InventoryDocumentLine>();
        foreach(var line in await db.InventoryDocumentLines.AsNoTracking().Where(l=>l.DocumentId==id).OrderBy(l=>l.LineNo).ToArrayAsync(ct)){
            var remaining=await Remaining(source,line,"ISSUE",ct);
            var quantity=quantities==null?remaining:quantities[line.ItemId];
            Output.Require(quantity<=remaining,"SOURCE_QUANTITY_EXCEEDED");
            if(quantity>0)selected.Add(new InventoryDocumentLine{BranchId=source.BranchId,LineNo=selected.Count+1,
                ItemId=line.ItemId,UnitId=line.UnitId,UnitKind=line.UnitKind,ConversionFactor=line.ConversionFactor,ActualQty=quantity,UnitCost=line.UnitCost,SourceLineId=line.LineId});
        }
        Output.Require(selected.Count>0,"SOURCE_QUANTITY_EXCEEDED");
        var issue=new InventoryDocument{DocumentNo=Guid.NewGuid().ToString("N"),BranchId=source.BranchId,Kind="ISSUE",Status="DRAFT",
            DepartmentId=source.DepartmentId,SourceWarehouseId=source.SourceWarehouseId,SourceDocumentId=id,SourceWorkId=source.SourceWorkId,
            CreatedBy=actor.Id,CreatedAt=clock.GetUtcNow().UtcDateTime,Reason=workRequest?"Thủ kho xác nhận cấp vật tư bảo trì":"Thủ kho xác nhận xuất vật tư cá nhân"};
        db.InventoryDocuments.Add(issue);await db.SaveChangesAsync(ct);
        foreach(var line in selected){line.DocumentId=issue.DocumentId;db.InventoryDocumentLines.Add(line);}
        await db.SaveChangesAsync(ct);
        await Event(issue,"CREATED",Guid.NewGuid(),issue.Reason,ct);
        await Post(issue,selected.ToArray(),input,ct);
        // Two successive partial issues may leave the same status. Invalidate older quantity previews.
        if(quantities!=null)db.Entry(source).Property(d=>d.Status).IsModified=true;
        await db.SaveChangesAsync(ct);
        await Event(issue,"POST",input.OperationKey,null,ct);
        await Event(source,"ISSUE_CONFIRMED",input.OperationKey,null,ct);
        if(workRequest){
            // Personal requests are notified while posting; this one belongs to the maintenance job.
            notifications.Add(source.BranchId,source.CreatedBy,"DOCUMENT_POST",$"Phiếu #{source.DocumentId} · Kho đã cấp vật tư. Mở công việc để xác nhận đã nhận.",null,source.DocumentId,input.OperationKey);
            await db.SaveChangesAsync(ct);
        }
        return Output.Record(source);
    }
}
