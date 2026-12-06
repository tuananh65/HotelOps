using System.Reflection;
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
    private static async Task<WorkItem> ManualCleaning(Fixture f,long user,string status="IN_PROGRESS")
    {
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==f.Db.Rooms.Where(x=>x.BranchId==f.Branch&&x.IsActive).Min(x=>x.RoomId));
        var now=f.Clock.GetUtcNow().UtcDateTime;
        var work=new WorkItem{BranchId=f.Branch,RoomId=room.RoomId,TurnoverNo=room.TurnoverNo,Kind="CLEANING",Status=status,
            WorkNo="V3USE-"+Guid.NewGuid().ToString("N"),Title="Actual material usage fixture",CreatedBy=user,CreatedAt=now};
        f.Db.WorkItems.Add(work);await f.Db.SaveChangesAsync();
        f.Db.WorkAssignments.Add(await DispatchRegressionFixture.WithCleaningProvenance(f.Db,new WorkAssignment{BranchId=f.Branch,WorkId=work.WorkId,AssigneeUserId=user,AssignedBy=user,
            AssignmentStatus="ACTIVE",AssignedAt=now,AcceptedAt=status=="ASSIGNED"?null:now}));
        await f.Db.SaveChangesAsync();return work;
    }

    private static async Task<StaffSupplyBalance> ReceiveFive(Fixture f)
    {
        var(issue,line)=await ManualIssue(f,5);await f.Login("HK_STAFF");
        var response=JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,5)]),Ct));
        var allocation=response.GetProperty("allocationId").GetInt64();
        return await f.Db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==allocation);
    }

    [V3DatabaseFact]
    public async Task GeneralRoomIssueBatchUsesExistingIncidentWorkflowWithoutObjectOrStock()
    {
        await using var f=await Open();var user=await ManualShift(f);var cleaning=await ManualCleaning(f,user);
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==cleaning.RoomId);
        var broken=await f.Db.ReferenceValues.FirstAsync(r=>r.Kind=="WORK_CATEGORY"&&r.Code=="ROOM_ISSUE_"+f.Branch+"_BROKEN"&&r.IsActive);
        var count=await f.Db.StockMovements.CountAsync();
        var input=new RoomIssueBatchRequest(f.Branch,room.RoomId,broken.ReferenceId,Convert.ToBase64String(room.RowVersion),Guid.NewGuid(),[new(null,null,1,true)],"Water leak from ceiling",CleaningWorkId:cleaning.WorkId);
        var first=JsonSerializer.SerializeToElement(await f.Work.CreateRoomIssueBatch(input,Ct));
        var retry=JsonSerializer.SerializeToElement(await f.Work.CreateRoomIssueBatch(input,Ct));
        Assert.Equal(first.GetRawText(),retry.GetRawText());
        var id=first.GetProperty("WorkIds")[0].GetInt64();var incident=await f.Db.WorkItems.SingleAsync(w=>w.WorkId==id);
        Assert.Equal("INCIDENT",incident.Kind);Assert.Null(incident.AssetId);Assert.Equal(room.RoomId,incident.RoomId);
        Assert.True(await f.Db.RoomBlocks.AnyAsync(b=>b.SourceWorkId==id&&b.ReleasedAt==null));
        Assert.Equal(count,await f.Db.StockMovements.CountAsync());
    }

    [V3DatabaseFact]
    public async Task ActualReceivedUseDeductsHoldingOnceWithoutWarehouseMovement()
    {
        await using var f=await Open();var user=await ManualShift(f);var balance=await ReceiveFive(f);var work=await ManualCleaning(f,user);
        Assert.False(await f.Db.SupplyConfigurations.AnyAsync(c=>c.BranchId==f.Branch&&c.IsActive&&c.IsCurrent&&c.SupplyGroup=="A"));
        var movements=await f.Db.StockMovements.CountAsync();var warehouse=await f.Db.StockBatches.Where(b=>b.WarehouseId==f.Warehouse&&b.ItemId==balance.ItemId).SumAsync(b=>b.WarehouseQuantity);
        var input=new RecordMaterialUseRequest(Guid.NewGuid(),[new(balance.BalanceId,2)],"Two actually used");
        await f.Supplies.RecordUse(work.WorkId,input,Ct);
        Assert.Equal(2,balance.Used);Assert.Equal(3,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
        Assert.Equal(2,await f.Db.StaffSupplyLedgers.Where(l=>l.WorkId==work.WorkId&&l.Kind=="USE").SumAsync(l=>l.Quantity));
        Assert.True(JsonSerializer.SerializeToElement(await f.Supplies.RecordUse(work.WorkId,input,Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordUse(work.WorkId,input with{Lines=[new(balance.BalanceId,1)]},Ct))).Code);
        Assert.Equal("WORK_MATERIALS_ALREADY_CONFIRMED",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordUse(work.WorkId,input with{OperationKey=Guid.NewGuid()},Ct))).Code);
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
        Assert.Equal(warehouse,await f.Db.StockBatches.Where(b=>b.WarehouseId==f.Warehouse&&b.ItemId==balance.ItemId).SumAsync(b=>b.WarehouseQuantity));
    }

    [V3DatabaseFact]
    public async Task CleaningMaterialAcceptanceWithNoConfiguredNormDoesNotCreateInitialAllocation()
    {
        await using var f=await Open();var user=await ManualShift(f);var work=await ManualCleaning(f,user,"ASSIGNED");
        Assert.False(await f.Db.SupplyConfigurations.AnyAsync(c=>c.BranchId==f.Branch&&c.IsActive&&c.IsCurrent&&c.SupplyGroup=="A"));
        var allocations=await f.Db.StaffSupplyAllocations.CountAsync();var movements=await f.Db.StockMovements.CountAsync();var ledgers=await f.Db.StaffSupplyLedgers.CountAsync();
        var method=typeof(StaffSupplyService).GetMethod("ConsumeForAcceptance",BindingFlags.NonPublic|BindingFlags.Instance)!;
        Assert.Equal("MANUAL_RECEIVED_HOLDINGS",await (Task<string>)method.Invoke(f.Supplies,[work.WorkId,Guid.NewGuid(),Ct])!);
        Assert.Equal("MANUAL_RECEIVED_HOLDINGS",await (Task<string>)method.Invoke(f.Supplies,[work.WorkId,Guid.NewGuid(),Ct])!);
        Assert.Equal(allocations,await f.Db.StaffSupplyAllocations.CountAsync());Assert.Equal(ledgers,await f.Db.StaffSupplyLedgers.CountAsync());Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
        Assert.Equal(1,await f.Db.AuditLogs.CountAsync(a=>a.EntityType=="WorkItem"&&a.EntityKey==work.WorkId.ToString()&&a.Action=="MANUAL_MATERIALS_ACCEPTED"));
    }

    [V3DatabaseFact]
    public async Task DamagedPartialReturnKeepsReadyWarehouseQuantityUnchanged()
    {
        await using var f=await Open();await ManualShift(f);var balance=await ReceiveFive(f);
        var ready=await f.Db.StockBatches.Where(b=>b.WarehouseId==f.Warehouse&&b.ItemId==balance.ItemId&&b.Status=="READY").SumAsync(b=>b.WarehouseQuantity);
        var request=JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(new(Guid.NewGuid(),balance.BalanceId,2,"DAMAGED","Packaging damaged"),Ct));var id=request.GetProperty("returnId").GetInt64();
        await f.Login("STOREKEEPER");
        Assert.Equal("RETURN_CONDITION_REQUIRES_REVIEW",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.ConfirmReturn(id,new(Guid.NewGuid(),2,"GOOD"),Ct))).Code);
        await f.Supplies.ConfirmReturn(id,new(Guid.NewGuid(),2,"DAMAGED"),Ct);
        Assert.Equal(2,balance.Returned);Assert.Equal(3,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
        Assert.Equal(ready,await f.Db.StockBatches.Where(b=>b.WarehouseId==f.Warehouse&&b.ItemId==balance.ItemId&&b.Status=="READY").SumAsync(b=>b.WarehouseQuantity));
        var returnedLine=await f.Db.StaffSupplyLedgers.Where(l=>l.BalanceId==balance.BalanceId&&l.Kind=="RETURN").Select(l=>l.DocumentLineId).SingleAsync();
        var returned=await f.Db.StockBatches.Where(b=>b.ReceiptLineId==returnedLine).ToArrayAsync();
        Assert.NotEmpty(returned);Assert.All(returned,b=>{Assert.Equal("QUARANTINED",b.Status);Assert.NotNull(b.OriginBatchId);});
        Assert.Equal(2,returned.Sum(b=>b.WarehouseQuantity));
    }

    [V3DatabaseFact]
    public async Task QuarantinedHeldBatchCannotBeUsedForCleaning()
    {
        await using var f=await Open();var user=await ManualShift(f);var balance=await ReceiveFive(f);var work=await ManualCleaning(f,user);
        var batches=await f.Db.StockBatches.Where(b=>f.Db.StaffBatchBalances.Any(h=>h.BatchId==b.BatchId&&h.BalanceId==balance.BalanceId)).ToArrayAsync();
        foreach(var batch in batches)batch.Status="QUARANTINED";await f.Db.SaveChangesAsync();
        var movements=await f.Db.StockMovements.CountAsync();
        Assert.Equal("STAFF_SUPPLIES_INSUFFICIENT",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordUse(work.WorkId,new(Guid.NewGuid(),[new(balance.BalanceId,1)]),Ct))).Code);
        Assert.Equal(0,balance.Used);Assert.Equal(5,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
    }

    [V3DatabaseFact]
    public async Task DifferentEmployeeCannotReceiveOrUseAnotherEmployeesMaterials()
    {
        await using var f=await Open();var user=await ManualShift(f);var(issue,line)=await ManualIssue(f,5);
        var before=await f.Db.StaffSupplyLedgers.CountAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,5)]),Ct))).Status);
        await f.Login("HK_STAFF");var response=JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,5)]),Ct));
        var allocation=response.GetProperty("allocationId").GetInt64();var balance=await f.Db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==allocation);var work=await ManualCleaning(f,user);
        await f.Login("STOREKEEPER");
        Assert.Equal("CURRENT_ASSIGNEE_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordUse(work.WorkId,new(Guid.NewGuid(),[new(balance.BalanceId,1)]),Ct))).Code);
        Assert.Equal(0,balance.Used);Assert.Equal(before+1,await f.Db.StaffSupplyLedgers.CountAsync());
    }
}
