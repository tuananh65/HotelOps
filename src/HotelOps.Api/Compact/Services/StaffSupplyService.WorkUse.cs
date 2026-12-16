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

    public async Task<object> WorkMaterials(long workId,CancellationToken ct)
    {
        var work=await MaterialWork(workId,ct);
        var balances=await (from b in db.StaffSupplyBalances.AsNoTracking() join a in db.StaffSupplyAllocations on b.AllocationId equals a.AllocationId
            join i in db.InventoryItems on b.ItemId equals i.ItemId
            where a.UserId==actor.Id&&a.BranchId==work.BranchId&&a.Status!="CLOSED" select new{balance=b,i.Name}).ToArrayAsync(ct);
        var holdings=new List<object>();
        foreach(var row in balances)holdings.Add(new{row.balance.BalanceId,row.balance.ItemId,itemName=row.Name,available=await StockBatchAccounting.StaffAvailable(db,row.balance,Now,ct)});
        var now=Now;
        var warehouses=await db.Warehouses.AsNoTracking().Where(w=>w.BranchId==work.BranchId&&w.IsActive).Select(w=>new{w.WarehouseId,w.Name}).ToArrayAsync(ct);
        var items=await db.InventoryItems.AsNoTracking().Where(i=>i.IsActive&&db.ItemLifecycleProfiles.Any(p=>p.BranchId==work.BranchId&&p.ItemId==i.ItemId&&p.Classification=="CONSUMABLE")).Select(i=>new{i.ItemId,i.Name}).ToArrayAsync(ct);
        var departments=await (from m in db.Memberships.AsNoTracking() join d in db.Departments on m.DepartmentId equals d.DepartmentId
            where m.UserId==actor.Id&&m.BranchId==work.BranchId&&m.Kind=="EMPLOYMENT"&&m.ValidFrom<=now&&(m.ValidTo==null||m.ValidTo>now)&&d.IsActive
            select new{d.DepartmentId,d.Name}).Distinct().ToArrayAsync(ct);
        var requests=await db.InventoryDocuments.AsNoTracking().Where(d=>d.SourceWorkId==workId&&d.Kind=="MATERIAL_REQUEST"&&d.CreatedBy==actor.Id).OrderByDescending(d=>d.DocumentId).Take(100).Select(d=>new{d.DocumentId,d.DocumentNo,d.Status}).ToArrayAsync(ct);
        return new{work.BranchId,warehouses,items,departments,requests,holdings,requirements=await OperationalRequirements(work,ct),
            confirmed=await db.AuditLogs.AnyAsync(a=>a.EntityType=="WorkItem"&&a.EntityKey==workId.ToString()&&a.Action=="WORK_MATERIALS_CONFIRMED",ct)};
    }

    public Task<object> RequestWorkMaterials(long workId,WorkMaterialRequest input,CancellationToken ct)=>atomic.Run<object>(async()=>{
        Output.Key(input.OperationKey);await Lock(db,ct);var work=await MaterialWork(workId,ct);
        var payload=JsonSerializer.Serialize(new{workId,input});
        var prior=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.EntityType=="WorkMaterialRequest"&&a.ActorUserId==actor.Id&&a.OperationKey==input.OperationKey,ct);
        if(prior!=null){Output.Require(prior.BeforeJson==payload,"IDEMPOTENCY_KEY_REUSED");return new{documentId=long.Parse(prior.EntityKey),alreadyApplied=true};}
        Output.Require(!WorkRules.Terminal.Contains(work.Status),"WORK_EXECUTION_REQUIRED");
        Output.Require(input.Quantity>0&&SupplyMath.ValidQuantity(input.Quantity),"INVALID_QUANTITY",400);Output.Reason(input.Reason);
        Output.Require(await db.ItemLifecycleProfiles.AnyAsync(p=>p.BranchId==work.BranchId&&p.ItemId==input.ItemId&&p.Classification=="CONSUMABLE",ct),"CONSUMABLE_CLASSIFICATION_REQUIRED");
        var item=await db.InventoryItems.SingleOrDefaultAsync(i=>i.ItemId==input.ItemId&&i.IsActive,ct)??throw new ApiException(409,"ITEM_UNAVAILABLE");
        var created=(ResourceDto)await documents.Create(new(work.BranchId,"MATERIAL_REQUEST",input.DepartmentId,input.WarehouseId,null,null,workId,null,input.Reason,null),ct);
        var id=Convert.ToInt64(created.Fields["documentId"]);var request=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id,ct);
        await documents.Line(id,null,new(Convert.ToBase64String(request.RowVersion),item.ItemId,item.BaseUnitId,input.Quantity,null,null),ct);
        await documents.Act(id,"submit",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),ct);
        audit.Add("WorkMaterialRequest",id,"REQUESTED",work.BranchId,before:JsonSerializer.Deserialize<JsonElement>(payload),key:input.OperationKey);
        await db.SaveChangesAsync(ct);return new{documentId=id,alreadyApplied=false};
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
            Output.Require(line.Quantity<=await StockBatchAccounting.StaffAvailable(db,balance,Now,ct),"STAFF_SUPPLIES_INSUFFICIENT");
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
