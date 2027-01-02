using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    private const string HousekeepingAssigned = "ROOM_ISSUE_HOUSEKEEPING_ASSIGNED";
    private const string HousekeepingRework = "ROOM_ISSUE_HOUSEKEEPING_REWORK";
    private const string HousekeepingDone = "ROOM_ISSUE_HOUSEKEEPING_DONE";

    private static bool IsHousekeepingCommand(string command) =>
        command is "assign-housekeeping" or "complete-housekeeping" or "housekeeping-pass" or "housekeeping-fail";

    // Room assets need a technician; custody shortages and reusable items keep their own accounting flows.
    private static bool HousekeepingCanRemedy(WorkItem work, IssueData info) =>
        info.Kind == "BROKEN" && !info.Reusable && work.AssetId == null;

    private async Task RequireReportReadyForReview(WorkItem work, IssueData info, CancellationToken ct)
    {
        if (info.CleaningWorkId == null) return;
        var cleaning = await db.WorkItems.SingleAsync(w => w.WorkId == info.CleaningWorkId && w.BranchId == work.BranchId, ct);
        Output.Require(cleaning.Kind == "INSPECTION" ? cleaning.Status == "INSPECTING"
            : cleaning.Status is "PENDING_INSPECTION" or "PENDING_REINSPECTION" or "REWORK_REQUIRED", "CLEANING_NOT_READY_FOR_REVIEW");
        var root = cleaning.Kind == "CLEANING" ? cleaning.WorkId : cleaning.ParentWorkId;
        Output.Require(!await db.WorkAssignments.AnyAsync(a => a.AssigneeUserId == actor.Id && (a.WorkId == root
            || db.WorkItems.Any(w => w.WorkId == a.WorkId && w.ParentWorkId == root && w.Kind == "REWORK")), ct),
            "INSPECTOR_MUST_BE_INDEPENDENT", 403);
    }

    private async Task ReleaseHousekeepingAssignee(long issueId, CancellationToken ct)
    {
        foreach (var assignment in await db.WorkAssignments.Where(a => a.WorkId == issueId && a.AssignmentStatus == "ACTIVE").ToArrayAsync(ct))
        {
            assignment.AssignmentStatus = "REASSIGNED";
            assignment.EndedAt = Now;
        }
        // Only one assignment can be active, so persist the release before adding another.
        await db.SaveChangesAsync(ct);
    }

    private async Task<object> ActHousekeepingRemedy(WorkItem work, IssueData info, string? stage, string command,
        RoomIssueActionRequest request, string payloadHash, CancellationToken ct)
    {
        Output.Require(HousekeepingCanRemedy(work, info), "ROOM_ISSUE_HOUSEKEEPING_UNSUPPORTED");
        var role = command == "complete-housekeeping" ? "HK_STAFF" : "HOUSEKEEPING_SUPERVISOR";
        if (role == "HK_STAFF")
        {
            await access.RequireRolePermission(role, "IR_PROCESS", work.BranchId, ct);
            await WorkdayAuthority.Require(db, access, actor, clock, work.BranchId, role, ct);
        }
        else
        {
            await RequireRoomIssueSupervisor(work.BranchId, ct);
            await requests.RequireDomainHandler(work.WorkId, role,
                ["PENDING_SUPERVISOR", "ACCEPTED", "PENDING_REINSPECTION", "REWORK_REQUIRED"], ct);
        }
        var before = work.Status;
        var assignee = await db.WorkAssignments.Where(a => a.WorkId == work.WorkId && a.AssignmentStatus == "ACTIVE")
            .Select(a => (long?)a.AssigneeUserId).SingleOrDefaultAsync(ct);
        string next, flow;
        var finished = false;
        switch (command)
        {
            case "assign-housekeeping":
                Output.Require(stage is "ROOM_ISSUE_REPORTED" or HousekeepingAssigned or HousekeepingRework, "ROOM_ISSUE_WRONG_STAGE");
                await access.Require("CLEANING_ASSIGN", work.BranchId, ct: ct);
                await RequireReportReadyForReview(work, info, ct);
                Output.Require(request.DueAt?.UtcDateTime > Now, "PRIORITY_AND_FUTURE_DEADLINE_REQUIRED", 400);
                var candidates = await CandidateRows(work.BranchId, "CLEANING", ct, onShiftOnly: true, excludeUserId: actor.Id);
                Output.Require(candidates.Any(c => c.UserId == request.UserId), "HOUSEKEEPER_NOT_AVAILABLE");
                Output.Require(assignee != request.UserId, "ALREADY_ASSIGNED");
                await ReleaseHousekeepingAssignee(work.WorkId, ct);
                assignee = request.UserId!.Value;
                db.WorkAssignments.Add(new WorkAssignment
                {
                    WorkId = work.WorkId, BranchId = work.BranchId, AssigneeUserId = assignee.Value,
                    AssignedBy = actor.Id, AssignedAt = Now, AssignmentStatus = "ACTIVE"
                });
                work.DueAt = request.DueAt!.Value.UtcDateTime;
                work.Status = "IN_PROGRESS"; next = HousekeepingAssigned; flow = "ACCEPTED";
                break;
            case "complete-housekeeping":
                Output.Require(assignee == actor.Id, "CURRENT_ASSIGNEE_REQUIRED", 403);
                Output.Require(stage is HousekeepingAssigned or HousekeepingRework, "ROOM_ISSUE_WRONG_STAGE");
                work.Status = "RESOLVED"; next = HousekeepingDone; flow = "PENDING_REINSPECTION";
                break;
            case "housekeeping-fail":
            case "housekeeping-pass":
                await access.Require("INSPECTION_PERFORM", work.BranchId, ct: ct);
                Output.Require(stage == HousekeepingDone, "ROOM_ISSUE_WRONG_STAGE");
                Output.Require(!await db.WorkAssignments.AnyAsync(a => a.WorkId == work.WorkId && a.AssigneeUserId == actor.Id, ct),
                    "INDEPENDENT_VERIFIER_REQUIRED", 403);
                if (command == "housekeeping-fail")
                {
                    RequireInspectionNote(request.Note);
                    work.Status = "IN_PROGRESS"; next = HousekeepingRework; flow = "REWORK_REQUIRED";
                    break;
                }
                Output.Require(request.RoomRowVersion != null, "ROOM_VERSION_REQUIRED", 400);
                var room = await db.Rooms.SingleAsync(r => r.RoomId == work.RoomId && r.BranchId == work.BranchId, ct);
                Output.Version(room.RowVersion, request.RoomRowVersion!);
                await EndAssignments(work, Now, ct);
                work.Status = "CLOSED"; work.VerifiedBy = actor.Id; work.VerifiedAt = Now; work.ClosedAt = Now;
                next = "ROOM_ISSUE_INSPECTION_PASSED"; flow = "COMPLETED"; finished = true;
                break;
            default: throw new ApiException(400, "UNKNOWN_ACTION");
        }
        Event(work, next, request.OperationKey, request.Note, before, command == "assign-housekeeping" ? assignee : null);
        db.ChangeTracker.Entries<WorkEvent>().Single(e => e.State == EntityState.Added && e.Entity.WorkId == work.WorkId && e.Entity.EventType == next)
            .Entity.SnapshotJson = JsonSerializer.Serialize(new { PayloadHash = payloadHash, AssigneeUserId = assignee });
        db.Entry(work).Property(w => w.Title).IsModified = true;
        var name = await db.Users.AsNoTracking().Where(u => u.UserId == actor.Id).Select(u => u.FullName).SingleAsync(ct);
        var title = NotificationText.RoomIssue(next, name, work.Title);
        if (command == "complete-housekeeping")
            await NotifyIssueRole(work, "HOUSEKEEPING_SUPERVISOR", next, request.OperationKey, ct);
        else if (assignee is long person)
            notifications.Add(work.BranchId, person, next, title, work.WorkId, null, request.OperationKey, !finished);
        notifications.Add(work.BranchId, work.CreatedBy, next, title, work.WorkId, null, request.OperationKey);
        audit.Add("WorkItem", work.WorkId, next, work.BranchId, new { status = before, stage },
            new { work.Status, stage = next, assignee, work.DueAt }, request.OperationKey);
        await db.SaveChangesAsync(ct);
        await requests.RecordDomainTransition(work, "ROOM_EQUIPMENT_DAMAGE", flow, finished ? null : "HOUSEKEEPING_SUPERVISOR",
            command, role, request.OperationKey, request.Note, ct);
        if (finished)
        {
            // Safety blocks stay until they are released explicitly.
            if (info.Impact != "SAFETY")
                foreach (var block in await db.RoomBlocks.Where(b => b.SourceWorkId == work.WorkId && b.ReleasedAt == null).ToArrayAsync(ct))
                {
                    block.ReleasedAt = Now;
                    block.ReleasedBy = actor.Id;
                }
            await db.SaveChangesAsync(ct);
            await CompleteCleaningAfterRemediation(work, info.CleaningWorkId, request, ct);
            await readiness.Reevaluate(work.RoomId!.Value, work.WorkId, request.OperationKey, "REMEDIATION_REVIEWED", ct);
        }
        return Output.Record(work);
    }

    private async Task<object?> HousekeepingRemedy(WorkItem work, IssueData info, string? stage, CancellationToken ct)
    {
        if (!HousekeepingCanRemedy(work, info)) return null;
        var supervisor = await access.HasRole("HOUSEKEEPING_SUPERVISOR", work.BranchId, ct)
            && !await access.HasRole("OPERATION_MANAGER", work.BranchId, ct)
            && await access.Allows("IR_PROCESS", work.BranchId, ct: ct);
        var assignee = await (from a in db.WorkAssignments.AsNoTracking()
            join u in db.Users on a.AssigneeUserId equals u.UserId
            where a.WorkId == work.WorkId && (a.AssignmentStatus == "ACTIVE" || a.AssignmentStatus == "COMPLETED")
            orderby a.AssignmentId descending
            select new { u.UserId, u.FullName, a.AssignmentStatus }).FirstOrDefaultAsync(ct);
        var working = stage is HousekeepingAssigned or HousekeepingRework;
        return new
        {
            assigneeUserId = assignee?.UserId, assigneeName = assignee?.FullName,
            canAssign = supervisor && (stage == "ROOM_ISSUE_REPORTED" || working) && await access.Allows("CLEANING_ASSIGN", work.BranchId, ct: ct),
            canComplete = working && assignee?.UserId == actor.Id && assignee.AssignmentStatus == "ACTIVE",
            canReview = supervisor && stage == HousekeepingDone && await access.Allows("INSPECTION_PERFORM", work.BranchId, ct: ct)
        };
    }
}
