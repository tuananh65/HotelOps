using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    private async Task<long?> FloorTechnician(WorkItem issue,CancellationToken ct)
    {
        if(issue.RoomId is not long roomId)return null;
        var floor=await HousekeepingFloorPairs.ResolveRoomFloor(db,issue.BranchId,roomId,ct);
        if(floor==null)return null;
        var candidates=await CandidateRows(issue.BranchId,"MAINTENANCE",ct,onShiftOnly:true,
            excludeUserId:actor.Id,floorId:floor);
        // A missing or ambiguous duty goes to the lead for manual assignment.
        return candidates.Length==1 ? candidates[0].UserId : null;
    }

    private IQueryable<WorkItem> UnassignedRoomRework(long issueId) =>
        db.WorkItems.Where(w=>w.ParentWorkId==issueId && w.Kind=="MAINTENANCE" && w.Status=="PENDING"
            &&db.WorkEvents.Any(e=>e.WorkId==w.WorkId&&e.EventType=="REPAIR_REWORK_REQUIRED")
            &&!db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssignmentStatus=="ACTIVE"));

    private async Task AssignRoomRepair(WorkItem issue,long technician,RoomIssueActionRequest request,
        long? checklistTemplateId,CancellationToken ct)
    {
        var rework=await UnassignedRoomRework(issue.WorkId).SingleOrDefaultAsync(ct);
        if(rework!=null){
            rework.PriorityId=issue.PriorityId;
            rework.DueAt=issue.DueAt;
            AssignRepairAttempt(rework,technician,"INTERNAL_REPAIR_ASSIGNED",request);
            return;
        }
        Output.Require(!await db.WorkItems.AnyAsync(w=>w.ParentWorkId==issue.WorkId&&w.Kind=="MAINTENANCE"
            &&w.Status!="CLOSED"&&w.Status!="CANCELLED",ct),"MAINTENANCE_ALREADY_ACTIVE");
        var title=$"Khắc phục · {issue.Title}";
        var repair=new WorkItem{
            BranchId=issue.BranchId,Kind="MAINTENANCE",Status="PENDING",WorkNo=Guid.NewGuid().ToString("N"),
            PriorityId=issue.PriorityId,SeverityId=issue.SeverityId,DueAt=issue.DueAt,Description=request.Note,
            Title=title[..Math.Min(250,title.Length)],RoomId=issue.RoomId,TurnoverNo=issue.TurnoverNo,
            AssetId=issue.AssetId,ParentWorkId=issue.WorkId,CreatedBy=actor.Id,CreatedAt=Now
        };
        db.WorkItems.Add(repair);
        await db.SaveChangesAsync(ct);
        if(checklistTemplateId!=null)await SnapshotExecutionChecklist(repair,checklistTemplateId.Value,ct);
        AssignRepairAttempt(repair,technician,"INTERNAL_REPAIR_ASSIGNED",request);
        await db.SaveChangesAsync(ct);
    }

    private void AssignRepairAttempt(WorkItem repair,long technician,string action,RoomIssueActionRequest request)
    {
        db.WorkAssignments.Add(new WorkAssignment{
            WorkId=repair.WorkId,BranchId=repair.BranchId,AssigneeUserId=technician,
            AssignedBy=actor.Id,AssignedAt=Now,AssignmentStatus="ACTIVE"
        });
        Event(repair,action,request.OperationKey,request.Note,action=="REPAIR_REWORK_REQUIRED"?"COMPLETED":null,technician);
        var notification=action=="INTERNAL_REPAIR_ASSIGNED"?"WORK_ASSIGNED":"REPAIR_REWORK_REQUIRED";
        notifications.Add(repair.BranchId,technician,notification,repair.Title,repair.WorkId,null,request.OperationKey,true);
    }
}
