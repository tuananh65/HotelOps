using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;
using static HotelOps.Compact.Tests.HousekeepingDispatchFixture;

namespace HotelOps.Compact.Tests;

public sealed class CycleDatabaseFactAttribute : FactAttribute
{
    public CycleDatabaseFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_CYCLE_TEST")))
            Skip = "Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone.";
    }
}

public sealed class CycleDatabaseTheoryAttribute : TheoryAttribute
{
    public CycleDatabaseTheoryAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_CYCLE_TEST")))
            Skip = "Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone.";
    }
}

[Collection("Note2511 SQL")]
public sealed class CycleDatabaseTests
{
    private static async Task<HousekeepingDispatchFixture> OpenCycle()
    {
        var connection = new SqlConnectionStringBuilder(Environment.GetEnvironmentVariable("HOTELOPS_CYCLE_TEST"));
        Assert.Equal("HotelOpsCompactCycleTest20261207", connection.InitialCatalog);
        IsolatedFixtureTarget.ValidateConfiguration(connection.ConnectionString, "B");
        Assert.Equal(connection.ConnectionString, new SqlConnectionStringBuilder(Environment.GetEnvironmentVariable("HOTELOPS_DISPATCH_TEST")).ConnectionString);
        return await Open();
    }

    private static HousekeepingCycleShiftRequest[] Definitions() =>
        [new("Cycle morning", 0, 480, 20), new("Cycle afternoon", 480, 960, 20), new("Cycle night", 960, 1440, 20)];

    private static async Task<SaveHousekeepingCycleRequest> Request(HousekeepingDispatchFixture f, long? branch = null, long? department = null)
    {
        var branchId = branch ?? f.Branch;
        var departmentId = department ?? f.Department;
        var role = await f.Db.Roles.SingleAsync(r => r.Code == "HK_STAFF", Ct);
        var active = await f.Db.WorkdayShifts.AsNoTracking().Where(s => s.BranchId == branchId && s.DepartmentId == departmentId
            && s.RoleId == role.RoleId && s.IsActive).OrderBy(s => s.ShiftId).ToArrayAsync(Ct);
        return new(branchId, departmentId, role.RoleId, Definitions(),
            active.Select(s => new WorkdayShiftVersion(s.ShiftId, Convert.ToBase64String(s.RowVersion))).ToArray(), Guid.NewGuid());
    }

    private static async Task<(long Branch, long Department)> AuthorizeHistoricalBranch(HousekeepingDispatchFixture f)
    {
        // Use imported legacy rows as recorded. Never reactivate old hours or disable a trigger.
        var legacy = await f.Db.WorkdayShifts.Where(s => s.BranchId != f.Branch && s.EndMinute == s.StartMinute + 480
            && f.Db.Roles.Any(r => r.RoleId == s.RoleId && r.Code == "HK_STAFF"))
            .OrderBy(s => s.BranchId).ThenBy(s => s.StartMinute).ToArrayAsync(Ct);
        var group = legacy.GroupBy(s => (s.BranchId, s.DepartmentId)).First(g => g.Count() == 3
            && g.All(s => s.IsActive));
        var branch = group.Key.BranchId;
        var department = group.Key.DepartmentId;
        var role = await f.Db.Roles.SingleAsync(r => r.Code == "OPERATION_MANAGER", Ct);
        f.Db.UserRoles.Add(new() { UserId = f.Manager, RoleId = role.RoleId, BranchId = branch, AssignedAt = new DateTime(2020, 1, 1) });
        f.Db.Memberships.AddRange(
            new Membership { UserId = f.Manager, BranchId = branch, Kind = "BRANCH_ACCESS", ValidFrom = new DateTime(2020, 1, 1) },
            new Membership { UserId = f.Manager, BranchId = branch, DepartmentId = department, Kind = "EMPLOYMENT", ValidFrom = new DateTime(2020, 1, 1) });
        await f.Db.SaveChangesAsync(Ct);
        await f.Login(f.Manager);
        return (branch, department);
    }

    private static async Task<string> ShiftSnapshot(HousekeepingDispatchFixture f, long branch) => JsonSerializer.Serialize(
        await f.Db.WorkdayShifts.AsNoTracking().Where(s => s.BranchId == branch).OrderBy(s => s.ShiftId).ToArrayAsync(Ct));

    [CycleDatabaseFact]
    public async Task ReusingCanonicalTemplatesIsIdempotentAndPreservesAllFiveHistoricalAssignments()
    {
        await using var f = await OpenCycle();
        var legacy = await AuthorizeHistoricalBranch(f);
        var request = await Request(f, legacy.Branch, legacy.Department);
        var history = await (from a in f.Db.WorkdayAssignments.AsNoTracking()
            join s in f.Db.WorkdayShifts on a.ShiftId equals s.ShiftId
            where s.BranchId != f.Branch && s.EndMinute == s.StartMinute + 480 && s.RoleId == request.RoleId orderby a.AssignmentId select a).ToArrayAsync(Ct);
        Assert.Equal(5, history.Length);
        Assert.Contains(history, a => a.Status == "WORKING");
        var before = JsonSerializer.Serialize(history);
        var response = await f.Workday.SaveHousekeepingCycle(request, Ct);
        await f.Db.SaveChangesAsync(Ct); // The test owns the rollback transaction, including the audit write.
        var active = await f.Db.WorkdayShifts.AsNoTracking().Where(s => s.BranchId == legacy.Branch && s.DepartmentId == legacy.Department && s.RoleId == request.RoleId && s.IsActive).ToArrayAsync(Ct);
        Assert.Equal(3, active.Length);
        Assert.True(WorkdayService.IsHousekeepingCycle(active.Select(s => (s.StartMinute, s.EndMinute))));
        Assert.Equal(request.ExistingShifts.Select(x => x.ShiftId).Order(), active.Select(s => s.ShiftId).Order());
        var after = await f.Db.WorkdayAssignments.AsNoTracking().Where(a => history.Select(h => h.AssignmentId).Contains(a.AssignmentId)).OrderBy(a => a.AssignmentId).ToArrayAsync(Ct);
        Assert.Equal(before, JsonSerializer.Serialize(after));
        var replay = await f.Workday.SaveHousekeepingCycle(request, Ct);
        Assert.Equal(JsonSerializer.Serialize(response), JsonSerializer.Serialize(replay));
        Assert.Equal(1, await f.Db.AuditLogs.CountAsync(a => a.OperationKey == request.OperationKey, Ct));
        Assert.Equal("OPERATION_KEY_REUSED", (await Assert.ThrowsAsync<ApiException>(() => f.Workday.SaveHousekeepingCycle(
            request with { Shifts = Definitions().Select(s => s with { Capacity = 21 }).ToArray() }, Ct))).Code);
        Assert.Equal("STALE_ROW_VERSION", (await Assert.ThrowsAsync<ApiException>(() => f.Workday.SaveHousekeepingCycle(
            request with { OperationKey = Guid.NewGuid() }, Ct))).Code);
        Assert.Equal(before, JsonSerializer.Serialize(await f.Db.WorkdayAssignments.AsNoTracking().Where(a => history.Select(h => h.AssignmentId).Contains(a.AssignmentId)).OrderBy(a => a.AssignmentId).ToArrayAsync(Ct)));
    }

    [CycleDatabaseTheory]
    [InlineData(-1)]
    [InlineData(1)]
    [InlineData(60)]
    [InlineData(2)]
    [InlineData(4)]
    public async Task InvalidShiftBoundaryOrCountCannotPartiallyChangeConfiguration(int invalid)
    {
        await using var f = await OpenCycle();
        await f.Login(f.Manager);
        var request = await Request(f);
        var shifts = Definitions();
        if (invalid == 2) shifts = shifts.Take(2).ToArray();
        else if (invalid == 4) shifts = [.. shifts, new("Extra", 1200, 1740, 20)];
        else shifts[1] = shifts[1] with { StartMinute = 480 - invalid };
        var before = await ShiftSnapshot(f, f.Branch);
        var error = await Assert.ThrowsAsync<ApiException>(() => f.Workday.SaveHousekeepingCycle(request with { Shifts = shifts }, Ct));
        Assert.Equal("HOUSEKEEPING_CYCLE_INVALID", error.Code);
        Assert.Equal(before, await ShiftSnapshot(f, f.Branch));
        Assert.False(await f.Db.AuditLogs.AnyAsync(a => a.OperationKey == request.OperationKey, Ct));
    }

    [CycleDatabaseFact]
    public async Task ChangedSnapshotAndStaffPermissionCannotReplaceCycle()
    {
        await using var f = await OpenCycle();
        await f.Login(f.Manager);
        var request = await Request(f);
        f.Shift.Name += " updated";
        await f.Db.SaveChangesAsync(Ct);
        var before = await ShiftSnapshot(f, f.Branch);
        Assert.Equal("STALE_ROW_VERSION", (await Assert.ThrowsAsync<ApiException>(() => f.Workday.SaveHousekeepingCycle(request, Ct))).Code);
        await f.Login(f.Staff);
        var fresh = await Request(f);
        Assert.Equal(403, (await Assert.ThrowsAsync<ApiException>(() => f.Workday.SaveHousekeepingCycle(fresh, Ct))).Status);
        Assert.Equal(before, await ShiftSnapshot(f, f.Branch));
    }

    [CycleDatabaseFact]
    public async Task RetirementKeepsRecordedDutiesAndRestoresTheSameTemplate()
    {
        await using var f = await OpenCycle();
        await f.Login(f.Manager);
        var shift = f.Shift;
        var retire = new SaveWorkdayShiftRequest(f.Branch, f.Department, shift.RoleId, shift.Name,
            shift.StartMinute, shift.EndMinute, shift.Capacity, false, Convert.ToBase64String(shift.RowVersion), Guid.NewGuid());
        var blocked = await Assert.ThrowsAsync<ApiException>(() => f.Workday.SaveShift(shift.ShiftId, retire, Ct));
        Assert.Equal("SHIFT_HAS_OPEN_ASSIGNMENTS", blocked.Code);
        Assert.True(shift.IsActive);

        f.Clock.Now = f.Clock.Now.Date.AddHours(8);
        await f.Workday.SaveShift(shift.ShiftId, retire, Ct);
        await f.Db.SaveChangesAsync(Ct);
        Assert.False(shift.IsActive);
        Assert.Equal(2, (await Request(f)).ExistingShifts.Length);
        Assert.True(await f.Db.AuditLogs.AnyAsync(a => a.OperationKey == retire.OperationKey, Ct));
        await f.Workday.SaveHousekeepingCycle(await Request(f), Ct);
        Assert.True(shift.IsActive);
        Assert.Equal(shift.ShiftId, (await f.Db.WorkdayAssignments.AsNoTracking()
            .SingleAsync(a => a.AssignmentId == f.Duty.AssignmentId, Ct)).ShiftId);
    }

    [CycleDatabaseTheory]
    [InlineData("2026-12-06T04:20:00Z")]
    [InlineData("2026-12-06T23:59:59Z")]
    public async Task FutureOrCurrentHistoricalAssignmentBlocksRetirementAtomically(string now)
    {
        await using var f = await OpenCycle();
        var shift = await f.NewShift("HK_STAFF", 960, 1440);
        await f.AddDuty(await f.NewUser("HK_STAFF"), shift, f.Pairs[0], working: false);
        // Reproduce an imported, already-retired template with a pending assignment.
        shift.IsActive = false;
        await f.Db.SaveChangesAsync(Ct);
        f.Clock.Now = DateTime.Parse(now).ToUniversalTime();
        await f.Login(f.Manager);
        var request = new SaveWorkdayShiftRequest(f.Branch, f.Department, shift.RoleId, shift.Name,
            shift.StartMinute, shift.EndMinute, shift.Capacity, false, Convert.ToBase64String(shift.RowVersion), Guid.NewGuid());
        var before = await ShiftSnapshot(f, f.Branch);
        Assert.Equal("SHIFT_HAS_OPEN_ASSIGNMENTS", (await Assert.ThrowsAsync<ApiException>(() => f.Workday.SaveShift(shift.ShiftId, request, Ct))).Code);
        Assert.Equal(before, await ShiftSnapshot(f, f.Branch));
        Assert.False(await f.Db.AuditLogs.AnyAsync(a => a.OperationKey == request.OperationKey, Ct));
    }

    [CycleDatabaseTheory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task AdjacentMidnightDutiesCanBeAssignedInEitherOrder(bool reverse)
    {
        await using var f = await OpenCycle();
        await f.Login(f.Manager);
        var user = await f.NewUser("HK_STAFF");
        var night = await f.NewShift("HK_STAFF", 960, 1440);
        var day = new DateOnly(2026, 12, 7);
        var first = reverse ? f.Shift : night;
        var second = reverse ? night : f.Shift;
        var firstDate = reverse ? day.AddDays(1) : day;
        var secondDate = reverse ? day : day.AddDays(1);
        await f.AddDuty(user, first, f.Pairs[0], working: false, date: firstDate);
        Assert.Contains((await f.Workday.BatchCandidates(second.ShiftId, [secondDate], Ct)).Users, u => u.UserId == user);
        var candidates = JsonSerializer.SerializeToElement(await f.Workday.Candidates(second.ShiftId, secondDate, Ct));
        Assert.Contains(candidates.EnumerateArray(), u => u.GetProperty("UserId").GetInt64() == user);
        await f.Workday.Assign(new(second.ShiftId, user, secondDate, Convert.ToBase64String(second.RowVersion), Guid.NewGuid(),
            FirstFloorLocationId: f.Pairs[0].FirstFloorLocationId, SecondFloorLocationId: f.Pairs[0].SecondFloorLocationId), Ct);
        Assert.Equal(2, await f.Db.WorkdayAssignments.CountAsync(a => a.UserId == user, Ct));
        Assert.DoesNotContain((await f.Workday.BatchCandidates(second.ShiftId, [secondDate], Ct)).Users, u => u.UserId == user);
        Assert.Equal("SHIFT_OVERLAP", (await Assert.ThrowsAsync<ApiException>(() => f.Workday.Assign(new(second.ShiftId, user, secondDate,
            Convert.ToBase64String(second.RowVersion), Guid.NewGuid(), FirstFloorLocationId: f.Pairs[0].FirstFloorLocationId,
            SecondFloorLocationId: f.Pairs[0].SecondFloorLocationId), Ct))).Code);
    }

    [CycleDatabaseTheory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task SqlTriggerRejectsActualOverlapInBothDirections(bool reverse)
    {
        await using var f = await OpenCycle();
        await f.Login(f.Manager);
        var user = await f.NewUser("HK_STAFF");
        var other = await f.NewShift("HOUSEKEEPING_SUPERVISOR", 420, 540);
        var date = new DateOnly(2026, 12, 7);
        await f.AddDuty(user, reverse ? f.Shift : other, reverse ? f.Pairs[0] : null, working: false, date: date);
        var error = await Assert.ThrowsAsync<DbUpdateException>(() => f.AddDuty(user, reverse ? other : f.Shift,
            reverse ? null : f.Pairs[0], working: false, date: date));
        var sql = Assert.IsType<SqlException>(error.InnerException);
        Assert.Equal(51962, sql.Number);
        Assert.Contains("overlapping shifts", sql.Message);
    }

    [CycleDatabaseFact]
    public async Task CancelledOverlappingDutyDoesNotBlockMorningAndCannotBeReactivatedOverIt()
    {
        await using var f = await OpenCycle();
        await f.Login(f.Manager);
        var user = await f.NewUser("HK_STAFF");
        var other = await f.NewShift("HOUSEKEEPING_SUPERVISOR", 420, 540);
        var date = new DateOnly(2026, 12, 7);
        var cancelled = await f.AddDuty(user, other, null, working: false, date: date);
        await f.Workday.Action(cancelled.AssignmentId, "cancel", new(Convert.ToBase64String(cancelled.RowVersion), Guid.NewGuid(), Reason: "Cancel test duty"), Ct);
        var candidate = Assert.Single((await f.Workday.BatchCandidates(f.Shift.ShiftId, [date], Ct)).Users, u => u.UserId == user);
        await f.Workday.Assign(new(f.Shift.ShiftId, user, date, Convert.ToBase64String(f.Shift.RowVersion), Guid.NewGuid(),
            candidate.HoursToken, f.Pairs[0].FirstFloorLocationId, f.Pairs[0].SecondFloorLocationId), Ct);
        Assert.Equal(1, await f.Db.WorkdayAssignments.CountAsync(a => a.UserId == user && a.Status != "CANCELLED", Ct));
        cancelled.Status = "PLANNED";
        var error = await Assert.ThrowsAsync<DbUpdateException>(() => f.Db.SaveChangesAsync(Ct));
        Assert.Equal(51962, Assert.IsType<SqlException>(error.InnerException).Number);
    }

    [CycleDatabaseFact]
    public async Task CapacityFailureOnLaterShiftLeavesWholeCycleUnchanged()
    {
        await using var f = await OpenCycle();
        await f.Login(f.Manager);
        var afternoon = await f.NewShift("HK_STAFF", 480, 960);
        foreach (var i in Enumerable.Range(0, 2))
            await f.AddDuty(await f.NewUser("HK_STAFF"), afternoon, f.Pairs[0], working: false);
        var request = await Request(f);
        request.Shifts[1] = request.Shifts[1] with { Capacity = 1 };
        var before = await ShiftSnapshot(f, f.Branch);
        Assert.Equal("SHIFT_CAPACITY_BELOW_ASSIGNED", (await Assert.ThrowsAsync<ApiException>(() => f.Workday.SaveHousekeepingCycle(request, Ct))).Code);
        Assert.Equal(before, await ShiftSnapshot(f, f.Branch));
        Assert.False(await f.Db.AuditLogs.AnyAsync(a => a.OperationKey == request.OperationKey, Ct));
    }

    [CycleDatabaseFact]
    public async Task EightHourHousekeepingDutyNeedsNoDailyAcknowledgementAndCountsStartDay()
    {
        await using var f = await OpenCycle();
        await f.Login(f.Manager);
        var user = await f.NewUser("HK_STAFF");
        var night = await f.NewShift("HK_STAFF", 960, 1440);
        var date = new DateOnly(2026, 12, 31);
        var candidate = Assert.Single((await f.Workday.BatchCandidates(night.ShiftId, [date], Ct)).Users, u => u.UserId == user);
        Assert.Empty(candidate.HourWarnings!);
        var request = new AssignShiftRequest(night.ShiftId, user, date, Convert.ToBase64String(night.RowVersion), Guid.NewGuid(),
            FirstFloorLocationId: f.Pairs[0].FirstFloorLocationId, SecondFloorLocationId: f.Pairs[0].SecondFloorLocationId);
        await f.Workday.Assign(request, Ct);
        var saved = await f.Db.WorkdayAssignments.SingleAsync(a => a.UserId == user, Ct);
        Assert.Equal(date, saved.WorkDate);
        Assert.Equal(night.ShiftId, saved.ShiftId);
    }

    [CycleDatabaseFact]
    public async Task HousekeepingSixthEightHourDutyRequiresWeeklyAcknowledgement()
    {
        await using var f = await OpenCycle();
        await f.Login(f.Manager);
        var user = await f.NewUser("HK_STAFF");
        var monday = new DateOnly(2026, 12, 28);
        for (var i = 0; i < 5; i++)
            await f.AddDuty(user, f.Shift, f.Pairs[0], working: false, date: monday.AddDays(i));
        var date = monday.AddDays(5);
        var candidate = Assert.Single((await f.Workday.BatchCandidates(f.Shift.ShiftId, [date], Ct)).Users, u => u.UserId == user);
        var warning = Assert.Single(candidate.HourWarnings!);
        Assert.Equal("WEEK", warning.Period);
        Assert.Equal(2880, warning.TotalMinutes);
        var request = new AssignShiftRequest(f.Shift.ShiftId, user, date, Convert.ToBase64String(f.Shift.RowVersion), Guid.NewGuid(),
            FirstFloorLocationId: f.Pairs[0].FirstFloorLocationId, SecondFloorLocationId: f.Pairs[0].SecondFloorLocationId);
        Assert.Equal("SHIFT_HOURS_CONFIRMATION_REQUIRED", (await Assert.ThrowsAsync<ApiException>(() => f.Workday.Assign(request, Ct))).Code);
        Assert.Equal(5, await f.Db.WorkdayAssignments.CountAsync(a => a.UserId == user, Ct));
        await f.Workday.Assign(request with { HoursAcknowledgement = candidate.HoursToken }, Ct);
        Assert.Equal(6, await f.Db.WorkdayAssignments.CountAsync(a => a.UserId == user, Ct));
    }

    [CycleDatabaseFact]
    public async Task HousekeepingSupervisorRetainsDailyWarning()
    {
        await using var f = await OpenCycle();
        await f.Login(f.Manager);
        var user = await f.NewUser("HOUSEKEEPING_SUPERVISOR");
        var shift = await f.NewShift("HOUSEKEEPING_SUPERVISOR", 480, 1020);
        var candidate = Assert.Single((await f.Workday.BatchCandidates(shift.ShiftId, [new DateOnly(2026, 12, 28)], Ct)).Users, u => u.UserId == user);
        Assert.Equal("DAY", Assert.Single(candidate.HourWarnings!).Period);
    }

    [CycleDatabaseFact]
    public async Task ExpiredInactiveTemplateStillAllowsExplicitAttendanceClosure()
    {
        await using var f = await OpenCycle();
        f.Clock.Now = new DateTime(2026, 12, 6, 9, 1, 0, DateTimeKind.Utc);
        f.Shift.IsActive = false;
        await f.Db.SaveChangesAsync(Ct);
        await f.Login(f.Staff);
        await f.Workday.Action(f.Duty.AssignmentId, "end", Action(f.Duty), Ct);
        Assert.Equal("ENDED", f.Duty.Status);
        Assert.Equal(f.Clock.Now, f.Duty.EndedAt);
        Assert.Equal(f.Shift.ShiftId, f.Duty.ShiftId);
        Assert.False((await f.Db.WorkdayShifts.AsNoTracking().SingleAsync(s => s.ShiftId == f.Shift.ShiftId, Ct)).IsActive);
    }

    private static ActionRequest Action(WorkdayAssignment duty) => new(Convert.ToBase64String(duty.RowVersion), Guid.NewGuid());

    [CycleDatabaseFact]
    public async Task EveningDutyCanExecuteAndDispatchUntilMidnight()
    {
        await using var f = await OpenCycle();
        var staff = await f.NewUser("HK_STAFF");
        var night = await f.NewShift("HK_STAFF", 960, 1440);
        var duty = await f.AddDuty(staff, night, f.Pairs[0], working: false, date: new DateOnly(2026, 12, 6));
        f.Clock.Now = new DateTime(2026, 12, 6, 23, 20, 0, DateTimeKind.Utc);
        await new ShiftExpiryService(f.Db, f.Atomic, f.Clock, f.Supplies).Synchronize(Ct);
        Assert.Equal("WORKING", duty.Status);
        Assert.Equal(f.Clock.Now, duty.StartedAt);
        Assert.True(await ShiftCommandAccess.CanOperate(f.Db, staff, f.Branch, f.Clock.Now, Ct, "CLEANING_EXECUTE", true));
        await f.Login(f.Manager);
        var supervisorShift = await f.NewShift("HOUSEKEEPING_SUPERVISOR", 960, 1440);
        await f.AddDuty(f.Supervisor, supervisorShift, null);
        await f.Login(f.Supervisor);
        var room = await f.NewRoom();
        await f.SetCleaningMinutes(20);
        var candidate = Assert.Single((await f.Work.CleaningDispatch(f.Branch, room.RoomId, null, Ct)).Candidates);
        Assert.Equal(staff, candidate.UserId);
        Assert.Equal(f.Clock.Now.AddMinutes(20), candidate.ExpectedEndAt);
        var work = await f.Create(room, staff);
        Assert.Equal(duty.AssignmentId, (await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == work.WorkId, Ct)).WorkdayAssignmentId);
        await f.Login(staff);
        await f.Work.Act(work.WorkId, "accept", HousekeepingDispatchFixture.Action(work), Ct);
        f.Clock.Now = f.Clock.Now.AddMinutes(40);
        Assert.False(await ShiftCommandAccess.CanOperate(f.Db, staff, f.Branch, f.Clock.Now, Ct, "CLEANING_EXECUTE", true));
        await f.Login(f.Manager);
        var morning = await f.Db.WorkdayShifts.SingleAsync(s => s.BranchId == f.Branch
            && s.RoleId == supervisorShift.RoleId && s.StartMinute == 0, Ct);
        await f.AddDuty(f.Supervisor, morning, null);
        await f.Login(f.Supervisor);
        Assert.DoesNotContain((await f.Work.CleaningDispatch(f.Branch, (await f.NewRoom()).RoomId, 20, Ct)).Candidates, c => c.UserId == staff);
        Assert.Equal("WORKING", duty.Status);
    }
}
