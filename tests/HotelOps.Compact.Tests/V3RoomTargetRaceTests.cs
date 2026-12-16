using System.Data;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private static async Task<long> UnallocatedRaceRoom(Fixture f,long item) =>
        await f.Db.Rooms.Where(r=>r.BranchId==f.Branch&&r.IsActive&&!f.Db.InventoryDocuments.Any(d=>
            d.ReceivingRoomId==r.RoomId&&d.Kind=="MATERIAL_REQUEST"&&
            (d.Status=="DRAFT"||d.Status=="PENDING_APPROVAL"||d.Status=="APPROVED"||d.Status=="PARTIALLY_ISSUED"||d.Status=="NEEDS_INFORMATION")&&
            f.Db.InventoryDocumentLines.Any(l=>l.DocumentId==d.DocumentId&&l.ItemId==item)))
            .OrderByDescending(r=>r.RoomId).Select(r=>r.RoomId).FirstAsync();

    private static async Task<InventoryDocument> RoomIssueDraft(Fixture f,InventoryDocument request,decimal quantity)
    {
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        var result=(ResourceDto)await f.Documents.Derive(request.DocumentId,
            new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,
                "V3 physical room delivery",[new(line.LineId,quantity)]),Ct);
        return await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(result.Fields["documentId"]));
    }

    [V3ConcurrencyFact]
    public async Task ConcurrentRoomTargetRequestsCreateOnlyOnePendingAllocation()
    {
        await using var db=RaceDb();
        await using var setup=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
        var f=new Fixture(db,setup){Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync();
        await f.Login("HOUSEKEEPING_SUPERVISOR");var(item,_)=await f.Reusable();var room=await UnallocatedRaceRoom(f,item);
        var current=await db.ReusablePositions.Where(p=>p.RoomId==room&&p.ItemId==item&&p.Status=="IN_USE").SumAsync(p=>(decimal?)p.Quantity)??0;
        var input=new RoomAllocationRequest(f.Branch,f.Warehouse,await f.Department(),item,[room],current+2,true,Guid.NewGuid());
        var before=await db.StockMovements.CountAsync();
        await setup.CommitAsync(Ct);
        using var ready=new CountdownEvent(2);
        var release=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var workers=Enumerable.Range(0,2).Select(async _=>{
            await using var workerDb=RaceDb();await workerDb.Database.OpenConnectionAsync(Ct);
            await using var transaction=await workerDb.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
            var worker=new Fixture(workerDb,transaction){Branch=f.Branch,Warehouse=f.Warehouse,Actor=f.Actor,Clock=f.Clock};
            var session=((SqlConnection)workerDb.Database.GetDbConnection()).ServerProcessId;
            ready.Signal();await release.Task.WaitAsync(TimeSpan.FromSeconds(30));
            try {
                var result=JsonSerializer.SerializeToElement(await worker.Documents.RequestRoomAllocation(input with{OperationKey=Guid.NewGuid()},Ct));
                await transaction.CommitAsync(Ct);
                return (Session:session,Code:"CREATED",Id:result.GetProperty("documentIds")[0].GetInt64());
            } catch(ApiException error) {
                await transaction.RollbackAsync(Ct);return (Session:session,Code:error.Code,Id:0L);
            }
        }).ToArray();
        Assert.True(await Task.Run(()=>ready.Wait(TimeSpan.FromSeconds(30))));release.SetResult();
        var outcomes=await Task.WhenAll(workers).WaitAsync(TimeSpan.FromSeconds(120));
        Assert.Equal(2,outcomes.Select(x=>x.Session).Distinct().Count());
        Assert.Single(outcomes,x=>x.Code=="CREATED");Assert.Single(outcomes,x=>x.Code=="ROOM_ALLOCATION_PENDING");
        Console.WriteLine(JsonSerializer.Serialize(outcomes.Select(x=>new{x.Session,x.Code,x.Id})));
        Assert.Equal(before,await db.StockMovements.CountAsync());
        Assert.Equal(current,await db.ReusablePositions.Where(p=>p.RoomId==room&&p.ItemId==item&&p.Status=="IN_USE").SumAsync(p=>(decimal?)p.Quantity)??0);
        Assert.Equal(1,await db.InventoryDocuments.CountAsync(d=>d.ReceivingRoomId==room&&d.Kind=="MATERIAL_REQUEST"&&d.Status=="PENDING_APPROVAL"&&
            db.InventoryDocumentLines.Any(l=>l.DocumentId==d.DocumentId&&l.ItemId==item)));
    }

    [V3ConcurrencyFact]
    public async Task ConcurrentRoomTargetPhysicalIssuesCannotExceedTarget()
    {
        await using var db=RaceDb();
        await using var setup=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
        var f=new Fixture(db,setup){Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync();
        await f.Login("HOUSEKEEPING_SUPERVISOR");var(item,_)=await f.Reusable();var room=await UnallocatedRaceRoom(f,item);
        var current=await db.ReusablePositions.Where(p=>p.RoomId==room&&p.ItemId==item&&p.Status=="IN_USE").SumAsync(p=>(decimal?)p.Quantity)??0;
        // Two deliveries of two each would exceed the target gap of three. The first
        // leaves the request PARTIALLY_ISSUED, so the loser reaches the target guard.
        var input=new RoomAllocationRequest(f.Branch,f.Warehouse,await f.Department(),item,[room],current+3,true,Guid.NewGuid());
        var allocation=JsonSerializer.SerializeToElement(await f.Documents.RequestRoomAllocation(input,Ct));
        var id=allocation.GetProperty("documentIds")[0].GetInt64();
        var request=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        var line=await db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==id);
        await f.Login("STOREKEEPER");
        await f.Documents.Act(id,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,3)]),Ct);
        var first=await RoomIssueDraft(f,request,2);var second=await RoomIssueDraft(f,request,2);
        var before=await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty);
        await setup.CommitAsync(Ct);
        var outcomes=await RacePosts(f,first,second);
        Assert.Single(outcomes,x=>x.Posted);
        Assert.Equal("TARGET_QUANTITY_CHANGED",outcomes.Single(x=>!x.Posted).Result);
        db.ChangeTracker.Clear();
        Assert.Equal(current+2,await db.ReusablePositions.Where(p=>p.RoomId==room&&p.ItemId==item&&p.Status=="IN_USE").SumAsync(p=>p.Quantity));
        Assert.Equal(before-2,await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty));
        Assert.Equal(2,(await db.VMaterialFulfillments.SingleAsync(v=>v.LineId==line.LineId)).IssuedBaseQty);
        var ids=new[]{first.DocumentId,second.DocumentId};
        Assert.Equal(1,await db.InventoryDocuments.CountAsync(d=>ids.Contains(d.DocumentId)&&d.PostedAt!=null));
    }

    [V3DatabaseFact]
    public async Task BulkMultipleRoomsPartialDeliveryRetryAndRemainingIssuePreserveExactQuantities()
    {
        await using var f=await Open();await f.Login("HOUSEKEEPING_SUPERVISOR");var(item,_)=await f.Reusable();
        var rooms=await f.Db.Rooms.Where(r=>r.BranchId==f.Branch&&r.IsActive).OrderByDescending(r=>r.RoomId).Select(r=>r.RoomId).Take(2).ToArrayAsync();
        Assert.Equal(2,rooms.Length);
        var before=new Dictionary<long,decimal>();
        foreach(var room in rooms)before[room]=await f.Db.ReusablePositions.Where(p=>p.RoomId==room&&p.ItemId==item&&p.Status=="IN_USE").SumAsync(p=>(decimal?)p.Quantity)??0;
        var stock=await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty);
        var movements=await f.Db.StockMovements.CountAsync();
        var input=new RoomAllocationRequest(f.Branch,f.Warehouse,await f.Department(),item,rooms,3,false,Guid.NewGuid());
        var receipt=JsonSerializer.SerializeToElement(await f.Documents.RequestRoomAllocation(input,Ct));
        var ids=receipt.GetProperty("documentIds").EnumerateArray().Select(x=>x.GetInt64()).ToArray();Assert.Equal(2,ids.Length);
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
        await f.Login("STOREKEEPER");
        var requests=new List<InventoryDocument>();
        foreach(var id in ids){
            var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);requests.Add(request);
            var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==id);
            await f.Documents.Act(id,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,3)]),Ct);
        }
        async Task Post(InventoryDocument request,decimal quantity){
            var issue=await RoomIssueDraft(f,request,quantity);
            await f.Documents.Act(issue.DocumentId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        }
        await Post(requests[0],1);await Post(requests[1],3);
        Assert.Equal("PARTIALLY_ISSUED",requests[0].Status);Assert.Equal("FULLY_ISSUED",requests[1].Status);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var retry=JsonSerializer.SerializeToElement(await f.Documents.RequestRoomAllocation(input,Ct));
        Assert.True(retry.GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(receipt.GetProperty("documentIds").GetRawText(),retry.GetProperty("documentIds").GetRawText());
        Assert.Equal(stock-4,await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty));
        Assert.Equal(movements+2,await f.Db.StockMovements.CountAsync());
        await f.Login("STOREKEEPER");await Post(requests[0],2);
        foreach(var request in requests){
            Assert.Equal("FULLY_ISSUED",request.Status);var room=request.ReceivingRoomId!.Value;
            Assert.Equal(before[room]+3,await f.Db.ReusablePositions.Where(p=>p.RoomId==room&&p.ItemId==item&&p.Status=="IN_USE").SumAsync(p=>p.Quantity));
            var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
            var fulfillment=await f.Db.VMaterialFulfillments.SingleAsync(v=>v.LineId==line.LineId);
            Assert.Equal(3,fulfillment.IssuedBaseQty);Assert.Equal(0,fulfillment.MissingBaseQty);
        }
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        Assert.True(JsonSerializer.SerializeToElement(await f.Documents.RequestRoomAllocation(input,Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(stock-6,await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item).SumAsync(m=>m.SignedBaseQty));
        Assert.Equal(movements+3,await f.Db.StockMovements.CountAsync());
    }
}
