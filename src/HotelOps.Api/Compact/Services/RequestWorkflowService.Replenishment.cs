using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class RequestWorkflowService
{
    private async Task<ReplenishmentContext?> ReplenishmentDetails(RequestWorkflow flow,CancellationToken ct)
    {
        if(flow.RequestType!=ReplenishmentType||!await Bf04Replenishment.IsCurrent(db,flow.DocumentId,ct))return null;
        var document=await db.InventoryDocuments.AsNoTracking().SingleAsync(d=>d.DocumentId==flow.DocumentId,ct);
        var deliveries=await db.DocumentEvents.AsNoTracking().Where(e=>e.DocumentId==flow.DocumentId&&e.EventType==Bf04Replenishment.Delivery)
            .OrderBy(e=>e.DocumentEventId).Select(e=>e.SnapshotJson).ToArrayAsync(ct);
        return new(Bf04Replenishment.Version,document.SupplierName!,await Bf04Replenishment.Last<ReplenishmentPlan>(db,document.DocumentId,Bf04Replenishment.Plan,ct),
            deliveries.Select(j=>JsonSerializer.Deserialize<ReplenishmentDelivery>(j!)!).ToArray());
    }

    public async Task<IReadOnlyList<ReplenishmentCandidate>> SimilarReplenishments(long branch,long warehouse,IReadOnlyList<long> items,CancellationToken ct)
    {
        await access.RequireRolePermission("STOREKEEPER","REPLENISHMENT_CREATE",branch,ct);
        Output.Require(items.Count is >0 and <=100,"INVALID_REQUEST_QUANTITIES",400);
        Output.Require(await db.Warehouses.AnyAsync(w=>w.WarehouseId==warehouse&&w.BranchId==branch&&w.IsActive,ct),"WAREHOUSE_UNAVAILABLE");
        return await ReplenishmentCandidates(branch,warehouse,items,ct);
    }

    private async Task<IReadOnlyList<ReplenishmentCandidate>> ReplenishmentCandidates(long branch,long warehouse,IReadOnlyList<long> items,CancellationToken ct)
    {
        var flows=await db.RequestWorkflows.AsNoTracking().Where(r=>r.BranchId==branch&&r.WarehouseId==warehouse&&r.RequestType==ReplenishmentType&&!Finished.Contains(r.Status)
            &&db.RequestWorkflowLines.Any(l=>l.WorkId==r.WorkId&&items.Contains(l.ItemId))).OrderBy(r=>r.WorkId).ToArrayAsync(ct);
        var result=new List<ReplenishmentCandidate>();
        foreach(var flow in flows){
            var current=await Bf04Replenishment.IsCurrent(db,flow.DocumentId,ct);
            var lines=await db.RequestWorkflowLines.AsNoTracking().Where(l=>l.WorkId==flow.WorkId&&items.Contains(l.ItemId)).ToArrayAsync(ct);
            var remaining=new List<SupplyIssueQuantity>();
            foreach(var line in lines){
                var required=current?line.RequestedQuantity:line.ApprovedQuantity??line.RequestedQuantity;
                var quantity=Math.Max(0,required-(line.DocumentLineId==null?0:await Received(line.DocumentLineId.Value,ct)));
                if(quantity>0)remaining.Add(new(line.ItemId,quantity));
            }
            if(remaining.Count==0)continue;
            result.Add(new(flow.WorkId,await db.WorkItems.Where(w=>w.WorkId==flow.WorkId).Select(w=>w.WorkNo).SingleAsync(ct),flow.Status,
                Convert.ToBase64String(flow.RowVersion),await db.InventoryDocuments.Where(d=>d.DocumentId==flow.DocumentId).Select(d=>d.SupplierName).SingleOrDefaultAsync(ct),remaining));
        }
        return result;
    }

    private async Task<Guid> RequirementIdentity(CreateReplenishmentWorkflowRequest input,CancellationToken ct)
    {
        Output.Require(input.RequirementKey is Guid key&&key!=Guid.Empty,"BF04_REQUIREMENT_KEY_REQUIRED",400);
        if(input.SourceDemandDocumentId is long source){
            var demand=await db.InventoryDocuments.AsNoTracking().SingleOrDefaultAsync(d=>d.DocumentId==source&&d.BranchId==input.BranchId,ct);
            Output.Require(demand is {Kind:"MATERIAL_REQUEST",ApprovedBy:not null,ClosedAt:null}&&demand.SourceWarehouseId==input.WarehouseId
                &&demand.Status is "APPROVED" or "PARTIALLY_ISSUED","BF04_APPROVED_DEMAND_REQUIRED",400);
            var pending=await db.VMaterialFulfillments.AsNoTracking().Where(f=>f.DocumentId==source).ToArrayAsync(ct);
            Output.Require(input.Items.All(i=>pending.Any(p=>p.ItemId==i.ItemId&&p.MissingBaseQty>=i.Quantity)),"BF04_DEMAND_QUANTITY_MISMATCH",400);
        }
        return Bf04Replenishment.Identity($"requirement|{input.BranchId}|{input.WarehouseId}|{(input.SourceDemandDocumentId is long id?$"document:{id}":$"manual:{input.RequirementKey}")}");
    }

    private async Task<long?> ValidateReplenishmentRequirement(CreateReplenishmentWorkflowRequest input,Guid identity,CancellationToken ct)
    {
        Output.Require(!await db.DocumentEvents.AnyAsync(e=>e.EventType==Bf04Replenishment.Requirement&&e.OperationKey==identity,ct),"BF04_REQUIREMENT_ALREADY_LINKED");
        var candidates=await ReplenishmentCandidates(input.BranchId,input.WarehouseId,input.Items.Select(i=>i.ItemId).ToArray(),ct);
        if(input.LinkToWorkId is not long linked){
            if(candidates.Count>0)Output.Require(!string.IsNullOrWhiteSpace(input.IndependentReason),"BF04_SIMILAR_REQUEST_REVIEW_REQUIRED");
            if(input.IndependentReason!=null)Output.Reason(input.IndependentReason);
            return null;
        }
        var candidate=candidates.SingleOrDefault(c=>c.WorkId==linked);
        Output.Require(candidate!=null&&input.Items.All(i=>candidate.Outstanding.Any(o=>o.ItemId==i.ItemId&&o.Quantity>=i.Quantity)),"BF04_LINK_INSUFFICIENT_REMAINDER");
        var (flow,work)=await Load(linked,ct);
        Output.Require(await Bf04Replenishment.IsCurrent(db,flow.DocumentId,ct),"BF04_LEGACY_LINK_UNSUPPORTED");
        Output.Version(flow.RowVersion,input.LinkRowVersion!);
        await ReplenishmentPlanningAuthority(flow,ct);
        var document=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==flow.DocumentId,ct);
        await SaveRequirement(document,input,identity,ct);
        await Record(flow,work,"CREATE_REPLENISHMENT",await Role("STOREKEEPER",ct),input.OperationKey,Hash(input),flow.Status,flow.QueueRoleId,flow.HandlerUserId,flow.RowVersion.ToArray(),input.Reason,ct);
        return linked;
    }

    private Task SaveRequirement(InventoryDocument document,CreateReplenishmentWorkflowRequest input,Guid identity,CancellationToken ct)=>
        Bf04Replenishment.Add(db,document,Bf04Replenishment.Requirement,identity,actor.Id,Now,new{Version=Bf04Replenishment.Version,input.RequirementKey,input.SourceDemandDocumentId,input.Items,input.Reason,input.IndependentReason,Linked=input.LinkToWorkId!=null},ct);

    private async Task<long> ReplenishmentPlanningAuthority(RequestWorkflow flow,CancellationToken ct,bool allowStaleClaim=false)
    {
        Output.Require(flow.RequestType==ReplenishmentType&&await Bf04Replenishment.IsCurrent(db,flow.DocumentId,ct)&&flow.Status is "PENDING_STOREKEEPER" or "PENDING_RECEIPT","BF04_PLAN_NOT_ALLOWED");
        await access.RequireRolePermission("STOREKEEPER","REPLENISHMENT_CREATE",flow.BranchId,ct);
        await WorkdayAuthority.Require(db,access,actor,clock,flow.BranchId,"STOREKEEPER",ct);
        var role=await Role("STOREKEEPER",ct);
        Output.Require(flow.QueueRoleId==role&&(flow.HandlerUserId==null||flow.HandlerUserId==actor.Id||allowStaleClaim&&!await HasValidHandler(flow,ct)),"REQUEST_ALREADY_CLAIMED",403);
        return role;
    }

    public Task<RequestWorkflowDetail> PlanReplenishment(long id,ReplenishmentPlanRequest input,CancellationToken ct)=>atomic.Run(async()=>{
        await Lock(ct);var (flow,work)=await Load(id,ct);var role=await ReplenishmentPlanningAuthority(flow,ct);var hash=Hash(input);
        if(await Retry(input.OperationKey,"BF04_PLAN",hash,id,ct)!=null)return await Detail(id,ct);
        Output.Version(flow.RowVersion,input.RowVersion);Quantities(input.Items);
        var supplier=Bf04Replenishment.Supplier(input.SupplierName);
        var lines=await db.RequestWorkflowLines.Where(l=>l.WorkId==id).ToArrayAsync(ct);
        foreach(var item in input.Items){var line=lines.SingleOrDefault(l=>l.ItemId==item.ItemId);
            Output.Require(line!=null&&item.Quantity<=line.RequestedQuantity-(line.DocumentLineId==null?0:await Received(line.DocumentLineId.Value,ct)),"BF04_PLAN_QUANTITY_MISMATCH",400);}
        Output.Require(input.ExpectedOn!=default,"BF04_EXPECTED_DATE_REQUIRED",400);
        var before=flow.Status;var version=flow.RowVersion.ToArray();var document=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==flow.DocumentId,ct);
        document.SupplierName=supplier;document.ExpectedOn=input.ExpectedOn;
        await Bf04Replenishment.Add(db,document,Bf04Replenishment.Plan,input.OperationKey,actor.Id,Now,new ReplenishmentPlan(supplier,input.ExpectedOn,input.Items,actor.Id,Now),ct);
        flow.Status="PENDING_RECEIPT";work.Status="IN_PROGRESS";work.ActualStartAt??=Now;flow.HandlerUserId=actor.Id;
        await Record(flow,work,"BF04_PLAN",role,input.OperationKey,hash,before,flow.QueueRoleId,flow.HandlerUserId,version,input.Reason,ct);
        return await Detail(id,ct);
    },ct);

    private async Task<RequestWorkflowDetail> ReceiveBf04(RequestWorkflow flow,WorkItem work,ReceiveReplenishmentWorkflowRequest input,CancellationToken ct)
    {
        await access.RequireRolePermission("STOREKEEPER","REPLENISHMENT_RECEIVE",flow.BranchId,ct);
        await access.RequireRolePermission("STOREKEEPER","STOCK_RECEIPT_POST",flow.BranchId,ct);
        await WorkdayAuthority.Require(db,access,actor,clock,flow.BranchId,"STOREKEEPER",ct);
        var hash=Hash(input);
        if(await Retry(input.OperationKey,"receive",hash,flow.WorkId,ct)!=null)return await Detail(flow.WorkId,ct);
        var supplier=Bf04Replenishment.Supplier(input.SupplierName);
        var reference=input.DeliveryReference?.Trim();Output.Require(reference is {Length:>0 and <=100},"BF04_DELIVERY_REFERENCE_REQUIRED",400);
        var entries=input.DeliveryLines;Output.Require(entries is {Count:>0 and <=100},"BF04_DELIVERY_LINES_REQUIRED",400);
        Output.Require(input.Items.Count==0,"BF04_USE_DELIVERY_LINES",400);
        var decisionHash=Hash(new{Supplier=Bf04Replenishment.Normalize(supplier),Reference=Bf04Replenishment.Normalize(reference!),Lines=entries!.OrderBy(e=>e.RequestedItemId).ToArray(),input.Note});
        var identity=Bf04Replenishment.Identity($"delivery|{flow.BranchId}|{flow.WarehouseId}|{Bf04Replenishment.Normalize(supplier)}|{Bf04Replenishment.Normalize(reference!)}");
        var previous=await db.DocumentEvents.AsNoTracking().SingleOrDefaultAsync(e=>e.EventType==Bf04Replenishment.Delivery&&e.OperationKey==identity,ct);
        if(previous!=null){
            var delivered=JsonSerializer.Deserialize<ReplenishmentDelivery>(previous.SnapshotJson!)!;
            Output.Require(previous.DocumentId==flow.DocumentId&&delivered.PayloadHash==decisionHash,"BF04_DELIVERY_ALREADY_RECORDED");
            return await Detail(flow.WorkId,ct);
        }
        Output.Version(flow.RowVersion,input.RowVersion);var role=await HandlerAuthority(flow,ct);
        Output.Require(flow.Status=="PENDING_RECEIPT","BF04_DELIVERY_PLAN_REQUIRED");
        var source=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==flow.DocumentId,ct);
        Output.Require(Bf04Replenishment.Normalize(source.SupplierName!)==Bf04Replenishment.Normalize(supplier),"BF04_SUPPLIER_PLAN_MISMATCH");
        var lines=await db.RequestWorkflowLines.Where(l=>l.WorkId==flow.WorkId).ToArrayAsync(ct);
        Output.Require(entries!.Select(e=>e.RequestedItemId).Distinct().Count()==entries!.Count,"INVALID_RECEIPT_LINES",400);
        foreach(var entry in entries!){
            var line=lines.SingleOrDefault(l=>l.ItemId==entry.RequestedItemId);
            Output.Require(line!=null&&await db.InventoryItems.AnyAsync(i=>i.ItemId==entry.DeliveredItemId,ct),"INVALID_RECEIPT_LINES",400);
            Output.Require(entry.DeliveredQuantity>0&&entry.AcceptedQuantity>=0&&entry.RejectedQuantity>=0
                &&SupplyMath.ValidQuantity(entry.DeliveredQuantity)&&SupplyMath.ValidQuantity(entry.AcceptedQuantity)&&SupplyMath.ValidQuantity(entry.RejectedQuantity)
                &&entry.DeliveredQuantity==entry.AcceptedQuantity+entry.RejectedQuantity,"BF04_DELIVERY_QUANTITY_MISMATCH",400);
            Output.Require(entry.Condition is "GOOD" or "DAMAGED" or "EXPIRED" or "DIRTY" or "UNVERIFIED","BF04_CONDITION_REQUIRED",400);
            Output.Require(entry.AcceptedQuantity==0||entry.RequestedItemId==entry.DeliveredItemId&&entry.Condition=="GOOD","BF04_UNUSABLE_ACCEPTANCE_DENIED",400);
            if(entry.RejectedQuantity>0||entry.Condition!="GOOD"||entry.RequestedItemId!=entry.DeliveredItemId)Output.Reason(entry.Reason);
            var classification=await db.ItemLifecycleProfiles.Where(p=>p.BranchId==flow.BranchId&&p.ItemId==entry.DeliveredItemId).Select(p=>p.Classification).SingleOrDefaultAsync(ct);
            Output.Require(classification is "CONSUMABLE" or "REUSABLE","ITEM_UNAVAILABLE",400);
            if(classification=="REUSABLE")Output.Require(decimal.Truncate(entry.DeliveredQuantity)==entry.DeliveredQuantity&&decimal.Truncate(entry.AcceptedQuantity)==entry.AcceptedQuantity,"SUPPLY_WHOLE_QUANTITY_REQUIRED",400);
            var remaining=Math.Max(0,line!.RequestedQuantity-(line.DocumentLineId==null?0:await Received(line.DocumentLineId.Value,ct)));
            if(entry.AcceptedQuantity>remaining){Output.Require(entry.AcceptExcess,"BF04_EXCESS_DECISION_REQUIRED",400);Output.Reason(entry.Reason);}
        }
        var before=flow.Status;var queue=flow.QueueRoleId;var handler=flow.HandlerUserId;var version=flow.RowVersion.ToArray();
        var decision=new ReplenishmentDelivery(identity,supplier,reference!,entries,decisionHash,actor.Id,Now,null);
        var receipt=await documents.ReceiveBf04Replenishment(flow,decision,input.OperationKey,input.Note,ct);
        var complete=true;
        foreach(var line in lines)complete&=line.DocumentLineId!=null&&await Received(line.DocumentLineId.Value,ct)>=line.RequestedQuantity;
        if(complete){flow.Status="FULFILLED";work.Status="CLOSED";work.CompletedAt=Now;work.ClosedAt=Now;await Route(flow,null,ct);}
        else flow.HandlerUserId=actor.Id;
        await Record(flow,work,"receive",role,input.OperationKey,hash,before,queue,handler,version,input.Note,ct,receipt);
        return await Detail(flow.WorkId,ct);
    }
}
