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
using Xunit;
namespace HotelOps.Compact.Tests;
[Collection("Note2511 SQL")]
public sealed class MissingAssetClosureTests
{
    private sealed class Clock:TimeProvider { public override DateTimeOffset GetUtcNow()=>new(DateTime.UtcNow.Date.AddDays(14).AddHours(2).AddMinutes(10),TimeSpan.Zero); }
    private sealed class Accessor:IHttpContextAccessor { public HttpContext? HttpContext {get;set;} }
    private static JsonElement Json(object value)=>JsonSerializer.SerializeToElement(value,new JsonSerializerOptions{PropertyNamingPolicy=JsonNamingPolicy.CamelCase});
    [V3DatabaseFact]
    public Task PurchaseRejectionDeliveryReinspectionAndClosureUseActualRegisteredAssets()=>VerifyClosure(false);
    [V3DatabaseFact]
    public Task PassedAssetInspectionRetainsExplicitSafetyHold()=>VerifyClosure(true);
    [V3DatabaseFact]
    public Task LegacyLostAssetIsDetachedOnlyByValidManagerDelivery()=>VerifyClosure(false,legacyLost:true);
    private async Task VerifyClosure(bool safety,bool legacyLost=false)
    {
        var connection=Environment.GetEnvironmentVariable("HOTELOPS_V3_TEST")!;
        var builder=new SqlConnectionStringBuilder(connection);
        Assert.Contains(builder.InitialCatalog,new[]{"HotelOpsCompactV3Test20261204","HotelOpsCompactDispatchTest202612062008","HotelOpsCompactV3Test202612190304"});
        Assert.True(builder.IntegratedSecurity);
        using var timeout=new CancellationTokenSource(TimeSpan.FromMinutes(3));var ct=timeout.Token;
        await using var db=new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection).Options);
        var initialMovements=await db.ReusableMovements.CountAsync(ct);
        await using var tx=await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable,ct);
        await db.Database.ExecuteSqlRawAsync("DECLARE @r int; EXEC @r=sys.sp_getapplock @Resource=N'HotelOps.TaskSupplyTestFixture',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=60000; IF @r<0 THROW 51999,'Fixture unavailable',1;",ct);
        await db.Database.ExecuteSqlRawAsync("DECLARE @r int; EXEC @r=sys.sp_getapplock @Resource=N'HotelOps.Workday',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=60000; IF @r<0 THROW 51999,'Fixture unavailable',1;",ct);
        await (Task)typeof(StaffSupplyService).GetMethod("Lock",BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,[db,ct])!;
        var clock=new Clock();var now=clock.GetUtcNow().UtcDateTime;
        async Task<(WorkdayAssignment Day,long Branch)> Attendance(string role,long? requestedBranch=null){
            var candidate=await(from s in db.WorkdayShifts join r in db.Roles on s.RoleId equals r.RoleId
                join ur in db.UserRoles on r.RoleId equals ur.RoleId join u in db.Users on ur.UserId equals u.UserId
                where r.Code==role&&r.IsActive&&s.IsActive&&s.StartMinute<=550&&s.EndMinute>550
                    &&(requestedBranch==null||s.BranchId==requestedBranch)&&ur.BranchId==s.BranchId&&ur.RevokedAt==null&&ur.AssignedAt<=now
                    &&u.AccountStatus=="ACTIVE"&&u.EmploymentStatus=="ACTIVE"&&u.DeletedAt==null
                    &&db.Memberships.Any(m=>m.UserId==u.UserId&&m.BranchId==s.BranchId&&m.DepartmentId==s.DepartmentId&&m.Kind=="EMPLOYMENT"&&m.ValidFrom<=now&&m.ValidTo==null)
                orderby s.BranchId,u.UserId select new{s,u.UserId}).FirstAsync(ct);
            foreach(var old in await db.WorkdayAssignments.Where(a=>a.UserId==candidate.UserId&&a.Status=="WORKING").ToArrayAsync(ct)){old.Status="ENDED";old.EndedAt=old.StartedAt;}
            await db.SaveChangesAsync(ct);
            var selectedShift=role=="HK_STAFF"?await DispatchRegressionFixture.CreateHousekeepingSuccessor(db,candidate.s,ct):candidate.s;
            var attendance=new WorkdayAssignment{ShiftId=selectedShift.ShiftId,UserId=candidate.UserId,WorkDate=DateOnly.FromDateTime(now.AddHours(7)),Status="WORKING",StartedAt=now,CreatedAt=now,CreatedBy=candidate.UserId};
            db.WorkdayAssignments.Add(await DispatchRegressionFixture.WithFloorDuty(db,attendance,ct));await db.SaveChangesAsync(ct);return(attendance,candidate.s.BranchId);
        }
        var (day,branch)=await Attendance("HK_STAFF");
        async Task<(WorkService Work,AssetService Assets)> Services(long id){
            var user=await db.Users.SingleAsync(u=>u.UserId==id,ct);var session=new UserSession{UserId=id,TokenHash=RandomNumberGenerator.GetBytes(32),SecurityStamp=user.SecurityStamp,CreatedAt=now,ExpiresAt=now.AddHours(12)};
            db.UserSessions.Add(session);await db.SaveChangesAsync(ct);
            var actor=new Actor(new Accessor{HttpContext=new DefaultHttpContext{User=new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier,id.ToString()),new Claim("session_id",session.SessionId.ToString())],"fixture"))}});
            var access=new Access(db,actor,clock);var atomic=new Atomic(db);var audit=new Audit(db,actor,clock);var notifications=new NotificationService(db,actor,access,atomic,clock);
            var documents=new DocumentService(db,access,actor,atomic,audit,clock,notifications);var supplies=new StaffSupplyService(db,access,actor,atomic,audit,clock,documents);
            var work = new WorkService(db,access,actor,atomic,audit,clock,notifications,documents,new(db,actor,clock),supplies,new(db,access,actor,atomic,audit,clock,supplies,documents,notifications));
            return (work, new(db,access,actor,atomic,audit,clock,work));
        }
        var staff=await Services(day.UserId);
        var supervisorId=(await Attendance("HOUSEKEEPING_SUPERVISOR",branch)).Day.UserId;
        var supervisor=await Services(supervisorId);
        var managerId=await(from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.RoleId where ur.BranchId==branch&&ur.RevokedAt==null&&r.Code=="OPERATION_MANAGER"&&db.Users.Any(u=>u.UserId==ur.UserId&&u.AccountStatus=="ACTIVE"&&u.EmploymentStatus=="ACTIVE"&&u.DeletedAt==null) select ur.UserId).FirstAsync(ct);
        var manager=await Services(managerId);
        var room=await db.Rooms.FirstAsync(r=>r.BranchId==branch&&r.IsActive&&db.Assets.Any(a=>a.RoomId==r.RoomId&&a.IsActive&&a.AssetTypeId!=null)
            &&!db.WorkItems.Any(w=>w.RoomId==r.RoomId&&(w.Kind=="CLEANING"||w.Kind=="REWORK")&&w.Status!="COMPLETED"&&w.Status!="CLOSED"&&w.Status!="CANCELLED"),ct);
        var type=await db.ReferenceValues.SingleAsync(r=>r.Code==$"ROOM_ISSUE_{branch}_MISSING",ct);
        async Task<string> RoomVersion()=>Convert.ToBase64String(await db.Rooms.AsNoTracking().Where(r=>r.RoomId==room.RoomId).Select(r=>r.RowVersion).SingleAsync(ct));
        var cleaning=new WorkItem{BranchId=branch,RoomId=room.RoomId,TurnoverNo=room.TurnoverNo,Kind="CLEANING",Status="IN_PROGRESS",WorkNo=Guid.NewGuid().ToString("N"),Title="Rollback asset closure",CreatedAt=now,CreatedBy=day.UserId,ActualStartAt=now};
        db.WorkItems.Add(cleaning);await db.SaveChangesAsync(ct);
        db.WorkAssignments.Add(await DispatchRegressionFixture.WithCleaningProvenance(db,new WorkAssignment{BranchId=branch,WorkId=cleaning.WorkId,AssigneeUserId=day.UserId,AssignedBy=supervisorId,AssignedAt=now,AcceptedAt=now,AssignmentStatus="ACTIVE"},ct));await db.SaveChangesAsync(ct);
        var assetType=await db.Assets.Where(a=>a.RoomId==room.RoomId&&a.BranchId==branch&&a.IsActive&&a.AssetTypeId!=null)
            .Select(a=>a.AssetTypeId).FirstAsync(ct);
        var missing=new Asset{BranchId=branch,AssetCode=Guid.NewGuid().ToString("N"),Name="Rollback missing asset",
            AssetTypeId=assetType,RoomId=room.RoomId,ConditionCode=legacyLost?"LOST":"GOOD",IsActive=true,CreatedAt=now};
        db.Assets.Add(missing);await db.SaveChangesAsync(ct);
        var result=Json(await staff.Work.CreateRoomIssueBatch(new(branch,room.RoomId,type.ReferenceId,await RoomVersion(),Guid.NewGuid(),[new(null,missing.AssetId)],Impact:safety?"SAFETY":"READINESS",CleaningWorkId:cleaning.WorkId),ct));
        var id=result.GetProperty("workIds")[0].GetInt64();
        async Task<RoomIssueActionRequest> Request(long? replacement=null)=>new(Convert.ToBase64String(await db.WorkItems.Where(w=>w.WorkId==id).Select(w=>w.RowVersion).SingleAsync(ct)),Guid.NewGuid(),"Actual independent asset closure verification",RoomRowVersion:await RoomVersion(),ReplacementAssetId:replacement);
        await supervisor.Work.ActRoomIssue(id,"approve",await Request(),ct);
        await manager.Work.ActRoomIssue(id,"reject-purchase",await Request(),ct);
        Assert.True(Json(await supervisor.Work.RoomIssueDetail(id,ct)).GetProperty("canVerifyMissingAsset").GetBoolean());
        await supervisor.Work.ActRoomIssue(id,"approve",await Request(),ct);
        await manager.Work.ActRoomIssue(id,"approve-purchase",await Request(),ct);
        Assert.True(Json(await manager.Work.RoomIssueDetail(id,ct)).GetProperty("canRecordMissingAssetDelivery").GetBoolean());
        var replacement=new Asset{BranchId=branch,AssetCode=Guid.NewGuid().ToString("N"),Name="Rollback registered replacement",AssetTypeId=missing.AssetTypeId,AssetTypeKind=missing.AssetTypeKind,RoomId=room.RoomId,ConditionCode="GOOD",IsActive=true,CreatedAt=now};
        db.Assets.Add(replacement);await db.SaveChangesAsync(ct);
        async Task<bool> CanSelectReplacement()=>Json(await manager.Work.RoomIssueDetail(id,ct)).GetProperty("replacementAssets")
            .EnumerateArray().Any(a=>a.GetProperty("assetId").GetInt64()==replacement.AssetId);
        if(!legacyLost){
            Assert.False(await CanSelectReplacement());
            Assert.Equal("MISSING_ASSET_STILL_ASSIGNED_TO_ROOM",(await Assert.ThrowsAsync<ApiException>(()=>Act("record-delivery",manager.Work,replacement.AssetId))).Code);
            var loss=new AssetActionRequest(Convert.ToBase64String(missing.RowVersion),Guid.NewGuid(),"Confirmed missing in room",null,null,null,"LOST");
            await manager.Assets.Act(missing.AssetId,"condition",loss,ct);
            Assert.Null(missing.RoomId);Assert.Null(missing.LocationId);
            var history=await db.AssetEvents.SingleAsync(e=>e.AssetId==missing.AssetId&&e.OperationKey==loss.OperationKey,ct);
            Assert.Equal(room.RoomId,history.FromRoomId);Assert.Null(history.ToRoomId);
            Assert.Equal("GOOD",history.OldCondition);Assert.Equal("LOST",history.NewCondition);
            Assert.True(await db.AuditLogs.AnyAsync(a=>a.OperationKey==loss.OperationKey&&a.Action=="CONDITION"&&a.ActorUserId==managerId,ct));
        }
        Assert.True(await CanSelectReplacement());
        Assert.Equal("INVALID_REPLACEMENT_ASSET",(await Assert.ThrowsAsync<ApiException>(()=>Act("record-delivery",manager.Work,missing.AssetId))).Code);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>Act("record-delivery",staff.Work,replacement.AssetId))).Status);
        replacement.ConditionCode="FAULTY";await db.SaveChangesAsync(ct);
        Assert.Equal("INVALID_REPLACEMENT_ASSET",(await Assert.ThrowsAsync<ApiException>(()=>Act("record-delivery",manager.Work,replacement.AssetId))).Code);
        replacement.ConditionCode="GOOD";await db.SaveChangesAsync(ct);
        if(legacyLost)Assert.Equal(room.RoomId,missing.RoomId);
        var delivery=await Request(replacement.AssetId);
        await manager.Work.ActRoomIssue(id,"record-delivery",delivery,ct);
        Assert.Null(missing.RoomId);Assert.Equal("LOST",missing.ConditionCode);
        var eventCount=await db.WorkEvents.CountAsync(e=>e.WorkId==id,ct);
        await manager.Work.ActRoomIssue(id,"record-delivery",delivery,ct);
        Assert.Equal(eventCount,await db.WorkEvents.CountAsync(e=>e.WorkId==id,ct));
        if(legacyLost){
            var history=await db.AssetEvents.SingleAsync(e=>e.AssetId==missing.AssetId&&e.OperationKey==delivery.OperationKey,ct);
            Assert.Equal("REPLACEMENT_OUT",history.EventType);Assert.Equal(id,history.SourceWorkId);
            Assert.Equal(room.RoomId,history.FromRoomId);Assert.Null(history.ToRoomId);
            Assert.True(await db.AuditLogs.AnyAsync(a=>a.OperationKey==delivery.OperationKey&&a.Action=="REPLACEMENT_OUT"&&a.ActorUserId==managerId,ct));
        }
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>manager.Work.ActRoomIssue(id,"record-delivery",delivery with{ReplacementAssetId=missing.AssetId},ct))).Code);
        Assert.True(await db.RoomBlocks.AnyAsync(b=>b.SourceWorkId==id&&b.ReleasedAt==null,ct));
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>Act("inspection-pass",manager.Work))).Status);
        var detail=Json(await supervisor.Work.RoomIssueDetail(id,ct));Assert.True(detail.GetProperty("canInspectMissingAssetDelivery").GetBoolean());Assert.Equal(replacement.AssetId,detail.GetProperty("replacementAssetId").GetInt64());
        replacement.RoomId=null;await db.SaveChangesAsync(ct);
        Assert.Equal("INVALID_REPLACEMENT_ASSET",(await Assert.ThrowsAsync<ApiException>(()=>Act("inspection-pass",supervisor.Work))).Code);
        await Act("inspection-fail",supervisor.Work);
        Assert.True(await db.RoomBlocks.AnyAsync(b=>b.SourceWorkId==id&&b.ReleasedAt==null,ct));
        Assert.True(Json(await manager.Work.RoomIssueDetail(id,ct)).GetProperty("canRecordMissingAssetDelivery").GetBoolean());
        replacement.RoomId=room.RoomId;await db.SaveChangesAsync(ct);
        await Act("record-delivery",manager.Work,replacement.AssetId);
        await Act("inspection-pass",supervisor.Work);
        var closed=await db.WorkItems.SingleAsync(w=>w.WorkId==id,ct);Assert.Equal("CLOSED",closed.Status);Assert.Equal(supervisorId,closed.VerifiedBy);
        Assert.Equal(safety,await db.RoomBlocks.AnyAsync(b=>b.SourceWorkId==id&&b.ReleasedAt==null,ct));
        var other=new WorkItem{WorkId=-1,AssetId=missing.AssetId,BranchId=branch,RoomId=room.RoomId};
        var validation=(Task)typeof(WorkService).GetMethod("ValidateMissingReplacement",BindingFlags.Instance|BindingFlags.NonPublic)!.Invoke(manager.Work,[other,replacement.AssetId,null,ct])!;
        Assert.Equal("REPLACEMENT_ASSET_ALREADY_USED",(await Assert.ThrowsAsync<ApiException>(()=>validation)).Code);
        Assert.False(await db.WorkItems.AnyAsync(w=>w.ParentWorkId==id&&w.Kind=="MAINTENANCE",ct));
        var queue=Json(await manager.Work.MissingAssetPurchases(branch,ct)).EnumerateArray().Single(x=>x.GetProperty("workId").GetInt64()==id);
        Assert.Equal(day.UserId,queue.GetProperty("createdBy").GetInt64());Assert.Equal("ROOM_ISSUE_INSPECTION_PASSED",queue.GetProperty("status").GetString());Assert.NotEqual(JsonValueKind.Null,queue.GetProperty("updatedAt").ValueKind);
        var move=new AssetActionRequest(Convert.ToBase64String(missing.RowVersion),Guid.NewGuid(),
            "Đưa tài sản trở lại phòng",room.RoomId,null,null,null);
        foreach(var target in new[]{move,move with{OperationKey=Guid.NewGuid(),RoomId=null,LocationId=room.LocationId}}){
            var error=await Assert.ThrowsAsync<ApiException>(()=>manager.Assets.Act(missing.AssetId,"move",target,ct));
            Assert.Equal(409,error.Status);Assert.Equal("LOST_ASSET_CANNOT_MOVE",error.Code);
            Assert.Null(missing.RoomId);Assert.Null(missing.LocationId);
            Assert.False(await db.AssetEvents.AnyAsync(e=>e.OperationKey==target.OperationKey,ct));
        }
        var found=move with{OperationKey=Guid.NewGuid(),Reason="Đã tìm thấy tài sản",RoomId=null,Condition="GOOD"};
        await manager.Assets.Act(missing.AssetId,"condition",found,ct);
        Assert.Equal("GOOD",missing.ConditionCode);Assert.Null(missing.RoomId);Assert.Null(missing.LocationId);
        await manager.Assets.Act(missing.AssetId,"move",move with{
            OperationKey=Guid.NewGuid(),RowVersion=Convert.ToBase64String(missing.RowVersion)},ct);
        Assert.Equal(room.RoomId,missing.RoomId);
        await tx.RollbackAsync(ct);db.ChangeTracker.Clear();Assert.False(await db.WorkItems.AnyAsync(w=>w.WorkId==id,ct));
        async Task<object> Act(string action,WorkService service,long? replacementId=null)=>await service.ActRoomIssue(id,action,await Request(replacementId),ct);
    }
}
