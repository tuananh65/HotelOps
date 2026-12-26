using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private static AssetService AssetServiceFor(Fixture f)=>new(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,f.Work);
    private static CatalogService AssetCatalogFor(Fixture f)=>new(f.Db,f.Access,f.Atomic,f.Audit,new LowStockService(f.Db,f.Notifications,f.Clock));
    private static async Task<AssetRegistrationPlan> AssetPlan(Fixture f,int quantity=1,bool target=false)=>new(f.Branch,
        await f.Db.ReferenceValues.Where(t=>t.Kind=="ASSET_TYPE"&&t.IsActive).Select(t=>t.ReferenceId).FirstAsync(),[await f.Room()],quantity,target);
    private static async Task<string[]> AssetInventorySnapshot(Fixture f)
    {
        var snapshots=new List<string>();
        foreach(var sql in new[]{
            "SELECT (SELECT * FROM dbo.[inventory_items] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value",
            "SELECT (SELECT * FROM dbo.[inventory_documents] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value",
            "SELECT (SELECT * FROM dbo.[stock_movements] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value",
            "SELECT (SELECT * FROM dbo.[stock_batches] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value",
            "SELECT (SELECT * FROM dbo.[stock_batch_entries] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value",
            "SELECT (SELECT * FROM dbo.[staff_supply_allocations] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value",
            "SELECT (SELECT * FROM dbo.[staff_supply_balances] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value",
            "SELECT (SELECT * FROM dbo.[staff_supply_ledger] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value",
            "SELECT (SELECT * FROM dbo.[staff_batch_balances] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value",
            "SELECT (SELECT * FROM dbo.[reusable_positions] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value",
            "SELECT (SELECT * FROM dbo.[reusable_movements] ORDER BY 1 FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value"})
            snapshots.Add(await f.Db.Database.SqlQueryRaw<string>(sql).SingleAsync());
        snapshots.Add(await f.Db.Database.SqlQueryRaw<string>("SELECT (SELECT * FROM dbo.reference_values WHERE kind='ITEM_CATEGORY' ORDER BY reference_id FOR JSON PATH,INCLUDE_NULL_VALUES) AS Value").SingleAsync());
        return snapshots.ToArray();
    }
    private static async Task GlobalCatalogLogin(Fixture f)
    {
        var now=f.Clock.GetUtcNow().UtcDateTime;
        var user=await (from ur in f.Db.UserRoles join r in f.Db.Roles on ur.RoleId equals r.RoleId join u in f.Db.Users on ur.UserId equals u.UserId
            where r.Code=="SYS_ADMIN"&&ur.BranchId==null&&ur.RevokedAt==null&&u.AccountStatus=="ACTIVE" select u).FirstAsync();
        var session=new UserSession{UserId=user.UserId,SecurityStamp=user.SecurityStamp,TokenHash=RandomNumberGenerator.GetBytes(32),CreatedAt=now,ExpiresAt=now.AddHours(1)};
        f.Db.UserSessions.Add(session);await f.Db.SaveChangesAsync();
        f.Actor=new Actor(new TestContext{HttpContext=new DefaultHttpContext{User=new ClaimsPrincipal(new ClaimsIdentity([
            new(ClaimTypes.NameIdentifier,user.UserId.ToString()),new("session_id",session.SessionId.ToString())],"V3Test"))}});
        Assert.True(await f.Access.Allows("MASTER_DATA_MANAGE",ct:Ct));
    }

    [V3DatabaseFact]
    public async Task AssetAutomaticSinglePreviewIdentityHistoryAndNoInventoryChanges()
    {
        await using var f=await Open();await f.Login("OPERATION_MANAGER");var service=AssetServiceFor(f);var catalog=AssetCatalogFor(f);
        var p=await AssetPlan(f);var before=await AssetInventorySnapshot(f);var original=await f.Db.Assets.AsNoTracking().OrderBy(a=>a.AssetId).ToArrayAsync();
        var preview=await service.PreviewRegistration(p,Ct);var row=Assert.Single(preview.Rooms);
        Assert.Equal(preview.TypeName,row.Name);Assert.Equal("GOOD",preview.Condition);
        Assert.Equal(Assert.Single(p.RoomIds),row.RoomId);
        Assert.Equal(await f.Db.Rooms.Where(r=>r.RoomId==row.RoomId).Select(r=>r.DepartmentId).SingleAsync(),row.DepartmentId);
        Assert.Equal(original.Length,await f.Db.Assets.CountAsync());Assert.Equal(before,await AssetInventorySnapshot(f));
        var request=new ConfirmAssetRegistration(p,preview.Version,Guid.NewGuid());
        var result=JsonSerializer.SerializeToElement(await service.RegisterAutomatic(request,catalog,Ct));var id=result.GetProperty("assetIds")[0].GetInt64();
        var asset=await f.Db.Assets.SingleAsync(a=>a.AssetId==id);
        Assert.Equal(row.RoomId,asset.RoomId);
        Assert.Equal(row.Codes[0],asset.AssetCode);Assert.Matches("^TS-[A-Z0-9-]+-[0-9]{2,10}$",asset.AssetCode);Assert.InRange(asset.AssetCode.Length,1,60);
        Assert.Equal(row.Name,asset.Name);Assert.Null(asset.SerialNumber);Assert.Null(asset.PurchasedOn);Assert.Null(asset.WarrantyUntil);Assert.Equal("GOOD",asset.ConditionCode);
        Assert.True(await f.Db.AssetEvents.AnyAsync(e=>e.AssetId==id&&e.ActorUserId==f.Actor.Id&&e.EventType=="REGISTER"&&e.OperationKey==request.OperationKey));
        Assert.True(await f.Db.AuditLogs.AnyAsync(a=>a.EntityType=="Asset"&&a.EntityKey==id.ToString()&&a.Action=="CREATE"));
        Assert.True(JsonSerializer.SerializeToElement(await service.RegisterAutomatic(request,catalog,Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>service.RegisterAutomatic(request with{Plan=p with{Name="Changed"}},catalog,Ct))).Code);
        Assert.Equal(before,await AssetInventorySnapshot(f));
        foreach(var old in original){var current=await f.Db.Assets.AsNoTracking().SingleAsync(a=>a.AssetId==old.AssetId);Assert.Equal(JsonSerializer.Serialize(old),JsonSerializer.Serialize(current));}
        var detail=JsonSerializer.SerializeToElement(await service.Detail(id,Ct));Assert.Equal(id,detail.GetProperty("asset").GetProperty("Fields").GetProperty("assetId").GetInt64());
    }
    [V3DatabaseFact]
    public async Task AssetAutomaticBulkAddTargetCountsFaultyAndAboveTarget()
    {
        await using var f=await Open();await f.Login("OPERATION_MANAGER");var service=AssetServiceFor(f);var catalog=AssetCatalogFor(f);
        var roomIds=await f.Db.Rooms.Where(r=>r.BranchId==f.Branch&&r.IsActive).OrderBy(r=>r.RoomId).Take(3).Select(r=>r.RoomId).ToArrayAsync();
        var p=(await AssetPlan(f)) with{RoomIds=roomIds,Quantity=2,Condition="FAULTY"};
        var before=await AssetInventorySnapshot(f);var add=await service.PreviewRegistration(p,Ct);Assert.Equal(6,add.Total);
        Assert.All(add.Rooms,r=>Assert.Equal(2,r.Add));
        Assert.All(add.Rooms,r=>Assert.Equal(add.TypeName,r.Name));
        await service.RegisterAutomatic(new(p,add.Version,Guid.NewGuid()),catalog,Ct);
        var target=p with{Target=true,Quantity=3};var preview=await service.PreviewRegistration(target,Ct);
        foreach(var row in preview.Rooms)Assert.Equal(Math.Max(0,3-row.Existing),row.Add);
        if(preview.Total>0){
            var result=JsonSerializer.SerializeToElement(await service.RegisterAutomatic(new(target,preview.Version,Guid.NewGuid()),catalog,Ct));
            Assert.Equal(preview.Total,result.GetProperty("assetIds").GetArrayLength());
            Assert.Equal(preview.Total,result.GetProperty("assetCodes").EnumerateArray().Select(c=>c.GetString()).Distinct().Count());
            Assert.Equal(0,(await service.PreviewRegistration(target,Ct)).Total);
        }
        var zero=await service.PreviewRegistration(target with{Quantity=1},Ct);Assert.Equal(0,zero.Total);Assert.Equal(3,zero.CoveredRooms);
        Assert.Equal(before,await AssetInventorySnapshot(f));
    }
    [V3DatabaseFact]
    public async Task AssetAutomaticHistoryStalePreviewAndImmutableCode()
    {
        await using var f=await Open();await f.Login("OPERATION_MANAGER");var service=AssetServiceFor(f);var catalog=AssetCatalogFor(f);var p=await AssetPlan(f);
        var first=await service.PreviewRegistration(p,Ct);var save=JsonSerializer.SerializeToElement(await service.RegisterAutomatic(new(p,first.Version,Guid.NewGuid()),catalog,Ct));
        var asset=await f.Db.Assets.SingleAsync(a=>a.AssetId==save.GetProperty("assetIds")[0].GetInt64());
        Assert.Equal("ASSET_PREVIEW_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RegisterAutomatic(new(p,first.Version,Guid.NewGuid()),catalog,Ct))).Code);
        asset.IsActive=false;asset.RoomId=null;await f.Db.SaveChangesAsync();
        var next=await service.PreviewRegistration(p,Ct);Assert.DoesNotContain(asset.AssetCode,next.Rooms[0].Codes);
        var code=asset.AssetCode;var request=new CatalogWriteRequest(JsonSerializer.SerializeToElement(new{assetCode="RENAMED"}),Convert.ToBase64String(asset.RowVersion));
        Assert.Equal("ASSET_CODE_IMMUTABLE",(await Assert.ThrowsAsync<ApiException>(()=>catalog.Save("assets",asset.AssetId,f.Branch,request,Ct))).Code);
        f.Db.Entry(asset).State=EntityState.Detached;
        Assert.Equal(code,await f.Db.Assets.Where(a=>a.AssetId==asset.AssetId).Select(a=>a.AssetCode).SingleAsync());
    }
    [V3DatabaseFact]
    public async Task AssetAutomaticDepartmentsManualNameAndNonRoomLocation()
    {
        await using var f=await Open();await f.Login("OPERATION_MANAGER");var service=AssetServiceFor(f);var catalog=AssetCatalogFor(f);var p=await AssetPlan(f);
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==p.RoomIds[0]);room.DepartmentId=null;await f.Db.SaveChangesAsync();
        Assert.Equal("ASSET_DEPARTMENT_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>service.PreviewRegistration(p,Ct))).Code);
        var department=await f.Db.Departments.Where(d=>d.BranchId==f.Branch&&d.IsActive).Select(d=>d.DepartmentId).FirstAsync();
        p=p with{DepartmentId=department,Name="Manual physical name"};var preview=await service.PreviewRegistration(p,Ct);Assert.Equal(p.Name,preview.Rooms[0].Name);
        var nonRoom=p with{RoomIds=Array.Empty<long>(),LocationId=await f.Db.Locations.Where(l=>l.BranchId==f.Branch&&l.IsActive).Select(l=>l.LocationId).FirstAsync()};
        var outside=await service.PreviewRegistration(nonRoom,Ct);
        var result=JsonSerializer.SerializeToElement(await service.RegisterAutomatic(new(nonRoom,outside.Version,Guid.NewGuid()),catalog,Ct));
        var asset=await f.Db.Assets.SingleAsync(a=>a.AssetId==result.GetProperty("assetIds")[0].GetInt64());Assert.Null(asset.RoomId);Assert.Equal(nonRoom.LocationId,asset.LocationId);
    }
    [V3DatabaseFact]
    public async Task AssetAutomaticRejectsInvalidCrossBranchAndUnauthorizedBeforeMutation()
    {
        await using var f=await Open();await f.Login("OPERATION_MANAGER");var service=AssetServiceFor(f);var p=await AssetPlan(f);var count=await f.Db.Assets.CountAsync();
        foreach(var invalid in new[]{p with{Quantity=0},p with{Quantity=101},p with{Condition="UNKNOWN"},p with{RoomIds=[p.RoomIds[0],p.RoomIds[0]]},
            p with{RoomIds=[await f.Db.Rooms.Where(r=>r.BranchId!=f.Branch).Select(r=>r.RoomId).FirstAsync()]},p with{AssetTypeId=-1},p with{RoomIds=Array.Empty<long>(),DepartmentId=-1}})
            await Assert.ThrowsAsync<ApiException>(()=>service.PreviewRegistration(invalid,Ct));
        var rooms=await f.Db.Rooms.Where(r=>r.BranchId==f.Branch&&r.IsActive).Take(2).Select(r=>r.RoomId).ToArrayAsync();
        Assert.Equal("ASSET_BATCH_TOO_LARGE",(await Assert.ThrowsAsync<ApiException>(()=>service.PreviewRegistration(p with{RoomIds=rooms,Quantity=100},Ct))).Code);
        await f.Login("HK_STAFF");Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>AssetServiceFor(f).PreviewRegistration(p,Ct))).Status);
        Assert.Equal(count,await f.Db.Assets.CountAsync());
    }
    [V3DatabaseFact]
    public async Task AssetTypesGlobalAuthorityDynamicTypeAndRegistrationNoInventory()
    {
        await using var f=await Open();await f.Login("OPERATION_MANAGER");var count=await f.Db.Assets.CountAsync();var stock=await AssetInventorySnapshot(f);
        Assert.False(JsonSerializer.SerializeToElement(await AssetServiceFor(f).Types(f.Branch,Ct)).GetProperty("canManage").GetBoolean());
        var fields=JsonSerializer.SerializeToElement(new{kind="ASSET_TYPE",code="TEST-"+Guid.NewGuid().ToString("N"),name="Đèn kiểm thử "+Guid.NewGuid().ToString("N")});
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>AssetCatalogFor(f).Save("references",null,f.Branch,new(fields),Ct))).Status);
        await GlobalCatalogLogin(f);var catalog=AssetCatalogFor(f);var saved=(ResourceDto)await catalog.Save("references",null,null,new(fields),Ct);
        await f.Db.SaveChangesAsync();var type=Convert.ToInt64(saved.Fields["referenceId"]);
        Assert.Equal(count,await f.Db.Assets.CountAsync());Assert.Equal(stock,await AssetInventorySnapshot(f));
        await f.Login("OPERATION_MANAGER");var service=AssetServiceFor(f);var p=(await AssetPlan(f)) with{AssetTypeId=type};var preview=await service.PreviewRegistration(p,Ct);
        await service.RegisterAutomatic(new(p,preview.Version,Guid.NewGuid()),AssetCatalogFor(f),Ct);
        Assert.True(await f.Db.Assets.AnyAsync(a=>a.AssetTypeId==type&&a.RoomId==p.RoomIds[0]));
        var roomService=new RoomService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Actor,f.Clock),f.Work);
        var detail=JsonSerializer.SerializeToElement(await roomService.History(p.RoomIds[0],Ct));
        Assert.Contains(detail.GetProperty("assets").EnumerateArray(),a=>a.GetProperty("AssetTypeId").GetInt64()==type);
        Assert.Equal(stock,await AssetInventorySnapshot(f));
        await GlobalCatalogLogin(f);
        var referenced=await f.Db.ReferenceValues.SingleAsync(t=>t.ReferenceId==type);
        Assert.Equal("ASSET_TYPE_IN_USE",(await Assert.ThrowsAsync<ApiException>(()=>AssetCatalogFor(f).Save("references",type,null,
            new(JsonSerializer.SerializeToElement(new{isActive=false}),Convert.ToBase64String(referenced.RowVersion)),Ct))).Code);
        f.Db.Entry(referenced).State=EntityState.Detached;
    }
    [V3DatabaseFact]
    public async Task AssetTypesDuplicateNormalizedInvalidImmutableAndInactive()
    {
        await using var f=await Open();await GlobalCatalogLogin(f);var catalog=AssetCatalogFor(f);var suffix=Guid.NewGuid().ToString("N");
        async Task<ResourceDto> Create(string code,string name)=> (ResourceDto)await catalog.Save("references",null,null,new(JsonSerializer.SerializeToElement(new{kind="ASSET_TYPE",code,name})),Ct);
        var type=await Create("TEST-"+suffix,"Đèn mới "+suffix);await f.Db.SaveChangesAsync();
        Assert.Equal("INVALID_ASSET_TYPE",(await Assert.ThrowsAsync<ApiException>(()=>catalog.Save("references",null,null,
            new(JsonSerializer.SerializeToElement(new{kind="asset_type",code="BAD CODE",name="Invalid lower case kind "+suffix})),Ct))).Code);
        foreach(var pair in new[]{("TEST-"+suffix,"Different "+suffix),("OTHER-"+suffix,"ĐÈN   MỚI "+suffix),("BAD CODE","Valid "+suffix),("","Valid "+suffix)})
            await Assert.ThrowsAsync<ApiException>(()=>Create(pair.Item1,pair.Item2));
        var id=Convert.ToInt64(type.Fields["referenceId"]);var row=await f.Db.ReferenceValues.SingleAsync(r=>r.ReferenceId==id);
        var version=Convert.ToBase64String(row.RowVersion);
        Assert.Equal("ASSET_TYPE_CODE_IMMUTABLE",(await Assert.ThrowsAsync<ApiException>(()=>catalog.Save("references",id,null,new(JsonSerializer.SerializeToElement(new{code="CHANGED"}),version),Ct))).Code);
        f.Db.Entry(row).State=EntityState.Detached;row=await f.Db.ReferenceValues.SingleAsync(r=>r.ReferenceId==id);
        await catalog.Save("references",id,null,new(JsonSerializer.SerializeToElement(new{isActive=false}),Convert.ToBase64String(row.RowVersion)),Ct);await f.Db.SaveChangesAsync();
        await f.Login("OPERATION_MANAGER");var p=(await AssetPlan(f)) with{AssetTypeId=id};Assert.Equal("ASSET_TYPE_UNAVAILABLE",(await Assert.ThrowsAsync<ApiException>(()=>AssetServiceFor(f).PreviewRegistration(p,Ct))).Code);
    }
}
