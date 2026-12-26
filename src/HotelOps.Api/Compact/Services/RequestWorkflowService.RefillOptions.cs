using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class RequestWorkflowService
{
    private sealed record PersonalRequestContext(long AssignmentId,bool Initial,MaterialRequestGroup[]? Groups=null);

    private async Task PersonalMaterialAccess(long branch,CancellationToken ct)
    {
        await access.Require("IR_CREATE",branch,true,ct);
        await access.Require("MR_CREATE",branch,true,ct);
        Output.Require(await access.HasRole("HK_STAFF",branch,ct)&&!await access.HasRole("OPERATION_MANAGER",branch,ct),"REFILL_REQUESTER_REQUIRED",403);
    }

    private async Task<(long AssignmentId,long DepartmentId,string Name,DateOnly WorkDate,DateTime? StartedAt)> PersonalMaterialShift(long branch,CancellationToken ct)
    {
        await WorkdayAuthority.Require(db,access,actor,clock,branch,"HK_STAFF",ct);
        await ShiftCommandAccess.Require(db,actor.Id,branch,Now,ct,"MR_CREATE",true);
        var zone=await db.Branches.Where(b=>b.BranchId==branch&&b.IsActive).Select(b=>b.Timezone).SingleAsync(ct);
        var candidates=await (from a in db.WorkdayAssignments.AsNoTracking()
            join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId join r in db.Roles on s.RoleId equals r.RoleId
            where a.UserId==actor.Id&&a.Status=="WORKING"&&a.StartedAt!=null&&a.StartedAt<=Now&&a.EndedAt==null
                &&s.BranchId==branch&&s.IsActive&&r.IsActive&&r.Code=="HK_STAFF"
                &&db.Departments.Any(d=>d.DepartmentId==s.DepartmentId&&d.BranchId==branch&&d.IsActive)
                &&db.Memberships.Any(m=>m.UserId==actor.Id&&m.BranchId==branch&&m.DepartmentId==s.DepartmentId&&m.Kind=="EMPLOYMENT"&&m.ValidFrom<=Now&&(m.ValidTo==null||m.ValidTo>Now))
            select new{a.AssignmentId,s.DepartmentId,s.Name,a.WorkDate,a.StartedAt,s.StartMinute,s.EndMinute}).ToArrayAsync(ct);
        var active=candidates.Where(s=>ShiftCommandAccess.Covers(s.WorkDate,s.StartMinute,s.EndMinute,zone,Now)).ToArray();
        Output.Require(active.Length==1,"ACTIVE_SHIFT_REQUIRED",403);
        var shift=active[0];
        return (shift.AssignmentId,shift.DepartmentId,shift.Name,shift.WorkDate,shift.StartedAt);
    }

    private IQueryable<PersonalMaterialOption> PersonalMaterialItems(long branch,long? warehouse=null)=>
        PersonalMaterialItems(db,branch,warehouse);

    internal static IQueryable<PersonalMaterialOption> PersonalMaterialItems(HotelOpsCompactDbContext db,long branch,long? warehouse)=>
        from p in db.InventoryPolicies.AsNoTracking()
        join w in db.Warehouses on p.WarehouseId equals w.WarehouseId
        join i in db.InventoryItems on p.ItemId equals i.ItemId
        join u in db.ReferenceValues on i.BaseUnitId equals u.ReferenceId
        join c in db.ReferenceValues on i.CategoryId equals c.ReferenceId
        join l in db.ItemLifecycleProfiles on new{p.BranchId,p.ItemId} equals new{l.BranchId,l.ItemId}
        where p.BranchId==branch&&(warehouse==null||p.WarehouseId==warehouse)&&w.BranchId==branch&&w.IsActive&&i.IsActive&&u.IsActive&&u.Kind=="UOM"
            &&c.IsActive&&c.Kind=="ITEM_CATEGORY"&&(l.Classification=="CONSUMABLE"||l.Classification=="REUSABLE")
        orderby i.Name
        select new PersonalMaterialOption(i.ItemId,i.Name,i.BaseUnitId,u.Name,w.WarehouseId,w.Name,l.Classification,
            i.Code,u.Code,c.ReferenceId,c.Code,c.Name);

    // V3 request options depend on the current duty and branch catalog, never a V2 kit or holdings.
    public async Task<object> RefillOptions(long branch,CancellationToken ct,bool initial=false,WorkService? work=null)
    {
        await PersonalMaterialAccess(branch,ct);
        var shift=await PersonalMaterialShift(branch,ct);
        var catalog=await ResolveRequestCatalog(branch,initial,ct);
        var recipients = initial ? Array.Empty<long>() : await OnDutyMaterialRecipients(branch,ct);
        var coordination=initial ? null : await MaterialCoordinationOptions(branch,shift.DepartmentId,recipients,work,ct);
        var kit=initial?await InitialKit(branch,shift.AssignmentId,catalog.Items,ct):null;
        var availableQty = new Dictionary<long,decimal>();
        var shortages = new List<long>();
        var canViewStock = await access.Allows("INVENTORY_VIEW", branch, ct:ct);
        var candidates = initial ? catalog.Items : (await PersonalMaterialItems(branch).ToArrayAsync(ct))
            .Where(i => MaterialPurpose(i) != null)
            .GroupBy(i => i.ItemId).Where(g => g.Count() == 1).Select(g => g.Single()).ToArray();
        foreach (var item in candidates)
        {
            var available = await StockBatchAccounting.Available(db,item.WarehouseId,item.ItemId,Now,ct);
            if (canViewStock) availableQty[item.ItemId] = available;
            var needed = kit?.Lines.FirstOrDefault(line => line.ItemId == item.ItemId)?.Quantity;
            if (needed.HasValue ? available < needed.Value : available <= 0)
                shortages.Add(item.ItemId);
        }
        var storekeepers = await db.Users.AsNoTracking().Where(u => recipients.Contains(u.UserId))
            .OrderBy(u => u.FullName).Select(u => new { u.UserId, u.FullName }).ToArrayAsync(ct);
        return new{availableQty,shortages,storekeepers,assignmentId=shift.AssignmentId,departmentId=shift.DepartmentId,shiftName=shift.Name,
            branchId=branch,warehouseId=catalog.WarehouseId,workDate=shift.WorkDate,startedAt=shift.StartedAt,items=initial?catalog.Items:await AdditionalMaterialOptions(branch,catalog,ct),coordination,
            categories=await db.ReferenceValues.AsNoTracking().Where(c=>c.Kind=="ITEM_CATEGORY"&&c.IsActive)
                .OrderBy(c=>c.SortOrder).ThenBy(c=>c.ReferenceId).Select(c=>new{id=c.ReferenceId,c.Code,c.Name}).ToArrayAsync(ct),
            kit};
    }

    private async Task<long[]> OnDutyMaterialRecipients(long branch, CancellationToken ct)
    {
        var active = await ActiveQueueHandlers(branch, await Role("STOREKEEPER",ct), ct);
        if (active.Length == 0) return [];
        try
        {
            var eligible = await documents.RequireMaterialStorekeeperQueue(branch,ct);
            return active.Intersect(eligible).ToArray();
        }
        catch (ApiException error) when (error.Code == "MATERIAL_STOREKEEPER_UNAVAILABLE")
        {
            return [];
        }
    }

    public Task<object> RequestPersonalMaterials(PersonalMaterialRequest input,CancellationToken ct,WorkService? work=null)=>atomic.Run<object>(async()=>{
        await PersonalMaterialAccess(input.BranchId,ct);
        Output.Key(input.OperationKey);if(!input.Initial)Output.Reason(input.Reason);Quantities(input.Items);
        await Lock(ct);
        var payload=JsonSerializer.Serialize(input);
        var prior=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>(a.EntityType=="PersonalMaterialRequest"||a.EntityType=="PersonalMaterialSubmission")&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(prior!=null){
            Output.Require(PersonalMaterialPayloadMatches(prior.BeforeJson,input),"IDEMPOTENCY_KEY_REUSED");
            var previous = JsonSerializer.Deserialize<PersonalRequestContext>(prior.AfterJson!)?.Groups
                ?? [new("PERSONAL",long.Parse(prior.EntityKey),"document")];
            return await MaterialResult(previous,true,input.BranchId,ct);
        }
        var shift=await PersonalMaterialShift(input.BranchId,ct);
        var catalog=await ResolveRequestCatalog(input.BranchId,input.Initial,ct);
        var options=input.Initial?catalog.Items:(await PersonalMaterialItems(input.BranchId).ToArrayAsync(ct))
            .Where(i=>MaterialPurpose(i)!=null).GroupBy(i=>i.ItemId).Select(g=>g.First()).ToArray();
        Output.Require(input.Items.All(line=>options.Any(i=>i.ItemId==line.ItemId)),"MATERIAL_ITEM_NOT_ELIGIBLE",400);
        Output.Require(input.Items.All(line=>options.Single(i=>i.ItemId==line.ItemId).Classification!="REUSABLE"||decimal.Truncate(line.Quantity)==line.Quantity),"SUPPLY_WHOLE_QUANTITY_REQUIRED",400);
        var personal=input.Items.Where(l=>input.Initial || PersonalEligible(options.Single(i=>i.ItemId==l.ItemId))).ToArray();
        if(personal.Length>0)Output.Require(input.WarehouseId==catalog.WarehouseId&&catalog.WarehouseId!=0,"MATERIAL_WAREHOUSE_CHANGED",409);
        Output.Require(personal.All(l=>catalog.Items.Any(i=>i.ItemId==l.ItemId)),"MATERIAL_ITEM_NOT_ELIGIBLE",400);
        if(input.Initial){
            var kit=await InitialKit(input.BranchId,shift.AssignmentId,options,ct);
            Output.Require(kit.Warnings.Count==0,"INITIAL_KIT_CONFIGURATION_INVALID");
            Output.Require(kit.PendingDocumentId==null,"INITIAL_MATERIAL_REQUEST_PENDING");
            var required=kit.Lines.Where(l=>l.Quantity>0).Select(l=>new SupplyIssueQuantity(l.ItemId,l.Quantity)).OrderBy(l=>l.ItemId).ToArray();
            Output.Require(required.Length>0,"INITIAL_KIT_ALREADY_COVERED");
            Output.Require(input.KitVersion==kit.Version&&required.SequenceEqual(input.Items.OrderBy(l=>l.ItemId)),"INITIAL_KIT_CHANGED");
        }
        var groups=new List<MaterialRequestGroup>();
        // Validate context before creating any group; outer Atomic owns every nested service transaction.
        var linen = input.Initial ? null : await ValidateLinenSupply(input, options, shift.DepartmentId, work, ct);
        var room=input.Initial?null:await ValidateRoomSupply(input,options,ct);
        var keepers = await documents.RequireMaterialStorekeeperQueue(input.BranchId, ct);
        if (linen != null)
            Output.Require(keepers.Contains(linen.Recipient), "MATERIAL_STOREKEEPER_UNAVAILABLE", 409);
        // A personal-only refill can use the same selected keeper for its direct notification.
        // Approval remains in the branch queue and linen routes retain their own validation.
        if (!input.Initial && linen == null && personal.Length > 0 && input.LinenRecipientId is long recipientId)
        {
            Output.Require(keepers.Contains(recipientId) &&
                (await ActiveQueueHandlers(input.BranchId,await Role("STOREKEEPER",ct),ct)).Contains(recipientId),
                "MATERIAL_STOREKEEPER_UNAVAILABLE",409);
            keepers = [recipientId];
        }
        var reason=input.Initial?InitialKitReason:input.Reason;
        if(personal.Length>0){
            var created=(ResourceDto)await documents.Create(new(input.BranchId,"MATERIAL_REQUEST",shift.DepartmentId,catalog.WarehouseId,null,null,null,null,reason,null),ct);
            var id=Convert.ToInt64(created.Fields["documentId"]);
            var document=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id,ct);
            var items=options.ToDictionary(i=>i.ItemId);
            if(input.Initial)
            {
                // The initial kit combines personal and linen rows on one document.
                var lines=personal.Where(l=>items[l.ItemId].CategoryCode=="LINEN").ToArray();
                if(lines.Length>0)
                {
                    var personalLines=personal.Except(lines).ToArray();
                    audit.Add("LinenSupplyRequest",id,"CREATED",input.BranchId,
                        after:new{duty=shift.AssignmentId,lines,personalLines},key:Guid.NewGuid());
                    await db.SaveChangesAsync(ct);
                }
            }
            foreach(var line in personal)
                await documents.Line(id,null,new(Convert.ToBase64String(document.RowVersion),line.ItemId,items[line.ItemId].UnitId,line.Quantity,null,null),ct);
            await documents.Act(id,"submit",new(Convert.ToBase64String(document.RowVersion),input.OperationKey),keepers,ct);
            groups.Add(new("PERSONAL",id,"document"));
            audit.Add("PersonalMaterialRequest",id,"REQUESTED",input.BranchId,after:new PersonalRequestContext(shift.AssignmentId,input.Initial),key:Guid.NewGuid());
        }
        if(room!=null){var roomId=await documents.RequestAssignedRoomSupply(input.BranchId,room.WorkId,room.WarehouseId,reason,room.Lines,Guid.NewGuid(),ct);groups.Add(new("ROOM",roomId,"document"));}
        if (linen != null)
        {
            var documentId = await documents.RequestLinenSupply(input.BranchId, shift.DepartmentId, shift.AssignmentId,
                reason, linen.Lines, linen.Recipient, linen.RequestTypeId, ct);
            groups.Add(new("LINEN", documentId, "document", documentId));
        }
        audit.Add("PersonalMaterialSubmission",groups[0].Id,"REQUESTED",input.BranchId,before:JsonSerializer.Deserialize<JsonElement>(payload),after:new PersonalRequestContext(shift.AssignmentId,input.Initial,groups.ToArray()),key:input.OperationKey);
        await db.SaveChangesAsync(ct);
        return await MaterialResult(groups.ToArray(),false,input.BranchId,ct);
    },ct);

    public async Task<object> PersonalMaterialHistory(long branch,int page,CancellationToken ct)
    {
        await PersonalMaterialAccess(branch,ct);
        return await documents.MaterialHistory(branch,page,ct,true);
    }

    internal static bool PersonalMaterialPayloadMatches(string? saved,PersonalMaterialRequest input)
    {
        if(saved==null)return false;
        try{return JsonSerializer.Serialize(JsonSerializer.Deserialize<PersonalMaterialRequest>(saved))==JsonSerializer.Serialize(input);}
        catch(JsonException){return false;}
    }
}
