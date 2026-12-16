using System.Reflection;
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
public sealed class AutomaticReusableReturnDatabaseTests
{
    [AutomaticShiftDatabaseFact]
    public async Task ReturnsCleanDirtyDamagedAndPendingApprovalWithoutSweepingNewerCustody()
    {
        // Historical test identity retained. Owner-approved 14/12 lifecycle supersedes
        // automatic kits/norm consumption; the exact NormSql guard remains in the fixture.
        await V3IntegrationTests.NormConditionedReturns();
    }
}

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task V3ManualReusableReturnsSegregateConditionsReservePendingDisposalAndKeepNewReceipts()
    {
        await using var f=await Open();await AssertConditionedManualReturn(f);
    }
    private static async Task AssertConditionedManualReturn(Fixture f)
    {
        var user=await ManualShift(f);var(issue,line)=await ManualIssue(f,6,true);
        await f.Login("HK_STAFF");await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,6)]),Ct);
        var held=await f.Db.ReusablePositions.SingleAsync(p=>p.BranchId==f.Branch&&p.UserId==user&&p.ItemId==line.ItemId&&p.Status=="STAFF_HOLDING");
        var accountingType=typeof(StaffSupplyService).Assembly.GetType("HotelOps.Api.Compact.Services.ReusableAccounting")!;
        var accounting=Activator.CreateInstance(accountingType,f.Db,f.Clock)!;
        async Task<ReusablePosition> Position(string status,long? warehouse,long? owner)=>await (Task<ReusablePosition>)accountingType.GetMethod("Position",BindingFlags.Instance|BindingFlags.NonPublic)!
            .Invoke(accounting,[f.Branch,line.ItemId,status,warehouse,owner,null,Ct])!;
        var dirty=await Position("DIRTY",null,user);var damaged=await Position("DAMAGED",null,user);
        async Task ChangeCondition(ReusablePosition destination,decimal quantity)=>await (Task)accountingType.GetMethod("Move",BindingFlags.Instance|BindingFlags.NonPublic)!
            .Invoke(accounting,[held,destination,quantity,user,Guid.NewGuid(),"MOVE","Actual condition identified in staff custody",Ct,null,null,true,null,null])!;
        await ChangeCondition(dirty,1);await ChangeCondition(damaged,2);
        // Historical pending proposal is retained in the original custody; it cannot be swept by a return.
        var keeper=await f.Login("STOREKEEPER");
        var proposal=new ReusableWriteOff{BranchId=f.Branch,PositionId=damaged.PositionId,Quantity=1,Reason="Pending physical disposal review",CreatedBy=keeper,CreatedAt=f.Clock.GetUtcNow().UtcDateTime,OperationKey=Guid.NewGuid()};
        f.Db.ReusableWriteOffs.Add(proposal);await f.Db.SaveChangesAsync();var proposalVersion=proposal.RowVersion.ToArray();
        await f.Login("HK_STAFF");
        async Task<long> Request(ReusablePosition position,decimal quantity,string condition)=>JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(new(Guid.NewGuid(),0,quantity,condition,"Unused or damaged custody returned",position.PositionId,f.Warehouse),Ct)).GetProperty("returnId").GetInt64();
        var goodId=await Request(held,1,"GOOD");var dirtyId=await Request(dirty,1,"DIRTY");var damagedId=await Request(damaged,2,"DAMAGED");
        var newer=await ManualIssue(f,2,true);await f.Login("HK_STAFF");await f.Supplies.Receive(newer.Issue.DocumentId,new(Guid.NewGuid(),[new(newer.Line.LineId,2)]),Ct);
        var goodBefore=await Position("READY",f.Warehouse,null);var readyQuantity=goodBefore.Quantity;
        var dirtyDestination=await Position("DIRTY",f.Warehouse,null);var dirtyBefore=dirtyDestination.Quantity;
        var damagedDestination=await Position("DAMAGED",f.Warehouse,null);var damagedBefore=damagedDestination.Quantity;
        await f.Login("STOREKEEPER");var stock=await f.Db.StockMovements.CountAsync();
        Assert.Equal("REUSABLE_AVAILABLE_INSUFFICIENT",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.ConfirmReturn(damagedId,new(Guid.NewGuid(),2,"DAMAGED"),Ct))).Code);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(2,damaged.Quantity);
        var confirmations=new[]{(goodId,new ConfirmMaterialReturnRequest(Guid.NewGuid(),1,"GOOD")),(dirtyId,new ConfirmMaterialReturnRequest(Guid.NewGuid(),1,"DIRTY")),(damagedId,new ConfirmMaterialReturnRequest(Guid.NewGuid(),1,"DAMAGED"))};
        foreach(var(id,input)in confirmations){await f.Supplies.ConfirmReturn(id,input,Ct);await f.Supplies.ConfirmReturn(id,input,Ct);}
        Assert.Equal(4,held.Quantity);Assert.Equal(0,dirty.Quantity);Assert.Equal(1,damaged.Quantity);
        Assert.Equal(readyQuantity+1,goodBefore.Quantity);Assert.Equal(dirtyBefore+1,dirtyDestination.Quantity);Assert.Equal(damagedBefore+1,damagedDestination.Quantity);
        Assert.Equal(stock+3,await f.Db.StockMovements.CountAsync());Assert.Equal("PENDING",proposal.Status);Assert.Equal(damaged.PositionId,proposal.PositionId);Assert.Equal(proposalVersion,proposal.RowVersion);
    }
}
