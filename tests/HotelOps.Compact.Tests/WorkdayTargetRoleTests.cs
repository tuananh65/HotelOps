using System.Reflection;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class WorkdayTargetRoleTests
{
    private static IQueryable<Role> TargetRoles(IQueryable<Role> roles) =>
        (IQueryable<Role>)typeof(WorkdayService).GetMethod("ShiftTargetRoles", BindingFlags.Static | BindingFlags.NonPublic)!
            .Invoke(null, [roles])!;

    [Theory]
    [InlineData("OPERATION_MANAGER", true, false)]
    [InlineData("OPERATION_MANAGER", false, false)]
    [InlineData("HK_STAFF", true, true)]
    [InlineData("MAINTENANCE_STAFF", true, true)]
    [InlineData("HOUSEKEEPING_SUPERVISOR", true, true)]
    [InlineData("RECEPTION", true, true)]
    [InlineData("STOREKEEPER", true, true)]
    [InlineData("HK_STAFF", false, false)]
    public void ShiftTargetPolicyExcludesManagerAndInactiveRoles(string code, bool active, bool expected)
    {
        Assert.Equal(expected, TargetRoles(new[] { new Role { RoleId = 1, Code = code, IsActive = active } }.AsQueryable()).Any());
    }

    [Fact]
    public void TargetRoleRuleTranslatesInsideAssignmentEligibilityQuery()
    {
        using var db = new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>()
            .UseSqlServer("Server=localhost;Database=TranslationOnly;Integrated Security=true;TrustServerCertificate=true").Options);
        var roles = TargetRoles(db.Roles);
        var sql = db.Users.Where(u => db.UserRoles.Any(ur => ur.UserId == u.UserId && ur.RoleId == 1)
            && roles.Any(r => r.RoleId == 1)).ToQueryString();
        Assert.Contains("OPERATION_MANAGER", sql);
        Assert.Contains("<>", sql);
        Assert.Contains("is_active", sql);
    }

    [Fact]
    public void DepartmentRoleOptionsApplyTargetRuleInSql()
    {
        using var db = new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>()
            .UseSqlServer("Server=localhost;Database=TranslationOnly;Integrated Security=true;TrustServerCertificate=true").Options);
        var service = new WorkdayService(db, null!, null!, null!, null!, TimeProvider.System, null!, null!);
        var query = (IQueryable)typeof(WorkdayService).GetMethod("DepartmentRoles", BindingFlags.Instance | BindingFlags.NonPublic)!
            .Invoke(service, [1L])!;
        var sql = query.ToQueryString();
        Assert.Contains("OPERATION_MANAGER", sql);
        Assert.Contains("ATTENDANCE_RECORD", sql);
        Assert.Contains("EMPLOYMENT", sql);
    }
}

[Collection("Note2511 SQL")]
public sealed class WorkdayTargetRoleDatabaseTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static JsonElement Json(object value) => JsonSerializer.SerializeToElement(value, JsonOptions);

    [HousekeepingDispatchDatabaseFact]
    public async Task ManagerMayConfigureStaffButCannotCreateOrReactivateManagerTemplate()
    {
        await using var f = await HousekeepingDispatchFixture.Open();
        var ct = HousekeepingDispatchFixture.Ct;
        await f.Login(f.Manager);
        Assert.True(await f.Access.Allows("SHIFT_MANAGE", f.Branch, ct: ct));
        var role = await f.Db.Roles.SingleAsync(r => r.Code == "OPERATION_MANAGER", ct);
        var configuration = Json(await f.Workday.Configuration(f.Branch, ct));
        Assert.DoesNotContain(configuration.GetProperty("roles").EnumerateArray(), r => r.GetProperty("roleId").GetInt64() == role.RoleId);
        Assert.DoesNotContain(configuration.GetProperty("departmentRoles").EnumerateArray(), r => r.GetProperty("roleId").GetInt64() == role.RoleId);
        Assert.Contains(configuration.GetProperty("roles").EnumerateArray(), r => r.GetProperty("code").GetString() == "HK_STAFF");

        var request = new SaveWorkdayShiftRequest(f.Branch, f.Department, role.RoleId,
            "Manager template", 600, 660, 1, true, null, Guid.NewGuid());
        var error = await Assert.ThrowsAsync<ApiException>(() => f.Workday.SaveShift(null, request, ct));
        Assert.Equal("SHIFT_ROLE_INVALID", error.Code);
        Assert.Equal(400, error.Status);

        // Seed an old definition directly to represent data created before this rule.
        var legacy = new WorkdayShift { BranchId = f.Branch, DepartmentId = f.Department, RoleId = role.RoleId,
            Name = "Legacy manager template", StartMinute = 600, EndMinute = 660, Capacity = 1, IsActive = false };
        f.Db.WorkdayShifts.Add(legacy);
        await f.Db.SaveChangesAsync(ct);
        error = await Assert.ThrowsAsync<ApiException>(() => f.Workday.SaveShift(legacy.ShiftId,
            request with { RowVersion = Convert.ToBase64String(legacy.RowVersion), OperationKey = Guid.NewGuid() }, ct));
        Assert.Equal("SHIFT_ROLE_INVALID", error.Code);
        Assert.False(legacy.IsActive);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task LegacyManagerTemplateRejectsSingleAndBatchAssignmentsButRetainsHistoryAndCancellation()
    {
        await using var f = await HousekeepingDispatchFixture.Open();
        var ct = HousekeepingDispatchFixture.Ct;
        await f.Login(f.Manager);
        var role = await f.Db.Roles.SingleAsync(r => r.Code == "OPERATION_MANAGER", ct);
        var legacy = new WorkdayShift { BranchId = f.Branch, DepartmentId = f.Department, RoleId = role.RoleId,
            Name = "Legacy manager template", StartMinute = 600, EndMinute = 660, Capacity = 2, IsActive = true };
        f.Db.WorkdayShifts.Add(legacy);
        await f.Db.SaveChangesAsync(ct);
        var today = DateOnly.FromDateTime(f.Clock.Now);
        var oldDuty = await f.AddDuty(f.Manager, legacy, null, working: false, date: today.AddDays(1));
        var version = Convert.ToBase64String(legacy.RowVersion);
        Assert.Empty(Json(await f.Workday.Candidates(legacy.ShiftId, today, ct)).EnumerateArray());
        Assert.Empty((await f.Workday.BatchCandidates(legacy.ShiftId, [today], ct)).Users);

        var count = await f.Db.WorkdayAssignments.CountAsync(ct);
        var events = await f.Db.WorkdayEvents.CountAsync(ct);
        var single = await Assert.ThrowsAsync<ApiException>(() => f.Workday.Assign(
            new(legacy.ShiftId, f.Manager, today, version, Guid.NewGuid()), ct));
        Assert.Equal("SHIFT_EMPLOYEE_NOT_ELIGIBLE", single.Code);
        var batch = await Assert.ThrowsAsync<ApiException>(() => f.Workday.AssignBatch(
            new(legacy.ShiftId, [f.Manager], [today], version, Guid.NewGuid(), true), ct));
        Assert.Equal("SHIFT_EMPLOYEE_NOT_ELIGIBLE", batch.Code);
        Assert.Equal(count, await f.Db.WorkdayAssignments.CountAsync(ct));
        Assert.Equal(events, await f.Db.WorkdayEvents.CountAsync(ct));

        var week = Json(await f.Workday.Week(f.Branch, today, ct));
        Assert.Contains(week.GetProperty("shifts").EnumerateArray(), s => s.GetProperty("shiftId").GetInt64() == legacy.ShiftId);
        // The next day can belong to the next week; verify the actual assignment's week.
        var historyWeek = Json(await f.Workday.Week(f.Branch, oldDuty.WorkDate, ct));
        Assert.Contains(historyWeek.GetProperty("assignments").EnumerateArray(), a => a.GetProperty("assignmentId").GetInt64() == oldDuty.AssignmentId);
        await f.Workday.Action(oldDuty.AssignmentId, "cancel",
            new(Convert.ToBase64String(oldDuty.RowVersion), Guid.NewGuid(), "Retire legacy manager schedule"), ct);
        Assert.Equal("CANCELLED", oldDuty.Status);
        Assert.NotEmpty(Json(await f.Workday.History(oldDuty.AssignmentId, ct)).EnumerateArray());
        await f.Workday.SaveShift(legacy.ShiftId, new(f.Branch, f.Department, role.RoleId,
            legacy.Name, legacy.StartMinute, legacy.EndMinute, legacy.Capacity, false,
            Convert.ToBase64String(legacy.RowVersion), Guid.NewGuid()), ct);
        Assert.False(legacy.IsActive);
        Assert.Equal(count, await f.Db.WorkdayAssignments.CountAsync(ct));
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task ManagerGrantDoesNotPreventAssignmentThroughEmployeeRole()
    {
        await using var f = await HousekeepingDispatchFixture.Open();
        var ct = HousekeepingDispatchFixture.Ct;
        var role = await f.Db.Roles.SingleAsync(r => r.Code == "OPERATION_MANAGER", ct);
        f.Db.UserRoles.Add(new UserRole { UserId = f.Staff, BranchId = f.Branch, RoleId = role.RoleId, AssignedAt = f.Clock.Now.AddDays(-1) });
        await f.Db.SaveChangesAsync(ct);
        await f.Login(f.Manager);
        var tomorrow = DateOnly.FromDateTime(f.Clock.Now).AddDays(1);
        var candidates = await f.Workday.BatchCandidates(f.Shift.ShiftId, [tomorrow], ct);
        var candidate = Assert.Single(candidates.Users, u => u.UserId == f.Staff);
        await f.Workday.Assign(new(f.Shift.ShiftId, f.Staff, tomorrow, Convert.ToBase64String(f.Shift.RowVersion),
            Guid.NewGuid(), candidate.HoursToken, f.Pairs[0].FirstFloorLocationId, f.Pairs[0].SecondFloorLocationId), ct);
        Assert.True(await f.Db.WorkdayAssignments.AnyAsync(a => a.ShiftId == f.Shift.ShiftId
            && a.UserId == f.Staff && a.WorkDate == tomorrow, ct));
    }
}
