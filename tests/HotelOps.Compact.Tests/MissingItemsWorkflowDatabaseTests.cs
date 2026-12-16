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
public sealed class MissingItemsWorkflowDatabaseTests
{
    private sealed class Clock:TimeProvider { public override DateTimeOffset GetUtcNow()=>new(2026,11,27,8,25,0,TimeSpan.Zero); }
    private sealed class Accessor:IHttpContextAccessor { public HttpContext? HttpContext {get;set;} }
    private static JsonElement Json(object value)=>JsonSerializer.SerializeToElement(value,new JsonSerializerOptions{PropertyNamingPolicy=JsonNamingPolicy.CamelCase});
    [TaskSupplyDatabaseFact]
    public async Task ActualServicesPlaceOnceBatchAtomicallyVerifyAndRouteMissingAssets()
    {
        // Historical test identity retained. Owner-approved 14/12 lifecycle supersedes
        // automatic kits/norm consumption; the exact NormSql guard remains in the fixture.
        await V3IntegrationTests.NormMissingCustody();
    }
}

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task V3MissingBatchUsesActualIssuedRoomCustodyAndIndependentVerification()
    {
        await using var f=await Open();await AssertMissingCustody(f);
    }
    private static async Task AssertMissingCustody(Fixture f)
    {
        var user=await ManualShift(f);var work=await ManualCleaning(f,user);
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==work.RoomId);
        var asset=await f.Db.Assets.FirstAsync(a=>a.RoomId==room.RoomId&&a.IsActive);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var mr=await f.Request(3);var requested=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==mr.DocumentId);
        await f.Login("STOREKEEPER");await f.Documents.Act(mr.DocumentId,"approve",new(Convert.ToBase64String(mr.RowVersion),Guid.NewGuid(),ApprovedLines:[new(requested.LineId,3)]),Ct);
        var derived=(ResourceDto)await f.Documents.Derive(mr.DocumentId,new(Convert.ToBase64String(mr.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Actual room delivery",[new(requested.LineId,3)]),Ct);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(derived.Fields["documentId"]));
        issue.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync(Ct);
        await f.Documents.Act(issue.DocumentId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        var type=typeof(StaffSupplyService).Assembly.GetType("HotelOps.Api.Compact.Services.ReusableAccounting")!;var accounting=Activator.CreateInstance(type,f.Db,f.Clock)!;
        var used=await f.Db.ReusablePositions.SingleAsync(p=>p.RoomId==room.RoomId&&p.ItemId==requested.ItemId&&p.Status=="IN_USE");
        var dirty=await (Task<ReusablePosition>)type.GetMethod("Position",BindingFlags.Instance|BindingFlags.NonPublic)!.Invoke(accounting,[f.Branch,requested.ItemId,"DIRTY",null,user,null,Ct])!;
        await (Task)type.GetMethod("Move",BindingFlags.Instance|BindingFlags.NonPublic)!.Invoke(accounting,[used,dirty,2m,user,Guid.NewGuid(),"REPLACEMENT","Two used room items collected",Ct,work.WorkId,null,true,null,null])!;
        await f.Login("HK_STAFF");await f.Db.Entry(room).ReloadAsync();
        var category=await f.Db.ReferenceValues.SingleAsync(r=>r.Code==$"ROOM_ISSUE_{f.Branch}_MISSING");
        var input=new RoomIssueBatchRequest(f.Branch,room.RoomId,category.ReferenceId,Convert.ToBase64String(room.RowVersion),Guid.NewGuid(),[new(requested.ItemId,null,1),new(null,asset.AssetId,1)],"Missing used reusable and actual asset",CleaningWorkId:work.WorkId);
        var before=await f.Db.WorkEvents.CountAsync(e=>e.EventType=="ROOM_ISSUE_REPORTED");
        await f.Db.Database.CurrentTransaction!.CreateSavepointAsync("invalid_missing_batch");
        var invalid=await Assert.ThrowsAsync<ApiException>(()=>f.Work.CreateRoomIssueBatch(input with{Lines=[new(requested.ItemId,null,1),new(null,long.MaxValue,1)]},Ct));
        Assert.Equal("ROOM_ISSUE_OBJECT_NOT_IN_ROOM",invalid.Code);
        await f.Db.Database.CurrentTransaction.RollbackToSavepointAsync("invalid_missing_batch");f.Db.ChangeTracker.Clear();
        Assert.Equal(before,await f.Db.WorkEvents.CountAsync(e=>e.EventType=="ROOM_ISSUE_REPORTED"));
        var first=JsonSerializer.SerializeToElement(await f.Work.CreateRoomIssueBatch(input,Ct));
        Assert.Equal(first.GetRawText(),JsonSerializer.SerializeToElement(await f.Work.CreateRoomIssueBatch(input,Ct)).GetRawText());
        var ids=first.GetProperty("WorkIds").EnumerateArray().Select(x=>x.GetInt64()).ToArray();Assert.Equal(2,ids.Length);
        room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==work.RoomId);
        var originalStock=await f.Db.StockMovements.CountAsync();
        var supervisor=await f.Login("HOUSEKEEPING_SUPERVISOR");var now=f.Clock.GetUtcNow().UtcDateTime;
        var shift=await(from s in f.Db.WorkdayShifts join r in f.Db.Roles on s.RoleId equals r.RoleId where s.BranchId==f.Branch&&s.IsActive&&r.Code=="HOUSEKEEPING_SUPERVISOR" orderby s.StartMinute select s).FirstAsync();
        foreach(var old in await f.Db.WorkdayAssignments.Where(d=>d.UserId==supervisor&&d.Status=="WORKING").ToArrayAsync()){old.Status="ENDED";old.EndedAt=old.StartedAt;}
        await f.Db.SaveChangesAsync(Ct);
        f.Db.WorkdayAssignments.Add(new WorkdayAssignment{UserId=supervisor,ShiftId=shift.ShiftId,WorkDate=new(2026,12,8),Status="WORKING",StartedAt=now,CreatedAt=now,CreatedBy=supervisor});await f.Db.SaveChangesAsync();
        foreach(var id in ids){
            var incident=await f.Db.WorkItems.SingleAsync(w=>w.WorkId==id);await f.Db.Entry(room).ReloadAsync();
            var action=new RoomIssueActionRequest(Convert.ToBase64String(incident.RowVersion),Guid.NewGuid(),"Independent physical check",RoomRowVersion:Convert.ToBase64String(room.RowVersion));
            await f.Login("HK_STAFF");Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActRoomIssue(id,"approve",action,Ct))).Status);
            await f.Login("HOUSEKEEPING_SUPERVISOR");await f.Work.ActRoomIssue(id,"approve",action,Ct);
            var moves=await f.Db.ReusableMovements.CountAsync();await f.Work.ActRoomIssue(id,"approve",action,Ct);Assert.Equal(moves,await f.Db.ReusableMovements.CountAsync());
        }
        Assert.Equal(1,await f.Db.ReusablePositions.Where(p=>p.PositionId==dirty.PositionId).Select(p=>p.Quantity).SingleAsync());
        Assert.Equal(originalStock,await f.Db.StockMovements.CountAsync());
        await f.Login("OPERATION_MANAGER");
        var purchases=JsonSerializer.SerializeToElement(await f.Work.MissingAssetPurchases(f.Branch,Ct),new JsonSerializerOptions{PropertyNamingPolicy=JsonNamingPolicy.CamelCase});
        Assert.Contains(purchases.EnumerateArray(),p=>ids.Contains(p.GetProperty("workId").GetInt64()));
        Assert.True(await f.Db.RoomBlocks.AnyAsync(b=>ids.Contains(b.SourceWorkId!.Value)&&b.ReleasedAt==null));
    }
}
