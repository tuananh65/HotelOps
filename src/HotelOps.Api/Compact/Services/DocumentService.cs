using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using Microsoft.EntityFrameworkCore;
namespace HotelOps.Api.Compact.Services;
public sealed partial class DocumentService(HotelOpsCompactDbContext db,Access access,Actor actor,Atomic atomic,Audit audit,TimeProvider clock,NotificationService notifications,IConfiguration? configuration=null)
{
    private static string Permission(string kind,string action)=>kind switch{
        "MATERIAL_REQUEST"=>action=="read"?"MR_VIEW":action=="approve"||action=="reject"?"MR_APPROVE_L1":"MR_CREATE",
        "REPLENISHMENT"=>action=="read"?"REPLENISHMENT_VIEW":action=="close"?"REPLENISHMENT_CLOSE":"REPLENISHMENT_CREATE",
        "RECEIPT"=>action=="read"?"INVENTORY_VIEW":"STOCK_RECEIPT_POST",
        "ISSUE"=>action=="read"?"INVENTORY_VIEW":"STOCK_ISSUE_POST",
        "RETURN"=>action=="read"?"INVENTORY_VIEW":"STOCK_RETURN_POST",
        "TRANSFER_REQUEST"=>action=="read"?"INVENTORY_VIEW":action is "approve" or "reject"?"TRANSFER_REQUEST_APPROVE":"TRANSFER_REQUEST_CREATE",
        "TRANSFER" or "TRANSFER_RECEIPT"=>action=="read"?"INVENTORY_VIEW":"STOCK_TRANSFER_POST",
        "STOCKTAKE"=>action=="read"?"INVENTORY_VIEW":"STOCKTAKE_PERFORM",
        "ADJUSTMENT"=>action=="read"?"INVENTORY_VIEW":"STOCK_ADJUST_POST",
        "REVERSAL"=>action=="read"?"INVENTORY_VIEW":"STOCK_REVERSE",
        "REUSABLE_ISSUE" or "REUSABLE_RETURN"=>action=="read"?"INVENTORY_VIEW":throw new ApiException(403,"USE_REUSABLE_CUSTODY_WORKFLOW"),
        _=>throw new ApiException(400,"UNKNOWN_DOCUMENT_KIND")};
    public async Task<InventoryDocument> Load(long id,string action,CancellationToken ct){
        var d=await db.InventoryDocuments.SingleOrDefaultAsync(x=>x.DocumentId==id,ct)??throw new ApiException(404,"DOCUMENT_NOT_FOUND");
        if(action!="read")await GuardWorkflowDocumentMutation(d,ct);
        if(d.Kind=="MATERIAL_REQUEST"&&action=="read"){
            Output.Require(await (await MaterialHistoryScope(d.BranchId,ct)).AnyAsync(x=>x.DocumentId==d.DocumentId,ct),"PERMISSION_DENIED",403);return d;
        }
        if(d.Kind=="MATERIAL_REQUEST"&&action=="confirm-issue"){
            await access.RequireRolePermission("STOREKEEPER","MR_FULFILL",d.BranchId,ct);
            await access.RequireRolePermission("STOREKEEPER","STOCK_ISSUE_POST",d.BranchId,ct);return d;
        }
        if(d.Kind=="MATERIAL_REQUEST"&&d.ReceivingRoomId!=null&&action is "create" or "submit" or "cancel"){
            Output.Require(d.CreatedBy==actor.Id,"DOCUMENT_OWNER_REQUIRED",403);await RequireRoomSupplyMutation(d,ct);return d;
        }
        if(TransferKind(d.Kind)){await TransferAuthority(d,action,ct);return d;}
        if(action is "approve" or "reject"&&await ConsumableReduction(d,ct)){
            await access.RequireRolePermission("OPERATION_MANAGER","ROOM_SUPPLY_CONFIG",d.BranchId,ct);return d;
        }
        Output.Require(d.Kind!="MATERIAL_REQUEST"||action!="post","MATERIAL_REQUEST_NOT_STOCK_DOCUMENT",403);
        if(d.Kind=="MATERIAL_REQUEST"&&action is "create" or "submit" or "cancel")
            Output.Require(d.CreatedBy==actor.Id,"DOCUMENT_OWNER_REQUIRED",403);
        if(d.Kind=="MATERIAL_REQUEST"&&action is "approve" or "reject" or "request-information" or "close")await ApprovalAuthority(d,ct);
        else if(d.Kind=="MATERIAL_REQUEST"&&d.CreatedBy==actor.Id&&action is "read" or "create" or "submit" or "cancel"
            &&!await access.Allows(Permission(d.Kind,action),d.BranchId,true,ct:ct))
            await MaintenanceRequestAccess(d.BranchId,d.SourceWorkId,action=="read",ct);
        else await access.Require(Permission(d.Kind,action),d.BranchId,d.CreatedBy==actor.Id,ct);return d;
    }
    // Assigned technicians request for their own job; no branch-wide MR or stock grant.
    private async Task MaintenanceRequestAccess(long branch,long? workId,bool read,CancellationToken ct)
    {
        await access.Require("MAINTENANCE_EXECUTE",branch,true,ct);
        Output.Require(workId!=null&&await db.WorkItems.AnyAsync(w=>w.WorkId==workId&&w.BranchId==branch&&w.Kind=="MAINTENANCE"
            &&(read||!WorkRules.Terminal.Contains(w.Status))&&db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id&&(read||a.AssignmentStatus=="ACTIVE")),ct),"SOURCE_WORK_UNAVAILABLE",403);
    }
    public async Task<object> List(long? branchId,string kind,int page,int pageSize,CancellationToken ct,string? status=null,string? search=null,string sort="latest",DateTime? from=null,DateTime? to=null){
        var scoped=kind=="MATERIAL_REQUEST"&&branchId!=null?await MaterialHistoryScope(branchId.Value,ct):null;
        var permission=Permission(kind,"read");var all=scoped!=null||await access.Allows(permission,branchId,ct:ct);if(!all)await access.Require(permission,branchId,true,ct);
        if(kind=="MATERIAL_REQUEST"&&branchId==null)Output.Require(await access.Allows(permission,null,ct:ct),"PERMISSION_DENIED",403);
        if(TransferKind(kind))Output.Require(branchId!=null&&all&&(await access.HasRole("OPERATION_MANAGER",branchId.Value,ct)||await access.HasRole("STOREKEEPER",branchId.Value,ct)),"PERMISSION_DENIED",403);
        var query=scoped??db.InventoryDocuments.AsNoTracking().Where(d=>d.Kind==kind&&(all||d.CreatedBy==actor.Id));
        query=TransferKind(kind)?query.Where(d=>d.BranchId==branchId||d.DestinationBranchId==branchId
            ||d.Kind=="TRANSFER_RECEIPT"&&db.InventoryDocuments.Any(s=>s.DocumentId==d.SourceDocumentId&&s.Kind=="TRANSFER"&&s.BranchId==branchId))
            :query.Where(d=>branchId==null?db.Branches.Any(b=>b.BranchId==d.BranchId&&b.IsActive):d.BranchId==branchId);
        page=Math.Max(page,1);pageSize=Math.Clamp(pageSize,1,100);
        var projectedStatus=kind=="TRANSFER"&&status is "IN_TRANSIT" or "PARTIALLY_RECEIVED" or "RECEIVED" or "REVERSED";
        var requestProgress=kind=="TRANSFER_REQUEST"&&status is "APPROVED" or "PREPARING" or "IN_TRANSIT" or "COMPLETED";
        if(requestProgress)query=query.Where(d=>d.Status=="APPROVED");
        else if(!string.IsNullOrWhiteSpace(status)&&!projectedStatus)query=query.Where(d=>d.Status==status);
        if(!string.IsNullOrWhiteSpace(search)){
            var term=search.Trim().Normalize();
            var number=term.TrimStart('#');
            // Generated 32-digit hex identifiers are hidden behind the human-readable document ID.
            query=query.Where(d=>d.DocumentId.ToString()==number || d.DocumentNo==term
                || ((d.DocumentNo.Length!=32 || EF.Functions.Like(d.DocumentNo,"%[^0-9a-fA-F]%")) && d.DocumentNo.Contains(term))
                || (d.Reason!=null && EF.Functions.Collate(d.Reason,InventorySearch.Collation).Contains(term))
                || (d.SupplierName!=null && EF.Functions.Collate(d.SupplierName,InventorySearch.Collation).Contains(term))
                || (d.Kind=="MATERIAL_REQUEST" && db.Users.Any(u=>u.UserId==d.CreatedBy
                    && EF.Functions.Collate(u.FullName,InventorySearch.Collation).Contains(term))));
        }
        Output.Require(sort is "latest" or "oldest" or "number" || kind=="MATERIAL_REQUEST" && sort is "waiting" or "status","INVALID_SORT",400);
        Output.Require(from==null||to==null||from<=to,"INVALID_DATE_RANGE",400);
        if(from!=null)query=query.Where(d=>d.CreatedAt>=from);if(to!=null)query=query.Where(d=>d.CreatedAt<=to);
        if(projectedStatus){
            var projected=await TransferStatusProjection.Read(db,await query.Where(d=>d.PostedAt!=null).Select(d=>d.DocumentId).ToArrayAsync(ct),ct);
            var ids=projected.Where(x=>x.Value==status).Select(x=>x.Key).ToArray();query=query.Where(d=>ids.Contains(d.DocumentId));
        }
        if(requestProgress){
            var requestIds=await query.Select(d=>d.DocumentId).ToArrayAsync(ct);
            var workflows=await RequestWorkflows(requestIds,ct);
            var ids=requestIds.Where(id=>workflows.GetValueOrDefault(id,"APPROVED")==status).ToArray();
            query=query.Where(d=>ids.Contains(d.DocumentId));
        }
        var ordered=sort=="oldest"?query.OrderBy(d=>d.DocumentId):sort=="number"?query.OrderBy(d=>d.DocumentNo).ThenBy(d=>d.DocumentId):query.OrderByDescending(d=>d.DocumentId);
        if(sort=="waiting") ordered=query.OrderByDescending(d=>d.Status=="PENDING_APPROVAL")
            .ThenBy(d=>db.DocumentEvents.Where(e=>e.DocumentId==d.DocumentId&&e.EventType=="SUBMIT")
                .Max(e=>(DateTime?)e.OccurredAt)??d.CreatedAt).ThenBy(d=>d.DocumentId);
        if(sort=="status") ordered=query.OrderBy(d=>d.Status).ThenBy(d=>d.DocumentId);
        var rows=await ordered.Skip((page-1)*pageSize).Take(pageSize).ToArrayAsync(ct);
        var items = kind switch
        {
            "MATERIAL_REQUEST" => await MaterialRows(rows,ct),
            _ when TransferKind(kind) => await WithRequestCodes(await TransferRows(rows,ct),rows,ct),
            _ => await WithRequestCodes(rows.Select(Output.Record).ToArray(),rows,ct)
        };
        return new PageDto<ResourceDto>(items,await query.CountAsync(ct),page,pageSize);
    }
    public async Task<object> Detail(long id,CancellationToken ct){var d=await Load(id,"read",ct);
        var workflows=await TransferWorkflows([d],ct);
        var canApprove=false;
        var canApproveAndIssue=false;
        if(d.Kind=="MATERIAL_REQUEST"){
            try{
                await ApprovalAuthority(d,ct);
                if(d.Status=="PENDING_APPROVAL")await GuardWorkflowDocumentMutation(d,ct);
                canApprove=true;
                if(d.Status=="PENDING_APPROVAL"&&d.ApprovedBy==null&&d.ClosedAt==null&&d.SourceWarehouseId!=null){
                    await RequireIssueAuthority(d.BranchId,ct);
                    canApproveAndIssue=true;
                }
            }
            catch(ApiException e) when(e.Status is 403 || e.Code is "REQUESTER_DEPARTMENT_REQUIRED" or "ROOM_ISSUE_MATERIAL_NOT_FULFILLABLE"){ }
        }
        var expiries=await ReceiptExpiries(d,ct);
        var canViewHistory=await access.HasRole("OPERATION_MANAGER",d.BranchId,ct);
        var initial=await IsInitialRequest(d,ct);
        return new{history=d.Kind=="MATERIAL_REQUEST"?await MaterialHistoryRecord(d,canViewHistory,initial,ct):null,document=TransferStatusProjection.Document(d,workflows),canApprove,canApproveAndIssue,transfer=TransferKind(d.Kind)?await TransferContext(d,workflows,ct):null,inventory=await InventoryContext(d,workflows,initial,ct),
        lines=(await db.InventoryDocumentLines.AsNoTracking().Where(l=>l.DocumentId==id).OrderBy(l=>l.LineNo).ToArrayAsync(ct))
            .Select(line=>LineRecord(d,line,expiries.GetValueOrDefault(line.LineId))),
        fulfillment=(await db.VMaterialFulfillments.AsNoTracking().Where(f=>f.DocumentId==id).ToArrayAsync(ct)).Select(Output.Record),
        events=canViewHistory ? (await db.DocumentEvents.AsNoTracking().Where(e=>e.DocumentId==id).OrderByDescending(e=>e.DocumentEventId).Take(200)
            .Select(e=>new { Event=e, Actor=db.Users.Where(u=>u.UserId==e.ActorUserId).Select(u=>u.FullName).FirstOrDefault() })
            .ToArrayAsync(ct)).Select(row=>new ResourceDto(nameof(DocumentEvent),
                new Dictionary<string,object?>(Output.Record(row.Event).Fields){["actor"]=row.Actor})) : Array.Empty<ResourceDto>()};}
    public Task<object> Create(CreateDocumentRequest r,CancellationToken ct)=>CreateCore(r,ct);
    private Task<object> CreateCore(CreateDocumentRequest r,CancellationToken ct,bool assignedRoom=false)=>atomic.Run(async()=>{
        Output.Require(r.Kind!="REPLENISHMENT","USE_REQUEST_WORKFLOW",403);
        if(r.SourceDocumentId is long workflowSource)await GuardWorkflowDocumentMutation(await db.InventoryDocuments.SingleOrDefaultAsync(d=>d.DocumentId==workflowSource,ct)??throw new ApiException(404,"DOCUMENT_NOT_FOUND"),ct);
        var destination=r.ReceivingRoomId;
        if(r.Kind=="MATERIAL_REQUEST"&&r.SourceDocumentId!=null)destination=await db.InventoryDocuments.Where(d=>d.DocumentId==r.SourceDocumentId&&d.BranchId==r.BranchId).Select(d=>d.ReceivingRoomId).SingleOrDefaultAsync(ct);
        if(r.Kind=="MATERIAL_REQUEST"&&destination!=null){
            if(assignedRoom)Output.Require((await AssignedSupplyRooms(r.BranchId,ct)).Any(x=>x.WorkId==r.SourceWorkId&&x.RoomId==destination&&x.DepartmentId==r.DepartmentId),"ROOM_REPORT_REQUIRES_ASSIGNED_WORK",403);
            else await RequireManagedSupplyRoom(r.BranchId,destination.Value,ct);
        }
        if(TransferKind(r.Kind))await ValidateTransferCreate(r,ct);
        else if(r.Kind=="MATERIAL_REQUEST"&&destination!=null){Output.Require(r.DestinationBranchId==null||r.DestinationBranchId==r.BranchId,"SOURCE_BRANCH_MISMATCH");}
        else {if(r.Kind=="MATERIAL_REQUEST"&&!await access.Allows("MR_CREATE",r.BranchId,true,ct:ct)){
                Output.Require(r.SourceDocumentId==null&&r.ReceivingRoomId==null,"PERSONAL_MAINTENANCE_REQUEST_REQUIRED",403);
                await MaintenanceRequestAccess(r.BranchId,r.SourceWorkId,false,ct);
            }else await access.Require(Permission(r.Kind,"create"),r.BranchId,true,ct);Output.Require(r.DestinationBranchId==null||r.DestinationBranchId==r.BranchId,"SOURCE_BRANCH_MISMATCH");}
        if(r.OperationKey!=null){Output.Key(r.OperationKey.Value);Output.Require(!await db.DocumentEvents.AnyAsync(e=>e.ActorUserId==actor.Id&&e.OperationKey==r.OperationKey,ct),"OPERATION_ALREADY_APPLIED");}
        if(r.Kind=="MATERIAL_REQUEST"){
            var now=clock.GetUtcNow().UtcDateTime;
            Output.Require(r.DepartmentId!=null&&await db.Memberships.AnyAsync(m=>m.UserId==actor.Id&&m.BranchId==r.BranchId&&m.DepartmentId==r.DepartmentId&&m.Kind=="EMPLOYMENT"&&m.ValidFrom<=now&&(m.ValidTo==null||m.ValidTo>now),ct),"REQUESTER_DEPARTMENT_MEMBERSHIP_REQUIRED");
        }
        long? receivingRoomId=null;
        if(r.ReceivingRoomId is long roomId){
            Output.Require(r.Kind=="MATERIAL_REQUEST"&&r.SourceDocumentId==null,"ROOM_DESTINATION_REQUIRES_MATERIAL_REQUEST",400);
            Output.Require(await db.Rooms.AnyAsync(room=>room.RoomId==roomId&&room.BranchId==r.BranchId&&room.IsActive,ct),"ROOM_UNAVAILABLE");
            receivingRoomId=roomId;
        }
        if(r.SourceDocumentId!=null){var source=await Load(r.SourceDocumentId.Value,"read",ct);Output.Require(source.BranchId==r.BranchId||r.Kind=="TRANSFER_RECEIPT"&&source.Kind=="TRANSFER"&&source.DestinationBranchId==r.BranchId,"SOURCE_BRANCH_MISMATCH");receivingRoomId=source.BranchId==r.BranchId?source.ReceivingRoomId:null;}
        if(r.Kind=="MATERIAL_REQUEST"&&receivingRoomId!=null&&!assignedRoom)await RequireManagedSupplyRoom(r.BranchId,receivingRoomId.Value,ct);
        if(r.SourceWarehouseId!=null)Output.Require(await db.Warehouses.AnyAsync(w=>w.WarehouseId==r.SourceWarehouseId&&w.BranchId==r.BranchId&&w.IsActive,ct),"WAREHOUSE_UNAVAILABLE");
        if(r.DestinationWarehouseId!=null)Output.Require(await db.Warehouses.AnyAsync(w=>w.WarehouseId==r.DestinationWarehouseId&&w.BranchId==(r.DestinationBranchId??r.BranchId)&&w.IsActive,ct),"WAREHOUSE_UNAVAILABLE");
        if(r.SourceWorkId!=null){
            var source=await db.WorkItems.AsNoTracking().SingleOrDefaultAsync(w=>w.WorkId==r.SourceWorkId&&w.BranchId==r.BranchId&&!WorkRules.Terminal.Contains(w.Status),ct);
            Output.Require(source!=null,"SOURCE_WORK_UNAVAILABLE");
            if(r.Kind=="MATERIAL_REQUEST"&&source!.Kind=="MAINTENANCE")Output.Require(source.CreatedBy==actor.Id||await db.WorkAssignments.AnyAsync(a=>a.WorkId==source.WorkId&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE",ct)||await access.Allows("MAINTENANCE_ASSIGN",r.BranchId,ct:ct),"SOURCE_WORK_UNAVAILABLE");
        }
        var d=new InventoryDocument{DocumentNo=Guid.NewGuid().ToString("N"),BranchId=r.BranchId,Kind=r.Kind,Status=r.Kind=="REPLENISHMENT"?"REQUESTED":r.Kind=="STOCKTAKE"?"IN_PROGRESS":"DRAFT",
            DepartmentId=r.DepartmentId,SourceWarehouseId=r.SourceWarehouseId,DestinationWarehouseId=r.DestinationWarehouseId,DestinationBranchId=r.DestinationWarehouseId==null?null:r.DestinationBranchId??r.BranchId,
            SourceDocumentId=r.SourceDocumentId,SourceWorkId=r.SourceWorkId,ReceivingRoomId=receivingRoomId,SupplierName=r.SupplierName,Reason=r.Reason,ExpectedOn=r.ExpectedOn,CreatedBy=actor.Id};
        // SQL requires posted_at >= created_at. Use the posting clock for issue drafts too.
        if(d.Kind=="ISSUE")d.CreatedAt=clock.GetUtcNow().UtcDateTime;
        db.InventoryDocuments.Add(d);await db.SaveChangesAsync(ct);await Event(d,"CREATED",r.OperationKey??Guid.NewGuid(),r.Reason,ct);
        if(assignedRoom){audit.Add("AssignedRoomSupply",d.DocumentId,"REQUESTED",d.BranchId,after:new{d.SourceWorkId,d.ReceivingRoomId,d.DepartmentId});await db.SaveChangesAsync(ct);}
        return (object)Output.Record(d);
    },ct);
    private async Task RequireHousekeepingPersonalLine(InventoryDocument document,long itemId,CancellationToken ct)
    {
        if(document.Kind!="MATERIAL_REQUEST")return;
        if(document.ReceivingRoomId!=null){await RequireRoomSupplyItem(document,itemId,ct);return;}
        if(!await access.HasRole("HK_STAFF",document.BranchId,ct))return;
        if(await IsAuthorizedLinenLine(document,itemId,ct))return;
        // A dual-role technician retains the existing own assigned maintenance request path.
        if(document.SourceWorkId!=null&&await access.HasRole("MAINTENANCE_STAFF",document.BranchId,ct)
            &&await db.WorkItems.AnyAsync(w=>w.WorkId==document.SourceWorkId&&w.BranchId==document.BranchId&&w.Kind=="MAINTENANCE"
                &&!WorkRules.Terminal.Contains(w.Status)&&db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE"),ct)){
            await MaintenanceRequestAccess(document.BranchId,document.SourceWorkId,false,ct);return;
        }
        var item=await (from i in db.InventoryItems.AsNoTracking() join c in db.ReferenceValues on i.CategoryId equals c.ReferenceId
            join p in db.ItemLifecycleProfiles on i.ItemId equals p.ItemId
            where i.ItemId==itemId&&p.BranchId==document.BranchId select new{i.Code,Category=c.Code,p.Classification}).SingleOrDefaultAsync(ct);
        Output.Require(item!=null&&RequestWorkflowService.PersonalStockRequestEligible(item.Code,item.Category,item.Classification),"MATERIAL_ITEM_NOT_ELIGIBLE",400);
    }
    private static ResourceDto LineRecord(InventoryDocument document,InventoryDocumentLine line,DateOnly? expiresOn)
    {
        var record=Output.Record(line);
        if(document.Kind!="RECEIPT")return record;
        return record with { Fields=new Dictionary<string,object?>(record.Fields){["expiresOn"]=expiresOn} };
    }

    private sealed record ReceiptLineSnapshot(DateOnly? ExpiresOn);

    private async Task<Dictionary<long,DateOnly?>> ReceiptExpiries(InventoryDocument document,CancellationToken ct)
    {
        if(document.Kind!="RECEIPT")return [];
        // Read the latest save per line independently of the paged event history. A cleared date wins too.
        var latest=await db.DocumentEvents.AsNoTracking()
            .Where(e=>e.DocumentId==document.DocumentId&&e.EventType=="LINE_SAVED"&&e.LineId!=null)
            .GroupBy(e=>e.LineId)
            .Select(group=>new { LineId=group.Key, Snapshot=group.OrderByDescending(e=>e.DocumentEventId).Select(e=>e.SnapshotJson).First() })
            .ToArrayAsync(ct);
        return latest.ToDictionary(row=>row.LineId!.Value,
            row=>row.Snapshot==null?null:JsonSerializer.Deserialize<ReceiptLineSnapshot>(row.Snapshot)?.ExpiresOn);
    }

    public Task<object> Line(long id,long? lineId,DocumentLineRequest r,CancellationToken ct)=>atomic.Run(async()=>{
        var d=await Load(id,"create",ct);Output.Version(d.RowVersion,r.RowVersion);
        Output.Require(d.Status is "DRAFT" or "NEEDS_INFORMATION" or "REQUESTED" or "IN_PROGRESS","DOCUMENT_NOT_EDITABLE");
        Output.Require(d.ApprovedBy==null,"DOCUMENT_APPROVED_IMMUTABLE");
        Output.Require(r.Quantity>0&&r.UnitCost is null or >=0&&r.CountedQty is null or >=0,"INVALID_QUANTITY",400);
        if(r.ExpiresOn is DateOnly expiry){
            Output.Require(d.Kind=="RECEIPT","INVALID_DOCUMENT_KIND",400);
            Output.Require(expiry>=DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime.AddHours(7)),"EXPIRY_BEFORE_RECEIPT",400);
        }
        var item=await db.InventoryItems.SingleOrDefaultAsync(x=>x.ItemId==r.ItemId&&x.IsActive,ct)??throw new ApiException(409,"ITEM_UNAVAILABLE");
        await RequireHousekeepingPersonalLine(d,item.ItemId,ct);
        await ValidateLinenRequestLines(d,item.ItemId,r.Quantity,r.UnitId,ct);
        var unit=await db.ReferenceValues.SingleOrDefaultAsync(x=>x.ReferenceId==r.UnitId&&x.Kind=="UOM"&&x.IsActive,ct)??throw new ApiException(409,"UNIT_UNAVAILABLE");
        Output.Require(unit.ReferenceId==item.BaseUnitId||unit.BaseUnitId==item.BaseUnitId,"UNIT_MISMATCH",400);
        var factor=unit.ReferenceId==item.BaseUnitId?1:unit.ConversionFactor??0;
        var line=lineId==null?new InventoryDocumentLine{BranchId=d.BranchId,DocumentId=id,LineNo=(await db.InventoryDocumentLines.Where(l=>l.DocumentId==id).MaxAsync(l=>(int?)l.LineNo,ct)??0)+1}
            :await db.InventoryDocumentLines.SingleOrDefaultAsync(l=>l.DocumentId==id&&l.LineId==lineId,ct)??throw new ApiException(404,"LINE_NOT_FOUND");
        Output.Require(factor>0,"UNIT_MISMATCH",400);
        if(d.Kind=="MATERIAL_REQUEST"&&d.ReceivingRoomId!=null)Output.Require(SupplyMath.ValidQuantity(r.Quantity)&&decimal.Truncate(r.Quantity*factor)==r.Quantity*factor,"SUPPLY_WHOLE_QUANTITY_REQUIRED",400);
        line.ItemId=r.ItemId;line.UnitId=r.UnitId;line.ConversionFactor=factor;line.ActualQty=r.Quantity;line.RequestedQty=d.Kind is "MATERIAL_REQUEST" or "REPLENISHMENT" or "TRANSFER_REQUEST"?r.Quantity:null;
        line.UnitCost=r.UnitCost;line.SourceLineId=r.SourceLineId;line.CountedQty=r.CountedQty;
        if(d.Kind=="STOCKTAKE"){
            Output.Require(d.SourceWarehouseId!=null&&(lineId==null||r.CountedQty!=null),"WAREHOUSE_AND_COUNT_REQUIRED",400);
            Output.Require(!await db.InventoryDocumentLines.AnyAsync(l=>l.DocumentId==id&&l.ItemId==r.ItemId&&l.LineId!=line.LineId,ct),"DUPLICATE_STOCKTAKE_ITEM",409);
            // A count edits the observed quantity, never silently refreshes the stock snapshot.
            // Posting adjustments still rejects stock movements made since this snapshot.
            if(lineId==null||line.ExpectedQty==null){
                var balance=await db.StockMovements.Where(m=>m.WarehouseId==d.SourceWarehouseId&&m.ItemId==r.ItemId).SumAsync(m=>(decimal?)m.SignedBaseQty,ct)??0;
                line.ExpectedQty=balance/factor;
            }
        }
        if(r.SourceLineId!=null)Output.Require(await db.InventoryDocumentLines.AnyAsync(l=>l.LineId==r.SourceLineId&&l.DocumentId==d.SourceDocumentId&&l.ItemId==r.ItemId,ct),"SOURCE_LINE_MISMATCH");
        if(lineId==null)db.InventoryDocumentLines.Add(line);db.Entry(d).Property(x=>x.Reason).IsModified=true;
        await db.SaveChangesAsync(ct);
        await Event(d,"LINE_SAVED",Guid.NewGuid(),null,ct,d.Kind=="RECEIPT"?line.LineId:null,r.ExpiresOn);
        return (object)new{document=Output.Record(d),line=LineRecord(d,line,r.ExpiresOn)};
    },ct);
    public Task<object> Act(long id,string action,ActionRequest r,CancellationToken ct)
        =>Act(id,action,r,null,ct);

    internal Task<object> Act(long id,string action,ActionRequest r,IReadOnlyList<long>? personalRecipients,CancellationToken ct)=>atomic.Run(async()=>{
        if(action=="confirm-issue")return await ConfirmPersonalIssue(id,r,ct);
        await StaffSupplyService.Lock(db,ct);
        var issueOnApproval=action=="approve-and-issue";
        var d=await Load(id,issueOnApproval?"read":action,ct);Output.Key(r.OperationKey);
        if(issueOnApproval){
            Output.Require(d.Kind=="MATERIAL_REQUEST","INVALID_DOCUMENT_TRANSITION");
            await ApprovalAuthority(d,ct);
            await RequireIssueAuthority(d.BranchId,ct);
            Output.Require(r.ApprovedLines==null,"FULL_APPROVAL_REQUIRED",400);
        }
        if(d.Kind=="MATERIAL_REQUEST"&&(issueOnApproval||action=="reject")
            &&await WasMaterialDecisionApplied(d,r,issueOnApproval,ct))return (object)Output.Record(d);
        if(issueOnApproval)await GuardWorkflowDocumentMutation(d,ct);
        if(action=="post"&&d.Kind=="ISSUE"&&d.PostedAt!=null&&d.SourceDocumentId is long requestId
            &&await IsPersonalRequest(await db.InventoryDocuments.SingleAsync(x=>x.DocumentId==requestId,ct),ct)
            &&await db.DocumentEvents.AnyAsync(e=>e.DocumentId==id&&e.ActorUserId==actor.Id&&e.OperationKey==r.OperationKey&&e.EventType=="POST",ct))return (object)Output.Record(d);
        Output.Version(d.RowVersion,r.RowVersion);
        Output.Require(!await db.DocumentEvents.AnyAsync(e=>e.DocumentId==id&&e.ActorUserId==actor.Id&&e.OperationKey==r.OperationKey,ct),"OPERATION_ALREADY_APPLIED");
        var lines=await db.InventoryDocumentLines.Where(l=>l.DocumentId==id).OrderBy(l=>l.LineNo).ToArrayAsync(ct);var now=clock.GetUtcNow().UtcDateTime;
        if(action!="cancel")Output.Require(lines.Length>0,"DOCUMENT_LINES_REQUIRED");
        switch(action){
            case "submit":
                Output.Require(d.Kind is "MATERIAL_REQUEST" or "TRANSFER_REQUEST"&&d.Status is "DRAFT" or "NEEDS_INFORMATION","INVALID_DOCUMENT_TRANSITION");
                if(d.Kind=="MATERIAL_REQUEST")await ValidateLinenFulfillment(d,ct);
                if(d.Kind=="MATERIAL_REQUEST"&&d.ReceivingRoomId!=null)await RequireMaterialStorekeeperQueue(d.BranchId,ct);
                foreach(var line in lines){await RequireHousekeepingPersonalLine(d,line.ItemId,ct);if(d.Kind=="MATERIAL_REQUEST"&&d.ReceivingRoomId!=null)Output.Require(SupplyMath.ValidQuantity(line.ActualQty)&&decimal.Truncate(line.ActualQty*line.ConversionFactor)==line.ActualQty*line.ConversionFactor,"SUPPLY_WHOLE_QUANTITY_REQUIRED",400); }
                if(d.Kind=="TRANSFER_REQUEST")await ValidateTransferLines(d,lines,ct);
                d.Status="PENDING_APPROVAL";
                if(d.Kind=="MATERIAL_REQUEST"&&d.ReceivingRoomId!=null){
                    foreach(var recipient in await RequireMaterialStorekeeperQueue(d.BranchId,ct))
                        notifications.Add(d.BranchId,recipient,"PENDING_APPROVAL",$"Phiếu #{id}",null,id,r.OperationKey);
                }else if(d.Kind=="MATERIAL_REQUEST"&&personalRecipients!=null){
                    foreach(var recipient in personalRecipients)
                        notifications.Add(d.BranchId,recipient,"DOCUMENT_SUBMIT","Yêu cầu vật tư cá nhân chờ duyệt",null,id,r.OperationKey);
                }else if(d.Kind!="TRANSFER_REQUEST")await notifications.ForPermission(d.BranchId,"MR_APPROVE_L1","PENDING_APPROVAL",$"Phiếu #{id}",null,id,r.OperationKey,ct);
                break;
            case "approve-and-issue":
            case "approve":
                Output.Require(d.Kind is "MATERIAL_REQUEST" or "TRANSFER_REQUEST" or "ADJUSTMENT" or "RETURN" or "REVERSAL"&&d.Status is "PENDING_APPROVAL" or "DRAFT","INVALID_DOCUMENT_TRANSITION");
                if(d.Kind=="MATERIAL_REQUEST")Output.Require(d.Status=="PENDING_APPROVAL"&&d.ApprovedBy==null&&d.ClosedAt==null,"INVALID_DOCUMENT_TRANSITION");
                Output.Require(d.CreatedBy!=actor.Id,"INDEPENDENT_APPROVER_REQUIRED",403);
                if(d.Kind=="ADJUSTMENT")Output.Require(d.ApprovedBy==null,"DOCUMENT_ALREADY_APPROVED");
                if(d.Kind=="ADJUSTMENT"&&await (from l in db.InventoryDocumentLines join s in db.InventoryDocumentLines on l.SourceLineId equals s.LineId
                    where l.DocumentId==d.DocumentId&&s.CountedQty<s.ExpectedQty&&db.ItemLifecycleProfiles.Any(p=>p.BranchId==d.BranchId&&p.ItemId==l.ItemId&&p.Classification=="CONSUMABLE") select l.LineId).AnyAsync(ct))
                    await ValidateSavedAdjustmentBatches(d,ct);
                if(d.Kind=="TRANSFER_REQUEST"){Output.Require(d.Status=="PENDING_APPROVAL","INVALID_DOCUMENT_TRANSITION");await ValidateTransferLines(d,lines,ct);}
                if(d.Kind=="MATERIAL_REQUEST")await access.RequireRolePermission("STOREKEEPER","MR_APPROVE_L1",d.BranchId,ct);
                d.ApprovedBy=actor.Id;d.ApprovedAt=now;if(d.Kind is "MATERIAL_REQUEST" or "TRANSFER_REQUEST")d.Status="APPROVED";
                if(r.ApprovedLines!=null)Output.Require(r.ApprovedLines.Count==lines.Length&&r.ApprovedLines.Select(x=>x.LineId).Distinct().Count()==lines.Length,"ALL_APPROVAL_LINES_REQUIRED",400);
                if(d.Kind=="ADJUSTMENT"&&r.ApprovedLines!=null)Output.Require(lines.All(l=>r.ApprovedLines.SingleOrDefault(a=>a.LineId==l.LineId)?.Quantity==l.ActualQty),"ADJUSTMENT_FULL_APPROVAL_REQUIRED",400);
                foreach(var l in lines){var quantity=r.ApprovedLines==null?l.RequestedQty??l.ActualQty:r.ApprovedLines.SingleOrDefault(x=>x.LineId==l.LineId)?.Quantity??-1;
                    Output.Require(quantity>=0&&quantity<=(l.RequestedQty??l.ActualQty),"APPROVED_QUANTITY_EXCEEDS_REQUEST",400);l.ApprovedQty=quantity;}
                if(d.Kind=="TRANSFER_REQUEST"){Output.Require(lines.Any(l=>l.ApprovedQty>0),"APPROVAL_QUANTITY_REQUIRED",400);await ValidateTransferApprovalStock(d,lines,ct);}
                break;
            case "reject":
                if(d.Kind=="MATERIAL_REQUEST")Output.Require(d.ApprovedBy==null&&d.ClosedAt==null,"INVALID_DOCUMENT_TRANSITION");
                Output.Reason(r.Reason);Output.Require(d.Status=="PENDING_APPROVAL"||d.Status=="DRAFT"&&d.ApprovedBy==null&&await ConsumableReduction(d,ct),"INVALID_DOCUMENT_TRANSITION");
                Output.Require(d.CreatedBy!=actor.Id,"INDEPENDENT_APPROVER_REQUIRED",403);
                d.Status="REJECTED";
                if(d.Kind!="MATERIAL_REQUEST")d.Reason=r.Reason;
                break;
            case "request-information":
                Output.Reason(r.Reason);Output.Require(d.Kind=="MATERIAL_REQUEST"&&d.Status=="PENDING_APPROVAL","INVALID_DOCUMENT_TRANSITION");d.Status="NEEDS_INFORMATION";break;
            case "count":Output.Require(d.Kind=="STOCKTAKE"&&d.Status=="IN_PROGRESS"&&lines.All(l=>l.CountedQty!=null),"COUNT_INCOMPLETE");d.Status="COUNTED";break;
            case "cancel":Output.Reason(r.Reason);
                Output.Require(d.PostedAt==null&&(d.Status is "DRAFT" or "IN_PROGRESS" or "PENDING_APPROVAL" or "NEEDS_INFORMATION"||d.Kind=="TRANSFER_REQUEST"&&d.Status=="APPROVED"),"DOCUMENT_CANNOT_CANCEL");
                if(d.Kind=="TRANSFER_REQUEST")Output.Require(!await db.InventoryDocuments.AnyAsync(x=>x.SourceDocumentId==id&&x.PostedAt!=null,ct),"TRANSFER_ALREADY_DISPATCHED");
                d.Status="CANCELLED";d.ClosedAt=now;break;
            case "close":Output.Reason(r.Reason);Output.Require(d.Kind is "MATERIAL_REQUEST" or "REPLENISHMENT","INVALID_DOCUMENT_TRANSITION");
                d.Status=d.Kind=="MATERIAL_REQUEST"?"REMAINDER_CLOSED":"CLOSED";d.ClosedAt=now;break;
            case "post":await Post(d,lines,r,ct);break;
            default:throw new ApiException(400,"UNKNOWN_ACTION");
        }
        await db.SaveChangesAsync(ct);
        if(issueOnApproval){
            await Event(d,"APPROVE",r.OperationKey,r.Reason,ct);
            await IssueApprovedRequest(d,lines,r,ct);
            return (object)Output.Record(d);
        }
        if(d.Kind=="MATERIAL_REQUEST"&&action is "reject" or "cancel")
            await CancelLinkedLinenWork(d,r.OperationKey,now,ct);
        await Event(d,action.ToUpperInvariant(),r.OperationKey,r.Reason,ct);
        if(TransferKind(d.Kind))await NotifyTransfer(d,action,r.OperationKey,ct);
        else if(d.Kind=="MATERIAL_REQUEST"){
            if(action!="submit"&&d.CreatedBy!=actor.Id){
                var handler=await db.Users.Where(u=>u.UserId==actor.Id).Select(u=>u.FullName).SingleAsync(ct);
                var reason=r.Reason?.Trim().ReplaceLineEndings(" ");
                var subject=$"Phiếu #{id} · {handler}"+(string.IsNullOrEmpty(reason)?"":$" · {reason}");
                notifications.Add(d.BranchId,d.CreatedBy,"DOCUMENT_"+action.ToUpperInvariant(),subject,null,id,r.OperationKey);
            }
        }
        else notifications.Add(d.BranchId,d.CreatedBy,"DOCUMENT_"+action.ToUpperInvariant(),d.DocumentNo,null,id,r.OperationKey);
        await db.SaveChangesAsync(ct);return (object)Output.Record(d);
    },ct);
    private async Task Post(InventoryDocument d,InventoryDocumentLine[] lines,ActionRequest r,CancellationToken ct)
    {
        await access.RequireRolePermission("STOREKEEPER",Permission(d.Kind,"post"),d.BranchId,ct);
        await StaffSupplyService.Lock(db,ct);
        Output.Require(d.Status=="DRAFT"&&d.PostedAt==null,"DOCUMENT_ALREADY_POSTED");
        Output.Require(d.Kind is "RECEIPT" or "ISSUE" or "RETURN" or "TRANSFER" or "TRANSFER_RECEIPT" or "ADJUSTMENT" or "REVERSAL","DOCUMENT_NOT_POSTABLE");
        if(d.Kind is "ADJUSTMENT" or "RETURN" or "REVERSAL")Output.Require(d.ApprovedBy!=null&&d.ApprovedBy!=actor.Id,"INDEPENDENT_APPROVAL_REQUIRED");
        if(d.Kind=="ISSUE")await RequireIssueAuthority(d.BranchId,ct);
        var incoming=d.Kind is "RECEIPT" or "RETURN" or "TRANSFER_RECEIPT";
        var warehouse=incoming?d.DestinationWarehouseId:d.SourceWarehouseId;
        Output.Require(warehouse!=null,"WAREHOUSE_REQUIRED",400);
        Output.Require(await db.Warehouses.AnyAsync(w=>w.WarehouseId==warehouse&&w.BranchId==d.BranchId&&w.IsActive,ct),"WAREHOUSE_UNAVAILABLE");
        InventoryDocument? source=null;
        if(d.SourceDocumentId!=null)source=await db.InventoryDocuments.SingleAsync(x=>x.DocumentId==d.SourceDocumentId,ct);
        var bf04Receipt=await Bf04ReceiptAcceptance(d,source,lines,ct);
        if(source?.Kind=="REPLENISHMENT"){
            await access.Require("REPLENISHMENT_RECEIVE",d.BranchId,ct:ct);
            // Read inside the serializable posting transaction, including drafts created before closure.
            // ClosedAt also protects inconsistent source statuses left by older application versions.
            Output.Require(source.Status!="CLOSED"&&source.ClosedAt==null,"REPLENISHMENT_CLOSED");
        }
        if(d.Kind is "ISSUE" or "RETURN" or "TRANSFER_RECEIPT" or "ADJUSTMENT" or "REVERSAL")Output.Require(source!=null,"SOURCE_DOCUMENT_REQUIRED");
        if(d.Kind=="ISSUE"){
            Output.Require(source!.Kind=="MATERIAL_REQUEST"&&source.BranchId==d.BranchId&&source.ApprovedBy!=null&&source.Status is "APPROVED" or "PARTIALLY_ISSUED"&&source.ClosedAt==null,"APPROVED_REQUEST_REQUIRED");
            Output.Require(source.SourceWarehouseId==d.SourceWarehouseId,"SOURCE_WAREHOUSE_MISMATCH");
            if(source.ApprovedBy==actor.Id)await access.RequireRolePermission("STOREKEEPER","MR_APPROVE_L1",d.BranchId,ct);
        }
        if(d.Kind is "TRANSFER" or "TRANSFER_RECEIPT")await ValidateTransferPost(d,source,lines,ct);
        if(d.Kind=="TRANSFER")Output.Require(d.SourceWarehouseId!=d.DestinationWarehouseId,"TRANSFER_DESTINATION_MISMATCH");
        if(d.Kind=="REVERSAL"){
            Output.Reason(d.Reason);
            Output.Require(source!.PostedAt!=null&&source.Kind!="REVERSAL","ORIGINAL_MOVEMENT_REQUIRED");
            Output.Require(!await CrossBranchTransfer(source,ct),"CROSS_BRANCH_TRANSFER_REVERSAL_UNSUPPORTED");
            Output.Require(!await db.InventoryDocuments.AnyAsync(x=>x.SourceDocumentId==source.DocumentId&&x.PostedAt!=null&&x.Kind!="REVERSAL",ct),"DOCUMENT_HAS_POSTED_DEPENDENTS");
        }
        if(d.Kind=="TRANSFER_RECEIPT")Output.Require(source!.Kind=="TRANSFER"&&source.PostedAt!=null&&source.DestinationWarehouseId==d.DestinationWarehouseId,"TRANSFER_DESTINATION_MISMATCH");
        // Direct API creation must retain receipt/discrepancy evidence too, not only Derive.
        if(d.Kind=="TRANSFER_RECEIPT")Output.Reason(r.Reason??d.Reason);
        if(d.Kind=="RETURN")Output.Require(source!.Kind=="ISSUE"&&source.PostedAt!=null&&source.SourceWarehouseId==d.DestinationWarehouseId,"RETURN_SOURCE_MISMATCH");
        if(d.Kind=="RETURN"&&source?.ReceivingRoomId==null)throw new ApiException(409,"USE_STAFF_RETURN_CONFIRMATION");
        if(d.Kind=="REVERSAL"&&source?.Kind=="ISSUE"&&source.ReceivingRoomId==null)throw new ApiException(409,"USE_STAFF_RETURN_CONFIRMATION");
        if(d.Kind=="ADJUSTMENT")Output.Require(source!.Kind=="STOCKTAKE"&&source.Status=="COUNTED"&&source.SourceWarehouseId==warehouse,"STOCKTAKE_REQUIRED");
        var pending=new List<StockMovement>();
        foreach(var l in lines){
            var qty=l.ActualQty*l.ConversionFactor;Output.Require(qty>0,"POSITIVE_QUANTITY_REQUIRED",400);
            if(d.Kind=="ISSUE"&&source?.ReceivingRoomId is long receivingRoom){
                Output.Require(await db.Rooms.AnyAsync(room=>room.RoomId==receivingRoom&&room.BranchId==d.BranchId&&room.IsActive,ct),"ROOM_UNAVAILABLE");
                var targetJson=await db.DocumentEvents.Where(e=>e.DocumentId==source.DocumentId&&e.EventType=="ROOM_ALLOCATION_TARGET").Select(e=>e.SnapshotJson).SingleOrDefaultAsync(ct);
                if(targetJson!=null){
                    using var target=System.Text.Json.JsonDocument.Parse(targetJson);
                    var current=await db.ReusablePositions.Where(p=>p.BranchId==d.BranchId&&p.RoomId==receivingRoom&&p.ItemId==l.ItemId&&p.Status=="IN_USE").SumAsync(p=>(decimal?)p.Quantity,ct)??0;
                    Output.Require(lines.Where(line=>line.ItemId==l.ItemId).Sum(line=>line.ActualQty*line.ConversionFactor)<=Math.Max(0,target.RootElement.GetProperty("target").GetDecimal()-current),"TARGET_QUANTITY_CHANGED",409);
                }
            }
            Output.Require(await db.InventoryItems.AnyAsync(i=>i.ItemId==l.ItemId&&i.IsActive,ct),"ITEM_INACTIVE");
            var sign=incoming?1m:-1m;long? reverse=null;
            var original=l.SourceLineId==null?null:await db.InventoryDocumentLines.SingleOrDefaultAsync(x=>x.LineId==l.SourceLineId&&x.DocumentId==d.SourceDocumentId&&x.ItemId==l.ItemId,ct);
            if(d.Kind=="ISSUE"){
                Output.Require(original!=null,"SOURCE_LINE_REQUIRED");
                var remaining=await Remaining(source!,original!,"ISSUE",ct)*original!.ConversionFactor;
                var planned=-pending.Where(m=>lines.Any(previous=>previous.LineId==m.LineId&&previous.SourceLineId==l.SourceLineId)).Sum(m=>m.SignedBaseQty);
                Output.Require(qty+planned<=remaining,"SOURCE_QUANTITY_EXCEEDED");
            }
            if(d.Kind is "RETURN" or "TRANSFER_RECEIPT" or "ADJUSTMENT" or "REVERSAL")Output.Require(original!=null,"SOURCE_LINE_REQUIRED");
            if(d.Kind is "RETURN" or "TRANSFER_RECEIPT"||d.Kind=="RECEIPT"&&source?.Kind=="REPLENISHMENT"){
                Output.Require(original!=null,"SOURCE_LINE_REQUIRED");
                var used=await (from movement in db.StockMovements join line in db.InventoryDocumentLines on movement.LineId equals line.LineId
                    join child in db.InventoryDocuments on line.DocumentId equals child.DocumentId
                    where line.SourceLineId==l.SourceLineId&&child.Kind==d.Kind&&!db.StockMovements.Any(x=>x.ReversalOfMovementId==movement.MovementId)
                    select (decimal?)movement.SignedBaseQty).SumAsync(ct)??0;
                used+=pending.Where(m=>lines.Any(previous=>previous.LineId==m.LineId&&previous.SourceLineId==l.SourceLineId)).Sum(m=>m.SignedBaseQty);
                Output.Require(bf04Receipt||used+qty<=original!.ActualQty*original.ConversionFactor,"SOURCE_QUANTITY_EXCEEDED");
            }
            if(d.Kind=="ADJUSTMENT"){
                Output.Require(l.ApprovedQty==l.ActualQty,"ADJUSTMENT_FULL_APPROVAL_REQUIRED");
                var difference=(original!.CountedQty-original.ExpectedQty)*original.ConversionFactor;
                Output.Require(difference!=null&&Math.Abs(difference.Value)==qty,"ADJUSTMENT_MUST_MATCH_COUNT");
                Output.Require(!await db.InventoryDocumentLines.AnyAsync(x=>x.SourceLineId==original.LineId&&db.StockMovements.Any(m=>m.LineId==x.LineId),ct),"COUNT_ALREADY_ADJUSTED");
                Output.Require(!pending.Any(m=>lines.Any(previous=>previous.LineId==m.LineId&&previous.SourceLineId==l.SourceLineId)),"COUNT_ALREADY_ADJUSTED");
                var current=await db.StockMovements.Where(m=>m.WarehouseId==warehouse&&m.ItemId==l.ItemId).SumAsync(m=>(decimal?)m.SignedBaseQty,ct)??0;
                Output.Require(current==original.ExpectedQty*original.ConversionFactor,"STOCK_CHANGED_RECOUNT_REQUIRED");sign=difference>0?1:-1;
            }
            if(d.Kind=="REVERSAL"){
                var movement=await db.StockMovements.SingleOrDefaultAsync(m=>m.LineId==original!.LineId&&m.WarehouseId==warehouse,ct)??throw new ApiException(409,"ORIGINAL_MOVEMENT_REQUIRED");
                Output.Require(movement.ReversalOfMovementId==null&&Math.Abs(movement.SignedBaseQty)==qty,"EXACT_REVERSAL_REQUIRED");
                sign=movement.SignedBaseQty>0?-1:1;reverse=movement.MovementId;
            }
            pending.Add(new StockMovement{BranchId=d.BranchId,LineId=l.LineId,WarehouseId=warehouse!.Value,ItemId=l.ItemId,SignedBaseQty=sign*qty,UnitCost=l.UnitCost,ReversalOfMovementId=reverse,CreatedBy=actor.Id,OccurredAt=clock.GetUtcNow().UtcDateTime});
        }
        foreach(var group in pending.GroupBy(m=>new{m.WarehouseId,m.ItemId})){
            var balance=await db.StockMovements.Where(m=>m.WarehouseId==group.Key.WarehouseId&&m.ItemId==group.Key.ItemId).SumAsync(m=>(decimal?)m.SignedBaseQty,ct)??0;
            Output.Require(balance+group.Sum(m=>m.SignedBaseQty)>=0,"STOCK_INSUFFICIENT");
        }
        d.PostedBy=actor.Id;d.PostedAt=clock.GetUtcNow().UtcDateTime;d.Status=d.Kind=="TRANSFER"?"IN_TRANSIT":"POSTED";
        await db.SaveChangesAsync(ct);
        var expiries=await ReceiptExpiries(d,ct);
        var batches=new StockBatchAccounting(db,clock);
        foreach(var movement in pending){
            db.StockMovements.Add(movement);
            await db.SaveChangesAsync(ct);
            await batches.Post(d,movement,ct,receiptExpiresOn:expiries.GetValueOrDefault(movement.LineId));
        }
        if(d.Kind=="ISSUE"&&source!=null&&await IsPersonalRequest(source,ct)){
            await new StaffSupplyService(db,access,actor,atomic,audit,clock,this).ValidatePersonalIssue(d,source,ct);
            notifications.Add(source.BranchId,source.CreatedBy,"DOCUMENT_POST",$"Phiếu #{source.DocumentId} · Kho đã xuất hàng. Mở Vật tư của tôi để xác nhận số lượng thực nhận.",null,source.DocumentId,r.OperationKey);
        }
        var fulfillmentSource=source;
        if(d.Kind=="REVERSAL"&&source?.SourceDocumentId!=null)
            fulfillmentSource=await db.InventoryDocuments.SingleAsync(x=>x.DocumentId==source.SourceDocumentId,ct);
        if(fulfillmentSource?.Kind=="MATERIAL_REQUEST"&&fulfillmentSource.ClosedAt==null&&fulfillmentSource.Status!="REMAINDER_CLOSED"){
            var remaining=await db.VMaterialFulfillments.AnyAsync(f=>f.DocumentId==fulfillmentSource.DocumentId&&f.MissingBaseQty>0,ct);
            var any=await db.VMaterialFulfillments.AnyAsync(f=>f.DocumentId==fulfillmentSource.DocumentId&&f.IssuedBaseQty>0,ct);
            fulfillmentSource.Status=remaining?(any?"PARTIALLY_ISSUED":"APPROVED"):"FULLY_ISSUED";
        }
        if(fulfillmentSource?.Kind=="REPLENISHMENT"&&fulfillmentSource.ClosedAt==null&&fulfillmentSource.Status!="CLOSED"){
            var originals=await db.InventoryDocumentLines.Where(l=>l.DocumentId==fulfillmentSource.DocumentId).ToArrayAsync(ct);var full=true;var any=false;
            foreach(var line in originals){var received=await (from m in db.StockMovements join l in db.InventoryDocumentLines on m.LineId equals l.LineId where l.SourceLineId==line.LineId&&!db.StockMovements.Any(x=>x.ReversalOfMovementId==m.MovementId) select (decimal?)m.SignedBaseQty).SumAsync(ct)??0;full&=received>=line.ActualQty*line.ConversionFactor;any|=received>0;}
            fulfillmentSource.Status=full?"FULLY_RECEIVED":any?"PARTIALLY_RECEIVED":"REQUESTED";
        }
        // Shipment/receipt changes pending quantities at both ends even though only one
        // warehouse ledger moves. Refresh both branches inside the posting transaction.
        var alertBranches=new HashSet<long>{d.BranchId};
        if(d.Kind=="TRANSFER"&&d.DestinationBranchId is long destinationBranch)alertBranches.Add(destinationBranch);
        if(d.Kind=="TRANSFER_RECEIPT"&&source!=null)alertBranches.Add(source.BranchId);
        var lowStock=new LowStockService(db,notifications,clock,configuration);
        foreach(var branch in alertBranches.Order())await lowStock.Reconcile(ct,branch);
    }
    private async Task RequireIssueAuthority(long branch,CancellationToken ct)
    {
        await access.RequireRolePermission("STOREKEEPER","MR_FULFILL",branch,ct);
        await access.RequireRolePermission("STOREKEEPER","STOCK_ISSUE_POST",branch,ct);
    }
    private async Task ApprovalAuthority(InventoryDocument d,CancellationToken ct)
    {
        Output.Require(d.CreatedBy!=actor.Id,"INDEPENDENT_APPROVER_REQUIRED",403);
        // A storekeeper may approve and issue, but cannot approve their own request.
        await access.RequireRolePermission("STOREKEEPER","MR_APPROVE_L1",d.BranchId,ct);
        Output.Require(d.DestinationBranchId==null||d.DestinationBranchId==d.BranchId,"USE_TRANSFER_REQUEST_FOR_OTHER_BRANCH",400);
    }
    private async Task Event(InventoryDocument d,string action,Guid key,string? reason,CancellationToken ct,
        long? lineId=null,DateOnly? expiresOn=null){
        var revision=(await db.DocumentEvents.Where(e=>e.DocumentId==d.DocumentId).MaxAsync(e=>(int?)e.RevisionNo,ct)??0)+1;
        var document=Output.Record(d);
        var snapshot=lineId==null?JsonSerializer.Serialize(document)
            :JsonSerializer.Serialize(new { document.Type, document.Fields, LineId=lineId, ExpiresOn=expiresOn });
        db.DocumentEvents.Add(new DocumentEvent{BranchId=d.BranchId,DocumentId=d.DocumentId,LineId=lineId,EventType=action,
            RevisionNo=revision,ActorUserId=actor.Id,OperationKey=key,Reason=reason,SnapshotJson=snapshot});
        audit.Add("InventoryDocument",d.DocumentId,action,d.BranchId,key:key);await db.SaveChangesAsync(ct);
    }
}
