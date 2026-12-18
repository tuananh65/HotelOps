using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task CleaningDispatchExplainsExcludedStaffOnlyInTheirFloorMode()
    {
        await using var f = await Open();
        var user = await ManualShift(f);
        var work = await ManualCleaning(f, user);
        var target = await ManualCleaning(f, user, "ASSIGNED");
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var owners = await f.Work.CleaningDispatch(f.Branch, target.RoomId!.Value, 20, Ct, target.WorkId);
        var helpers = await f.Work.CleaningDispatch(f.Branch, target.RoomId.Value, 20, Ct, target.WorkId, support: true);
        Assert.DoesNotContain(owners.Candidates.Concat(helpers.Candidates), c => c.UserId == user);
        var excluded = Assert.Single(owners.ExcludedCandidates.Concat(helpers.ExcludedCandidates), c => c.UserId == user);
        Assert.Equal("CLEANING_ESTIMATE_UNKNOWN", excluded.Code);
        Assert.False(string.IsNullOrWhiteSpace(excluded.FullName));
        Assert.False(string.IsNullOrWhiteSpace(excluded.EmployeeCode));
        Assert.Contains("ước tính", excluded.Message);
        await f.Login("HK_STAFF");
        var denied = await Assert.ThrowsAsync<HotelOps.Api.Compact.Infrastructure.ApiException>(() =>
            f.Work.CleaningDispatch(f.Branch, work.RoomId!.Value, 20, Ct, work.WorkId));
        Assert.Equal(403, denied.Status);
    }

    [V3DatabaseFact]
    public async Task CleaningQueueShowsCurrentReworkUntilSubmittedForInspection()
    {
        await using var f = await Open();
        var user = await ManualShift(f);
        var parent = await ManualCleaning(f, user, "REWORK_REQUIRED");
        var now = f.Clock.GetUtcNow().UtcDateTime;
        var rework = new WorkItem {
            BranchId = f.Branch, RoomId = parent.RoomId, TurnoverNo = parent.TurnoverNo,
            ParentWorkId = parent.WorkId, Kind = "REWORK", Status = "IN_PROGRESS",
            WorkNo = "REWORK-" + Guid.NewGuid().ToString("N"), Title = parent.Title + " rework",
            CreatedBy = user, CreatedAt = now, DueAt = now.AddMinutes(30)
        };
        f.Db.WorkItems.Add(rework);
        await f.Db.SaveChangesAsync(Ct);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        async Task<JsonElement> Queue(string filter) =>
            JsonSerializer.SerializeToElement(await f.Work.CleaningQueue(f.Branch, filter, 1, Ct, parent.Title));

        foreach (var filter in new[] { "all", "doing", "rework" })
        {
            var queue = await Queue(filter);
            var item = Assert.Single(queue.GetProperty("items").EnumerateArray());
            Assert.Equal(1, queue.GetProperty("reworkCount").GetInt32());
            Assert.Equal(rework.WorkId, item.GetProperty("WorkId").GetInt64());
            Assert.Equal(parent.WorkId, item.GetProperty("ParentWorkId").GetInt64());
            Assert.Equal("REWORK", item.GetProperty("Kind").GetString());
            Assert.Equal("IN_PROGRESS", item.GetProperty("Status").GetString());
            Assert.Equal(rework.DueAt, item.GetProperty("DueAt").GetDateTime());
            Assert.Equal("", item.GetProperty("assignee").GetString());
        }
        rework.Status = "PENDING_REINSPECTION";
        rework.CompletedAt = now;
        await f.Db.SaveChangesAsync(Ct);
        var inspection = Assert.Single((await Queue("inspect")).GetProperty("items").EnumerateArray());
        Assert.Equal(parent.WorkId, inspection.GetProperty("WorkId").GetInt64());
        Assert.Equal("DL", inspection.GetProperty("inspectionVariant").GetString());
    }

    [V3DatabaseFact]
    public async Task ActiveShiftReturnsOwnBlockingRoom()
    {
        await using var f = await Open();
        var user = await ManualShift(f);
        var work = await ManualCleaning(f, user, "ASSIGNED");
        var day = await f.Db.WorkdayAssignments.SingleAsync(a => a.UserId == user && a.Status == "WORKING", Ct);
        var workday = new WorkdayService(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock,
            new(f.Db, f.Atomic, f.Clock, f.Supplies), f.Supplies);
        var week = JsonSerializer.SerializeToElement(await workday.Week(f.Branch, day.WorkDate, Ct));
        var active = week.GetProperty("active");
        Assert.False(active.GetProperty("canEnd").GetBoolean());
        Assert.Equal("SHIFT_WORK_OPEN", active.GetProperty("endBlockedReason").GetString());
        Assert.Contains(active.GetProperty("blockingWork").EnumerateArray(), item =>
            item.GetProperty("WorkId").GetInt64() == work.WorkId && item.GetProperty("room").GetString() != null);
    }

    [V3DatabaseFact]
    public async Task CleaningQueueScopesRoomsAndHandoversToAuthorizedBranch()
    {
        await using var f = await Open();
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var queue = JsonSerializer.SerializeToElement(await f.Work.CleaningQueue(f.Branch, "all", 1, Ct));
        var floors = queue.GetProperty("floors").EnumerateArray().ToArray();
        Assert.NotEmpty(floors);
        var floorId = floors[0].GetProperty("LocationId").GetInt64();
        var rooms = await f.Db.Rooms.Where(r => r.BranchId == f.Branch && r.LocationId == floorId)
            .Select(r => r.RoomId).ToListAsync(Ct);
        var filtered = JsonSerializer.SerializeToElement(await f.Work.CleaningQueue(f.Branch, "all", 1, Ct, floorId: floorId));
        Assert.All(filtered.GetProperty("items").EnumerateArray(), item =>
            Assert.Contains(item.GetProperty("RoomId").GetInt64(), rooms));
        var current = Assert.IsType<PageDto<ResourceDto>>(await f.Work.List(f.Branch, "CLEANING", null, 1, 100, Ct, cleaningCurrent: true));
        Assert.All(current.Items, row => {
            Assert.Equal(f.Branch, Convert.ToInt64(row.Fields["branchId"]));
            Assert.True(row.Fields.ContainsKey("handoverRequestedAt"));
            Assert.True(row.Fields.ContainsKey("supportFloors"));
        });
        await f.Login("HK_STAFF");
        var denied = await Assert.ThrowsAsync<HotelOps.Api.Compact.Infrastructure.ApiException>(() =>
            f.Work.CleaningQueue(f.Branch, "all", 1, Ct, floorId: floorId));
        Assert.Equal(403, denied.Status);
    }
}
