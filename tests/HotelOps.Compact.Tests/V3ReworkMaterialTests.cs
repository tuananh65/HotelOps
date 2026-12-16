using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public Task ReworkActualUseIsSeparateFromParentAndRetrySafe()=>ExecuteReworkActualUse(false);

    [V3DatabaseFact]
    public Task StartedReworkCanRecordActualUseAfterShiftAndBeIndependentlyInspected()=>ExecuteReworkActualUse(true);

    private static async Task ExecuteReworkActualUse(bool afterShift)
    {
        await using var f=await Open();using var storage=new ExecutionEvidence();
        var user=await ManualShift(f);var balance=await ReceiveFive(f);
        var parent=await ManualCleaning(f,user,"ASSIGNED");
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==parent.RoomId);
        room.CurrentCleaningWorkId=parent.WorkId;await f.Db.SaveChangesAsync();
        var stock=await f.Db.StockMovements.CountAsync();var allocations=await f.Db.StaffSupplyAllocations.CountAsync();
        var services=storage.Services(f);
        await services.Work.Act(parent.WorkId,"accept",ExecutionAction(parent),Ct);
        await services.Work.Act(parent.WorkId,"start",ExecutionAction(parent),Ct);
        await f.Supplies.RecordUse(parent.WorkId,new(Guid.NewGuid(),[new(balance.BalanceId,2)],"Actual first cleaning"),Ct);
        await services.Work.Act(parent.WorkId,"complete",await ExecutionCompletion(f,services.Work,parent,[await ExecutionPhoto(f,services.Evidence,parent)]),Ct);
        var inspector=await f.Login("HOUSEKEEPING_SUPERVISOR");
        await f.Work.PaperInspection(parent.WorkId,new(Convert.ToBase64String(parent.RowVersion),Guid.NewGuid(),"FAIL","Cleaning requires another treatment"),Ct);
        Assert.Equal("REWORK_REQUIRED",parent.Status);

        // Existing assigned REWORK is the fixture boundary; execution and both inspection decisions use real services.
        var now=f.Clock.GetUtcNow().UtcDateTime.AddMinutes(1);f.Clock=new Clock(now);
        var rework=new WorkItem{BranchId=f.Branch,RoomId=parent.RoomId,TurnoverNo=parent.TurnoverNo,ParentWorkId=parent.WorkId,
            Kind="REWORK",Status="PENDING_ACCEPTANCE",WorkNo="V3REWORK-"+Guid.NewGuid().ToString("N"),Title="Actual rework material test",CreatedBy=inspector,CreatedAt=now};
        f.Db.WorkItems.Add(rework);await f.Db.SaveChangesAsync();
        f.Db.WorkAssignments.Add(await DispatchRegressionFixture.WithCleaningProvenance(f.Db,new WorkAssignment{BranchId=f.Branch,WorkId=rework.WorkId,AssigneeUserId=user,AssignedBy=inspector,
            AssignmentStatus="ACTIVE",AssignedAt=now}));await f.Db.SaveChangesAsync();
        await f.Login("HK_STAFF");services=storage.Services(f);
        await services.Work.Act(rework.WorkId,"accept",ExecutionAction(rework),Ct);
        await services.Work.Act(rework.WorkId,"start",ExecutionAction(rework),Ct);
        Assert.Equal(2,balance.Used);Assert.Equal(allocations,await f.Db.StaffSupplyAllocations.CountAsync());
        var materials=JsonSerializer.SerializeToElement(await f.Supplies.WorkMaterials(rework.WorkId,Ct));
        Assert.Empty(materials.GetProperty("requirements").EnumerateArray());
        Assert.False(materials.GetProperty("confirmed").GetBoolean());
        await f.Login("STOREKEEPER");
        Assert.Equal("CURRENT_ASSIGNEE_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordUse(rework.WorkId,new(Guid.NewGuid(),[new(balance.BalanceId,1)]),Ct))).Code);
        if(afterShift){
            var shift=await (from a in f.Db.WorkdayAssignments join s in f.Db.WorkdayShifts on a.ShiftId equals s.ShiftId
                where a.UserId==user&&a.Status=="WORKING" select new{a.WorkDate,s.EndMinute}).SingleAsync();
            f.Clock=new Clock(ShiftExpiryService.Boundary(shift.WorkDate,shift.EndMinute,"Asia/Ho_Chi_Minh").AddMinutes(1));
        }
        await f.Login("HK_STAFF");services=storage.Services(f);
        if(afterShift)Assert.True(await CleaningContinuationAccess.CanFinishExisting(f.Db,f.Actor,f.Clock,rework.WorkId,f.Branch,Ct));
        f.Context!.Request.Method="POST";f.Context.Request.Path=$"/api/v2/supplies/work/{rework.WorkId}/use";
        var usage=new RecordMaterialUseRequest(Guid.NewGuid(),[new(balance.BalanceId,1)],"Actual extra cleaning material");
        await f.Supplies.RecordUse(rework.WorkId,usage,Ct);
        var retry=JsonSerializer.SerializeToElement(await f.Supplies.RecordUse(rework.WorkId,usage,Ct));
        Assert.True(retry.GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(3,balance.Used);
        Assert.Equal(2,await f.Db.StaffSupplyLedgers.Where(l=>l.WorkId==parent.WorkId&&l.Kind=="USE").SumAsync(l=>l.Quantity));
        Assert.Equal(1,await f.Db.StaffSupplyLedgers.Where(l=>l.WorkId==rework.WorkId&&l.Kind=="USE").SumAsync(l=>l.Quantity));
        Assert.Equal(2,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
        f.Context.Request.Path=$"/api/v2/work/{rework.WorkId}/actions/complete";
        var completion=await ExecutionCompletion(f,services.Work,rework,[await ExecutionPhoto(f,services.Evidence,rework)]);
        await services.Work.Act(rework.WorkId,"complete",completion,Ct);
        await services.Work.Act(rework.WorkId,"complete",completion,Ct);
        Assert.Equal("PENDING_REINSPECTION",rework.Status);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        await f.Work.PaperInspection(parent.WorkId,new(Convert.ToBase64String(parent.RowVersion),Guid.NewGuid(),"PASS","Independent reinspection passed"),Ct);
        Assert.Equal("COMPLETED",parent.Status);Assert.Equal("COMPLETED",rework.Status);
        Assert.False(await f.Db.InspectionFindings.AnyAsync(i=>i.Status=="OPEN"&&f.Db.WorkItems.Any(w=>w.WorkId==i.InspectionWorkId&&w.ParentWorkId==parent.WorkId)));
        Assert.Equal(3,balance.Used);Assert.Equal(stock,await f.Db.StockMovements.CountAsync());
    }
}
