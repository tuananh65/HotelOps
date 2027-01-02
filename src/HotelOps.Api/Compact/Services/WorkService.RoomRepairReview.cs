using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    private async Task SubmitRoomRepair(WorkItem repair,long issueId,ActionRequest request,CancellationToken ct,string actingRole)
    {
        var issue=await db.WorkItems.SingleAsync(w=>w.WorkId==issueId&&w.BranchId==repair.BranchId&&w.Kind=="INCIDENT",ct);
        var stage=await IssueStage(issueId,ct);
        // Reception reports reach the maintenance lead directly, so older ones are still OPEN here.
        Output.Require(issue.Status is "OPEN" or "IN_PROGRESS" && (stage is "ROOM_ISSUE_REPAIR_CREATED" or "ROOM_ISSUE_REPAIR_REQUESTED")
            &&(await CurrentRepair(issue,ct)).WorkId==repair.WorkId,"ROOM_ISSUE_WRONG_STAGE");
        var key=Guid.NewGuid();var before=issue.Status;
        issue.Status="IN_PROGRESS";
        Event(issue,"ROOM_ISSUE_REPAIR_REVIEW",key,request.Reason,before);
        if(repair.AssetId!=null){
            var lastFault=await LastReportedFault(await RepairAssetIds(repair,ct),issue.BranchId,ct);
            db.WorkEvents.Local.Single(e=>e.WorkId==issueId&&e.OperationKey==key).SnapshotJson=
                JsonSerializer.Serialize(new{lastFault});
        }
        // Each submission invalidates review dialogs for the previous attempt.
        db.Entry(issue).Property(w=>w.Title).IsModified=true;
        await NotifyIssueRole(issue,"MAINTENANCE_SUPERVISOR","ROOM_ISSUE_REPAIR_REVIEW",key,ct,
            actingRole=="OPERATION_MANAGER"?"REPLACEMENT_INSTALLED":null);
        await db.SaveChangesAsync(ct);
        await requests.RecordDomainTransition(issue,"ROOM_EQUIPMENT_DAMAGE","PENDING_MAINTENANCE_SUPERVISOR",
            "MAINTENANCE_SUPERVISOR","submit-repair",actingRole,key,request.Reason,ct);
        var input=new RoomIssueActionRequest(Convert.ToBase64String(issue.RowVersion),key,request.Reason);
        await RecordRoomIssueChildren(issue,"BROKEN","submit-repair",actingRole,input,null,ct);
    }

    // A repeated FAULTY report may have the same condition and timestamp as the original.
    private Task<long> LastReportedFault(long[] assetIds,long branchId,CancellationToken ct)=>
        db.AssetEvents.Where(e=>assetIds.Contains(e.AssetId)&&e.BranchId==branchId&&e.EventType=="CONDITION"&&e.NewCondition=="FAULTY")
            .OrderByDescending(e=>e.AssetEventId).Select(e=>e.AssetEventId).FirstOrDefaultAsync(ct);

    private Task<bool> PerformedRoomRepair(long issueId,CancellationToken ct)=>
        db.WorkAssignments.AnyAsync(a=>a.AssigneeUserId==actor.Id&&db.WorkItems.Any(w=>w.WorkId==a.WorkId
            &&w.ParentWorkId==issueId&&w.Kind=="MAINTENANCE"),ct);

    private IQueryable<long> RepairCleaningIds() =>
        from link in db.WorkLinks.AsNoTracking()
        join review in db.WorkEvents on link.TargetWorkId equals review.WorkId
        where link.Relation == "SOURCE" && review.EventType == "ROOM_ISSUE_REPAIR_APPROVED"
        select link.SourceWorkId;

    private async Task QueueRepairCleaning(WorkItem issue, Guid key, CancellationToken ct)
    {
        var room = await db.Rooms.SingleAsync(r => r.RoomId == issue.RoomId && r.BranchId == issue.BranchId, ct);
        Output.Require(room.IsActive && room.OperationalStatus is not ("OCCUPIED" or "OUT_OF_SERVICE"),
            "REPAIR_CLEANING_UNAVAILABLE");
        var open = await db.WorkItems.Where(w => w.BranchId == room.BranchId && w.RoomId == room.RoomId
            && w.TurnoverNo == room.TurnoverNo && (w.Kind == "CLEANING" || w.Kind == "REWORK")
            && !WorkRules.Terminal.Contains(w.Status)).ToArrayAsync(ct);
        var parent = open.SingleOrDefault(w => w.WorkId == room.CurrentCleaningWorkId && w.Kind == "CLEANING");
        if (parent != null)
        {
            // The submitted report remains the root of the independent housekeeping inspection.
            Output.Require(parent.Status is "PENDING_INSPECTION" or "REWORK_REQUIRED"
                && open.All(w => w == parent || w.ParentWorkId == parent.WorkId && w.Status == "PENDING_REINSPECTION"),
                "REPAIR_CLEANING_IN_PROGRESS");
            var before = parent.Status;
            parent.Status = "REWORK_REQUIRED";
            db.Entry(parent).Property(w => w.Title).IsModified = true;
            Event(parent, "REWORK_REQUIRED", key, "Cần dọn lại phòng sau bảo trì", before);
        }
        else
        {
            Output.Require(open.Length == 0, "REPAIR_CLEANING_IN_PROGRESS");
            // A previously inspected room needs a fresh cleaning root within the same stay.
            if (room.OperationalStatus is "READY" or "AVAILABLE")
            {
                db.RoomEvents.Add(new RoomEvent { BranchId = room.BranchId, RoomId = room.RoomId,
                    TurnoverNo = room.TurnoverNo, SourceWorkId = issue.WorkId, ActorUserId = actor.Id,
                    FromStatus = room.OperationalStatus, ToStatus = "DIRTY", EventType = "REMEDIATION_REVIEWED",
                    Reason = "Cần dọn lại phòng sau bảo trì", OperationKey = key, OccurredAt = Now });
                room.OperationalStatus = "DIRTY";
            }
        }
        await QueueFloorCleaning(room, key, actor.Id, ct, issue, parent);
    }

    private async Task<object?> RoomRepairReport(WorkItem issue,CancellationToken ct)
    {
        var repair=await db.WorkItems.AsNoTracking().Where(w=>w.ParentWorkId==issue.WorkId&&w.BranchId==issue.BranchId
                &&w.Kind=="MAINTENANCE"&&w.Status!="CANCELLED")
            .OrderByDescending(w=>w.WorkId).Select(w=>new{w.WorkId,w.Status}).FirstOrDefaultAsync(ct);
        // A rejected attempt goes back to the technician, so its report is no longer the result.
        if(repair?.Status is not ("COMPLETED" or "CLOSED"))return null;
        var report=await (from e in db.WorkEvents.AsNoTracking()
            join u in db.Users on e.ActorUserId equals u.UserId
            where e.WorkId==repair.WorkId&&(e.EventType=="COMPLETE"||e.EventType=="MAINTENANCE_UNREPAIRABLE"||e.EventType=="REPLACEMENT_INSTALLED")
            orderby e.WorkEventId descending
            select new{e.EventType,e.SnapshotJson,e.Reason,e.OccurredAt,technician=u.FullName}).FirstOrDefaultAsync(ct);
        if(report==null)return null;
        ReportContent? content=null;
        if(report.SnapshotJson!=null){
            try{content=JsonSerializer.Deserialize<ReportContent>(report.SnapshotJson,JsonSerializerOptions.Web);}
            catch(JsonException){ /* Older completions may have no structured report. */ }
        }
        var used=await (from l in db.StaffSupplyLedgers.AsNoTracking()
            join b in db.StaffSupplyBalances on l.BalanceId equals b.BalanceId
            join i in db.InventoryItems on b.ItemId equals i.ItemId
            join unit in db.ReferenceValues on b.UnitId equals unit.ReferenceId
            where l.WorkId==repair.WorkId&&l.Kind=="USE"
            select new{b.ItemId,i.Name,unit=unit.Name,l.Quantity}).ToArrayAsync(ct);
        return new{report.technician,completedAt=report.OccurredAt,
            replaced=report.EventType=="REPLACEMENT_INSTALLED",
            result=report.EventType=="MAINTENANCE_UNREPAIRABLE"?"FAIL":"PASS",note=report.Reason==DefaultInstallationNote?null:report.Reason,
            materials=used.GroupBy(m=>new{m.ItemId,m.Name,m.unit}).OrderBy(g=>g.Key.Name)
                .Select(g=>new{g.Key.ItemId,g.Key.Name,g.Key.unit,quantity=g.Sum(m=>m.Quantity)}).ToArray(),
            attachmentIds=content?.AttachmentIds??[]};
    }

    private async Task<string> ReviewRoomRepair(WorkItem issue,RoomIssueActionRequest request,bool passed,CancellationToken ct)
    {
        await access.RequireRolePermission("MAINTENANCE_SUPERVISOR","MAINTENANCE_REVIEW",issue.BranchId,ct);
        await WorkdayAuthority.Require(db,access,actor,clock,issue.BranchId,"MAINTENANCE_SUPERVISOR",ct);
        Output.Require(!await PerformedRoomRepair(issue.WorkId,ct),"INDEPENDENT_VERIFIER_REQUIRED",403);
        var repair=await CurrentRepair(issue,ct);
        Output.Require(issue.Status=="IN_PROGRESS"&&repair.Status=="COMPLETED"&&repair.Result=="PASS"
            &&repair.VerifiedAt==null,"REPAIR_COMPLETION_REQUIRED");
        if(!passed){
            Output.Reason(request.Note);
            repair.Status="PENDING";
            repair.CompletedAt=null;
            repair.ProgressPercent=0;
            repair.Result=null;
            repair.CompletionNote=null;
            foreach(var item in await db.WorkChecklistItems.Where(i=>i.WorkId==repair.WorkId).ToArrayAsync(ct)){
                audit.Add("ChecklistResult",item.WorkChecklistItemId,"REWORK_RESET",repair.BranchId,
                    before:new{item.Outcome,item.Note,item.CheckedAt,item.CheckedBy},key:request.OperationKey);
                item.Outcome=null;
                item.Note=null;
                item.CheckedAt=null;
                item.CheckedBy=null;
            }
            var assignee=await MaintenanceTechnician(issue,ct);
            if(assignee==null){
                Event(repair,"REPAIR_REWORK_REQUIRED",request.OperationKey,request.Note,"COMPLETED");
                return "REPAIR_REQUESTED";
            }
            AssignRepairAttempt(repair,assignee.Value,"REPAIR_REWORK_REQUIRED",request);
            return "REPAIR_CREATED";
        }

        Output.Require(request.RoomRowVersion!=null,"ROOM_VERSION_REQUIRED",400);
        var technician=await db.WorkEvents.AsNoTracking()
            .Where(e=>e.WorkId==repair.WorkId&&(e.EventType=="COMPLETE"||e.EventType=="REPLACEMENT_INSTALLED")&&e.SnapshotJson!=null)
            .OrderByDescending(e=>e.WorkEventId).Select(e=>e.ActorUserId).FirstAsync(ct);
        var room=await db.Rooms.SingleAsync(r=>r.RoomId==issue.RoomId&&r.BranchId==issue.BranchId,ct);
        Output.Version(room.RowVersion,request.RoomRowVersion!);
        if(repair.AssetId!=null){
            var submission=await db.WorkEvents.Where(e=>e.WorkId==issue.WorkId&&e.EventType=="ROOM_ISSUE_REPAIR_REVIEW")
                .OrderByDescending(e=>e.WorkEventId).Select(e=>e.SnapshotJson).FirstAsync(ct);
            using var snapshot=JsonDocument.Parse(submission??"{}");
            var lastFault=await LastReportedFault(await RepairAssetIds(repair,ct),issue.BranchId,ct);
            // An asset moved out after submission can only lower the latest fault.
            Output.Require(lastFault==0||snapshot.RootElement.TryGetProperty("lastFault",out var prior)&&prior.GetInt64()>=lastFault,
                "ROOM_ISSUE_ASSET_STILL_FAULTY");
        }
        await SetMaintenanceAssetCondition(repair,"GOOD",request.OperationKey,request.Note,ct);
        Event(repair,"TECHNICAL_REVIEW_PASSED",Guid.NewGuid(),request.Note,repair.Status);
        repair.Status="CLOSED";
        repair.VerifiedBy=actor.Id;
        repair.VerifiedAt=repair.ClosedAt=Now;
        Event(repair,"VERIFY",request.OperationKey,request.Note,"COMPLETED");
        await CloseReplacedRepairs(issue,await ReplacedRepairs(issue,repair.WorkId,ct),request,ct,
            "review-pass","MAINTENANCE_SUPERVISOR");
        issue.Status="CLOSED";
        issue.VerifiedBy=actor.Id;
        issue.VerifiedAt=issue.ClosedAt=Now;
        notifications.Add(issue.BranchId,technician,"MAINTENANCE_VERIFY",repair.Title,repair.WorkId,null,request.OperationKey);
        return "REPAIR_APPROVED";
    }
}
