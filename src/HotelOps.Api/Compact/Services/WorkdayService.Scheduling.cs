using System.Security.Cryptography;
using System.Text;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkdayService
{
    // This filters the role of a new shift, not the operator's management grants or other roles held by its assignee.
    private static IQueryable<Role> ShiftTargetRoles(IQueryable<Role> roles) =>
        roles.Where(r => r.IsActive && r.Code != "OPERATION_MANAGER");

    private sealed record DepartmentRole(long DepartmentId, long RoleId);
    private IQueryable<DepartmentRole> DepartmentRoles(long branch)
    {
        var now = Now;
        return from m in db.Memberships.AsNoTracking()
               join u in db.Users on m.UserId equals u.UserId
               join ur in db.UserRoles on u.UserId equals ur.UserId
               join r in ShiftTargetRoles(db.Roles) on ur.RoleId equals r.RoleId
               where m.BranchId == branch && m.DepartmentId != null && m.Kind == "EMPLOYMENT"
                   && m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now)
                   && u.AccountStatus == "ACTIVE" && u.EmploymentStatus == "ACTIVE" && u.DeletedAt == null
                   && ur.BranchId == branch && ur.AssignedAt <= now && ur.RevokedAt == null && (ur.ExpiresAt == null || ur.ExpiresAt > now)
                   && db.RolePermissions.Any(g => g.RoleId == r.RoleId
                       && (g.DataScope == "ALL" || g.DataScope == "BRANCH" || g.DataScope == "OWN")
                       && db.Permissions.Any(p => p.PermissionId == g.PermissionId && p.IsActive && p.Code == "ATTENDANCE_RECORD"))
               select new DepartmentRole(m.DepartmentId.GetValueOrDefault(), r.RoleId);
    }
    public static DateOnly[] SchedulingDates(DateOnly[]? dates, DateOnly today)
    {
        Output.Require(dates is { Length: > 0 and <= 31 }, "SHIFT_DATES_REQUIRED", 400);
        var result = dates!.Distinct().Order().ToArray();
        Output.Require(result.Length == dates!.Length, "SHIFT_DUPLICATE_DATES", 400);
        Output.Require(result[0] >= today && result[^1] <= today.AddDays(366), "SHIFT_DATE_OUT_OF_RANGE", 400);
        Output.Require(result.All(d => d.Year == result[0].Year && d.Month == result[0].Month)
            || result.All(d => WeekStart(d) == WeekStart(result[0])), "SHIFT_ONE_MONTH_OR_WEEK_REQUIRED", 400);
        return result;
    }

    public async Task<WorkdayCandidatesDto> BatchCandidates(long shiftId, DateOnly[] dates, CancellationToken ct)
    {
        var shift = await db.WorkdayShifts.AsNoTracking().SingleOrDefaultAsync(s => s.ShiftId == shiftId, ct)
            ?? throw new ApiException(404, "SHIFT_NOT_FOUND");
        await access.Require("SHIFT_MANAGE", shift.BranchId, ct: ct);
        var workDates = SchedulingDates(dates, await Today(shift.BranchId, ct));
        Output.Require(shift.IsActive, "SHIFT_INACTIVE");
        await RequireShiftNotEnded(shift, workDates, ct);
        var bookings = await ShiftBookings(shift.ShiftId, workDates, ct);
        var candidates = await EligibleCandidates(shift, workDates, bookings, ct);
        if (!RequiresFloorPair(await ShiftRoleCode(shift, ct)))
            return candidates;
        var pairs = await HousekeepingFloorPairs.Load(db, shift.BranchId, ct);
        return candidates with
        {
            FloorPairs = AvailableFloorPairs(pairs, bookings),
            Users = candidates.Users.Select(user => user.SkippedDates is { Length: > 0 } skipped
                ? user with { FloorPairs = AvailableFloorPairs(pairs, bookings.Where(b => !skipped.Contains(b.WorkDate)).ToArray()) }
                : user).ToArray()
        };
    }

    private async Task<WorkdayCandidatesDto> EligibleCandidates(WorkdayShift shift, DateOnly[] workDates,
        ShiftBooking[] bookings, CancellationToken ct)
    {
        WorkdayCandidateDto[]? users = null;
        var slots = new List<WorkdaySlotDto>();
        var conflicts = new List<WorkdayConflictDto>();
        var overlaps = new Dictionary<long, List<DateOnly>>();
        var bookedByDate = bookings.ToLookup(b => b.WorkDate);
        foreach (var date in workDates)
        {
            var busy = (await OverlappingAssignments(shift, date, ct)).ToLookup(a => a.UserId);
            var staff = await (await EligibleQuery(shift, date, ct))
                .OrderBy(u => u.FullName).Select(u => new WorkdayCandidateDto(u.UserId, u.EmployeeCode, u.FullName)).ToArrayAsync(ct);
            foreach (var candidate in staff)
            {
                if (!busy.Contains(candidate.UserId)) continue;
                if (!overlaps.TryGetValue(candidate.UserId, out var skipped))
                {
                    skipped = [];
                    overlaps.Add(candidate.UserId, skipped);
                }
                skipped.Add(date);
                foreach (var assignment in busy[candidate.UserId])
                {
                    conflicts.Add(assignment.BranchId == shift.BranchId
                        ? new(candidate.FullName, date, assignment.WorkDate, assignment.Name, assignment.StartMinute, assignment.EndMinute)
                        : new(candidate.FullName, date, null, null, null, null));
                }
            }
            // Role and employment must cover the selection. A time overlap only excludes its own date.
            users = users == null ? staff : users.IntersectBy(staff.Select(u => u.UserId), u => u.UserId).ToArray();
            slots.Add(new(date, Math.Max(0, shift.Capacity - bookedByDate[date].Count())));
        }
        var allowed = new List<WorkdayCandidateDto>();
        foreach (var user in users ?? [])
        {
            var skipped = overlaps.GetValueOrDefault(user.UserId);
            if (skipped?.Count == workDates.Length) continue;
            try
            {
                await access.EligibleFor(user.UserId, shift.BranchId, "ATTENDANCE_RECORD", ct);
                allowed.Add(user with { SkippedDates = skipped?.ToArray() });
            }
            catch (ApiException e) when (e.Code is "ASSIGNEE_EXECUTION_PERMISSION_REQUIRED" or "ASSIGNEE_NOT_ACTIVE_IN_BRANCH") { }
        }
        var reviews = await HoursReviews(shift, workDates, allowed.Select(u => u.UserId).ToArray(), ct, overlaps);
        return new(allowed.Select(u => u with { HourWarnings = reviews[u.UserId].Warnings, HoursToken = reviews[u.UserId].Token }).ToArray(), slots.ToArray(), Conflicts: conflicts.ToArray());
    }

    public Task<object> AssignBatch(AssignShiftsRequest request, CancellationToken ct) => atomic.Run(async () =>
    {
        await Lock(ct);
        Output.Key(request.OperationKey);
        var shift = await db.WorkdayShifts.SingleOrDefaultAsync(s => s.ShiftId == request.ShiftId, ct)
            ?? throw new ApiException(404, "SHIFT_NOT_FOUND");
        await access.Require("SHIFT_MANAGE", shift.BranchId, ct: ct);
        Output.Version(shift.RowVersion, request.RowVersion);
        Output.Require(shift.IsActive, "SHIFT_INACTIVE");
        var dates = SchedulingDates(request.WorkDates, await Today(shift.BranchId, ct));
        Output.Require(request.UserIds is { Length: > 0 and <= 100 } && request.UserIds.All(id => id > 0)
            && request.UserIds.Distinct().Count() == request.UserIds.Length, "SHIFT_EMPLOYEES_REQUIRED", 400);
        Output.Require(!await db.WorkdayEvents.AnyAsync(e => e.OperationKey == request.OperationKey, ct), "DUPLICATE_RECORD");
        var bookings = await ShiftBookings(shift.ShiftId, dates, ct);
        await RequireShiftNotEnded(shift, dates, ct);
        var candidates = await EligibleCandidates(shift, dates, bookings, ct);
        var selected = candidates.Users.Where(u => request.UserIds.Contains(u.UserId)).ToDictionary(u => u.UserId);
        Output.Require(selected.Count == request.UserIds.Length, "SHIFT_EMPLOYEE_NOT_ELIGIBLE");
        var skipped = new HashSet<(long UserId, DateOnly WorkDate)>();
        foreach (var user in selected.Values)
        {
            var busy = user.SkippedDates ?? [];
            if (request.ExpectedSkippedDates is { } preview)
                Output.Require(busy.ToHashSet().SetEquals(preview.GetValueOrDefault(user.UserId) ?? []), "SHIFT_CONFLICTS_CHANGED");
            foreach (var date in busy) skipped.Add((user.UserId, date));
        }
        foreach (var slot in candidates.Slots)
        {
            var count = request.UserIds.Count(id => !skipped.Contains((id, slot.WorkDate)));
            Output.Require(count <= slot.Remaining, "SHIFT_CAPACITY_REACHED");
            if (count > 0 && !request.HolidaysAcknowledged)
                Output.Require(!WorkdayCalendar.Markers(slot.WorkDate.Year).Any(m => m.Date == slot.WorkDate),
                    "SHIFT_HOLIDAY_ACKNOWLEDGEMENT_REQUIRED", 400);
        }
        var floors = await FloorSelection(shift, request.UserIds, dates, request.FloorAssignments, bookings, ct, skipped);
        foreach (var user in selected.Values)
            ConfirmHours(new(user.HourWarnings ?? [], user.HoursToken!), request.HoursAcknowledgements?.GetValueOrDefault(user.UserId));
        // Validate the complete selection before adding anything; Atomic + the shared lock also cover single assignment/actions.
        var rows = dates.SelectMany(date => request.UserIds.Order().Where(id => !skipped.Contains((id, date))).Select(id => new WorkdayAssignment
        {
            ShiftId = shift.ShiftId, UserId = id, WorkDate = date, CreatedBy = actor.Id, CreatedAt = Now,
            FirstFloorLocationId = floors.GetValueOrDefault((id, date))?.FirstFloorLocationId,
            SecondFloorLocationId = floors.GetValueOrDefault((id, date))?.SecondFloorLocationId
        })).ToArray();
        db.WorkdayAssignments.AddRange(rows);
        await db.SaveChangesAsync(ct);
        for (var i = 0; i < rows.Length; i++)
        {
            // Existing history has a UNIQUE operation_key per event, so a batch needs deterministic child keys.
            var key = i == 0 ? request.OperationKey : new Guid(SHA256.HashData(Encoding.UTF8.GetBytes(
                $"{request.OperationKey:N}:{rows[i].UserId}:{rows[i].WorkDate:yyyy-MM-dd}"))[..16]);
            var candidate = selected[rows[i].UserId];
            var hours = new WorkdayHoursReview(candidate.HourWarnings ?? [], candidate.HoursToken!);
            Event(rows[i], "ASSIGN", key, HoursReason(hours, rows[i].WorkDate));
            audit.Add("Workday", rows[i].AssignmentId, "ASSIGN", shift.BranchId, null,
                hours.Warnings.Length == 0 ? (object)Output.Record(rows[i]) : new { assignment = Output.Record(rows[i]), hoursOverride = hours.Warnings }, key);
        }
        return (object)new
        {
            count = rows.Length, assignments = rows.Select(Output.Record).ToArray(),
            skipped = skipped.OrderBy(s => s.WorkDate).ThenBy(s => s.UserId)
                .Select(s => new { s.UserId, s.WorkDate, reason = "SHIFT_OVERLAP" }).ToArray()
        };
    }, ct);

    public async Task<object> Configuration(long branch, CancellationToken ct)
    {
        await access.Require("SHIFT_MANAGE", branch, ct: ct);
        var departments = await db.Departments.AsNoTracking().Where(d => d.BranchId == branch && d.IsActive)
            .OrderBy(d => d.Name).Select(d => new { d.DepartmentId, d.Name }).ToArrayAsync(ct);
        var roles = await ShiftTargetRoles(db.Roles.AsNoTracking()).Where(r => db.RolePermissions.Any(g => g.RoleId == r.RoleId
            && (g.DataScope == "ALL" || g.DataScope == "BRANCH" || g.DataScope == "OWN")
            && db.Permissions.Any(p => p.PermissionId == g.PermissionId && p.Code == "ATTENDANCE_RECORD" && p.IsActive)))
            .OrderBy(r => r.Name).Select(r => new { r.RoleId, r.Name, r.Code, roleCode = r.Code, requiresFloorPair = RequiresFloorPair(r.Code) }).ToArrayAsync(ct);
        var departmentRoles = await DepartmentRoles(branch).Distinct().ToArrayAsync(ct);
        var shifts = await (from s in db.WorkdayShifts.AsNoTracking()
                            join d in db.Departments on s.DepartmentId equals d.DepartmentId
                            join r in db.Roles on s.RoleId equals r.RoleId
                            where s.BranchId == branch orderby d.Name, s.Name
                            select new { s.ShiftId, s.DepartmentId, s.RoleId, s.Name, s.StartMinute, s.EndMinute,
                                s.Capacity, s.IsActive, s.RowVersion, department = d.Name, role = r.Name, roleCode = r.Code, requiresFloorPair = RequiresFloorPair(r.Code),
                                hasHistory = db.WorkdayAssignments.Any(a => a.ShiftId == s.ShiftId) }).ToArrayAsync(ct);
        return new { departments, roles, departmentRoles, shifts };
    }

    private static async Task RequireAvailableShiftNames(IQueryable<WorkdayShift> otherShifts,
        IEnumerable<string> requestedNames, CancellationToken ct)
    {
        var names = requestedNames.Select(name => name.Trim().Normalize().ToUpperInvariant()).ToArray();
        Output.Require(!await otherShifts.AsNoTracking().AnyAsync(s =>
            s.IsActive && names.Contains(s.Name.Trim().ToUpper()), ct), "SHIFT_NAME_EXISTS");
    }

    public Task<object> SaveShift(long? id, SaveWorkdayShiftRequest request, CancellationToken ct) => atomic.Run(async () =>
    {
        await Lock(ct);
        await access.Require("SHIFT_MANAGE", request.BranchId, ct: ct);
        Output.Key(request.OperationKey);
        Output.Require(!string.IsNullOrWhiteSpace(request.Name) && request.Name.Trim().Length <= 150, "SHIFT_NAME_REQUIRED", 400);
        var housekeeping = await db.Roles.AnyAsync(r => r.RoleId == request.RoleId && r.Code == "HK_STAFF", ct);
        Output.Require(request.StartMinute is >= 0 and < 1440 && request.EndMinute <= (housekeeping ? request.StartMinute + 1440 : 1440) && request.StartMinute < request.EndMinute
            && request.Capacity is >= 1 and <= 100, "INVALID_SHIFT_DEFINITION", 400);
        var row = id == null ? new WorkdayShift { BranchId = request.BranchId }
            : await db.WorkdayShifts.SingleOrDefaultAsync(s => s.ShiftId == id && s.BranchId == request.BranchId, ct)
                ?? throw new ApiException(404, "SHIFT_NOT_FOUND");
        if (id != null) Output.Version(row.RowVersion, request.RowVersion ?? "");
        await ProtectHousekeepingCycle(id == null ? null : row, request, ct);
        var before = id == null ? null : Output.Record(row);
        var hasHistory = id != null && await db.WorkdayAssignments.AnyAsync(a => a.ShiftId == id, ct);
        Output.Require(!hasHistory || (row.DepartmentId == request.DepartmentId && row.RoleId == request.RoleId
            && row.StartMinute == request.StartMinute && row.EndMinute == request.EndMinute), "SHIFT_HISTORY_DEFINITION_LOCKED");
        await ValidateHousekeepingDefinition(id, request, ct);
        // Allow an existing definition to be deactivated even if its old role/department is already inactive.
        if (id == null || request.IsActive)
        {
            Output.Require(await db.Departments.AnyAsync(d => d.DepartmentId == request.DepartmentId
                && d.BranchId == request.BranchId && d.IsActive, ct), "SHIFT_DEPARTMENT_INVALID", 400);
            Output.Require(await ShiftTargetRoles(db.Roles).AnyAsync(r => r.RoleId == request.RoleId && db.RolePermissions.Any(g =>
                g.RoleId == r.RoleId && (g.DataScope == "ALL" || g.DataScope == "BRANCH" || g.DataScope == "OWN")
                && db.Permissions.Any(p => p.PermissionId == g.PermissionId && p.IsActive && p.Code == "ATTENDANCE_RECORD")), ct),
                "SHIFT_ROLE_INVALID", 400);
            var departmentRoles = await DepartmentRoles(request.BranchId).Distinct().ToArrayAsync(ct);
            Output.Require(departmentRoles.Any(x => x.DepartmentId == request.DepartmentId && x.RoleId == request.RoleId),
                "SHIFT_ROLE_DEPARTMENT_MISMATCH", 400);
        }
        if (id != null && !request.IsActive)
        {
            if (housekeeping) await RequireRetirableShift(row, ct);
            else
            {
                await expiry.CloseExpired(request.BranchId, ct);
                Output.Require(!await db.WorkdayAssignments.AnyAsync(a => a.ShiftId == id
                    && (a.Status == "PLANNED" || a.Status == "WORKING"), ct), "SHIFT_HAS_OPEN_ASSIGNMENTS");
            }
        }
        Output.Require(!await db.WorkdayAssignments.Where(a => a.ShiftId == id && a.Status != "CANCELLED")
            .GroupBy(a => a.WorkDate).AnyAsync(g => g.Count() > request.Capacity, ct), "SHIFT_CAPACITY_BELOW_ASSIGNED");
        Output.Require(!await db.WorkdayShifts.AnyAsync(s => s.ShiftId != id && s.BranchId == request.BranchId
            && s.DepartmentId == request.DepartmentId && s.RoleId == request.RoleId
            && s.StartMinute == request.StartMinute && s.EndMinute == request.EndMinute, ct), "SHIFT_DEFINITION_EXISTS");
        var name = request.Name.Trim().Normalize();
        if (request.IsActive)
            await RequireAvailableShiftNames(db.WorkdayShifts.Where(s => s.BranchId == request.BranchId
                && s.ShiftId != id), [name], ct);
        row.DepartmentId = request.DepartmentId; row.RoleId = request.RoleId; row.Name = name;
        row.StartMinute = request.StartMinute; row.EndMinute = request.EndMinute;
        row.Capacity = request.Capacity; row.IsActive = request.IsActive;
        if (id == null) db.WorkdayShifts.Add(row);
        await db.SaveChangesAsync(ct);
        audit.Add("WorkdayShift", row.ShiftId, id == null ? "CREATE" : "UPDATE", row.BranchId, before, Output.Record(row), request.OperationKey);
        return (object)Output.Record(row);
    }, ct);
}
