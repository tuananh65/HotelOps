using System.Reflection;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class InsightAuditTests
{
    [Theory]
    [InlineData("Room", "CHECK-IN", "Nhận phòng")]
    [InlineData("Room", "RESERVE", "Đặt phòng")]
    [InlineData("Room", "MOVE", "Chuyển phòng")]
    [InlineData("Asset", "MOVE", "Chuyển vị trí")]
    [InlineData("WorkItem", "ROOM_ISSUE_APPROVED", "Xác nhận sự cố")]
    [InlineData("WorkItem", "ROOM_ISSUE_INSPECTION_FAILED", "Kiểm tra khắc phục không đạt")]
    [InlineData("ChecklistResult", "REWORK_RESET", "Đặt lại kết quả kiểm tra để làm lại")]
    [InlineData("Room", "REMEDIATION_REVIEWED", "Đánh giá lại phòng sau khắc phục")]
    [InlineData("StockBatch", "METADATA_VERIFIED", "Xác nhận thông tin lô vật tư")]
    [InlineData("InventoryDocument", "LINE_SAVED", "Đã lưu vật tư")]
    public void EventActionsUseVietnameseLabels(string type, string action, string expected)
    {
        var method = typeof(InsightService).GetMethod("OperationEventLabel", BindingFlags.Static | BindingFlags.NonPublic)!;
        Assert.Equal(expected, method.Invoke(null, [action, type]));
    }

    [Theory]
    [InlineData("Room", "459", "801", "Phòng 801")]
    [InlineData("Room", "459", null, "Phòng chưa rõ số")]
    [InlineData("InventoryDocument", "608", null, "Phiếu kho #608")]
    public void AuditSubjectUsesRoomCodeOrShortDocumentNumber(string type, string key, string? code, string expected)
    {
        var method = typeof(InsightService).GetMethod("AuditSubject", BindingFlags.Static | BindingFlags.NonPublic)!;
        Assert.Equal(expected, method.Invoke(null, [type, key, code, null]));
    }

    [Theory]
    [InlineData("Nhận phòng")]
    [InlineData("Phòng 801")]
    [InlineData(null)]
    public void AuditQueryKeepsSystemEventsAndScopesRoomLookupsToTheEventBranch(string? search)
    {
        var sql = AuditSql(search);
        Assert.Contains("LEFT JOIN [users]", sql);
        Assert.Contains("[full_name]", sql);
        Assert.Contains("[rooms]", sql);
        Assert.Matches(@"\[branch_id\] = \[\w+\]\.\[branch_id\]", sql);
        Assert.Contains("FETCH NEXT", sql);
        Assert.DoesNotContain("after_json", sql);
        Assert.DoesNotContain("before_json", sql);
        if (search == "Nhận phòng") Assert.Contains("CHECK-IN", sql);
    }

    [Theory]
    [InlineData("Chuyển phòng", @"\[entity_type\] = 'Room' AND \[\w+\]\.\[action\] = 'MOVE'")]
    [InlineData("Chuyển vị trí", @"\[entity_type\] <> 'Room' OR \[\w+\]\.\[action\] <> 'MOVE'")]
    [InlineData("  HỆ THỐNG  ", @"\[actor_user_id\] IS NULL")]
    public void AuditSearchFiltersByDisplayedLabelsBeforePagination(string search, string predicate)
    {
        var sql = AuditSql(search);
        Assert.Matches(predicate, sql[..sql.IndexOf("OFFSET", StringComparison.Ordinal)]);
    }

    [Theory]
    [InlineData("Xác nhận sự cố", "ROOM_ISSUE_APPROVED")]
    [InlineData("Kiểm tra khắc phục không đạt", "ROOM_ISSUE_INSPECTION_FAILED")]
    [InlineData("Đặt lại kết quả kiểm tra", "REWORK_RESET")]
    [InlineData("Đánh giá lại phòng sau khắc phục", "REMEDIATION_REVIEWED")]
    public void AuditSearchIncludesMatchingActionCodes(string search, string action)
    {
        var sql = AuditSql(search);
        Assert.Contains(action, sql[..sql.IndexOf("OFFSET", StringComparison.Ordinal)]);
    }

    private static string AuditSql(string? search)
    {
        using var db = new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>()
            .UseSqlServer("Server=localhost;Database=TranslationOnly;Integrated Security=true").Options);
        var service = new InsightService(db, null!, null!, TimeProvider.System, null!);
        var method = typeof(InsightService).GetMethod("AuditPage", BindingFlags.Instance | BindingFlags.NonPublic)!;
        var query = (IQueryable)method.Invoke(service, [42L, false, 2, search])!;
        return query.ToQueryString();
    }
}
