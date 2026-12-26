using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkdayService
{
    public async Task<object> FloorPairs(long branch, CancellationToken ct)
    {
        await access.Require("SHIFT_MANAGE", branch, ct: ct);
        try { return new { floorPairs = await HousekeepingFloorPairs.Load(db, branch, ct), unavailableReason = (string?)null }; }
        catch (ApiException ex) when (ex.Code is "HOUSEKEEPING_FLOORS_UNAVAILABLE" or "HOUSEKEEPING_FLOOR_ORDER_INVALID")
        { return new { floorPairs = Array.Empty<HousekeepingFloorPairDto>(), unavailableReason = ex.Message }; }
    }

    public sealed record ShiftBooking(DateOnly WorkDate, long? FirstFloorLocationId, long? SecondFloorLocationId);

    private Task<ShiftBooking[]> ShiftBookings(long shiftId, DateOnly[] dates, CancellationToken ct) =>
        db.WorkdayAssignments.AsNoTracking()
            .Where(a => a.ShiftId == shiftId && dates.Contains(a.WorkDate) && a.Status != "CANCELLED")
            .Select(a => new ShiftBooking(a.WorkDate, a.FirstFloorLocationId, a.SecondFloorLocationId))
            .ToArrayAsync(ct);

    public static HousekeepingFloorPairDto[] AvailableFloorPairs(HousekeepingFloorPairDto[] pairs, ShiftBooking[] bookings)
    {
        // The query contains only the requested dates. A booking on any one of them excludes the pair.
        var occupied = bookings.Select(b => (b.FirstFloorLocationId, b.SecondFloorLocationId)).ToHashSet();
        return pairs.Where(p => !occupied.Contains((p.FirstFloorLocationId, p.SecondFloorLocationId))).ToArray();
    }

    private static bool RequiresFloorPair(string roleCode) => roleCode is "HK_STAFF" or "MAINTENANCE_STAFF";

    private Task<string> ShiftRoleCode(WorkdayShift shift, CancellationToken ct) =>
        db.Roles.AsNoTracking().Where(r => r.RoleId == shift.RoleId).Select(r => r.Code).SingleAsync(ct);

    private async Task<Dictionary<(long UserId, DateOnly WorkDate), WorkdayFloorAssignmentDto>> FloorSelection(
        WorkdayShift shift, long[] users, DateOnly[] dates, WorkdayFloorAssignmentDto[]? entries,
        ShiftBooking[] bookings, CancellationToken ct, IReadOnlySet<(long UserId, DateOnly WorkDate)>? skipped = null)
    {
        var roleCode = await ShiftRoleCode(shift, ct);
        if (roleCode == "HK_STAFF")
        {
            var cycle = await db.WorkdayShifts.AsNoTracking().Where(s => s.BranchId == shift.BranchId
                && s.DepartmentId == shift.DepartmentId && s.RoleId == shift.RoleId && s.IsActive).ToArrayAsync(ct);
            Output.Require(IsHousekeepingCycle(cycle.Select(s => (s.StartMinute, s.EndMinute))),
                "HOUSEKEEPING_CYCLE_REQUIRED", 400);
        }
        var requiresFloorPair = RequiresFloorPair(roleCode);
        var pairs = requiresFloorPair ? await HousekeepingFloorPairs.Load(db, shift.BranchId, ct) : [];
        return ValidateFloorSelection(requiresFloorPair, users, dates, entries, pairs, bookings, skipped);
    }

    public static Dictionary<(long UserId, DateOnly WorkDate), WorkdayFloorAssignmentDto> ValidateFloorSelection(
        bool housekeeping, long[] users, DateOnly[] dates, WorkdayFloorAssignmentDto[]? entries,
        HousekeepingFloorPairDto[] pairs, ShiftBooking[]? bookings = null,
        IReadOnlySet<(long UserId, DateOnly WorkDate)>? skipped = null)
    {
        var selection = entries ?? [];
        Output.Require(housekeeping || selection.Length == 0, "FLOOR_ASSIGNMENTS_HOUSEKEEPING_ONLY", 400);
        var result = new Dictionary<(long UserId, DateOnly WorkDate), WorkdayFloorAssignmentDto>();
        var occupied = bookings?.ToHashSet() ?? [];
        foreach (var entry in selection)
        {
            Output.Require(entry != null && users.Contains(entry.UserId) && dates.Contains(entry.WorkDate), "FLOOR_ASSIGNMENT_OUT_OF_SELECTION", 400);
            if (skipped?.Contains((entry!.UserId, entry.WorkDate)) == true) continue;
            Output.Require(result.TryAdd((entry!.UserId, entry.WorkDate), entry), "FLOOR_ASSIGNMENT_DUPLICATE", 400);
            HousekeepingFloorPairs.RequirePair(pairs, entry.FirstFloorLocationId, entry.SecondFloorLocationId);
            Output.Require(occupied.Add(new(entry.WorkDate, entry.FirstFloorLocationId, entry.SecondFloorLocationId)),
                "HOUSEKEEPING_FLOOR_PAIR_OCCUPIED", 409);
        }
        Output.Require(!housekeeping || result.Count == users.Length * dates.Length - (skipped?.Count ?? 0),
            "HOUSEKEEPING_FLOOR_ASSIGNMENTS_REQUIRED", 400);
        return result;
    }

    private async Task ValidateHousekeepingDefinition(long? id, SaveWorkdayShiftRequest request, CancellationToken ct)
    {
        var housekeeping = await db.Roles.AnyAsync(r => r.RoleId == request.RoleId && r.Code == "HK_STAFF", ct);
        if (!housekeeping)
        {
            Output.Require(request.PreviousShiftId == null, "PREVIOUS_SHIFT_HOUSEKEEPING_ONLY", 400);
            return;
        }
        if (!request.IsActive) return;
        var unchanged = id != null && await db.WorkdayShifts.AsNoTracking().AnyAsync(s => s.ShiftId == id
            && s.IsActive && s.BranchId == request.BranchId && s.DepartmentId == request.DepartmentId && s.RoleId == request.RoleId
            && s.StartMinute == request.StartMinute && s.EndMinute == request.EndMinute, ct);
        Output.Require(unchanged, "HOUSEKEEPING_CYCLE_REQUIRED");
    }
}
