using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [Theory]
    [InlineData("/api/v2/supplies/returns/1/confirm")]
    [InlineData("/api/v2/supplies/returns")]
    [InlineData("/api/v2/supplies/handovers/1/receive")]
    [InlineData("/api/v2/supplies/work/1/requests")]
    [InlineData("/api/v2/supplies/work/1/use")]
    public void NewSupplyCommandsRequireOperationalShift(string path)
    {
        Assert.True(ShiftCommandAccess.IsBusinessCommand("POST",path));
        Assert.False(ShiftCommandAccess.IsBusinessCommand("GET",path));
    }

    [V3DatabaseFact]
    public async Task OutOfShiftStorekeeperCannotConfirmManualReturn()
    {
        await using var f=await Open();await ManualShift(f);var balance=await ReceiveFive(f);
        var requested=JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(new(Guid.NewGuid(),balance.BalanceId,1,"GOOD","Unused material returned"),Ct));
        var before=await f.Db.StockMovements.CountAsync();await f.Login("STOREKEEPER");
        f.Context!.Request!.Method="POST";f.Context!.Request.Path=$"/api/v2/supplies/returns/{requested.GetProperty("returnId").GetInt64()}/confirm";
        var error=await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.ConfirmReturn(requested.GetProperty("returnId").GetInt64(),new(Guid.NewGuid(),1,"GOOD"),Ct));
        Assert.Equal("ACTIVE_SHIFT_REQUIRED",error.Code);Assert.Equal(403,error.Status);
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());Assert.Equal(0,balance.Returned);
    }

    [V3DatabaseFact]
    public async Task StartedCleaningCanConfirmZeroUseAfterShiftButCannotRequestNewMaterials()
    {
        await using var f=await Open();var user=await ManualShift(f);var work=await ManualCleaning(f,user,"ASSIGNED");
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==work.RoomId);room.CurrentCleaningWorkId=work.WorkId;await f.Db.SaveChangesAsync();
        await f.Work.Act(work.WorkId,"accept",ExecutionAction(work),Ct);await f.Work.Act(work.WorkId,"start",ExecutionAction(work),Ct);
        var shift=await (from a in f.Db.WorkdayAssignments join s in f.Db.WorkdayShifts on a.ShiftId equals s.ShiftId where a.UserId==user&&a.Status=="WORKING" select new{a.WorkDate,s.EndMinute}).SingleAsync();
        f.Clock=new Clock(ShiftExpiryService.Boundary(shift.WorkDate,shift.EndMinute,"Asia/Ho_Chi_Minh").AddMinutes(1));await f.Login("HK_STAFF");
        Assert.True(await CleaningContinuationAccess.CanFinishExisting(f.Db,f.Actor,f.Clock,work.WorkId,f.Branch,Ct));
        var before=await f.Db.StockMovements.CountAsync();f.Context!.Request!.Method="POST";f.Context!.Request.Path=$"/api/v2/supplies/work/{work.WorkId}/use";
        await f.Supplies.RecordUse(work.WorkId,new(Guid.NewGuid(),[],"No material needed"),Ct);
        Assert.True(await CleaningContinuationAccess.CanFinishExisting(f.Db,f.Actor,f.Clock,work.WorkId,f.Branch,Ct));
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        f.Context!.Request.Path=$"/api/v2/supplies/work/{work.WorkId}/requests";
        var department=await f.Department();
        var error=await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RequestWorkMaterials(work.WorkId,new(Guid.NewGuid(),f.Warehouse,department,1,1,"Outside shift"),Ct));
        Assert.Equal("ACTIVE_SHIFT_REQUIRED",error.Code);
    }
}
