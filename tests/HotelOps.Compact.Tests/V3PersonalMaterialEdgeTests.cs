using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task RetiredShiftTemplateStillAllowsOwnerToRecordPersonalUseAndReturnRemainderAtEnd()
    {
        await using var f=await Open();var user=await ManualShift(f);var balance=await ReceiveFive(f);
        var day=await f.Db.WorkdayAssignments.SingleAsync(a=>a.UserId==user&&a.Status=="WORKING");
        var shift=await f.Db.WorkdayShifts.SingleAsync(s=>s.ShiftId==day.ShiftId);
        shift.IsActive=false;await f.Db.SaveChangesAsync();
        var endDate=shift.EndMinute<=shift.StartMinute?day.WorkDate.AddDays(1):day.WorkDate;
        f.Clock=new Clock(ShiftExpiryService.Boundary(endDate,shift.EndMinute,"Asia/Ho_Chi_Minh").AddMinutes(1));
        await f.Login("HK_STAFF");
        var stock=await f.Db.StockMovements.Where(m=>m.WarehouseId==balance.WarehouseId&&m.ItemId==balance.ItemId).SumAsync(m=>m.SignedBaseQty);

        await f.Supplies.RecordPersonalUse(balance.BalanceId,new(Convert.ToBase64String(balance.RowVersion),Guid.NewGuid(),2,"Finish existing duty after template retirement"),Ct);
        Assert.Equal("WORKING",day.Status);Assert.Equal(2,balance.Used);Assert.Equal(3,SupplyMath.Remaining(balance));
        Assert.Equal(stock,await f.Db.StockMovements.Where(m=>m.WarehouseId==balance.WarehouseId&&m.ItemId==balance.ItemId).SumAsync(m=>m.SignedBaseQty));

        var workday=new WorkdayService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Atomic,f.Clock,f.Supplies),f.Supplies);
        var end=new ActionRequest(Convert.ToBase64String(day.RowVersion),Guid.NewGuid());
        await workday.Action(day.AssignmentId,"end",end,Ct);
        await workday.Action(day.AssignmentId,"end",end,Ct);
        Assert.False(shift.IsActive);Assert.Equal("ENDED",day.Status);Assert.NotNull(day.EndedAt);
        Assert.Equal(2,balance.Used);Assert.Equal(3,balance.Returned);Assert.Equal(0,SupplyMath.Remaining(balance));
        Assert.Equal("CLOSED",(await f.Db.StaffSupplyAllocations.SingleAsync(a=>a.AllocationId==balance.AllocationId)).Status);
        Assert.Equal(0,await f.Db.StaffBatchBalances.Where(b=>b.BalanceId==balance.BalanceId).SumAsync(b=>b.Quantity));
        Assert.Equal(stock+3,await f.Db.StockMovements.Where(m=>m.WarehouseId==balance.WarehouseId&&m.ItemId==balance.ItemId).SumAsync(m=>m.SignedBaseQty));
        Assert.Single(await f.Db.StaffSupplyLedgers.Where(l=>l.BalanceId==balance.BalanceId&&l.Kind=="RETURN").ToArrayAsync());
    }

    [PersonalKitDatabaseFact]
    public async Task ShiftEndReturnsRemainingReusableCustodyWithoutRelocatingOrReservingExecutedWriteOff()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,3,true);var user=request.CreatedBy;
        await f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        var held=await f.Db.ReusablePositions.SingleAsync(p=>p.BranchId==f.Branch&&p.UserId==user&&p.ItemId==line.ItemId&&p.Status=="STAFF_HOLDING");

        // Put the keeper on a real working duty before condition review and physical disposal.
        var keeper=await f.Login("STOREKEEPER");
        var shift=await (from s in f.Db.WorkdayShifts join r in f.Db.Roles on s.RoleId equals r.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&r.Code=="STOREKEEPER"
                &&f.Db.Memberships.Any(m=>m.UserId==keeper&&m.BranchId==f.Branch&&m.DepartmentId==s.DepartmentId&&m.Kind=="EMPLOYMENT"&&m.ValidTo==null)
            orderby s.StartMinute select s).FirstAsync();
        var dutyDate=await f.Db.WorkdayAssignments.Where(a=>a.UserId==user&&a.Status=="WORKING").Select(a=>a.WorkDate).SingleAsync();
        var date=dutyDate.AddDays(1);
        while(await f.Db.WorkdayAssignments.AnyAsync(a=>a.ShiftId==shift.ShiftId&&a.WorkDate==date&&a.UserId==keeper))date=date.AddDays(1);
        var now=ShiftExpiryService.Boundary(date,shift.StartMinute,"Asia/Ho_Chi_Minh").AddMinutes(1);
        f.Clock=new Clock(now);
        foreach(var old in await f.Db.WorkdayAssignments.Where(a=>a.UserId==keeper&&a.Status=="WORKING").ToArrayAsync()){old.Status="ENDED";old.EndedAt=now;}
        f.Db.WorkdayAssignments.Add(new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=keeper,WorkDate=date,Status="WORKING",StartedAt=now,CreatedBy=keeper,CreatedAt=now});
        await f.Db.SaveChangesAsync();await f.Login("STOREKEEPER");
        await WriteOffService(f).Move(held.PositionId,new(Convert.ToBase64String(held.RowVersion),Guid.NewGuid(),3,"DAMAGED",null,user,null,"Damage identified in personal custody"),Ct);
        var source=await f.Db.ReusablePositions.SingleAsync(p=>p.BranchId==f.Branch&&p.UserId==user&&p.ItemId==line.ItemId&&p.Status=="DAMAGED");
        var proposalKey=Guid.NewGuid();
        await WriteOffService(f).Propose(source.PositionId,new(Convert.ToBase64String(source.RowVersion),proposalKey,2,"Two damaged units require disposal"),Ct);
        var proposal=await f.Db.ReusableWriteOffs.SingleAsync(w=>w.OperationKey==proposalKey);
        await f.Login("OPERATION_MANAGER");
        await WriteOffService(f).Decide(proposal.WriteOffId,new(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),true,"Approve physical disposal"),Ct);
        await f.Login("STOREKEEPER");
        await WriteOffService(f).Confirm(proposal.WriteOffId,new(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),"Two damaged units physically disposed"),Ct);
        var disposal=await f.Db.ReusableMovements.AsNoTracking().SingleAsync(m=>m.OperationKey==proposalKey&&m.Kind=="WRITE_OFF");
        var writtenOff=await f.Db.ReusablePositions.SingleAsync(p=>p.PositionId==disposal.DestinationPositionId);
        var disposedQuantity=writtenOff.Quantity;var proposalVersion=proposal.RowVersion.ToArray();
        var remaining=source.Quantity;Assert.True(remaining>0);
        var warehouseBefore=await f.Db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==line.ItemId&&p.Status=="DAMAGED").SumAsync(p=>(decimal?)p.Quantity)??0;
        var stockBefore=await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==line.ItemId).SumAsync(m=>m.SignedBaseQty);

        await f.Login("HK_STAFF");
        var day=await f.Db.WorkdayAssignments.SingleAsync(a=>a.UserId==user&&a.Status=="WORKING");
        var workday=new WorkdayService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Atomic,f.Clock,f.Supplies),f.Supplies);
        var end=new ActionRequest(Convert.ToBase64String(day.RowVersion),Guid.NewGuid());
        await workday.Action(day.AssignmentId,"end",end,Ct);
        await workday.Action(day.AssignmentId,"end",end,Ct);
        Assert.Equal("ENDED",day.Status);Assert.Equal(0,source.Quantity);
        Assert.Equal(source.PositionId,proposal.PositionId);Assert.Equal("APPROVED",proposal.Status);Assert.Equal(proposalVersion,proposal.RowVersion);
        Assert.Equal(disposedQuantity,writtenOff.Quantity);Assert.Equal(user,writtenOff.UserId);Assert.Null(writtenOff.WarehouseId);
        Assert.Equal(warehouseBefore+remaining,await f.Db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==line.ItemId&&p.Status=="DAMAGED").SumAsync(p=>p.Quantity));
        Assert.Equal(stockBefore+remaining,await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==line.ItemId).SumAsync(m=>m.SignedBaseQty));
        var storedDisposal=await f.Db.ReusableMovements.AsNoTracking().SingleAsync(m=>m.ReusableMovementId==disposal.ReusableMovementId);
        Assert.Equal(JsonSerializer.Serialize(disposal),JsonSerializer.Serialize(storedDisposal));
        Assert.Single(await f.Db.ReusableMovements.Where(m=>m.OperationKey==proposalKey&&m.Kind=="WRITE_OFF").ToArrayAsync());

        await f.Login("STOREKEEPER");
        var history=JsonSerializer.SerializeToElement(await WriteOffService(f).WriteOffs(f.Branch,Ct)).EnumerateArray().Single(w=>w.GetProperty("WriteOffId").GetInt64()==proposal.WriteOffId);
        Assert.True(history.GetProperty("physicallyApplied").GetBoolean());Assert.False(history.GetProperty("canConfirm").GetBoolean());
        var positions=JsonSerializer.SerializeToElement(await WriteOffService(f).List(f.Branch,Ct)).GetProperty("positions").EnumerateArray();
        Assert.Equal(0,positions.Single(p=>p.GetProperty("ItemId").GetInt64()==line.ItemId&&p.GetProperty("Status").GetString()=="DAMAGED"
            &&p.GetProperty("WarehouseId").ValueKind==JsonValueKind.Number&&p.GetProperty("WarehouseId").GetInt64()==f.Warehouse).GetProperty("pendingWriteOff").GetDecimal());
    }
}
