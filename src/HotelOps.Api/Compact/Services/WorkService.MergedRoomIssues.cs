using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    // A work item references one asset. A report about several keeps the full list in its reported snapshot.
    private const string MergedAssetsMarker = "\"AssetIds\":[";
    private sealed record MergedDamage(long WorkId, string Title, long[] AssetIds);

    /// <summary>
    /// Room assets reported damaged together share one ticket, and so do room spares.
    /// Items with custody accounting keep one ticket each.
    /// </summary>
    public static RoomIssueBatchLine[][] GroupIssueLines(RoomIssueBatchLine[] lines, bool broken) =>
        lines.Select((line, index) => (line, index))
            .GroupBy(x => broken && x.line.AssetId != null ? "asset"
                : x.line.GeneralIssue && x.line.ItemId != null ? "spare" : $"line:{x.index}")
            .Select(g => g.Select(x => x.line).ToArray()).ToArray();

    internal static string MergedIssueName(bool broken) => broken ? "Sự cố kỹ thuật" : "Sự cố tài sản";

    private static long[] SnapshotAssetIds(string json) =>
        JsonSerializer.Deserialize<IssueData>(json)?.AssetIds ?? [];

    private async Task<MergedDamage[]> OpenMergedDamage(long branch, long roomId, CancellationToken ct)
    {
        var rows = await (from w in db.WorkItems.AsNoTracking()
            join e in db.WorkEvents on w.WorkId equals e.WorkId
            where w.BranchId == branch && w.RoomId == roomId && w.Kind == "INCIDENT"
                && w.Status != "CANCELLED" && w.Status != "CLOSED"
                && e.EventType == "ROOM_ISSUE_REPORTED" && e.SnapshotJson != null && e.SnapshotJson.Contains(MergedAssetsMarker)
            orderby w.WorkId descending
            select new { w.WorkId, w.Title, e.SnapshotJson }).ToArrayAsync(ct);
        return rows.Select(r => new MergedDamage(r.WorkId, r.Title, SnapshotAssetIds(r.SnapshotJson!))).ToArray();
    }

    /// <summary>Every merged ticket that lists the asset, for its work history.</summary>
    internal async Task<long[]> MergedIssueIds(long branch, long assetId, CancellationToken ct)
    {
        var id = assetId.ToString(System.Globalization.CultureInfo.InvariantCulture);
        string first = $"[{id},", middle = $",{id},", last = $",{id}]";
        var rows = await db.WorkEvents.AsNoTracking().Where(e => e.BranchId == branch && e.EventType == "ROOM_ISSUE_REPORTED"
                && e.SnapshotJson != null && e.SnapshotJson.Contains(MergedAssetsMarker)
                && (e.SnapshotJson.Contains(first) || e.SnapshotJson.Contains(middle) || e.SnapshotJson.Contains(last)))
            .Select(e => new { e.WorkId, e.SnapshotJson }).ToArrayAsync(ct);
        return rows.Where(r => SnapshotAssetIds(r.SnapshotJson!).Contains(assetId)).Select(r => r.WorkId).ToArray();
    }

    private async Task<long[]?> MergedAssetIds(long? issueId, CancellationToken ct)
    {
        if (issueId == null) return null;
        var json = await db.WorkEvents.AsNoTracking().Where(e => e.WorkId == issueId && e.EventType == "ROOM_ISSUE_REPORTED"
                && e.SnapshotJson != null && e.SnapshotJson.Contains(MergedAssetsMarker))
            .Select(e => e.SnapshotJson).FirstOrDefaultAsync(ct);
        return json == null ? null : SnapshotAssetIds(json);
    }

    /// <summary>Assets a repair covers: its own, plus the others on a merged report that are still in the room.</summary>
    private async Task<long[]> RepairAssetIds(WorkItem repair, CancellationToken ct)
    {
        if (repair.AssetId is not long primary) return [];
        if (await MergedAssetIds(repair.ParentWorkId, ct) is not { } merged) return [primary];
        return await db.Assets.AsNoTracking().Where(a => a.BranchId == repair.BranchId
                && (a.AssetId == primary || merged.Contains(a.AssetId) && a.RoomId == repair.RoomId && a.IsActive))
            .OrderBy(a => a.AssetId).Select(a => a.AssetId).ToArrayAsync(ct);
    }

    /// <summary>Assets the technician could not repair, taken from the latest failed report.</summary>
    private async Task<long[]> UnrepairableAssetIds(WorkItem repair, CancellationToken ct)
    {
        var json = await db.WorkEvents.AsNoTracking().Where(e => e.WorkId == repair.WorkId && e.EventType == "MAINTENANCE_UNREPAIRABLE")
            .OrderByDescending(e => e.WorkEventId).Select(e => e.SnapshotJson).FirstOrDefaultAsync(ct);
        return FailedAssets(json) ?? (repair.AssetId is long id ? [id] : []);
    }

    private static long[]? FailedAssets(string? json)
    {
        if (json == null) return null;
        try { return JsonSerializer.Deserialize<ReportContent>(json, JsonSerializerOptions.Web)?.FailedAssetIds; }
        catch (JsonException) { return null; }
    }

    private Task<string[]> AssetNames(long branch, long[] ids, CancellationToken ct) =>
        db.Assets.AsNoTracking().Where(a => a.BranchId == branch && ids.Contains(a.AssetId))
            .OrderBy(a => a.Name).ThenBy(a => a.AssetId).Select(a => a.Name).ToArrayAsync(ct);
}
