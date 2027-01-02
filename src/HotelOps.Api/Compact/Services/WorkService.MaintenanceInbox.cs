using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    public async Task<object> MaintenanceInbox(long branchId, string queue, int page, string? search, CancellationToken ct)
    {
        await access.Require("MAINTENANCE_VIEW", branchId, ct: ct);
        await access.Require("INCIDENT_VIEW", branchId, ct: ct);
        Output.Require(await access.HasRole("MAINTENANCE_SUPERVISOR", branchId, ct), "MAINTENANCE_SUPERVISOR_REQUIRED", 403);
        var issues = db.WorkEvents.Where(e => e.EventType == "ROOM_ISSUE_REPORTED" || e.EventType == "LEGACY_ROOM_ISSUE_RECOVERED").Select(e => e.WorkId);
        // A room issue owns its repair attempts. Show that root once, including rework.
        var work = db.WorkItems.AsNoTracking().Where(w => w.BranchId == branchId &&
            ((w.Kind == "INCIDENT" && issues.Contains(w.WorkId) && db.WorkEvents.Any(e => e.WorkId == w.WorkId &&
                (e.EventType == "ROOM_ISSUE_REPAIR_REQUESTED" || e.EventType == "ROOM_ISSUE_REPAIR_CREATED"))) ||
             (w.Kind == "MAINTENANCE" && (w.ParentWorkId == null || !issues.Contains(w.ParentWorkId.Value)))));
        var rows = work.Select(w => new {
            w.WorkId, w.Kind, w.Title, w.Status, w.Result, w.RoomId, w.DueAt, w.RowVersion, w.CreatedAt,
            completedAt = w.Status == "CANCELLED" || w.Status == "REJECTED" ? null
                : w.ClosedAt ?? (w.Kind == "MAINTENANCE" && w.Status == "COMPLETED" && w.Result == "PASS" ? w.CompletedAt : null),
            needsAssignment = w.Kind == "MAINTENANCE" && w.Status == "PENDING" && w.ParentWorkId == null
                && w.WorkTemplateId == null && w.OccurrenceAt == null
                && !db.WorkAssignments.Any(a => a.WorkId == w.WorkId && a.AssignmentStatus == "ACTIVE"),
            assigneeName = (from a in db.WorkAssignments join u in db.Users on a.AssigneeUserId equals u.UserId
                where w.Kind == "MAINTENANCE" && a.WorkId == w.WorkId &&
                    (a.AssignmentStatus == "ACTIVE" || a.AssignmentStatus == "COMPLETED" && (w.Status == "COMPLETED" || w.Status == "CLOSED"))
                orderby a.AssignedAt descending, a.AssignmentId descending
                select u.FullName).FirstOrDefault(),
            priority = db.ReferenceValues.Where(v => v.ReferenceId == w.PriorityId).Select(v => v.Name).FirstOrDefault(),
            priorityOrder = db.ReferenceValues.Where(v => v.ReferenceId == w.PriorityId).Select(v => (int?)v.SortOrder).FirstOrDefault(),
            severity = db.ReferenceValues.Where(v => v.ReferenceId == w.SeverityId).Select(v => v.Name).FirstOrDefault(),
            severityCode = db.ReferenceValues.Where(v => v.ReferenceId == w.SeverityId).Select(v => v.Code).FirstOrDefault(),
            room = db.Rooms.Where(r => r.RoomId == w.RoomId).Select(r => r.Code).FirstOrDefault(),
            repairStatus = db.WorkItems.Where(m => m.ParentWorkId == w.WorkId && m.BranchId == w.BranchId && m.Kind == "MAINTENANCE" && m.Status != "CANCELLED")
                .OrderByDescending(m => m.WorkId).Select(m => m.Status).FirstOrDefault(),
            replacementState = db.WorkItems.Where(m => m.ParentWorkId == w.WorkId && m.BranchId == w.BranchId && m.Kind == "MAINTENANCE" && m.Status != "CANCELLED")
                .OrderByDescending(m => m.WorkId)
                .Select(m => db.WorkEvents.Where(e => e.WorkId == m.WorkId && e.EventType.StartsWith("REPLACEMENT_"))
                    .OrderByDescending(e => e.WorkEventId).Select(e => e.EventType).FirstOrDefault()).FirstOrDefault(),
            stage = db.WorkEvents.Where(e => e.WorkId == w.WorkId && e.EventType.StartsWith("ROOM_ISSUE_"))
                .OrderByDescending(e => e.WorkEventId).Select(e => e.EventType).FirstOrDefault(),
            updatedAt = db.WorkEvents.Where(e => e.WorkId == w.WorkId).Max(e => (DateTime?)e.OccurredAt) ?? w.CreatedAt
        }).Select(w => new {
            w.WorkId, w.Kind, w.Title, w.Status, w.RoomId, w.room, w.stage, w.replacementState, w.updatedAt, w.CreatedAt, w.completedAt, w.DueAt, w.priority, w.priorityOrder, w.severity, w.severityCode,
            w.RowVersion, w.assigneeName, w.needsAssignment, w.Result,
            queue = w.Status == "CLOSED" || w.Status == "CANCELLED" || w.Status == "REJECTED" || w.stage == "ROOM_ISSUE_INSPECTION_PASSED" ||
                (w.Kind == "MAINTENANCE" && w.Status == "COMPLETED" && w.Result == "PASS") ? "done" :
                w.stage == "ROOM_ISSUE_REPAIR_REVIEW" || w.stage == "ROOM_ISSUE_REMEDY_REPORTED" ||
                    w.stage == "ROOM_ISSUE_INSPECTION_REQUESTED" || (w.Kind == "MAINTENANCE" && w.Status == "COMPLETED") ? "inspection" :
                (w.stage == "ROOM_ISSUE_REPAIR_CREATED" && w.repairStatus != "PENDING") ||
                    (w.Kind == "MAINTENANCE" && (w.Status == "IN_PROGRESS" || w.Status == "ON_HOLD")) ? "doing" : "waiting"
        });
        Output.Require(new[] { "all", "waiting", "doing", "inspection", "done" }.Contains(queue), "INVALID_QUEUE", 400);
        var counts = await rows.GroupBy(w => w.queue).Select(g => new { queue = g.Key, count = g.Count() }).ToArrayAsync(ct);
        rows = queue == "all" ? rows.Where(w => w.queue != "done") : rows.Where(w => w.queue == queue);
        if (!string.IsNullOrWhiteSpace(search)) {
            var term = search.Trim();
            rows = rows.Where(w => w.Title.Contains(term) || (w.room != null && w.room.Contains(term)));
        }
        var total = await rows.CountAsync(ct);
        page = Math.Clamp(page, 1, 1000000);
        var items = await rows.OrderBy(w => w.priorityOrder ?? int.MaxValue).ThenBy(w => w.DueAt ?? DateTime.MaxValue)
            .ThenByDescending(w => w.updatedAt).ThenByDescending(w => w.WorkId).Skip((page - 1) * 50).Take(50).ToArrayAsync(ct);
        return new { items, counts, total, page, pageSize = 50 };
    }
}
