using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    // Persisted request provenance keeps manual technician and room issues on their existing routes.
    private Task<bool> IsPersonalRequest(InventoryDocument request,CancellationToken ct)=>
        request.Kind!="MATERIAL_REQUEST"||request.ReceivingRoomId!=null||request.SourceWorkId!=null?Task.FromResult(false):
        db.AuditLogs.AnyAsync(a=>a.EntityType=="PersonalMaterialRequest"&&a.Action=="REQUESTED"
            &&a.EntityKey==request.DocumentId.ToString()&&a.ActorUserId==request.CreatedBy&&a.BranchId==request.BranchId,ct);

    private async Task<object> ConfirmPersonalIssue(long id,ActionRequest input,CancellationToken ct)
    {
        Output.Key(input.OperationKey);await StaffSupplyService.Lock(db,ct);
        var source=await Load(id,"confirm-issue",ct);
        Output.Require(await IsPersonalRequest(source,ct),"EMPLOYEE_ISSUE_REQUIRED");
        var prior=await db.DocumentEvents.AsNoTracking().SingleOrDefaultAsync(e=>e.DocumentId==id
            &&e.ActorUserId==actor.Id&&e.OperationKey==input.OperationKey,ct);
        if(prior!=null){Output.Require(prior.EventType=="ISSUE_CONFIRMED","IDEMPOTENCY_KEY_REUSED");return Output.Record(source);}
        Output.Version(source.RowVersion,input.RowVersion);
        Output.Require(source.ApprovedBy!=null&&source.Status is "APPROVED" or "PARTIALLY_ISSUED"&&source.ClosedAt==null,"APPROVED_REQUEST_REQUIRED");
        var selected=new List<InventoryDocumentLine>();
        foreach(var line in await db.InventoryDocumentLines.AsNoTracking().Where(l=>l.DocumentId==id).OrderBy(l=>l.LineNo).ToArrayAsync(ct)){
            var quantity=await Remaining(source,line,"ISSUE",ct);
            if(quantity>0)selected.Add(new InventoryDocumentLine{BranchId=source.BranchId,LineNo=selected.Count+1,
                ItemId=line.ItemId,UnitId=line.UnitId,UnitKind=line.UnitKind,ConversionFactor=line.ConversionFactor,ActualQty=quantity,UnitCost=line.UnitCost,SourceLineId=line.LineId});
        }
        Output.Require(selected.Count>0,"SOURCE_QUANTITY_EXCEEDED");
        var issue=new InventoryDocument{DocumentNo=Guid.NewGuid().ToString("N"),BranchId=source.BranchId,Kind="ISSUE",Status="DRAFT",
            DepartmentId=source.DepartmentId,SourceWarehouseId=source.SourceWarehouseId,SourceDocumentId=id,
            CreatedBy=actor.Id,CreatedAt=clock.GetUtcNow().UtcDateTime,Reason="Thủ kho xác nhận xuất vật tư cá nhân"};
        db.InventoryDocuments.Add(issue);await db.SaveChangesAsync(ct);
        foreach(var line in selected){line.DocumentId=issue.DocumentId;db.InventoryDocumentLines.Add(line);}
        await db.SaveChangesAsync(ct);
        await Event(issue,"CREATED",Guid.NewGuid(),issue.Reason,ct);
        await Post(issue,selected.ToArray(),input,ct);
        await db.SaveChangesAsync(ct);
        await Event(issue,"POST",input.OperationKey,null,ct);
        await Event(source,"ISSUE_CONFIRMED",input.OperationKey,null,ct);
        return Output.Record(source);
    }
}
