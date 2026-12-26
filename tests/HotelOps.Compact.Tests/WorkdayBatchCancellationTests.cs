using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class WorkdayBatchCancellationTests
{
    private static WorkdayAssignmentVersion Item(long id) => new(id, Convert.ToBase64String(BitConverter.GetBytes(id)));

    [Fact]
    public void CancellationAcceptsOneCharacterReasonAndNormalizesOrderForRetry()
    {
        var request = new CancelAssignmentsRequest(1, "  Đ  ", Guid.NewGuid(), [Item(8), Item(2)]);
        var batch = WorkdayService.ValidateCancellation(request);
        Assert.Equal("Đ", batch.Reason);
        Assert.Equal(new[] { Item(2), Item(8) }, batch.Assignments);
        Assert.Equal(request.OperationKey, batch.OperationKey);
    }

    [Fact]
    public void CancellationRejectsInvalidScopeReasonKeyAndSelection()
    {
        var request = new CancelAssignmentsRequest(1, "Hủy", Guid.NewGuid(), [Item(1)]);
        static void Invalid(CancelAssignmentsRequest input, string code)
        {
            var error = Assert.Throws<ApiException>(() => WorkdayService.ValidateCancellation(input));
            Assert.Equal(400, error.Status);
            Assert.Equal(code, error.Code);
        }

        Invalid(request with { BranchId = 0 }, "BRANCH_REQUIRED");
        Invalid(request with { OperationKey = Guid.Empty }, "OPERATION_KEY_REQUIRED");
        Invalid(request with { Reason = "   " }, "REASON_REQUIRES_10_TO_2000_CHARACTERS");
        Invalid(request with { Reason = new string('x', 2001) }, "REASON_REQUIRES_10_TO_2000_CHARACTERS");
        Invalid(request with { Assignments = null! }, "SHIFT_ASSIGNMENTS_REQUIRED");
        Invalid(request with { Assignments = [] }, "SHIFT_ASSIGNMENTS_REQUIRED");
        Invalid(request with { Assignments = [null!] }, "SHIFT_ASSIGNMENTS_REQUIRED");
        Invalid(request with { Assignments = [Item(0)] }, "SHIFT_ASSIGNMENTS_REQUIRED");
        Invalid(request with { Assignments = [Item(1), Item(1)] }, "SHIFT_ASSIGNMENTS_REQUIRED");
        var month = Enumerable.Range(1, 3100).Select(id => Item(id)).ToArray();
        Assert.Equal(3100, WorkdayService.ValidateCancellation(request with { Assignments = month }).Assignments.Length);
        Invalid(request with { Assignments = [.. month, Item(3101)] }, "SHIFT_ASSIGNMENTS_REQUIRED");
    }

    [Theory]
    [InlineData("WORKING", 409, "ONLY_PLANNED_SHIFT_CAN_CANCEL")]
    [InlineData("ENDED", 409, "ONLY_PLANNED_SHIFT_CAN_CANCEL")]
    [InlineData("CANCELLED", 409, "ONLY_PLANNED_SHIFT_CAN_CANCEL")]
    [InlineData("missing", 404, "SHIFT_ASSIGNMENT_NOT_FOUND")]
    [InlineData("malformed", 400, "INVALID_ROW_VERSION")]
    [InlineData("stale", 409, "STALE_ROW_VERSION")]
    public void InvalidSecondRowKeepsFirstRowPlanned(string scenario, int status, string code)
    {
        var first = new WorkdayAssignment { AssignmentId = 1, RowVersion = BitConverter.GetBytes(1L) };
        var second = new WorkdayAssignment { AssignmentId = 2, RowVersion = BitConverter.GetBytes(2L) };
        var rows = new Dictionary<long, WorkdayAssignment> { [1] = first, [2] = second };
        var item = Item(2);
        switch (scenario)
        {
            case "missing": rows.Remove(2); break;
            case "malformed": item = item with { RowVersion = "?" }; break;
            case "stale": second.RowVersion = BitConverter.GetBytes(3L); break;
            default: second.Status = scenario; break;
        }

        var error = Assert.Throws<ApiException>(() => WorkdayService.ValidateCancellationSnapshot([Item(1), item], rows));
        Assert.Equal(status, error.Status);
        Assert.Equal(code, error.Code);
        Assert.Equal("PLANNED", first.Status);
    }
}

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task BatchCancellationRequiresManagementRightsAndScopesAssignmentsToTheSelectedBranch()
    {
        await using var f = await Open();
        var (service, shift) = await MaintenanceSchedule(f);
        var other = new Branch
        {
            Code = "CAN" + Guid.NewGuid().ToString("N")[..16], Name = "Other branch", Timezone = "UTC", IsActive = true
        };
        f.Db.Branches.Add(other);
        await f.Db.SaveChangesAsync(Ct);
        var department = new Department { BranchId = other.BranchId, Code = "MT", Name = "Maintenance", IsActive = true };
        f.Db.Departments.Add(department);
        await f.Db.SaveChangesAsync(Ct);
        var otherShift = new WorkdayShift
        {
            BranchId = other.BranchId, DepartmentId = department.DepartmentId, RoleId = shift.RoleId,
            Name = shift.Name, StartMinute = shift.StartMinute, EndMinute = shift.EndMinute, Capacity = 1, IsActive = true
        };
        f.Db.WorkdayShifts.Add(otherShift);
        await f.Db.SaveChangesAsync(Ct);
        var day = new DateOnly(2027, 1, 18);
        var employee = (await service.BatchCandidates(shift.ShiftId, [day], Ct)).Users.First();
        var row = new WorkdayAssignment
        {
            ShiftId = otherShift.ShiftId, UserId = employee.UserId, WorkDate = day,
            FirstFloorLocationId = await AddSchedulingFloor(f, other.BranchId),
            CreatedBy = f.Actor.Id, CreatedAt = f.Clock.GetUtcNow().UtcDateTime
        };
        f.Db.WorkdayAssignments.Add(row);
        await f.Db.SaveChangesAsync(Ct);
        var request = new CancelAssignmentsRequest(other.BranchId, "Đổi lịch", Guid.NewGuid(),
            [new(row.AssignmentId, Convert.ToBase64String(row.RowVersion))]);

        var denied = await Assert.ThrowsAsync<ApiException>(() => service.CancelBatch(request, Ct));
        Assert.Equal(403, denied.Status);
        var outsideScope = await Assert.ThrowsAsync<ApiException>(() =>
            service.CancelBatch(request with { BranchId = f.Branch }, Ct));
        Assert.Equal(404, outsideScope.Status);
        Assert.Equal("PLANNED", row.Status);
        Assert.False(f.Db.ChangeTracker.HasChanges());
    }

    [V3DatabaseFact]
    public async Task BatchCancellationChecksWholeSelectionAndReplaysOnlyTheSameOperation()
    {
        await using var f = await Open();
        var (service, shift) = await MaintenanceSchedule(f);
        var day = new DateOnly(2027, 1, 14);
        var dates = new[] { day, day.AddDays(1), day.AddDays(2) };
        var candidates = await service.BatchCandidates(shift.ShiftId, dates, Ct);
        var employee = candidates.Users.First();
        var pair = candidates.FloorPairs!.First();
        var rows = dates.Select(date => new WorkdayAssignment
        {
            ShiftId = shift.ShiftId, WorkDate = date, UserId = employee.UserId,
            FirstFloorLocationId = pair.FirstFloorLocationId, SecondFloorLocationId = pair.SecondFloorLocationId,
            CreatedBy = f.Actor.Id, CreatedAt = f.Clock.GetUtcNow().UtcDateTime
        }).ToArray();
        f.Db.WorkdayAssignments.AddRange(rows);
        await f.Db.SaveChangesAsync(Ct);
        var selected = rows.Take(2).Select(row =>
            new WorkdayAssignmentVersion(row.AssignmentId, Convert.ToBase64String(row.RowVersion))).ToArray();
        var request = new CancelAssignmentsRequest(f.Branch, "  Đổi lịch  ", Guid.NewGuid(), selected);
        var stale = selected[1] with { RowVersion = selected[0].RowVersion };
        var error = await Assert.ThrowsAsync<ApiException>(() =>
            service.CancelBatch(request with { Assignments = [selected[0], stale] }, Ct));
        Assert.Equal("STALE_ROW_VERSION", error.Code);
        Assert.All(rows, row => Assert.Equal("PLANNED", row.Status));
        Assert.False(f.Db.ChangeTracker.HasChanges());

        var result = await service.CancelBatch(request, Ct);
        Assert.Equal(2, result.Count);
        var retry = await service.CancelBatch(request with { Assignments = [selected[1], selected[0]] }, Ct);
        Assert.Equal(result, retry);
        var reused = await Assert.ThrowsAsync<ApiException>(() =>
            service.CancelBatch(request with { Assignments = [selected[0]] }, Ct));
        Assert.Equal("OPERATION_KEY_REUSED", reused.Code);
        var changedReason = await Assert.ThrowsAsync<ApiException>(() =>
            service.CancelBatch(request with { Reason = "Khác" }, Ct));
        Assert.Equal("OPERATION_KEY_REUSED", changedReason.Code);

        var ids = rows.Select(row => row.AssignmentId).ToArray();
        var states = await f.Db.WorkdayAssignments.AsNoTracking().Where(a => ids.Contains(a.AssignmentId))
            .OrderBy(a => a.WorkDate).Select(a => a.Status).ToArrayAsync(Ct);
        Assert.Equal(new[] { "CANCELLED", "CANCELLED", "PLANNED" }, states);
        var events = await f.Db.WorkdayEvents.AsNoTracking().Where(e => ids.Contains(e.AssignmentId)).ToArrayAsync(Ct);
        Assert.Equal(2, events.Length);
        Assert.All(events, e =>
        {
            Assert.Equal("CANCEL", e.Action);
            Assert.Equal("Đổi lịch", e.Reason);
            Assert.Equal(f.Actor.Id, e.ActorUserId);
        });
        var keys = events.Select(e => e.OperationKey).Distinct().ToArray();
        Assert.Equal(2, keys.Length);
        Assert.Contains(request.OperationKey, keys);
        Assert.Equal(2, await f.Db.AuditLogs.CountAsync(a => keys.Contains(a.OperationKey)
            && a.ActorUserId == f.Actor.Id && a.BranchId == f.Branch && a.EntityType == "Workday" && a.Action == "CANCEL", Ct));
    }
}
