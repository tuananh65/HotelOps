using System.Text.Json;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private static async Task<long> CollidingWorkInOtherBranch(Fixture f,long id)
    {
        Assert.False(await f.Db.WorkItems.AnyAsync(w=>w.WorkId==id));
        var room=await f.Db.Rooms.AsNoTracking().FirstAsync(r=>r.BranchId!=f.Branch&&r.IsActive);
        var creator=await f.Login("HK_STAFF",room.BranchId);
        var number="V3FILTER-"+Guid.NewGuid().ToString("N");
        // Explicit identity is a rollback-only collision fixture, not a production write.
        await f.Db.Database.ExecuteSqlInterpolatedAsync($"SET IDENTITY_INSERT dbo.work_items ON; INSERT dbo.work_items(work_id,branch_id,work_no,kind,status,title,room_id,turnover_no,created_by) VALUES({id},{room.BranchId},{number},'CLEANING','ASSIGNED','Cross-branch ID collision',{room.RoomId},{room.TurnoverNo},{creator}); SET IDENTITY_INSERT dbo.work_items OFF;",Ct);
        await f.Login("HK_STAFF");
        Assert.True(await ShiftCommandAccess.CanOperate(f.Db,f.Actor.Id,f.Branch,f.Clock.GetUtcNow().UtcDateTime,Ct));
        Assert.False(await ShiftCommandAccess.CanOperate(f.Db,f.Actor.Id,room.BranchId,f.Clock.GetUtcNow().UtcDateTime,Ct));
        return room.BranchId;
    }

    private static async Task InvokeSupplyFilter(Fixture f,string path,long id)
    {
        f.Context!.Request.Method="POST";f.Context.Request.Path=path;
        var action=new ActionContext(f.Context,new RouteData(),new ActionDescriptor());
        var filters=new List<IFilterMetadata>();var controller=new object();
        var context=new ActionExecutingContext(action,filters,new Dictionary<string,object?>{{"id",id},{"branchId",f.Branch}},controller);
        var called=false;
        var filter=new ShiftCommandFilter(f.Db,f.Actor,f.Clock,new ShiftExpiryService(f.Db,f.Atomic,f.Clock,f.Supplies));
        await filter.OnActionExecutionAsync(context,()=>{called=true;return Task.FromResult(new ActionExecutedContext(action,filters,controller));});
        Assert.True(called);
    }

    [V3DatabaseFact]
    public async Task ShiftFilterHandoverUsesDocumentBranchDespiteCrossBranchWorkIdCollision()
    {
        await using var f=await Open();await ManualShift(f);var(issue,_)=await ManualIssue(f,2);
        await CollidingWorkInOtherBranch(f,issue.DocumentId);
        var before=await f.Db.StockMovements.CountAsync();
        await InvokeSupplyFilter(f,$"/api/v2/supplies/handovers/{issue.DocumentId}/receive",issue.DocumentId);
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        // The same numeric ID in the actual work route must still use the other branch,
        // and a caller-provided branchId must not override persisted scope.
        var error=await Assert.ThrowsAsync<ApiException>(()=>InvokeSupplyFilter(f,$"/api/v2/supplies/work/{issue.DocumentId}/requests",issue.DocumentId));
        Assert.Equal("ACTIVE_SHIFT_REQUIRED",error.Code);
    }

    [V3DatabaseFact]
    public async Task ShiftFilterReturnUsesRequestedAuditBranchDespiteCrossBranchWorkIdCollision()
    {
        await using var f=await Open();await ManualShift(f);var balance=await ReceiveFive(f);
        var requested=JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(new(Guid.NewGuid(),balance.BalanceId,1,"GOOD","Unused stock returned"),Ct));
        var id=requested.GetProperty("returnId").GetInt64();
        await CollidingWorkInOtherBranch(f,id);
        var before=await f.Db.StockMovements.CountAsync();
        await InvokeSupplyFilter(f,$"/api/v2/supplies/returns/{id}/confirm",id);
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        // Passing the shift filter does not grant confirmation authority to the employee.
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.ConfirmReturn(id,new(Guid.NewGuid(),1,"GOOD"),Ct))).Status);
    }
}
