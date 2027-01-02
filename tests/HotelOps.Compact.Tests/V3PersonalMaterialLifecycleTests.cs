using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task PersonalUsageDeductsCustodyOnceWithoutWorkOrAnotherWarehouseIssue()
    {
        await using var f=await Open();await ManualShift(f);var balance=await ReceiveFive(f);
        var movements=await f.Db.StockMovements.CountAsync();
        var input=new PersonalMaterialUseRequest(Convert.ToBase64String(balance.RowVersion),Guid.NewGuid(),2,"Đã dùng trong ca");
        await f.Supplies.RecordPersonalUse(balance.BalanceId,input,Ct);
        Assert.Equal(2,balance.Used);Assert.Equal(3,SupplyMath.Remaining(balance));
        Assert.Equal(3,await f.Db.StaffBatchBalances.Where(b=>b.BalanceId==balance.BalanceId).SumAsync(b=>b.Quantity));
        var ledger=await f.Db.StaffSupplyLedgers.SingleAsync(l=>l.BalanceId==balance.BalanceId&&l.Kind=="USE");
        Assert.Null(ledger.WorkId);Assert.Null(ledger.ReservationId);
        Assert.True(JsonSerializer.SerializeToElement(await f.Supplies.RecordPersonalUse(balance.BalanceId,input,Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordPersonalUse(balance.BalanceId,input with{Quantity=1},Ct))).Code);
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
        var tooMuch=input with{RowVersion=Convert.ToBase64String(balance.RowVersion),OperationKey=Guid.NewGuid(),Quantity=4};
        Assert.Equal("STAFF_SUPPLIES_INSUFFICIENT",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordPersonalUse(balance.BalanceId,tooMuch,Ct))).Code);
        Assert.Equal(2,balance.Used);
    }

    [V3DatabaseFact]
    public async Task PersonalUsageRejectsOtherOwnerAndEndedShift()
    {
        await using var f=await Open();var user=await ManualShift(f);var balance=await ReceiveFive(f);
        var input=new PersonalMaterialUseRequest(Convert.ToBase64String(balance.RowVersion),Guid.NewGuid(),1);
        await f.Login("STOREKEEPER");
        await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordPersonalUse(balance.BalanceId,input,Ct));
        await f.Login("HK_STAFF");
        var day=await f.Db.WorkdayAssignments.SingleAsync(a=>a.UserId==user&&a.Status=="WORKING");
        day.Status="ENDED";day.EndedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync();
        Assert.Equal("ACTIVE_SHIFT_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordPersonalUse(balance.BalanceId,input,Ct))).Code);
        Assert.Equal(0,balance.Used);
    }

    [V3DatabaseFact]
    public async Task PersonalUsageRejectsExpiredBatchAndStaleBalance()
    {
        await using var f=await Open();await ManualShift(f);var balance=await ReceiveFive(f);
        var stale=new PersonalMaterialUseRequest(Convert.ToBase64String(balance.RowVersion),Guid.NewGuid(),1);
        await f.Supplies.RecordPersonalUse(balance.BalanceId,stale,Ct);
        await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordPersonalUse(balance.BalanceId,stale with{OperationKey=Guid.NewGuid()},Ct));
        foreach(var batch in await f.Db.StockBatches.Where(b=>f.Db.StaffBatchBalances.Any(h=>h.BalanceId==balance.BalanceId&&h.BatchId==b.BatchId)).ToArrayAsync())batch.Status="QUARANTINED";
        await f.Db.SaveChangesAsync();
        Assert.Equal("STAFF_SUPPLIES_INSUFFICIENT",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordPersonalUse(balance.BalanceId,
            new(Convert.ToBase64String(balance.RowVersion),Guid.NewGuid(),1),Ct))).Code);
        Assert.Equal(1,balance.Used);
    }

    [V3DatabaseFact]
    public async Task ManualShiftEndReturnsUnusedRemainderOnceAndClosesPendingReturns()
    {
        await using var f=await Open();var user=await ManualShift(f);var balance=await ReceiveFive(f);
        await f.Supplies.RecordPersonalUse(balance.BalanceId,new(Convert.ToBase64String(balance.RowVersion),Guid.NewGuid(),2),Ct);
        var requested=JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(new(Guid.NewGuid(),balance.BalanceId,1,"GOOD","Còn dư"),Ct));
        var returnId=requested.GetProperty("returnId").GetInt64();
        var stock=await f.Db.StockMovements.Where(m=>m.WarehouseId==balance.WarehouseId&&m.ItemId==balance.ItemId).SumAsync(m=>m.SignedBaseQty);
        var day=await f.Db.WorkdayAssignments.SingleAsync(a=>a.UserId==user&&a.Status=="WORKING");
        var workday=new WorkdayService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Atomic,f.Clock,f.Supplies),f.Supplies);
        var end=new ActionRequest(Convert.ToBase64String(day.RowVersion),Guid.NewGuid());
        await workday.Action(day.AssignmentId,"end",end,Ct);await workday.Action(day.AssignmentId,"end",end,Ct);
        Assert.Equal("ENDED",day.Status);Assert.Equal(2,balance.Used);Assert.Equal(3,balance.Returned);
        Assert.Equal(0,SupplyMath.Remaining(balance));
        Assert.Equal("CLOSED",(await f.Db.StaffSupplyAllocations.SingleAsync(a=>a.AllocationId==balance.AllocationId)).Status);
        Assert.Equal(stock+3,await f.Db.StockMovements.Where(m=>m.WarehouseId==balance.WarehouseId&&m.ItemId==balance.ItemId).SumAsync(m=>m.SignedBaseQty));
        Assert.Equal(0,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
        await f.Login("STOREKEEPER");
        var rows=JsonSerializer.SerializeToElement(await f.Supplies.Returns(f.Branch,Ct));
        var returned=rows.EnumerateArray().Single(r=>r.GetProperty("returnId").GetInt64()==returnId);
        Assert.False(returned.GetProperty("canConfirm").GetBoolean());
        Assert.NotEqual(default,returned.GetProperty("createdAt").GetDateTime());
        Assert.Equal("RETURN_EXCEEDS_AVAILABLE",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.ConfirmReturn(returnId,new(Guid.NewGuid(),1,"GOOD"),Ct))).Code);
    }

    [PersonalKitDatabaseFact]
    public async Task ManualShiftEndReturnsAllUnusedReusableCustodyToWarehouse()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,1,true);var user=request.CreatedBy;
        await f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        await f.Login("HK_STAFF");
        var source=await f.Db.ReusablePositions.SingleAsync(p=>p.BranchId==f.Branch&&p.UserId==user&&p.ItemId==line.ItemId&&p.Status=="STAFF_HOLDING");
        var returning=source.Quantity;
        var before=await f.Db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==line.ItemId&&p.Status=="READY").SumAsync(p=>(decimal?)p.Quantity)??0;
        var day=await f.Db.WorkdayAssignments.SingleAsync(a=>a.UserId==user&&a.Status=="WORKING");
        var service=new WorkdayService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Atomic,f.Clock,f.Supplies),f.Supplies);
        await service.Action(day.AssignmentId,"end",new(Convert.ToBase64String(day.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal(0,source.Quantity);
        Assert.Equal(before+returning,await f.Db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==line.ItemId&&p.Status=="READY").SumAsync(p=>p.Quantity));
    }
}
