using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;
public sealed partial class WorkService
{
    private static string RoomIssueCode(long branch,string kind)=>$"ROOM_ISSUE_{branch}_{kind}";
    private static bool IsRoomIssueType(string code,long branch)=>code.StartsWith($"ROOM_ISSUE_{branch}_",StringComparison.Ordinal)
        &&(code.EndsWith("_BROKEN",StringComparison.Ordinal)||code.EndsWith("_MISSING",StringComparison.Ordinal));
    private sealed record RoomIssueFormSettings(RoomIssueImpactOption[]? Impacts=null,bool RequireNote=false);
    private static RoomIssueFormSettings RoomIssueForm(string? json)=>string.IsNullOrWhiteSpace(json)?new():JsonSerializer.Deserialize<RoomIssueFormSettings>(json,new JsonSerializerOptions{PropertyNameCaseInsensitive=true})??new();
    private static RoomIssueImpactOption[] IssueImpacts(string? json)=>RoomIssueForm(json).Impacts??[
        new("READINESS","Khả năng sẵn sàng phục vụ",true),new("SAFETY","An toàn — giữ phòng bảo trì",true)];
    private async Task RequireRoomIssueSupervisor(long branch,CancellationToken ct)
    {
        await access.RequireRolePermission("HOUSEKEEPING_SUPERVISOR","IR_PROCESS",branch,ct);
        Output.Require(!await access.HasRole("OPERATION_MANAGER",branch,ct),"OM_REQUEST_READ_ONLY",403);
    }
    public async Task<object> RoomIssueTypes(long branch,CancellationToken ct)
    {
        if(!await access.Allows("IR_CREATE",branch,true,ct:ct))await access.Require("INCIDENT_VIEW",branch,ct:ct);
        var prefix=$"ROOM_ISSUE_{branch}_";
        return (await db.ReferenceValues.AsNoTracking().Where(r=>r.Kind=="WORK_CATEGORY"&&r.Code.StartsWith(prefix)&&(r.Code.EndsWith("_BROKEN")||r.Code.EndsWith("_MISSING"))).OrderBy(r=>r.SortOrder).ThenBy(r=>r.Name).ToArrayAsync(ct))
            .Select(r=>new{r.ReferenceId,r.Name,r.IsActive,description=RoomIssueDescription(r.SettingsJson),impacts=IssueImpacts(r.SettingsJson),requireNote=RoomIssueForm(r.SettingsJson).RequireNote,kind=r.Code.EndsWith("_BROKEN")?"BROKEN":"MISSING",rowVersion=Convert.ToBase64String(r.RowVersion)});
    }
    private static string? RoomIssueDescription(string? json){if(string.IsNullOrEmpty(json))return null;using var doc=JsonDocument.Parse(json);return doc.RootElement.TryGetProperty("description",out var value)?value.GetString():null;}
    public Task<object> SaveRoomIssueType(long branch,RoomIssueTypeRequest request,CancellationToken ct)=>atomic.Run(async()=>{
        await access.RequireRolePermission("OPERATION_MANAGER","ROOM_SUPPLY_CONFIG",branch,ct);
        Output.Require(request.Kind is "BROKEN" or "MISSING","ROOM_ISSUE_TYPE_INVALID",400);
        Output.Require(!request.CreateNew||request.ReferenceId==null&&request.RowVersion==null,"ROOM_ISSUE_TYPE_INVALID",400);
        // Keep the code within reference_values.code (60), including bigint branch IDs.
        var code=request.CreateNew?$"ROOM_ISSUE_{branch}_{Guid.NewGuid().ToString("N")[..20]}_{request.Kind}":RoomIssueCode(branch,request.Kind);
        var row=request.ReferenceId is long id
            ? await db.ReferenceValues.SingleOrDefaultAsync(r=>r.ReferenceId==id&&r.Kind=="WORK_CATEGORY",ct)??throw new ApiException(404,"ROOM_ISSUE_TYPE_NOT_FOUND")
            : await db.ReferenceValues.SingleOrDefaultAsync(r=>r.Kind=="WORK_CATEGORY"&&r.Code==code,ct);
        Output.Require(row==null||IsRoomIssueType(row.Code,branch)&&row.Code.EndsWith("_"+request.Kind,StringComparison.Ordinal),"ROOM_ISSUE_TYPE_INVALID",400);
        if(row==null){Output.Require(request.RowVersion==null,"STALE_ROW_VERSION");row=new ReferenceValue{Kind="WORK_CATEGORY",Code=code,SortOrder=request.Kind=="BROKEN"?0:1};db.ReferenceValues.Add(row);}
        else {Output.Require(request.RowVersion!=null,"STALE_ROW_VERSION");Output.Version(row.RowVersion,request.RowVersion!);}
        var name=request.Name.Trim();Output.Require(name.Length>0,"NAME_REQUIRED",400);
        var prefix=$"ROOM_ISSUE_{branch}_";
        Output.Require(!await db.ReferenceValues.AnyAsync(r=>r.Kind=="WORK_CATEGORY"&&r.Code.StartsWith(prefix)&&r.Code!=row.Code&&r.Name==name,ct),"DUPLICATE_NAME",409);
        var impacts=request.Impacts??IssueImpacts(row.SettingsJson);
        Output.Require(impacts.Length==2&&impacts.Select(i=>i.Code).Distinct().Count()==2&&impacts.All(i=>i.Code is "READINESS" or "SAFETY"&& !string.IsNullOrWhiteSpace(i.Name)&&i.Name.Trim().Length<=120)&&(!request.IsActive||impacts.Any(i=>i.IsActive)),"ROOM_ISSUE_IMPACT_CONFIGURATION_INVALID",400);
        row.Name=name;row.IsActive=request.IsActive;row.SettingsJson=JsonSerializer.Serialize(new{branchId=branch,roomIssueKind=request.Kind,description=request.Description?.Trim(),impacts,requireNote=request.RequireNote});
        await db.SaveChangesAsync(ct);audit.Add("RoomIssueType",row.ReferenceId,"CONFIGURE",branch,after:new{request.Kind,row.Name,row.IsActive,request.Description});
        return (object)new{row.ReferenceId,row.Name,row.IsActive,rowVersion=Convert.ToBase64String(row.RowVersion)};
    },ct);
    private IQueryable<InventoryItem> RoomSpareItems(long branch)
    {
        // Use the same branch membership as the stock list, without exposing warehouse balances.
        var stock = db.VStockBalances.Where(b => b.BranchId == branch).Select(b => new { b.WarehouseId, b.ItemId })
            .Union(db.InventoryPolicies.Where(p => p.BranchId == branch).Select(p => new { p.WarehouseId, p.ItemId }));
        var items = from pair in stock
                    join warehouse in db.Warehouses on pair.WarehouseId equals warehouse.WarehouseId
                    where warehouse.BranchId == branch && warehouse.IsActive
                    select pair.ItemId;
        return from item in db.InventoryItems.AsNoTracking()
               join category in db.ReferenceValues on item.CategoryId equals category.ReferenceId
               where item.IsActive && category.IsActive && category.Kind == "ITEM_CATEGORY"
                   && category.Code == "ROOM_SPARE" && items.Contains(item.ItemId)
               select item;
    }

    private IQueryable<InventoryItem> ReusableItemsInRoom(long branch, long room) =>
        db.InventoryItems.AsNoTracking().Where(i => i.IsActive
            && db.ReusablePositions.Any(p => p.BranchId == branch && p.RoomId == room
                && p.ItemId == i.ItemId && p.Status == "IN_USE" && p.Quantity > 0)
            && db.ItemLifecycleProfiles.Any(l => l.BranchId == branch && l.ItemId == i.ItemId
                && l.Classification == "REUSABLE"));

    private IQueryable<InventoryItem> ReplacedItems(long branch, long work) =>
        db.InventoryItems.AsNoTracking().Where(i => i.IsActive
            && db.ReusableMovements.Any(m => m.BranchId == branch && m.WorkId == work
                && m.ItemId == i.ItemId && m.Kind == "REPLACEMENT"));

    public async Task<object> RoomIssueObjects(long branch,long roomId,CancellationToken ct,long? workId=null)
    {
        await access.Require("IR_CREATE",branch,true,ct);
        if(await access.HasRole("RECEPTION",branch,ct))
            Output.Require(await RoomService.ReceptionOnShift(db,actor.Id,clock,branch,ct),"RECEPTION_NOT_ON_SHIFT",403);
        Output.Require(!await access.HasRole("OPERATION_MANAGER",branch,ct),"OM_REQUEST_READ_ONLY",403);
        var room=await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r=>r.RoomId==roomId&&r.BranchId==branch&&r.IsActive,ct)??throw new ApiException(404,"ROOM_NOT_FOUND");
        if(!await access.HasRole("RECEPTION",branch,ct)){
            var context=await db.WorkItems.AsNoTracking().SingleOrDefaultAsync(w=>w.WorkId==workId&&w.BranchId==branch&&w.RoomId==roomId,ct);
            Output.Require(context!=null&&await CanReportDuringHousekeeping(context,ct),"ROOM_REPORT_EXECUTION_REQUIRED",403);
        }
        var openDamage=OpenAssetDamage(branch,roomId);
        var mergedDamage=(await OpenMergedDamage(branch,roomId,ct)).SelectMany(d=>d.AssetIds).ToArray();
        var assets=await db.Assets.AsNoTracking().Where(a=>a.RoomId==roomId&&a.BranchId==branch&&a.IsActive&&a.RetiredAt==null)
            .OrderBy(a=>a.Name).Select(a=>new{a.AssetId,a.Name,a.AssetCode,a.ConditionCode,
                hasOpenIssue=openDamage.Any(w=>w.AssetId==a.AssetId)||mergedDamage.Contains(a.AssetId)}).ToArrayAsync(ct);
        var assignedItems=await RoomIssuedItems(branch,roomId,ct);
        var durableIds=await db.SupplyConfigurations.AsNoTracking().Where(c=>c.BranchId==branch&&c.IsCurrent&&c.IsActive&&c.SupplyGroup=="B"&&c.ItemId!=null).Select(c=>c.ItemId!.Value).ToArrayAsync(ct);
        var items=assignedItems.Where(i=>durableIds.Contains(i.ItemId)).ToArray();
        var assessed=await AssessedConsumableItems(branch,roomId,workId,ct);
        items=items.Concat(assessed).DistinctBy(i=>i.ItemId).ToArray();
        var roomSpareItems = await access.HasRole("HOUSEKEEPING_SUPERVISOR", branch, ct)
            || await access.HasRole("RECEPTION", branch, ct)
            ? await RoomSpareItems(branch).OrderBy(i => i.Name).ThenBy(i => i.ItemId)
                .Select(i => new RoomIssuedItem(i.ItemId, i.Name)).ToArrayAsync(ct)
            : [];
        var reusableItems = await ReusableItemsInRoom(branch, roomId).OrderBy(i => i.Name)
            .Select(i => new RoomIssuedItem(i.ItemId, i.Name)).ToArrayAsync(ct);
        var missingAssets=await db.Assets.AsNoTracking().Where(a=>a.RoomId==roomId&&a.BranchId==branch&&a.IsActive&&a.RetiredAt==null
            &&!db.WorkItems.Any(w=>w.AssetId==a.AssetId&&w.BranchId==branch&&w.Kind=="INCIDENT"&&w.Status!="CANCELLED"
                &&db.WorkEvents.Any(e=>e.WorkId==w.WorkId&&e.EventType=="ROOM_ISSUE_REPORTED"&&e.SnapshotJson!=null&&e.SnapshotJson.Contains("\"Kind\":\"MISSING\""))))
            .OrderBy(a=>a.Name).Select(a=>new{a.AssetId,a.Name,a.AssetCode}).ToArrayAsync(ct);
        var missingReusableItems=new List<object>();
        if(workId!=null){
            var sourceWork=await MissingSourceCleaning(branch,roomId,workId,ct);
            var candidates = await ReplacedItems(branch, sourceWork).OrderBy(i => i.Name)
                .Select(i => new RoomIssuedItem(i.ItemId, i.Name)).ToArrayAsync(ct);
            foreach(var item in candidates){
                var available=await ReusableMissingCustody.Available(db,branch,roomId,sourceWork,item.ItemId,ct);
                missingReusableItems.Add(new{item.ItemId,item.Name,maxReportableQuantity=available.Sum(s=>s.Quantity)});
            }
        }
        var severities=await db.ReferenceValues.AsNoTracking().Where(v=>v.Kind=="SEVERITY"&&v.IsActive)
            .OrderBy(v=>v.SortOrder).Select(v=>new{v.ReferenceId,v.Name}).ToArrayAsync(ct);
        return new{room.RoomId,room.Code,isOccupied=room.OperationalStatus=="OCCUPIED",severities,rowVersion=Convert.ToBase64String(room.RowVersion),assets,missingAssets,items,reusableItems,missingReusableItems,roomSpareItems,people=await IncidentPeople(branch,ct)};
    }
    private sealed record ReplacementAssetOption(long AssetId,string Name);
    private async Task<ReplacementAssetOption[]> MissingReplacementOptions(WorkItem work,CancellationToken ct)
    {
        var missing=await db.Assets.AsNoTracking().SingleAsync(a=>a.AssetId==work.AssetId&&a.BranchId==work.BranchId,ct);
        if(missing.AssetTypeId==null||!CanDeliverMissingAsset(work,missing))return [];
        var claimed=await ClaimedMissingReplacements(work.WorkId,ct);
        var mergedDamage=(await OpenMergedDamage(work.BranchId,work.RoomId!.Value,ct)).SelectMany(d=>d.AssetIds).ToArray();
        return await db.Assets.AsNoTracking().Where(a=>a.AssetId!=missing.AssetId&&a.BranchId==work.BranchId&&a.RoomId==work.RoomId
            &&a.AssetTypeId==missing.AssetTypeId&&a.IsActive&&a.RetiredAt==null&&(a.ConditionCode=="GOOD"||a.ConditionCode=="FAIR")&&!claimed.Contains(a.AssetId)&&!mergedDamage.Contains(a.AssetId)
            &&!db.WorkItems.Any(w=>w.AssetId==a.AssetId&&w.Kind=="INCIDENT"&&w.Status!="CANCELLED"&&w.Status!="CLOSED"))
            .OrderBy(a=>a.Name).Select(a=>new ReplacementAssetOption(a.AssetId,a.Name)).ToArrayAsync(ct);
    }
    private sealed record IncidentPerson(long UserId,string FullName);
    private Task<IncidentPerson[]> IncidentPeople(long branch,CancellationToken ct)=>db.Users.AsNoTracking()
        .Where(u=>u.AccountStatus=="ACTIVE"&&u.EmploymentStatus=="ACTIVE"&&u.DeletedAt==null
            &&db.Memberships.Any(m=>m.UserId==u.UserId&&m.BranchId==branch&&m.Kind=="BRANCH_ACCESS"&&m.ValidFrom<=Now&&(m.ValidTo==null||m.ValidTo>Now)))
        .OrderBy(u=>u.FullName).Select(u=>new IncidentPerson(u.UserId,u.FullName)).ToArrayAsync(ct);
    private Task<RoomIssuedItem[]> AssessedConsumableItems(long branch,long roomId,long? workId,CancellationToken ct)=>
        (from r in db.SupplyReservations.AsNoTracking() join b in db.StaffSupplyBalances on r.BalanceId equals b.BalanceId
         join i in db.InventoryItems on b.ItemId equals i.ItemId
         where r.WorkId==workId&&r.RoomId==roomId&&r.Status=="RESERVED"&&r.AssessedAt!=null&&r.Quantity>0&&i.IsActive
            &&db.ItemLifecycleProfiles.Any(p=>p.BranchId==branch&&p.ItemId==i.ItemId&&p.Classification=="CONSUMABLE")
         select new RoomIssuedItem(i.ItemId,i.Name)).Distinct().ToArrayAsync(ct);
    // Only posted room deliveries, minus their posted returns/reversals. Warehouse balance is not room possession.
    private sealed record RoomIssuedItem(long ItemId,string Name);
    private async Task<RoomIssuedItem[]> RoomIssuedItems(long branch,long roomId,CancellationToken ct)
    {
        var issued=await (from d in db.InventoryDocuments.AsNoTracking() join l in db.InventoryDocumentLines on d.DocumentId equals l.DocumentId
            join m in db.StockMovements on l.LineId equals m.LineId
            where d.BranchId==branch&&d.Kind=="ISSUE"&&d.PostedAt!=null&&d.ReceivingRoomId==roomId&&m.SignedBaseQty<0
                &&!db.StockMovements.Any(r=>r.ReversalOfMovementId==m.MovementId)
            select new{l.LineId,l.ItemId,Qty=-m.SignedBaseQty}).ToArrayAsync(ct);
        var lines=issued.Select(x=>x.LineId).ToArray();
        var returned=await (from d in db.InventoryDocuments.AsNoTracking() join l in db.InventoryDocumentLines on d.DocumentId equals l.DocumentId
            join m in db.StockMovements on l.LineId equals m.LineId
            where d.BranchId==branch&&d.Kind=="RETURN"&&d.PostedAt!=null&&l.SourceLineId!=null&&lines.Contains(l.SourceLineId.Value)
                &&!db.StockMovements.Any(r=>r.ReversalOfMovementId==m.MovementId)
            select new{l.ItemId,m.SignedBaseQty}).ToArrayAsync(ct);
        var ids=issued.GroupBy(i=>i.ItemId).Where(g=>g.Sum(x=>x.Qty)-returned.Where(x=>x.ItemId==g.Key).Sum(x=>x.SignedBaseQty)>0).Select(g=>g.Key).ToArray();
        return await db.InventoryItems.AsNoTracking().Where(i=>ids.Contains(i.ItemId)&&i.IsActive).OrderBy(i=>i.Name).Select(i=>new RoomIssuedItem(i.ItemId,i.Name)).ToArrayAsync(ct);
    }
}
