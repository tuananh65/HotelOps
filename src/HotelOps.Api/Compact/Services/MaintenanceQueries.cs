using HotelOps.Api.Compact.Entities;

namespace HotelOps.Api.Compact.Services;

internal static class MaintenanceQueries
{
    public static IQueryable<long> PendingRepairIssues(IQueryable<WorkEvent> events) =>
        events.Where(e => e.EventType == "ROOM_ISSUE_REPAIR_REVIEW"
            && !events.Any(next => next.WorkId == e.WorkId && next.WorkEventId > e.WorkEventId
                && next.EventType.StartsWith("ROOM_ISSUE_")))
            .Select(e => e.WorkId);

    public static IQueryable<WorkItem> Open(IQueryable<WorkItem> tasks, IQueryable<WorkEvent> events)
    {
        // A successful repair needs technical review only while its room issue awaits the lead.
        var pending = PendingRepairIssues(events);
        return tasks.Where(w => w.Status != "CLOSED" && w.Status != "CANCELLED"
            && (w.Status != "COMPLETED" || w.Result != "PASS"
                || w.ParentWorkId != null && pending.Contains(w.ParentWorkId.Value)));
    }
}
