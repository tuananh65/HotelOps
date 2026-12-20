using System.Text.Json;
using HotelOps.Api.Compact.Data;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

// No parallel balance: quantity is bounded by the existing position and verified issue lineage.
internal static class CleanLinenCustody
{
    internal sealed record Balance(decimal Received,decimal Placed,decimal Returned,decimal Remaining,decimal UnverifiedQuantity=0);
    internal static async Task<long[]> Requests(HotelOpsCompactDbContext db,long branch,long user,long duty,CancellationToken ct)
    {
        var markers=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="LinenSupplyRequest"&&a.Action=="CREATED"
            &&a.BranchId==branch&&a.ActorUserId==user).Select(a=>new{a.EntityKey,a.AfterJson}).ToArrayAsync(ct);
        var ids=new List<long>();
        foreach(var marker in markers){
            if(marker.AfterJson==null)continue;
            using var json=JsonDocument.Parse(marker.AfterJson);
            if(json.RootElement.GetProperty("duty").GetInt64()==duty&&long.TryParse(marker.EntityKey,out var id))ids.Add(id);
        }
        return ids.ToArray();
    }

    internal static async Task<Balance> Read(HotelOpsCompactDbContext db,long branch,long user,long duty,long item,DateTime now,CancellationToken ct)
    {
        var assignment=await db.WorkdayAssignments.AsNoTracking().SingleOrDefaultAsync(a=>a.AssignmentId==duty&&a.UserId==user,ct);
        if(assignment?.StartedAt==null||assignment.Status!="WORKING"||assignment.EndedAt!=null)return new(0,0,0,0);
        // The signed receipt movement belongs to the active shift, even for an earlier request.
        var requests=db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="LinenSupplyRequest" &&
            a.Action=="CREATED" && a.BranchId==branch && a.ActorUserId==user).Select(a=>a.EntityKey);
        var position=await db.ReusablePositions.AsNoTracking().SingleOrDefaultAsync(p=>p.BranchId==branch&&p.ItemId==item&&p.UserId==user&&p.Status=="STAFF_HOLDING",ct);
        if(position==null)return new(0,0,0,0);
        var received=await (from m in db.ReusableMovements.AsNoTracking()
            join l in db.InventoryDocumentLines on m.DocumentLineId equals l.LineId
            join d in db.InventoryDocuments on l.DocumentId equals d.DocumentId
            where m.BranchId==branch&&m.ItemId==item&&m.Kind=="RECEIPT"&&m.DestinationPositionId==position.PositionId
                &&d.BranchId==branch&&d.Kind=="ISSUE"&&d.PostedAt!=null&&d.SourceDocumentId!=null&&requests.Contains(d.SourceDocumentId.Value.ToString())
                &&m.OccurredAt>=assignment.StartedAt
            select (decimal?)m.Quantity).SumAsync(ct)??0;
        var outflows=await db.ReusableMovements.AsNoTracking().Where(m=>m.BranchId==branch&&m.SourcePositionId==position.PositionId
            &&m.OccurredAt>=assignment.StartedAt).Select(m=>new{m.Quantity,m.Kind,m.WorkId,m.DestinationPositionId}).ToArrayAsync(ct);
        var roomPositions=await db.ReusablePositions.AsNoTracking().Where(p=>p.BranchId==branch&&p.RoomId!=null&&p.ItemId==item).Select(p=>p.PositionId).ToArrayAsync(ct);
        var warehousePositions=await db.ReusablePositions.AsNoTracking().Where(p=>p.BranchId==branch&&p.WarehouseId!=null&&p.ItemId==item&&p.Status=="READY").Select(p=>p.PositionId).ToArrayAsync(ct);
        var placed=outflows.Where(m=>m.DestinationPositionId!=null&&roomPositions.Contains(m.DestinationPositionId.Value)).Sum(m=>m.Quantity);
        var returned=outflows.Where(m=>m.DestinationPositionId!=null&&warehousePositions.Contains(m.DestinationPositionId.Value)).Sum(m=>m.Quantity);
        var reserved=await ReusableAccounting.ReservedWriteOffs(db).Where(w=>w.PositionId==position.PositionId).SumAsync(w=>(decimal?)w.Quantity,ct)??0;
        // Pending manual return claims reserve this same pool before the keeper receives it.
        var returnRequests=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="MaterialReturn"&&a.Action=="REQUESTED"&&a.ActorUserId==user&&a.BranchId==branch).ToArrayAsync(ct);
        foreach(var request in returnRequests){
            using var json=JsonDocument.Parse(request.AfterJson!);
            if(!json.RootElement.TryGetProperty("PositionId",out var id)||id.ValueKind!=JsonValueKind.Number||id.GetInt64()!=position.PositionId)continue;
            var key=request.AuditId.ToString();
            if(await db.AuditLogs.AnyAsync(a=>a.EntityType=="MaterialReturn"&&a.EntityKey==key&&a.Action=="SHIFT_CLOSED",ct))continue;
            var receipts=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="MaterialReturn"&&a.EntityKey==key&&a.Action=="CONFIRMED").Select(a=>a.AfterJson).ToArrayAsync(ct);
            decimal confirmed=0;
            foreach(var receipt in receipts){using var confirmation=JsonDocument.Parse(receipt!);confirmed+=confirmation.RootElement.GetProperty("quantity").GetDecimal();}
            reserved+=Math.Max(0,json.RootElement.GetProperty("Quantity").GetDecimal()-confirmed);
        }
        var remaining=Math.Max(0,Math.Min(position.Quantity-reserved,received-outflows.Sum(m=>m.Quantity)-reserved));
        if(await ReusableShelfLifePolicy.Overdue(db,branch,item,now,ct)||await ReusableMissingCustody.HasPending(db,position.PositionId,ct))remaining=0;
        var unverified=Math.Max(0,position.Quantity-Math.Max(0,received-outflows.Sum(m=>m.Quantity)));
        return new(received,placed,returned,unverified>0?0:remaining,unverified);
    }
}
