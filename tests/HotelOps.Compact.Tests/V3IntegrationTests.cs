using System.Data;
using System.Reflection;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class V3DatabaseFactAttribute : FactAttribute
{
    public V3DatabaseFactAttribute(){if(string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_V3_TEST")))Skip="Requires isolated HotelOpsCompactV3Test database; never production.";}
}

[Collection("Note2511 SQL")]
public sealed partial class V3IntegrationTests
{
    private static readonly CancellationToken Ct=CancellationToken.None;
    private sealed class Clock(DateTime now):TimeProvider { public override DateTimeOffset GetUtcNow()=>new(now,TimeSpan.Zero); }
    private sealed class TestContext : IHttpContextAccessor { public HttpContext? HttpContext {get;set;} }
    private sealed class Fixture(HotelOpsCompactDbContext db,IDbContextTransaction? transaction):IAsyncDisposable
    {
        public HotelOpsCompactDbContext Db=>db;
        public long Branch;
        public long Warehouse;
        public bool PersonalDutyPrepared;
        public Dictionary<string,long> PreferredUsers {get;}=[];
        public TimeProvider Clock=TimeProvider.System;
        public Actor Actor=new(new HttpContextAccessor());
        public HttpContext? Context;
        public Access Access=>new(db,Actor,Clock);
        public Atomic Atomic=>new(db);
        public Audit Audit=>new(db,Actor,Clock);
        public NotificationService Notifications=>new(db,Actor,Access,Atomic,Clock);
        public DocumentService Documents=>new(db,Access,Actor,Atomic,Audit,Clock,Notifications);
        public StaffSupplyService Supplies=>new(db,Access,Actor,Atomic,Audit,Clock,Documents);
        public WorkService Work=>new(db,Access,Actor,Atomic,Audit,Clock,Notifications,Documents,new(db,Actor,Clock),Supplies,
            new(db,Access,Actor,Atomic,Audit,Clock,Supplies,Documents,Notifications));
        public async Task<long> Login(string role,long? branch=null){
            var scope=branch??Branch;var now=Clock.GetUtcNow().UtcDateTime;
            long? preferred=PreferredUsers.TryGetValue(role,out var chosen)?chosen:null;
            var user=await (from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.RoleId join u in db.Users on ur.UserId equals u.UserId
                where ur.BranchId==scope&&r.Code==role&&r.IsActive&&ur.RevokedAt==null&&ur.AssignedAt<=now&&(ur.ExpiresAt==null||ur.ExpiresAt>now)
                    &&u.AccountStatus=="ACTIVE"&&u.EmploymentStatus=="ACTIVE"&&u.DeletedAt==null&&(!preferred.HasValue||u.UserId==preferred) orderby u.UserId select u).FirstAsync();
            var session=new UserSession{UserId=user.UserId,SecurityStamp=user.SecurityStamp,TokenHash=RandomNumberGenerator.GetBytes(32),CreatedAt=now,ExpiresAt=now.AddHours(8)};
            db.UserSessions.Add(session);await db.SaveChangesAsync();
            // Direct-service integration. HTTP routing and middleware are not exercised here.
            Actor=new(new TestContext{HttpContext=Context=new DefaultHttpContext{User=new ClaimsPrincipal(new ClaimsIdentity([
                new(ClaimTypes.NameIdentifier,user.UserId.ToString()),new("session_id",session.SessionId.ToString())],"V3Test"))}});
            return user.UserId;
        }
        public async Task<(long Item,long Unit)> Reusable(){return await (from p in db.ReusablePositions join i in db.InventoryItems on p.ItemId equals i.ItemId
            where p.BranchId==Branch&&p.WarehouseId==Warehouse&&p.Status=="READY"&&p.Quantity>=10&&i.IsActive orderby i.ItemId
            select new ValueTuple<long,long>(i.ItemId,i.BaseUnitId)).FirstAsync();}
        public async Task<long> Room()=>await db.Rooms.Where(r=>r.BranchId==Branch&&r.IsActive).OrderBy(r=>r.RoomId).Select(r=>r.RoomId).FirstAsync();
        public async Task<long> Department()=>await db.Memberships.Where(m=>m.UserId==Actor.Id&&m.BranchId==Branch&&m.Kind=="EMPLOYMENT"&&m.DepartmentId!=null&&m.ValidFrom<=Clock.GetUtcNow().UtcDateTime&&(m.ValidTo==null||m.ValidTo>Clock.GetUtcNow().UtcDateTime)).Select(m=>m.DepartmentId!.Value).FirstAsync();
        public async Task<InventoryDocument> Request(decimal quantity){
            var (item,unit)=await Reusable();
            var result=(ResourceDto)await Documents.Create(new(Branch,"MATERIAL_REQUEST",await Department(),Warehouse,null,null,null,null,"V3 integration request",null,ReceivingRoomId:await Room()),Ct);
            var id=Convert.ToInt64(result.Fields["documentId"]);var document=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
            await Documents.Line(id,null,new(Convert.ToBase64String(document.RowVersion),item,unit,quantity,null,null),Ct);
            await Documents.Act(id,"submit",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct);return document;
        }
        public async ValueTask DisposeAsync(){if(transaction!=null){await transaction.RollbackAsync();await transaction.DisposeAsync();}await db.DisposeAsync();}
    }
    private static async Task<Fixture> Open(){
        var connection=Environment.GetEnvironmentVariable("HOTELOPS_V3_TEST")!;
        Assert.Matches("^(?:HotelOpsCompactV3Test[0-9]+|HotelOpsCompactDispatchTest202612062008)$",new SqlConnectionStringBuilder(connection).InitialCatalog);
        var db=new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection).Options);
        var transaction=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var fixture=new Fixture(db,transaction);fixture.Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId);
        fixture.Warehouse=await db.Warehouses.Where(w=>w.BranchId==fixture.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync();return fixture;
    }
    [V3DatabaseFact]
    public Task RoomTypeDurationControlsCheckoutFromReception() => CheckDepartureAssignment(fromPms: false);

    [V3DatabaseFact]
    public Task RoomTypeDurationControlsCheckoutFromPms() => CheckDepartureAssignment(fromPms: true);

    private static async Task CheckDepartureAssignment(bool fromPms)
    {
        await using var f = await Open();
        await PersonalDuty(f, withReception: !fromPms);
        var employee = f.Actor.Id;
        var firstRoom = await f.Room();
        var floor = await f.Db.Rooms.Where(r => r.RoomId == firstRoom).Select(r => r.LocationId).SingleAsync(Ct);
        var room = await f.Db.Rooms.FirstAsync(r => r.BranchId == f.Branch && r.LocationId == floor
            && r.IsActive && r.OperationalStatus == "READY", Ct);
        var type = await f.Db.RoomTypes.SingleAsync(t => t.RoomTypeId == room.RoomTypeId, Ct);
        await GlobalCatalogLogin(f);
        var catalog = AssetCatalogFor(f);
        var version = Convert.ToBase64String(type.RowVersion);
        Task<object> Configure(int minutes, string token) => catalog.Save("room-types", type.RoomTypeId, f.Branch,
            new(JsonSerializer.SerializeToElement(new { cleaningMinutes = minutes }), token), Ct);
        Assert.Equal("CLEANING_DURATION_REQUIRED",
            (await Assert.ThrowsAsync<ApiException>(() => Configure(21, version))).Code);
        await Configure(25, version);
        Assert.NotEqual(version, Convert.ToBase64String(type.RowVersion));
        Assert.Equal("STALE_ROW_VERSION",
            (await Assert.ThrowsAsync<ApiException>(() => Configure(20, version))).Code);
        var types = (PageDto<ResourceDto>)await catalog.List("room-types", f.Branch, 1, 100, Ct);
        var configured = Assert.Single(types.Items, t => (long)t.Fields["roomTypeId"]! == room.RoomTypeId);
        Assert.Equal(25, configured.Fields["cleaningMinutes"]);

        if (!fromPms) await f.Login("RECEPTION");
        var rooms = new RoomService(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock, new(f.Db, f.Actor, f.Clock), f.Work);
        RoomActionRequest Command() => new(Convert.ToBase64String(room.RowVersion), Guid.NewGuid(), null);
        await rooms.ActFromPms(room.RoomId, "reserve", Command(), Ct);
        await rooms.ActFromPms(room.RoomId, "check-in", Command(), Ct);
        var checkout = Command();
        Task<object> Checkout() => fromPms ? rooms.ActFromPms(room.RoomId, "check-out", checkout, Ct)
            : rooms.Act(room.RoomId, "check-out", checkout, Ct);
        await Checkout();
        await f.Db.SaveChangesAsync(Ct);
        Assert.Equal("STALE_ROW_VERSION", (await Assert.ThrowsAsync<ApiException>(Checkout)).Code);
        var work = await f.Db.WorkItems.SingleAsync(w => w.RoomId == room.RoomId && w.TurnoverNo == room.TurnoverNo
            && w.Kind == "CLEANING", Ct);
        Assert.Equal("ASSIGNED", work.Status);
        Assert.Equal(work.PlannedStartAt!.Value.AddMinutes(25), work.DueAt);
        var notice = await f.Db.Notifications.SingleAsync(n => n.WorkId == work.WorkId, Ct);
        Assert.Equal(employee, notice.RecipientUserId);
        Assert.Equal("WORK_ASSIGNED", notice.NotificationType);
        Assert.Contains(room.Code, notice.Title);
        await f.Login("HK_STAFF");
        var pending = (PageDto<ResourceDto>)await f.Work.List(f.Branch, "CLEANING", "ASSIGNED", 1, 25, Ct, assignedToMe: true);
        Assert.Contains(pending.Items, item => (long)item.Fields["workId"]! == work.WorkId);
        var inbox = await f.Notifications.RealtimeSnapshot(f.Branch, Ct);
        Assert.Contains(notice.NotificationId, inbox.NotificationIds);
    }

    [V3DatabaseFact]
    public async Task WorkdayStartsWithoutAllocationAndRepeatedSynchronizationNeverMovesStock(){
        await using var f=await Open();var user=await f.Login("HK_STAFF");
        var shift=await (from s in f.Db.WorkdayShifts join role in f.Db.Roles on s.RoleId equals role.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&role.Code=="HK_STAFF"
                &&f.Db.Memberships.Any(m=>m.UserId==user&&m.Kind=="EMPLOYMENT"&&m.DepartmentId==s.DepartmentId&&m.ValidTo==null)
            orderby s.StartMinute select s).FirstAsync();
        var date=new DateOnly(2026,12,6);var now=ShiftExpiryService.Boundary(date,shift.StartMinute,"Asia/Ho_Chi_Minh").AddMinutes(1);
        f.Clock=new Clock(now);
        foreach(var old in await f.Db.WorkdayAssignments.Where(a=>a.UserId==user&&a.Status=="WORKING").ToArrayAsync()){old.Status="ENDED";old.EndedAt=now;}
        var day=new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=user,WorkDate=date,CreatedBy=user,CreatedAt=now};
        f.Db.WorkdayAssignments.Add(await DispatchRegressionFixture.WithFloorDuty(f.Db,day));await f.Db.SaveChangesAsync();
        var moves=await f.Db.StockMovements.CountAsync();var reusable=await f.Db.ReusableMovements.CountAsync();var allocations=await f.Db.StaffSupplyAllocations.CountAsync();
        var service=new ShiftExpiryService(f.Db,f.Atomic,f.Clock,f.Supplies);
        await service.Synchronize(Ct);Assert.Equal("WORKING",day.Status);Assert.Equal(now,day.StartedAt);
        await service.Synchronize(Ct);
        Assert.Equal(moves,await f.Db.StockMovements.CountAsync());Assert.Equal(reusable,await f.Db.ReusableMovements.CountAsync());Assert.Equal(allocations,await f.Db.StaffSupplyAllocations.CountAsync());
        Assert.False(await f.Db.StaffSupplyAllocations.AnyAsync(a=>a.AssignmentId==day.AssignmentId));
    }
    [V3DatabaseFact]
    public async Task RoomHistoryReadsActualFixedAssetsAndReusablePositions(){
        await using var f=await Open();await f.Login("OPERATION_MANAGER");var room=await f.Room();
        var service=new RoomService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new RoomReadinessService(f.Db,f.Actor,f.Clock),f.Work);
        var result=JsonSerializer.SerializeToElement(await service.History(room,Ct));
        Assert.True(result.GetProperty("canViewAssets").GetBoolean());Assert.True(result.GetProperty("canViewSupplies").GetBoolean());
        Assert.Equal(await f.Db.Assets.CountAsync(a=>a.RoomId==room&&a.BranchId==f.Branch&&a.IsActive),result.GetProperty("assets").GetArrayLength());
        Assert.Equal(await f.Db.ReusablePositions.CountAsync(p=>p.RoomId==room&&p.BranchId==f.Branch&&p.WarehouseId==null&&p.UserId==null&&p.Quantity>0&&p.Status!="WRITTEN_OFF"),result.GetProperty("reusableItems").GetArrayLength());
    }
    [V3DatabaseFact]
    public async Task BaselinePreservesFiveActiveCategoriesThirtyItemsAndSeparateAssets(){
        await using var f=await Open();
        Assert.Equal(5,await f.Db.ReferenceValues.CountAsync(r=>r.Kind=="ITEM_CATEGORY"&&r.IsActive));
        Assert.Equal(30,await f.Db.InventoryItems.CountAsync(i=>i.IsActive));
        Assert.True(await f.Db.Assets.AnyAsync());
        Assert.False(await f.Db.ItemLifecycleProfiles.AnyAsync(p=>p.Classification=="ASSET"));
    }
    [V3DatabaseFact]
    public async Task RequestPartialApprovalAndPhysicalRoomIssueAreSeparateAndIdempotent(){
        await using var f=await Open();await f.Login("HOUSEKEEPING_SUPERVISOR");
        var movements=await f.Db.StockMovements.CountAsync();var request=await f.Request(3);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        var roomBefore=await f.Db.ReusablePositions.Where(p=>p.RoomId==request.ReceivingRoomId&&p.ItemId==line.ItemId&&p.Status=="IN_USE").SumAsync(p=>(decimal?)p.Quantity)??0;
        await f.Login("STOREKEEPER");
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,2)]),Ct);
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync());Assert.Equal(2,line.ApprovedQty);
        var issue=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Physical issue confirmed",[new(line.LineId,2)]),Ct);
        var id=Convert.ToInt64(issue.Fields["documentId"]);var doc=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        var post=new ActionRequest(Convert.ToBase64String(doc.RowVersion),Guid.NewGuid());await f.Documents.Act(id,"post",post,Ct);
        Assert.Equal(movements+1,await f.Db.StockMovements.CountAsync());
        Assert.Equal(roomBefore+2,await f.Db.ReusablePositions.Where(p=>p.RoomId==request.ReceivingRoomId&&p.ItemId==line.ItemId&&p.Status=="IN_USE").SumAsync(p=>p.Quantity));
        await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(id,"post",post,Ct));Assert.Equal(movements+1,await f.Db.StockMovements.CountAsync());
    }
    [V3DatabaseFact]
    public async Task EmployeeCannotApproveAndStorekeeperCanRejectWithoutStockMovement(){
        await using var f=await Open();await f.Login("HOUSEKEEPING_SUPERVISOR");var before=await f.Db.StockMovements.CountAsync();var request=await f.Request(1);
        await f.Login("HK_STAFF");
        var error=await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct));Assert.Equal(403,error.Status);
        await f.Login("STOREKEEPER");await f.Documents.Act(request.DocumentId,"reject",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"Material request rejected"),Ct);
        Assert.Equal("REJECTED",request.Status);Assert.Equal(before,await f.Db.StockMovements.CountAsync());
    }
    [V3DatabaseFact]
    public async Task FullApprovalRejectsOverIssueAndEmployeeCannotPost(){
        await using var f=await Open();await f.Login("HOUSEKEEPING_SUPERVISOR");var request=await f.Request(3);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        await f.Login("STOREKEEPER");
        async Task<object> Derive(decimal quantity)=>await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Physical issue",[new(line.LineId,quantity)]),Ct);
        var unapproved=await Assert.ThrowsAsync<ApiException>(()=>Derive(1));Assert.Equal("DERIVATION_NOT_ALLOWED",unapproved.Code);
        var before=await f.Db.StockMovements.CountAsync();
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,3)]),Ct);
        Assert.Equal(3,line.ApprovedQty);Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        await Assert.ThrowsAsync<ApiException>(()=>Derive(4));
        var result=(ResourceDto)await Derive(3);var id=Convert.ToInt64(result.Fields["documentId"]);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        await f.Login("HK_STAFF");
        var denied=await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(id,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct));Assert.Equal(403,denied.Status);
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        await f.Login("STOREKEEPER");await f.Documents.Act(id,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal(before+1,await f.Db.StockMovements.CountAsync());
    }
    [V3DatabaseFact]
    public async Task ReceiptDraftDoesNotMoveStockUntilStorekeeperPosts(){
        await using var f=await Open();await f.Login("STOREKEEPER");var (item,unit)=await f.Reusable();var before=await f.Db.StockMovements.CountAsync();
        var result=(ResourceDto)await f.Documents.Create(new(f.Branch,"RECEIPT",null,null,f.Warehouse,null,null,"Test supplier","Physical receipt test",null),Ct);
        var id=Convert.ToInt64(result.Fields["documentId"]);var doc=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        await f.Documents.Line(id,null,new(Convert.ToBase64String(doc.RowVersion),item,unit,2,null,null),Ct);Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        await f.Login("HK_STAFF");
        var denied=await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(id,"post",new(Convert.ToBase64String(doc.RowVersion),Guid.NewGuid()),Ct));Assert.Equal(403,denied.Status);
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());await f.Login("STOREKEEPER");
        var post=new ActionRequest(Convert.ToBase64String(doc.RowVersion),Guid.NewGuid());await f.Documents.Act(id,"post",post,Ct);
        Assert.Equal(2,await f.Db.StockMovements.Where(m=>f.Db.InventoryDocumentLines.Any(l=>l.LineId==m.LineId&&l.DocumentId==id)).SumAsync(m=>m.SignedBaseQty));Assert.Equal(f.Actor.Id,doc.PostedBy);
        await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(id,"post",post,Ct));Assert.Equal(before+1,await f.Db.StockMovements.CountAsync());
    }
    [V3DatabaseFact]
    public async Task BulkRoomTargetRequestsReuseDocumentsAndRetryWithoutMovement(){
        await using var f=await Open();await f.Login("HOUSEKEEPING_SUPERVISOR");var (item,_)=await f.Reusable();var room=await f.Room();
        var current=await f.Db.ReusablePositions.Where(p=>p.BranchId==f.Branch&&p.RoomId==room&&p.ItemId==item&&p.Status=="IN_USE").SumAsync(p=>(decimal?)p.Quantity)??0;
        var before=await f.Db.StockMovements.CountAsync();var input=new RoomAllocationRequest(f.Branch,f.Warehouse,await f.Department(),item,[room],current+2,true,Guid.NewGuid());
        var first=JsonSerializer.SerializeToElement(await f.Documents.RequestRoomAllocation(input,Ct));var second=JsonSerializer.SerializeToElement(await f.Documents.RequestRoomAllocation(input,Ct));
        Assert.Single(first.GetProperty("documentIds").EnumerateArray());Assert.True(second.GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(first.GetProperty("documentIds").GetRawText(),second.GetProperty("documentIds").GetRawText());Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.RequestRoomAllocation(input with{Quantity=input.Quantity+1},Ct))).Code);
        Assert.Equal("ROOM_ALLOCATION_PENDING",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.RequestRoomAllocation(input with{OperationKey=Guid.NewGuid()},Ct))).Code);
    }
    [V3DatabaseFact]
    public async Task BulkAssetRegistrationPreservesIdentitiesAndCreatesNoStock(){
        await using var f=await Open();await f.Login("OPERATION_MANAGER");var room=await f.Room();var before=await f.Db.StockMovements.CountAsync();
        var type=await f.Db.ReferenceValues.Where(r=>r.Kind=="ASSET_TYPE"&&r.IsActive).Select(r=>r.ReferenceId).FirstAsync();
        var catalogs=new CatalogService(f.Db,f.Access,f.Atomic,f.Audit,new LowStockService(f.Db,f.Notifications,f.Clock));
        var assets=new AssetService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,f.Work);
        var input=new BulkAssetRegistrationRequest(f.Branch,type,"Physical V3 test asset",Guid.NewGuid(),[new(room,[new("V3-"+Guid.NewGuid().ToString("N"),null,"GOOD"),new("V3-"+Guid.NewGuid().ToString("N"),null,"GOOD")])]);
        var first=JsonSerializer.SerializeToElement(await assets.RegisterBulk(input,catalogs,Ct));var second=JsonSerializer.SerializeToElement(await assets.RegisterBulk(input,catalogs,Ct));
        Assert.Equal(2,first.GetProperty("assetIds").GetArrayLength());Assert.True(second.GetProperty("alreadyApplied").GetBoolean());Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        Assert.Equal("DUPLICATE_ASSET_IDENTITY",(await Assert.ThrowsAsync<ApiException>(()=>assets.RegisterBulk(input with{OperationKey=Guid.NewGuid()},catalogs,Ct))).Code);
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>assets.RegisterBulk(input with{Name="Changed name"},catalogs,Ct))).Code);
    }
    [V3DatabaseFact]
    public async Task ManagerFaultCreatesOneBlockedIncidentAndRoutesItToHousekeeping()
    {
        await using var f = await Open();
        await f.Login("OPERATION_MANAGER");
        var room = await f.Room();
        var type = await f.Db.ReferenceValues.FirstAsync(r => r.Kind == "ASSET_TYPE" && r.IsActive);
        var catalogs = new CatalogService(f.Db, f.Access, f.Atomic, f.Audit, new LowStockService(f.Db, f.Notifications, f.Clock));
        var created = (ResourceDto)await catalogs.Save("assets", null, f.Branch, new(JsonSerializer.SerializeToElement(new {
            assetCode = "V3-" + Guid.NewGuid().ToString("N"), name = "Room TV", assetTypeId = type.ReferenceId, roomId = room, conditionCode = "GOOD"
        })), Ct);
        var assetId = Convert.ToInt64(created.Fields["assetId"]);
        var asset = await f.Db.Assets.SingleAsync(a => a.AssetId == assetId);
        var service = new AssetService(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock, f.Work);
        for (var i = 0; i < 2; i++)
            await service.Act(assetId, "condition", new(Convert.ToBase64String(asset.RowVersion), Guid.NewGuid(),
                "TV mất tín hiệu", null, null, null, "FAULTY"), Ct);
        var incident = await f.Db.WorkItems.SingleAsync(w => w.AssetId == assetId && w.Kind == "INCIDENT");
        Assert.Equal("FAULTY", asset.ConditionCode);
        Assert.Single(await f.Db.RoomBlocks.Where(b => b.SourceWorkId == incident.WorkId && b.RoomId == room && b.ReleasedAt == null).ToArrayAsync());
        var flow = await f.Db.RequestWorkflows.SingleAsync(w => w.WorkId == incident.WorkId);
        Assert.Equal("PENDING_SUPERVISOR", flow.Status);
        Assert.True(await f.Db.Roles.AnyAsync(r => r.RoleId == flow.QueueRoleId && r.Code == "HOUSEKEEPING_SUPERVISOR"));
        Assert.Equal(2, await f.Db.AssetEvents.CountAsync(e => e.AssetId == assetId && e.SourceWorkId == incident.WorkId));
    }

    [V3DatabaseFact]
    public async Task RoomReportsUseActualAssetsWithoutSupplyConfigurationAndReusableRoomPositions(){
        await using var f=await Open();await f.Login("HOUSEKEEPING_SUPERVISOR");var request=await f.Request(2);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        await f.Login("STOREKEEPER");await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,2)]),Ct);
        var created=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Actual placement",[new(line.LineId,2)]),Ct);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(created.Fields["documentId"]));
        await f.Documents.Act(issue.DocumentId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        await f.Login("OPERATION_MANAGER");var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==request.ReceivingRoomId);
        var type=await f.Db.ReferenceValues.FirstAsync(r=>r.Kind=="ASSET_TYPE"&&r.IsActive);
        var catalogs=new CatalogService(f.Db,f.Access,f.Atomic,f.Audit,new LowStockService(f.Db,f.Notifications,f.Clock));
        var asset=(ResourceDto)await catalogs.Save("assets",null,f.Branch,new(JsonSerializer.SerializeToElement(new{assetCode="V3-"+Guid.NewGuid().ToString("N"),name="Installed physical equipment",assetTypeId=type.ReferenceId,roomId=room.RoomId,conditionCode="GOOD"})),Ct);
        var assetId=Convert.ToInt64(asset.Fields["assetId"]);Assert.False(await f.Db.SupplyConfigurations.AnyAsync(c=>c.AssetId==assetId));
        var supervisor=await f.Login("HOUSEKEEPING_SUPERVISOR");var now=f.Clock.GetUtcNow().UtcDateTime;
        var cleaning=new WorkItem{BranchId=f.Branch,RoomId=room.RoomId,TurnoverNo=room.TurnoverNo,Kind="CLEANING",Status="PENDING_INSPECTION",WorkNo=Guid.NewGuid().ToString("N"),Title="V3 inspection context",CreatedBy=supervisor,CreatedAt=now,CompletedAt=now};
        f.Db.WorkItems.Add(cleaning);await f.Db.SaveChangesAsync();
        var objects=JsonSerializer.SerializeToElement(await f.Work.RoomIssueObjects(f.Branch,room.RoomId,Ct,cleaning.WorkId),new JsonSerializerOptions{PropertyNamingPolicy=JsonNamingPolicy.CamelCase});
        Assert.Contains(objects.GetProperty("assets").EnumerateArray(),a=>a.GetProperty("assetId").GetInt64()==assetId);
        Assert.Contains(objects.GetProperty("reusableItems").EnumerateArray(),a=>a.GetProperty("itemId").GetInt64()==line.ItemId);
        var broken=await f.Db.ReferenceValues.FirstAsync(r=>r.Kind=="WORK_CATEGORY"&&r.Code=="ROOM_ISSUE_"+f.Branch+"_BROKEN"&&r.IsActive);
        var before=await f.Db.StockMovements.CountAsync();
        await f.Work.CreateRoomIssue(new(f.Branch,room.RoomId,broken.ReferenceId,assetId,null,Convert.ToBase64String(room.RowVersion),Guid.NewGuid(),"Actual faulty asset",CleaningWorkId:cleaning.WorkId),Ct);
        var result=(ResourceDto)await f.Work.CreateRoomIssue(new(f.Branch,room.RoomId,broken.ReferenceId,null,line.ItemId,Convert.ToBase64String(room.RowVersion),Guid.NewGuid(),"Actual damaged reusable",CleaningWorkId:cleaning.WorkId),Ct);
        var id=Convert.ToInt64(result.Fields["workId"]);var report=await f.Db.WorkEvents.SingleAsync(e=>e.WorkId==id&&e.EventType=="ROOM_ISSUE_REPORTED");
        Assert.True(JsonDocument.Parse(report.SnapshotJson!).RootElement.GetProperty("Reusable").GetBoolean());Assert.Equal(before,await f.Db.StockMovements.CountAsync());
    }
    [V3DatabaseFact]
    public async Task SupervisorRoomSparesGoToVerificationWithoutPostingInventory()
    {
        await using var f = await Open();
        var user = await ManualShift(f);
        var work = await ManualCleaning(f, user);
        var room = await f.Db.Rooms.SingleAsync(r => r.RoomId == work.RoomId, Ct);
        var broken = await f.Db.ReferenceValues.SingleAsync(r => r.Kind == "WORK_CATEGORY"
            && r.Code == "ROOM_ISSUE_" + f.Branch + "_BROKEN" && r.IsActive, Ct);
        var missing = await f.Db.ReferenceValues.SingleAsync(r => r.Kind == "WORK_CATEGORY"
            && r.Code == "ROOM_ISSUE_" + f.Branch + "_MISSING" && r.IsActive, Ct);
        async Task<JsonElement[]> Spares()
        {
            var objects = await f.Work.RoomIssueObjects(f.Branch, room.RoomId, Ct, work.WorkId);
            return JsonSerializer.SerializeToElement(objects, JsonSerializerOptions.Web)
                .GetProperty("roomSpareItems").EnumerateArray().ToArray();
        }

        Assert.Empty(await Spares());
        var candidates = await (from p in f.Db.InventoryPolicies
            join item in f.Db.InventoryItems on p.ItemId equals item.ItemId
            join category in f.Db.ReferenceValues on item.CategoryId equals category.ReferenceId
            join profile in f.Db.ItemLifecycleProfiles on new { p.BranchId, p.ItemId } equals new { profile.BranchId, profile.ItemId }
            where p.WarehouseId == f.Warehouse && category.Code == "ROOM_SPARE" && item.IsActive
                && !f.Db.ReusablePositions.Any(r => r.RoomId == room.RoomId && r.ItemId == item.ItemId && r.Quantity > 0)
            select new { item.ItemId, item.Name, profile.Classification }).ToArrayAsync(Ct);
        var reusable = candidates.First(i => i.Classification == "REUSABLE");
        var disposable = candidates.First(i => i.Classification == "CONSUMABLE");
        var request = new RoomIssueCreateRequest(f.Branch, room.RoomId, missing.ReferenceId, null, disposable.ItemId,
            Convert.ToBase64String(room.RowVersion), Guid.NewGuid(), "Kiểm tra lại", 3, CleaningWorkId: work.WorkId, GeneralIssue: true);
        var denied = await Assert.ThrowsAsync<ApiException>(() => f.Work.CreateRoomIssue(request, Ct));
        Assert.Equal("ROOM_REPORTER_REQUIRED", denied.Code);

        work.Status = "PENDING_INSPECTION";
        work.CompletedAt = f.Clock.GetUtcNow().UtcDateTime;
        await f.Db.SaveChangesAsync(Ct);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var options = await Spares();
        foreach (var item in candidates)
        {
            var option = Assert.Single(options, i => i.GetProperty("itemId").GetInt64() == item.ItemId);
            Assert.Equal(item.Name, option.GetProperty("name").GetString());
            Assert.False(option.TryGetProperty("code", out _));
        }
        var unavailable = await Assert.ThrowsAsync<ApiException>(() => f.Work.CreateRoomIssue(request with { ItemId = long.MaxValue }, Ct));
        Assert.Equal("ROOM_SPARE_UNAVAILABLE", unavailable.Code);
        var stock = await f.Db.StockMovements.CountAsync(Ct);
        var custody = await f.Db.ReusableMovements.CountAsync(Ct);
        broken.IsActive = false;
        await f.Db.SaveChangesAsync(Ct);
        var single = (ResourceDto)await f.Work.CreateRoomIssue(request, Ct);
        broken.IsActive = true;
        await f.Db.SaveChangesAsync(Ct);
        var id = Convert.ToInt64(single.Fields["workId"]);
        var incident = await f.Db.WorkItems.SingleAsync(w => w.WorkId == id, Ct);
        Assert.Equal(missing.ReferenceId, incident.CategoryId);
        Assert.Contains(missing.Name, incident.Title);
        Assert.Contains(disposable.Name + " × 3", incident.Description);
        Assert.Contains("Kiểm tra lại", incident.Description);
        var batch = new RoomIssueBatchRequest(f.Branch, room.RoomId, broken.ReferenceId,
            Convert.ToBase64String(room.RowVersion), Guid.NewGuid(),
            [new(reusable.ItemId, null, 2, true), new(disposable.ItemId, null, 1, true)], CleaningWorkId: work.WorkId);
        var result = JsonSerializer.SerializeToElement(await f.Work.CreateRoomIssueBatch(batch, Ct));
        Assert.Equal(result.GetRawText(), JsonSerializer.SerializeToElement(await f.Work.CreateRoomIssueBatch(batch, Ct)).GetRawText());
        var ids = result.GetProperty("WorkIds").EnumerateArray().Select(x => x.GetInt64()).Append(id).ToArray();
        // The two items of one report share a ticket.
        Assert.Equal(2, ids.Distinct().Count());
        var batched = await f.Db.WorkItems.SingleAsync(w => w.WorkId == ids[0], Ct);
        Assert.StartsWith("Sự cố kỹ thuật · Phòng ", batched.Title);
        Assert.Contains(reusable.Name + " × 2", batched.Description);
        Assert.Contains(disposable.Name + " × 1", batched.Description);
        Assert.Equal(2, await f.Db.RequestWorkflows.CountAsync(w => ids.Contains(w.WorkId) && w.Status == "PENDING_SUPERVISOR", Ct));
        var snapshots = await f.Db.WorkEvents.Where(e => ids.Contains(e.WorkId) && e.EventType == "ROOM_ISSUE_REPORTED")
            .Select(e => e.SnapshotJson).ToArrayAsync(Ct);
        Assert.Equal(2, snapshots.Length);
        Assert.All(snapshots, json => Assert.Contains("\"Quantity\":3", json));
        foreach (var snapshot in snapshots)
        {
            using var data = JsonDocument.Parse(snapshot!);
            Assert.True(data.RootElement.GetProperty("GeneralIssue").GetBoolean());
            Assert.Equal(JsonValueKind.Null, data.RootElement.GetProperty("ItemId").ValueKind);
            Assert.False(data.RootElement.GetProperty("Reusable").GetBoolean());
        }
        Assert.Equal(stock, await f.Db.StockMovements.CountAsync(Ct));
        Assert.Equal(custody, await f.Db.ReusableMovements.CountAsync(Ct));
    }

    [V3DatabaseFact]
    public async Task ReceptionReportsRouteSparesAndGeneralIssuesToHousekeepingAndAssetsToMaintenance()
    {
        await using var f = await Open();
        await ResumedAttendance(f, "RECEPTION");
        var room = await f.Db.Rooms.FirstAsync(r => r.BranchId == f.Branch && r.IsActive, Ct);
        var types = await f.Db.ReferenceValues.Where(r => r.Kind == "WORK_CATEGORY" && r.IsActive
            && r.Code.StartsWith("ROOM_ISSUE_" + f.Branch + "_")).ToArrayAsync(Ct);
        var missing = types.First(t => t.Code.EndsWith("_MISSING"));
        var broken = types.First(t => t.Code.EndsWith("_BROKEN"));
        var objects = JsonSerializer.SerializeToElement(await f.Work.RoomIssueObjects(f.Branch, room.RoomId, Ct), JsonSerializerOptions.Web);
        var itemId = objects.GetProperty("roomSpareItems").EnumerateArray().First().GetProperty("itemId").GetInt64();
        var stock = await f.Db.StockMovements.CountAsync(Ct);
        var request = new RoomIssueCreateRequest(f.Branch, room.RoomId, missing.ReferenceId, null, itemId,
            Convert.ToBase64String(room.RowVersion), Guid.NewGuid(), null, 2, GeneralIssue: true);
        var custody = await Assert.ThrowsAsync<ApiException>(() => f.Work.CreateRoomIssue(request with { GeneralIssue = false }, Ct));
        Assert.Equal("RECEPTION_DAMAGE_REPORT_ONLY", custody.Code);
        var damaged = await Assert.ThrowsAsync<ApiException>(() => f.Work.CreateRoomIssue(request with { TypeId = broken.ReferenceId }, Ct));
        Assert.Equal("ROOM_REPORTER_REQUIRED", damaged.Code);

        var result = (ResourceDto)await f.Work.CreateRoomIssue(request, Ct);
        var id = Convert.ToInt64(result.Fields["workId"]);
        var title = (await f.Db.WorkItems.SingleAsync(w => w.WorkId == id, Ct)).Title;
        Assert.StartsWith("Sự cố tài sản · ", title);
        Assert.DoesNotContain(" × 2", title);
        Task<string> Status(long workId) => f.Db.RequestWorkflows.Where(w => w.WorkId == workId).Select(w => w.Status).SingleAsync(Ct);
        Assert.Equal("PENDING_SUPERVISOR", await Status(id));
        var other = (ResourceDto)await f.Work.CreateRoomIssue(new(f.Branch, room.RoomId, broken.ReferenceId, null, null,
            Convert.ToBase64String(room.RowVersion), Guid.NewGuid(), "Phòng có mùi lạ", GeneralIssue: true), Ct);
        Assert.Equal("PENDING_SUPERVISOR", await Status(Convert.ToInt64(other.Fields["workId"])));
        var assetId = await f.Db.Assets.Where(a => a.RoomId == room.RoomId && a.IsActive && a.RetiredAt == null).Select(a => a.AssetId).FirstAsync(Ct);
        var technical = (ResourceDto)await f.Work.CreateRoomIssue(new(f.Branch, room.RoomId, broken.ReferenceId, assetId, null,
            Convert.ToBase64String(room.RowVersion), Guid.NewGuid(), null), Ct);
        Assert.Equal("PENDING_MAINTENANCE_SUPERVISOR", await Status(Convert.ToInt64(technical.Fields["workId"])));
        Assert.Equal(stock, await f.Db.StockMovements.CountAsync(Ct));
    }

    [V3DatabaseFact]
    public async Task SupervisorAssignsHousekeeperWhoFixesReportedSpareThenSupervisorCloses()
    {
        await using var f = await Open();
        await ResumedAttendance(f, "RECEPTION");
        var room = await f.Db.Rooms.FirstAsync(r => r.BranchId == f.Branch && r.IsActive, Ct);
        var missing = await f.Db.ReferenceValues.FirstAsync(r => r.Kind == "WORK_CATEGORY" && r.IsActive
            && r.Code.StartsWith("ROOM_ISSUE_" + f.Branch + "_") && r.Code.EndsWith("_MISSING"), Ct);
        var objects = JsonSerializer.SerializeToElement(await f.Work.RoomIssueObjects(f.Branch, room.RoomId, Ct), JsonSerializerOptions.Web);
        var itemId = objects.GetProperty("roomSpareItems").EnumerateArray().First().GetProperty("itemId").GetInt64();
        var severity = await f.Db.ReferenceValues.FirstAsync(r => r.Kind == "SEVERITY" && r.IsActive, Ct);
        var reported = (ResourceDto)await f.Work.CreateRoomIssue(new(f.Branch, room.RoomId, missing.ReferenceId, null, itemId,
            Convert.ToBase64String(room.RowVersion), Guid.NewGuid(), null, 1, SeverityId: severity.ReferenceId, GeneralIssue: true), Ct);
        var id = Convert.ToInt64(reported.Fields["workId"]);
        async Task Act(string command, long? user = null, DateTimeOffset? due = null, string? note = null)
        {
            var work = await f.Db.WorkItems.SingleAsync(w => w.WorkId == id, Ct);
            await f.Db.Entry(room).ReloadAsync(Ct);
            await f.Work.ActRoomIssue(id, command, new(Convert.ToBase64String(work.RowVersion), Guid.NewGuid(), note, user,
                RoomRowVersion: Convert.ToBase64String(room.RowVersion), DueAt: due), Ct);
        }

        await ResumedAttendance(f, "HK_STAFF");
        var staff = f.Actor.Id;
        await ResumedAttendance(f, "HOUSEKEEPING_SUPERVISOR");
        var waiting = JsonSerializer.SerializeToElement(await f.Work.HousekeepingInbox(f.Branch, "waiting", 1, null, Ct), JsonSerializerOptions.Web);
        Assert.Equal(severity.Code, waiting.GetProperty("items").EnumerateArray().Single(i => i.GetProperty("workId").GetInt64() == id).GetProperty("severityCode").GetString());
        await Act("assign-housekeeping", staff, DateTimeOffset.UtcNow.AddMinutes(30));
        Assert.Equal("ACCEPTED", (await f.Db.RequestWorkflows.SingleAsync(w => w.WorkId == id, Ct)).Status);
        var early = await Assert.ThrowsAsync<ApiException>(() => Act("housekeeping-pass"));
        Assert.Equal("ROOM_ISSUE_WRONG_STAGE", early.Code);

        await f.Login("HK_STAFF");
        await Act("complete-housekeeping", note: "Đã bổ sung");
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        await Act("housekeeping-pass");
        Assert.Equal("CLOSED", (await f.Db.WorkItems.SingleAsync(w => w.WorkId == id, Ct)).Status);
        Assert.Equal("COMPLETED", (await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == id, Ct)).AssignmentStatus);
        Assert.False(await f.Db.RoomBlocks.AnyAsync(b => b.SourceWorkId == id && b.ReleasedAt == null, Ct));
    }

    [V3DatabaseFact]
    public async Task IssueCannotExceedWarehouseStock(){
        await using var f=await Open();await f.Login("HOUSEKEEPING_SUPERVISOR");var (item,_)=await f.Reusable();
        var stock=await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty);
        var request=await f.Request(stock+1);var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        await f.Login("STOREKEEPER");await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,stock+1)]),Ct);
        var result=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Stock guard test",[new(line.LineId,stock+1)]),Ct);
        var id=Convert.ToInt64(result.Fields["documentId"]);var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        var before=await f.Db.StockMovements.CountAsync();
        var error=await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(id,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct));
        Assert.Equal("STOCK_INSUFFICIENT",error.Code);Assert.Equal(before,await f.Db.StockMovements.CountAsync());Assert.Null(issue.PostedAt);
    }
    [V3DatabaseFact]
    public async Task TargetQuantityRecheckedAtPostingAfterAnotherRoomDelivery(){
        await using var f=await Open();await f.Login("HOUSEKEEPING_SUPERVISOR");var (item,_)=await f.Reusable();var room=await f.Room();
        var current=await f.Db.ReusablePositions.Where(p=>p.RoomId==room&&p.ItemId==item&&p.Status=="IN_USE").SumAsync(p=>(decimal?)p.Quantity)??0;
        var result=JsonSerializer.SerializeToElement(await f.Documents.RequestRoomAllocation(new(f.Branch,f.Warehouse,await f.Department(),item,[room],current+2,true,Guid.NewGuid()),Ct));
        var targetId=result.GetProperty("documentIds")[0].GetInt64();var target=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==targetId);
        var other=await f.Request(1);await f.Login("STOREKEEPER");
        async Task<InventoryDocument> Issue(InventoryDocument request,decimal quantity){
            var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
            await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,quantity)]),Ct);
            var draft=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Recheck physical room quantity",[new(line.LineId,quantity)]),Ct);
            var id=Convert.ToInt64(draft.Fields["documentId"]);return await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        }
        var targetIssue=await Issue(target,2);var otherIssue=await Issue(other,1);
        await f.Documents.Act(otherIssue.DocumentId,"post",new(Convert.ToBase64String(otherIssue.RowVersion),Guid.NewGuid()),Ct);
        var before=await f.Db.StockMovements.CountAsync();
        var error=await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(targetIssue.DocumentId,"post",new(Convert.ToBase64String(targetIssue.RowVersion),Guid.NewGuid()),Ct));
        Assert.Equal("TARGET_QUANTITY_CHANGED",error.Code);Assert.Equal(before,await f.Db.StockMovements.CountAsync());Assert.Null(targetIssue.PostedAt);
    }
    [V3DatabaseFact]
    public async Task CrossBranchRoomAllocationRejected(){
        await using var f=await Open();await f.Login("HOUSEKEEPING_SUPERVISOR");var (item,_)=await f.Reusable();var room=await f.Db.Rooms.Where(r=>r.BranchId!=f.Branch&&r.IsActive).Select(r=>r.RoomId).FirstAsync();
        var error=await Assert.ThrowsAsync<ApiException>(()=>f.Documents.RequestRoomAllocation(new(f.Branch,f.Warehouse,0,item,[room],1,false,Guid.NewGuid()),Ct));Assert.Equal("ROOM_SUPPLY_SCOPE_DENIED",error.Code);Assert.Equal(403,error.Status);
    }
    [Theory]
    [InlineData(0,3,true,3)] [InlineData(2,3,true,1)] [InlineData(3,3,true,0)] [InlineData(5,3,true,0)] [InlineData(5,3,false,3)]
    public void TargetQuantityOnlyRequestsMissingUnits(int current,int target,bool mode,int expected){
        var method=typeof(DocumentService).GetMethod("RoomAllocationQuantity",BindingFlags.NonPublic|BindingFlags.Static)!;
        Assert.Equal((decimal)expected,method.Invoke(null,[(decimal)current,(decimal)target,mode]));
    }
}
