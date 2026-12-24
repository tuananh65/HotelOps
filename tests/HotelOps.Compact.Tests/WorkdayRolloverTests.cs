using System.Text.Json;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private static WorkdayService RolloverSchedule(Fixture f) => new(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock,
        new ShiftExpiryService(f.Db, f.Atomic, f.Clock, f.Supplies), f.Supplies);

    [V3DatabaseFact]
    public async Task RolloverStartsAllFourEligibleHousekeepersOnlyWhenNextShiftIsDue()
    {
        await using var f = await Open();
        var day = new DateOnly(2027, 1, 18);
        var start = ShiftExpiryService.Boundary(day, 480, "Asia/Ho_Chi_Minh");
        f.Clock = new Clock(start.AddMinutes(-1));
        var manager = await f.Login("OPERATION_MANAGER");
        var shift = await (from s in f.Db.WorkdayShifts join r in f.Db.Roles on s.RoleId equals r.RoleId
            where r.Code == "HK_STAFF" && s.IsActive && s.BranchId == f.Branch && s.StartMinute == 480
            select s).SingleAsync(Ct);
        var pairs = (await HousekeepingFloorPairs.Load(f.Db, f.Branch, Ct)).ToArray();
        var schedule = RolloverSchedule(f);
        var users = (await schedule.BatchCandidates(shift.ShiftId, [day], Ct)).Users.Select(u => u.UserId).ToArray();
        var available = await f.Db.Users.Where(u => users.Contains(u.UserId) &&
            !f.Db.WorkdayAssignments.Any(a => a.UserId == u.UserId && a.Status == "WORKING") &&
            !f.Db.WorkAssignments.Any(a => a.AssigneeUserId == u.UserId && a.AssignmentStatus == "ACTIVE"))
            .OrderBy(u => u.UserId).Take(4).Select(u => u.UserId).ToArrayAsync(Ct);
        Assert.Equal(4, available.Length);
        WorkdayAssignment Duty(int index, DateOnly date) => new()
        {
            UserId = available[index], ShiftId = shift.ShiftId, WorkDate = date,
            FirstFloorLocationId = pairs[index].FirstFloorLocationId, SecondFloorLocationId = pairs[index].SecondFloorLocationId,
            CreatedAt = start.AddDays(-10), CreatedBy = manager
        };
        var previous = Enumerable.Range(0, 3).Select(i => Duty(i, day.AddDays(-8))).ToArray();
        foreach (var old in previous)
        {
            old.Status = "WORKING";
            old.StartedAt = start.AddDays(-8);
        }
        var current = Enumerable.Range(0, 4).Select(i => Duty(i, day)).ToArray();
        var future = Duty(0, day.AddDays(1));
        f.Db.WorkdayAssignments.AddRange(previous.Concat(current).Append(future));
        await f.Db.SaveChangesAsync(Ct);
        var empty = new StaffSupplyAllocation { BranchId = f.Branch, UserId = previous[0].UserId,
            AssignmentId = previous[0].AssignmentId, CreatedAt = start.AddDays(-8), Status = "OPEN" };
        f.Db.StaffSupplyAllocations.Add(empty);
        await f.Db.SaveChangesAsync(Ct);
        await schedule.Week(f.Branch, day, Ct);
        Assert.All(previous, a => Assert.Equal("WORKING", a.Status));
        Assert.All(current, a => Assert.Equal("PLANNED", a.Status));
        Assert.Equal("OPEN", empty.Status);

        var now = start.AddMinutes(7);
        f.Clock = new Clock(now);
        schedule = RolloverSchedule(f);
        await schedule.Week(f.Branch, day, Ct);
        await schedule.Week(f.Branch, day, Ct);
        Assert.Equal("CLOSED", empty.Status);
        Assert.Equal("PLANNED", future.Status);
        foreach (var old in previous)
        {
            Assert.Equal("ENDED", old.Status);
            Assert.Equal(start.AddDays(-8).AddHours(8), old.EndedAt);
            Assert.Equal(1, await f.Db.AuditLogs.CountAsync(a => a.EntityType == "Workday" &&
                a.Action == "AUTO_END" && a.EntityKey == old.AssignmentId.ToString() && a.ActorUserId == null, Ct));
        }
        foreach (var duty in current)
        {
            Assert.Equal("WORKING", duty.Status);
            Assert.Equal(now, duty.StartedAt);
            Assert.True(await ShiftCommandAccess.CanOperate(f.Db, duty.UserId, f.Branch, now, Ct));
            Assert.Equal(1, await f.Db.AuditLogs.CountAsync(a => a.EntityType == "Workday" &&
                a.Action == "AUTO_START" && a.EntityKey == duty.AssignmentId.ToString(), Ct));
        }
    }

    [V3DatabaseFact]
    public async Task RolloverWaitsForOutstandingReturnEvenWhenReusablePositionIsEmpty()
    {
        await using var f = await Open();
        var user = await ManualShift(f);
        var (issue, line) = await ManualIssue(f, 1, true);
        await f.Login("HK_STAFF");
        await f.Supplies.Receive(issue.DocumentId, new(Guid.NewGuid(), [new(line.LineId, 1)]), Ct);
        var position = await f.Db.ReusablePositions.SingleAsync(p => p.BranchId == f.Branch &&
            p.UserId == user && p.ItemId == line.ItemId && p.Status == "STAFF_HOLDING", Ct);
        async Task<long> Request()
        {
            var result = await f.Supplies.RequestReturn(new(Guid.NewGuid(), 0, 1, "GOOD",
                "Trả dụng cụ", position.PositionId, f.Warehouse), Ct);
            return JsonSerializer.SerializeToElement(result).GetProperty("returnId").GetInt64();
        }
        var first = await Request();
        var duplicate = await Request();
        Assert.NotEqual(first, duplicate);
        await f.Login("STOREKEEPER");
        await f.Supplies.ConfirmReturn(first, new(Guid.NewGuid(), 1, "GOOD"), Ct);
        Assert.Equal(0, position.Quantity);

        var old = await f.Db.WorkdayAssignments.SingleAsync(a => a.UserId == user && a.Status == "WORKING", Ct);
        var next = await DispatchRegressionFixture.WithFloorDuty(f.Db, new WorkdayAssignment
        {
            UserId = user, ShiftId = old.ShiftId, WorkDate = new DateOnly(2027, 1, 18),
            CreatedAt = old.StartedAt!.Value, CreatedBy = user
        });
        f.Db.WorkdayAssignments.Add(next);
        await f.Db.SaveChangesAsync(Ct);
        f.Clock = new Clock(ShiftExpiryService.Boundary(next.WorkDate, 5, "Asia/Ho_Chi_Minh"));
        await f.Login("OPERATION_MANAGER");
        var data = JsonSerializer.SerializeToElement(await RolloverSchedule(f).Week(f.Branch, next.WorkDate, Ct), JsonSerializerOptions.Web);
        var block = data.GetProperty("startBlocks").GetProperty(next.AssignmentId.ToString());
        Assert.Equal("SUPPLIES_OPEN", block.GetProperty("code").GetString());
        Assert.Equal("WORKING", old.Status);
        Assert.Equal("PLANNED", next.Status);
    }

    [V3DatabaseFact]
    public async Task RolloverReportsUnfinishedCleaningAndHeldStockWithoutReturningIt()
    {
        await using var f = await Open();
        var user = await ManualShift(f);
        var balance = await ReceiveFive(f);
        var cleaning = await ManualCleaning(f, user);
        var old = await f.Db.WorkdayAssignments.SingleAsync(a => a.UserId == user && a.Status == "WORKING", Ct);
        var next = await DispatchRegressionFixture.WithFloorDuty(f.Db, new WorkdayAssignment
        {
            UserId = user, ShiftId = old.ShiftId, WorkDate = new DateOnly(2027, 1, 18),
            CreatedAt = old.StartedAt!.Value, CreatedBy = user
        });
        f.Db.WorkdayAssignments.Add(next);
        await f.Db.SaveChangesAsync(Ct);
        var movements = await f.Db.StockMovements.CountAsync(Ct);
        f.Clock = new Clock(ShiftExpiryService.Boundary(next.WorkDate, 5, "Asia/Ho_Chi_Minh"));
        await f.Login("OPERATION_MANAGER");
        var schedule = RolloverSchedule(f);
        async Task<string?> Reason()
        {
            var data = JsonSerializer.SerializeToElement(await schedule.Week(f.Branch, next.WorkDate, Ct), JsonSerializerOptions.Web);
            var block = data.GetProperty("startBlocks").GetProperty(next.AssignmentId.ToString());
            Assert.Equal(old.WorkDate, block.GetProperty("workDate").Deserialize<DateOnly>());
            return block.GetProperty("code").GetString();
        }
        Assert.Equal("WORK_AND_SUPPLIES", await Reason());
        cleaning.Status = "PENDING_INSPECTION";
        cleaning.CompletedAt = f.Clock.GetUtcNow().UtcDateTime;
        await f.Db.SaveChangesAsync(Ct);
        Assert.Equal("SUPPLIES_OPEN", await Reason());
        Assert.Equal("WORKING", old.Status);
        Assert.Null(old.EndedAt);
        Assert.Equal("PLANNED", next.Status);
        Assert.Null(next.StartedAt);
        Assert.Equal(5, SupplyMath.Remaining(balance));
        Assert.Equal(movements, await f.Db.StockMovements.CountAsync(Ct));
    }
}
