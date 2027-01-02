using HotelOps.Api.Compact.Contracts;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class RequestWorkflowService
{
    /// <summary>A finished request has left its queue; the last person who acted on it is shown as its handler.</summary>
    private async Task<IReadOnlyList<RequestWorkflowSummary>> WithHandlers(long branch, List<RequestWorkflowSummary> rows, CancellationToken ct)
    {
        if (rows.Count == 0) return rows;
        var ended = rows.Where(r => r.Structured && r.QueueRole == null && r.HandlerUserId == null).Select(r => r.WorkId).ToArray();
        var plain = rows.Where(r => !r.Structured).Select(r => r.WorkId).ToArray();
        var events = ended.Length == 0 ? [] : await db.RequestWorkflowEvents.AsNoTracking().Where(e => ended.Contains(e.WorkId))
            .OrderByDescending(e => e.RequestEventId).Select(e => new { e.WorkId, UserId = e.ActorUserId }).ToArrayAsync(ct);
        var assigned = plain.Length == 0 ? [] : await db.WorkAssignments.AsNoTracking()
            .Where(a => plain.Contains(a.WorkId) && (a.AssignmentStatus == "ACTIVE" || a.AssignmentStatus == "COMPLETED"))
            .OrderByDescending(a => a.AssignmentId).Select(a => new { a.WorkId, UserId = a.AssigneeUserId }).ToArrayAsync(ct);
        var handlers = rows.ToDictionary(r => r.WorkId, r => r.HandlerUserId
            ?? events.FirstOrDefault(e => e.WorkId == r.WorkId && e.UserId != r.CreatedBy)?.UserId
            ?? assigned.FirstOrDefault(a => a.WorkId == r.WorkId)?.UserId);
        var people = await StaffDepartments.Read(db, branch, handlers.Values.OfType<long>().Distinct().ToArray(), ct);
        var targets = rows.Where(r => !r.Structured && handlers[r.WorkId] == null).Select(r => r.TargetDepartmentId)
            .OfType<long>().Distinct().ToArray();
        var departments = targets.Length == 0 ? [] : await db.Departments.AsNoTracking()
            .Where(d => targets.Contains(d.DepartmentId)).ToDictionaryAsync(d => d.DepartmentId, d => d.Name, ct);
        return rows.Select(r =>
        {
            if (handlers[r.WorkId] is long id && people.TryGetValue(id, out var person))
                return r with { HandlerName = person.Name, HandlerDepartment = person.Department };
            return !r.Structured && r.TargetDepartmentId is long target
                ? r with { HandlerDepartment = departments.GetValueOrDefault(target) } : r;
        }).ToArray();
    }
}
