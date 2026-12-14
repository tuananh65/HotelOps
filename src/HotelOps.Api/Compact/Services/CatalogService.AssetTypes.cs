using System.Text;
using System.Text.RegularExpressions;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class CatalogService
{
    private Task LockAssetTypes(CancellationToken ct) => db.Database.ExecuteSqlRawAsync(
        "DECLARE @r int; EXEC @r=sys.sp_getapplock @Resource=N'HotelOps.AssetTypes',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000; IF @r<0 THROW 51500,'Asset type lock unavailable.',1;",ct);
    internal static string AssetTypeName(string name) => Regex.Replace(name.Normalize(NormalizationForm.FormC).Trim(), @"\s+", " ");
    private async Task ValidateAssetType(ReferenceValue type,long? id,CancellationToken ct)
    {
        if(type.Kind != "ASSET_TYPE") return;
        type.Name=AssetTypeName(type.Name);type.Code=type.Code.Trim().ToUpperInvariant();
        Output.Require(type.Name.Length is >0 and <=150 && Regex.IsMatch(type.Code,@"^[A-Z0-9][A-Z0-9_-]{0,59}$"),"INVALID_ASSET_TYPE",400);
        var entry=db.Entry(type);entry.DetectChanges();
        if(id!=null) Output.Require(!entry.Property(t=>t.Code).IsModified,"ASSET_TYPE_CODE_IMMUTABLE",409);
        var others=await db.ReferenceValues.AsNoTracking().Where(t=>t.Kind=="ASSET_TYPE"&&t.ReferenceId!=type.ReferenceId).Select(t=>new{t.Code,t.Name}).ToArrayAsync(ct);
        Output.Require(!others.Any(t=>string.Equals(t.Code,type.Code,StringComparison.OrdinalIgnoreCase)),"DUPLICATE_ASSET_TYPE_CODE",409);
        Output.Require(!others.Any(t=>string.Equals(AssetTypeName(t.Name),type.Name,StringComparison.OrdinalIgnoreCase)),"DUPLICATE_ASSET_TYPE_NAME",409);
        if(!type.IsActive) Output.Require(!await db.Assets.AnyAsync(a=>a.AssetTypeId==type.ReferenceId,ct),"ASSET_TYPE_IN_USE",409);
    }
    private async Task ValidateAssetCatalog(Asset asset,long? id,CancellationToken ct)
    {
        var entry=db.Entry(asset);entry.DetectChanges();
        if(id!=null) { Output.Require(!entry.Property(a=>a.AssetCode).IsModified,"ASSET_CODE_IMMUTABLE",409); return; }
        Output.Require(await db.ReferenceValues.AnyAsync(t=>t.ReferenceId==asset.AssetTypeId&&t.Kind=="ASSET_TYPE"&&t.IsActive,ct),"ASSET_TYPE_UNAVAILABLE",400);
        asset.ConditionCode=string.IsNullOrWhiteSpace(asset.ConditionCode)?"GOOD":asset.ConditionCode;
        Output.Require(asset.ConditionCode is "GOOD" or "FAIR" or "POOR" or "FAULTY" or "UNDER_REPAIR" or "LOST","INVALID_CONDITION",400);
        Output.Require(asset.RoomId==null||asset.LocationId==null,"ONE_LOCATION_REQUIRED",400);
        if(asset.RoomId is long roomId){
            await access.Require("ROOM_VIEW",asset.BranchId,ct:ct);
            var room=await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r=>r.RoomId==roomId&&r.BranchId==asset.BranchId&&r.IsActive,ct)??throw new ApiException(400,"ROOM_UNAVAILABLE");
            asset.DepartmentId??=room.DepartmentId;
        }
        if(asset.LocationId is long location)Output.Require(await db.Locations.AnyAsync(l=>l.LocationId==location&&l.BranchId==asset.BranchId&&l.IsActive,ct),"LOCATION_UNAVAILABLE",400);
        if(asset.DepartmentId is long department)Output.Require(await db.Departments.AnyAsync(d=>d.DepartmentId==department&&d.BranchId==asset.BranchId&&d.IsActive,ct),"ASSET_DEPARTMENT_REQUIRED",400);
        asset.AssetCode=asset.AssetCode.Trim();
        Output.Require(!await db.Assets.AnyAsync(a=>a.AssetCode==asset.AssetCode,ct),"DUPLICATE_ASSET_IDENTITY",409);
        asset.SerialNumber=string.IsNullOrWhiteSpace(asset.SerialNumber)?null:asset.SerialNumber.Trim();
        if(asset.SerialNumber!=null)Output.Require(!await db.Assets.AnyAsync(a=>a.SerialNumber==asset.SerialNumber,ct),"DUPLICATE_ASSET_SERIAL",409);
    }
}
