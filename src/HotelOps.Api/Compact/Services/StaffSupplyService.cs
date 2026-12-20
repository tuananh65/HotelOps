using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class StaffSupplyService(HotelOpsCompactDbContext db,Access access,Actor actor,Atomic atomic,Audit audit,TimeProvider clock,DocumentService documents)
{
    private async Task OwnHoldingAccess(long branch,CancellationToken ct)
    {
        if(await access.Allows("STAFF_SUPPLY_VIEW",branch,true,ct:ct))await access.Require("STAFF_SUPPLY_VIEW",branch,true,ct);
        else await access.Require("MAINTENANCE_EXECUTE",branch,true,ct);
    }
    private DateTime Now=>clock.GetUtcNow().UtcDateTime;
    // One short application lock gives all writers a consistent lock order, including reassignments.
    internal static Task Lock(HotelOpsCompactDbContext db,CancellationToken ct)=>db.Database.ExecuteSqlRawAsync("DECLARE @r int; EXEC @r=sys.sp_getapplock @Resource=N'HotelOps.StaffSupplies',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000; IF @r<0 THROW 51500,'Supply lock unavailable.',1;",ct);

    public async Task<IReadOnlyList<StaffSupplyAllocationDto>> List(long branch,long? userId,CancellationToken ct,long? assignmentId=null)
    {
        var branchRead=await access.Allows("STAFF_SUPPLY_VIEW",branch,ct:ct);
        if(!branchRead){await OwnHoldingAccess(branch,ct);Output.Require(userId==null||userId==actor.Id,"SUPPLY_OWNER_REQUIRED",403);userId=actor.Id;}
        var rows=await db.StaffSupplyAllocations.AsNoTracking().Where(x=>x.BranchId==branch&&(userId==null||x.UserId==userId)
            &&(assignmentId==null||x.AssignmentId==assignmentId)).OrderByDescending(x=>x.AllocationId).Take(100).ToArrayAsync(ct);
        var result=new List<StaffSupplyAllocationDto>();foreach(var row in rows)result.Add(await Dto(row,ct));return result;
    }
    public async Task<IReadOnlyList<SupplyLedgerDto>> History(long id,CancellationToken ct)
    {
        var allocation=await db.StaffSupplyAllocations.AsNoTracking().SingleOrDefaultAsync(x=>x.AllocationId==id,ct)??throw new ApiException(404,"SUPPLY_ALLOCATION_NOT_FOUND");
        if(allocation.UserId==actor.Id)await OwnHoldingAccess(allocation.BranchId,ct);else await access.Require("STAFF_SUPPLY_VIEW",allocation.BranchId,ct:ct);
        return await (from entry in db.StaffSupplyLedgers.AsNoTracking() join balance in db.StaffSupplyBalances on entry.BalanceId equals balance.BalanceId
            where balance.AllocationId==id orderby entry.LedgerId descending
            select new SupplyLedgerDto(entry.LedgerId,balance.ItemId,entry.Kind,entry.Quantity,entry.WorkId,entry.ReservationId,entry.DocumentLineId,entry.ActorUserId,entry.OccurredAt)).Take(1000).ToArrayAsync(ct);
    }

    public async Task<object> Document(long id,CancellationToken ct)
    {
        var link=await db.SupplyStockDocuments.AsNoTracking().SingleOrDefaultAsync(x=>x.DocumentId==id,ct)??throw new ApiException(404,"SUPPLY_DOCUMENT_NOT_FOUND");
        var a=await db.StaffSupplyAllocations.AsNoTracking().SingleAsync(x=>x.AllocationId==link.AllocationId,ct);
        if(a.UserId==actor.Id)await OwnHoldingAccess(a.BranchId,ct);else await access.Require("STAFF_SUPPLY_VIEW",a.BranchId,ct:ct);
        var document=await db.InventoryDocuments.AsNoTracking().SingleAsync(x=>x.DocumentId==id,ct);
        var lines=await db.InventoryDocumentLines.AsNoTracking().Where(x=>x.DocumentId==id).OrderBy(x=>x.LineNo).ToArrayAsync(ct);
        return new{document=Output.Record(document),lines=lines.Select(Output.Record).ToArray(),link.Purpose,a.AssignmentId,a.UserId};
    }

    internal async Task<bool> HasPendingMissingCustody(long userId,CancellationToken ct)
    {
        var heldDirty=await db.ReusablePositions.AsNoTracking().Where(p=>p.UserId==userId&&p.Status=="DIRTY"&&p.Quantity>0)
            .Select(p=>p.PositionId).ToArrayAsync(ct);
        foreach(var position in heldDirty)
            if(await ReusableMissingCustody.HasPending(db,position,ct))return true;
        return false;
    }

    // Internal request processor must validate PENDING_STOREKEEPER and approved quantities first.
    // This method rechecks role, active shift, stock and the immutable request idempotency link.
    internal Task<StaffSupplyAllocationDto> Refill(long allocationId,long requestWorkId,IReadOnlyList<SupplyIssueQuantity> requested,Guid key,CancellationToken ct)=>atomic.Run(async()=>{
        Output.Key(key);await Lock(db,ct);
        var a=await LoadAllocation(allocationId,ct);
        await access.RequireRolePermission("STOREKEEPER","MR_FULFILL",a.BranchId,ct);
        Output.Require(await db.WorkItems.AnyAsync(x=>x.WorkId==requestWorkId&&x.BranchId==a.BranchId&&x.Kind=="INTERNAL_REQUEST"&&x.CreatedBy==a.UserId,ct),"SUPPLY_REQUEST_MISMATCH");
        if(await db.AuditLogs.AnyAsync(x=>x.EntityType=="WorkItem"&&x.EntityKey==requestWorkId.ToString()&&x.Action=="REFILL_FULLY_ISSUED",ct))return await Dto(a,ct);
        throw new ApiException(409,"USE_APPROVED_MATERIAL_REQUEST","Gửi yêu cầu vật tư, chờ thủ kho duyệt và xuất; nhân viên xác nhận nhận thực tế.");
    },ct);

    internal IQueryable<WorkItem> BlockingWork(long userId, long branchId) =>
        db.WorkItems.AsNoTracking().Where(work => work.BranchId == branchId
            && !WorkRules.Terminal.Contains(work.Status)
            && work.Status != "PENDING_INSPECTION" && work.Status != "PENDING_REINSPECTION" && work.Status != "PENDING_VERIFICATION"
            && db.WorkAssignments.Any(a => a.WorkId == work.WorkId && a.AssigneeUserId == userId && a.AssignmentStatus == "ACTIVE"));

    internal async Task<string?> EndBlocker(long assignmentId,CancellationToken ct)
    {
        var shift=await (from assignment in db.WorkdayAssignments.AsNoTracking()
            join template in db.WorkdayShifts on assignment.ShiftId equals template.ShiftId
            join role in db.Roles on template.RoleId equals role.RoleId
            where assignment.AssignmentId==assignmentId select new {assignment.UserId,assignment.Status,template.BranchId,role.Code}).SingleAsync(ct);
        if(shift.Status!="WORKING")return "SHIFT_NOT_WORKING";
        if(shift.Code!="HK_STAFF")return null;
        if(await BlockingWork(shift.UserId,shift.BranchId).AnyAsync(ct))return "SHIFT_WORK_OPEN";
        return null;
    }

    internal async Task<object[]?> HeldAtClose(long assignmentId,long branch,CancellationToken ct)
    {
        var allocation=await db.StaffSupplyAllocations.AsNoTracking().SingleOrDefaultAsync(a=>
            a.AssignmentId==assignmentId && a.BranchId==branch && a.UserId==actor.Id && a.Status!="CLOSED",ct);
        if(allocation==null && !await HasUnallocatedCustody(assignmentId,branch,ct))return null;
        var allocationId=allocation?.AllocationId;
        var balances=await (from balance in db.StaffSupplyBalances.AsNoTracking()
            join item in db.InventoryItems on balance.ItemId equals item.ItemId
            where balance.AllocationId==allocationId && db.ItemLifecycleProfiles.Any(p=>
                p.BranchId==branch && p.ItemId==balance.ItemId && p.Classification=="CONSUMABLE")
            select new {balance,item.Name}).ToArrayAsync(ct);
        var reusable=await (from p in db.ReusablePositions.AsNoTracking()
            join item in db.InventoryItems on p.ItemId equals item.ItemId
            where p.UserId==actor.Id && p.BranchId==branch && p.Quantity>0 &&
                (p.Status=="STAFF_HOLDING" || p.Status=="DIRTY" || p.Status=="DAMAGED")
            select new {item.Name,p.Quantity,p.Status}).ToArrayAsync(ct);
        return balances.Where(x=>SupplyMath.Remaining(x.balance)>0)
            .Select(x=>(object)new{x.Name,quantity=SupplyMath.Remaining(x.balance)}).Concat(reusable).ToArray();
    }

    // Room recovery can be the only stock activity of a housekeeping shift.
    private async Task<bool> HasUnallocatedCustody(long assignmentId,long branch,CancellationToken ct)
    {
        var housekeeping=await (from assignment in db.WorkdayAssignments
            join shift in db.WorkdayShifts on assignment.ShiftId equals shift.ShiftId
            join role in db.Roles on shift.RoleId equals role.RoleId
            where assignment.AssignmentId==assignmentId && assignment.UserId==actor.Id &&
                shift.BranchId==branch && role.Code=="HK_STAFF"
            select assignment.AssignmentId).AnyAsync(ct);
        return housekeeping && await db.ReusablePositions.AnyAsync(p=>p.UserId==actor.Id && p.BranchId==branch &&
            p.Quantity>0 && (p.Status=="STAFF_HOLDING" || p.Status=="DIRTY" || p.Status=="DAMAGED"),ct)
            && !await PendingCount(actor.Id,branch,ct);
    }

    // Call BEFORE ending workday; recheck under the same stock lock as refill/consumption.
    internal Task<StaffSupplyAllocationDto?> End(long assignmentId,Guid key,CancellationToken ct)=>atomic.Run(async()=>{
        Output.Key(key);await Lock(db,ct);
        var a=await db.StaffSupplyAllocations.SingleOrDefaultAsync(x=>x.AssignmentId==assignmentId,ct);
        if(a!=null){
            Output.Require(a.UserId==actor.Id,"SUPPLY_OWNER_REQUIRED",403);await access.Require("ATTENDANCE_RECORD",a.BranchId,true,ct);
            if(a.Status=="CLOSED")return await Dto(a,ct);

        }
        var blocker=await EndBlocker(assignmentId,ct);
        Output.Require(blocker==null,blocker??"SHIFT_WORK_OPEN");
        if(a==null){
            var branch=await (from assignment in db.WorkdayAssignments
                join shift in db.WorkdayShifts on assignment.ShiftId equals shift.ShiftId
                where assignment.AssignmentId==assignmentId && assignment.UserId==actor.Id
                select shift.BranchId).SingleAsync(ct);
            if(!await HasUnallocatedCustody(assignmentId,branch,ct))return null;
            a=new StaffSupplyAllocation{BranchId=branch,UserId=actor.Id,AssignmentId=assignmentId,Status="OPEN",CreatedAt=Now};
            db.StaffSupplyAllocations.Add(a);
            await db.SaveChangesAsync(ct);
        }
        Output.Require(a.UserId==actor.Id,"SUPPLY_OWNER_REQUIRED",403);await access.Require("ATTENDANCE_RECORD",a.BranchId,true,ct);
        if(a.Status=="CLOSED")return await Dto(a,ct);
        var housekeeping=await (from assignment in db.WorkdayAssignments join shift in db.WorkdayShifts on assignment.ShiftId equals shift.ShiftId
            join role in db.Roles on shift.RoleId equals role.RoleId where assignment.AssignmentId==assignmentId&&role.Code=="HK_STAFF" select assignment.AssignmentId).AnyAsync(ct);
        if(!housekeeping){await CancelEndedRefills(a,key,ct);return await Dto(a,ct);}
        Output.Require(!await HasPendingMissingCustody(a.UserId,ct),"REUSABLE_RETURN_AWAITING_VERIFICATION");
        await QueueShiftReturns(a,key,ct);
        return await Dto(a,ct);
    },ct);

    private async Task ActiveShift(WorkdayAssignment assignment,WorkdayShift shift,CancellationToken ct,bool allowFinishing=false)
    {
        await access.Eligible(assignment.UserId,shift.BranchId,ct);
        Output.Require(await db.Roles.AnyAsync(r=>r.RoleId==shift.RoleId&&r.Code=="HK_STAFF"&&r.IsActive,ct),"HOUSEKEEPING_SHIFT_REQUIRED");
        Output.Require(assignment.StartedAt!=null&&assignment.StartedAt<=Now&&
            ((assignment.Status=="WORKING"&&assignment.EndedAt==null)||(allowFinishing&&assignment.Status=="ENDED"&&assignment.EndedAt!=null)),"ACTIVE_SHIFT_REQUIRED");
        var now=Now;
        Output.Require(await (from ur in db.UserRoles join role in db.Roles on ur.RoleId equals role.RoleId where ur.UserId==assignment.UserId&&ur.BranchId==shift.BranchId&&ur.RevokedAt==null&&ur.AssignedAt<=now&&(ur.ExpiresAt==null||ur.ExpiresAt>now)&&role.Code=="HK_STAFF"&&role.IsActive select ur.UserRoleId).AnyAsync(ct),"HK_STAFF_REQUIRED",403);
        var zone=TimeZoneInfo.FindSystemTimeZoneById(await db.Branches.Where(x=>x.BranchId==shift.BranchId).Select(x=>x.Timezone).SingleAsync(ct));
        var start=TimeZoneInfo.ConvertTimeToUtc(assignment.WorkDate.ToDateTime(TimeOnly.MinValue).AddMinutes(shift.StartMinute),zone);
        var end=TimeZoneInfo.ConvertTimeToUtc(assignment.WorkDate.ToDateTime(TimeOnly.MinValue).AddMinutes(shift.EndMinute),zone);
        // Only finishing an expired duty may use a retired template; new supply activity still requires an active template.
        Output.Require(shift.IsActive||allowFinishing&&now>=end,"ACTIVE_SHIFT_REQUIRED");
        Output.Require(IsWithinSupplyWindow(now,start,end,allowFinishing),"ACTIVE_SHIFT_REQUIRED");
    }
    internal static bool IsWithinSupplyWindow(DateTime now,DateTime start,DateTime end,bool allowFinishing)
        =>now>=start&&(allowFinishing||now<end);
    private async Task AllocationActive(StaffSupplyAllocation a,CancellationToken ct,bool allowFinishing=false){
        Output.Require(!await db.AuditLogs.AnyAsync(x=>x.EntityType=="StaffSupplyAllocation"&&x.EntityKey==a.AllocationId.ToString()&&(x.Action=="RETURN_SCHEDULED"||x.Action=="SHIFT_RETURN_REQUESTED"),ct),"SUPPLY_RETURN_PENDING");Output.Require(a.Status!="CLOSED","SUPPLY_ALLOCATION_CLOSED");var assignment=await db.WorkdayAssignments.SingleAsync(x=>x.AssignmentId==a.AssignmentId,ct);await ActiveShift(assignment,await db.WorkdayShifts.SingleAsync(x=>x.ShiftId==assignment.ShiftId,ct),ct,allowFinishing);}
    private async Task<StaffSupplyAllocation> LoadAllocation(long id,CancellationToken ct)=>await db.StaffSupplyAllocations.SingleOrDefaultAsync(x=>x.AllocationId==id,ct)??throw new ApiException(404,"SUPPLY_ALLOCATION_NOT_FOUND");
    private Task<bool> WarehouseAvailable(StaffSupplyBalance b,CancellationToken ct)=>db.Warehouses.AnyAsync(x=>x.WarehouseId==b.WarehouseId&&x.IsActive,ct);
    private Task<decimal> Stock(StaffSupplyBalance b,CancellationToken ct)=>StockBatchAccounting.Available(db,b.WarehouseId,b.ItemId,Now,ct);
    private void Ledger(StaffSupplyBalance b,string kind,decimal quantity,Guid key,long? workId=null,long? reservationId=null,long? documentLineId=null,long? authorizingUserId=null)=>db.StaffSupplyLedgers.Add(new StaffSupplyLedger{BalanceId=b.BalanceId,Kind=kind,Quantity=quantity,OperationKey=key,WorkId=workId,ReservationId=reservationId,DocumentLineId=documentLineId,ActorUserId=authorizingUserId??actor.Id,OccurredAt=Now});
    private async Task<StaffSupplyAllocationDto> Dto(StaffSupplyAllocation a,CancellationToken ct)
    {
        var rows=await (from b in db.StaffSupplyBalances.AsNoTracking() join item in db.InventoryItems on b.ItemId equals item.ItemId
            where b.AllocationId==a.AllocationId&&db.ItemLifecycleProfiles.Any(p=>p.BranchId==a.BranchId&&p.ItemId==b.ItemId&&p.Classification=="CONSUMABLE")
            orderby item.Name select new{b,item.Code,item.Name}).ToArrayAsync(ct);
        var lines=new List<StaffSupplyBalanceDto>();
        var initialReceipts=await (from entry in db.StaffSupplyLedgers.AsNoTracking()
            join balance in db.StaffSupplyBalances on entry.BalanceId equals balance.BalanceId
            join line in db.InventoryDocumentLines on entry.DocumentLineId equals line.LineId
            join issue in db.InventoryDocuments on line.DocumentId equals issue.DocumentId
            join request in db.InventoryDocuments on issue.SourceDocumentId equals request.DocumentId
            join provenance in db.AuditLogs on request.DocumentId.ToString() equals provenance.EntityKey
            where balance.AllocationId==a.AllocationId&&entry.Kind=="ADDITIONAL"&&provenance.EntityType=="PersonalMaterialRequest"
                &&provenance.Action=="REQUESTED"&&provenance.ActorUserId==a.UserId&&provenance.BranchId==a.BranchId
            select new{entry.BalanceId,entry.Quantity,provenance.AfterJson}).ToArrayAsync(ct);
        var initialByBalance=initialReceipts.Where(x=>x.AfterJson!=null&&IsInitialPersonalReceipt(x.AfterJson))
            .GroupBy(x=>x.BalanceId).ToDictionary(g=>g.Key,g=>g.Sum(x=>x.Quantity));
        foreach(var x in rows){
            // Manual balances keep database initial counters at zero; classify the display by immutable request provenance.
            var initial=initialByBalance.GetValueOrDefault(x.b.BalanceId);
            lines.Add(new(x.b.BalanceId,x.b.ItemId,x.Code,x.Name,x.b.UnitId,x.b.WarehouseId,x.b.InitialTarget,x.b.InitialIssued+initial,x.b.AdditionalIssued-initial,
                x.b.Reserved,x.b.Used,x.b.Returned,SupplyMath.Remaining(x.b),await StockBatchAccounting.StaffAvailable(db,x.b,Now,ct),Convert.ToBase64String(x.b.RowVersion)));
        }
        // Reusable custody belongs to the employee, not a shift allocation. Present it
        // once on the latest open allocation; older allocations retain their own ledger.
        var showReusable=a.Status!="CLOSED"&&!await db.StaffSupplyAllocations.AsNoTracking().AnyAsync(x=>
            x.BranchId==a.BranchId&&x.UserId==a.UserId&&x.Status!="CLOSED"&&x.AllocationId>a.AllocationId,ct);
        var reusable=!showReusable?Array.Empty<StaffReusableBalanceDto>():await (from p in db.ReusablePositions.AsNoTracking()
            join i in db.InventoryItems on p.ItemId equals i.ItemId
            where p.BranchId==a.BranchId&&p.UserId==a.UserId&&p.Quantity>0&&(p.Status=="STAFF_HOLDING"||p.Status=="DIRTY"||p.Status=="DAMAGED")
            orderby i.Name,p.Status select new StaffReusableBalanceDto(p.PositionId,p.ItemId,i.Code,i.Name,p.Status,p.Quantity)).ToArrayAsync(ct);
        return new(a.AllocationId,a.BranchId,a.UserId,a.AssignmentId,a.Status,a.ShortageReason,a.CreatedAt,a.ClosedAt,Convert.ToBase64String(a.RowVersion),lines,null,reusable);
    }
    private static bool IsInitialPersonalReceipt(string json)
    {
        using var context=System.Text.Json.JsonDocument.Parse(json);
        return context.RootElement.TryGetProperty("Initial",out var initial)&&initial.ValueKind==System.Text.Json.JsonValueKind.True;
    }
}
