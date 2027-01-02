using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class StaffSupplyService
{
    internal async Task ValidateMaintenanceMaterials(WorkItem work,CancellationToken ct)
    {
        // Repairs with no material request retain their existing completion flow.
        // A repair with a posted issue must explicitly account for actual use (including zero).
        var issued=await (from request in db.InventoryDocuments join issue in db.InventoryDocuments on request.DocumentId equals issue.SourceDocumentId
            where request.SourceWorkId==work.WorkId&&request.Kind=="MATERIAL_REQUEST"&&issue.Kind=="ISSUE"&&issue.PostedAt!=null select issue.DocumentId).AnyAsync(ct);
        if(issued){
            var confirmation=await db.AuditLogs.Where(a=>a.EntityType=="WorkItem"&&a.EntityKey==work.WorkId.ToString()&&a.Action=="WORK_MATERIALS_CONFIRMED").OrderByDescending(a=>a.AuditId).FirstOrDefaultAsync(ct);
            var issueIds=await (from request in db.InventoryDocuments join issue in db.InventoryDocuments on request.DocumentId equals issue.SourceDocumentId
                where request.SourceWorkId==work.WorkId&&request.Kind=="MATERIAL_REQUEST"&&issue.Kind=="ISSUE"&&issue.PostedAt!=null select issue.DocumentId.ToString()).ToArrayAsync(ct);
            Output.Require(confirmation!=null&&!await db.AuditLogs.AnyAsync(a=>a.EntityType=="MaterialReceipt"&&issueIds.Contains(a.EntityKey)&&a.AuditId>confirmation.AuditId,ct)
                &&!await db.InventoryDocuments.AnyAsync(d=>issueIds.Contains(d.DocumentId.ToString())&&d.PostedAt>confirmation.OccurredAt,ct),"MATERIAL_CONSUMPTION_REQUIRED");
        }
    }
    private async Task<SupplyIssueQuantity[]> OperationalRequirements(WorkItem work,CancellationToken ct)
    {
        if(work.Kind!="CLEANING"||work.RoomId==null)return [];
        // Active room norms describe requirements only. They never create an issue or a balance.
        var capacity=await (from r in db.Rooms join t in db.RoomTypes on r.RoomTypeId equals t.RoomTypeId where r.RoomId==work.RoomId select t.Capacity).SingleAsync(ct);
        return await db.SupplyConfigurations.AsNoTracking().Where(c=>c.BranchId==work.BranchId&&c.IsActive&&c.IsCurrent&&c.SupplyGroup=="A"&&c.ItemId!=null
            &&db.ItemLifecycleProfiles.Any(p=>p.BranchId==work.BranchId&&p.ItemId==c.ItemId&&p.Classification=="CONSUMABLE"))
            .Select(c=>new SupplyIssueQuantity(c.ItemId!.Value,c.PerGuestQuantity*capacity)).ToArrayAsync(ct);
    }

    private async Task<WorkItem> MaterialWork(long workId,CancellationToken ct)
    {
        var work=await db.WorkItems.SingleOrDefaultAsync(w=>w.WorkId==workId,ct)??throw new ApiException(404,"WORK_NOT_FOUND");
        Output.Require(work.Kind is "CLEANING" or "REWORK" or "MAINTENANCE","MATERIAL_WORK_REQUIRED",400);
        Output.Require(await db.WorkAssignments.AnyAsync(a=>a.WorkId==workId&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE",ct),"CURRENT_ASSIGNEE_REQUIRED",403);
        await access.Require(work.Kind=="MAINTENANCE"?"MAINTENANCE_EXECUTE":"CLEANING_EXECUTE",work.BranchId,true,ct);
        return work;
    }

    private IQueryable<Department> WorkDepartments(long branchId)
    {
        var now = Now;
        return from department in db.Departments.AsNoTracking()
               where department.BranchId == branchId && department.IsActive &&
                   db.Memberships.Any(m => m.UserId == actor.Id && m.BranchId == branchId &&
                       m.DepartmentId == department.DepartmentId && m.Kind == "EMPLOYMENT" &&
                       m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now))
               select department;
    }

    private sealed record MaintenanceMaterial(long ItemId, string Name, long BaseUnitId, string Unit, string CategoryCode);

    private IQueryable<MaintenanceMaterial> MaintenanceMaterials(long branchId, long[]? ids = null)
    {
        var items = db.InventoryItems.AsNoTracking().Where(i => i.IsActive);
        if (ids != null) items = items.Where(i => ids.Contains(i.ItemId));
        return from item in items
               join category in db.ReferenceValues on item.CategoryId equals category.ReferenceId
               join unit in db.ReferenceValues on item.BaseUnitId equals unit.ReferenceId
               join profile in db.ItemLifecycleProfiles on item.ItemId equals profile.ItemId
               where category.Kind == "ITEM_CATEGORY" && category.Code == "MAINTENANCE" && category.IsActive
                   && unit.Kind == "UOM" && unit.IsActive && profile.BranchId == branchId
                   && (profile.Classification == "CONSUMABLE" || profile.Classification == "REUSABLE")
               orderby item.Name, item.ItemId
               select new MaintenanceMaterial(item.ItemId, item.Name, item.BaseUnitId, unit.Name, category.Code);
    }

    public async Task<object> WorkMaterials(long workId,CancellationToken ct)
    {
        var work=await MaterialWork(workId,ct);
        var balances=await (from b in db.StaffSupplyBalances.AsNoTracking() join a in db.StaffSupplyAllocations on b.AllocationId equals a.AllocationId
            join i in db.InventoryItems on b.ItemId equals i.ItemId
            where a.UserId==actor.Id&&a.BranchId==work.BranchId&&a.Status!="CLOSED" select new{balance=b,i.Name}).ToArrayAsync(ct);
        var holdings=new List<object>();
        foreach(var row in balances)holdings.Add(new{row.balance.BalanceId,row.balance.ItemId,itemName=row.Name,available=await StockBatchAccounting.StaffAvailable(db,row.balance,Now,ct)});
        var warehouses=await db.Warehouses.AsNoTracking().Where(w=>w.BranchId==work.BranchId&&w.IsActive).Select(w=>new{w.WarehouseId,w.Name}).ToArrayAsync(ct);
        object items = work.Kind == "MAINTENANCE"
            ? await MaintenanceMaterials(work.BranchId).ToArrayAsync(ct)
            : await db.InventoryItems.AsNoTracking().Where(i=>i.IsActive&&db.ItemLifecycleProfiles.Any(p=>p.BranchId==work.BranchId&&p.ItemId==i.ItemId&&p.Classification=="CONSUMABLE")).Select(i=>new{i.ItemId,i.Name}).ToArrayAsync(ct);
        var departments = await WorkDepartments(work.BranchId).Select(d => new { d.DepartmentId, d.Name }).ToArrayAsync(ct);
        var requests = await db.InventoryDocuments.AsNoTracking()
            .Where(d => d.BranchId == work.BranchId && d.SourceWorkId == workId && d.Kind == "MATERIAL_REQUEST" && d.CreatedBy == actor.Id)
            .OrderByDescending(d => d.DocumentId).Take(100)
            .Select(d => new {
                d.DocumentId, d.DocumentNo, d.Status, d.Reason, d.CreatedAt, d.RowVersion,
                // Line saves are not a step the technician follows.
                last = (from entry in db.DocumentEvents
                        join user in db.Users on entry.ActorUserId equals user.UserId
                        where entry.DocumentId == d.DocumentId && entry.EventType != "LINE_SAVED"
                        orderby entry.DocumentEventId descending
                        select new { entry.OccurredAt, entry.Reason, actor = user.FullName }).FirstOrDefault(),
                history = (from entry in db.DocumentEvents
                           join user in db.Users on entry.ActorUserId equals user.UserId
                           where entry.DocumentId == d.DocumentId && entry.EventType != "LINE_SAVED"
                           orderby entry.DocumentEventId descending
                           select new { id = entry.DocumentEventId, type = entry.EventType, at = entry.OccurredAt, entry.Reason, actor = user.FullName }).Take(50).ToArray(),
                lines = (from line in db.InventoryDocumentLines
                         join item in db.InventoryItems on line.ItemId equals item.ItemId
                         join unit in db.ReferenceValues on line.UnitId equals unit.ReferenceId
                         where line.DocumentId == d.DocumentId
                         orderby line.LineNo
                         select new { line.LineId, line.ItemId, item.Name, unit = unit.Name, quantity = line.RequestedQty ?? line.ActualQty, approved = line.ApprovedQty }).ToArray()
            }).ToArrayAsync(ct);
        var handovers = work.Kind == "MAINTENANCE" ? await OpenHandovers(work.BranchId, workId, ct) : [];
        // The request that changed last is the one the technician has to follow.
        var ordered = requests.OrderByDescending(d => d.last?.OccurredAt ?? d.CreatedAt).ThenByDescending(d => d.DocumentId)
            .Select(d => new {
                d.DocumentId, d.DocumentNo, d.Status, d.Reason, d.lines, d.RowVersion, d.history,
                changedAt = d.last?.OccurredAt ?? d.CreatedAt,
                changedBy = d.last?.actor,
                note = d.Status is "REJECTED" or "NEEDS_INFORMATION" or "CANCELLED" or "REMAINDER_CLOSED" ? d.last?.Reason : null,
                handovers = handovers.Where(h => h.SourceDocumentId == d.DocumentId).ToArray()
            }).ToArray();
        return new{work.BranchId,warehouses,items,departments,requests=ordered,holdings,requirements=await OperationalRequirements(work,ct),
            confirmed=await db.AuditLogs.AnyAsync(a=>a.EntityType=="WorkItem"&&a.EntityKey==workId.ToString()&&a.Action=="WORK_MATERIALS_CONFIRMED",ct)};
    }

    public Task<object> RequestWorkMaterials(long workId,WorkMaterialRequest input,CancellationToken ct)=>atomic.Run<object>(async()=>{
        Output.Key(input.OperationKey);await Lock(db,ct);var work=await MaterialWork(workId,ct);
        var payload=JsonSerializer.Serialize(new{workId,input});
        var prior=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="WorkMaterialRequest"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(prior!=null){Output.Require(prior.BeforeJson==payload,"IDEMPOTENCY_KEY_REUSED");return new{documentId=long.Parse(prior.EntityKey),alreadyApplied=true};}
        Output.Require(!WorkRules.Terminal.Contains(work.Status),"WORK_EXECUTION_REQUIRED");
        Output.Require(!input.Draft||work.Kind=="MAINTENANCE","MATERIAL_WORK_REQUIRED",400);
        var warehouseId = input.WarehouseId;
        var departmentId = input.DepartmentId;
        var reason = input.Reason;
        var lines = input.Lines ?? [new SupplyIssueQuantity(input.ItemId, input.Quantity)];
        Output.Require(lines.Count is > 0 and <= 100 &&
            lines.All(l => l != null && l.ItemId > 0 && l.Quantity > 0 && SupplyMath.ValidQuantity(l.Quantity)) &&
            lines.Select(l => l.ItemId).Distinct().Count() == lines.Count, "INVALID_QUANTITY", 400);
        if (input.Lines != null)
        {
            Output.Require(work.Kind == "MAINTENANCE" && input.ItemId == 0 && input.Quantity == 0,
                "MATERIAL_WORK_REQUIRED", 400);
            var warehouses = await db.Warehouses.AsNoTracking().Where(w => w.BranchId == work.BranchId && w.IsActive)
                .Select(w => w.WarehouseId).Take(2).ToArrayAsync(ct);
            Output.Require(warehouses.Length == 1, "BRANCH_REQUIRES_ONE_ACTIVE_WAREHOUSE");
            warehouseId = warehouses[0];
            var departments = await WorkDepartments(work.BranchId).Select(d => d.DepartmentId).ToArrayAsync(ct);
            departmentId = departments.Length == 1 ? departments[0] : work.DepartmentId ?? 0;
            Output.Require(departments.Contains(departmentId), "REQUESTER_DEPARTMENT_MEMBERSHIP_REQUIRED", 403);
            reason = $"Yêu cầu vật tư bảo trì cho công việc {work.Title}";
        }
        Output.Reason(reason);
        long[]? recipients = null;
        Dictionary<long, long> units;
        if (work.Kind == "MAINTENANCE")
        {
            Output.Require(lines.All(l => decimal.Truncate(l.Quantity) == l.Quantity), "INTEGER_QUANTITY_REQUIRED", 400);
            var ids = lines.Select(l => l.ItemId).ToArray();
            units = await MaintenanceMaterials(work.BranchId, ids).ToDictionaryAsync(i => i.ItemId, i => i.BaseUnitId, ct);
            Output.Require(units.Count == lines.Count, "MATERIAL_ITEM_NOT_ELIGIBLE", 400);
            recipients = await documents.RequireMaterialStorekeeperQueue(work.BranchId, ct);
        }
        else
        {
            Output.Require(await db.ItemLifecycleProfiles.AnyAsync(p=>p.BranchId==work.BranchId&&p.ItemId==input.ItemId&&p.Classification=="CONSUMABLE",ct),"CONSUMABLE_CLASSIFICATION_REQUIRED");
            var item=await db.InventoryItems.SingleOrDefaultAsync(i=>i.ItemId==input.ItemId&&i.IsActive,ct)??throw new ApiException(409,"ITEM_UNAVAILABLE");
            units = new() { [item.ItemId] = item.BaseUnitId };
        }
        var created=(ResourceDto)await documents.Create(new(work.BranchId,"MATERIAL_REQUEST",departmentId,warehouseId,null,null,workId,null,reason,null),ct);
        var id=Convert.ToInt64(created.Fields["documentId"]);var request=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id,ct);
        foreach (var line in lines)
            await documents.Line(id, null, new(Convert.ToBase64String(request.RowVersion), line.ItemId,
                units[line.ItemId], line.Quantity, null, null), ct);
        if(!input.Draft)await documents.Act(id,"submit",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),recipients,ct);
        audit.Add("WorkMaterialRequest",id,input.Draft?"DRAFTED":"REQUESTED",work.BranchId,before:JsonSerializer.Deserialize<JsonElement>(payload),key:input.OperationKey);
        await db.SaveChangesAsync(ct);return new{documentId=id,alreadyApplied=false};
    },ct);

    /// <summary>Edits and optionally sends a request the storekeeper is not handling at the moment.</summary>
    public Task<object> UpdateWorkMaterials(long workId,long documentId,UpdateWorkMaterialRequest input,CancellationToken ct)=>atomic.Run<object>(async()=>{
        Output.Key(input.OperationKey);await Lock(db,ct);var work=await MaterialWork(workId,ct);
        var payload=JsonSerializer.Serialize(new{workId,documentId,input});
        var prior=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="WorkMaterialRequest"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(prior!=null){Output.Require(prior.BeforeJson==payload,"IDEMPOTENCY_KEY_REUSED");return new{documentId,alreadyApplied=true};}
        Output.Require(work.Kind=="MAINTENANCE","MATERIAL_WORK_REQUIRED",400);
        Output.Require(!WorkRules.Terminal.Contains(work.Status),"WORK_EXECUTION_REQUIRED");
        Output.Require(input.Lines!=null||input.Submit,"INVALID_QUANTITY",400);
        var request=await db.InventoryDocuments.SingleOrDefaultAsync(d=>d.DocumentId==documentId&&d.SourceWorkId==workId
            &&d.BranchId==work.BranchId&&d.Kind=="MATERIAL_REQUEST"&&d.ReceivingRoomId==null,ct)??throw new ApiException(404,"DOCUMENT_NOT_FOUND");
        Output.Require(request.CreatedBy==actor.Id,"DOCUMENT_OWNER_REQUIRED",403);
        Output.Version(request.RowVersion,input.RowVersion);
        Output.Require(request.Status is "DRAFT" or "NEEDS_INFORMATION","DOCUMENT_NOT_EDITABLE");
        if(input.Lines is {} lines){
            Output.Require(lines.Count is >0 and <=100&&lines.All(l=>l!=null&&l.ItemId>0&&l.Quantity>0&&SupplyMath.ValidQuantity(l.Quantity))
                &&lines.Select(l=>l.ItemId).Distinct().Count()==lines.Count,"INVALID_QUANTITY",400);
            Output.Require(lines.All(l=>decimal.Truncate(l.Quantity)==l.Quantity),"INTEGER_QUANTITY_REQUIRED",400);
            var ids=lines.Select(l=>l.ItemId).ToArray();
            var units=await MaintenanceMaterials(work.BranchId,ids).ToDictionaryAsync(i=>i.ItemId,i=>i.BaseUnitId,ct);
            Output.Require(units.Count==lines.Count,"MATERIAL_ITEM_NOT_ELIGIBLE",400);
            var saved=await db.InventoryDocumentLines.Where(l=>l.DocumentId==documentId).ToArrayAsync(ct);
            db.InventoryDocumentLines.RemoveRange(saved.Where(l=>!ids.Contains(l.ItemId)));
            await db.SaveChangesAsync(ct);
            foreach(var line in lines)
                await documents.Line(documentId,saved.FirstOrDefault(l=>l.ItemId==line.ItemId)?.LineId,
                    new(Convert.ToBase64String(request.RowVersion),line.ItemId,units[line.ItemId],line.Quantity,null,null),ct);
        }
        if(input.Submit){
            var recipients=await documents.RequireMaterialStorekeeperQueue(work.BranchId,ct);
            await documents.Act(documentId,"submit",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),recipients,ct);
        }
        audit.Add("WorkMaterialRequest",documentId,input.Submit?"REQUESTED":"DRAFTED",work.BranchId,before:JsonSerializer.Deserialize<JsonElement>(payload),key:input.OperationKey);
        await db.SaveChangesAsync(ct);return new{documentId,alreadyApplied=false};
    },ct);

    public Task<object> RecordUse(long workId,RecordMaterialUseRequest input,CancellationToken ct)=>atomic.Run<object>(async()=>{
        Output.Key(input.OperationKey);await Lock(db,ct);var work=await MaterialWork(workId,ct);
        var payload=JsonSerializer.Serialize(new{workId,input});
        var retry=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="WorkItem"&&a.Action=="WORK_MATERIALS_CONFIRMED"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(retry!=null){Output.Require(retry.BeforeJson==payload,"IDEMPOTENCY_KEY_REUSED");return new{workId,alreadyApplied=true};}
        if(work.Kind is "CLEANING" or "REWORK"){
            var amenityCodes=WorkService.CleaningMaterials.Where(i=>!i.Linen).Select(i=>i.Code).ToArray();
            var balanceIds=input.Lines.Select(l=>l.BalanceId).ToArray();
            Output.Require(!await (from b in db.StaffSupplyBalances join i in db.InventoryItems on b.ItemId equals i.ItemId
                where balanceIds.Contains(b.BalanceId)&&amenityCodes.Contains(i.Code) select b.BalanceId).AnyAsync(ct),"ROOM_AMENITY_CHECKLIST_REQUIRED",409);
        }
        Output.Require(work.Status is "IN_PROGRESS" or "ON_HOLD","WORK_EXECUTION_REQUIRED");
        if(work.Kind is not ("CLEANING" or "REWORK")||!await HotelOps.Api.Compact.Security.CleaningContinuationAccess.CanFinishExisting(db,actor,clock,workId,work.BranchId,ct))
            await HotelOps.Api.Compact.Security.ShiftCommandAccess.Require(db,actor.Id,work.BranchId,Now,ct);
        Output.Require(input.Lines.Count<=100&&input.Lines.Select(l=>l.BalanceId).Distinct().Count()==input.Lines.Count
            &&input.Lines.All(l=>l.Quantity>0&&SupplyMath.ValidQuantity(l.Quantity)),"INVALID_USAGE_QUANTITIES",400);
        Output.Require(!await db.SupplyReservations.AnyAsync(r=>r.WorkId==workId&&r.Status!="RELEASED",ct),"HISTORICAL_MATERIALS_ALREADY_RECORDED");
        var confirmed=await db.AuditLogs.AnyAsync(a=>a.EntityType=="WorkItem"&&a.EntityKey==workId.ToString()&&a.Action=="WORK_MATERIALS_CONFIRMED",ct);
        Output.Require(!confirmed||input.Additional,"WORK_MATERIALS_ALREADY_CONFIRMED");
        Output.Require(!input.Additional||confirmed,"ADDITIONAL_USAGE_REQUIRED",400);
        if(input.Additional)Output.Reason(input.Note);
        var selected=new List<(StaffSupplyBalance Balance,decimal Quantity)>();
        foreach(var line in input.Lines){
            var balance=await (from b in db.StaffSupplyBalances join a in db.StaffSupplyAllocations on b.AllocationId equals a.AllocationId
                where b.BalanceId==line.BalanceId&&a.UserId==actor.Id&&a.BranchId==work.BranchId&&a.Status!="CLOSED" select b).SingleOrDefaultAsync(ct)
                ??throw new ApiException(403,"SUPPLY_OWNER_REQUIRED");
            var available=await StockBatchAccounting.StaffAvailable(db,balance,Now,ct);
            Output.Require(line.Quantity<=available,"STAFF_SUPPLIES_INSUFFICIENT");
            SupplyMath.RequireWhole(line.Quantity,available);
            selected.Add((balance,line.Quantity));
        }
        var requirements=await OperationalRequirements(work,ct);var usable=input.RoomUsableQuantities??[];
        Output.Require(usable.Select(l=>l.ItemId).Distinct().Count()==usable.Count&&usable.All(l=>l.Quantity>=0&&SupplyMath.ValidQuantity(l.Quantity)&&requirements.Any(r=>r.ItemId==l.ItemId)),"INVALID_ROOM_ASSESSMENT",400);
        foreach(var requirement in requirements){
            var present=usable.SingleOrDefault(l=>l.ItemId==requirement.ItemId)?.Quantity??0;
            var used=selected.Where(l=>l.Balance.ItemId==requirement.ItemId).Sum(l=>l.Quantity);
            Output.Require(used==Math.Max(0,requirement.Quantity-present),"ROOM_REPLENISHMENT_MISMATCH");
        }
        foreach(var entry in selected){
            entry.Balance.Used+=entry.Quantity;
            var ledger=new StaffSupplyLedger{BalanceId=entry.Balance.BalanceId,Kind="USE",Quantity=entry.Quantity,WorkId=workId,
                OperationKey=input.OperationKey,ActorUserId=actor.Id,OccurredAt=Now};
            db.StaffSupplyLedgers.Add(ledger);await db.SaveChangesAsync(ct);await new StockBatchAccounting(db,clock).Consume(ledger,ct);
        }
        audit.Add("WorkItem",workId,"WORK_MATERIALS_CONFIRMED",work.BranchId,before:JsonSerializer.Deserialize<JsonElement>(payload),after:new{input.Lines,requirements,usable,input.Note},key:input.OperationKey);
        await db.SaveChangesAsync(ct);return new{workId,alreadyApplied=false};
    },ct);
}
