using System.Data;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class V3ConcurrencyFactAttribute : FactAttribute
{
    public V3ConcurrencyFactAttribute()
    {
        if(string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_V3_CONCURRENCY_TEST")))
            Skip="Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency.";
    }
}

public sealed partial class V3IntegrationTests
{
    private static HotelOpsCompactDbContext RaceDb()
    {
        var connection=Environment.GetEnvironmentVariable("HOTELOPS_V3_CONCURRENCY_TEST")!;
        var name=new SqlConnectionStringBuilder(connection).InitialCatalog;
        Assert.Matches("^(?:HotelOpsCompactV3Test[0-9]+|HotelOpsCompactDispatchTest20261206200802)$",name);
        Assert.NotEqual("HotelOpsCompactV3Test20261204",name);
        Assert.NotEqual("HotelOpsCompactDispatchTest202612062008",name);
        return new(new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection).Options);
    }

    private static async Task<InventoryDocument> ApprovedRaceIssue(Fixture f, decimal quantity)
    {
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var request=await f.Request(quantity);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(x=>x.DocumentId==request.DocumentId);
        await f.Login("STOREKEEPER");
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,quantity)]),Ct);
        var result=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Dedicated concurrent SQL test",[new(line.LineId,quantity)]),Ct);
        return await f.Db.InventoryDocuments.SingleAsync(x=>x.DocumentId==Convert.ToInt64(result.Fields["documentId"]));
    }

    private sealed record RaceOutcome(bool Posted,string Result,int SessionId);

    // Both workers open separate SQL connections and transactions before the shared release.
    // No outer rollback transaction is shared between workers. Success is really committed.
    private static async Task<RaceOutcome[]> RacePosts(Fixture seed,params InventoryDocument[] documents)
    {
        var ready=new CountdownEvent(documents.Length);
        var release=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var tasks=documents.Select(async document=>
        {
            await using var db=RaceDb();
            await db.Database.OpenConnectionAsync(Ct);
            await using var transaction=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
            var worker=new Fixture(db,transaction){Branch=seed.Branch,Warehouse=seed.Warehouse,Actor=seed.Actor,Clock=seed.Clock};
            var connection=(SqlConnection)db.Database.GetDbConnection();
            var session=connection.ServerProcessId;
            ready.Signal();
            await release.Task.WaitAsync(TimeSpan.FromSeconds(30));
            try
            {
                await worker.Documents.Act(document.DocumentId,"post",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct);
                await transaction.CommitAsync(Ct);
                return new RaceOutcome(true,"POSTED",session);
            }
            catch(ApiException error)
            {
                await transaction.RollbackAsync(Ct);
                return new RaceOutcome(false,error.Code,session);
            }
            catch(Exception error) when(FindSql(error)?.Number==1205)
            {
                // Serializable deadlock abort is safe but remains visible in evidence.
                return new RaceOutcome(false,"SQL_DEADLOCK_1205",session);
            }
            catch(Exception error) when(FindSql(error)?.Number==51211)
            {
                // The database trigger rejects the complete losing transaction. Keep the
                // precise result visible; this is not equivalent to an API validation result.
                return new RaceOutcome(false,"SQL_APPROVED_QUANTITY_EXCEEDED_51211",session);
            }
            catch(Exception error) when(FindSql(error)?.Number==51500)
            {
                // This proves safety, not acceptable latency: the current implementation can
                // hold a shared row lock while waiting for the supply application lock.
                await transaction.RollbackAsync(Ct);
                return new RaceOutcome(false,"SQL_SUPPLY_LOCK_UNAVAILABLE_51500",session);
            }
        }).ToArray();
        Assert.True(await Task.Run(()=>ready.Wait(TimeSpan.FromSeconds(30))),"Both SQL sessions must reach the barrier.");
        release.SetResult();
        var results=await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(120));
        Assert.Equal(documents.Length,results.Select(x=>x.SessionId).Distinct().Count());
        Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(results));
        return results;
    }

    private static SqlException? FindSql(Exception error)=>error as SqlException ?? (error.InnerException==null?null:FindSql(error.InnerException));

    [V3ConcurrencyFact]
    public async Task ConcurrentDistinctIssuesCannotSpendSameApprovedQuantityTwice()
    {
        await using var db=RaceDb();
        await using var setup=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
        var f=new Fixture(db,setup){Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync();
        await f.Login("HOUSEKEEPING_SUPERVISOR");var request=await f.Request(3);
        var source=await db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        await f.Login("STOREKEEPER");
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(source.LineId,3)]),Ct);
        async Task<InventoryDocument> Draft()
        {
            var result=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Concurrent shared approval",[new(source.LineId,2)]),Ct);
            return await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(result.Fields["documentId"]));
        }
        var first=await Draft();var second=await Draft();
        var before=await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==source.ItemId).SumAsync(m=>m.SignedBaseQty);
        await setup.CommitAsync(Ct);
        var results=await RacePosts(f,first,second);
        Assert.Single(results,x=>x.Posted);
        Assert.Contains(results.Single(x=>!x.Posted).Result,new[]{"SQL_APPROVED_QUANTITY_EXCEEDED_51211","SOURCE_QUANTITY_EXCEEDED"});
        db.ChangeTracker.Clear();
        var ids=new[]{first.DocumentId,second.DocumentId};
        Assert.Equal(1,await db.InventoryDocuments.CountAsync(d=>ids.Contains(d.DocumentId)&&d.PostedAt!=null));
        var fulfillment=await db.VMaterialFulfillments.SingleAsync(v=>v.LineId==source.LineId);
        Assert.Equal(2,fulfillment.IssuedBaseQty);Assert.Equal(1,fulfillment.MissingBaseQty);
        Assert.Equal(before-2,await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==source.ItemId).SumAsync(m=>m.SignedBaseQty));
        Assert.Equal("PARTIALLY_ISSUED",(await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==request.DocumentId)).Status);
    }

    [V3ConcurrencyFact]
    public async Task ConcurrentDuplicateReceiptPostsCreditWarehouseExactlyOnce()
    {
        await using var db=RaceDb();
        await using var setup=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
        var f=new Fixture(db,setup){Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync();
        await f.Login("STOREKEEPER");var(item,unit)=await f.Reusable();
        var result=(ResourceDto)await f.Documents.Create(new(f.Branch,"RECEIPT",null,null,f.Warehouse,null,null,"Concurrent receipt supplier","Dedicated concurrent receipt",null),Ct);
        var receipt=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(result.Fields["documentId"]));
        await f.Documents.Line(receipt.DocumentId,null,new(Convert.ToBase64String(receipt.RowVersion),item,unit,2,null,null),Ct);
        var before=await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty);
        var ready=await db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==item&&p.Status=="READY").SumAsync(p=>p.Quantity);
        await setup.CommitAsync(Ct);
        var results=await RacePosts(f,receipt,receipt);
        Assert.Single(results,x=>x.Posted);
        Assert.Contains(results.Single(x=>!x.Posted).Result,new[]{"STALE_ROW_VERSION","DOCUMENT_ALREADY_POSTED"});
        db.ChangeTracker.Clear();
        var lines=await db.InventoryDocumentLines.Where(l=>l.DocumentId==receipt.DocumentId).Select(l=>l.LineId).ToArrayAsync();
        Assert.Equal(1,await db.StockMovements.CountAsync(m=>lines.Contains(m.LineId)));
        Assert.Equal(2,await db.StockMovements.Where(m=>lines.Contains(m.LineId)).SumAsync(m=>m.SignedBaseQty));
        Assert.Equal(before+2,await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty));
        Assert.Equal(ready+2,await db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==item&&p.Status=="READY").SumAsync(p=>p.Quantity));
    }

    [V3ConcurrencyFact]
    public async Task ConcurrentApprovedIssuesCannotOversellWarehouse()
    {
        await using var db=RaceDb();
        await using var setup=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
        var f=new Fixture(db,setup){Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync();
        var(item,_)=await f.Reusable();
        var before=await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty);
        var ready=await db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==item&&p.Status=="READY").SumAsync(p=>p.Quantity);
        Assert.Equal(before,ready);
        var quantity=decimal.Floor(before/2)+1;
        Assert.True(quantity<=before);
        var first=await ApprovedRaceIssue(f,quantity);
        var second=await ApprovedRaceIssue(f,quantity);
        await setup.CommitAsync(Ct);
        var results=await RacePosts(f,first,second);
        Assert.Single(results,x=>x.Posted);
        Assert.Equal("STOCK_INSUFFICIENT",results.Single(x=>!x.Posted).Result);
        db.ChangeTracker.Clear();
        var after=await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty);
        Assert.Equal(before-quantity,after);
        Assert.True(after>=0);
        Assert.Equal(after,await db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==item&&p.Status=="READY").SumAsync(p=>p.Quantity));
        var ids=new[]{first.DocumentId,second.DocumentId};
        Assert.Equal(1,await db.InventoryDocuments.CountAsync(d=>ids.Contains(d.DocumentId)&&d.PostedAt!=null));
    }

    [V3ConcurrencyFact]
    public async Task ConcurrentDuplicateIssuePostsCannotExceedApprovedQuantity()
    {
        await using var db=RaceDb();
        await using var setup=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
        var f=new Fixture(db,setup){Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync();
        var issue=await ApprovedRaceIssue(f,1);
        await setup.CommitAsync(Ct);
        var results=await RacePosts(f,issue,issue);
        Assert.Single(results,x=>x.Posted);
        Assert.Contains(results.Single(x=>!x.Posted).Result,new[]{"STALE_ROW_VERSION","DOCUMENT_ALREADY_POSTED"});
        db.ChangeTracker.Clear();
        var lines=await db.InventoryDocumentLines.Where(l=>l.DocumentId==issue.DocumentId).Select(l=>l.LineId).ToArrayAsync();
        Assert.Equal(1,await db.StockMovements.CountAsync(m=>lines.Contains(m.LineId)));
        Assert.Equal(-1,await db.StockMovements.Where(m=>lines.Contains(m.LineId)).SumAsync(m=>m.SignedBaseQty));
    }
}
