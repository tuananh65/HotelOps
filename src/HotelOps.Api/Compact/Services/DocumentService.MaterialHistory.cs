using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    private async Task<IQueryable<InventoryDocument>> MaterialHistoryScope(long branch,CancellationToken ct)
    {
        var query=db.InventoryDocuments.AsNoTracking().Where(d=>d.BranchId==branch&&d.Kind=="MATERIAL_REQUEST");
        var manager=await RoomManagerPermission(branch,ct);
        if(manager=="MR_VIEW")return query;
        if(manager=="CLEANING_ASSIGN"){
            var departments=RoomSupplyDepartments(branch);
            Output.Require(await departments.AnyAsync(ct),"PERMISSION_DENIED",403);
            return query.Where(d=>d.ReceivingRoomId==null?d.DepartmentId!=null&&departments.Contains(d.DepartmentId.Value)
                :db.Rooms.Any(r=>r.RoomId==d.ReceivingRoomId&&r.BranchId==branch&&r.DepartmentId!=null&&departments.Contains(r.DepartmentId.Value)));
        }
        if(await access.HasRole("STOREKEEPER",branch,ct)){
            await access.Require("MR_VIEW",branch,ct:ct);
            return query.Where(d=>d.SourceWarehouseId!=null&&db.Warehouses.Any(w=>w.WarehouseId==d.SourceWarehouseId&&w.BranchId==branch));
        }
        if(await access.HasRole("HK_STAFF",branch,ct)){
            await access.Require("MR_VIEW",branch,true,ct);return query.Where(d=>d.CreatedBy==actor.Id);
        }
        if(await access.Allows("MR_VIEW",branch,ct:ct))return query;
        if(await access.Allows("MR_VIEW",branch,true,ct:ct))return query.Where(d=>d.CreatedBy==actor.Id);
        await access.Require("MAINTENANCE_EXECUTE",branch,true,ct);
        return query.Where(d=>d.CreatedBy==actor.Id&&db.WorkItems.Any(w=>w.WorkId==d.SourceWorkId&&w.BranchId==branch&&w.Kind=="MAINTENANCE"
            &&db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id)));
    }
    public async Task<object> MaterialHistory(long branch,int page,CancellationToken ct,bool ownOnly=false)
    {
        var query=await MaterialHistoryScope(branch,ct);if(ownOnly)query=query.Where(d=>d.CreatedBy==actor.Id);
        page=Math.Max(1,page);const int size=20;
        var documents=await query.OrderByDescending(d=>d.DocumentId).Skip((page-1)*size).Take(size).ToArrayAsync(ct);
        var rows=new List<object>();foreach(var d in documents)rows.Add(await MaterialHistoryRecord(d,ct));
        return new{items=rows,total=await query.CountAsync(ct),page,pageSize=size};
    }
    private async Task<object> MaterialHistoryRecord(InventoryDocument d,CancellationToken ct)
    {
        var lines=await (from l in db.InventoryDocumentLines.AsNoTracking() join i in db.InventoryItems on l.ItemId equals i.ItemId
            join u in db.ReferenceValues on l.UnitId equals u.ReferenceId where l.DocumentId==d.DocumentId
            select new{l.LineId,l.ItemId,i.Name,i.Code,unit=u.Name,l.RequestedQty,l.ApprovedQty,l.ConversionFactor}).ToArrayAsync(ct);
        var rows=new List<object>();
        foreach(var line in lines){
            var issueLines=from l in db.InventoryDocumentLines join issue in db.InventoryDocuments on l.DocumentId equals issue.DocumentId
                where l.SourceLineId==line.LineId&&issue.Kind=="ISSUE"&&issue.PostedAt!=null select l.LineId;
            var issued=await db.StockMovements.Where(m=>issueLines.Contains(m.LineId)&&!db.StockMovements.Any(r=>r.ReversalOfMovementId==m.MovementId)).SumAsync(m=>(decimal?)-m.SignedBaseQty,ct)??0;
            var receipts=await db.StaffSupplyLedgers.AsNoTracking().Where(l=>l.DocumentLineId!=null&&issueLines.Contains(l.DocumentLineId.Value)&&l.Kind=="ADDITIONAL")
                .Select(l=>new{l.Quantity,l.ActorUserId,l.OccurredAt}).ToArrayAsync(ct);
            var reusableReceipts=await db.ReusableMovements.AsNoTracking().Where(m=>m.DocumentLineId!=null&&issueLines.Contains(m.DocumentLineId.Value)&&m.Kind=="RECEIPT")
                .Select(m=>new{m.Quantity,m.ActorUserId,m.OccurredAt}).ToArrayAsync(ct);
            decimal? received=d.ReceivingRoomId!=null?null:(receipts.Sum(r=>r.Quantity)+reusableReceipts.Sum(r=>r.Quantity))/line.ConversionFactor;
            // Returns belong to a pooled balance/custody position, not uniquely to an MR.
            // Expose their actual events separately; never subtract them from this request's receipts.
            var balanceIds=db.StaffSupplyLedgers.Where(l=>l.DocumentLineId!=null&&issueLines.Contains(l.DocumentLineId.Value)&&l.Kind=="ADDITIONAL").Select(l=>l.BalanceId);
            var positionIds=db.ReusableMovements.Where(m=>m.DocumentLineId!=null&&issueLines.Contains(m.DocumentLineId.Value)&&m.Kind=="RECEIPT").Select(m=>m.DestinationPositionId);
            var balanceReturns=await (from l in db.StaffSupplyLedgers.AsNoTracking() join u in db.Users on l.ActorUserId equals u.UserId
                where d.ReceivingRoomId==null&&l.Kind=="RETURN"&&balanceIds.Contains(l.BalanceId)
                select new{l.Quantity,l.OccurredAt,l.ActorUserId,actor=u.FullName,l.DocumentLineId}).ToArrayAsync(ct);
            var custodyReturns=await (from m in db.ReusableMovements.AsNoTracking() join u in db.Users on m.ActorUserId equals u.UserId
                where d.ReceivingRoomId==null&&m.Kind=="RECOVERY"&&m.SourcePositionId!=null&&positionIds.Contains(m.SourcePositionId)
                    &&db.ReusablePositions.Any(p=>p.PositionId==m.DestinationPositionId&&p.WarehouseId!=null&&p.BranchId==d.BranchId)
                select new{m.Quantity,m.OccurredAt,m.ActorUserId,actor=u.FullName,m.Reason,m.DocumentLineId}).ToArrayAsync(ct);
            rows.Add(new{line.LineId,line.ItemId,line.Name,line.Code,line.unit,requested=line.RequestedQty,approved=line.ApprovedQty,
                issued=issued/line.ConversionFactor,received,outstanding=Math.Max(0,(line.ApprovedQty??0)-issued/line.ConversionFactor),
                awaitingReceipt=received==null?(decimal?)null:Math.Max(0,issued/line.ConversionFactor-received.Value),receipts,reusableReceipts,
                returnScope="SHARED_HOLDING",balanceReturns,custodyReturns});
        }
        var issues=await (from i in db.InventoryDocuments.AsNoTracking() join u in db.Users on i.PostedBy equals u.UserId
            where i.SourceDocumentId==d.DocumentId&&i.Kind=="ISSUE"&&i.PostedAt!=null
            select new{i.DocumentId,i.DocumentNo,i.PostedBy,issuer=u.FullName,i.PostedAt}).ToArrayAsync(ct);
        var events=await (from e in db.DocumentEvents.AsNoTracking() join u in db.Users on e.ActorUserId equals u.UserId
            where e.DocumentId==d.DocumentId orderby e.DocumentEventId descending
            select new{e.DocumentEventId,e.EventType,e.ActorUserId,actor=u.FullName,e.OccurredAt,e.Reason}).ToArrayAsync(ct);
        return new{d.DocumentId,d.DocumentNo,d.Status,d.Reason,d.CreatedAt,d.BranchId,d.DepartmentId,d.CreatedBy,d.ApprovedBy,d.ApprovedAt,d.ReceivingRoomId,d.SourceWorkId,
            purpose=d.ReceivingRoomId==null?"PERSONAL":"ROOM",lines=rows,issues,events,
            requester=await db.Users.Where(u=>u.UserId==d.CreatedBy).Select(u=>u.FullName).SingleAsync(ct),
            approver=await db.Users.Where(u=>u.UserId==d.ApprovedBy).Select(u=>u.FullName).SingleOrDefaultAsync(ct),
            room=await db.Rooms.Where(r=>r.RoomId==d.ReceivingRoomId&&r.BranchId==d.BranchId).Select(r=>r.Code).SingleOrDefaultAsync(ct),
            department=await db.Departments.Where(x=>x.DepartmentId==d.DepartmentId&&x.BranchId==d.BranchId).Select(x=>x.Name).SingleOrDefaultAsync(ct),
            warehouse=await db.Warehouses.Where(w=>w.WarehouseId==d.SourceWarehouseId&&w.BranchId==d.BranchId).Select(w=>w.Name).SingleOrDefaultAsync(ct)};
    }
}
