using System.Reflection;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class OperationsReminderTests
{
    [Fact]
    public void PendingApprovalsUseLatestSubmissionAndFilterRecipientsBeforePaging()
    {
        using var db = new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>()
            .UseSqlServer("Server=localhost;Database=TranslationOnly;Integrated Security=true;TrustServerCertificate=true").Options);
        var now = new DateTime(2026, 12, 23, 10, 15, 0, DateTimeKind.Utc);
        var query = (IQueryable)typeof(OperationsWorker)
            .GetMethod("PendingReminders", BindingFlags.Static | BindingFlags.NonPublic)!.Invoke(null, [db, now])!;
        var sql = query.ToQueryString();
        Assert.Contains("06:15:00", sql);
        Assert.Contains("PENDING_APPROVAL", sql);
        Assert.Contains("MAX(", sql);
        Assert.Contains("SUBMIT", sql);
        Assert.Contains("OPERATION_MANAGER", sql);
        Assert.Contains("MR_VIEW", sql);
        Assert.Contains("BRANCH_ACCESS", sql);
        Assert.Contains("NOT EXISTS", sql);
        Assert.Contains("MATERIAL_APPROVAL_OVERDUE", sql);
    }

    [Fact]
    public void OnlyUnfinishedWorkNeedsAnOverdueReminder()
    {
        var now = new DateTime(2026, 12, 23, 10, 15, 0, DateTimeKind.Utc);
        var past = now.AddMinutes(-1);
        WorkItem[] work = [
            new() { WorkId = 1, Status = "IN_PROGRESS", DueAt = past },
            new() { WorkId = 2, Status = "PENDING_INSPECTION", DueAt = past },
            new() { WorkId = 3, Status = "PENDING_REINSPECTION", DueAt = past },
            new() { WorkId = 4, Status = "IN_PROGRESS", DueAt = past, CompletedAt = past },
            new() { WorkId = 5, Status = "CANCELLED", DueAt = past },
            new() { WorkId = 6, Status = "IN_PROGRESS", DueAt = now.AddMinutes(1) },
            new() { WorkId = 7, Kind = "INCIDENT", Status = "RESOLVED", DueAt = past }
        ];
        Assert.Equal(1L, Assert.Single(WorkRules.Overdue(work.AsQueryable(), now)).WorkId);
    }

    [Fact]
    public void RoomUpdatesIncludeTheActorAndOutcome()
    {
        Assert.Equal("An đã xử lý sự cố, cần kiểm tra lại phòng · Điều hòa phòng 104",
            NotificationText.RoomIssue("ROOM_ISSUE_INSPECTION_REQUESTED", "An", "Điều hòa phòng 104"));
    }
}

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task FourthHourNotifiesTheBranchManagerOnceAndAppearsOnDashboard()
    {
        await using var f = await Open();
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var request = await f.Request(1);
        var submitted = await f.Db.DocumentEvents.AsNoTracking()
            .Where(e => e.DocumentId == request.DocumentId && e.EventType == "SUBMIT").MaxAsync(e => e.OccurredAt);
        var due = DateTime.SpecifyKind(submitted.AddHours(4), DateTimeKind.Utc);
        var manager = await f.Login("OPERATION_MANAGER");
        var scan = typeof(OperationsWorker).GetMethod("RemindManagers", BindingFlags.NonPublic | BindingFlags.Static)!;
        async Task Scan(DateTime now)
        {
            f.Clock = new Clock(now);
            await (Task)scan.Invoke(null, [f.Db, f.Notifications, now, Ct])!;
            await f.Db.SaveChangesAsync(Ct);
        }
        var sent = f.Db.Notifications.Where(n => n.DocumentId == request.DocumentId
            && n.NotificationType == "MATERIAL_APPROVAL_OVERDUE");
        await Scan(due.AddSeconds(-1));
        Assert.False(await sent.AnyAsync());
        await Scan(due);
        await Scan(due.AddSeconds(30));
        Assert.Single(await sent.Where(n => n.RecipientUserId == manager).ToArrayAsync());
        Assert.False(await sent.AnyAsync(n => n.BranchId != f.Branch ||
            !f.Db.UserRoles.Any(ur => ur.UserId == n.RecipientUserId && ur.BranchId == f.Branch
                && f.Db.Roles.Any(r => r.RoleId == ur.RoleId && r.Code == "OPERATION_MANAGER"))));
        var dashboard = new InsightService(f.Db, f.Access, f.Actor, f.Clock, f.Notifications);
        var page = System.Text.Json.JsonSerializer.SerializeToElement(await dashboard.Dashboard(f.Branch, Ct));
        var overdue = page.GetProperty("overdueMaterials");
        Assert.InRange(overdue.GetArrayLength(), 1, 5);
        Assert.All(overdue.EnumerateArray(), row => Assert.True(row.GetProperty("DueAt").GetDateTime() <= due));
        await f.Notifications.UnreadCount(f.Branch, Ct);
    }
}
