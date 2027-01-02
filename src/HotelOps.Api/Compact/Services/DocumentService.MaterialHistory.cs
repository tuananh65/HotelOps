using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    private sealed record RequestDuty(long AssignmentId, bool Initial);

    private static RequestDuty? ReadDuty(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try { return JsonSerializer.Deserialize<RequestDuty>(json); }
        catch (JsonException) { return null; }
    }

    private sealed record Submission(MaterialRequestGroup[]? Groups);
    private sealed record LinenLink(long workId);

    private static MaterialRequestGroup[]? ReadSubmission(string? json, string? linen, long documentId)
    {
        try{
            var groups=json==null ? null : JsonSerializer.Deserialize<Submission>(json)?.Groups;
            if(groups?.Any(g=>(g.Resource=="document"?g.Id:g.DocumentId)==documentId)==true)return groups;
            if(linen!=null && JsonSerializer.Deserialize<LinenLink>(linen) is {workId: > 0} link)
                return [new("LINEN",link.workId,"work",documentId)];
            return null;
        }
        catch(JsonException){return null;}
    }

    private async Task<ResourceDto[]> MaterialRows(InventoryDocument[] rows, CancellationToken ct)
    {
        if (rows.Length == 0) return [];
        var ids = rows.Select(d => d.DocumentId).ToArray();
        var metadata = await (from d in db.InventoryDocuments.AsNoTracking()
            where ids.Contains(d.DocumentId)
            let roomId = d.ReceivingRoomId ?? db.WorkItems.Where(w => w.WorkId == d.SourceWorkId && w.BranchId == d.BranchId)
                .Select(w => w.RoomId).FirstOrDefault()
            join room in db.Rooms on roomId equals room.RoomId into rooms
            from room in rooms.DefaultIfEmpty()
            select new {
                d.DocumentId,
                WorkRequest = d.ReceivingRoomId == null && db.WorkItems.Any(w => w.WorkId == d.SourceWorkId
                    && w.BranchId == d.BranchId && w.Kind == "MAINTENANCE"),
                Requester = db.Users.Where(u => u.UserId == d.CreatedBy).Select(u => u.FullName).FirstOrDefault(),
                Room = room.BranchId == d.BranchId ? room.Code : null,
                Floor = db.Locations.Where(l => l.BranchId == d.BranchId && l.LocationId == room.LocationId).Select(l => l.Name).FirstOrDefault(),
                Submitted = db.DocumentEvents.Where(e => e.DocumentId == d.DocumentId && e.EventType == "SUBMIT").Max(e => (DateTime?)e.OccurredAt),
                Linen = db.AuditLogs.Where(a => a.BranchId == d.BranchId && a.EntityType == "LinenSupplyRequest"
                    && a.EntityKey == d.DocumentId.ToString() && a.Action == "CREATED" && a.ActorUserId == d.CreatedBy)
                    .Select(a=>a.AfterJson).FirstOrDefault(),
                Submission = db.AuditLogs.Where(a => a.BranchId == d.BranchId && a.EntityType == "PersonalMaterialSubmission"
                    && a.EntityKey == d.DocumentId.ToString() && a.Action == "REQUESTED" && a.ActorUserId == d.CreatedBy)
                    .OrderByDescending(a=>a.AuditId).Select(a=>a.AfterJson).FirstOrDefault(),
                Original = db.DocumentEvents.Where(e => e.DocumentId == d.DocumentId && e.EventType == "CREATED")
                    .OrderBy(e=>e.DocumentEventId).Select(e=>e.Reason).FirstOrDefault(),
                Rejection = (from e in db.DocumentEvents join u in db.Users on e.ActorUserId equals u.UserId
                    where e.DocumentId==d.DocumentId && e.EventType=="REJECT" orderby e.DocumentEventId descending
                    select new{u.UserId,u.FullName,e.Reason,e.OccurredAt}).FirstOrDefault(),
                Duty = db.AuditLogs.Where(a => a.BranchId == d.BranchId && a.EntityType == "PersonalMaterialRequest"
                    && a.EntityKey == d.DocumentId.ToString() && a.Action == "REQUESTED" && a.ActorUserId == d.CreatedBy)
                    .Select(a => a.AfterJson).FirstOrDefault()
            }).ToDictionaryAsync(d => d.DocumentId, ct);
        var duties = metadata.ToDictionary(pair => pair.Key, pair => ReadDuty(pair.Value.Duty));
        var dutyIds = duties.Values.OfType<RequestDuty>().Select(d => d.AssignmentId).Distinct().ToArray();
        var shifts = await (from a in db.WorkdayAssignments.AsNoTracking()
            join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
            where dutyIds.Contains(a.AssignmentId)
            select new { a.AssignmentId, a.UserId, s.BranchId, s.Name }).ToDictionaryAsync(s => s.AssignmentId, ct);
        var issued = rows.Where(d => d.Status == "FULLY_ISSUED" && duties[d.DocumentId]?.Initial == true)
            .Select(d => d.DocumentId).ToArray();
        var awaiting = issued.Length == 0 ? [] : await AwaitingReceipt(db, issued).ToArrayAsync(ct);
        // Whoever decided the request handles it; until then it waits in the warehouse queue.
        var handlers = rows.ToDictionary(d => d.DocumentId, d => d.Status == "REJECTED"
            ? metadata[d.DocumentId].Rejection?.UserId : d.ApprovedBy);
        var people = new Dictionary<long, (string Name, string? Department)>();
        foreach (var group in rows.GroupBy(d => d.BranchId))
            foreach (var person in await StaffDepartments.Read(db, group.Key,
                group.Select(d => handlers[d.DocumentId]).OfType<long>().Distinct().ToArray(), ct))
                people[person.Key] = person.Value;
        return rows.Select(d => {
            var info = metadata[d.DocumentId];
            var handler = handlers[d.DocumentId] is long id ? people.GetValueOrDefault(id) : default;
            var duty = duties[d.DocumentId];
            var shift = duty == null ? null : shifts.GetValueOrDefault(duty.AssignmentId);
            return new ResourceDto(nameof(InventoryDocument), new Dictionary<string,object?>(Output.Record(d).Fields) {
                ["reason"] = d.Status=="REJECTED" ? info.Original ?? d.Reason : d.Reason,
                ["rejectedBy"] = info.Rejection?.FullName, ["rejectedAt"] = info.Rejection?.OccurredAt,
                ["rejectionReason"] = info.Rejection?.Reason,
                ["submission"] = ReadSubmission(info.Submission,info.Linen,d.DocumentId),
                ["requester"] = info.Requester, ["room"] = info.Room, ["floor"] = info.Floor,
                ["submittedAt"] = info.Submitted, ["initial"] = duty?.Initial,
                ["handlerName"] = handler.Name, ["handlerDepartment"] = handler.Department,
                ["workRequest"] = info.WorkRequest,
                ["awaitingReceipt"] = issued.Contains(d.DocumentId) ? awaiting.Contains(d.DocumentId) : null,
                ["shiftName"] = shift?.BranchId == d.BranchId && shift.UserId == d.CreatedBy ? shift.Name : null
            });
        }).ToArray();
    }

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
            return query.Where(d=>d.SourceWarehouseId!=null&&db.Warehouses.Any(w=>w.WarehouseId==d.SourceWarehouseId&&w.BranchId==branch)
                // A draft is not a request yet; only its author works on it.
                &&(d.Status!="DRAFT"||d.CreatedBy==actor.Id));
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
    public async Task<object> MaterialCounts(long branchId, CancellationToken ct)
    {
        await access.Require("MR_VIEW", branchId, ct: ct);
        var scope = await MaterialHistoryScope(branchId, ct);
        var counts = await scope.Where(d => d.Status == "PENDING_APPROVAL" || d.Status == "APPROVED" || d.Status == "PARTIALLY_ISSUED")
            .GroupBy(d => d.Status).Select(g => new { Status = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.Status, g => g.Count, ct);
        return new { branchId, asOf = clock.GetUtcNow(), counts };
    }

    public async Task<object> MaterialHistory(long branch,int page,CancellationToken ct,bool ownOnly=false)
    {
        var query=await MaterialHistoryScope(branch,ct);if(ownOnly)query=query.Where(d=>d.CreatedBy==actor.Id);
        page=Math.Max(1,page);const int size=20;
        var documents=await query.OrderByDescending(d=>d.DocumentId).Skip((page-1)*size).Take(size)
            .Select(d => new {
                Document = d,
                Duty = db.AuditLogs.Where(a => a.BranchId == d.BranchId && a.EntityType == "PersonalMaterialRequest"
                    && a.EntityKey == d.DocumentId.ToString() && a.Action == "REQUESTED" && a.ActorUserId == d.CreatedBy)
                    .Select(a => a.AfterJson).FirstOrDefault()
            }).ToArrayAsync(ct);
        var canViewHistory=await access.HasRole("OPERATION_MANAGER",branch,ct);
        var rows=new List<object>();
        foreach(var row in documents)
            rows.Add(await MaterialHistoryRecord(row.Document,canViewHistory,IsInitialDuty(row.Duty),ct));
        return new{items=rows,total=await query.CountAsync(ct),page,pageSize=size};
    }
    private async Task<object> MaterialHistoryRecord(InventoryDocument d,bool canViewHistory,bool initial,CancellationToken ct)
    {
        var lines=await (from l in db.InventoryDocumentLines.AsNoTracking() join i in db.InventoryItems on l.ItemId equals i.ItemId
            join u in db.ReferenceValues on l.UnitId equals u.ReferenceId where l.DocumentId==d.DocumentId
            select new{l.LineId,l.ItemId,i.Name,i.Code,unit=u.Name,l.RequestedQty,l.ActualQty,l.ApprovedQty,l.ConversionFactor}).ToArrayAsync(ct);
        var rows=new List<object>();
        foreach(var line in lines){
            var issueLines=from l in db.InventoryDocumentLines join issue in db.InventoryDocuments on l.DocumentId equals issue.DocumentId
                where l.SourceLineId==line.LineId&&issue.Kind=="ISSUE"&&issue.PostedAt!=null select l.LineId;
            var issued=await db.StockMovements.Where(m=>issueLines.Contains(m.LineId)&&!db.StockMovements.Any(r=>r.ReversalOfMovementId==m.MovementId)).SumAsync(m=>(decimal?)-m.SignedBaseQty,ct)??0;
            var receipts=await db.StaffSupplyLedgers.AsNoTracking().Where(l=>l.DocumentLineId!=null&&issueLines.Contains(l.DocumentLineId.Value)&&l.Kind=="ADDITIONAL")
                .Select(l=>new{l.Quantity,l.ActorUserId,l.OccurredAt,actor=db.Users.Where(u=>u.UserId==l.ActorUserId).Select(u=>u.FullName).FirstOrDefault()}).ToArrayAsync(ct);
            var reusableReceipts=await db.ReusableMovements.AsNoTracking().Where(m=>m.DocumentLineId!=null&&issueLines.Contains(m.DocumentLineId.Value)&&m.Kind=="RECEIPT")
                .Select(m=>new{m.Quantity,m.ActorUserId,m.OccurredAt,actor=db.Users.Where(u=>u.UserId==m.ActorUserId).Select(u=>u.FullName).FirstOrDefault()}).ToArrayAsync(ct);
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
            rows.Add(new{line.LineId,line.ItemId,line.Name,line.Code,line.unit,requested=line.RequestedQty ?? line.ActualQty,approved=line.ApprovedQty,
                issued=issued/line.ConversionFactor,received,outstanding=Math.Max(0,(line.ApprovedQty??0)-issued/line.ConversionFactor),
                awaitingReceipt=received==null?(decimal?)null:Math.Max(0,issued/line.ConversionFactor-received.Value),receipts,reusableReceipts,
                returnScope="SHARED_HOLDING",balanceReturns,custodyReturns});
        }
        var issues=await (from i in db.InventoryDocuments.AsNoTracking() join u in db.Users on i.PostedBy equals u.UserId
            where i.SourceDocumentId==d.DocumentId&&i.Kind=="ISSUE"&&i.PostedAt!=null
            select new{i.DocumentId,i.DocumentNo,i.PostedBy,issuer=u.FullName,i.PostedAt}).ToArrayAsync(ct);
        var documentEvents=db.DocumentEvents.AsNoTracking().Where(e=>e.DocumentId==d.DocumentId);
        var events=canViewHistory ? await (from e in documentEvents join u in db.Users on e.ActorUserId equals u.UserId
            orderby e.DocumentEventId descending
            select new{e.DocumentEventId,e.EventType,e.ActorUserId,actor=u.FullName,e.OccurredAt,e.Reason}).ToArrayAsync(ct) : [];
        var originalReason=d.Status=="REJECTED" ? await documentEvents.Where(e=>e.EventType=="CREATED")
            .OrderBy(e=>e.DocumentEventId).Select(e=>e.Reason).FirstOrDefaultAsync(ct) : null;
        var rejection=d.Status=="REJECTED" ? await (from e in documentEvents join u in db.Users on e.ActorUserId equals u.UserId
            where e.EventType=="REJECT" orderby e.DocumentEventId descending
            select new{actor=u.FullName,e.OccurredAt,e.Reason}).FirstOrDefaultAsync(ct) : null;
        bool? awaitingReceipt=initial&&d.Status=="FULLY_ISSUED"?await AwaitingReceipt(db,[d.DocumentId]).AnyAsync(ct):null;
        return new{awaitingReceipt,d.DocumentId,d.DocumentNo,d.Status,Reason=originalReason??d.Reason,d.CreatedAt,d.BranchId,d.DepartmentId,d.CreatedBy,d.ApprovedBy,d.ApprovedAt,d.ReceivingRoomId,d.SourceWorkId,
            purpose=d.ReceivingRoomId==null?"PERSONAL":"ROOM",initial,workRequest=await IsWorkRequest(d,ct),lines=rows,issues,events,rejection,
            requester=await db.Users.Where(u=>u.UserId==d.CreatedBy).Select(u=>u.FullName).SingleAsync(ct),
            approver=await db.Users.Where(u=>u.UserId==d.ApprovedBy).Select(u=>u.FullName).SingleOrDefaultAsync(ct),
            room=await db.Rooms.Where(r=>r.RoomId==d.ReceivingRoomId&&r.BranchId==d.BranchId).Select(r=>r.Code).SingleOrDefaultAsync(ct),
            department=await db.Departments.Where(x=>x.DepartmentId==d.DepartmentId&&x.BranchId==d.BranchId).Select(x=>x.Name).SingleOrDefaultAsync(ct),
            warehouse=await db.Warehouses.Where(w=>w.WarehouseId==d.SourceWarehouseId&&w.BranchId==d.BranchId).Select(w=>w.Name).SingleOrDefaultAsync(ct)};
    }
}
