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
        var now = f.Clock.GetUtcNow().UtcDateTime;
        f.Db.WorkdayAssignments.AddRange(
            new WorkdayAssignment { ShiftId = local.ShiftId, UserId = employee.UserId, WorkDate = localDate, CreatedBy = f.Actor.Id, CreatedAt = now },
            new WorkdayAssignment { ShiftId = other.ShiftId, UserId = employee.UserId, WorkDate = otherDate, CreatedBy = f.Actor.Id, CreatedAt = now });
        await f.Db.SaveChangesAsync(Ct);

        var result = await service.BatchCandidates(requested.ShiftId, [localDate, otherDate], Ct);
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
