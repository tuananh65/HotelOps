using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    private async Task<ResourceDto[]> MaintenanceRows(Entities.WorkItem[] rows,CancellationToken ct)
    {
        if(rows.Length==0)return [];
        var ids=rows.Select(w=>w.WorkId).ToArray();
        var cleaningIds=rows.Where(w=>w.Kind is "CLEANING" or "REWORK").Select(w=>w.WorkId).ToArray();
        var support=await SupportDuties(cleaningIds,true,ct);
        var afterRepair=cleaningIds.Length==0 ? [] : await RepairCleaningIds().Where(id=>cleaningIds.Contains(id)).ToArrayAsync(ct);
        var handovers=cleaningIds.Length==0 ? new Dictionary<long,DateTime>() :
            await CleaningContinuationAccess.PendingHandovers(db).Where(e=>cleaningIds.Contains(e.WorkId))
                .GroupBy(e=>e.WorkId).Select(g=>new{WorkId=g.Key,RequestedAt=g.Max(e=>e.OccurredAt)})
                .ToDictionaryAsync(e=>e.WorkId,e=>e.RequestedAt,ct);
        var incidentCompletions=await db.WorkEvents.AsNoTracking().Where(e=>ids.Contains(e.WorkId)&&e.EventType=="CLEANING_WITH_INCIDENT").Select(e=>e.WorkId).Distinct().ToArrayAsync(ct);
        var assetIds=rows.Select(w=>w.AssetId).ToArray();var priorityIds=rows.Select(w=>w.PriorityId).ToArray();var branchIds=rows.Select(w=>w.BranchId).Distinct().ToArray();
        var completedIds = rows.Where(w => w.Kind == "MAINTENANCE" && w.Status is "COMPLETED" or "CLOSED")
            .Select(w => w.WorkId).ToArray();
        var assignments=await (from a in db.WorkAssignments.AsNoTracking() join u in db.Users on a.AssigneeUserId equals u.UserId
            where ids.Contains(a.WorkId) && (a.AssignmentStatus=="ACTIVE" ||
                completedIds.Contains(a.WorkId) && a.AssignmentStatus=="COMPLETED")
            orderby a.AssignedAt descending, a.AssignmentId descending
            select new{a.WorkId,u.FullName}).ToArrayAsync(ct);
        var performers = completedIds.Length == 0 ? [] : await (from e in db.WorkEvents.AsNoTracking()
            join u in db.Users on e.ActorUserId equals u.UserId
            where completedIds.Contains(e.WorkId) && (e.EventType == "COMPLETE" || e.EventType == "MAINTENANCE_UNREPAIRABLE")
            orderby e.WorkEventId descending
            select new { e.WorkId, u.FullName }).ToArrayAsync(ct);
        var assets=await db.Assets.AsNoTracking().Where(a=>branchIds.Contains(a.BranchId)&&assetIds.Contains(a.AssetId)).Select(a=>new{a.AssetId,a.Name}).ToArrayAsync(ct);
        var priorities=await db.ReferenceValues.AsNoTracking().Where(r=>priorityIds.Contains(r.ReferenceId)).Select(r=>new{r.ReferenceId,r.Name}).ToArrayAsync(ct);
        // A repair takes the severity of the incident it belongs to.
        var parentIds=rows.Where(w=>w.Kind=="MAINTENANCE"&&w.ParentWorkId!=null).Select(w=>w.ParentWorkId!.Value).Distinct().ToArray();
        var parentSeverities=parentIds.Length==0 ? new Dictionary<long,long?>() : await db.WorkItems.AsNoTracking()
            .Where(w=>parentIds.Contains(w.WorkId)&&branchIds.Contains(w.BranchId)).ToDictionaryAsync(w=>w.WorkId,w=>w.SeverityId,ct);
        long? SeverityId(Entities.WorkItem w)=>w.SeverityId??(w.ParentWorkId is long parent?parentSeverities.GetValueOrDefault(parent):null);
        var severityIds=rows.Select(SeverityId).Where(id=>id!=null).Distinct().ToArray();
        var severities=severityIds.Length==0 ? [] : await db.ReferenceValues.AsNoTracking().Where(r=>severityIds.Contains(r.ReferenceId))
            .Select(r=>new{r.ReferenceId,r.Name,r.Code}).ToArrayAsync(ct);
        var roomIds=rows.Select(w=>w.RoomId).ToArray();
        var rooms=await db.Rooms.AsNoTracking().Where(r=>roomIds.Contains(r.RoomId)&&branchIds.Contains(r.BranchId)).Select(r=>new{r.RoomId,r.Code}).ToArrayAsync(ct);
        var issueIds=rows.Where(w=>w.Kind is "MAINTENANCE" or "INCIDENT")
            .Select(w=>w.ParentWorkId??w.WorkId).Distinct().ToArray();
        var roomIssues=issueIds.Length==0?[]:await db.WorkEvents.AsNoTracking()
            .Where(e=>issueIds.Contains(e.WorkId)&&(e.EventType=="ROOM_ISSUE_REPORTED"||e.EventType=="LEGACY_ROOM_ISSUE_RECOVERED"))
            .Select(e=>e.WorkId).Distinct().ToArrayAsync(ct);
        var pendingReview=roomIssues.Length==0?[]:await MaintenanceQueries.PendingRepairIssues(db.WorkEvents)
            .Where(id=>roomIssues.Contains(id)).ToArrayAsync(ct);
        return rows.Select(w=>new ResourceDto(nameof(Entities.WorkItem),new Dictionary<string,object?>(Output.Record(w).Fields){
            ["severity"]=severities.FirstOrDefault(r=>r.ReferenceId==SeverityId(w))?.Name,
            ["severityCode"]=severities.FirstOrDefault(r=>r.ReferenceId==SeverityId(w))?.Code,
            ["roomIssueId"]=roomIssues.Contains(w.ParentWorkId??w.WorkId)?w.ParentWorkId??w.WorkId:null,
            ["pendingRepairReview"]=pendingReview.Contains(w.ParentWorkId??w.WorkId)
                &&(w.Kind=="INCIDENT"||w.Status=="COMPLETED"&&w.Result=="PASS"),
            ["assetName"]=assets.FirstOrDefault(a=>a.AssetId==w.AssetId)?.Name,
            ["priorityName"]=priorities.FirstOrDefault(r=>r.ReferenceId==w.PriorityId)?.Name,
            ["roomCode"]=rooms.FirstOrDefault(r=>r.RoomId==w.RoomId)?.Code,
            ["supportFloors"]=support.FirstOrDefault(a=>a.WorkId==w.WorkId)?.Floors,
            ["afterRepair"]=afterRepair.Contains(w.WorkId),
            ["handoverRequestedAt"]=handovers.TryGetValue(w.WorkId,out var requestedAt)?requestedAt:null,
            ["completedWithIncident"]=incidentCompletions.Contains(w.WorkId),
            ["assigneeName"]=completedIds.Contains(w.WorkId)
                ? performers.FirstOrDefault(e=>e.WorkId==w.WorkId)?.FullName ?? assignments.FirstOrDefault(a=>a.WorkId==w.WorkId)?.FullName
                : string.Join(", ",assignments.Where(a=>a.WorkId==w.WorkId).Select(a=>a.FullName))})).ToArray();
    }
    private async Task<object?> MaintenanceContext(Entities.WorkItem w,bool canViewHistory,CancellationToken ct)
    {
        if(w.Kind is not ("MAINTENANCE" or "INCIDENT"))return null;
        var materials=await access.Allows("MR_VIEW",w.BranchId,ct:ct);
        return new{
            priority=await db.ReferenceValues.AsNoTracking().Where(r=>r.ReferenceId==w.PriorityId).Select(r=>r.Name).SingleOrDefaultAsync(ct),
            severity=await db.ReferenceValues.AsNoTracking().Where(r=>r.ReferenceId==w.SeverityId).Select(r=>r.Name).SingleOrDefaultAsync(ct),
            asset=await db.Assets.AsNoTracking().Where(a=>a.AssetId==w.AssetId).Select(a=>new{a.AssetId,a.AssetCode,a.Name,a.ConditionCode}).SingleOrDefaultAsync(ct),
            assetNames=await MergedAssetIds(w.Kind=="MAINTENANCE"?w.ParentWorkId:w.WorkId,ct) is { } merged ? await AssetNames(w.BranchId,merged,ct) : null,
            repairAssets=w.Kind=="MAINTENANCE"&&await RepairAssetIds(w,ct) is { Length:>1 } covered
                ? await db.Assets.AsNoTracking().Where(a=>covered.Contains(a.AssetId)).OrderBy(a=>a.Name).Select(a=>new{a.AssetId,a.Name}).ToArrayAsync(ct) : null,
            assignees=await (from a in db.WorkAssignments.AsNoTracking() join u in db.Users on a.AssigneeUserId equals u.UserId where a.WorkId==w.WorkId orderby a.AssignedAt descending select new{u.FullName,u.EmployeeCode,a.AssignmentStatus,a.AssignedAt,a.AcceptedAt,a.EndedAt}).ToArrayAsync(ct),
            materials=materials?await db.InventoryDocuments.AsNoTracking().Where(d=>d.SourceWorkId==w.WorkId&&d.Kind=="MATERIAL_REQUEST")
                .Select(d=>new{d.DocumentId,d.DocumentNo,d.Kind,d.Status,d.Reason}).ToArrayAsync(ct):null,
            reviews=await (from e in db.WorkEvents.AsNoTracking() join u in db.Users on e.ActorUserId equals u.UserId
                where e.WorkId==w.WorkId&&(e.EventType=="VERIFY"||e.EventType=="REOPEN") orderby e.WorkEventId descending
                select new{e.EventType,e.Reason,e.OccurredAt,actor=u.FullName}).Take(canViewHistory ? 50 : 1).ToArrayAsync(ct)};
    }

    public async Task<object> Technicians(long branchId,CancellationToken ct)
    {
        await RequireWorkMutation("MAINTENANCE",branchId,ct);
        await access.Require("MAINTENANCE_ASSIGN",branchId,ct:ct);
        var candidates=await CandidateRows(branchId,"MAINTENANCE",ct,onShiftOnly:true);
        var zone=await db.Branches.AsNoTracking().Where(b=>b.BranchId==branchId).Select(b=>b.Timezone).SingleAsync(ct);
        var today=WorkdayService.LocalDate(clock.GetUtcNow(),zone);
        var ids=candidates.Select(c=>c.UserId).ToArray();
        var current=await CurrentMaintenanceShift(branchId,ct);
        var shifts=await (from a in current join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
            where ids.Contains(a.UserId)
            select new{a.UserId,a.Status,s.Name,s.StartMinute,s.EndMinute}).ToArrayAsync(ct);
        var work=await (from a in db.WorkAssignments.AsNoTracking() join w in db.WorkItems on a.WorkId equals w.WorkId
            where w.BranchId==branchId&&w.Kind=="MAINTENANCE"&&ids.Contains(a.AssigneeUserId)
            select new{userId=a.AssigneeUserId,a.AssignmentStatus,w.WorkId,w.Status,w.CompletedAt}).ToArrayAsync(ct);
        var busy=await db.WorkIntervals.AsNoTracking().Where(t=>t.BranchId==branchId&&ids.Contains(t.UserId)&&t.ClosedAt==null).Select(t=>t.UserId).Distinct().ToArrayAsync(ct);
        return new{today,timezone=zone,items=candidates.Select(c=>new{c.UserId,c.EmployeeCode,c.FullName,accountStatus="ACTIVE",
            shifts=shifts.Where(s=>s.UserId==c.UserId),busy=busy.Contains(c.UserId),
            open=work.Where(w=>w.userId==c.UserId&&w.AssignmentStatus=="ACTIVE"&&!WorkRules.Terminal.Contains(w.Status)).Select(w=>w.WorkId).Distinct().Count(),
            completed=work.Where(w=>w.userId==c.UserId&&w.CompletedAt!=null&&(w.AssignmentStatus=="ACTIVE"||w.AssignmentStatus=="COMPLETED")).Select(w=>w.WorkId).Distinct().Count()})};
    }

    public Task<object> FromIncident(long id,MaintenanceFromIncidentRequest r,CancellationToken ct)=>atomic.Run(async()=>{
        var source=await Load(id,"read",ct);await access.Require("MAINTENANCE_ASSIGN",source.BranchId,ct:ct);
        await RequireWorkMutation("MAINTENANCE",source.BranchId,ct);
        Output.Version(source.RowVersion,r.RowVersion);Output.Key(r.OperationKey);Output.Reason(r.Reason);
        Output.Require(source.Kind=="INCIDENT"&&!WorkRules.Terminal.Contains(source.Status),"ACTIVE_INCIDENT_REQUIRED");
        Output.Require(!await db.WorkEvents.AnyAsync(e=>e.WorkId==id&&e.ActorUserId==actor.Id&&e.OperationKey==r.OperationKey,ct),"OPERATION_ALREADY_APPLIED");
        Output.Require(!await db.WorkItems.AnyAsync(w=>w.ParentWorkId==id&&w.Kind=="MAINTENANCE"&&w.Status!="CLOSED"&&w.Status!="CANCELLED",ct),"MAINTENANCE_ALREADY_ACTIVE");
        var created=await Create(new CreateWorkRequest(source.BranchId,"MAINTENANCE",r.Title,r.Reason,source.DepartmentId,source.RoomId,source.LocationId,source.AssetId,id,null,source.PriorityId,source.SeverityId,source.CategoryId,r.DueAt??source.DueAt),ct);
        Event(source,"MAINTENANCE_CREATED",r.OperationKey,r.Reason,source.Status);db.Entry(source).Property(w=>w.Title).IsModified=true;await db.SaveChangesAsync(ct);
        return created;
    },ct);
}
