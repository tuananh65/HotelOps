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

    private async Task<Dictionary<(long UserId, DateOnly WorkDate), WorkdayFloorAssignmentDto>> FloorSelection(
        WorkdayShift shift, long[] users, DateOnly[] dates, WorkdayFloorAssignmentDto[]? entries, CancellationToken ct)
    {
        var housekeeping = await db.Roles.AnyAsync(r => r.RoleId == shift.RoleId && r.Code == "HK_STAFF", ct);
        if (housekeeping)
        {
            // Existing attendance keeps its original hours. New duty cannot reuse a
            // legacy successive template that does not implement the agreed overlap.
            var earlier = await db.WorkdayShifts.AsNoTracking().Where(s => s.ShiftId != shift.ShiftId
                && s.BranchId == shift.BranchId && s.DepartmentId == shift.DepartmentId && s.RoleId == shift.RoleId
                && s.IsActive && s.StartMinute < shift.StartMinute).ToArrayAsync(ct);
            Output.Require(earlier.Length == 0 || earlier.Any(s => shift.StartMinute == s.EndMinute - 60 && shift.EndMinute > s.EndMinute),
                "HOUSEKEEPING_SHIFT_OVERLAP_60_REQUIRED", 400);
        }
        var pairs = housekeeping ? await HousekeepingFloorPairs.Load(db, shift.BranchId, ct) : [];
        return ValidateFloorSelection(housekeeping, users, dates, entries, pairs);
    }

    public static Dictionary<(long UserId, DateOnly WorkDate), WorkdayFloorAssignmentDto> ValidateFloorSelection(
        bool housekeeping, long[] users, DateOnly[] dates, WorkdayFloorAssignmentDto[]? entries, HousekeepingFloorPairDto[] pairs)
    {
        var selection = entries ?? [];
        Output.Require(housekeeping || selection.Length == 0, "FLOOR_ASSIGNMENTS_HOUSEKEEPING_ONLY", 400);
        Output.Require(!housekeeping || selection.Length == users.Length * dates.Length, "HOUSEKEEPING_FLOOR_ASSIGNMENTS_REQUIRED", 400);
        var result = new Dictionary<(long UserId, DateOnly WorkDate), WorkdayFloorAssignmentDto>();
        foreach (var entry in selection)
        {
            Output.Require(entry != null && users.Contains(entry.UserId) && dates.Contains(entry.WorkDate), "FLOOR_ASSIGNMENT_OUT_OF_SELECTION", 400);
            Output.Require(result.TryAdd((entry!.UserId, entry.WorkDate), entry), "FLOOR_ASSIGNMENT_DUPLICATE", 400);
            HousekeepingFloorPairs.RequirePair(pairs, entry.FirstFloorLocationId, entry.SecondFloorLocationId);
        }
        return result;
    }

    public static void ValidateSuccessiveHousekeepingShift(WorkdayShift previous, long branch, long department, long role, int start, int end)
    {
        Output.Require(previous.IsActive && previous.BranchId == branch && previous.DepartmentId == department && previous.RoleId == role,
            "HOUSEKEEPING_PREVIOUS_SHIFT_INVALID", 400);
        Output.Require(start == previous.EndMinute - 60 && start > previous.StartMinute && end > previous.EndMinute,
            "HOUSEKEEPING_SHIFT_OVERLAP_60_REQUIRED", 400);
    }

    private async Task ValidateHousekeepingDefinition(long? id, SaveWorkdayShiftRequest request, bool hasHistory, CancellationToken ct)
    {
        var housekeeping = await db.Roles.AnyAsync(r => r.RoleId == request.RoleId && r.Code == "HK_STAFF", ct);
        if (!housekeeping)
        {
            Output.Require(request.PreviousShiftId == null, "PREVIOUS_SHIFT_HOUSEKEEPING_ONLY", 400);
            return;
        }
        // Historical hours remain immutable, and metadata/deactivation edits cannot reinterpret them.
        if (hasHistory || !request.IsActive) return;
        if (request.PreviousShiftId is long previousId)
        {
            Output.Require(previousId != id, "HOUSEKEEPING_PREVIOUS_SHIFT_INVALID", 400);
            var previous = await db.WorkdayShifts.AsNoTracking().SingleOrDefaultAsync(s => s.ShiftId == previousId, ct)
                ?? throw new ApiException(400, "HOUSEKEEPING_PREVIOUS_SHIFT_INVALID");
            ValidateSuccessiveHousekeepingShift(previous, request.BranchId, request.DepartmentId, request.RoleId, request.StartMinute, request.EndMinute);
        }
        else
        {
            Output.Require(!await db.WorkdayShifts.AnyAsync(s => s.ShiftId != id && s.BranchId == request.BranchId
                && s.DepartmentId == request.DepartmentId && s.RoleId == request.RoleId && s.IsActive
                && s.StartMinute < request.StartMinute, ct), "HOUSEKEEPING_PREVIOUS_SHIFT_REQUIRED", 400);
        }
    }
}
