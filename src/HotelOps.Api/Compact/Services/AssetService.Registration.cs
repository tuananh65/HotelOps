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
    private async Task RecordRegistration(long assetId,Guid batchKey,CancellationToken ct)
    {
        var asset=await db.Assets.FindAsync([assetId],ct)??throw new ApiException(404,"ASSET_NOT_FOUND");
        long? reportId=null;
        if(asset.ConditionCode=="FAULTY"&&asset.RoomId!=null){
            // The batch receipt handles retries. Each child report needs its own operation key.
            reportId=await workService.ReportAssetDamage(asset,"Tài sản được ghi nhận hỏng khi đăng ký.",Guid.NewGuid(),ct);
        }
        db.AssetEvents.Add(new AssetEvent{
            AssetId=assetId,BranchId=asset.BranchId,EventType="REGISTER",SourceWorkId=reportId,
            ToRoomId=asset.RoomId,ToLocationId=asset.LocationId,NewCondition=asset.ConditionCode,
            ActorUserId=actor.Id,OperationKey=batchKey,OccurredAt=clock.GetUtcNow().UtcDateTime,
            Note="Registered existing or installed physical asset"
        });
    }

    // One atomic batch of identified, physically present assets; no stock ledger involvement.
    public Task<object> RegisterBulk(BulkAssetRegistrationRequest input,CatalogService catalogs,CancellationToken ct)=>atomic.Run(async()=>{
        await access.Require("ASSET_MANAGE",input.BranchId,ct:ct);
        await access.Require("ROOM_VIEW",input.BranchId,ct:ct);
        Output.Key(input.OperationKey);
        Output.Require(input.Rooms is {Count:>0 and <=100}&&input.Rooms.Select(r=>r.RoomId).Distinct().Count()==input.Rooms.Count,"INVALID_ROOM_SELECTION",400);
        Output.Require(!string.IsNullOrWhiteSpace(input.Name)&&input.Name.Length<=200,"NAME_REQUIRED",400);
        Output.Require(input.TargetQuantity==null||input.TargetQuantity is >0 and <=100,"INVALID_QUANTITY",400);
        var supplied=input.Rooms.SelectMany(r=>r.Assets).ToArray();
        Output.Require(supplied.Length<=100&&(supplied.Length>0||input.TargetQuantity!=null)&&supplied.All(a=>!string.IsNullOrWhiteSpace(a.AssetCode)&&a.AssetCode.Trim().Length<=60
            &&(a.SerialNumber?.Length??0)<=100&&a.Condition is "GOOD" or "FAIR" or "POOR" or "FAULTY"),"INVALID_ASSET_REGISTRATION",400);
        var codes=supplied.Select(a=>a.AssetCode.Trim()).ToArray();
        Output.Require(codes.Distinct(StringComparer.OrdinalIgnoreCase).Count()==codes.Length,"DUPLICATE_ASSET_IDENTITY",400);
        var hash=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(input))));
        // Serialize retries, target counting and identity checks before any registration.
        if(supplied.Any(a=>a.Condition=="FAULTY"))await StaffSupplyService.Lock(db,ct);
        await db.Database.ExecuteSqlRawAsync("DECLARE @r int; EXEC @r=sys.sp_getapplock @Resource=N'HotelOps.AssetRegistration',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000; IF @r<0 THROW 51500,'Asset registration lock unavailable.',1;",ct);
        var old=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="AssetRegistration"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(old!=null){
            var receipt=JsonSerializer.Deserialize<RegistrationReceipt>(old.AfterJson!)!;
            Output.Require(receipt.Hash==hash,"IDEMPOTENCY_KEY_REUSED",409);
            return (object)new{assetIds=receipt.AssetIds,alreadyApplied=true};
        }
        Output.Require(await db.ReferenceValues.AnyAsync(t=>t.ReferenceId==input.AssetTypeId&&t.Kind=="ASSET_TYPE"&&t.IsActive,ct),"ASSET_TYPE_UNAVAILABLE");
        Output.Require(!await db.Assets.AnyAsync(a=>codes.Contains(a.AssetCode),ct),"DUPLICATE_ASSET_IDENTITY",409);
        var serials=supplied.Where(a=>!string.IsNullOrWhiteSpace(a.SerialNumber)).Select(a=>a.SerialNumber!.Trim()).ToArray();
        Output.Require(serials.Distinct(StringComparer.OrdinalIgnoreCase).Count()==serials.Length
            &&!await db.Assets.AnyAsync(a=>a.SerialNumber!=null&&serials.Contains(a.SerialNumber),ct),"DUPLICATE_ASSET_SERIAL",409);
        var ids=new List<long>();
        foreach(var room in input.Rooms){
            Output.Require(await db.Rooms.AnyAsync(r=>r.RoomId==room.RoomId&&r.BranchId==input.BranchId&&r.IsActive,ct),"ROOM_UNAVAILABLE");
            if(input.TargetQuantity is int target){
                var existing=await db.Assets.CountAsync(a=>a.RoomId==room.RoomId&&a.BranchId==input.BranchId&&a.AssetTypeId==input.AssetTypeId&&a.IsActive,ct);
                Output.Require(room.Assets.Count==Math.Max(0,target-existing),"TARGET_QUANTITY_CHANGED",409);
            }
            foreach(var asset in room.Assets){
                var fields=JsonSerializer.SerializeToElement(new{assetCode=asset.AssetCode.Trim(),name=input.Name.Trim(),assetTypeId=input.AssetTypeId,
                    roomId=room.RoomId,serialNumber=string.IsNullOrWhiteSpace(asset.SerialNumber)?null:asset.SerialNumber.Trim(),conditionCode=asset.Condition});
                var saved=(ResourceDto)await catalogs.Save("assets",null,input.BranchId,new(fields),ct);
                var id=Convert.ToInt64(saved.Fields["assetId"]);ids.Add(id);
                await RecordRegistration(id,input.OperationKey,ct);
            }
        }
        audit.Add("AssetRegistration",input.BranchId,"REGISTER_BULK",input.BranchId,after:new RegistrationReceipt(hash,ids.ToArray()),key:input.OperationKey);
        await db.SaveChangesAsync(ct);
        return (object)new{assetIds=ids,alreadyApplied=false};
    },ct);
    private sealed record RegistrationReceipt(string Hash,long[] AssetIds);
}
