using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Xunit;
using static HotelOps.Compact.Tests.HousekeepingDispatchFixture;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class DepartureCleaningTests
{
    private static RoomService Rooms(HousekeepingDispatchFixture f) =>
        new(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock, new(f.Db, f.Actor, f.Clock), f.Work);

    private static RoomActionRequest Command(Room room) => new(Convert.ToBase64String(room.RowVersion), Guid.NewGuid(), null);

    private static async Task CheckAssignmentNotice(HousekeepingDispatchFixture f, WorkItem work)
    {
        var notice = await f.Db.Notifications.AsNoTracking().SingleAsync(n => n.WorkId == work.WorkId, Ct);
        Assert.Equal(f.Branch, notice.BranchId);
        Assert.Equal(f.Staff, notice.RecipientUserId);
        Assert.Equal("WORK_ASSIGNED", notice.NotificationType);
        Assert.Contains(work.Title, notice.Title);
        Assert.Contains("khách rời phòng", notice.Title);
        Assert.True(notice.RequiresAcknowledgment);
        Assert.True(await f.Db.WorkEvents.AnyAsync(e => e.WorkId == work.WorkId
            && e.EventType == "ASSIGN" && e.OperationKey == notice.EventKey, Ct));
    }

    private static async Task<Room> Occupied(HousekeepingDispatchFixture f, int pair = 0)
    {
        var room = await f.NewRoom(pair);
        f.Db.RoomEvents.Add(new RoomEvent
        {
            BranchId = f.Branch, RoomId = room.RoomId, TurnoverNo = room.TurnoverNo, ActorUserId = f.Manager,
            EventType = "ADMIN_BASELINE_RESET", ToStatus = "READY", OperationKey = Guid.NewGuid(), OccurredAt = f.Clock.Now
        });
        await f.Db.SaveChangesAsync(Ct);
        room.OperationalStatus = "READY";
        await f.Db.SaveChangesAsync(Ct);
        await Rooms(f).ActFromPms(room.RoomId, "reserve", Command(room), Ct);
        await Rooms(f).ActFromPms(room.RoomId, "check-in", Command(room), Ct);
        return room;
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task ReceptionCheckoutQueuesSeveralRoomsForTheWorkingFloorOwnerUntilShiftEnd()
    {
        await using var f = await Open();
        await f.Login(f.Manager);
        var receptionist = await f.NewUser("RECEPTION");
        var shift = await f.NewShift("RECEPTION", 0, 540);
        await f.AddDuty(receptionist, shift, null);
        await f.Login(receptionist);
        f.Clock.Now = f.Clock.Now.Date.AddMinutes(f.Shift.EndMinute - 5);
        for (var index = 0; index < 3; index++)
        {
            var room = await Occupied(f);
            var request = Command(room);
            var previousCycle = room.TurnoverNo;
            await Rooms(f).Act(room.RoomId, "check-out", request, Ct);
            Assert.Equal(previousCycle + 1, room.TurnoverNo);
            Assert.Equal("DIRTY", room.OperationalStatus);
            var work = await f.Db.WorkItems.AsNoTracking().SingleAsync(w => w.RoomId == room.RoomId, Ct);
            Assert.Equal(room.CurrentCleaningWorkId, work.WorkId);
            Assert.Equal(room.TurnoverNo, work.TurnoverNo);
            Assert.Equal("ASSIGNED", work.Status);
            Assert.Equal(f.Clock.Now.AddMinutes(30 * index), work.PlannedStartAt);
            Assert.Equal(f.Clock.Now.AddMinutes(30 * (index + 1)), work.DueAt);
            var assignment = await f.Db.WorkAssignments.AsNoTracking().SingleAsync(a => a.WorkId == work.WorkId, Ct);
            Assert.Equal(f.Staff, assignment.AssigneeUserId);
            Assert.Equal(f.Duty.AssignmentId, assignment.WorkdayAssignmentId);
            Assert.False(assignment.IsCrossFloorSupport);
            Assert.Null(assignment.AcceptedAt);
            Assert.False(await f.Db.WorkIntervals.AnyAsync(i => i.WorkId == work.WorkId, Ct));
            Assert.Equal("STALE_ROW_VERSION", (await Assert.ThrowsAsync<ApiException>(() =>
                Rooms(f).Act(room.RoomId, "check-out", request, Ct))).Code);
            await CheckAssignmentNotice(f, work);
        }
        await f.Login(f.Staff);
        var pending = (PageDto<ResourceDto>)await f.Work.List(f.Branch, "CLEANING", "ASSIGNED", 1, 25, Ct, assignedToMe: true);
        Assert.Equal(3, pending.Total);
        var pulse = await f.Notifications.RealtimeSnapshot(f.Branch, Ct);
        Assert.Equal(3, pulse.UnreadCount);
        Assert.Equal(3, pulse.NotificationIds.Length);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task PmsCheckoutKeepsUnstaffedFloorInQueueAndPreservesSystemAudit()
    {
        await using var f = await Open();
        var staffed = await Occupied(f);
        var unstaffed = await Occupied(f, 1);
        await Rooms(f).ActFromPms(staffed.RoomId, "check-out", Command(staffed), Ct);
        await Rooms(f).ActFromPms(unstaffed.RoomId, "check-out", Command(unstaffed), Ct);
        var work = await f.Db.WorkItems.SingleAsync(w => w.RoomId == staffed.RoomId, Ct);
        await CheckAssignmentNotice(f, work);
        Assert.True(await f.Db.AuditLogs.AnyAsync(a => a.BranchId == f.Branch && a.EntityType == "Work"
            && a.EntityKey == work.WorkId.ToString() && a.Action == "CLEANING_DISPATCH" && a.ActorUserId == null, Ct));
        Assert.Null(unstaffed.CurrentCleaningWorkId);
        var board = await f.Work.CleaningDispatchBoard(f.Branch, false, Ct);
        var waiting = Assert.Single(board.Groups.SelectMany(g => g.WaitingRooms));
        Assert.Equal(unstaffed.RoomId, waiting.RoomId);
        Assert.True(waiting.CanRequestAssistance);

        await f.Login(f.Staff);
        var pulse = await f.Notifications.RealtimeSnapshot(f.Branch, Ct);
        var noticeId = Assert.Single(pulse.NotificationIds);
        var inbox = JsonSerializer.SerializeToElement(await f.Notifications.Inbox(1, 25, Ct, f.Branch));
        var notice = Assert.Single(inbox.GetProperty("items").EnumerateArray()).GetProperty("Fields");
        Assert.Equal(noticeId, notice.GetProperty("notificationId").GetInt64());
        Assert.Equal(work.WorkId, notice.GetProperty("workId").GetInt64());
        var detail = JsonSerializer.SerializeToElement(await f.Work.Detail(notice.GetProperty("workId").GetInt64(), Ct));
        Assert.Equal("ASSIGNED", detail.GetProperty("work").GetProperty("Fields").GetProperty("status").GetString());
        Assert.Equal(staffed.Code, detail.GetProperty("context").GetProperty("room").GetString());
    }

    [HousekeepingDispatchConcurrencyFact]
    public async Task SimultaneousCheckoutsCreateOneAssignmentPerTurnover()
    {
        await using var seed = await Open(race: true);
        var room = await Occupied(seed);
        await seed.Commit();
        async Task<string> Checkout()
        {
            await using var db = await Database(true);
            var worker = Worker(db, seed, new Actor(new HttpContextAccessor()));
            try
            {
                await Rooms(worker).ActFromPms(room.RoomId, "check-out", Command(room), Ct);
                return "COMMITTED";
            }
            catch (ApiException error) { return error.Code; }
        }
        var results = await Task.WhenAll(Checkout(), Checkout());
        Assert.Single(results, r => r == "COMMITTED");
        Assert.Single(results, r => r == "STALE_ROW_VERSION");
        await using var verify = await Database(true);
        var work = await verify.WorkItems.SingleAsync(w => w.RoomId == room.RoomId && w.TurnoverNo == room.TurnoverNo + 1, Ct);
        Assert.Equal(1, await verify.WorkAssignments.CountAsync(a => a.WorkId == work.WorkId, Ct));
        Assert.Equal(1, await verify.Notifications.CountAsync(n => n.WorkId == work.WorkId, Ct));
    }
}
