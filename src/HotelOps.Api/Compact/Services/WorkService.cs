using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using Microsoft.EntityFrameworkCore;
namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService(HotelOpsCompactDbContext db,Access access,Actor actor,Atomic atomic,Audit audit,TimeProvider clock,NotificationService notifications,DocumentService documents,RoomReadinessService readiness,StaffSupplyService supplies,RequestWorkflowService requests)
{
    private DateTime Now=>clock.GetUtcNow().UtcDateTime;
    public async Task<bool> Owns(WorkItem w,CancellationToken ct)=>w.CreatedBy==actor.Id||await db.WorkAssignments.AnyAsync(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE",ct);
    public async Task<WorkItem> Load(long id,string action,CancellationToken ct)
    {
        var w = await InternalRequestVisibility.WithoutLinenCoordination(db.WorkItems, db)
            .SingleOrDefaultAsync(x => x.WorkId == id, ct) ?? throw new ApiException(404, "WORK_NOT_FOUND");
        Output.Require(w.Kind!="OPERATIONAL"||!await access.HasRole("OPERATION_MANAGER",w.BranchId,ct),"WORK_ROLE_READ_ONLY",403);
        if(action!="read")Output.Require(!await requests.IsManagedRequest(id,ct),"USE_REQUEST_WORKFLOW",403);
        if(action=="read"){
            var visible=await RequestWorkflowVisibility.CanRead(db,access,actor.Id,id,Now,ct);
            if(visible!=null){Output.Require(visible.Value,"REQUEST_VISIBILITY_DENIED",403);return w;}
        }
        if(action!="read")await RequireWorkMutation(w.Kind,w.BranchId,ct);
        if(w.Kind=="MAINTENANCE"&&action is "execute" or "accept" or "start" or "resume" or "pause" or "progress" or "complete" or "unrepairable"){
            Output.Require(await access.HasRole("MAINTENANCE_STAFF",w.BranchId,ct)
                &&!await access.HasRole("MAINTENANCE_SUPERVISOR",w.BranchId,ct),"MAINTENANCE_STAFF_EXECUTION_REQUIRED",403);
            await WorkdayAuthority.Require(db,access,actor,clock,w.BranchId,"MAINTENANCE_STAFF",ct);
        }
        var owns=await Owns(w,ct);
        if(w.Kind=="MAINTENANCE"&&(action=="read"||action is "complete" or "unrepairable"&&w.Status=="COMPLETED"))
            owns=owns||await db.WorkAssignments.AnyAsync(a=>a.WorkId==id&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="COMPLETED",ct);
        if(action=="read" && w.Kind is "CLEANING" or "REWORK") owns=owns||await db.WorkEvents.AnyAsync(e=>e.WorkId==id&&e.EventType=="COMPLETE"&&e.ActorUserId==actor.Id,ct);
        if(action=="read"&&w.Kind=="INTERNAL_REQUEST"){
            Output.Require(await VisibleRequests(db.WorkItems.AsNoTracking()).AnyAsync(x=>x.WorkId==id,ct),"REQUEST_VISIBILITY_DENIED",403);
            owns=owns||await db.WorkAssignments.AnyAsync(a=>a.WorkId==id&&a.AssigneeUserId==actor.Id&&(a.AssignmentStatus=="COMPLETED"||(w.Status=="CANCELLED"&&a.AssignmentStatus=="CANCELLED")),ct);
        }
        if((action=="read"||action is "handover-accept" or "handover-reject")&&!owns)owns=await PendingOffers(id).AnyAsync(ct);
        await access.Require(WorkRules.Permission(w.Kind,action),w.BranchId,owns,ct);
        if(w.Kind=="INCIDENT"&&action is "assign" or "cancel" or "verify" or "reopen")
            await access.Require("INCIDENT_TRIAGE",w.BranchId,ct:ct);
        return w;
    }
    public async Task<object> List(long? branchId,string kind,string? status,int page,int pageSize,CancellationToken ct,bool mine=false,string? search=null,long? departmentId=null,bool overdue=false,bool assignedToMe=false,string sort="latest",DateTime? from=null,DateTime? to=null,long? priorityId=null,string? queue=null,bool historyMine=false,bool cleaningCurrent=false)
    {
        if(kind=="OPERATIONAL"&&branchId is long operationBranch)
            Output.Require(!await access.HasRole("OPERATION_MANAGER",operationBranch,ct),"WORK_ROLE_READ_ONLY",403);
        var permission=WorkRules.Permission(kind,"read");var all=await access.Allows(permission,branchId,ct:ct);
        if(!all)await access.Require(permission,branchId,true,ct);
        Output.Require(!cleaningCurrent||kind is "CLEANING" or "REWORK","CLEANING_KIND_REQUIRED",400);
        var query=db.WorkItems.AsNoTracking().Where(w=>(branchId==null?db.Branches.Any(b=>b.BranchId==w.BranchId&&b.IsActive):w.BranchId==branchId)&&(cleaningCurrent?(w.Kind=="CLEANING"||w.Kind=="REWORK"):w.Kind==kind));
        if(cleaningCurrent)
            query=query.Where(w=>!WorkRules.Terminal.Contains(w.Status) &&
                !(w.Kind=="CLEANING" && w.Status=="REWORK_REQUIRED" &&
                    db.WorkItems.Any(r=>r.Kind=="REWORK" && r.ParentWorkId==w.WorkId &&
                        r.BranchId==w.BranchId && r.TurnoverNo==w.TurnoverNo && !WorkRules.Terminal.Contains(r.Status))) &&
                !(w.Kind=="REWORK" && w.Status=="PENDING_REINSPECTION" &&
                    db.WorkItems.Any(r=>r.Kind=="REWORK" && r.ParentWorkId==w.ParentWorkId &&
                        r.BranchId==w.BranchId && r.WorkId>w.WorkId && !WorkRules.Terminal.Contains(r.Status))));
        if(kind=="INTERNAL_REQUEST")query=VisibleRequests(query);
        if(!all||mine)query=query.Where(w=>w.CreatedBy==actor.Id||db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id&&(a.AssignmentStatus=="ACTIVE"||((kind=="INTERNAL_REQUEST"||kind=="MAINTENANCE")&&(a.AssignmentStatus=="COMPLETED"||(w.Status=="CANCELLED"&&a.AssignmentStatus=="CANCELLED")))))
            ||db.WorkEvents.Any(e=>e.WorkId==w.WorkId&&e.EventType=="HANDOVER_OFFERED"&&e.RecipientUserId==actor.Id&&!db.WorkEvents.Any(d=>d.RelatedEventId==e.WorkEventId&&(d.EventType=="HANDOVER_ACCEPTED"||d.EventType=="HANDOVER_REJECTED"))));
        if(assignedToMe)query=query.Where(w=>db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id&&(a.AssignmentStatus=="ACTIVE"||(a.AssignmentStatus=="COMPLETED"&&(kind!="MAINTENANCE"||w.Status=="CLOSED"||w.Status=="COMPLETED")))));
        if(historyMine)query=query.Where(w=>db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id));
        if(priorityId!=null)query=query.Where(w=>w.PriorityId==priorityId);
        if(!string.IsNullOrEmpty(queue)){
            Output.Require(kind=="MAINTENANCE","MAINTENANCE_QUEUE_REQUIRED",400);
            query=queue switch{
                "awaiting"=>query.Where(w=>w.Status=="PENDING"&&db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssignmentStatus=="ACTIVE"&&a.AcceptedAt==null)),
                "active"=>query.Where(w=>w.Status=="IN_PROGRESS"||w.Status=="ON_HOLD"),
                "review"=>MaintenanceQueries.Open(query,db.WorkEvents).Where(w=>w.Status=="COMPLETED"),
                "rework"=>query.Where(w=>!WorkRules.Terminal.Contains(w.Status)&&db.WorkEvents.Any(e=>e.WorkId==w.WorkId&&(e.EventType=="REOPEN"||e.EventType=="REPAIR_REWORK_REQUIRED"))),
                "scheduled"=>query.Where(w=>w.WorkTemplateId!=null),
                _=>throw new ApiException(400,"INVALID_MAINTENANCE_QUEUE")};
        }
        if(!string.IsNullOrWhiteSpace(search)){var term=search.Trim();query=query.Where(w=>w.Title.Contains(term)||w.WorkNo.Contains(term)||db.Rooms.Any(r=>r.RoomId==w.RoomId&&r.Code.Contains(term)));}
        if(departmentId!=null)query=query.Where(w=>w.DepartmentId==departmentId);
        if(overdue)query=WorkRules.Overdue(query,Now);
        if(from!=null)query=query.Where(w=>w.CreatedAt>=from);
        if(to!=null)query=query.Where(w=>w.CreatedAt<to);
        Output.Require(from==null||to==null||from<to,"INVALID_DATE_RANGE",400);
        if(status!=null)query=query.Where(w=>w.Status==status);page=Math.Max(page,1);pageSize=Math.Clamp(pageSize,1,100);
        var pinned = query.OrderByDescending(w => w.Status == "IN_PROGRESS")
            .ThenBy(w => w.CompletedAt != null);
        var ordered=sort switch {
            "due" when cleaningCurrent => pinned.ThenBy(w=>w.DueAt==null).ThenBy(w=>w.DueAt).ThenBy(w=>w.WorkId),
            "room" when cleaningCurrent => pinned.ThenBy(w=>db.Rooms.Where(r=>r.RoomId==w.RoomId)
                .Select(r=>r.Code).FirstOrDefault()).ThenBy(w=>w.WorkId),
            "latest" => query.OrderByDescending(w=>w.WorkId),
            "due" => query.OrderBy(w=>w.DueAt==null).ThenBy(w=>w.DueAt).ThenByDescending(w=>w.WorkId),
            "title" => query.OrderBy(w=>w.Title).ThenByDescending(w=>w.WorkId),
            _=>throw new ApiException(400,"INVALID_WORK_SORT")
        };
        var rows=await ordered.Skip((page-1)*pageSize).Take(pageSize).ToArrayAsync(ct);
        var records=await MaintenanceRows(rows,ct);
        return new PageDto<ResourceDto>(records,await query.CountAsync(ct),page,pageSize);
    }
    private IQueryable<WorkEvent> PendingOffers(long id) => db.WorkEvents.AsNoTracking()
        .Where(e=>e.WorkId==id&&e.EventType=="HANDOVER_OFFERED"&&e.RecipientUserId==actor.Id
            &&!db.WorkEvents.Any(d=>d.RelatedEventId==e.WorkEventId&&(d.EventType=="HANDOVER_ACCEPTED"||d.EventType=="HANDOVER_REJECTED")));

    public async Task<object> Detail(long id,CancellationToken ct)
    {
        var w=await Load(id,"read",ct);
        var canViewHistory=await access.HasRole("OPERATION_MANAGER",w.BranchId,ct);
        var root=w.Kind=="REWORK"?w.ParentWorkId:w.WorkId;
        var reviews=w.Kind is "CLEANING" or "REWORK"
            ? await db.WorkItems.AsNoTracking().Where(x=>x.BranchId==w.BranchId&&x.ParentWorkId==root&&x.Kind=="INSPECTION")
                .OrderByDescending(x=>x.WorkId).Take(canViewHistory ? 10 : 1).Select(x=>new{x.WorkId,x.Status,x.Result,x.VerifiedAt,x.CompletionNote,
                    findings=db.InspectionFindings.Where(f=>f.InspectionWorkId==x.WorkId).Select(f=>new{f.Description,f.Status,f.ResolutionNote}).ToArray()}).ToArrayAsync(ct)
            : [];
        var context=await (from b in db.Branches.AsNoTracking() where b.BranchId==w.BranchId
            select new {branch=b.Name,room=db.Rooms.Where(r=>r.RoomId==w.RoomId).Select(r=>r.Code).FirstOrDefault(),
                roomCapacity=(from r in db.Rooms join t in db.RoomTypes on r.RoomTypeId equals t.RoomTypeId where r.RoomId==w.RoomId select (int?)t.Capacity).FirstOrDefault(),
                floor=(from r in db.Rooms join l in db.Locations on r.LocationId equals l.LocationId where r.RoomId==w.RoomId select l.Name).FirstOrDefault()}).SingleAsync(ct);
        var canCoordinate=w.Kind=="INTERNAL_REQUEST"&&await RequestAuthority(w,ct);
        var readOnlyActor=await IsReadOnlyWorkActor(w.Kind,w.BranchId,ct);
        var assignments=await db.WorkAssignments.AsNoTracking().Where(x=>x.WorkId==id).ToArrayAsync(ct);
        var requestCoordinatorMissing = w.Kind == "INTERNAL_REQUEST" && w.CreatedBy == actor.Id
            && w.Status is "SUBMITTED" or "PENDING_ACCEPTANCE" && !assignments.Any(a => a.AssignmentStatus == "ACTIVE")
            && !await db.RequestWorkflows.AnyAsync(r => r.WorkId == id, ct)
            && !await RequestCoordinators(w, w.DepartmentId).AnyAsync(ct);
        var canHandle=!readOnlyActor&&(canCoordinate||assignments.Any(a=>a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE"));
        var requestAssignmentConflict=w.Kind=="INTERNAL_REQUEST"&&assignments.Any(a=>a.AssigneeUserId==w.CreatedBy)
            &&!await requests.IsManagedRequest(id,ct);
        var canRequestHandover=await CleaningContinuationAccess.CanRequestHandover(db,actor,clock,id,w.BranchId,ct);
        var hasPendingHandover=w.Kind is "CLEANING" or "REWORK"&&await CleaningContinuationAccess.HasPendingHandover(db,id,ct);
        var canAcceptHandover=hasPendingHandover&&await access.HasRole("HOUSEKEEPING_SUPERVISOR",w.BranchId,ct)
            &&await access.Allows("CLEANING_ASSIGN",w.BranchId,ct:ct);
        if(w.Kind=="MAINTENANCE"){
            canRequestHandover=await CanRequestMaintenanceHandover(w,ct);
            hasPendingHandover=await CleaningContinuationAccess.HasPendingHandover(db,id,ct);
            canAcceptHandover=hasPendingHandover&&await access.HasRole("MAINTENANCE_SUPERVISOR",w.BranchId,ct)
                &&await access.Allows("MAINTENANCE_ASSIGN",w.BranchId,ct:ct);
        }
        var openIssues=w.Kind is "CLEANING" or "REWORK"&&await CleaningIssues(w.Kind=="REWORK"?w.ParentWorkId!.Value:w.WorkId).AnyAsync(i=>i.Status!="CLOSED"&&i.Status!="CANCELLED",ct);
        var canConfirmRoomIssue=openIssues&&w.Kind=="CLEANING"&&await CanReportDuringHousekeeping(w,ct)&&await access.HasRole("HOUSEKEEPING_SUPERVISOR",w.BranchId,ct);
        var canRecordPaperInspection=!openIssues&&w.Kind=="CLEANING"&&w.Status is "PENDING_INSPECTION" or "REWORK_REQUIRED"
            &&!await db.WorkItems.AnyAsync(r=>r.ParentWorkId==id&&r.Kind=="REWORK"&&!WorkRules.Terminal.Contains(r.Status)&&r.Status!="PENDING_REINSPECTION",ct)
            &&await access.Allows("INSPECTION_PERFORM",w.BranchId,ct:ct)
            &&!await db.WorkAssignments.AnyAsync(a=>a.AssigneeUserId==actor.Id&&(a.WorkId==id||db.WorkItems.Any(r=>r.WorkId==a.WorkId&&r.ParentWorkId==id&&r.Kind=="REWORK")),ct);
        var inspectionVariant=w.Kind=="CLEANING"&&(w.Status is "PENDING_INSPECTION" or "REWORK_REQUIRED")
            ? (await CleaningAfterRemediation(w.BranchId,ct)).Contains(id)?"SC":!openIssues&&await CleaningAfterRework(w.BranchId).ContainsAsync(id,ct)?"DL":null
            :w.Kind=="REWORK"&&w.Status=="PENDING_REINSPECTION"?"DL":null;
        long? handoverRequesterId=null;
        if(w.Kind is "CLEANING" or "REWORK" && !assignments.Any(a=>a.AssignmentStatus=="ACTIVE")
            && await access.Allows("CLEANING_ASSIGN",w.BranchId,ct:ct))
            handoverRequesterId=await (from accepted in db.WorkEvents.AsNoTracking()
                join request in db.WorkEvents on accepted.RelatedEventId equals request.WorkEventId
                where accepted.WorkId==id && accepted.EventType=="SUPERVISOR_HANDOVER_ACCEPTED"
                    && request.WorkId==id && request.EventType=="SUPERVISOR_HANDOVER_REQUESTED"
                orderby accepted.WorkEventId descending select (long?)request.ActorUserId).FirstOrDefaultAsync(ct);
        var workRow=w.Kind=="MAINTENANCE" ? (await MaintenanceRows([w],ct)).Single() : Output.Record(w);
        return new {work=workRow,inspectionVariant,handoverRequesterId,
            repairReworkReason=w.Kind=="MAINTENANCE" && w.Status is "PENDING" or "IN_PROGRESS" or "ON_HOLD"
                ? await db.WorkEvents.AsNoTracking().Where(e=>e.WorkId==id&&e.EventType=="REPAIR_REWORK_REQUIRED")
                    .OrderByDescending(e=>e.WorkEventId).Select(e=>e.Reason).FirstOrDefaultAsync(ct) : null,
            pendingHandoverOfferId=await PendingOffers(id).OrderByDescending(e=>e.WorkEventId).Select(e=>(long?)e.WorkEventId).FirstOrDefaultAsync(ct),
            isRoomIssue=w.Kind=="INCIDENT"&&await IsRoomIssue(id,ct),
            // Repairs and reinspections open on the room issue they belong to.
            roomIssueId=await db.WorkItems.AsNoTracking().Where(i=>i.Kind=="INCIDENT"&&i.RoomId!=null&&(i.WorkId==id||i.WorkId==w.ParentWorkId
                ||db.RequestWorkflows.Any(r=>r.WorkId==id&&r.ParentRequestWorkId==i.WorkId))).Select(i=>(long?)i.WorkId).FirstOrDefaultAsync(ct),
            completionReport=!canViewHistory && (w.Kind is "CLEANING" or "REWORK" || w.Kind=="MAINTENANCE" && w.CompletedAt!=null)
                ? await LatestCompletionReport(id,ct) : null,
            supportAssignments=w.Kind is "CLEANING" or "REWORK" ? await SupportDuties([id],false,ct) : [],
            suppliesConsumed=await db.SupplyReservations.AsNoTracking().AnyAsync(r=>r.WorkId==id&&r.Status=="CONSUMED",ct)
                ||await db.AuditLogs.AsNoTracking().AnyAsync(a=>a.EntityType=="WorkItem"&&a.EntityKey==id.ToString()&&a.Action=="WORK_MATERIALS_CONFIRMED",ct),
            assignments=assignments.Select(Output.Record),
            context,reviews,roomIssues=await CleaningIssueDetails(w,ct),hasOpenRoomIssues=openIssues,maintenance=await MaintenanceContext(w,canViewHistory,ct),capabilities=new{canContinueCleaning=w.Kind is "CLEANING" or "REWORK"&&await HotelOps.Api.Compact.Security.CleaningContinuationAccess.CanFinishExisting(db,actor,clock,id,w.BranchId,ct),canRecordPaperInspection,canConfirmRoomIssue,canReportRoomIssue=await CanReportDuringHousekeeping(w,ct),
                canRequestHandover,canAcceptHandover,hasPendingHandover,requestAssignmentConflict,requestCoordinatorMissing,canCoordinateRequest=canCoordinate,canHandleRequest=canHandle,canCoordinateIncident=!readOnlyActor&&w.Kind=="INCIDENT"&&await access.Allows("INCIDENT_TRIAGE",w.BranchId,ct:ct)},
            attachments=await db.Attachments.AsNoTracking().Where(a=>a.WorkId==id&&a.InvalidatedAt==null).OrderByDescending(a=>a.AttachmentId).Select(a=>new{a.AttachmentId,a.OriginalName,a.MimeType,a.ByteLength,a.CreatedAt}).ToArrayAsync(ct),
            assignmentDetails=await (from a in db.WorkAssignments.AsNoTracking() join u in db.Users on a.AssignedBy equals u.UserId join recipient in db.Users on a.AssigneeUserId equals recipient.UserId where a.WorkId==id orderby a.AssignedAt descending select new{a.AssignmentId,assignedBy=u.FullName,assignee=recipient.FullName,a.AssignedAt,a.AcceptedAt,a.EndedAt,a.AssignmentStatus}).ToArrayAsync(ct),
            checklist=(await db.WorkChecklistItems.AsNoTracking().Where(x=>x.WorkId==id).OrderBy(x=>x.WorkChecklistItemId).ToArrayAsync(ct)).Select(Output.Record),
            findings=(await db.InspectionFindings.AsNoTracking().Where(x=>x.InspectionWorkId==id).ToArrayAsync(ct)).Select(Output.Record),
            links=(await db.WorkLinks.AsNoTracking().Where(x=>x.SourceWorkId==id).ToArrayAsync(ct)).Select(Output.Record),
            time=(await db.WorkIntervals.AsNoTracking().Where(x=>x.WorkId==id).ToArrayAsync(ct)).Select(Output.Record),
            events=canViewHistory ? (await db.WorkEvents.AsNoTracking().Where(x=>x.WorkId==id).OrderByDescending(x=>x.WorkEventId).Take(200)
                .Select(e=>new { Event=e, Actor=db.Users.Where(u=>u.UserId==e.ActorUserId).Select(u=>u.FullName).FirstOrDefault() })
                .ToArrayAsync(ct)).Select(row=>new ResourceDto(nameof(WorkEvent),
                    new Dictionary<string,object?>(Output.Record(row.Event).Fields){["actor"]=row.Actor})) : Array.Empty<ResourceDto>()};
    }
    private async Task<bool> RequestAuthority(WorkItem w,CancellationToken ct) =>
        !await IsReadOnlyWorkActor(w.Kind,w.BranchId,ct)
        &&await access.Allows("IR_PROCESS",w.BranchId,ct:ct)
        &&await db.Memberships.AnyAsync(m=>m.UserId==actor.Id&&m.BranchId==w.BranchId&&m.Kind=="DEPARTMENT_AUTHORITY"&&m.DepartmentId==w.DepartmentId&&m.ValidFrom<=Now&&(m.ValidTo==null||m.ValidTo>Now),ct);
    public async Task<object> CleaningQueue(long branchId,string queue,int page,CancellationToken ct,string? search=null,string sort="due",long? floorId=null)
    {
        await access.Require("CLEANING_ASSIGN",branchId,ct:ct);
        await access.Require("CLEANING_VIEW",branchId,ct:ct);
        var active=db.WorkItems.AsNoTracking().Where(w=>w.BranchId==branchId&&!WorkRules.Terminal.Contains(w.Status));
        var roots=active.Where(w=>w.Kind=="CLEANING");
        // Submitted rework is inspected on the original cleaning. Until then the child owns the room.
        var rounds=active.Where(w=>w.Kind=="CLEANING" ||
            w.Kind=="REWORK" && w.Status!="PENDING_REINSPECTION" &&
            roots.Any(root=>root.WorkId==w.ParentWorkId && root.RoomId==w.RoomId && root.TurnoverNo==w.TurnoverNo));
        var currentIds=rounds.Where(w=>w.RoomId!=null).GroupBy(w=>w.RoomId).Select(group=>group.Max(w=>w.WorkId));
        var query=rounds.Where(w=>w.RoomId==null || currentIds.Contains(w.WorkId));
        var branchRooms=db.Rooms.AsNoTracking().Where(r=>r.BranchId==branchId);
        var floors=await db.Locations.AsNoTracking().Where(f=>f.BranchId==branchId&&branchRooms.Any(r=>r.LocationId==f.LocationId))
            .OrderBy(f=>f.FloorNumber).ThenBy(f=>f.Name).Select(f=>new{f.LocationId,f.Name}).ToArrayAsync(ct);
        var roomsQuery=RoomsNeedingCleaning(branchId);
        if(floorId!=null){
            query=query.Where(w=>branchRooms.Any(r=>r.RoomId==w.RoomId&&r.LocationId==floorId));
            roomsQuery=roomsQuery.Where(r=>r.LocationId==floorId);
        }
        if(!string.IsNullOrWhiteSpace(search)){
            var term=search.Trim();
            query=query.Where(w=>w.Title.Contains(term)||branchRooms.Any(r=>r.RoomId==w.RoomId&&r.Code.Contains(term)));
            roomsQuery=roomsQuery.Where(r=>r.Code.Contains(term));
        }
        var incidentWork=await CleaningWithOpenIssues(branchId).ToArrayAsync(ct);
        var afterRemediation=await CleaningAfterRemediation(branchId,ct);
        var afterRework=await CleaningAfterRework(branchId).ToArrayAsync(ct);
        var awaitingRemedy=await CleaningAwaitingRemedy(branchId,ct);
        query=query.Where(w=>!awaitingRemedy.Contains(w.WorkId)||!(w.Status=="PENDING_INSPECTION"||w.Status=="REWORK_REQUIRED"));
        var repairCleanings=RepairCleaningIds();
        // REWORK starts in PENDING_ACCEPTANCE even when no floor duty is available.
        var countRows=await query.Select(w=>new{
            w.WorkId,w.Kind,afterRepair=repairCleanings.Contains(w.WorkId),
            Status=w.Kind=="REWORK" && w.Status=="PENDING_ACCEPTANCE"
                && !db.WorkAssignments.Any(a=>a.WorkId==w.WorkId && a.AssignmentStatus=="ACTIVE")
                ? "PENDING_ASSIGNMENT" : w.Status
        }).ToArrayAsync(ct);
        var unassignedIds=countRows.Where(w=>w.Status=="PENDING_ASSIGNMENT").Select(w=>w.WorkId).ToArray();
        var afterRepairIds=countRows.Where(w=>w.afterRepair).Select(w=>w.WorkId).ToHashSet();
        var reworkIds=countRows.Where(w=>w.Kind=="REWORK" || w.afterRepair && w.Status!="PENDING_INSPECTION" && w.Status!="REWORK_REQUIRED"
            || w.Status=="REWORK_REQUIRED" && !incidentWork.Contains(w.WorkId) && !afterRework.Contains(w.WorkId)
            && !afterRemediation.Contains(w.WorkId)).Select(w=>w.WorkId).ToArray();
        var reworkCount=reworkIds.Length;
        var counts=countRows.GroupBy(w=>(w.Status=="PENDING_INSPECTION"||w.Status=="REWORK_REQUIRED")&&afterRemediation.Contains(w.WorkId)?"PENDING_INSPECTION_SC":(w.Status=="PENDING_INSPECTION"||w.Status=="REWORK_REQUIRED")&&incidentWork.Contains(w.WorkId)?"INCIDENT_INSPECTION":afterRework.Contains(w.WorkId)?"PENDING_INSPECTION_DL":w.Status).Select(g=>new{status=g.Key,count=g.Count()}).ToArray();
        query=queue switch {
            "unassigned"=>query.Where(w=>unassignedIds.Contains(w.WorkId)),
            "assigned"=>query.Where(w=>w.Status=="ASSIGNED"||w.Status=="PENDING_ACCEPTANCE"&&!unassignedIds.Contains(w.WorkId)||w.Status=="ACCEPTED"),
            "doing"=>query.Where(w=>w.Status=="IN_PROGRESS"||w.Status=="ON_HOLD"),
            "inspect"=>query.Where(w=>(w.Status=="PENDING_INSPECTION"||w.Status=="REWORK_REQUIRED")&&(afterRemediation.Contains(w.WorkId)||!incidentWork.Contains(w.WorkId)&&(w.Status=="PENDING_INSPECTION"||afterRework.Contains(w.WorkId)))),
            "incidents"=>query.Where(w=>(w.Status=="PENDING_INSPECTION"||w.Status=="REWORK_REQUIRED")&&incidentWork.Contains(w.WorkId)&&!afterRemediation.Contains(w.WorkId)),
            "rework"=>query.Where(w=>reworkIds.Contains(w.WorkId)),
            "all"=>query,
            "rooms"=>query.Where(w=>false),
            _=>throw new ApiException(400,"INVALID_QUEUE")};
        page=Math.Clamp(page,1,1000000);
        var rows=await query.Select(w=>new CleaningQueueEntry(w.WorkId,w.Title,w.RoomId,branchRooms.Where(r=>r.RoomId==w.RoomId).Select(r=>r.Code).FirstOrDefault(),w.Status,w.DueAt,null,
            (from room in branchRooms join floor in db.Locations on room.LocationId equals floor.LocationId where room.RoomId==w.RoomId select floor.Name).FirstOrDefault(),null,null,w.Kind,w.ParentWorkId)).ToArrayAsync(ct);
        var roomCount=await roomsQuery.CountAsync(ct);
        if(queue is "all" or "rooms"){
            var rooms=await (from room in roomsQuery join type in db.RoomTypes on room.RoomTypeId equals type.RoomTypeId
                join floor in db.Locations on room.LocationId equals floor.LocationId
                select new CleaningQueueEntry(null,"Phòng cần dọn",room.RoomId,room.Code,"PENDING_CLEANING",null,room.RowVersion,floor.Name,type.Name,type.Capacity,"CLEANING",null)).ToArrayAsync(ct);
            rows=rows.Concat(rooms).ToArray();
        }
        var total=rows.Length;
        var ordered=sort switch{
            "latest"=>rows.OrderBy(r=>r.WorkId!=null).ThenByDescending(r=>r.WorkId).ThenBy(r=>r.Room),
            "due"=>rows.OrderBy(r=>r.DueAt==null).ThenBy(r=>r.DueAt).ThenBy(r=>r.Room),
            "title"=>rows.OrderBy(r=>r.Title).ThenBy(r=>r.Room),
            _=>throw new ApiException(400,"INVALID_WORK_SORT")};
        // Calculate alerts across the filtered list before paging so an overloaded floor is never hidden on a later page.
        var workloads=await CleaningWorkloads(branchId,rows.Where(w=>w.WorkId!=null &&
            HousekeepingDispatchEvaluator.OccupiesSlot(w.Kind,w.Status,null)).Select(w=>w.WorkId!.Value).ToArray(),ct);
        var allIds=rows.Where(w=>w.WorkId!=null).Select(w=>w.WorkId!.Value).ToArray();
        var assignees=await (from a in db.WorkAssignments.AsNoTracking() join u in db.Users on a.AssigneeUserId equals u.UserId
            where allIds.Contains(a.WorkId)&&a.AssignmentStatus=="ACTIVE" select new{a.WorkId,u.UserId,u.FullName}).ToArrayAsync(ct);
        var timeZone=await db.Branches.AsNoTracking().Where(b=>b.BranchId==branchId).Select(b=>b.Timezone).SingleAsync(ct);
        var now = Now;
        var overloadAlerts=rows.Where(w=>w.WorkId is long id && w.DueAt != null &&
                workloads.GetValueOrDefault(id) is { } load &&
                (w.DueAt <= now || w.DueAt > load.CutoffAt || load is { OverCapacity:true, EstimateUncertain:false }))
            .GroupBy(w=>workloads[w.WorkId!.Value].AssigneeUserId)
            .Select(group=>new {
                assignee=assignees.FirstOrDefault(a=>a.UserId==group.Key)?.FullName,
                floors=string.Join(", ",group.Select(w=>w.Floor).Where(f=>f!=null).Distinct()),
                deadlines=group.OrderBy(w=>w.DueAt).Select(w=>new{w.WorkId,w.Room,w.DueAt,overdue=w.DueAt<=now}),
                workload=workloads[group.First().WorkId!.Value]
            }).ToArray();
        rows=ordered.Skip((page-1)*50).Take(50).ToArray();
        var ids=rows.Where(w=>w.WorkId!=null).Select(w=>w.WorkId!.Value).ToArray();
        var incidentIds=incidentWork.Where(i=>ids.Contains(i)).ToArray();
        var support=await SupportDuties(ids,true,ct);
        return new{floors,timeZone,overloadAlerts,reworkCount,items=rows.Select(w=>new{w.WorkId,w.Kind,w.ParentWorkId,w.Title,w.RoomId,room=w.Room,afterRepair=w.WorkId is long workId&&afterRepairIds.Contains(workId),workload=w.WorkId is long id?workloads.GetValueOrDefault(id):null,supportFloors=support.FirstOrDefault(a=>a.WorkId==w.WorkId)?.Floors,w.Status,w.DueAt,w.RowVersion,w.Floor,w.RoomType,w.Capacity,isRoom=w.WorkId==null,inspectionVariant=w.WorkId!=null&&afterRemediation.Contains(w.WorkId.Value)?"SC":w.WorkId!=null&&afterRework.Contains(w.WorkId.Value)&&!incidentIds.Contains(w.WorkId.Value)?"DL":null,hasRoomIssue=w.WorkId!=null&&incidentIds.Contains(w.WorkId.Value),assignee=string.Join(", ",assignees.Where(a=>a.WorkId==w.WorkId).Select(a=>a.FullName))}),counts=counts.Concat([new{status="PENDING_CLEANING",count=roomCount}]),total,page,pageSize=50};
    }
    private sealed record CleaningQueueEntry(long? WorkId,string Title,long? RoomId,string? Room,string Status,DateTime? DueAt,byte[]? RowVersion,string? Floor,string? RoomType,int? Capacity,string Kind,long? ParentWorkId);
    public async Task<object> Related(long id,CancellationToken ct)
    {
        var w=await Load(id,"read",ct);var root=w.ParentWorkId??w.WorkId;
        var candidates=await VisibleRequests(db.WorkItems.AsNoTracking()).Where(x=>x.BranchId==w.BranchId&&(x.WorkId==root||x.ParentWorkId==root)).OrderByDescending(x=>x.WorkId).ToArrayAsync(ct);
        var visible=new List<ResourceDto>();
        foreach(var item in candidates)if(await access.Allows(WorkRules.Permission(item.Kind,"read"),item.BranchId,await Owns(item,ct),ct:ct))visible.Add(Output.Record(item));
        return visible;
    }
    public async Task<object> Candidates(long branchId,string kind,CancellationToken ct,long? workId=null)
    {
        await RequireWorkMutation(kind,branchId,ct);
        long? requesterId=null;
        if(kind is "MAINTENANCE" or "INCIDENT")
            await access.Require(kind=="MAINTENANCE"?"MAINTENANCE_ASSIGN":"INCIDENT_TRIAGE",branchId,ct:ct);
        if(workId==null)await access.Require(WorkRules.Permission(kind,"assign"),branchId,ct:ct);
        else if(kind is "CLEANING" or "REWORK" && await access.Allows("CLEANING_ASSIGN",branchId,ct:ct)){
            var work=await Load(workId.Value,"assign",ct);
            Output.Require(work.BranchId==branchId&&work.Kind==kind,"WORK_SCOPE_MISMATCH",403);
        }
        else {
            var work=await Load(workId.Value,"handover-offer",ct);
            Output.Require(work.BranchId==branchId&&work.Kind==kind,"WORK_SCOPE_MISMATCH",403);
            if(kind=="INTERNAL_REQUEST")requesterId=work.CreatedBy;
            Output.Require(await db.WorkAssignments.AnyAsync(a=>a.WorkId==workId&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE",ct)
                ||kind=="INTERNAL_REQUEST"&&await RequestAuthority(work,ct),"CURRENT_ASSIGNEE_REQUIRED",403);
        }
        return await CandidateRows(branchId,kind,ct,onShiftOnly:kind is "CLEANING" or "REWORK" or "MAINTENANCE",excludeUserId:requesterId);
    }
    private sealed record WorkCandidate(long UserId,string EmployeeCode,string FullName,bool Busy=false,int Open=0);
    private async Task<WorkCandidate[]> CandidateRows(long branchId,string kind,CancellationToken ct,bool onShiftOnly=false,long? excludeUserId=null,long? floorId=null){
        var now=Now;var code=WorkRules.Permission(kind,"execute");
        var onShift=onShiftOnly?(kind=="MAINTENANCE"?await CurrentMaintenanceShift(branchId,ct):await CurrentCleaningShift(branchId,ct)):db.WorkdayAssignments.AsNoTracking();
        if(floorId!=null)onShift=onShift.Where(a=>a.FirstFloorLocationId==floorId||a.SecondFloorLocationId==floorId);
        var housekeepers=HousekeepingStaffIds(branchId);
        var rows=await (from ur in db.UserRoles join role in db.Roles on ur.RoleId equals role.RoleId join grant in db.RolePermissions on role.RoleId equals grant.RoleId join p in db.Permissions on grant.PermissionId equals p.PermissionId join user in db.Users on ur.UserId equals user.UserId
            where ur.RevokedAt==null&&ur.AssignedAt<=now&&(ur.ExpiresAt==null||ur.ExpiresAt>now)&&role.IsActive&&p.Code==code&&p.IsActive
            &&((ur.BranchId==null&&grant.DataScope=="ALL")||(ur.BranchId==branchId&&(grant.DataScope=="ALL"||grant.DataScope=="BRANCH"||grant.DataScope=="OWN")))
            &&user.UserId!=excludeUserId&&user.AccountStatus=="ACTIVE"&&user.EmploymentStatus=="ACTIVE"&&user.DeletedAt==null
            &&(kind!="MAINTENANCE"||role.Code=="MAINTENANCE_STAFF")
            &&!db.UserRoles.Any(blocked=>blocked.UserId==user.UserId&&blocked.RevokedAt==null&&blocked.AssignedAt<=now&&(blocked.ExpiresAt==null||blocked.ExpiresAt>now)
                &&(blocked.BranchId==null||blocked.BranchId==branchId)&&db.Roles.Any(br=>br.RoleId==blocked.RoleId&&br.IsActive
                    &&(br.Code=="OWNER"||(kind=="MAINTENANCE"&&br.Code=="MAINTENANCE_SUPERVISOR")||((kind=="INCIDENT"||kind=="INTERNAL_REQUEST")&&br.Code=="OPERATION_MANAGER"))))
            &&(!onShiftOnly||(onShift.Any(a=>a.UserId==user.UserId)&&(kind=="MAINTENANCE"||housekeepers.Contains(user.UserId))))
            &&db.Memberships.Any(m=>m.UserId==user.UserId&&m.BranchId==branchId&&m.Kind=="BRANCH_ACCESS"&&m.ValidFrom<=now&&(m.ValidTo==null||m.ValidTo>now))
            select new{user.UserId,user.EmployeeCode,user.FullName,
                Busy=kind=="MAINTENANCE"&&db.WorkIntervals.Any(t=>t.UserId==user.UserId&&t.ClosedAt==null),
                Open=kind=="MAINTENANCE"?db.WorkAssignments.Count(a=>a.AssigneeUserId==user.UserId&&a.AssignmentStatus=="ACTIVE"
                    &&db.WorkItems.Any(w=>w.WorkId==a.WorkId&&!WorkRules.Terminal.Contains(w.Status))):0})
            .Distinct().OrderBy(u=>u.Busy).ThenBy(u=>u.Open).ThenBy(u=>u.FullName).Take(200).ToArrayAsync(ct);
        return rows.Select(u=>new WorkCandidate(u.UserId,u.EmployeeCode,u.FullName,u.Busy,u.Open)).ToArray();
    }
    public Task<object> Create(CreateWorkRequest r,CancellationToken ct)=>atomic.Run(async()=>{
        if(r.Kind is "CLEANING" or "REWORK")await LockCleaningWorkday(ct);
        if(r.Kind is "CLEANING" or "REWORK" or "MAINTENANCE")await StaffSupplyService.Lock(db,ct);
        await RequireWorkMutation(r.Kind,r.BranchId,ct);
        await access.Require(WorkRules.Permission(r.Kind,"create"),r.BranchId,true,ct);
        if(r.Kind=="INCIDENT")Output.Require(!await access.HasRole("HK_STAFF",r.BranchId,ct),"HOUSEKEEPING_STAFF_CANNOT_REPORT_INCIDENT",403);
        if(r.Kind=="INCIDENT"&&r.RoomId!=null)Output.Require(!await access.HasRole("HOUSEKEEPING_SUPERVISOR",r.BranchId,ct),"ROOM_ISSUE_USE_WORKFLOW",409);
        if(r.Kind is "CLEANING" or "REWORK"){
            Output.Require(await (await CurrentCleaningShift(r.BranchId,ct)).AnyAsync(a=>a.UserId==actor.Id,ct),"CLEANING_CREATOR_NOT_ON_SHIFT",403);
            Output.Require(r.AssigneeUserId!=null,"CLEANING_ASSIGNEE_REQUIRED",400);
            Output.Require(r.RoomId!=null,"CLEANING_ROOM_REQUIRED",400);
            await ValidateDispatchContext(r.BranchId,r.RoomId!.Value,null,r.ParentWorkId,ct);
            await RequireDispatchAssignee(r.AssigneeUserId!.Value,r.BranchId,r.RoomId,null,r.IsCrossFloorSupport,ct);
        }
        Output.Require(r.Kind!="INSPECTION"||r.ChecklistTemplateId!=null,"INSPECTION_CHECKLIST_REQUIRED",400);
        var w=new WorkItem{BranchId=r.BranchId,Kind=r.Kind,Status=WorkRules.Initial(r.Kind),WorkNo=Guid.NewGuid().ToString("N"),Title=r.Title.Trim(),Description=r.Description,
            DepartmentId=r.DepartmentId,RequesterDepartmentId=r.RequesterDepartmentId,RoomId=r.RoomId,LocationId=r.LocationId,AssetId=r.AssetId,ParentWorkId=r.ParentWorkId,ChecklistTemplateId=r.ChecklistTemplateId,
            PriorityId=r.PriorityId,SeverityId=r.SeverityId,CategoryId=r.CategoryId,DueAt=r.DueAt,CreatedBy=actor.Id,CreatedAt=Now};
        if(w.Kind=="INTERNAL_REQUEST"){
            Output.Require(r.AssigneeUserId!=w.CreatedBy,"INDEPENDENT_VERIFIER_REQUIRED",403);
            await ApplyInternalRequestType(w,ct,r.AssigneeUserId);
            var departments=await db.Memberships.Where(m=>m.UserId==actor.Id&&m.BranchId==r.BranchId&&m.Kind=="EMPLOYMENT"&&m.ValidFrom<=Now&&(m.ValidTo==null||m.ValidTo>Now)).Select(m=>m.DepartmentId).Distinct().ToArrayAsync(ct);
            w.RequesterDepartmentId??=departments.Length==1?departments[0]:null;
            Output.Require(w.RequesterDepartmentId!=null&&departments.Contains(w.RequesterDepartmentId),"REQUESTER_DEPARTMENT_MEMBERSHIP_REQUIRED");
        }
        Room? room=null;
        if(r.RoomId!=null){room=await db.Rooms.SingleOrDefaultAsync(x=>x.RoomId==r.RoomId&&x.BranchId==r.BranchId&&x.IsActive,ct)??throw new ApiException(409,"ROOM_UNAVAILABLE");w.TurnoverNo=room.TurnoverNo;}
        if(r.RoomRowVersion!=null){
            Output.Require(w.Kind=="CLEANING"&&room!=null,"CLEANING_ROOM_REQUIRED",400);
            Output.Version(room!.RowVersion,r.RoomRowVersion);
            Output.Require(await RoomsNeedingCleaning(r.BranchId).AnyAsync(x=>x.RoomId==room.RoomId,ct),"ROOM_NO_LONGER_NEEDS_CLEANING");
        }
        if(r.ParentWorkId!=null){var parent=await Load(r.ParentWorkId.Value,"read",ct);Output.Require(parent.BranchId==w.BranchId,"PARENT_BRANCH_MISMATCH");
            if(r.Kind=="MAINTENANCE"&&parent.Kind=="INCIDENT"){
                if(await IsRoomIssue(parent.WorkId,ct)){
                    Output.Require(await access.HasRole("MAINTENANCE_SUPERVISOR",w.BranchId,ct),"MAINTENANCE_SUPERVISOR_REQUIRED",403);
                    var repairStage=await IssueStage(parent.WorkId,ct);
                    Output.Require(repairStage is "ROOM_ISSUE_REPAIR_REQUESTED" or "ROOM_ISSUE_REPAIR_CREATED","ROOM_ISSUE_WRONG_STAGE");
                    Output.Require(w.RoomId==parent.RoomId&&w.AssetId==parent.AssetId,"ROOM_ISSUE_OBJECT_NOT_IN_ROOM");
                }
                Output.Require(!WorkRules.Terminal.Contains(parent.Status),"ACTIVE_INCIDENT_REQUIRED");
                Output.Require(!await db.WorkItems.AnyAsync(x=>x.ParentWorkId==parent.WorkId&&x.Kind=="MAINTENANCE"&&x.Status!="CLOSED"&&x.Status!="CANCELLED",ct),"MAINTENANCE_ALREADY_ACTIVE");}
            if(r.Kind is "INSPECTION" or "REWORK")Output.Require(parent.Status is "PENDING_INSPECTION" or "REWORK_REQUIRED","CLEANING_NOT_READY_FOR_REVIEW");
            if(r.Kind=="REWORK"){Output.Require(parent.Kind=="CLEANING"&&parent.RoomId==w.RoomId&&parent.TurnoverNo==w.TurnoverNo,"CLEANING_PARENT_REQUIRED");w.DepartmentId=parent.DepartmentId;}}
        if(w.Kind is "INSPECTION" or "REWORK"){
            Output.Require(w.ParentWorkId!=null,"CLEANING_PARENT_REQUIRED",400);
            Output.Require(!await db.WorkItems.AnyAsync(x=>x.ParentWorkId==w.ParentWorkId&&x.Kind==w.Kind&&!WorkRules.Terminal.Contains(x.Status)
                && !(w.Kind=="REWORK"&&x.Status=="PENDING_REINSPECTION"&&db.WorkItems.Any(i=>i.ParentWorkId==w.ParentWorkId&&i.Kind=="INSPECTION"&&i.Status=="FAILED"&&i.WorkId>x.WorkId&&i.VerifiedAt>=x.CompletedAt)),ct),"HOUSEKEEPING_WORK_ALREADY_ACTIVE");
            if(w.Kind=="REWORK")Output.Require(await db.WorkItems.AnyAsync(x=>x.WorkId==w.ParentWorkId&&x.Kind=="CLEANING"&&x.Status=="REWORK_REQUIRED",ct),"REWORK_REQUIRES_FAILED_INSPECTION");
            else {
                Output.Require(!await db.WorkItems.AnyAsync(x=>x.ParentWorkId==w.ParentWorkId&&x.Kind=="REWORK"&&!WorkRules.Terminal.Contains(x.Status)&&x.Status!="PENDING_REINSPECTION",ct),"REWORK_NOT_SUBMITTED");
                if(await db.WorkItems.AnyAsync(x=>x.WorkId==w.ParentWorkId&&x.Status=="REWORK_REQUIRED",ct))
                    Output.Require(await db.WorkItems.AnyAsync(x=>x.ParentWorkId==w.ParentWorkId&&x.Kind=="REWORK"&&x.Status=="PENDING_REINSPECTION"
                        &&!db.WorkItems.Any(i=>i.ParentWorkId==w.ParentWorkId&&i.Kind=="INSPECTION"&&i.Status=="FAILED"&&i.WorkId>x.WorkId&&i.VerifiedAt>=x.CompletedAt),ct),"REWORK_NOT_SUBMITTED");
            }
        }
        if(w.Kind=="CLEANING"){
            Output.Require(room!=null,"ROOM_REQUIRED",400);
            Output.Require(!await db.WorkItems.AnyAsync(x=>x.RoomId==r.RoomId&&x.Kind=="CLEANING"&&!WorkRules.Terminal.Contains(x.Status),ct),"CLEANING_ALREADY_ACTIVE");
            Output.Require(await RoomsNeedingCleaning(r.BranchId).AnyAsync(x=>x.RoomId==r.RoomId,ct),"ROOM_NO_LONGER_NEEDS_CLEANING");
            w.DepartmentId=await (from a in await CurrentCleaningShift(r.BranchId,ct) join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
                where a.UserId==r.AssigneeUserId select (long?)s.DepartmentId).FirstOrDefaultAsync(ct);
            Output.Require(w.DepartmentId!=null,"CLEANING_ASSIGNEE_NOT_ON_SHIFT");
        }
        if(w.AssetId!=null)Output.Require(await db.Assets.AnyAsync(a=>a.AssetId==w.AssetId&&a.BranchId==w.BranchId&&a.IsActive,ct),"ASSET_UNAVAILABLE");
        if(w.ChecklistTemplateId!=null){var template=await db.ChecklistTemplates.SingleOrDefaultAsync(t=>t.ChecklistTemplateId==w.ChecklistTemplateId&&t.BranchId==w.BranchId&&t.IsActive&&t.PublishedAt!=null,ct);
            Output.Require(template!=null&&template.Kind==(w.Kind=="REWORK"?"CLEANING":w.Kind),"CHECKLIST_KIND_MISMATCH");}
        db.WorkItems.Add(w);await db.SaveChangesAsync(ct);
        if(w.ChecklistTemplateId!=null)foreach(var item in await db.ChecklistItems.Where(x=>x.ChecklistTemplateId==w.ChecklistTemplateId).ToArrayAsync(ct))
            db.WorkChecklistItems.Add(new WorkChecklistItem{BranchId=w.BranchId,WorkId=w.WorkId,ChecklistTemplateId=w.ChecklistTemplateId.Value,ChecklistItemId=item.ChecklistItemId,DescriptionSnapshot=item.Description,RequiredSnapshot=item.IsRequired,WeightSnapshot=item.Weight});
        if(w.Kind=="CLEANING")room!.CurrentCleaningWorkId=w.WorkId;
        if(w.Kind=="MAINTENANCE"){
            await access.RequireRolePermission("MAINTENANCE_SUPERVISOR","MAINTENANCE_ASSIGN",w.BranchId,ct);
            if(r.AssigneeUserId!=null){
                await RequireMaintenanceAssignee(r.AssigneeUserId.Value,w.BranchId,ct);
                db.WorkAssignments.Add(new WorkAssignment{WorkId=w.WorkId,BranchId=w.BranchId,AssigneeUserId=r.AssigneeUserId.Value,AssignedBy=actor.Id,AssignedAt=Now,AssignmentStatus="ACTIVE"});
                notifications.Add(w.BranchId,r.AssigneeUserId.Value,"WORK_ASSIGNED",w.Title,w.WorkId,null,Guid.NewGuid(),true);
            }
        }
        if(w.Kind=="INTERNAL_REQUEST"&&r.AssigneeUserId!=null){
            db.WorkAssignments.Add(new WorkAssignment{WorkId=w.WorkId,BranchId=w.BranchId,AssigneeUserId=r.AssigneeUserId.Value,AssignedBy=actor.Id,AssignedAt=Now,AssignmentStatus="ACTIVE"});
        }
        Event(w,"CREATED",Guid.NewGuid(),null,null);await db.SaveChangesAsync(ct);
        if(w.Kind is "CLEANING" or "REWORK")return await Act(w.WorkId,"assign",new ActionRequest(Convert.ToBase64String(w.RowVersion),Guid.NewGuid(),UserId:r.AssigneeUserId,IsCrossFloorSupport:r.IsCrossFloorSupport),ct);
        return (object)Output.Record(w);
    },ct);
    public async Task<object> Act(long id,string action,ActionRequest r,CancellationToken ct)
    {
        if(action=="unrepairable")return await CompleteUnrepairable(id,r,ct);
        // Discover immutable kind before opening the serializable transaction. Otherwise
        // a waiter could hold a shared row lock while the application-lock owner updates it.
        var cleaning=await db.WorkItems.AsNoTracking().AnyAsync(w=>w.WorkId==id&&(w.Kind=="CLEANING"||w.Kind=="REWORK"),ct);
        return await ActCore(id,action,r,ct,cleaningWork:cleaning);
    }
    private Task<object> ActCore(long id,string action,ActionRequest r,CancellationToken ct,bool roomWorkflow=false,bool cleaningWork=false)=>atomic.Run(async()=>{
        if(cleaningWork)await LockCleaningWorkday(ct);
        if(action is "request-handover" or "accept-handover-request")return await db.WorkItems.AnyAsync(w=>w.WorkId==id&&w.Kind=="MAINTENANCE",ct)
            ?await MaintenanceHandover(id,action,r,ct):await SupervisorHandover(id,action,r,ct);
        if(action is "assign" or "accept" or "start" or "complete" or "cancel" or "handover-accept" or "handover-offer")await StaffSupplyService.Lock(db,ct);
        var w=await Load(id,action is "handover-accept" or "handover-reject"?"read":action,ct);
        Output.Require(!await requests.IsManagedRequest(id,ct),"USE_REQUEST_WORKFLOW",403);
        await RequireWorkMutation(w.Kind,w.BranchId,ct);
        Output.Key(r.OperationKey);
        if(action is "accept" or "start" or "complete"&&w.Kind is "CLEANING" or "REWORK" or "MAINTENANCE"){
            var previous=await db.WorkEvents.AsNoTracking().SingleOrDefaultAsync(e=>e.WorkId==id&&e.ActorUserId==actor.Id&&e.OperationKey==r.OperationKey,ct);
            if(previous!=null){Output.Require(previous.EventType==action.ToUpperInvariant()&&previous.Reason==r.Reason&&(action!="complete"||CleaningMaterialReportMatches(previous.SnapshotJson,r.AttachmentIds,r.MaterialReport)),"IDEMPOTENCY_KEY_REUSED");return (object)Output.Record(w);}
        }
        Output.Version(w.RowVersion,r.RowVersion);Output.Key(r.OperationKey);
        Output.Require(w.Kind!="MAINTENANCE"||action!="verify","MAINTENANCE_STAFF_RESULT_REQUIRED",403);
        if(w.Kind=="MAINTENANCE"&&action is "complete" or "verify")await RequireReplacementSettled(id,ct);
        if(w.Kind is "CLEANING" or "REWORK")Output.Require(!action.StartsWith("handover-"),"USE_SUPERVISOR_HANDOVER",403);
        if(w.Kind=="MAINTENANCE")Output.Require(!action.StartsWith("handover-"),"MAINTENANCE_HANDOVER_NOT_SUPPORTED",403);
        Output.Require(w.Kind!="INCIDENT"||!await IsRoomIssue(id,ct),"ROOM_ISSUE_USE_WORKFLOW",409);
        if(w.Kind=="MAINTENANCE"&&w.ParentWorkId!=null&&await IsRoomIssue(w.ParentWorkId.Value,ct)){
            Output.Require(action is "assign" or "accept" or "start" or "complete" or "progress" or "pause" or "resume","ROOM_ISSUE_USE_WORKFLOW",403);
            Output.Require(await IssueStage(w.ParentWorkId.Value,ct) is "ROOM_ISSUE_REPAIR_REQUESTED" or "ROOM_ISSUE_REPAIR_CREATED","ROOM_ISSUE_WRONG_STAGE");
        }
        if(action is "handover-accept" or "handover-reject")await access.Require(WorkRules.Permission(w.Kind,"execute"),w.BranchId,true,ct);
        if(action.StartsWith("handover-")&&w.Kind is "MAINTENANCE" or "INCIDENT")
            await access.Require(w.Kind=="MAINTENANCE"?"MAINTENANCE_ASSIGN":"INCIDENT_TRIAGE",w.BranchId,ct:ct);
        if(w.RoomId!=null&&w.Kind is "CLEANING" or "INSPECTION" or "REWORK")Output.Require(await db.Rooms.AnyAsync(room=>room.RoomId==w.RoomId&&room.TurnoverNo==w.TurnoverNo&&room.IsActive,ct),"ROOM_CYCLE_NO_LONGER_CURRENT");
        Output.Require(!await db.WorkEvents.AnyAsync(e=>e.WorkId==id&&e.ActorUserId==actor.Id&&e.OperationKey==r.OperationKey,ct),"OPERATION_ALREADY_APPLIED");
        var before=w.Status;var now=Now;
        var a=await db.WorkAssignments.SingleOrDefaultAsync(x=>x.WorkId==id&&x.AssignmentStatus=="ACTIVE",ct);
        if(w.Kind is "CLEANING" or "REWORK" or "MAINTENANCE"&&action is "accept" or "start")
            Output.Require(!await CleaningContinuationAccess.HasPendingHandover(db,id,ct),"HANDOVER_REQUEST_PENDING");
        string? completionReport=null;
        if(action=="complete"&&w.Kind is "CLEANING" or "REWORK"){
            Output.Require(a?.AssigneeUserId==actor.Id,"CURRENT_ASSIGNEE_REQUIRED",403);
            completionReport=await ValidateCleaningCompletionReport(w,a!,r,ct);
        }
        if(action=="complete"&&w.Kind=="MAINTENANCE")completionReport=await ValidateMaintenanceCompletionReport(w,a,r,ct);
        if(w.Kind is "CLEANING" or "REWORK")await CleaningDeadline.LogIfOverdue(db,w,a,now,ct);
        if(action is "accept" or "start" or "resume" or "pause" or "complete" or "pass" or "fail" or "progress")
            Output.Require(a?.AssigneeUserId==actor.Id,"CURRENT_ASSIGNEE_REQUIRED",403);
        if(w.Kind=="INTERNAL_REQUEST"){
            if(action is "submit" or "verify" or "reopen")Output.Require(w.CreatedBy==actor.Id,"REQUESTER_REQUIRED",403);
            else if(action is "route" or "assign")Output.Require(await RequestAuthority(w,ct),"RECEIVING_DEPARTMENT_AUTHORITY_REQUIRED",403);
            else if(action is "accept" or "reject" or "start" or "complete" or "cancel" or "progress"){
                Output.Require(a?.AssigneeUserId==actor.Id||await RequestAuthority(w,ct),"RECEIVING_DEPARTMENT_AUTHORITY_REQUIRED",403);
            }
            // Only the requester can verify. Reassignment cannot erase a prior assignment to the requester.
            if(action is "assign" or "submit" or "accept" or "start" or "progress" or "complete")
                await RequireIndependentRequester(w,action=="assign"?r.UserId:null,ct);
        }
        if(action is "triage" or "escalate"){
            Output.Require(!WorkRules.Terminal.Contains(w.Status),"WORK_ALREADY_TERMINAL");Output.Reason(r.Reason);
            if(action=="triage"){
                Output.Require(w.Kind=="INCIDENT"&&r.PriorityId!=null&&r.DueAt>now,"PRIORITY_AND_FUTURE_DEADLINE_REQUIRED",400);
                w.PriorityId=r.PriorityId;w.SeverityId=r.SeverityId;w.CategoryId=r.CategoryId;w.DueAt=r.DueAt;
            }else{
                Output.Require(w.Kind is "INCIDENT" or "INTERNAL_REQUEST","ESCALATION_KIND_UNSUPPORTED",400);
                await notifications.ForPermission(w.BranchId,w.Kind=="INCIDENT"?"INCIDENT_ESCALATION_HANDLE":"IR_OVERDUE_HANDLE","WORK_ESCALATED",w.Title,id,null,r.OperationKey,ct);
            }
        }else if(action=="assign"){
            if(w.Kind=="MAINTENANCE"){
                await access.RequireRolePermission("MAINTENANCE_SUPERVISOR","MAINTENANCE_ASSIGN",w.BranchId,ct);
                Output.Require(r.UserId!=null,"MAINTENANCE_ASSIGNEE_REQUIRED",403);
                await RequireMaintenanceAssignee(r.UserId!.Value,w.BranchId,ct);
            }
            Output.Require(!WorkRules.Terminal.Contains(w.Status)&&r.UserId!=null,"ASSIGNMENT_NOT_ALLOWED");await access.Eligible(r.UserId!.Value,w.BranchId,ct);
            if(w.Kind is "CLEANING" or "REWORK")Output.Require(w.Status is not ("PENDING_INSPECTION" or "REWORK_REQUIRED" or "PENDING_REINSPECTION"),"SUBMITTED_HOUSEKEEPING_IMMUTABLE");
            if(w.Kind=="INSPECTION")Output.Require(w.Status!="PENDING_CONCLUSION","SUBMITTED_HOUSEKEEPING_IMMUTABLE");
            await access.EligibleFor(r.UserId.Value,w.BranchId,WorkRules.Permission(w.Kind,"execute"),ct);
            CleaningDispatchCandidateDto? dispatch=null;
            if(w.Kind is "CLEANING" or "REWORK")dispatch=await RequireDispatchAssignee(r.UserId.Value,w.BranchId,w.RoomId,id,r.IsCrossFloorSupport,ct);
            if(w.Kind=="INSPECTION")Output.Require(!await db.WorkAssignments.AnyAsync(x=>x.AssigneeUserId==r.UserId&&(x.WorkId==w.ParentWorkId||db.WorkItems.Any(q=>q.WorkId==x.WorkId&&q.ParentWorkId==w.ParentWorkId&&q.Kind=="REWORK")),ct),"INSPECTOR_MUST_BE_INDEPENDENT");
            if(w.Kind=="CLEANING")await supplies.Release(id,r.OperationKey,ct);
            // Reassignment releases old holds; posted consumption remains immutable.
            if(a!=null){if(w.Kind is not ("CLEANING" or "REWORK"))Output.Reason(r.Reason);await CloseTime(w,"REASSIGN",ct);now=Now;a.AssignmentStatus="REASSIGNED";a.EndedAt=now;await db.SaveChangesAsync(ct);}
            if(dispatch!=null){
                audit.Add("Work",id,"CLEANING_DISPATCH",w.BranchId,
                    before:new{w.PlannedStartAt,w.DueAt,assigneeUserId=a?.AssigneeUserId},
                    after:new{PlannedStartAt=dispatch.ExpectedStartAt,DueAt=dispatch.ExpectedEndAt,assigneeUserId=r.UserId,dispatch.WorkdayAssignmentId,IsCrossFloorSupport=r.IsCrossFloorSupport},key:r.OperationKey);
                w.PlannedStartAt=dispatch.ExpectedStartAt;w.DueAt=dispatch.ExpectedEndAt;w.CompletedAt=null;
            }
            db.WorkAssignments.Add(new WorkAssignment{WorkId=id,BranchId=w.BranchId,AssigneeUserId=r.UserId.Value,AssignedBy=actor.Id,AssignedAt=now,AssignmentStatus="ACTIVE",Reason=r.Reason,
                WorkdayAssignmentId=dispatch?.WorkdayAssignmentId,IsCrossFloorSupport=dispatch==null?null:r.IsCrossFloorSupport});
            w.Status=w.Kind switch{
                "CLEANING" or "OPERATIONAL" or "INSPECTION"=>"ASSIGNED",
                "REWORK"=>"PENDING_ACCEPTANCE",
                "INTERNAL_REQUEST" when w.Status is "SUBMITTED" or "ACCEPTED" or "IN_PROGRESS"=>"PENDING_ACCEPTANCE",
                "MAINTENANCE"=>"PENDING",
                _=>w.Status
            };
            notifications.Add(w.BranchId,r.UserId.Value,"WORK_ASSIGNED",w.Title,id,null,r.OperationKey,true);
        } else if(action=="progress"){
            Output.Require(w.Kind is not ("CLEANING" or "REWORK"),"HOUSEKEEPING_PROGRESS_NOT_SUPPORTED",403);
            Output.Require(a?.AssigneeUserId==actor.Id&&w.Status is "IN_PROGRESS" or "INSPECTING","ASSIGNEE_EXECUTION_REQUIRED",403);
            Output.Require(r.Progress is >=0 and <=100,"INVALID_PROGRESS",400);w.ProgressPercent=r.Progress!.Value;
        } else if(action.StartsWith("handover-")){
            if(w.Kind is "CLEANING" or "REWORK")
                Output.Require(a?.AcceptedAt==null&&w.ActualStartAt==null&&w.Status is "ASSIGNED" or "PENDING_ACCEPTANCE"
                    && !await db.WorkIntervals.AnyAsync(t=>t.WorkId==id,ct),"HOUSEKEEPING_HANDOVER_BEFORE_ACCEPT_ONLY");
            Output.Require(!WorkRules.Terminal.Contains(w.Status),"WORK_ALREADY_TERMINAL");Output.Reason(r.Reason);
            if(action=="handover-offer"){
                Output.Require(a?.AssigneeUserId==actor.Id&&r.UserId!=null,"ASSIGNEE_REQUIRED",403);await access.Eligible(r.UserId!.Value,w.BranchId,ct);
                if(w.Kind=="INTERNAL_REQUEST")await RequireIndependentRequester(w,r.UserId,ct);
                await access.EligibleFor(r.UserId.Value,w.BranchId,WorkRules.Permission(w.Kind,"execute"),ct);
                Event(w,"HANDOVER_OFFERED",r.OperationKey,r.Reason,before,r.UserId);notifications.Add(w.BranchId,r.UserId.Value,"HANDOVER_OFFERED",w.Title,id,null,r.OperationKey,true);
            }else{
                Output.Require(action is "handover-accept" or "handover-reject","UNKNOWN_ACTION",400);
                var offer=await db.WorkEvents.SingleOrDefaultAsync(e=>e.WorkEventId==r.RelatedId&&e.WorkId==id&&e.EventType=="HANDOVER_OFFERED"&&e.RecipientUserId==actor.Id,ct)??throw new ApiException(403,"HANDOVER_RECIPIENT_REQUIRED");
                if(action=="handover-accept"){
                    await access.Eligible(actor.Id,w.BranchId,ct);Output.Require(a!=null&&a.AssigneeUserId==offer.ActorUserId,"HANDOVER_ASSIGNMENT_CHANGED");
                    if(w.Kind=="INTERNAL_REQUEST")await RequireIndependentRequester(w,actor.Id,ct);
                    await access.EligibleFor(actor.Id,w.BranchId,WorkRules.Permission(w.Kind,"execute"),ct);
                    if(w.Kind=="CLEANING")await supplies.Release(id,r.OperationKey,ct);
                    await CloseTime(w,"REASSIGN",ct);now=Now;a!.EndedAt=now;a.AssignmentStatus="REASSIGNED";await db.SaveChangesAsync(ct);
                    db.WorkAssignments.Add(new WorkAssignment{WorkId=id,BranchId=w.BranchId,AssigneeUserId=actor.Id,AssignedBy=actor.Id,AssignedAt=now,AcceptedAt=now,AssignmentStatus="ACTIVE",Reason=r.Reason});
                    if(w.Kind=="INTERNAL_REQUEST"&&w.Status=="PENDING_ACCEPTANCE")
                        w.Status=WorkRules.Transition(w.Kind,w.Status,"accept");
                    if(w.Status=="IN_PROGRESS")w.Status=w.Kind=="OPERATIONAL"?"PAUSED":w.Kind is "CLEANING" or "REWORK" or "MAINTENANCE"?"ON_HOLD":w.Status;
                    if(w.Kind=="CLEANING"){
                        await db.SaveChangesAsync(ct);
                        await supplies.ConsumeForAcceptance(id,r.OperationKey,ct);
                    }
                }
                Event(w,action=="handover-accept"?"HANDOVER_ACCEPTED":"HANDOVER_REJECTED",r.OperationKey,r.Reason,before,null,offer.WorkEventId);
            }
            // Touch the aggregate version even when only its history changed.
            db.Entry(w).Property(x=>x.Title).IsModified=true;await db.SaveChangesAsync(ct);return (object)Output.Record(w);
        } else {
            if(w.Kind is "CLEANING" or "REWORK"&&action is "start" or "resume")
                Output.Require(!await (from other in db.WorkAssignments join job in db.WorkItems on other.WorkId equals job.WorkId
                    where other.AssigneeUserId==actor.Id&&other.AssignmentStatus=="ACTIVE"&&job.WorkId!=id
                        &&(job.Kind=="CLEANING"||job.Kind=="REWORK")&&job.CompletedAt==null&&(job.Status=="IN_PROGRESS"||job.Status=="ON_HOLD")
                    select job.WorkId).AnyAsync(ct),"ACTIVE_WORK_IN_PROGRESS");
            if(w.Kind is "CLEANING" or "REWORK"&&action is "accept" or "start" or "resume" or "pause" or "complete")
                await RequireExistingCleaningExecution(id,w.BranchId,ct);
            if(action is "start" or "resume"||w.Kind=="MAINTENANCE"&&action=="accept")
                Output.Require(!await db.WorkIntervals.AnyAsync(t=>t.UserId==actor.Id&&t.ClosedAt==null,ct),"ACTIVE_WORK_IN_PROGRESS");
            if(w.Kind is "CLEANING" or "REWORK"&&action is "accept" or "start")
                await HotelOps.Api.Compact.Security.ShiftCommandAccess.Require(db,actor.Id,w.BranchId,Now,ct);
            if(w.Kind=="CLEANING"&&action is "accept" or "start")
                await supplies.ConsumeForAcceptance(id,r.OperationKey,ct);
            if(action=="start"&&w.Kind is "CLEANING" or "REWORK"){
                if(a!.AcceptedAt==null){a.AcceptedAt=now;if(w.Kind=="REWORK")w.Status="ACCEPTED";}
            }
            var next=WorkRules.Transition(w.Kind,w.Status,action);
            if(w.Kind=="INTERNAL_REQUEST"&&action=="submit"){
                if(a==null)
                    await NotifyRequestCoordinators(w,w.DepartmentId,r.OperationKey,ct);
                else {
                    await access.EligibleFor(a.AssigneeUserId,w.BranchId,"IR_PROCESS",ct);
                    next="PENDING_ACCEPTANCE";
                    notifications.Add(w.BranchId,a.AssigneeUserId,"WORK_ASSIGNED",w.Title,id,null,r.OperationKey,true);
                }
            }
            if(action is "accept" or "start" or "resume" or "pause" or "complete" or "pass" or "fail"){
                Output.Require(a?.AssigneeUserId==actor.Id,"CURRENT_ASSIGNEE_REQUIRED",403);
                if(action=="accept"){Output.Require(a!.AcceptedAt==null,"ALREADY_ACCEPTED");a.AcceptedAt=now;}
                if(action is "start" or "resume"||w.Kind=="MAINTENANCE"&&action=="accept"){
                    Output.Require(a!.AcceptedAt!=null,"ACCEPT_ASSIGNMENT_FIRST");
                    db.WorkIntervals.Add(new WorkInterval{BranchId=w.BranchId,WorkId=id,AssignmentId=a.AssignmentId,UserId=actor.Id,OpenedBy=actor.Id,OpenedAt=now,EffectiveStartedAt=now});w.ActualStartAt??=now;
                }
            }
            if(action is "pause" or "reopen" or "cancel" or "reject" or "fail")Output.Reason(r.Reason);
            if(w.Kind=="CLEANING"&&action=="cancel")await supplies.Release(id,r.OperationKey,ct);
            if(action is "pause" or "complete" or "cancel" or "pass" or "fail")await CloseTime(w,action=="pause"?"PAUSE":action=="cancel"?"CANCEL":"COMPLETE",ct);
            if(action=="route"){
                Output.Require(r.RelatedId!=null&&await db.Departments.AnyAsync(d=>d.DepartmentId==r.RelatedId&&d.BranchId==w.BranchId&&d.IsActive,ct),"TARGET_DEPARTMENT_REQUIRED",400);
                if(w.Kind=="INTERNAL_REQUEST" && a==null && r.RelatedId!=w.DepartmentId)
                    await NotifyRequestCoordinators(w,r.RelatedId,r.OperationKey,ct);
                w.DepartmentId=r.RelatedId;
            }
            if(action=="verify"){
                if(w.Kind=="INTERNAL_REQUEST")Output.Require(w.CreatedBy==actor.Id,"REQUESTER_CONFIRMATION_REQUIRED",403);
                var operationalSelfReview=w.Kind=="OPERATIONAL"&&await access.HasRole("OPERATION_MANAGER",w.BranchId,ct);
                if(operationalSelfReview&&await db.WorkAssignments.AnyAsync(x=>x.WorkId==id&&x.AssigneeUserId==actor.Id,ct)){
                    Event(w,"OM_OPERATIONAL_SELF_REVIEW",Guid.NewGuid(),r.Reason,w.Status);
                    await db.SaveChangesAsync(ct);
                }
                if(!operationalSelfReview)Output.Require(!await db.WorkAssignments.AnyAsync(x=>x.WorkId==id&&x.AssigneeUserId==actor.Id,ct),"INDEPENDENT_VERIFIER_REQUIRED",403);
                if(w.Kind=="INCIDENT")Output.Require(!await db.WorkItems.AnyAsync(x=>x.ParentWorkId==id&&x.Kind=="MAINTENANCE"&&x.Status!="CLOSED"&&x.Status!="CANCELLED"
                    &&!(x.Status=="COMPLETED"&&x.Result=="PASS")
                    &&!(x.Status=="COMPLETED"&&x.Result=="FAIL"&&db.WorkLinks.Any(l=>l.TargetWorkId==x.WorkId&&l.Relation=="SOURCE"
                        &&db.WorkItems.Any(replacement=>replacement.WorkId==l.SourceWorkId&&replacement.ParentWorkId==id&&replacement.Status=="COMPLETED"&&replacement.Result=="PASS"))),ct),"MAINTENANCE_NOT_VERIFIED");
                w.VerifiedBy=actor.Id;w.VerifiedAt=now;w.ClosedAt=now;
            }
            if(action=="reopen"&&w.Kind=="MAINTENANCE")Output.Require(!await db.WorkAssignments.AnyAsync(x=>x.WorkId==id&&x.AssigneeUserId==actor.Id,ct),"INDEPENDENT_VERIFIER_REQUIRED",403);
            if(action=="complete"){
                if(ExecutionChecklistPolicy.RequiresSnapshot(w.Kind,w.ChecklistTemplateId!=null))
                    Output.Require(w.ChecklistTemplateId!=null&&await db.WorkChecklistItems.AnyAsync(x=>x.WorkId==id&&x.RequiredSnapshot,ct),"EXECUTION_CHECKLIST_REQUIRED");
                if(w.Kind is not ("CLEANING" or "REWORK" or "MAINTENANCE"))
                    Output.Require(!await db.WorkChecklistItems.AnyAsync(x=>x.WorkId==id&&x.RequiredSnapshot&&(x.Outcome==null||(w.Kind!="INSPECTION"&&x.Outcome!="PASS")),ct),"CHECKLIST_INCOMPLETE");
                w.CompletedAt=now;w.CompletionNote=r.Reason;w.ProgressPercent=100;
                if(w.Kind=="MAINTENANCE")w.Result="PASS";
                if(w.Kind is "CLEANING" or "REWORK"&&await CleaningIssues(w.Kind=="REWORK"?w.ParentWorkId!.Value:id).AnyAsync(i=>i.Status!="CLOSED"&&i.Status!="CANCELLED",ct))
                    Event(w,"CLEANING_WITH_INCIDENT",Guid.NewGuid(),"Hoàn thành vệ sinh, phòng có sự cố cần giám sát kiểm tra",w.Status);
            }
            if(action is "pass" or "fail"){
                Output.Require(w.ParentWorkId==null||!await CleaningIssues(w.ParentWorkId.Value).AnyAsync(i=>i.Status!="CLOSED"&&i.Status!="CANCELLED",ct),"CLEANING_INCIDENT_REVIEW_REQUIRED");
                Output.Require(!await db.WorkItems.AnyAsync(r=>r.ParentWorkId==w.ParentWorkId&&r.Kind=="REWORK"
                    &&!WorkRules.Terminal.Contains(r.Status)&&r.Status!="PENDING_REINSPECTION",ct),"REWORK_NOT_SUBMITTED");
                if(action=="pass"){
                    Output.Require(w.ChecklistTemplateId!=null&&await db.WorkChecklistItems.AnyAsync(x=>x.WorkId==id,ct),"INSPECTION_CHECKLIST_REQUIRED",409);
                    Output.Require(!await db.WorkChecklistItems.AnyAsync(x=>x.WorkId==id&&x.RequiredSnapshot&&x.Outcome!="PASS",ct),"CHECKLIST_INCOMPLETE");
                }
                w.Status=next;w.Result=action=="pass"?"PASS":"FAIL";w.VerifiedBy=actor.Id;w.VerifiedAt=now;w.ClosedAt=now;
                var parent=await db.WorkItems.SingleAsync(x=>x.WorkId==w.ParentWorkId,ct);var parentBefore=parent.Status;
                if(action=="fail")Output.Require(await db.InspectionFindings.AnyAsync(f=>f.InspectionWorkId==id&&f.Status=="OPEN",ct),"FINDING_REQUIRED");
                parent.Status=action=="pass"?"COMPLETED":"REWORK_REQUIRED";
                if(action=="fail")foreach(var recipient in await db.WorkAssignments.Where(x=>x.WorkId==parent.WorkId&&x.AssignmentStatus=="ACTIVE").Select(x=>x.AssigneeUserId).ToArrayAsync(ct))
                    notifications.Add(w.BranchId,recipient,"INSPECTION_FAILED",parent.Title,parent.WorkId,null,r.OperationKey,true);
                if(action=="pass"){
                    foreach(var rework in await db.WorkItems.Where(x=>x.ParentWorkId==parent.WorkId&&x.Kind=="REWORK"&&x.Status=="PENDING_REINSPECTION").ToArrayAsync(ct)){rework.Status="COMPLETED";rework.ClosedAt=now;await EndAssignments(rework,now,ct);}
                    parent.ClosedAt=now;await EndAssignments(parent,now,ct);
                }
                Event(parent,action=="pass"?"INSPECTION_PASSED":"INSPECTION_FAILED",Guid.NewGuid(),r.Reason,parentBefore);
            }
            if(action=="reopen"){w.VerifiedAt=null;w.VerifiedBy=null;w.ClosedAt=null;w.CompletedAt=null;w.ProgressPercent=0;
                if(a==null){w.Status=w.Kind=="OPERATIONAL"?"PENDING_ASSIGNMENT":next;next=w.Status;}}
            w.Status=next;
            if(next is "CLOSED" or "CANCELLED" or "PASSED" or "FAILED"||w.Kind=="MAINTENANCE"&&next=="COMPLETED")await EndAssignments(w,now,ct);
        }
        db.Entry(w).Property(x=>x.Title).IsModified=true;
        Event(w,action.ToUpperInvariant(),r.OperationKey,r.Reason,before);
        if(w.Kind=="MAINTENANCE"&&action=="accept")
            Event(w,"START",Guid.NewGuid(),r.Reason,before);
        if(w.Kind=="CLEANING"&&action=="start")
            db.WorkEvents.Local.Single(e=>e.WorkId==id&&e.OperationKey==r.OperationKey&&e.EventType=="START").SnapshotJson=
                System.Text.Json.JsonSerializer.Serialize(new{materialConsumptionMode="FULL_NORM_AT_ACCEPTANCE"});
        if(completionReport!=null)db.WorkEvents.Local.Single(e=>e.WorkId==id&&e.OperationKey==r.OperationKey&&e.EventType=="COMPLETE").SnapshotJson=completionReport;
        if(action is "complete" or "fail" or "verify" or "reopen")notifications.Add(w.BranchId,w.CreatedBy,"WORK_"+action.ToUpperInvariant(),w.Title,w.WorkId,null,r.OperationKey);
        if(w.Kind=="MAINTENANCE"&&action is "verify" or "reopen"){
            var recipient=a?.AssigneeUserId??await db.WorkAssignments.Where(x=>x.WorkId==id).OrderByDescending(x=>x.AssignmentId).Select(x=>(long?)x.AssigneeUserId).FirstOrDefaultAsync(ct);
            if(recipient!=null)notifications.Add(w.BranchId,recipient.Value,"MAINTENANCE_"+action.ToUpperInvariant(),w.Title,id,null,r.OperationKey);
        }
        if(action=="complete"&&w.Kind=="OPERATIONAL")await notifications.ForPermission(w.BranchId,WorkRules.Permission(w.Kind,"verify"),"PENDING_VERIFICATION",w.Title,w.WorkId,null,r.OperationKey,ct);
        await db.SaveChangesAsync(ct);
        if(action=="complete"&&w.Kind=="MAINTENANCE")await MaintenanceSucceeded(w,r,ct);
        if(action=="pass"&&w.RoomId!=null)await readiness.Reevaluate(w.RoomId.Value,id,r.OperationKey,"INSPECTION_PASSED",ct);
        return (object)Output.Record(w);
    },ct);
    private async Task RequireIndependentRequester(WorkItem work,long? recipientId,CancellationToken ct)
    {
        Output.Require(recipientId!=work.CreatedBy&&!await db.WorkAssignments.AnyAsync(a=>
            a.WorkId==work.WorkId&&a.AssigneeUserId==work.CreatedBy,ct),"INDEPENDENT_VERIFIER_REQUIRED",403);
    }
    private async Task EndAssignments(WorkItem w,DateTime now,CancellationToken ct){
        await CloseTime(w,w.Status=="CANCELLED"?"CANCEL":"COMPLETE",ct);
        foreach(var a in await db.WorkAssignments.Where(x=>x.WorkId==w.WorkId&&x.AssignmentStatus=="ACTIVE").ToArrayAsync(ct)){a.AssignmentStatus=w.Status=="CANCELLED"?"CANCELLED":"COMPLETED";a.EndedAt=Now;}
    }
    private async Task CloseTime(WorkItem w,string reason,CancellationToken ct){
        foreach(var t in await db.WorkIntervals.Where(x=>x.WorkId==w.WorkId&&x.ClosedAt==null).ToArrayAsync(ct)){t.ClosedAt=Now;t.EffectiveEndedAt=t.ClosedAt;t.ClosedBy=actor.Id;t.CloseReason=reason;}
        // Guards require time closure to precede status/assignment closure.
        await db.SaveChangesAsync(ct);
    }
    private void Event(WorkItem w,string type,Guid key,string? reason,string? from,long? recipient=null,long? related=null){
        db.WorkEvents.Add(new WorkEvent{BranchId=w.BranchId,WorkId=w.WorkId,ActorUserId=actor.Id,EventType=type,OperationKey=key,FromStatus=from,ToStatus=w.Status,Reason=reason,OccurredAt=Now,RecipientUserId=recipient,RelatedEventId=related,ProgressPercent=w.ProgressPercent});
        audit.Add("Work",w.WorkId,type,w.BranchId,after:new{w.Status,reason},key:key);
    }
    public Task<object> Checklist(long id,long itemId,ChecklistResultRequest r,CancellationToken ct)=>atomic.Run(async()=>{
        var w=await Load(id,"execute",ct);Output.Require(w.Status is "IN_PROGRESS" or "INSPECTING","WORK_NOT_EXECUTING");
        Output.Require(w.Kind is not ("CLEANING" or "REWORK"),"CLEANING_CHECKLIST_NOT_SUPPORTED",400);
        Output.Require(await db.WorkAssignments.AnyAsync(a=>a.WorkId==id&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE",ct),"CURRENT_ASSIGNEE_REQUIRED",403);
        var item=await db.WorkChecklistItems.SingleOrDefaultAsync(x=>x.WorkId==id&&x.WorkChecklistItemId==itemId,ct)??throw new ApiException(404,"ITEM_NOT_FOUND");Output.Version(item.RowVersion,r.RowVersion);
        Output.Require(r.Outcome is "PASS" or "FAIL" or "NA","INVALID_OUTCOME",400);Output.Require(!(item.RequiredSnapshot&&r.Outcome=="NA"),"REQUIRED_ITEM_CANNOT_BE_NA",400);
        item.Outcome=r.Outcome;item.Note=r.Note;item.CheckedBy=actor.Id;item.CheckedAt=Now;audit.Add("ChecklistResult",itemId,"CHECK",w.BranchId,after:r);await db.SaveChangesAsync(ct);return (object)Output.Record(item);
    },ct);
    public Task<object> Finding(long id,FindingRequest r,CancellationToken ct)=>atomic.Run(async()=>{
        var w=await Load(id,"execute",ct);Output.Version(w.RowVersion,r.RowVersion);Output.Require(w.Kind=="INSPECTION"&&w.Status is "INSPECTING" or "PENDING_CONCLUSION","INSPECTION_REQUIRED");
        Output.Require(await db.WorkAssignments.AnyAsync(a=>a.WorkId==id&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE",ct),"CURRENT_ASSIGNEE_REQUIRED",403);
        var f=new InspectionFinding{BranchId=w.BranchId,InspectionWorkId=id,WorkChecklistItemId=r.WorkChecklistItemId,ReworkWorkId=r.ReworkWorkId,Description=r.Description,SeverityId=r.SeverityId,Status="OPEN"};db.InspectionFindings.Add(f);
        db.Entry(w).Property(x=>x.Title).IsModified=true;await db.SaveChangesAsync(ct);audit.Add("Finding",f.FindingId,"CREATE",w.BranchId);return (object)Output.Record(f);
    },ct);
    public Task<object> ResolveFinding(long id,long findingId,ActionRequest r,CancellationToken ct)=>atomic.Run(async()=>{
        var w=await Load(id,"execute",ct);var f=await db.InspectionFindings.SingleOrDefaultAsync(x=>x.InspectionWorkId==id&&x.FindingId==findingId,ct)??throw new ApiException(404,"FINDING_NOT_FOUND");
        await access.Require("DEFECT_RESOLVE",w.BranchId,ct:ct);
        Output.Version(f.RowVersion,r.RowVersion);Output.Reason(r.Reason);Output.Require(w.Status!="PASSED","FINAL_INSPECTION_IMMUTABLE");Output.Require(f.Status=="OPEN","FINDING_ALREADY_RESOLVED");
        if(r.RelatedId!=null)f.ReworkWorkId=r.RelatedId;
        Output.Require(f.ReworkWorkId!=null&&await db.WorkItems.AnyAsync(x=>x.WorkId==f.ReworkWorkId&&x.BranchId==w.BranchId&&x.Kind=="REWORK"&&x.ParentWorkId==w.ParentWorkId&&x.TurnoverNo==w.TurnoverNo&&x.Status=="PENDING_REINSPECTION",ct),"REWORK_NOT_SUBMITTED");
        Output.Require(!await db.WorkAssignments.AnyAsync(x=>x.WorkId==f.ReworkWorkId&&x.AssigneeUserId==actor.Id,ct),"INDEPENDENT_REVIEW_REQUIRED",403);
        f.Status="RESOLVED";f.ResolvedAt=Now;f.ResolutionNote=r.Reason;audit.Add("Finding",findingId,"RESOLVED",w.BranchId);await db.SaveChangesAsync(ct);return (object)Output.Record(f);
    },ct);
    public Task<object> Link(long id,LinkRequest r,CancellationToken ct)=>atomic.Run(async()=>{
        var w=await Load(id,"assign",ct);Output.Version(w.RowVersion,r.RowVersion);Output.Require(!WorkRules.Terminal.Contains(w.Status),"WORK_ALREADY_TERMINAL");
        var target=await Load(r.TargetWorkId,"read",ct);Output.Require(target.BranchId==w.BranchId&&target.WorkId!=id,"INVALID_LINK",400);
        if(r.Relation=="DEPENDS_ON"){
            var seen=new HashSet<long>{id};var frontier=new List<long>{target.WorkId};
            while(frontier.Count>0){Output.Require(!frontier.Contains(id),"DEPENDENCY_CYCLE",400);var next=frontier.Where(seen.Add).ToArray();if(next.Length==0)break;frontier=await db.WorkLinks.Where(l=>next.Contains(l.SourceWorkId)&&l.Relation=="DEPENDS_ON").Select(l=>l.TargetWorkId).ToListAsync(ct);}
        }
        db.WorkLinks.Add(new WorkLink{BranchId=w.BranchId,SourceWorkId=id,TargetWorkId=r.TargetWorkId,Relation=r.Relation,CreatedBy=actor.Id});db.Entry(w).Property(x=>x.Title).IsModified=true;
        audit.Add("Work",id,"LINK",w.BranchId,after:r);await db.SaveChangesAsync(ct);return (object)Output.Record(w);
    },ct);
}
