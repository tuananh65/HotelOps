using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    internal static decimal RoomAllocationQuantity(decimal current,decimal requested,bool target)
    {
        Output.Require(current>=0&&requested>0&&SupplyMath.ValidQuantity(requested)&&decimal.Truncate(requested)==requested,"INVALID_SUPPLY_QUANTITY",400);
        return target?Math.Max(0,requested-current):requested;
    }
    private sealed record RoomAllocationReceipt(string Hash,long[] DocumentIds);
    public Task<object> RequestRoomAllocation(RoomAllocationRequest input,CancellationToken ct)=>atomic.Run(async()=>{
        await ManagedSupplyRooms(input.BranchId,true,ct);
        Output.Key(input.OperationKey);
        Output.Require(input.RoomIds is {Count:>0 and <=100}&&input.RoomIds.Distinct().Count()==input.RoomIds.Count,"INVALID_ROOM_SELECTION",400);
        RoomAllocationQuantity(0,input.Quantity,input.Target);
        await RequireMaterialStorekeeperQueue(input.BranchId,ct);
        await StaffSupplyService.Lock(db,ct);
        var hash=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(input))));
        var old=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey&&a.EntityType=="RoomAllocation",ct);
        if(old!=null){var receipt=JsonSerializer.Deserialize<RoomAllocationReceipt>(old.AfterJson!)!;
            Output.Require(receipt.Hash==hash,"IDEMPOTENCY_KEY_REUSED",409);return (object)new{documentIds=receipt.DocumentIds,alreadyApplied=true};}
        Output.Require(await db.Warehouses.AnyAsync(w=>w.WarehouseId==input.WarehouseId&&w.BranchId==input.BranchId&&w.IsActive,ct),"WAREHOUSE_UNAVAILABLE");
        var item=await db.InventoryItems.AsNoTracking().SingleOrDefaultAsync(i=>i.ItemId==input.ItemId&&i.IsActive,ct)??throw new ApiException(409,"ITEM_UNAVAILABLE");
        Output.Require(await db.ReferenceValues.AnyAsync(c=>c.ReferenceId==item.CategoryId&&c.IsActive&&c.Code!="MAINTENANCE",ct),"MATERIAL_ITEM_NOT_ELIGIBLE",400);
        Output.Require(await db.ItemLifecycleProfiles.AnyAsync(p=>p.BranchId==input.BranchId&&p.ItemId==input.ItemId&&p.Classification=="REUSABLE",ct),"REUSABLE_ITEM_REQUIRED",400);
        var plan=new List<(long Room,decimal Quantity)>();
        Output.Require(await db.InventoryPolicies.AnyAsync(p=>p.BranchId==input.BranchId&&p.WarehouseId==input.WarehouseId&&p.ItemId==input.ItemId,ct),"MATERIAL_ITEM_NOT_ELIGIBLE",400);
        foreach(var room in input.RoomIds){
            await RequireManagedSupplyRoom(input.BranchId,room,ct);
            Output.Require(await db.Rooms.AnyAsync(r=>r.RoomId==room&&r.BranchId==input.BranchId&&r.IsActive,ct),"ROOM_UNAVAILABLE");
            var current=await db.ReusablePositions.Where(p=>p.BranchId==input.BranchId&&p.RoomId==room&&p.ItemId==input.ItemId&&p.Status=="IN_USE").SumAsync(p=>(decimal?)p.Quantity,ct)??0;
            var quantity=RoomAllocationQuantity(current,input.Quantity,input.Target);
            if(quantity==0)continue;
            // Pending requests are not stock, but prevent another target request racing this one.
            if(input.Target)Output.Require(!await (from d in db.InventoryDocuments join l in db.InventoryDocumentLines on d.DocumentId equals l.DocumentId
                where d.BranchId==input.BranchId&&d.ReceivingRoomId==room&&l.ItemId==input.ItemId&&d.Kind=="MATERIAL_REQUEST"
                    &&(d.Status=="DRAFT"||d.Status=="PENDING_APPROVAL"||d.Status=="APPROVED"||d.Status=="PARTIALLY_ISSUED"||d.Status=="NEEDS_INFORMATION") select d.DocumentId).AnyAsync(ct),"ROOM_ALLOCATION_PENDING",409);
            plan.Add((room,quantity));
        }
        Output.Require(await StockBatchAccounting.Available(db,input.WarehouseId,input.ItemId,clock.GetUtcNow().UtcDateTime,ct)>=plan.Sum(p=>p.Quantity),"STOCK_INSUFFICIENT",409);
        var ids=new List<long>();
        foreach(var entry in plan){
            var created=(ResourceDto)await Create(new(input.BranchId,"MATERIAL_REQUEST",input.DepartmentId,input.WarehouseId,null,null,null,null,
                "Room material allocation",null,ReceivingRoomId:entry.Room),ct);
            var id=Convert.ToInt64(created.Fields["documentId"]);
            var document=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id,ct);
            await Line(id,null,new(Convert.ToBase64String(document.RowVersion),input.ItemId,item.BaseUnitId,entry.Quantity,null,null),ct);
            if(input.Target){
                db.DocumentEvents.Add(new(){BranchId=input.BranchId,DocumentId=id,EventType="ROOM_ALLOCATION_TARGET",RevisionNo=(await db.DocumentEvents.Where(e=>e.DocumentId==id).MaxAsync(e=>e.RevisionNo,ct))+1,
                    ActorUserId=actor.Id,OperationKey=Guid.NewGuid(),SnapshotJson=JsonSerializer.Serialize(new{target=input.Quantity}),OccurredAt=clock.GetUtcNow().UtcDateTime});
                await db.SaveChangesAsync(ct);
            }
            await Act(id,"submit",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),ct);
            ids.Add(id);
        }
        audit.Add("RoomAllocation",input.BranchId,"REQUESTED",input.BranchId,after:new RoomAllocationReceipt(hash,ids.ToArray()),key:input.OperationKey);
        await db.SaveChangesAsync(ct);
        return (object)new{documentIds=ids,alreadyApplied=false};
    },ct);
}
