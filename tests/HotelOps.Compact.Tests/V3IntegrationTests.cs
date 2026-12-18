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
        var assets=new AssetService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock);
        var input=new BulkAssetRegistrationRequest(f.Branch,type,"Physical V3 test asset",Guid.NewGuid(),[new(room,[new("V3-"+Guid.NewGuid().ToString("N"),null,"GOOD"),new("V3-"+Guid.NewGuid().ToString("N"),null,"GOOD")])]);
        var first=JsonSerializer.SerializeToElement(await assets.RegisterBulk(input,catalogs,Ct));var second=JsonSerializer.SerializeToElement(await assets.RegisterBulk(input,catalogs,Ct));
        Assert.Equal(2,first.GetProperty("assetIds").GetArrayLength());Assert.True(second.GetProperty("alreadyApplied").GetBoolean());Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        Assert.Equal("DUPLICATE_ASSET_IDENTITY",(await Assert.ThrowsAsync<ApiException>(()=>assets.RegisterBulk(input with{OperationKey=Guid.NewGuid()},catalogs,Ct))).Code);
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>assets.RegisterBulk(input with{Name="Changed name"},catalogs,Ct))).Code);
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
