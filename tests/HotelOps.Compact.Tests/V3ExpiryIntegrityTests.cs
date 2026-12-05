using System.Text.Json;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task ExpiredHeldBatchCannotBeConsumedAndPartialReturnRemainsExpired()
    {
        await using var f=await Open();var user=await ManualShift(f);var balance=await ReceiveFive(f);
        var work=await ManualCleaning(f,user);
        var batches=await f.Db.StockBatches.Where(b=>f.Db.StaffBatchBalances.Any(h=>h.BatchId==b.BatchId&&h.BalanceId==balance.BalanceId)).ToArrayAsync();
        foreach(var batch in batches)batch.ExpiresOn=DateOnly.FromDateTime(f.Clock.GetUtcNow().UtcDateTime.AddDays(-1));
        await f.Db.SaveChangesAsync();
        var movementCount=await f.Db.StockMovements.CountAsync();
        var stockBefore=await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==balance.ItemId).SumAsync(m=>m.SignedBaseQty);
        Assert.Equal("STAFF_SUPPLIES_INSUFFICIENT",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RecordUse(work.WorkId,new(Guid.NewGuid(),[new(balance.BalanceId,1)]),Ct))).Code);
        Assert.Equal(0,balance.Used);Assert.Equal(movementCount,await f.Db.StockMovements.CountAsync());
        var requested=JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(new(Guid.NewGuid(),balance.BalanceId,2,"EXPIRED","Expired material physically returned"),Ct));
        await f.Login("STOREKEEPER");
        await f.Supplies.ConfirmReturn(requested.GetProperty("returnId").GetInt64(),new(Guid.NewGuid(),2,"EXPIRED"),Ct);
        Assert.Equal(2,balance.Returned);
        Assert.Equal(3,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
        var line=await f.Db.StaffSupplyLedgers.Where(l=>l.BalanceId==balance.BalanceId&&l.Kind=="RETURN").Select(l=>l.DocumentLineId).SingleAsync();
        var recovered=await f.Db.StockBatches.Where(b=>b.ReceiptLineId==line).ToArrayAsync();
        Assert.NotEmpty(recovered);Assert.Equal(2,recovered.Sum(b=>b.WarehouseQuantity));
        Assert.All(recovered,b=>{Assert.Equal("EXPIRED",b.Status);Assert.NotNull(b.OriginBatchId);});
        var ledger=await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==balance.ItemId).SumAsync(m=>m.SignedBaseQty);
        Assert.Equal(stockBefore+2,ledger);
        Assert.Equal(ledger,await f.Db.StockBatches.Where(b=>b.WarehouseId==f.Warehouse&&b.ItemId==balance.ItemId).SumAsync(b=>b.WarehouseQuantity));
        Assert.False(await f.Db.StaffBatchBalances.AnyAsync(h=>h.BalanceId==balance.BalanceId&&h.Quantity<0));
    }

    [V3DatabaseFact]
    public async Task ExpiredWarehouseBatchesCannotBeIssuedDespitePositivePhysicalStock()
    {
        await using var f=await Open();await ManualShift(f);
        var item=await (from b in f.Db.StockBatches join p in f.Db.ItemLifecycleProfiles on new{b.BranchId,b.ItemId} equals new{p.BranchId,p.ItemId}
            where b.WarehouseId==f.Warehouse&&b.Status=="READY"&&b.WarehouseQuantity>=1&&p.Classification=="CONSUMABLE"&&p.ExpiryPolicy=="NONE"
            orderby b.ItemId select b.ItemId).FirstAsync();
        var batches=await f.Db.StockBatches.Where(b=>b.WarehouseId==f.Warehouse&&b.ItemId==item).ToArrayAsync();
        foreach(var batch in batches)batch.ExpiresOn=DateOnly.FromDateTime(f.Clock.GetUtcNow().UtcDateTime.AddDays(-1));
        await f.Db.SaveChangesAsync();
        var movements=await f.Db.StockMovements.CountAsync();
        Assert.True(await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty)>0);
        // Atomic joins this fixture's outer transaction. The owning transaction must roll
        // back a failed command, just as Atomic does when it owns the production transaction.
        // This test proves the expiry guard; it is not a standalone HTTP rollback test.
        var transaction=f.Db.Database.CurrentTransaction!;
        await transaction.CreateSavepointAsync("BeforeExpiredIssue",Ct);
        Assert.Equal("BATCH_AVAILABLE_INSUFFICIENT",(await Assert.ThrowsAsync<ApiException>(()=>ManualIssue(f,1))).Code);
        await transaction.RollbackToSavepointAsync("BeforeExpiredIssue",Ct);
        f.Db.ChangeTracker.Clear();
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
        Assert.Equal(batches.Sum(b=>b.WarehouseQuantity),await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty));
    }
}
