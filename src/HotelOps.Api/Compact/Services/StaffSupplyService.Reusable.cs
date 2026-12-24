using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;
public sealed partial class StaffSupplyService
{
    private async Task<StaffReusableBalanceDto[]> ReusableBalances(StaffSupplyAllocation allocation,CancellationToken ct)
    {
        var positions=db.ReusablePositions.AsNoTracking().Where(p=>p.BranchId==allocation.BranchId
            &&p.UserId==allocation.UserId&&(p.Status=="STAFF_HOLDING"||p.Status=="DIRTY"||p.Status=="DAMAGED"));
        var balances=await (from p in positions
            join i in db.InventoryItems on p.ItemId equals i.ItemId
            orderby i.Name,p.Status
            select new StaffReusableBalanceDto(p.PositionId,p.ItemId,i.Code,i.Name,p.Status,p.Quantity)).ToArrayAsync(ct);
        if(balances.Length==0)return [];

        // Positions persist across shifts. Only movements in this assignment contribute to the counters.
        var shift=await db.WorkdayAssignments.AsNoTracking()
            .Where(a=>a.AssignmentId==allocation.AssignmentId&&a.UserId==allocation.UserId)
            .Select(a=>new{a.StartedAt,a.EndedAt}).SingleAsync(ct);
        var start=shift.StartedAt??allocation.CreatedAt;
        var movements=db.ReusableMovements.AsNoTracking().Where(m=>m.BranchId==allocation.BranchId
            &&m.OccurredAt>=start&&(shift.EndedAt==null||m.OccurredAt<=shift.EndedAt));
        var audits=db.AuditLogs.AsNoTracking().Where(a=>a.BranchId==allocation.BranchId);
        // A warehouse handover to IN_TRANSIT is not a receipt. Older shifts handed tools directly to staff.
        var incoming=await (from m in movements
            join target in positions on m.DestinationPositionId equals target.PositionId
            join source in db.ReusablePositions on m.SourcePositionId equals source.PositionId
            where target.Status=="STAFF_HOLDING"&&(m.Kind=="RECEIPT"||source.WarehouseId!=null&&source.Status=="READY")
            select new{
                target.PositionId,m.Quantity,
                Receipt=audits.Where(a=>a.EntityType=="MaterialReceipt"&&a.Action=="RECEIVED"
                    &&a.ActorUserId==allocation.UserId&&a.OperationKey==m.OperationKey).Select(a=>a.AfterJson).FirstOrDefault(),
                InitialHandover=m.Kind=="HANDOVER"&&audits.Any(a=>a.EntityType=="StaffSupplyAllocation"
                    &&a.EntityKey==allocation.AllocationId.ToString()&&a.Action=="REUSABLE_INITIAL_HANDOVER"&&a.OperationKey==m.OperationKey),
                Request=(from line in db.InventoryDocumentLines
                    join issue in db.InventoryDocuments on line.DocumentId equals issue.DocumentId
                    join a in audits on issue.SourceDocumentId.ToString() equals a.EntityKey
                    where line.LineId==m.DocumentLineId&&issue.BranchId==allocation.BranchId&&issue.Kind=="ISSUE"
                        &&a.EntityType=="PersonalMaterialRequest"&&a.Action=="REQUESTED"&&a.ActorUserId==allocation.UserId
                    select a.AfterJson).FirstOrDefault()
            }).ToArrayAsync(ct);
        var received=incoming.Where(m=>m.Receipt==null||JsonSerializer.Deserialize<ReceiptSnapshot>(m.Receipt)?.AllocationId==allocation.AllocationId)
            .ToLookup(m=>m.PositionId,m=>new{m.Quantity,Initial=m.InitialHandover||m.Request!=null&&IsInitialPersonalReceipt(m.Request)});
        var outflows=await (from m in movements
            join source in positions on m.SourcePositionId equals source.PositionId
            join target in db.ReusablePositions on m.DestinationPositionId equals target.PositionId
            where target.Status!="WRITTEN_OFF"&&(target.WarehouseId!=null||target.RoomId!=null&&target.Status=="IN_USE")
            group new{m.Quantity,target.WarehouseId} by source.PositionId into g
            select new{
                PositionId=g.Key,
                Used=g.Sum(m=>m.WarehouseId==null?m.Quantity:0),
                Returned=g.Sum(m=>m.WarehouseId!=null?m.Quantity:0)
            }).ToDictionaryAsync(m=>m.PositionId,ct);
        return balances.Select(p=>{
            var entries=received[p.PositionId];
            var totals=outflows.GetValueOrDefault(p.PositionId);
            return p with{
                InitialIssued=entries.Where(m=>m.Initial).Sum(m=>m.Quantity),
                AdditionalIssued=entries.Where(m=>!m.Initial).Sum(m=>m.Quantity),
                Used=totals?.Used??0,
                Returned=totals?.Returned??0
            };
        }).Where(p=>p.Quantity>0||p.Used>0||p.Returned>0).ToArray();
    }

    private async Task AllocateReusableForTask(StaffSupplyAllocation allocation,long workId,int capacity,Guid key,CancellationToken ct)
    {
        // Work identity, not the caller's retry key, owns the one placement.
        if(await db.AuditLogs.AnyAsync(a=>a.EntityType=="WorkItem"&&a.EntityKey==workId.ToString()
            &&a.Action=="REUSABLE_TASK_PLACED",ct))return;
        var work=await db.WorkItems.SingleAsync(w=>w.WorkId==workId&&w.BranchId==allocation.BranchId,ct);
        Output.Require(work.RoomId!=null,"ROOM_REQUIRED");
        var configuration=await ReusableAllocationSnapshot(allocation,ct);
        var accounting=new ReusableAccounting(db,clock);
        var placementPlan=new List<(long ItemId,decimal Quantity)>();
        foreach(var c in configuration.Where(c=>c.SupplyGroup=="A")){
            Output.Require(c.ItemId!=null&&c.WarehouseId!=null&&c.PerGuestQuantity>0,"FILL_SUPPLY_CONFIGURATION_INCOMPLETE");
            var required=SupplyMath.Required(capacity,c.PerGuestQuantity);
            // Preserve a manual placement made before automatic placement was introduced.
            var placed=await (from m in db.ReusableMovements join p in db.ReusablePositions on m.DestinationPositionId equals p.PositionId
                where m.WorkId==workId&&m.ItemId==c.ItemId&&p.RoomId==work.RoomId&&p.Status=="IN_USE"
                select (decimal?)m.Quantity).SumAsync(ct)??0;
            var remaining=Math.Max(0,required-placed);
            if(remaining==0)continue;
            var held=await db.ReusablePositions.AsNoTracking().Where(p=>p.BranchId==allocation.BranchId
                &&p.ItemId==c.ItemId&&p.UserId==allocation.UserId&&p.Status=="STAFF_HOLDING")
                .Select(p=>(decimal?)p.Quantity).SingleOrDefaultAsync(ct)??0;
            Output.Require(held>=remaining,"STAFF_SUPPLIES_INSUFFICIENT",409);
            Output.Require(await ReusableMissingCustody.RoomUnavailable(db,allocation.BranchId,work.RoomId!.Value,c.ItemId!.Value,ct)==0,
                "REUSABLE_ROOM_DISCREPANCY",409);
            Output.Require(!await ReusableShelfLifePolicy.Overdue(db,allocation.BranchId,c.ItemId.Value,Now,ct),
                "REUSABLE_SHELF_REVIEW_REQUIRED",409);
            placementPlan.Add((c.ItemId!.Value,remaining));
        }
        // Recovery can catch shortages inside its outer transaction. Check every line
        // before creating positions or moving any part of the kit.
        foreach(var entry in placementPlan){
            var remaining=entry.Quantity;
            var held=await accounting.Position(allocation.BranchId,entry.ItemId,"STAFF_HOLDING",null,allocation.UserId,null,ct);
            var room=await accounting.Position(allocation.BranchId,entry.ItemId,"IN_USE",null,null,work.RoomId,ct);
            var dirty=await accounting.Position(allocation.BranchId,entry.ItemId,"DIRTY",null,allocation.UserId,null,ct);
            var collected=Math.Min(room.Quantity,remaining);
            if(collected>0)await accounting.Move(room,dirty,collected,allocation.UserId,Guid.NewGuid(),"REPLACEMENT",
                $"Thu đồ đã dùng khi nhận công việc {workId}",ct,work:workId);
            await accounting.Move(held,room,remaining,allocation.UserId,Guid.NewGuid(),"MOVE",
                $"Đặt bộ sạch khi nhận công việc {workId}",ct,work:workId);
        }
        var snapshot=new{allocation.AllocationId,allocation.UserId,capacity};
        if(actor.Request==null)db.AuditLogs.Add(new AuditLog{ActorUserId=null,BranchId=allocation.BranchId,EntityType="WorkItem",EntityKey=workId.ToString(),
            Action="REUSABLE_TASK_PLACED",OperationKey=key,OccurredAt=Now,AfterJson=System.Text.Json.JsonSerializer.Serialize(snapshot)});
        else audit.Add("WorkItem",workId,"REUSABLE_TASK_PLACED",allocation.BranchId,after:snapshot,key:key);
        await db.SaveChangesAsync(ct);
    }
    internal async Task<SupplyConfiguration[]> ReusableAllocationSnapshot(StaffSupplyAllocation allocation,CancellationToken ct)
    {
        var json=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="StaffSupplyAllocation"&&a.EntityKey==allocation.AllocationId.ToString()&&a.Action=="REUSABLE_CONFIGURATION_SNAPSHOT")
            .OrderBy(a=>a.AuditId).Select(a=>a.AfterJson).FirstOrDefaultAsync(ct);
        if(json!=null)return System.Text.Json.JsonSerializer.Deserialize<SupplyConfiguration[]>(json,new System.Text.Json.JsonSerializerOptions{PropertyNameCaseInsensitive=true})??[];
        // Recover from the immutable pre-cutover shift snapshot, never today's changed configuration.
        var old=await db.StaffSupplyBalances.AsNoTracking().Where(b=>b.AllocationId==allocation.AllocationId&&db.ItemLifecycleProfiles.Any(p=>p.BranchId==allocation.BranchId&&p.ItemId==b.ItemId&&p.Classification=="REUSABLE")).ToArrayAsync(ct);
        var result=new List<SupplyConfiguration>();
        foreach(var balance in old){
            var c=await db.SupplyConfigurations.AsNoTracking().SingleAsync(c=>c.ConfigurationId==balance.ConfigurationId,ct);
            result.Add(c);
        }
        audit.Add("StaffSupplyAllocation",allocation.AllocationId,"REUSABLE_CONFIGURATION_SNAPSHOT",allocation.BranchId,after:result);
        return result.ToArray();
    }
    private Task<SupplyConfiguration[]> ReusableShiftConfiguration(long branch,CancellationToken ct)=>db.SupplyConfigurations.AsNoTracking()
        .Where(c=>c.BranchId==branch&&c.IsCurrent&&c.IsActive&&c.SupplyGroup=="A"&&c.ItemId!=null
            &&db.ItemLifecycleProfiles.Any(p=>p.BranchId==branch&&p.ItemId==c.ItemId&&p.Classification=="REUSABLE"))
        .OrderBy(c=>c.ItemId).ToArrayAsync(ct);

    private async Task<bool> ReusableShiftAvailable(SupplyConfiguration configuration,CancellationToken ct)
    {
        if(configuration.ItemId==null||configuration.UnitId==null||configuration.InitialQuantity<=0||configuration.PerGuestQuantity<=0
            ||!SupplyMath.ValidQuantity(configuration.InitialQuantity)||!SupplyMath.ValidQuantity(configuration.PerGuestQuantity)
            ||decimal.Truncate(configuration.InitialQuantity)!=configuration.InitialQuantity||decimal.Truncate(configuration.PerGuestQuantity)!=configuration.PerGuestQuantity)return false;
        if(!await db.InventoryItems.AnyAsync(i=>i.ItemId==configuration.ItemId&&i.IsActive&&i.BaseUnitId==configuration.UnitId,ct))return false;
        if(await ReusableShelfLifePolicy.Overdue(db,configuration.BranchId,configuration.ItemId.Value,Now,ct))return false;
        if(configuration.WarehouseId==null||!await db.Warehouses.AnyAsync(w=>w.WarehouseId==configuration.WarehouseId&&w.BranchId==configuration.BranchId&&w.IsActive,ct))return false;
        return (await db.ReusablePositions.Where(p=>p.BranchId==configuration.BranchId&&p.ItemId==configuration.ItemId&&p.WarehouseId==configuration.WarehouseId&&p.Status=="READY")
            .SumAsync(p=>(decimal?)p.Quantity,ct)??0)>=configuration.InitialQuantity;
    }
    private async Task AllocateReusable(StaffSupplyAllocation allocation,SupplyConfiguration[] configuration,Guid key,CancellationToken ct,long? authorizingUserId=null)
    {
        var accounting=new ReusableAccounting(db,clock);
        foreach(var c in configuration){
            var source=await accounting.Position(allocation.BranchId,c.ItemId!.Value,"READY",c.WarehouseId,null,null,ct);
            var target=await accounting.Position(allocation.BranchId,c.ItemId.Value,"STAFF_HOLDING",null,allocation.UserId,null,ct);
            await accounting.Move(source,target,c.InitialQuantity,authorizingUserId??actor.Id,key,"HANDOVER",$"Cấp vật tư tái sử dụng đầu ca {allocation.AssignmentId}",ct);
        }
        if(configuration.Length>0)SystemSupplyAudit(allocation,"REUSABLE_INITIAL_HANDOVER",key,new{allocation.AssignmentId,allocation.UserId,items=configuration.Select(c=>new{c.ConfigurationId,c.ItemId,c.WarehouseId,c.InitialQuantity})});
    }
}
