using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    private sealed record RequestCode(long DocumentId, string DocumentNo);

    /// <summary>Request each stock document was made for. A transfer receipt reaches it through its transfer.</summary>
    private async Task<Dictionary<long, RequestCode>> RequestCodes(long[] ids, CancellationToken ct)
    {
        var rows = await (from d in db.InventoryDocuments.AsNoTracking()
            join source in db.InventoryDocuments on d.SourceDocumentId equals source.DocumentId
            join parent in db.InventoryDocuments on source.SourceDocumentId equals parent.DocumentId into parents
            from parent in parents.DefaultIfEmpty()
            where ids.Contains(d.DocumentId)
            select new { d.DocumentId, sourceId = source.DocumentId, sourceNo = source.DocumentNo, sourceKind = source.Kind,
                parentId = (long?)parent.DocumentId, parentNo = parent.DocumentNo, parentKind = parent.Kind }).ToArrayAsync(ct);
        var codes = new Dictionary<long, RequestCode>();
        foreach (var row in rows)
            if (IsRequestKind(row.sourceKind)) codes[row.DocumentId] = new(row.sourceId, row.sourceNo);
            else if (IsRequestKind(row.parentKind)) codes[row.DocumentId] = new(row.parentId!.Value, row.parentNo);
        return codes;
    }

    private static bool IsRequestKind(string? kind) => kind is "MATERIAL_REQUEST" or "REPLENISHMENT" or "TRANSFER_REQUEST";

    private async Task<ResourceDto[]> WithRequestCodes(ResourceDto[] items, InventoryDocument[] rows, CancellationToken ct)
    {
        var codes = await RequestCodes(rows.Where(d => d.SourceDocumentId != null).Select(d => d.DocumentId).ToArray(), ct);
        return codes.Count == 0 ? items : items.Zip(rows, (item, d) => codes.TryGetValue(d.DocumentId, out var code)
            ? new ResourceDto(item.Type, new Dictionary<string, object?>(item.Fields) { ["request"] = code }) : item).ToArray();
    }
}
