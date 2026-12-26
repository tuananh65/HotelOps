using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    // Follow only the replacement's SOURCE chain. Sibling orders can still
    // represent independent work, even in the same room and incident.
    private async Task<List<WorkItem>> ReplacedRepairs(WorkItem issue,long acceptedId,CancellationToken ct)
    {
        var links=await (from link in db.WorkLinks
            join failed in db.WorkItems on link.TargetWorkId equals failed.WorkId
            where link.BranchId==issue.BranchId&&link.Relation=="SOURCE"
                &&failed.BranchId==issue.BranchId&&failed.RoomId==issue.RoomId&&failed.ParentWorkId==issue.WorkId
                &&failed.Kind=="MAINTENANCE"&&failed.Status=="COMPLETED"&&failed.Result=="FAIL"
                &&db.WorkEvents.Any(e=>e.WorkId==failed.WorkId&&e.EventType=="MAINTENANCE_UNREPAIRABLE")
                &&db.WorkEvents.Any(e=>e.WorkId==link.SourceWorkId&&e.EventType=="REPLACEMENT_APPROVED")
            select new{link.SourceWorkId,Failed=failed}).ToArrayAsync(ct);
        var sources=links.ToLookup(l=>l.SourceWorkId,l=>l.Failed);
        var attempts=new List<WorkItem>();
        var seen=new HashSet<long>{acceptedId};
        var pending=new Queue<long>();
        pending.Enqueue(acceptedId);
        while(pending.TryDequeue(out var id)){
            foreach(var failed in sources[id]){
                if(!seen.Add(failed.WorkId))continue;
                attempts.Add(failed);
                pending.Enqueue(failed.WorkId);
            }
        }
        return attempts;
    }

    private async Task CloseReplacedRepairs(WorkItem issue,List<WorkItem> attempts,RoomIssueActionRequest input,CancellationToken ct,
        string command="inspection-pass",string reviewer="HOUSEKEEPING_SUPERVISOR")
    {
        foreach(var failed in attempts){
            // Execution ended when the technician reported the failure.
            // Keep the original result, notes, attachments and completion time.
            failed.Status="CLOSED";
            failed.VerifiedBy=actor.Id;
            failed.VerifiedAt=failed.ClosedAt=Now;
            Event(failed,"VERIFY",input.OperationKey,input.Note,"COMPLETED");
            if(await db.RequestWorkflows.AnyAsync(f=>f.WorkId==failed.WorkId&&f.BranchId==issue.BranchId
                &&f.ParentRequestWorkId==issue.WorkId&&f.RequestType=="MAINTENANCE_REMEDIATION"
                &&f.Status!="COMPLETED"&&f.Status!="CANCELLED"&&f.Status!="REJECTED"&&f.Status!="FULFILLED",ct))
                await ChildTransition(issue,failed,"MAINTENANCE_REMEDIATION","COMPLETED",null,command,reviewer,input,ct);
        }
    }

    private async Task<List<WorkItem>> PendingAcceptedRepairs(WorkItem issue,IssueData info,string? stage,CancellationToken ct)
    {
        if(info.Kind!="BROKEN"||info.Reusable||issue.RoomId==null||issue.Status!="CLOSED"||
            stage!="ROOM_ISSUE_INSPECTION_PASSED"||issue.VerifiedBy==null)return [];
        // A historical pass and the replacement's verification must be part
        // of the same inspection. Installation alone cannot close an attempt.
        var acceptedId=await (from pass in db.WorkEvents
            join review in db.WorkEvents on pass.OperationKey equals review.OperationKey
            join repair in db.WorkItems on review.WorkId equals repair.WorkId
            where pass.WorkId==issue.WorkId&&pass.EventType=="ROOM_ISSUE_INSPECTION_PASSED"&&pass.ActorUserId==issue.VerifiedBy
                &&review.EventType=="VERIFY"&&review.ActorUserId==issue.VerifiedBy
                &&repair.ParentWorkId==issue.WorkId&&repair.BranchId==issue.BranchId&&repair.RoomId==issue.RoomId
                &&repair.Kind=="MAINTENANCE"&&repair.Status=="CLOSED"&&repair.Result=="PASS"&&repair.VerifiedBy==issue.VerifiedBy
            orderby pass.WorkEventId descending select (long?)repair.WorkId).FirstOrDefaultAsync(ct);
        return acceptedId.HasValue?await ReplacedRepairs(issue,acceptedId.Value,ct):[];
    }

    private async Task<bool> CanReconcileReplacement(WorkItem issue,IssueData info,string? stage,CancellationToken ct)
    {
        if((await PendingAcceptedRepairs(issue,info,stage,ct)).Count==0)return false;
        try{
            await RequireIndependentRoomInspector(issue,ct);
            await WorkdayAuthority.Require(db,access,actor,clock,issue.BranchId,"HOUSEKEEPING_SUPERVISOR",ct);
            return !await access.HasRole("OWNER",issue.BranchId,ct);
        }catch(ApiException error) when(error.Status==403){return false;}
    }

    private async Task<object> ReconcileAcceptedReplacement(WorkItem issue,IssueData info,string? stage,
        RoomIssueActionRequest input,string hash,CancellationToken ct)
    {
        await RequireIndependentRoomInspector(issue,ct);
        await WorkdayAuthority.Require(db,access,actor,clock,issue.BranchId,"HOUSEKEEPING_SUPERVISOR",ct);
        Output.Reason(input.Note);
        var attempts=await PendingAcceptedRepairs(issue,info,stage,ct);
        Output.Require(attempts.Count>0,"ROOM_ISSUE_WRONG_STAGE");
        Output.Require(input.RoomRowVersion!=null,"ROOM_VERSION_REQUIRED",400);
        var room=await db.Rooms.SingleAsync(r=>r.RoomId==issue.RoomId&&r.BranchId==issue.BranchId,ct);
        Output.Version(room.RowVersion,input.RoomRowVersion!);
        await CloseReplacedRepairs(issue,attempts,input,ct);
        Event(issue,"REPLACEMENT_RECONCILED",input.OperationKey,input.Note,issue.Status);
        db.WorkEvents.Local.Single(e=>e.WorkId==issue.WorkId&&e.OperationKey==input.OperationKey).SnapshotJson=
            JsonSerializer.Serialize(new{PayloadHash=hash,RepairIds=attempts.Select(a=>a.WorkId)});
        await readiness.Reevaluate(room.RoomId,issue.WorkId,input.OperationKey,"REMEDIATION_REVIEWED",ct);
        return Output.Record(issue);
    }

    // Explicit physical verification of a pre-workflow incident. Preserve its author,
    // timestamps, blocks and earlier events; record recovery at the actual current time.
    public Task<object> RecoverLegacyRoomIssue(long id,LegacyRoomIssueRecoveryRequest request,CancellationToken ct)=>atomic.Run(async()=>{
        var work=await Load(id,"read",ct);
        await RequireRoomIssueSupervisor(work.BranchId,ct);
        Output.Require(!await access.HasRole("OWNER",work.BranchId,ct),"REQUEST_READ_ONLY",403);
        await WorkdayAuthority.Require(db,access,actor,clock,work.BranchId,"HOUSEKEEPING_SUPERVISOR",ct);
        Output.Key(request.OperationKey);
        Output.Require(!string.IsNullOrWhiteSpace(request.Note)&&request.Note.Length<=2000,"REASON_REQUIRED",400);
        Output.Require(!await db.WorkEvents.AnyAsync(e=>e.ActorUserId==actor.Id&&e.OperationKey==request.OperationKey,ct),"OPERATION_ALREADY_APPLIED");
        Output.Version(work.RowVersion,request.RowVersion);
        Output.Require(work.Kind=="INCIDENT"&&work.RoomId!=null&&work.Status=="OPEN"&&!await IsRoomIssue(id,ct),"ROOM_ISSUE_WRONG_STAGE");
        Output.Require(!await db.RequestWorkflows.AnyAsync(w=>w.WorkId==id,ct)&&!await db.WorkItems.AnyAsync(w=>w.ParentWorkId==id&&w.Kind=="MAINTENANCE"&&w.Status!="CANCELLED",ct),"LEGACY_INCIDENT_ALREADY_ROUTED");
        Output.Require(!await db.WorkAssignments.AnyAsync(a=>a.WorkId==id&&a.AssignmentStatus=="ACTIVE",ct),"LEGACY_INCIDENT_ALREADY_ROUTED");
        var room=await db.Rooms.SingleAsync(r=>r.RoomId==work.RoomId&&r.BranchId==work.BranchId,ct);
        Output.Version(room.RowVersion,request.RoomRowVersion);
        var asset=await db.Assets.AsNoTracking().SingleOrDefaultAsync(a=>a.AssetId==request.AssetId&&a.RoomId==room.RoomId&&a.BranchId==room.BranchId&&a.IsActive&&a.RetiredAt==null,ct)
            ??throw new ApiException(409,"ROOM_ISSUE_OBJECT_NOT_IN_ROOM");
        Output.Require(work.AssetId==null||work.AssetId==asset.AssetId,"ROOM_ISSUE_OBJECT_NOT_IN_ROOM");
        var cleaningId=await LegacyIssueCleaningContext(work,ct);
        // Normalize only the ancestry validated above. Queue/detail queries share
        // SOURCE links; retaining just ParentWorkId would hide this inspection.
        var sourceLinkCreated=cleaningId!=null&&!await db.WorkLinks.AnyAsync(l=>l.SourceWorkId==id
            &&l.TargetWorkId==cleaningId&&l.BranchId==work.BranchId&&l.Relation=="SOURCE",ct);
        if(sourceLinkCreated)db.WorkLinks.Add(new WorkLink{BranchId=work.BranchId,SourceWorkId=id,
            TargetWorkId=cleaningId!.Value,Relation="SOURCE",CreatedBy=actor.Id,CreatedAt=Now});
        var before=new{work.Status,work.AssetId};
        work.AssetId=asset.AssetId;work.Status="IN_PROGRESS";
        Event(work,"LEGACY_ROOM_ISSUE_RECOVERED",request.OperationKey,request.Note,before.Status);
        db.WorkEvents.Local.Single(e=>e.WorkId==id&&e.EventType=="LEGACY_ROOM_ISSUE_RECOVERED").SnapshotJson=
            JsonSerializer.Serialize(new IssueData("BROKEN",null,asset.Name,CleaningWorkId:cleaningId,DetectedByUserId:null));
        Event(work,"ROOM_ISSUE_REPAIR_REQUESTED",Guid.NewGuid(),request.Note,before.Status);
        audit.Add("WorkItem",id,"LEGACY_ROOM_ISSUE_RECOVERED",work.BranchId,before,
            new{work.Status,work.AssetId,CleaningWorkId=cleaningId,SourceLinkCreated=sourceLinkCreated},request.OperationKey);
        await NotifyIssueRole(work,"MAINTENANCE_SUPERVISOR","ROOM_ISSUE_REPAIR_REQUESTED",request.OperationKey,ct);
        await db.SaveChangesAsync(ct);
        await requests.RecordDomainTransition(work,"ROOM_EQUIPMENT_DAMAGE","PENDING_MAINTENANCE_SUPERVISOR","MAINTENANCE_SUPERVISOR",
            "recover","HOUSEKEEPING_SUPERVISOR",request.OperationKey,request.Note,ct);
        return (object)Output.Record(work);
    },ct);

    private async Task<long?> LegacyIssueCleaningContext(WorkItem issue,CancellationToken ct)
    {
        // Recover only recorded ancestry, never the room's latest task. An old cycle's
        // context remains historical; CompleteCleaningAfterRemediation checks currentness.
        var candidates=await db.WorkItems.AsNoTracking().Where(w=>
            (w.Kind=="CLEANING"||w.Kind=="REWORK")&&(w.WorkId==issue.ParentWorkId||
                db.WorkLinks.Any(l=>l.SourceWorkId==issue.WorkId&&l.TargetWorkId==w.WorkId
                    &&l.BranchId==issue.BranchId&&l.Relation=="SOURCE"))).ToArrayAsync(ct);
        Output.Require(candidates.Length<=1,"LEGACY_CLEANING_CONTEXT_AMBIGUOUS");
        if(candidates.Length==0)return null;
        var source=candidates[0];
        Output.Require(source.BranchId==issue.BranchId&&source.RoomId==issue.RoomId
            &&(issue.TurnoverNo==null||source.TurnoverNo==issue.TurnoverNo),"LEGACY_CLEANING_CONTEXT_INVALID");
        if(source.Kind=="REWORK"){
            Output.Require(await db.WorkItems.AsNoTracking().AnyAsync(root=>root.WorkId==source.ParentWorkId
                &&root.Kind=="CLEANING"&&root.BranchId==issue.BranchId&&root.RoomId==issue.RoomId
                &&root.TurnoverNo==source.TurnoverNo,ct),"LEGACY_CLEANING_CONTEXT_INVALID");
        }
        return source.WorkId;
    }
}
