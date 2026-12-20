using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    // Room reference quantities are suggestions, never issuance or consumption commands.
    internal static readonly (string Code,string Unit,bool Linen)[] CleaningMaterials = [
        ("DEMO-ITEM-2","P0-BOTTLE",false),("P0-FILL-BODYWASH","P0-BOTTLE",false),
        ("P0-FILL-TOOTHBRUSH","P0-EACH",false),("P0-FILL-TOOTHPASTE","P0-TUBE",false),
        ("DEMO-ITEM-4","P0-BOTTLE",false),("P0-FILL-TOILETPAPER","P0-ROLL",false),
        ("LIN-SHEET","P0-EACH",true),("LIN-PILLOWCASE","P0-EACH",true),("DEMO-ITEM-3","P0-EACH",true)];

    public async Task<CleaningMaterialPreview> CleaningMaterialChecklist(long id,CancellationToken ct)
    {
        var work=await Load(id,"execute",ct);
        await RequireExistingCleaningExecution(id,work.BranchId,ct);
        Output.Require(work.Kind is "CLEANING" or "REWORK" && work.Status=="IN_PROGRESS","CLEANING_NOT_IN_PROGRESS");
        var assignment=await db.WorkAssignments.AsNoTracking().SingleOrDefaultAsync(a=>a.WorkId==id&&a.AssignmentStatus=="ACTIVE"&&a.EndedAt==null,ct);
        Output.Require(assignment?.AssigneeUserId==actor.Id,"CURRENT_ASSIGNEE_REQUIRED",403);
        var execution=await EvidenceService.CleaningExecution(db,id,assignment!,ct);
        return await MaterialPreview(work,assignment!,execution.OccurredAt,ct);
    }

    private async Task<CleaningMaterialPreview> MaterialPreview(WorkItem work,WorkAssignment assignment,DateTime started,CancellationToken ct)
    {
        var currentDuties=await (from day in await CurrentCleaningShift(work.BranchId,ct)
            join shift in db.WorkdayShifts on day.ShiftId equals shift.ShiftId
            join role in db.Roles on shift.RoleId equals role.RoleId
            where day.UserId==actor.Id&&role.Code=="HK_STAFF"&&role.IsActive
            select day.AssignmentId).ToArrayAsync(ct);
        Output.Require(currentDuties.Length<=1,"ACTIVE_SHIFT_REQUIRED",409);
        // Continuation outside scheduled hours uses the original still-open duty;
        // a later valid shift uses that shift's custody without rewriting assignment history.
        long? materialDuty=currentDuties.Length==1?currentDuties[0]:assignment.WorkdayAssignmentId;
        var room=await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r=>r.RoomId==work.RoomId&&r.BranchId==work.BranchId&&r.IsActive&&r.TurnoverNo==work.TurnoverNo,ct);
        Output.Require(room!=null,"ROOM_CYCLE_NO_LONGER_CURRENT");
        var capacity=await db.RoomTypes.AsNoTracking().Where(t=>t.RoomTypeId==room!.RoomTypeId).Select(t=>t.Capacity).SingleAsync(ct);
        var norms=await db.SupplyConfigurations.AsNoTracking().Where(c=>c.BranchId==work.BranchId&&c.IsActive&&c.IsCurrent&&c.SupplyGroup=="A"&&c.ItemId!=null).ToArrayAsync(ct);
        var codes=CleaningMaterials.Select(p=>p.Code).ToArray();
        var items=await (from i in db.InventoryItems.AsNoTracking() join u in db.ReferenceValues on i.BaseUnitId equals u.ReferenceId
            join l in db.ItemLifecycleProfiles on i.ItemId equals l.ItemId
            join c in db.ReferenceValues on i.CategoryId equals c.ReferenceId
            where i.IsActive&&u.IsActive&&l.BranchId==work.BranchId&&codes.Contains(i.Code)
            select new{i.ItemId,i.Code,i.Name,i.BaseUnitId,Unit=u.Name,UnitCode=u.Code,l.Classification,Category=c.Code,CategoryActive=c.IsActive}).ToArrayAsync(ct);
        Output.Require(items.Length==CleaningMaterials.Length&&CleaningMaterials.All(p=>items.Any(i=>i.Code==p.Code&&i.UnitCode==p.Unit&&i.Classification==(p.Linen?"REUSABLE":"CONSUMABLE")&&i.CategoryActive&&i.Category==(p.Linen?"LINEN":"AMENITIES"))),"CLEANING_MATERIAL_CATALOG_INVALID");
        var rows=new List<CleaningMaterialRow>();
        foreach(var policy in CleaningMaterials){
            var item=items.Single(i=>i.Code==policy.Code);decimal available=0,recorded;
            if(policy.Linen){
                foreach(var p in await db.ReusablePositions.AsNoTracking().Where(p=>p.BranchId==work.BranchId&&p.ItemId==item.ItemId&&p.UserId==actor.Id&&p.Status=="STAFF_HOLDING").ToArrayAsync(ct))
                    available+=Math.Min(await CleanLinenAvailable(p,ct),materialDuty is long duty
                        ?(await CleanLinenCustody.Read(db,work.BranchId,actor.Id,duty,item.ItemId,Now,ct)).Remaining:0);
                recorded=await db.ReusableMovements.Where(m=>m.WorkId==work.WorkId&&m.ActorUserId==actor.Id&&m.ItemId==item.ItemId&&m.Kind=="MOVE"&&m.OccurredAt>=started).SumAsync(m=>(decimal?)m.Quantity,ct)??0;
            }else{
                foreach(var b in await MaterialBalances(work.BranchId,materialDuty,item.ItemId,item.BaseUnitId,ct))available+=await StockBatchAccounting.StaffAvailable(db,b,Now,ct);
                recorded=await (from l in db.StaffSupplyLedgers join b in db.StaffSupplyBalances on l.BalanceId equals b.BalanceId
                    join a in db.StaffSupplyAllocations on b.AllocationId equals a.AllocationId
                    where l.ActorUserId==actor.Id&&l.Kind=="USE"&&b.ItemId==item.ItemId&&a.AssignmentId==materialDuty
                        &&(l.WorkId==null||(l.WorkId==work.WorkId&&l.OccurredAt>=started)) select (decimal?)l.Quantity).SumAsync(ct)??0;
            }
            // Fixed initial targets and room capacity are not room replacement standards.
            decimal? reference=null;
            var applicable=norms.Where(n=>!policy.Linen&&n.ItemId==item.ItemId&&n.UnitId==item.BaseUnitId&&n.PerGuestQuantity>=0).ToArray();
            if(applicable.Length==1)reference=applicable[0].PerGuestQuantity*capacity;
            decimal roomQuantity=0,recoverable=0;
            if(policy.Linen){
                var position=await db.ReusablePositions.AsNoTracking().SingleOrDefaultAsync(p=>p.BranchId==work.BranchId&&p.RoomId==work.RoomId&&p.ItemId==item.ItemId&&p.Status=="IN_USE",ct);
                if(position!=null){
                    roomQuantity=position.Quantity;
                    var reserved=await ReusableAccounting.ReservedWriteOffs(db).Where(w=>w.PositionId==position.PositionId).SumAsync(w=>(decimal?)w.Quantity,ct)??0;
                    recoverable=Math.Max(0,roomQuantity-reserved-await ReusableInventoryService.ReportedUnavailable(db,position,ct));
                }
            }
            rows.Add(new(item.ItemId,item.Code,item.Name,item.Unit,policy.Linen?"LINEN":"CONSUMABLE",reference,available,recorded,roomQuantity,recoverable));
        }
        var version=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new{work.WorkId,work.RowVersion,work.TurnoverNo,assignment.AssignmentId,materialDuty,started,rows}))));
        return new(work.WorkId,room!.RoomId,assignment.AssignmentId,materialDuty,version,rows,started,actor.Id);
    }

    private Task<StaffSupplyBalance[]> MaterialBalances(long branch,long? duty,long item,long unit,CancellationToken ct)=>
        (from b in db.StaffSupplyBalances join a in db.StaffSupplyAllocations on b.AllocationId equals a.AllocationId
         where a.UserId==actor.Id&&a.BranchId==branch&&a.AssignmentId==duty&&a.Status!="CLOSED"&&b.ItemId==item&&b.UnitId==unit orderby b.BalanceId select b).ToArrayAsync(ct);

    private async Task<decimal> CleanLinenAvailable(ReusablePosition position,CancellationToken ct)
    {
        if(await ReusableShelfLifePolicy.Overdue(db,position.BranchId,position.ItemId,Now,ct)||await ReusableMissingCustody.HasPending(db,position.PositionId,ct))return 0;
        var reserved=await ReusableAccounting.ReservedWriteOffs(db).Where(w=>w.PositionId==position.PositionId).SumAsync(w=>(decimal?)w.Quantity,ct)??0;
        // Pending returns remain unavailable to work completion.
        var returns=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="MaterialReturn"&&a.Action=="REQUESTED"&&a.ActorUserId==actor.Id&&a.BranchId==position.BranchId).ToArrayAsync(ct);
        foreach(var request in returns){
            using var payload=JsonDocument.Parse(request.AfterJson!);
            if(payload.RootElement.TryGetProperty("PositionId",out var id)&&id.ValueKind==JsonValueKind.Number&&id.GetInt64()==position.PositionId){
                var key=request.AuditId.ToString();
                if(await db.AuditLogs.AnyAsync(a=>a.EntityType=="MaterialReturn"&&a.EntityKey==key&&a.Action=="SHIFT_CLOSED",ct))continue;
                var confirmations=await db.AuditLogs.AsNoTracking().Where(a=>a.EntityType=="MaterialReturn"&&a.EntityKey==key&&a.Action=="CONFIRMED").Select(a=>a.AfterJson).ToArrayAsync(ct);
                var confirmed=confirmations.Sum(json=>JsonDocument.Parse(json!).RootElement.GetProperty("quantity").GetDecimal());
                reserved+=Math.Max(0,payload.RootElement.GetProperty("Quantity").GetDecimal()-confirmed);
            }
        }
        return Math.Max(0,position.Quantity-reserved);
    }

    internal static void ValidateMaterialAnswer(CleaningMaterialRow row,CleaningMaterialAnswer answer)
    {
        Output.Require(answer.Actual>=0&&SupplyMath.ValidQuantity(answer.Actual)&&decimal.Truncate(answer.Actual)==answer.Actual,"INVALID_USAGE_QUANTITIES",400);
        Output.Require(answer.Checked,"CLEANING_MATERIAL_CHECK_REQUIRED",400);
        Output.Require(answer.Reason==null||answer.Reason.Length<=2000,"NOTE_TOO_LONG",400);
        // Earlier usage is history, never silently attributed to this submission.
        Output.Require(row.Recorded==0||answer.Actual==0,"CLEANING_MATERIAL_LEGACY_USE_REQUIRES_RECONCILIATION");
        Output.Require(answer.Actual<=row.Available,"STAFF_SUPPLIES_INSUFFICIENT");
        ValidateLinenAnswer(row,answer);
    }

    internal static void ValidateLinenAnswer(CleaningMaterialRow row,CleaningMaterialAnswer answer)
    {
        Output.Require(new[]{answer.RecoveredDirty,answer.RecoveredDamaged}.All(q=>q>=0&&SupplyMath.ValidQuantity(q)&&decimal.Truncate(q)==q),"LINEN_RECOVERY_INVALID",400);
        var recovered=answer.RecoveredDirty+answer.RecoveredDamaged;
        if(row.Purpose!="LINEN"){
            Output.Require(recovered==0&&answer.LinenAction==null,"LINEN_RECOVERY_INVALID",400);return;
        }
        Output.Require(recovered<=row.Recoverable,"LINEN_RECOVERY_EXCEEDED",409);
        if(answer.Actual==0&&recovered==0&&answer.LinenAction==null)return;
        Output.Require(answer.LinenAction!="LEGACY","LINEN_LEGACY_RECONCILIATION_REQUIRED",409);
        Output.Require(answer.LinenAction switch{
            "FIRST"=>row.RoomQuantity==0&&answer.Actual>0&&recovered==0,
            "REPLACE"=>recovered>0&&answer.Actual>0,
            "ADD"=>answer.Actual>0&&recovered==0,
            "RECOVER"=>answer.Actual==0&&recovered>0,
            _=>false},"LINEN_ACTION_REQUIRED",400);
        if(answer.LinenAction=="ADD"||answer.LinenAction=="REPLACE"&&answer.Actual!=recovered)Output.Reason(answer.Reason);
    }

    private async Task<object> CommitCleaningMaterials(WorkItem work,WorkAssignment assignment,DateTime started,ActionRequest request,CancellationToken ct)
    {
        await RequireExistingCleaningExecution(work.WorkId,work.BranchId,ct);
        var input=request.MaterialReport??throw new ApiException(400,"CLEANING_MATERIAL_REPORT_REQUIRED");
        if(input.Lines==null)throw new ApiException(400,"CLEANING_MATERIAL_REPORT_REQUIRED");
        await StaffSupplyService.Lock(db,ct);
        Output.Require(!await db.StaffSupplyAllocations.AnyAsync(a=>a.BranchId==work.BranchId&&a.UserId==actor.Id&&a.Status!="CLOSED"
            &&db.AuditLogs.Any(l=>l.EntityType=="StaffSupplyAllocation"&&l.EntityKey==a.AllocationId.ToString()&&(l.Action=="RETURN_SCHEDULED"||l.Action=="SHIFT_RETURN_REQUESTED")),ct),"SUPPLY_RETURN_PENDING");
        var preview=await MaterialPreview(work,assignment,started,ct);
        Output.Require(input!.Version==preview.Version,"CLEANING_MATERIAL_REPORT_CHANGED");
        Output.Require(input.Lines.Count==preview.Lines.Count&&input.Lines.Select(l=>l.ItemId).Distinct().Count()==input.Lines.Count
            &&input.Lines.All(l=>preview.Lines.Any(p=>p.ItemId==l.ItemId)),"CLEANING_MATERIAL_LINES_INVALID",400);
        foreach(var row in preview.Lines)ValidateMaterialAnswer(row,input.Lines.Single(l=>l.ItemId==row.ItemId));
        var movementIds=new List<long>();var ledgerIds=new List<long>();
        foreach(var row in preview.Lines){
            var answer=input.Lines.Single(l=>l.ItemId==row.ItemId);
            var remaining=answer.Actual;
            if(row.Purpose=="LINEN"){
                var accounting=new ReusableAccounting(db,clock);
                // Recover only explicitly counted, recorded room custody. No inferred old stock.
                foreach(var recovery in new[]{(Status:"DIRTY",Quantity:answer.RecoveredDirty),(Status:"DAMAGED",Quantity:answer.RecoveredDamaged)}){
                    if(recovery.Quantity==0)continue;
                    var old=await db.ReusablePositions.SingleAsync(p=>p.BranchId==work.BranchId&&p.RoomId==work.RoomId&&p.ItemId==row.ItemId&&p.Status=="IN_USE",ct);
                    var recovered=await accounting.Position(work.BranchId,row.ItemId,recovery.Status,null,actor.Id,null,ct);
                    var recoveryKey=Guid.NewGuid();
                    await accounting.Move(old,recovered,recovery.Quantity,actor.Id,recoveryKey,"RECOVERY","Thu hồi đồ vải đã kiểm đếm theo báo cáo phòng",ct,work.WorkId);
                    movementIds.Add(await db.ReusableMovements.Where(m=>m.OperationKey==recoveryKey).Select(m=>m.ReusableMovementId).SingleAsync(ct));
                }
                if(remaining==0)continue;
                var source=await db.ReusablePositions.SingleAsync(p=>p.BranchId==work.BranchId&&p.ItemId==row.ItemId&&p.UserId==actor.Id&&p.Status=="STAFF_HOLDING",ct);
                var destination=await accounting.Position(work.BranchId,row.ItemId,"IN_USE",null,null,work.RoomId,ct);
                var movementKey=Guid.NewGuid();
                await accounting.Move(source,destination,remaining,actor.Id,movementKey,"MOVE","Đặt đồ vải sạch theo báo cáo hoàn thành",ct,work.WorkId);
                movementIds.Add(await db.ReusableMovements.Where(m=>m.OperationKey==movementKey).Select(m=>m.ReusableMovementId).SingleAsync(ct));
            }else{
                if(remaining==0)continue;
                var unit=await db.InventoryItems.Where(i=>i.ItemId==row.ItemId).Select(i=>i.BaseUnitId).SingleAsync(ct);
                ledgerIds.AddRange(await supplies.CommitChecklistUse(work,assignment,preview.DutyId,row.ItemId,unit,remaining,ct));
            }
        }
        audit.Add("WorkItem",work.WorkId,"CLEANING_MATERIAL_REPORT",work.BranchId,before:preview,after:new{input,ledgerIds,movementIds,assignment.AssignmentId,assignment.WorkdayAssignmentId},key:request.OperationKey);
        await db.SaveChangesAsync(ct);
        return new{preview,answers=input.Lines,ledgerIds,movementIds};
    }
}
