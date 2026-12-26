using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private static async Task<(WorkdayService Service, WorkdayShift Shift)> MaintenanceSchedule(Fixture f)
    {
        f.Clock = new Clock(new DateTime(2026, 12, 23, 7, 0, 0, DateTimeKind.Utc));
        await f.Login("OPERATION_MANAGER");
        var service = new WorkdayService(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock,
            new ShiftExpiryService(f.Db, f.Atomic, f.Clock, f.Supplies), f.Supplies);
        var shift = await (from s in f.Db.WorkdayShifts.AsNoTracking()
                           join r in f.Db.Roles on s.RoleId equals r.RoleId
                           where s.BranchId == f.Branch && s.IsActive && r.Code == "MAINTENANCE_STAFF"
                           orderby s.ShiftId
                           select s).FirstAsync(Ct);
        return (service, shift);
    }

    [V3DatabaseFact]
    public async Task MaintenanceRequiresAnAvailablePairPerShiftAndDate()
    {
        await using var f = await Open();
        var (service, shift) = await MaintenanceSchedule(f);
        var day = new DateOnly(2027, 1, 12);
        var next = day.AddDays(1);
        var before = await service.BatchCandidates(shift.ShiftId, [day, next], Ct);
        var employee = before.Users.First();
        var pair = before.FloorPairs!.First();
        var version = Convert.ToBase64String(shift.RowVersion);
        var missing = await Assert.ThrowsAsync<ApiException>(() => service.Assign(
            new(shift.ShiftId, employee.UserId, day, version, Guid.NewGuid()), Ct));
        Assert.Equal("HOUSEKEEPING_FLOOR_ASSIGNMENTS_REQUIRED", missing.Code);

        await service.AssignBatch(new(shift.ShiftId, [employee.UserId], [day], version, Guid.NewGuid(),
            HolidaysAcknowledged: true, FloorAssignments: [new(employee.UserId, day, pair.FirstFloorLocationId, pair.SecondFloorLocationId)]), Ct);
        await f.Db.SaveChangesAsync(Ct);
        var remaining = await service.BatchCandidates(shift.ShiftId, [day, next], Ct);
        Assert.DoesNotContain(remaining.FloorPairs!, p => p.Key == pair.Key);
        var tomorrow = await service.BatchCandidates(shift.ShiftId, [next], Ct);
        Assert.Contains(tomorrow.FloorPairs!, p => p.Key == pair.Key);
        var occupied = await Assert.ThrowsAsync<ApiException>(() => service.Assign(
            new(shift.ShiftId, before.Users[1].UserId, day, version, Guid.NewGuid(),
                FirstFloorLocationId: pair.FirstFloorLocationId, SecondFloorLocationId: pair.SecondFloorLocationId), Ct));
        Assert.Equal("HOUSEKEEPING_FLOOR_PAIR_OCCUPIED", occupied.Code);
    }

    [V3DatabaseFact]
    public async Task WeeklyAssignmentSkipsOnlyTheBusyEmployeeDateAndCountsItsHoursOnce()
    {
        await using var f = await Open();
        var (service, shift) = await MaintenanceSchedule(f);
        var monday = new DateOnly(2027, 1, 11);
        var dates = Enumerable.Range(0, 7).Select(monday.AddDays).ToArray();
        var busyDay = dates[2];
        var version = Convert.ToBase64String(shift.RowVersion);
        var initial = await service.BatchCandidates(shift.ShiftId, dates, Ct);
        var staff = initial.Users.Take(2).Select(u => u.UserId).ToArray();
        var pairs = initial.FloorPairs!.Take(2).ToArray();
        WorkdayFloorAssignmentDto Floor(int index, DateOnly date) =>
            new(staff[index], date, pairs[index].FirstFloorLocationId, pairs[index].SecondFloorLocationId);
        await service.AssignBatch(new(shift.ShiftId, [staff[0]], [busyDay], version, Guid.NewGuid(),
            HolidaysAcknowledged: true, FloorAssignments: [Floor(0, busyDay)]), Ct);
        var prior = await f.Db.WorkdayAssignments.SingleAsync(a => a.UserId == staff[0] && a.WorkDate == busyDay, Ct);
        var preview = await service.BatchCandidates(shift.ShiftId, dates, Ct);
        var first = preview.Users.Single(u => u.UserId == staff[0]);
        Assert.Equal(busyDay, Assert.Single(first.SkippedDates!));
        Assert.Contains(first.FloorPairs!, p => p.Key == pairs[0].Key);
        Assert.DoesNotContain(preview.FloorPairs!, p => p.Key == pairs[0].Key);
        Assert.Null(preview.Users.Single(u => u.UserId == staff[1]).SkippedDates);
        var week = Assert.Single(first.HourWarnings!, w => w.Period == "WEEK");
        Assert.Equal(shift.EndMinute - shift.StartMinute, week.ExistingMinutes);
        Assert.Equal(6 * week.ExistingMinutes, week.AddedMinutes);
        Assert.DoesNotContain(first.HourWarnings!, w => w.Period == "DAY" && w.From == busyDay);
        var floors = dates.Where(d => d != busyDay).Select(d => Floor(0, d))
            .Concat(dates.Select(d => Floor(1, d))).ToArray();
        var request = new AssignShiftsRequest(shift.ShiftId, staff, dates, version, Guid.NewGuid(), true,
            preview.Users.ToDictionary(u => u.UserId, u => u.HoursToken!), floors,
            new() { [first.UserId] = [busyDay] });
        var stale = await Assert.ThrowsAsync<ApiException>(() => service.AssignBatch(
            request with { ExpectedSkippedDates = new() }, Ct));
        Assert.Equal("SHIFT_CONFLICTS_CHANGED", stale.Code);
        var result = System.Text.Json.JsonSerializer.SerializeToElement(await service.AssignBatch(request, Ct));
        Assert.Equal(13, result.GetProperty("count").GetInt32());
        var skipped = Assert.Single(result.GetProperty("skipped").EnumerateArray());
        Assert.Equal("SHIFT_OVERLAP", skipped.GetProperty("reason").GetString());
        Assert.Equal(first.UserId, skipped.GetProperty("UserId").GetInt64());
        Assert.Equal(busyDay.ToString("yyyy-MM-dd"), skipped.GetProperty("WorkDate").GetString());
        var roster = await f.Db.WorkdayAssignments.Where(a => a.ShiftId == shift.ShiftId
            && staff.Contains(a.UserId) && dates.Contains(a.WorkDate)).ToArrayAsync(Ct);
        Assert.Equal(14, roster.Length);
        Assert.Equal(prior.AssignmentId, roster.Single(a => a.UserId == first.UserId && a.WorkDate == busyDay).AssignmentId);
        Assert.All(staff, id => Assert.Equal(dates, roster.Where(a => a.UserId == id).Select(a => a.WorkDate).Order()));
        Assert.DoesNotContain((await service.BatchCandidates(shift.ShiftId, dates, Ct)).Users, u => staff.Contains(u.UserId));
    }

    private static async Task<long> AddSchedulingFloor(Fixture f, long branchId)
    {
        var floor = new Location { BranchId = branchId, Kind = "FLOOR", Code = "F1", Name = "Floor 1", FloorNumber = 1, IsActive = true };
        f.Db.Locations.Add(floor);
        await f.Db.SaveChangesAsync(Ct);
        return floor.LocationId;
    }

    [V3DatabaseFact]
    public async Task BatchCandidatesNamesBusyEmployeeAndOnlyShowsShiftDetailsWithinBranch()
    {
        await using var f = await Open();
        var (service, requested) = await MaintenanceSchedule(f);
        var localDate = new DateOnly(2027, 1, 12);
        var otherDate = localDate.AddDays(1);
        var before = await service.BatchCandidates(requested.ShiftId, [localDate, otherDate], Ct);
        var employee = before.Users.First();

        var timezone = await f.Db.Branches.Where(b => b.BranchId == f.Branch).Select(b => b.Timezone).SingleAsync(Ct);
        var branch = new Branch
        {
            Code = "SCH" + Guid.NewGuid().ToString("N")[..16], Name = "Other branch", Timezone = timezone, IsActive = true
        };
        f.Db.Branches.Add(branch);
        await f.Db.SaveChangesAsync(Ct);
        var department = new Department { BranchId = branch.BranchId, Code = "MT", Name = "Maintenance", IsActive = true };
        f.Db.Departments.Add(department);
        await f.Db.SaveChangesAsync(Ct);

        var local = new WorkdayShift
        {
            BranchId = f.Branch, DepartmentId = requested.DepartmentId, RoleId = requested.RoleId,
            Name = "Ca trực kỹ thuật", StartMinute = requested.StartMinute + 5, EndMinute = requested.EndMinute - 5,
            Capacity = 1, IsActive = true
        };
        var other = new WorkdayShift
        {
            BranchId = branch.BranchId, DepartmentId = department.DepartmentId, RoleId = requested.RoleId,
            Name = "Other branch duty", StartMinute = requested.StartMinute, EndMinute = requested.EndMinute,
            Capacity = 1, IsActive = true
        };
        f.Db.WorkdayShifts.AddRange(local, other);
        await f.Db.SaveChangesAsync(Ct);
        var pair = before.FloorPairs!.First();
        var otherFloor = await AddSchedulingFloor(f, branch.BranchId);
        var now = f.Clock.GetUtcNow().UtcDateTime;
        f.Db.WorkdayAssignments.AddRange(
            new WorkdayAssignment { ShiftId = local.ShiftId, UserId = employee.UserId, WorkDate = localDate,
                FirstFloorLocationId = pair.FirstFloorLocationId, SecondFloorLocationId = pair.SecondFloorLocationId, CreatedBy = f.Actor.Id, CreatedAt = now },
            new WorkdayAssignment { ShiftId = other.ShiftId, UserId = employee.UserId, WorkDate = otherDate, FirstFloorLocationId = otherFloor, CreatedBy = f.Actor.Id, CreatedAt = now });
        await f.Db.SaveChangesAsync(Ct);

        var result = await service.BatchCandidates(requested.ShiftId, [localDate, otherDate], Ct);
        Assert.Contains(result.FloorPairs!, p => p.Key == pair.Key);
        Assert.DoesNotContain(result.Users, u => u.UserId == employee.UserId);
        var conflicts = result.Conflicts!.Where(c => c.FullName == employee.FullName).OrderBy(c => c.RequestedDate);
        Assert.Collection(conflicts,
            c => Assert.Equal(new WorkdayConflictDto(employee.FullName, localDate, localDate, local.Name, local.StartMinute, local.EndMinute), c),
            c => Assert.Equal(new WorkdayConflictDto(employee.FullName, otherDate, null, null, null, null), c));
    }

    [V3DatabaseFact]
    public async Task SaveShiftRejectsActiveNameFromAnotherRoleInSameBranchIgnoringCaseAndPadding()
    {
        await using var f = await Open();
        var (service, maintenance) = await MaintenanceSchedule(f);
        var name = await (from s in f.Db.WorkdayShifts.AsNoTracking()
                          join r in f.Db.Roles on s.RoleId equals r.RoleId
                          where s.BranchId == f.Branch && s.IsActive && r.Code == "HK_STAFF"
                          orderby s.ShiftId
                          select s.Name).FirstAsync(Ct);
        var request = new SaveWorkdayShiftRequest(f.Branch, maintenance.DepartmentId, maintenance.RoleId,
            $"  {name.ToUpperInvariant()}  ", 485, 725, 1, true, null, Guid.NewGuid());
        var count = await f.Db.WorkdayShifts.CountAsync(s => s.BranchId == f.Branch, Ct);

        var error = await Assert.ThrowsAsync<ApiException>(() => service.SaveShift(null, request, Ct));

        Assert.Equal(409, error.Status);
        Assert.Equal("SHIFT_NAME_EXISTS", error.Code);
        Assert.Equal(count, await f.Db.WorkdayShifts.CountAsync(s => s.BranchId == f.Branch, Ct));
    }
}
