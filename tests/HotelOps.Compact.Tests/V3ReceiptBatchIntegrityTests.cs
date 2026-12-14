using System.Data;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3ConcurrencyFact]
    public async Task ConcurrentEmployeeReceiptWithSameKeyCreditsHoldingExactlyOnce()
    {
        await using var db=RaceDb();
        Assert.Contains(db.Database.GetDbConnection().Database,new[]{"HotelOpsCompactV3Test2026120402","HotelOpsCompactDispatchTest20261206200802"});
        await using var setup=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
        var f=new Fixture(db,setup){Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync();
        var user=await f.Login("HK_STAFF");
        var shift=await (from s in db.WorkdayShifts join r in db.Roles on s.RoleId equals r.RoleId where s.BranchId==f.Branch&&s.IsActive&&r.Code=="HK_STAFF" orderby s.StartMinute select s).FirstAsync();
        var date=(await db.WorkdayAssignments.Where(a=>a.UserId==user).MaxAsync(a=>(DateOnly?)a.WorkDate)??new DateOnly(2026,12,8)).AddDays(1);
        if(date<new DateOnly(2026,12,8))date=new DateOnly(2026,12,8);
        var now=ShiftExpiryService.Boundary(date,shift.StartMinute,"Asia/Ho_Chi_Minh").AddMinutes(1);
        f.Clock=new Clock(now);
        foreach(var old in await db.WorkdayAssignments.Where(a=>a.UserId==user&&a.Status=="WORKING").ToArrayAsync()){old.Status="ENDED";old.EndedAt=now;}
        db.WorkdayAssignments.Add(await DispatchRegressionFixture.WithFloorDuty(db,new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=user,WorkDate=date,Status="WORKING",StartedAt=now,CreatedBy=user,CreatedAt=now}));
        await db.SaveChangesAsync();await f.Login("HK_STAFF");
        var(issue,line)=await ManualIssue(f,2);await f.Login("HK_STAFF");
        var movements=await db.StockMovements.CountAsync();
        var input=new ConfirmMaterialReceiptRequest(Guid.NewGuid(),[new(line.LineId,2)]);
        await setup.CommitAsync(Ct);
        using var ready=new CountdownEvent(2);
        var release=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var tasks=Enumerable.Range(0,2).Select(async _=>{
            await using var workerDb=RaceDb();await workerDb.Database.OpenConnectionAsync(Ct);
            await using var transaction=await workerDb.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
            var worker=new Fixture(workerDb,transaction){Branch=f.Branch,Warehouse=f.Warehouse,Actor=f.Actor,Clock=f.Clock};
            var session=((SqlConnection)workerDb.Database.GetDbConnection()).ServerProcessId;
            ready.Signal();await release.Task.WaitAsync(TimeSpan.FromSeconds(30));
            var result=JsonSerializer.SerializeToElement(await worker.Supplies.Receive(issue.DocumentId,input,Ct));
            await transaction.CommitAsync(Ct);
            return new{session,allocationId=result.GetProperty("allocationId").GetInt64(),alreadyApplied=result.GetProperty("alreadyApplied").GetBoolean()};
        }).ToArray();
        Assert.True(await Task.Run(()=>ready.Wait(TimeSpan.FromSeconds(30))));release.SetResult();
        var outcomes=await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(120));
        Console.WriteLine(JsonSerializer.Serialize(outcomes));
        Assert.Equal(2,outcomes.Select(o=>o.session).Distinct().Count());Assert.Single(outcomes,o=>o.alreadyApplied);Assert.Single(outcomes,o=>!o.alreadyApplied);
        Assert.Single(outcomes.Select(o=>o.allocationId).Distinct());db.ChangeTracker.Clear();
        var allocation=outcomes[0].allocationId;
        var balance=await db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==allocation&&b.ItemId==line.ItemId);
        Assert.Null(balance.ConfigurationId);Assert.Equal(0,balance.InitialIssued);Assert.Equal(2,balance.AdditionalIssued);
        Assert.Equal(2,await db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
        Assert.Equal(1,await db.StaffSupplyLedgers.CountAsync(l=>l.DocumentLineId==line.LineId&&l.Kind=="ADDITIONAL"));
        Assert.Equal(1,await db.AuditLogs.CountAsync(a=>a.EntityType=="MaterialReceipt"&&a.OperationKey==input.OperationKey));
        Assert.Equal(movements,await db.StockMovements.CountAsync());
    }

    [V3DatabaseFact]
    public async Task PartialReturnAcrossTwoActualReceiptBatchesPreservesOriginAndLedger()
    {
        await using var f=await Open();await ManualShift(f);
        var item=await (from b in f.Db.StockBatches join p in f.Db.ItemLifecycleProfiles on new{b.BranchId,b.ItemId} equals new{p.BranchId,p.ItemId}
            where b.WarehouseId==f.Warehouse&&b.Status=="READY"&&b.WarehouseQuantity>=5&&p.Classification=="CONSUMABLE"&&p.ExpiryPolicy=="NONE" orderby b.ItemId select b.ItemId).FirstAsync();
        var unit=await f.Db.InventoryItems.Where(i=>i.ItemId==item).Select(i=>i.BaseUnitId).SingleAsync();
        var keeper=await f.Login("STOREKEEPER");var now=f.Clock.GetUtcNow().UtcDateTime;var date=new DateOnly(2026,12,8);
        var shifts=await (from s in f.Db.WorkdayShifts join r in f.Db.Roles on s.RoleId equals r.RoleId where s.BranchId==f.Branch&&s.IsActive&&r.Code=="STOREKEEPER" select s).ToArrayAsync();
        var shift=shifts.First(s=>ShiftCommandAccess.Covers(date,s.StartMinute,s.EndMinute,"Asia/Ho_Chi_Minh",now));
        foreach(var old in await f.Db.WorkdayAssignments.Where(a=>a.UserId==keeper&&a.Status=="WORKING").ToArrayAsync()){old.Status="ENDED";old.EndedAt=now;}
        f.Db.WorkdayAssignments.Add(new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=keeper,WorkDate=date,Status="WORKING",StartedAt=now,CreatedBy=keeper,CreatedAt=now});await f.Db.SaveChangesAsync();
        async Task<StockBatch> Receipt(decimal quantity,int year){
            var created=(ResourceDto)await f.Documents.Create(new(f.Branch,"RECEIPT",null,null,f.Warehouse,null,null,"Two-origin test supplier","Actual physical batch receipt",null),Ct);
            var document=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(created.Fields["documentId"]));
            document.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync();
            await f.Documents.Line(document.DocumentId,null,new(Convert.ToBase64String(document.RowVersion),item,unit,quantity,null,null),Ct);
            await f.Documents.Act(document.DocumentId,"post",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct);
            var batch=await f.Db.StockBatches.SingleAsync(b=>f.Db.InventoryDocumentLines.Any(l=>l.DocumentId==document.DocumentId&&l.LineId==b.ReceiptLineId));
            var lifecycle=new InventoryLifecycleService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new LowStockService(f.Db,f.Notifications,f.Clock));
            // Verified supplier dates deliberately precede baseline FIFO origins. These
            // are genuine receipt documents; no direct quantities or holdings are seeded.
            await lifecycle.VerifyBatch(batch.BatchId,new(Convert.ToBase64String(batch.RowVersion),"V3-ORIGIN-"+year,new DateTime(year,1,1),null,"READY","Verified supplier metadata for FIFO origin test"),Ct);
            return batch;
        }
        var first=await Receipt(2,2001);var second=await Receipt(3,2002);
        await f.Login("HK_STAFF");var(issue,line)=await ManualIssue(f,5);Assert.Equal(item,line.ItemId);
        await f.Login("HK_STAFF");var accepted=JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,5)]),Ct));
        var allocation=accepted.GetProperty("allocationId").GetInt64();var balance=await f.Db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==allocation&&b.ItemId==item);
        var held=await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).OrderBy(h=>h.BatchId).ToArrayAsync();
        Assert.Equal(new[]{first.BatchId,second.BatchId},held.Select(h=>h.BatchId));Assert.Equal(new[]{2m,3m},held.Select(h=>h.Quantity));
        var before=await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty);
        var request=JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(new(Guid.NewGuid(),balance.BalanceId,4,"GOOD","Four unused units across two receipts"),Ct));
        await f.Login("STOREKEEPER");var input=new ConfirmMaterialReturnRequest(Guid.NewGuid(),4,"GOOD");
        await f.Supplies.ConfirmReturn(request.GetProperty("returnId").GetInt64(),input,Ct);
        Assert.Equal(4,balance.Returned);Assert.Equal(0,held[0].Quantity);Assert.Equal(1,held[1].Quantity);
        Assert.Equal(2,first.WarehouseQuantity);Assert.Equal(2,second.WarehouseQuantity);
        var returnLine=await f.Db.StaffSupplyLedgers.Where(l=>l.BalanceId==balance.BalanceId&&l.Kind=="RETURN").Select(l=>l.DocumentLineId).SingleAsync();
        var entries=await (from e in f.Db.StockBatchEntries join m in f.Db.StockMovements on e.MovementId equals m.MovementId where m.LineId==returnLine orderby e.BatchId select e).ToArrayAsync();
        Assert.Equal(new[]{first.BatchId,second.BatchId},entries.Select(e=>e.BatchId));Assert.Equal(new[]{2m,2m},entries.Select(e=>e.Quantity));
        await f.Supplies.ConfirmReturn(request.GetProperty("returnId").GetInt64(),input,Ct);
        var ledger=await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty);
        Assert.Equal(before+4,ledger);Assert.Equal(ledger,await f.Db.StockBatches.Where(b=>b.WarehouseId==f.Warehouse&&b.ItemId==item).SumAsync(b=>b.WarehouseQuantity));
        Assert.Equal(1,await f.Db.StaffSupplyLedgers.CountAsync(l=>l.BalanceId==balance.BalanceId&&l.Kind=="RETURN"));
    }
}
