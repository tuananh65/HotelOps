using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

internal static class DispatchRegressionFixture
{
    internal static async Task<WorkdayShift> CreateHousekeepingSuccessor(HotelOpsCompactDbContext db,
        WorkdayShift legacyTemplate, CancellationToken ct = default)
    {
        Assert.NotNull(db.Database.CurrentTransaction);
        return await db.WorkdayShifts.SingleAsync(s => s.BranchId == legacyTemplate.BranchId
            && s.DepartmentId == legacyTemplate.DepartmentId && s.RoleId == legacyTemplate.RoleId && s.IsActive
            && s.StartMinute == legacyTemplate.StartMinute && s.EndMinute == s.StartMinute + 480, ct);
    }

    // Explicit fixture construction only: never intercept SaveChanges or repair invalid test inputs.
    internal static async Task<WorkdayAssignment> WithFloorDuty(HotelOpsCompactDbContext db, WorkdayAssignment day,
        CancellationToken ct = default)
    {
        var shift = await (from s in db.WorkdayShifts join r in db.Roles on s.RoleId equals r.RoleId
            where s.ShiftId == day.ShiftId select new { s.BranchId, r.Code }).SingleAsync(ct);
        if (shift.Code == "MAINTENANCE_STAFF")
        {
            var used = await db.WorkdayAssignments.Where(a => a.ShiftId == day.ShiftId
                && a.WorkDate == day.WorkDate && a.Status != "CANCELLED")
                .Select(a => a.FirstFloorLocationId).ToArrayAsync(ct);
            var available = (await HousekeepingFloorPairs.Load(db, shift.BranchId, ct))
                .First(p => !used.Contains(p.FirstFloorLocationId));
            day.FirstFloorLocationId = available.FirstFloorLocationId;
            day.SecondFloorLocationId = available.SecondFloorLocationId;
            return day;
        }
        if (shift.Code != "HK_STAFF") return day;
        var room = await db.Rooms.Where(r => r.BranchId == shift.BranchId && r.IsActive)
            .OrderBy(r => r.RoomId).Select(r => r.RoomId).FirstAsync(ct);
        var floor = await HousekeepingFloorPairs.ResolveRoomFloor(db, shift.BranchId, room, ct);
        Assert.NotNull(floor);
        var pair = Assert.Single(await HousekeepingFloorPairs.Load(db, shift.BranchId, ct),
            p => p.FirstFloorLocationId == floor || p.SecondFloorLocationId == floor);
        day.FirstFloorLocationId = pair.FirstFloorLocationId;
        day.SecondFloorLocationId = pair.SecondFloorLocationId;
        return day;
    }

    internal static async Task<WorkAssignment> WithCleaningProvenance(HotelOpsCompactDbContext db,
        WorkAssignment assignment, CancellationToken ct = default)
    {
        var work = await db.WorkItems.SingleAsync(w => w.WorkId == assignment.WorkId, ct);
        Assert.Contains(work.Kind, new[] { "CLEANING", "REWORK" });
        Assert.NotNull(work.RoomId);
        var day = await (from d in db.WorkdayAssignments join s in db.WorkdayShifts on d.ShiftId equals s.ShiftId
            join r in db.Roles on s.RoleId equals r.RoleId
            where d.UserId == assignment.AssigneeUserId && d.Status == "WORKING" && s.IsActive
                && s.BranchId == assignment.BranchId && r.Code == "HK_STAFF" && d.FirstFloorLocationId != null
            select d).SingleAsync(ct);
        var floor = await HousekeepingFloorPairs.ResolveRoomFloor(db, assignment.BranchId, work.RoomId.Value, ct);
        Assert.NotNull(floor);
        Assert.True(floor == day.FirstFloorLocationId || floor == day.SecondFloorLocationId,
            "Regression cleaning must use a room within its explicitly selected duty pair.");
        assignment.WorkdayAssignmentId = day.AssignmentId;
        assignment.IsCrossFloorSupport = false;
        return assignment;
    }
}
