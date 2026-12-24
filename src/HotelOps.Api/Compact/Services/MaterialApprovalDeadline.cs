using HotelOps.Api.Compact.Data;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

internal static class MaterialApprovalDeadline
{
    internal const int Hours = 4;
    internal const string Reminder = "MATERIAL_APPROVAL_OVERDUE";

    internal static IQueryable<PendingApproval> Overdue(HotelOpsCompactDbContext db, DateTime now)
    {
        var cutoff = now.AddHours(-Hours);
        return from d in db.InventoryDocuments.AsNoTracking()
               where d.Kind == "MATERIAL_REQUEST" && d.Status == "PENDING_APPROVAL"
                   && db.Branches.Any(b => b.BranchId == d.BranchId && b.IsActive)
               let submitted = db.DocumentEvents
                   .Where(e => e.DocumentId == d.DocumentId && e.EventType == "SUBMIT")
                   .Max(e => (DateTime?)e.OccurredAt) ?? d.CreatedAt
               where submitted <= cutoff
               select new PendingApproval
               {
                   BranchId = d.BranchId, DocumentId = d.DocumentId, DueAt = submitted.AddHours(Hours)
               };
    }

    internal sealed class PendingApproval
    {
        public long BranchId { get; init; }
        public long DocumentId { get; init; }
        public DateTime DueAt { get; init; }
    }
}
