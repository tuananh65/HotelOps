using System.Text.Json;
using HotelOps.Api.Compact.Entities;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task ToolBalanceCountsOnlyConfirmedReturnsAndKeepsTheFinalZero()
    {
        await using var f=await Open();
        var user=await ManualShift(f);
        var (issue,line)=await ManualIssue(f,1,true);
        await f.Login("HK_STAFF");
        await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,1)]),Ct);
        var tools=(await f.Supplies.List(f.Branch,user,Ct)).SelectMany(a=>a.ReusableItems!);
        var mop=Assert.Single(tools,p=>p.ItemId==line.ItemId&&p.Status=="STAFF_HOLDING");
        var request=await f.Supplies.RequestReturn(new(Guid.NewGuid(),0,1,"GOOD","Trả cây lau nhà",mop.PositionId,f.Warehouse),Ct);
        var id=JsonSerializer.SerializeToElement(request).GetProperty("returnId").GetInt64();
        var pending=(await f.Supplies.List(f.Branch,user,Ct)).SelectMany(a=>a.ReusableItems!);
        Assert.Equal(mop,Assert.Single(pending,p=>p.PositionId==mop.PositionId));
        await f.Login("STOREKEEPER");
        await f.Supplies.ConfirmReturn(id,new(Guid.NewGuid(),1,"GOOD"),Ct);
        await f.Login("HK_STAFF");
        var confirmed=(await f.Supplies.List(f.Branch,user,Ct)).SelectMany(a=>a.ReusableItems!);
        Assert.Equal(mop with{Quantity=0,Returned=1},Assert.Single(confirmed,p=>p.PositionId==mop.PositionId));
    }

    [V3DatabaseFact]
    public async Task ReusableCustodyAppearsOnceAcrossTwoManuallyReceivedShiftAllocations()
    {
        await using var f=await Open();var user=await ManualShift(f);
        async Task<long> Receive(decimal quantity){
            var(issue,line)=await ManualIssue(f,quantity,true);await f.Login("HK_STAFF");
            var receipt=JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,quantity)]),Ct));
            return receipt.GetProperty("allocationId").GetInt64();
        }
        var first=await Receive(2);
        var old=await f.Db.WorkdayAssignments.SingleAsync(a=>a.UserId==user&&a.Status=="WORKING");
        var now=f.Clock.GetUtcNow().UtcDateTime.AddDays(1);
        old.Status="ENDED";old.EndedAt=now.AddDays(-1).AddHours(1);
        f.Db.WorkdayAssignments.Add(await DispatchRegressionFixture.WithFloorDuty(f.Db,new WorkdayAssignment{ShiftId=old.ShiftId,UserId=user,WorkDate=old.WorkDate.AddDays(1),Status="WORKING",StartedAt=now,CreatedBy=user,CreatedAt=now}));
        await f.Db.SaveChangesAsync();f.Clock=new Clock(now);await f.Login("HK_STAFF");
        var second=await Receive(3);Assert.NotEqual(first,second);
        var movements=await f.Db.ReusableMovements.CountAsync();var stock=await f.Db.StockMovements.CountAsync();
        var positions=await f.Db.ReusablePositions.AsNoTracking().Where(p=>p.BranchId==f.Branch&&p.UserId==user&&p.Quantity>0&&
            (p.Status=="STAFF_HOLDING"||p.Status=="DIRTY"||p.Status=="DAMAGED")).OrderBy(p=>p.PositionId).ToArrayAsync();
        Assert.NotEmpty(positions);
        var rows=await f.Supplies.List(f.Branch,user,Ct);
        Assert.Empty(rows.Single(a=>a.AllocationId==first).ReusableItems!);
        var visible=rows.SelectMany(a=>a.ReusableItems!).OrderBy(p=>p.PositionId).ToArray();
        Assert.Equal(positions.Select(p=>p.PositionId),visible.Select(p=>p.PositionId));
        Assert.Equal(positions.Sum(p=>p.Quantity),visible.Sum(p=>p.Quantity));
        var mop=Assert.Single(visible,p=>p.Code=="CL-MOP"&&p.Status=="STAFF_HOLDING");
        Assert.Equal(0,mop.InitialIssued);
        Assert.Equal(3,mop.AdditionalIssued);
        Assert.Equal(5,mop.Quantity);
        Assert.Equal(positions.Length,rows.Single(a=>a.AllocationId==second).ReusableItems!.Count);
        Assert.Equal(2,await f.Db.StaffSupplyAllocations.CountAsync(a=>a.AllocationId==first||a.AllocationId==second));
        Assert.False(await f.Db.StaffSupplyBalances.AnyAsync(b=>b.AllocationId==first||b.AllocationId==second));
        Assert.Equal(movements,await f.Db.ReusableMovements.CountAsync());Assert.Equal(stock,await f.Db.StockMovements.CountAsync());
    }
}
