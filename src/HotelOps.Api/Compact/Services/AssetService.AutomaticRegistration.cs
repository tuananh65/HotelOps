using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class AssetService
{
    public async Task<object> Types(long branchId,CancellationToken ct)
    {
        var canManage=await access.Allows("MASTER_DATA_MANAGE",ct:ct);
        var canViewAssets=await access.Allows("ASSET_VIEW",branchId,ct:ct);
        if(!canManage&&!canViewAssets) await access.Require("ASSET_MANAGE",branchId,ct:ct);
        return new{canManage,scope="GLOBAL",items=await db.ReferenceValues.AsNoTracking().Where(t=>t.Kind=="ASSET_TYPE").OrderBy(t=>t.Name)
            .Select(t=>new{t.ReferenceId,t.Code,t.Name,t.IsActive,rowVersion=Convert.ToBase64String(t.RowVersion),
                assetCount=canViewAssets?(int?)db.Assets.Count(a=>a.AssetTypeId==t.ReferenceId&&a.BranchId==branchId):null}).ToArrayAsync(ct)};
    }
    public async Task<object> RegistrationOptions(long branchId,CancellationToken ct)
    {
        await access.Require("ASSET_MANAGE",branchId,ct:ct);
        var roomAccess=await access.Allows("ROOM_VIEW",branchId,ct:ct);
        return new{roomAccess,
            rooms=await db.Rooms.AsNoTracking().Where(r=>roomAccess&&r.BranchId==branchId&&r.IsActive)
                .Select(r=>new{r.RoomId,r.Code,r.DepartmentId,r.LocationId,r.RoomTypeId}).ToArrayAsync(ct),
            departments=await db.Departments.AsNoTracking().Where(d=>d.BranchId==branchId&&d.IsActive).Select(d=>new{d.DepartmentId,d.Name}).ToArrayAsync(ct),
            locations=await db.Locations.AsNoTracking().Where(l=>l.BranchId==branchId&&l.IsActive).Select(l=>new{l.LocationId,l.Name,l.Kind,l.ParentLocationId}).ToArrayAsync(ct),
            roomTypes=await db.RoomTypes.AsNoTracking().Where(r=>roomAccess&&r.BranchId==branchId&&r.IsActive).Select(r=>new{r.RoomTypeId,r.Name}).ToArrayAsync(ct)};
    }
    private static string PlanHash(object value)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(value))));
    public Task<AssetRegistrationPreview> PreviewRegistration(AssetRegistrationPlan plan,CancellationToken ct)=>atomic.Run(()=>BuildRegistrationPreview(plan,ct),ct);
    private async Task<AssetRegistrationPreview> BuildRegistrationPreview(AssetRegistrationPlan p,CancellationToken ct)
    {
        await access.Require("ASSET_MANAGE",p.BranchId,ct:ct);
        Output.Require(p.RoomIds is {Count:<=100}&&p.RoomIds.Distinct().Count()==p.RoomIds.Count,"INVALID_ROOM_SELECTION",400);
        Output.Require(p.Quantity is >0 and <=100,"INVALID_QUANTITY",400);
        Output.Require(p.Condition is "GOOD" or "FAIR" or "POOR" or "FAULTY" or "UNDER_REPAIR" or "LOST","INVALID_CONDITION",400);
        Output.Require(p.Name==null||p.Name.Trim().Length is >0 and <=200,"NAME_REQUIRED",400);
        Output.Require((p.SerialNumber?.Length??0)<=100,"INVALID_ASSET_REGISTRATION",400);
        Output.Require(p.RoomIds!.Count==0||p.LocationId==null,"ONE_LOCATION_REQUIRED",400);
        Output.Require(p.RoomIds.Count!=0||!p.Target,"INVALID_ROOM_SELECTION",400);
        if(p.RoomIds.Count>0)await access.Require("ROOM_VIEW",p.BranchId,ct:ct);
        var branch=await db.Branches.AsNoTracking().SingleAsync(b=>b.BranchId==p.BranchId,ct);
        var type=await db.ReferenceValues.AsNoTracking().SingleOrDefaultAsync(t=>t.ReferenceId==p.AssetTypeId&&t.Kind=="ASSET_TYPE"&&t.IsActive,ct)??throw new ApiException(400,"ASSET_TYPE_UNAVAILABLE");
        if(p.LocationId is long location)Output.Require(await db.Locations.AnyAsync(l=>l.LocationId==location&&l.BranchId==p.BranchId&&l.IsActive,ct),"LOCATION_UNAVAILABLE",400);
        var departments=await db.Departments.AsNoTracking().Where(d=>d.BranchId==p.BranchId&&d.IsActive).ToDictionaryAsync(d=>d.DepartmentId,ct);
        var rows=new List<AssetRegistrationRow>();
        foreach(var roomId in p.RoomIds.Count==0?new long?[]{null}:p.RoomIds.Order().Select(id=>(long?)id)){
            var room=roomId==null?null:await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r=>r.RoomId==roomId&&r.BranchId==p.BranchId&&r.IsActive,ct)??throw new ApiException(400,"ROOM_UNAVAILABLE");
            var department=room?.DepartmentId is long linked&&departments.ContainsKey(linked)?linked:p.DepartmentId;
            Output.Require(department is long valid&&departments.ContainsKey(valid),"ASSET_DEPARTMENT_REQUIRED",400);
            var existing=roomId==null?0:await db.Assets.CountAsync(a=>a.RoomId==roomId&&a.BranchId==p.BranchId&&a.AssetTypeId==p.AssetTypeId&&a.IsActive,ct);
            var add=p.Target?Math.Max(0,p.Quantity-existing):p.Quantity;
            Output.Require(rows.Sum(r=>r.Add)+add<=100,"ASSET_BATCH_TOO_LARGE",400);
            var name=p.Name?.Trim()??(room==null?type.Name:$"{type.Name} phòng {room.Code}");
            Output.Require(name.Length<=200,"FIELD_TOO_LONG",400);
            var roomType=room==null?null:await db.RoomTypes.Where(t=>t.RoomTypeId==room.RoomTypeId).Select(t=>t.Name).SingleAsync(ct);
            rows.Add(new(roomId,room?.Code,roomType,department!.Value,departments[department.Value].Name,name,existing,add,existing+add,
                await AssetIdentity.Generate(db,branch.Code,room?.Code,type.Code,add,ct)));
        }
        var total=rows.Sum(r=>r.Add);
        Output.Require(string.IsNullOrWhiteSpace(p.SerialNumber)||total==1,"ASSET_SERIAL_SINGLE_ONLY",400);
        if(!string.IsNullOrWhiteSpace(p.SerialNumber))Output.Require(!await db.Assets.AnyAsync(a=>a.SerialNumber==p.SerialNumber.Trim(),ct),"DUPLICATE_ASSET_SERIAL",409);
        return new(PlanHash(new{p,rows,type.Name,type.Code,actor=actor.Id}),type.Name,p.Condition,rows.ToArray(),p.RoomIds.Count,rows.Count(r=>r.Add>0),rows.Count(r=>r.Add==0),total);
    }
    private sealed record AutomaticAssetReceipt(string Hash,long[] AssetIds,string[] AssetCodes);
    public Task<object> RegisterAutomatic(ConfirmAssetRegistration input,CatalogService catalogs,CancellationToken ct)=>atomic.Run(async()=>{
        await access.Require("ASSET_MANAGE",input.Plan.BranchId,ct:ct);Output.Key(input.OperationKey);
        if(input.Plan.RoomIds.Count>0)await access.Require("ROOM_VIEW",input.Plan.BranchId,ct:ct);
        await AssetIdentity.Lock(db,ct);
        var hash=PlanHash(input);
        var previous=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="AutomaticAssetRegistration"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(previous!=null){var receipt=JsonSerializer.Deserialize<AutomaticAssetReceipt>(previous.AfterJson!)!;
            Output.Require(receipt.Hash==hash,"IDEMPOTENCY_KEY_REUSED",409);return (object)new{assetIds=receipt.AssetIds,assetCodes=receipt.AssetCodes,alreadyApplied=true};}
        var preview=await BuildRegistrationPreview(input.Plan,ct);
        Output.Require(preview.Version==input.Version,"ASSET_PREVIEW_CHANGED",409);
        Output.Require(preview.Total>0,"ASSET_TARGET_COVERED",409);
        var ids=new List<long>();var codes=new List<string>();var p=input.Plan;
        foreach(var row in preview.Rooms)foreach(var code in row.Codes){
            var fields=JsonSerializer.SerializeToElement(new{assetCode=code,name=row.Name,assetTypeId=p.AssetTypeId,roomId=row.RoomId,locationId=p.LocationId,
                departmentId=row.DepartmentId,conditionCode=p.Condition,serialNumber=string.IsNullOrWhiteSpace(p.SerialNumber)?null:p.SerialNumber.Trim(),p.PurchasedOn,p.WarrantyUntil});
            var saved=(ResourceDto)await catalogs.Save("assets",null,p.BranchId,new(fields),ct);var id=Convert.ToInt64(saved.Fields["assetId"]);
            ids.Add(id);codes.Add(code);
            db.AssetEvents.Add(new AssetEvent{AssetId=id,BranchId=p.BranchId,EventType="REGISTER",ToRoomId=row.RoomId,ToLocationId=p.LocationId,
                NewCondition=p.Condition,ActorUserId=actor.Id,OperationKey=input.OperationKey,OccurredAt=clock.GetUtcNow().UtcDateTime,Note="Registered existing or installed physical asset"});
        }
        audit.Add("AutomaticAssetRegistration",p.BranchId,"REGISTER",p.BranchId,after:new AutomaticAssetReceipt(hash,ids.ToArray(),codes.ToArray()),key:input.OperationKey);
        await db.SaveChangesAsync(ct);return (object)new{assetIds=ids,assetCodes=codes,alreadyApplied=false};
    },ct);
}
