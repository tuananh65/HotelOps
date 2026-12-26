using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkdayService
{
    public static bool IsHousekeepingCycle(IEnumerable<(int StartMinute, int EndMinute)> shifts) =>
        shifts.OrderBy(s => s.StartMinute).SequenceEqual(new[] { (0, 480), (480, 960), (960, 1440) });

    public static void ValidateHousekeepingCycle(HousekeepingCycleShiftRequest[]? shifts)
    {
        Output.Require(shifts is { Length: 3 } && shifts.All(s => s != null), "HOUSEKEEPING_CYCLE_INVALID", 400);
        Output.Require(IsHousekeepingCycle(shifts!.Select(s => (s.StartMinute, s.EndMinute))), "HOUSEKEEPING_CYCLE_INVALID", 400);
        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var shift in shifts!)
        {
            Output.Require(!string.IsNullOrWhiteSpace(shift.Name) && shift.Name.Trim().Length <= 150, "SHIFT_NAME_REQUIRED", 400);
            Output.Require(names.Add(shift.Name.Trim().Normalize()), "SHIFT_NAME_EXISTS");
            Output.Require(shift.Capacity is >= 1 and <= 100, "INVALID_SHIFT_DEFINITION", 400);
        }
    }

    public static void ValidateCycleSnapshot(WorkdayShift[] active, WorkdayShiftVersion[]? supplied)
    {
        Output.Require(supplied != null && supplied.All(s => s != null && s.ShiftId > 0)
            && supplied.Select(s => s.ShiftId).Distinct().Count() == supplied.Length, "SHIFT_CONFIGURATION_CHANGED");
        Output.Require(active.Select(s => s.ShiftId).Order().SequenceEqual(supplied!.Select(s => s.ShiftId).Order()),
            "SHIFT_CONFIGURATION_CHANGED");
        foreach (var shift in active) Output.Version(shift.RowVersion, supplied!.Single(s => s.ShiftId == shift.ShiftId).RowVersion);
    }

    public Task<object> SaveHousekeepingCycle(SaveHousekeepingCycleRequest request, CancellationToken ct) => atomic.Run(async () =>
    {
        await Lock(ct);
        await access.Require("SHIFT_MANAGE", request.BranchId, ct: ct);
        Output.Key(request.OperationKey);
        ValidateHousekeepingCycle(request.Shifts);
        var definitions = request.Shifts.OrderBy(s => s.StartMinute).ToArray();
        var fingerprint = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new
        {
            request.BranchId, request.DepartmentId, request.RoleId, shifts = definitions,
            existingShifts = request.ExistingShifts?.OrderBy(s => s?.ShiftId).ToArray()
        }))));
        var previous = await db.AuditLogs.AsNoTracking().Where(a => a.OperationKey == request.OperationKey).ToArrayAsync(ct);
        if (previous.Length > 0)
        {
            var entry = previous.SingleOrDefault(a => a.EntityType == "HousekeepingCycle" && a.Action == "CONFIGURE"
                && a.ActorUserId == actor.Id && a.BranchId == request.BranchId && a.EntityKey == request.DepartmentId.ToString());
            Output.Require(entry?.AfterJson != null, "OPERATION_KEY_REUSED");
            using var stored = JsonDocument.Parse(entry!.AfterJson!);
            Output.Require(stored.RootElement.GetProperty("fingerprint").GetString() == fingerprint, "OPERATION_KEY_REUSED");
            return (object)stored.RootElement.GetProperty("response").Clone();
        }
        Output.Require(await db.Departments.AnyAsync(d => d.DepartmentId == request.DepartmentId
            && d.BranchId == request.BranchId && d.IsActive, ct), "SHIFT_DEPARTMENT_INVALID", 400);
        Output.Require(await db.Roles.AnyAsync(r => r.RoleId == request.RoleId && r.Code == "HK_STAFF" && r.IsActive
            && db.RolePermissions.Any(g => g.RoleId == r.RoleId && (g.DataScope == "ALL" || g.DataScope == "BRANCH" || g.DataScope == "OWN")
                && db.Permissions.Any(p => p.PermissionId == g.PermissionId && p.IsActive && p.Code == "ATTENDANCE_RECORD")), ct), "SHIFT_ROLE_INVALID", 400);
        var departmentRoles = await DepartmentRoles(request.BranchId).Distinct().ToArrayAsync(ct);
        Output.Require(departmentRoles.Any(x => x.DepartmentId == request.DepartmentId && x.RoleId == request.RoleId),
            "SHIFT_ROLE_DEPARTMENT_MISMATCH", 400);
        var templates = await db.WorkdayShifts.Where(s => s.BranchId == request.BranchId
            && s.DepartmentId == request.DepartmentId && s.RoleId == request.RoleId).ToArrayAsync(ct);
        ValidateCycleSnapshot(templates.Where(s => s.IsActive).ToArray(), request.ExistingShifts);
        // The whole department/role cycle is replaced, so it can reuse its own names.
        await RequireAvailableShiftNames(db.WorkdayShifts.Where(s => s.BranchId == request.BranchId
            && (s.DepartmentId != request.DepartmentId || s.RoleId != request.RoleId)),
            definitions.Select(d => d.Name), ct);
        var before = templates.Select(Output.Record).ToArray();
        var retiring = templates.Where(s => s.IsActive && !definitions.Any(d => d.StartMinute == s.StartMinute && d.EndMinute == s.EndMinute)).ToArray();
        foreach (var row in retiring) await RequireRetirableShift(row, ct);
        var selected = new List<WorkdayShift>();
        foreach (var definition in definitions)
        {
            var row = templates.SingleOrDefault(s => s.StartMinute == definition.StartMinute && s.EndMinute == definition.EndMinute);
            if (row == null)
            {
                row = new WorkdayShift { BranchId = request.BranchId, DepartmentId = request.DepartmentId, RoleId = request.RoleId,
                    StartMinute = definition.StartMinute, EndMinute = definition.EndMinute };
                db.WorkdayShifts.Add(row);
            }
            else Output.Require(!await db.WorkdayAssignments.Where(a => a.ShiftId == row.ShiftId && a.Status != "CANCELLED")
                .GroupBy(a => a.WorkDate).AnyAsync(g => g.Count() > definition.Capacity, ct), "SHIFT_CAPACITY_BELOW_ASSIGNED");
            row.Name = definition.Name.Trim().Normalize(); row.Capacity = definition.Capacity; row.IsActive = true;
            selected.Add(row);
        }
        foreach (var row in retiring) row.IsActive = false;
        // The whole replacement is protected by the transaction and Workday lock. No assignment is rewritten.
        await db.SaveChangesAsync(ct);
        var active = await db.WorkdayShifts.AsNoTracking().Where(s => s.BranchId == request.BranchId
            && s.DepartmentId == request.DepartmentId && s.RoleId == request.RoleId && s.IsActive).ToArrayAsync(ct);
        Output.Require(IsHousekeepingCycle(active.Select(s => (s.StartMinute, s.EndMinute))), "HOUSEKEEPING_CYCLE_INVALID");
        var response = new { shifts = selected.Select(s => new
        {
            shiftId = s.ShiftId, branchId = s.BranchId, departmentId = s.DepartmentId, roleId = s.RoleId,
            name = s.Name, startMinute = s.StartMinute, endMinute = s.EndMinute, capacity = s.Capacity,
            isActive = s.IsActive, rowVersion = s.RowVersion, roleCode = "HK_STAFF", requiresFloorPair = true
        }).ToArray() };
        audit.Add("HousekeepingCycle", request.DepartmentId, "CONFIGURE", request.BranchId, before, new { fingerprint, response }, request.OperationKey);
        return (object)response;
    }, ct);

    private async Task RequireRetirableShift(WorkdayShift shift, CancellationToken ct)
    {
        var dates = await db.WorkdayAssignments.AsNoTracking().Where(a => a.ShiftId == shift.ShiftId
            && (a.Status == "PLANNED" || a.Status == "WORKING")).Select(a => a.WorkDate).ToArrayAsync(ct);
        var timezone = await db.Branches.AsNoTracking().Where(b => b.BranchId == shift.BranchId).Select(b => b.Timezone).SingleAsync(ct);
        Output.Require(dates.All(date => ShiftExpiryService.Boundary(date, shift.EndMinute, timezone) <= Now), "SHIFT_HAS_OPEN_ASSIGNMENTS");
    }

    private async Task ProtectHousekeepingCycle(WorkdayShift? original, SaveWorkdayShiftRequest request, CancellationToken ct)
    {
        // Retiring a template preserves its definition. SaveShift still checks open duties.
        if (original is { IsActive: true } && !request.IsActive
            && original.BranchId == request.BranchId && original.DepartmentId == request.DepartmentId
            && original.RoleId == request.RoleId && original.Name == request.Name
            && original.StartMinute == request.StartMinute && original.EndMinute == request.EndMinute
            && original.Capacity == request.Capacity) return;

        var scopes = new[] { (request.DepartmentId, request.RoleId), (original?.DepartmentId ?? request.DepartmentId, original?.RoleId ?? request.RoleId) }.Distinct();
        foreach (var scope in scopes)
        {
            if (!await db.Roles.AnyAsync(r => r.RoleId == scope.Item2 && r.Code == "HK_STAFF", ct)) continue;
            var rows = await db.WorkdayShifts.AsNoTracking().Where(s => s.BranchId == request.BranchId
                && s.DepartmentId == scope.Item1 && s.RoleId == scope.Item2 && s.IsActive).ToArrayAsync(ct);
            if (!IsHousekeepingCycle(rows.Select(s => (s.StartMinute, s.EndMinute)))) continue;
            var projected = rows.Where(s => s.ShiftId != original?.ShiftId).Select(s => (s.StartMinute, s.EndMinute)).ToList();
            if (request.IsActive && request.DepartmentId == scope.Item1 && request.RoleId == scope.Item2)
                projected.Add((request.StartMinute, request.EndMinute));
            Output.Require(IsHousekeepingCycle(projected), "HOUSEKEEPING_CYCLE_REQUIRED");
        }
    }
}
