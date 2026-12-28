using System.Security.Claims;
using System.Text.Json;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class ShiftAccessNoticeDatabaseFactAttribute : FactAttribute
{
    public ShiftAccessNoticeDatabaseFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_SHIFT_NOTICE_TEST")))
            Skip = "Requires a backed-up, isolated audit clone via HOTELOPS_SHIFT_NOTICE_TEST.";
    }
}

[Collection("Note2511 SQL")]
public sealed class ShiftAccessNoticeDatabaseTests
{
    [Fact]
    public void NoticeUsesTheEmployeesLocalWorkDateAndNextAssignment()
    {
        var today = new DateOnly(2026, 12, 28);
        const string timezone = "Asia/Ho_Chi_Minh";
        var midnight = ShiftExpiryService.Boundary(today, 0, timezone);
        var now = midnight.AddHours(5);
        var shifts = new[]
        {
            new WorkdayShift { ShiftId = 1, BranchId = 3, StartMinute = 0, EndMinute = 480, IsActive = true },
            new WorkdayShift { ShiftId = 2, BranchId = 3, StartMinute = 480, EndMinute = 960, IsActive = true }
        };
        var completed = new WorkdayAssignment
        {
            AssignmentId = 10, ShiftId = 1, UserId = 7, WorkDate = today, Status = "ENDED",
            StartedAt = midnight, EndedAt = now
        };
        var next = new WorkdayAssignment { AssignmentId = 11, ShiftId = 2, UserId = 7, WorkDate = today };
        var rows = new List<WorkdayAssignment> { completed };
        ShiftAccessBlock? Notice(DateTime at, long user = 7, long branch = 3) =>
            WorkdayService.ScheduledShiftNotices(rows.AsQueryable(), shifts.AsQueryable(), user, branch, at, timezone)
                .FirstOrDefault();

        Assert.Equal("SHIFT_ENDED_TODAY", Notice(now)?.Code);
        Assert.Null(Notice(now, user: 8));
        Assert.Null(Notice(now, branch: 4));
        Assert.Null(Notice(midnight.AddDays(1)));
        rows.Add(next);
        Assert.Equal("SHIFT_NOT_STARTED", Notice(now)?.Code);
        Assert.Equal(11L, Notice(now)?.AssignmentId);
        next.Status = "CANCELLED";
        Assert.Equal("SHIFT_ENDED_TODAY", Notice(now)?.Code);
        rows.Remove(completed);
        Assert.Null(Notice(now));
    }

    private sealed class TestClock : TimeProvider
    {
        public DateTime Now;
        public override DateTimeOffset GetUtcNow() => new(Now, TimeSpan.Zero);
    }

    [ShiftAccessNoticeDatabaseFact]
    public async Task OldShiftAndPendingReturnAreExplainedWithoutChangingCommandAuthorization()
    {
        var connection = Environment.GetEnvironmentVariable("HOTELOPS_SHIFT_NOTICE_TEST")!;
        Assert.Matches(@"^HotelOpsCompact(?:WorkdayTestAudit|V3Test)[0-9]+$", new SqlConnectionStringBuilder(connection).InitialCatalog);
        await using var db = new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection).Options);
        using var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(2));
        var ct = timeout.Token;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var candidate = await (from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.RoleId
            join s in db.WorkdayShifts on new { ur.RoleId, ur.BranchId } equals new { s.RoleId, BranchId = (long?)s.BranchId }
            join b in db.Branches on s.BranchId equals b.BranchId
            where r.Code == "HK_STAFF" && r.IsActive && s.IsActive && b.IsActive && ur.RevokedAt == null && ur.ExpiresAt == null
                && db.Users.Any(u => u.UserId == ur.UserId && u.AccountStatus == "ACTIVE" && u.EmploymentStatus == "ACTIVE" && u.DeletedAt == null)
                && db.Memberships.Any(m => m.UserId == ur.UserId && m.BranchId == s.BranchId && m.Kind == "EMPLOYMENT" && m.DepartmentId == s.DepartmentId && m.ValidTo == null)
                && db.Memberships.Any(m => m.UserId == ur.UserId && m.BranchId == s.BranchId && m.Kind == "BRANCH_ACCESS" && m.ValidTo == null)
                && db.Departments.Any(d => d.DepartmentId == s.DepartmentId && d.IsActive)
            orderby ur.UserId, s.ShiftId
            select new { ur.UserId, Shift = s, b.Timezone }).FirstAsync(ct);
        var date = WorkdayService.LocalDate(DateTimeOffset.UtcNow, candidate.Timezone).AddDays(14);
        while (await db.WorkdayAssignments.AnyAsync(a => a.UserId == candidate.UserId && (a.WorkDate == date || a.WorkDate == date.AddDays(-1)), ct)) date = date.AddDays(2);
        var clock = new TestClock { Now = ShiftExpiryService.Boundary(date, candidate.Shift.StartMinute, candidate.Timezone).AddMinutes(1) };
        await db.WorkdayAssignments.Where(a => a.UserId == candidate.UserId && a.Status == "WORKING")
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.Status, "ENDED").SetProperty(a => a.EndedAt, a => a.StartedAt), ct);
        await db.StaffSupplyAllocations.Where(a => a.UserId == candidate.UserId && a.Status != "CLOSED")
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.Status, "CLOSED").SetProperty(a => a.ClosedAt, clock.Now), ct);
        var old = new WorkdayAssignment { ShiftId = candidate.Shift.ShiftId, UserId = candidate.UserId, WorkDate = date.AddDays(-1),
            Status = "WORKING", StartedAt = clock.Now.AddDays(-1), CreatedAt = clock.Now.AddDays(-2), CreatedBy = candidate.UserId };
        db.WorkdayAssignments.Add(await DispatchRegressionFixture.WithFloorDuty(db,old,ct));
        await db.SaveChangesAsync(ct);
        var actor = new Actor(new HttpContextAccessor { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(
            new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, candidate.UserId.ToString())], "test")) } });
        var access = new Access(db, actor, clock); var atomic = new Atomic(db); var audit = new Audit(db, actor, clock);
        var notifications = new NotificationService(db, actor, access, atomic, clock);
        var documents = new DocumentService(db, access, actor, atomic, audit, clock, notifications);
        var supplies = new StaffSupplyService(db, access, actor, atomic, audit, clock, documents);
        var service = new WorkdayService(db, access, actor, atomic, audit, clock, new ShiftExpiryService(db, atomic, clock, supplies), supplies);
        async Task<JsonElement> Read() => JsonSerializer.SerializeToElement(await service.CommandAccess(candidate.Shift.BranchId, ct), new JsonSerializerOptions(JsonSerializerDefaults.Web));
        var result = await Read();
        Assert.False(result.GetProperty("canOperate").GetBoolean());
        Assert.Equal("ACTIVE_SHIFT_REQUIRED", result.GetProperty("reason").GetString());
        Assert.Equal("PREVIOUS_SHIFT_OPEN", result.GetProperty("block").GetProperty("code").GetString());
        Assert.Equal(old.AssignmentId, result.GetProperty("block").GetProperty("assignmentId").GetInt64());
        Assert.Equal("WORKING", (await db.WorkdayAssignments.AsNoTracking().SingleAsync(a => a.AssignmentId == old.AssignmentId, ct)).Status);
        old.Status = "ENDED"; old.EndedAt = clock.Now;
        var allocation = new StaffSupplyAllocation { UserId = candidate.UserId, BranchId = candidate.Shift.BranchId,
            AssignmentId = old.AssignmentId, Status = "SHORT", CreatedAt = old.StartedAt!.Value };
        db.StaffSupplyAllocations.Add(allocation); await db.SaveChangesAsync(ct);
        db.AuditLogs.Add(new AuditLog { EntityType = "StaffSupplyAllocation", EntityKey = allocation.AllocationId.ToString(),
            Action = "RETURN_SCHEDULED", OperationKey = Guid.NewGuid(), OccurredAt = clock.Now, BranchId = candidate.Shift.BranchId });
        await db.SaveChangesAsync(ct);
        var deadline = clock.Now.AddMinutes(5);
        result = await Read();
        Assert.False(result.GetProperty("canOperate").GetBoolean());
        // The 14/12 contract removed the automatic five-minute return timer.
        // A historical audit event must not fabricate that timer or grant a shift.
        Assert.Equal("ACTIVE_SHIFT_REQUIRED",result.GetProperty("reason").GetString());
        Assert.Equal(JsonValueKind.Null,result.GetProperty("block").ValueKind);
        clock.Now = deadline.AddSeconds(1);
        Assert.False((await Read()).GetProperty("canOperate").GetBoolean());
        Assert.Equal("SHORT",allocation.Status);
        allocation.Status = "CLOSED"; allocation.ClosedAt = clock.Now;
        await db.SaveChangesAsync(ct);
        db.WorkdayAssignments.Add(await DispatchRegressionFixture.WithFloorDuty(db,new WorkdayAssignment { ShiftId = candidate.Shift.ShiftId, UserId = candidate.UserId, WorkDate = date,
            Status = "WORKING", StartedAt = clock.Now, CreatedAt = clock.Now, CreatedBy = candidate.UserId },ct));
        await db.SaveChangesAsync(ct);
        result = await Read();
        Assert.True(result.GetProperty("canOperate").GetBoolean());
        Assert.Equal(JsonValueKind.Null, result.GetProperty("block").ValueKind);
        var current = await db.WorkdayAssignments.SingleAsync(a => a.UserId == candidate.UserId
            && a.WorkDate == date && a.Status == "WORKING", ct);
        current.Status = "ENDED";
        current.EndedAt = clock.Now;
        await db.SaveChangesAsync(ct);
        result = await Read();
        Assert.False(result.GetProperty("canOperate").GetBoolean());
        Assert.Equal("SHIFT_ENDED_TODAY", result.GetProperty("block").GetProperty("code").GetString());
        Assert.Equal(current.AssignmentId, result.GetProperty("block").GetProperty("assignmentId").GetInt64());
        await transaction.RollbackAsync(ct);
    }
}
