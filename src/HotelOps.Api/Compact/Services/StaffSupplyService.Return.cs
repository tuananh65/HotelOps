using System.Text.Json;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class StaffSupplyService
{
    // Called under the workday and supply locks. No actor or stock movement is
    // involved: only an already empty allocation can be closed automatically.
    internal async Task<bool> CheckRolloverSupplies(WorkdayAssignment duty, long branch,
        bool closeIfEmpty, Guid key, CancellationToken ct)
    {
        if (await PendingCount(duty.UserId, branch, ct) ||
            await db.ReusablePositions.AnyAsync(p => p.BranchId == branch && p.UserId == duty.UserId &&
                p.Quantity > 0 && (p.Status == "STAFF_HOLDING" || p.Status == "DIRTY" || p.Status == "DAMAGED"), ct))
            return true;

        if (await HasUnconfirmedReturns(duty.UserId, branch, ct)) return true;
        var allocation = await db.StaffSupplyAllocations.SingleOrDefaultAsync(a =>
            a.AssignmentId == duty.AssignmentId && a.Status != "CLOSED", ct);
        if (allocation == null) return false;
        if (allocation.UserId != duty.UserId || allocation.BranchId != branch) return true;
        var balances = await db.StaffSupplyBalances.AsNoTracking()
            .Where(b => b.AllocationId == allocation.AllocationId).ToArrayAsync(ct);
        if (balances.Any(b => b.Reserved != 0 || SupplyMath.Remaining(b) != 0)) return true;
        if (await db.RequestWorkflows.AnyAsync(r => r.AllocationId == allocation.AllocationId &&
            r.RequestType == RequestWorkflowService.RefillType && r.Status != "FULFILLED" &&
            r.Status != "COMPLETED" && r.Status != "REJECTED" && r.Status != "CANCELLED", ct)) return true;

        if (closeIfEmpty) CloseCountedAllocation(allocation, key);
        return false;
    }

    private async Task<bool> HasUnconfirmedReturns(long userId, long branch, CancellationToken ct)
    {
        // A reusable position can be credited again on the next shift. An
        // outstanding request still matters even when its current balance is zero.
        var requests = await db.AuditLogs.AsNoTracking().Where(r => r.BranchId == branch &&
            r.ActorUserId == userId && r.EntityType == "MaterialReturn" && r.Action == "REQUESTED" &&
            !db.AuditLogs.Any(c => c.BranchId == branch && c.EntityType == "MaterialReturn" &&
                c.EntityKey == r.AuditId.ToString() && c.Action == "SHIFT_CLOSED"))
            .Select(r => new { r.AuditId, r.AfterJson }).ToArrayAsync(ct);
        if (requests.Length == 0) return false;
        var keys = requests.Select(r => r.AuditId.ToString()).ToArray();
        var counts = await db.AuditLogs.AsNoTracking().Where(c => c.BranchId == branch &&
            c.EntityType == "MaterialReturn" && c.Action == "CONFIRMED" && keys.Contains(c.EntityKey))
            .Select(c => new { c.EntityKey, c.AfterJson }).ToArrayAsync(ct);
        var confirmed = counts.GroupBy(c => c.EntityKey).ToDictionary(g => g.Key,
            g => g.Sum(c => JsonSerializer.Deserialize<JsonElement>(c.AfterJson!).GetProperty("quantity").GetDecimal()));
        return requests.Any(r => confirmed.GetValueOrDefault(r.AuditId.ToString()) <
            JsonSerializer.Deserialize<Contracts.RequestMaterialReturnRequest>(r.AfterJson!)!.Quantity);
    }

    private Task<bool> PendingCount(long userId,long branchId,CancellationToken ct)=>
        db.StaffSupplyAllocations.AnyAsync(a=>a.UserId==userId && a.BranchId==branchId
            && a.Status!="CLOSED" && db.AuditLogs.Any(l=>l.EntityType=="StaffSupplyAllocation"
                && l.EntityKey==a.AllocationId.ToString() && l.Action=="SHIFT_RETURN_REQUESTED"),ct);

    private async Task RequireNoPendingCount(long userId,long branchId,CancellationToken ct)
    {
        Output.Require(!await PendingCount(userId,branchId,ct),"SUPPLY_RETURN_PENDING");
    }

    // Attendance ends immediately. Physical stock moves only after the keeper counts it.
    private async Task QueueShiftReturns(StaffSupplyAllocation allocation,Guid key,CancellationToken ct)
    {
        await RequireNoPendingCount(allocation.UserId,allocation.BranchId,ct);
        await CancelEndedRefills(allocation,key,ct);
        await CancelShiftReturnRequests(allocation,key,ct);
        var balances=await db.StaffSupplyBalances.Where(b=>b.AllocationId==allocation.AllocationId).ToArrayAsync(ct);
        var ids=balances.Select(b=>b.BalanceId).ToArray();
        var holds=await (from r in db.SupplyReservations join work in db.WorkItems on r.WorkId equals work.WorkId
            where ids.Contains(r.BalanceId)&&r.Status=="RESERVED"
            select new{Reservation=r,work.CompletedAt,work.Status}).ToArrayAsync(ct);
        // A reservation is not posted consumption, even for completed legacy work.
        // Release the hold without inventing USE; return only the canonical remainder.
        foreach(var hold in holds){
            var reservation=hold.Reservation;
            var balance=balances.Single(b=>b.BalanceId==reservation.BalanceId);
            Output.Require(balance.Reserved>=reservation.Quantity,"SUPPLY_BALANCE_INCONSISTENT");
            balance.Reserved-=reservation.Quantity;
            reservation.Status="RELEASED";reservation.ResolvedAt=Now;
            if(reservation.Quantity>0)Ledger(balance,"RELEASE",reservation.Quantity,key,reservation.WorkId,reservation.ReservationId,authorizingUserId:allocation.UserId);
        }
        Output.Require(balances.All(b=>b.Reserved==0),"SUPPLY_BALANCE_INCONSISTENT");
        // Persist the released holds before the canonical stock provenance trigger reads them.
        await db.SaveChangesAsync(ct);
        var consumables=await db.ItemLifecycleProfiles.Where(p=>p.BranchId==allocation.BranchId&&p.Classification=="CONSUMABLE")
            .Select(p=>p.ItemId).ToArrayAsync(ct);
        var remaining=balances.Where(b=>consumables.Contains(b.ItemId)&&SupplyMath.Remaining(b)>0)
            .Select(b=>(b,SupplyMath.Remaining(b))).ToArray();
        var requests = new List<Guid>();
        void Queue(long balanceId, decimal quantity, string condition, long? positionId=null, long? warehouseId=null)
        {
            var operation = Guid.NewGuid();
            var request = new Contracts.RequestMaterialReturnRequest(operation,balanceId,quantity,condition,
                $"Trả cuối ca #{allocation.AssignmentId}",positionId,warehouseId);
            audit.Add("MaterialReturn",positionId ?? balanceId,"REQUESTED",allocation.BranchId,after:request,key:operation);
            requests.Add(operation);
        }

        foreach(var (balance,quantity) in remaining)
            Queue(balance.BalanceId,quantity,"GOOD");

        var positions = await db.ReusablePositions.Where(p=>p.BranchId==allocation.BranchId && p.UserId==allocation.UserId
            && p.Quantity>0 && (p.Status=="STAFF_HOLDING" || p.Status=="DIRTY" || p.Status=="DAMAGED")).ToArrayAsync(ct);
        if(positions.Length>0){
            var warehouses=await db.Warehouses.Where(w=>w.BranchId==allocation.BranchId && w.IsActive)
                .Select(w=>w.WarehouseId).ToArrayAsync(ct);
            Output.Require(warehouses.Length==1,"BRANCH_REQUIRES_ONE_ACTIVE_WAREHOUSE");
            foreach(var position in positions)
                Queue(0,position.Quantity,position.Status=="STAFF_HOLDING" ? "GOOD" : position.Status,position.PositionId,warehouses[0]);
        }
        audit.Add("StaffSupplyAllocation",allocation.AllocationId,"SHIFT_RETURN_REQUESTED",allocation.BranchId,
            after:new{allocation.AssignmentId,allocation.UserId,requests},key:key);
        if(requests.Count==0) CloseCountedAllocation(allocation,key);
        await db.SaveChangesAsync(ct);
    }

    private void CloseCountedAllocation(StaffSupplyAllocation allocation,Guid key)
    {
        allocation.Status="CLOSED";
        allocation.ClosedAt=Now;
        allocation.ShortageReason=null;
        SystemSupplyAudit(allocation,"RETURNED_CLOSED",key,new{allocation.AssignmentId,allocation.UserId});
    }

    private async Task FinishCountIfComplete(AuditLog request,Guid key,CancellationToken ct)
    {
        var pending=await (from a in db.StaffSupplyAllocations
            join log in db.AuditLogs on a.AllocationId.ToString() equals log.EntityKey
            where a.BranchId==request.BranchId && a.UserId==request.ActorUserId && a.Status!="CLOSED"
                && log.EntityType=="StaffSupplyAllocation" && log.Action=="SHIFT_RETURN_REQUESTED"
                && log.BranchId==a.BranchId && log.ActorUserId==a.UserId
            select new {Allocation=a,log.AfterJson}).ToArrayAsync(ct);
        foreach(var row in pending){
            using var payload=JsonDocument.Parse(row.AfterJson!);
            if(!payload.RootElement.TryGetProperty("requests",out var keys))continue;
            var ids=keys.Deserialize<Guid[]>()!;
            if(!ids.Any(id=>id==request.OperationKey))continue;
            var lines=await db.AuditLogs.AsNoTracking().Where(l=>l.EntityType=="MaterialReturn" && l.Action=="REQUESTED"
                && l.ActorUserId==request.ActorUserId && l.BranchId==request.BranchId && ids.Contains(l.OperationKey))
                .Select(l=>new{l.AuditId,l.AfterJson}).ToArrayAsync(ct);
            Output.Require(lines.Length==ids.Length,"RETURN_REQUEST_NOT_FOUND");
            var lineKeys=lines.Select(l=>l.AuditId.ToString()).ToArray();
            var counts=await db.AuditLogs.AsNoTracking().Where(l=>l.EntityType=="MaterialReturn" && l.Action=="CONFIRMED"
                && l.BranchId==request.BranchId && lineKeys.Contains(l.EntityKey)).Select(l=>new{l.EntityKey,l.AfterJson}).ToArrayAsync(ct);
            foreach(var line in lines){
                var expected=JsonSerializer.Deserialize<Contracts.RequestMaterialReturnRequest>(line.AfterJson!)!.Quantity;
                var counted=counts.Where(c=>c.EntityKey==line.AuditId.ToString())
                    .Sum(c=>JsonSerializer.Deserialize<JsonElement>(c.AfterJson!).GetProperty("quantity").GetDecimal());
                if(counted<expected)return;
            }
            CloseCountedAllocation(row.Allocation,key);
            await db.SaveChangesAsync(ct);
            return;
        }
    }

    private async Task CancelShiftReturnRequests(StaffSupplyAllocation allocation,Guid key,CancellationToken ct)
    {
        var balanceIds=await db.StaffSupplyBalances.Where(b=>b.AllocationId==allocation.AllocationId).Select(b=>b.BalanceId).ToArrayAsync(ct);
        var positionIds=await db.ReusablePositions.Where(p=>p.BranchId==allocation.BranchId&&p.UserId==allocation.UserId)
            .Select(p=>p.PositionId).ToArrayAsync(ct);
        var requests=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="MaterialReturn"&&a.Action=="REQUESTED"
            &&a.BranchId==allocation.BranchId&&a.ActorUserId==allocation.UserId).ToArrayAsync(ct);
        foreach(var row in requests){
            var request=JsonSerializer.Deserialize<Contracts.RequestMaterialReturnRequest>(row.AfterJson!)!;
            if(!balanceIds.Contains(request.BalanceId)&&!(request.PositionId is long position&&positionIds.Contains(position)))continue;
            if(await db.AuditLogs.AnyAsync(a=>a.EntityType=="MaterialReturn"&&a.EntityKey==row.AuditId.ToString()&&a.Action=="SHIFT_CLOSED",ct))continue;
            if(request.Condition!="GOOD"){
                var confirmations=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="MaterialReturn"&&a.EntityKey==row.AuditId.ToString()&&a.Action=="CONFIRMED")
                    .Select(a=>a.AfterJson).ToArrayAsync(ct);
                var confirmed=confirmations.Sum(j=>JsonDocument.Parse(j!).RootElement.GetProperty("quantity").GetDecimal());
                Output.Require(confirmed>=request.Quantity,"RETURN_CONDITION_REQUIRES_REVIEW");
            }
            audit.Add("MaterialReturn",row.AuditId,"SHIFT_CLOSED",allocation.BranchId,after:new{allocation.AssignmentId},key:key);
        }
        await db.SaveChangesAsync(ct);
    }

    private async Task CancelEndedRefills(StaffSupplyAllocation allocation,Guid key,CancellationToken ct)
    {
        var flows=await db.RequestWorkflows.Where(r=>r.AllocationId==allocation.AllocationId&&r.RequestType==RequestWorkflowService.RefillType
            &&r.Status!="FULFILLED"&&r.Status!="COMPLETED"&&r.Status!="REJECTED"&&r.Status!="CANCELLED").ToArrayAsync(ct);
        foreach(var flow in flows){
            var before=new{flow.Status,flow.QueueRoleId,flow.HandlerUserId};
            var work=await db.WorkItems.SingleAsync(w=>w.WorkId==flow.WorkId,ct);
            flow.Status="CANCELLED";flow.QueueRoleId=null;flow.HandlerUserId=null;flow.UpdatedAt=Now;
            work.Status="CANCELLED";work.ClosedAt=Now;
            // Request events require a human role/actor. Preserve them and use the existing
            // nullable-actor audit contract for a truthful system cancellation instead.
            db.AuditLogs.Add(new AuditLog{BranchId=allocation.BranchId,ActorUserId=null,EntityType="RequestWorkflow",
                EntityKey=flow.WorkId.ToString(),Action="AUTO_CANCEL_SHIFT_ENDED",OperationKey=key,
                BeforeJson=JsonSerializer.Serialize(before),AfterJson=JsonSerializer.Serialize(new{flow.Status,allocation.AssignmentId,
                    reason="Shift ended before refill fulfillment"}),OccurredAt=Now});
            new NotificationService(db,actor,access,atomic,clock).Add(allocation.BranchId,allocation.UserId,"REQUEST_WORKFLOW",
                "Yêu cầu cấp bù đã hủy vì ca làm việc kết thúc.",flow.WorkId,null,key);
        }
        await db.SaveChangesAsync(ct);
    }

    private void SystemSupplyAudit(StaffSupplyAllocation allocation,string action,Guid key,object after)=>
        db.AuditLogs.Add(new AuditLog{BranchId=allocation.BranchId,ActorUserId=null,EntityType="StaffSupplyAllocation",
            EntityKey=allocation.AllocationId.ToString(),Action=action,OperationKey=key,AfterJson=JsonSerializer.Serialize(after),OccurredAt=Now});
}
