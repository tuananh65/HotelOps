using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    // Room issues the housekeeping supervisor received or created, in the same shape as MaintenanceInbox.
    public async Task<object> HousekeepingInbox(long branchId, string queue, int page, string? search, CancellationToken ct)
    {
        await access.Require("INCIDENT_VIEW", branchId, ct: ct);
        Output.Require(await access.HasRole("HOUSEKEEPING_SUPERVISOR", branchId, ct), "HOUSEKEEPING_SUPERVISOR_REQUIRED", 403);
        Output.Require(queue is "all" or "waiting" or "doing" or "inspection" or "done", "INVALID_QUEUE", 400);
        var role = await db.Roles.Where(r => r.Code == "HOUSEKEEPING_SUPERVISOR").Select(r => r.RoleId).SingleAsync(ct);
        var rows = db.WorkItems.AsNoTracking().Where(w => w.BranchId == branchId && w.Kind == "INCIDENT" && w.RoomId != null
                && (w.CreatedBy == actor.Id || !db.RequestWorkflows.Any(r => r.WorkId == w.WorkId)
                    || db.RequestWorkflows.Any(r => r.WorkId == w.WorkId && r.QueueRoleId == role)
                    || db.RequestWorkflowEvents.Any(e => e.WorkId == w.WorkId
                        && (e.NewQueueRoleId == role || e.PreviousQueueRoleId == role || e.ActorUserId == actor.Id))))
            .Select(w => new {
                w.WorkId, w.Kind, w.Title, w.Status, w.RoomId, w.DueAt, w.CreatedAt,
                completedAt = w.Status == "CANCELLED" ? null : w.ClosedAt,
                priorityOrder = db.ReferenceValues.Where(v => v.ReferenceId == w.PriorityId).Select(v => (int?)v.SortOrder).FirstOrDefault(),
                severity = db.ReferenceValues.Where(v => v.ReferenceId == w.SeverityId).Select(v => v.Name).FirstOrDefault(),
                severityCode = db.ReferenceValues.Where(v => v.ReferenceId == w.SeverityId).Select(v => v.Code).FirstOrDefault(),
                room = db.Rooms.Where(r => r.RoomId == w.RoomId).Select(r => r.Code).FirstOrDefault(),
                flow = db.RequestWorkflows.Where(r => r.WorkId == w.WorkId).Select(r => r.Status).FirstOrDefault(),
                stage = db.WorkEvents.Where(e => e.WorkId == w.WorkId && e.EventType.StartsWith("ROOM_ISSUE_"))
                    .OrderByDescending(e => e.WorkEventId).Select(e => e.EventType).FirstOrDefault(),
                replacementState = db.WorkItems.Where(m => m.ParentWorkId == w.WorkId && m.BranchId == w.BranchId && m.Kind == "MAINTENANCE" && m.Status != "CANCELLED")
                    .OrderByDescending(m => m.WorkId)
                    .Select(m => db.WorkEvents.Where(e => e.WorkId == m.WorkId && e.EventType.StartsWith("REPLACEMENT_"))
                        .OrderByDescending(e => e.WorkEventId).Select(e => e.EventType).FirstOrDefault()).FirstOrDefault()
            }).Select(w => new {
                w.WorkId, w.Kind, w.Title, w.Status, w.RoomId, w.room, w.DueAt, w.CreatedAt, w.completedAt,
                w.priorityOrder, w.severity, w.severityCode, w.stage, w.replacementState,
                queue = w.Status == "CLOSED" || w.Status == "CANCELLED" ? "done" :
                    w.flow == "PENDING_SUPERVISOR" || w.flow == null && w.Status == "OPEN" ? "waiting" :
                    w.flow == "PENDING_REINSPECTION" || w.stage == "ROOM_ISSUE_ASSET_DELIVERED" || w.flow == null && w.Status == "RESOLVED"
                        ? "inspection" : "doing"
            });
        var counts = await rows.GroupBy(w => w.queue).Select(g => new { queue = g.Key, count = g.Count() }).ToArrayAsync(ct);
        rows = queue == "all" ? rows.Where(w => w.queue != "done") : rows.Where(w => w.queue == queue);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            rows = rows.Where(w => w.Title.Contains(term) || (w.room != null && w.room.Contains(term)));
        }
        var total = await rows.CountAsync(ct);
        page = Math.Clamp(page, 1, 1000000);
        var items = await rows.OrderBy(w => w.priorityOrder ?? int.MaxValue).ThenBy(w => w.DueAt ?? DateTime.MaxValue)
            .ThenByDescending(w => w.WorkId).Skip((page - 1) * 50).Take(50).ToArrayAsync(ct);
        return new { items, counts, total, page, pageSize = 50 };
    }
}
