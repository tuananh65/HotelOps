using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task FaultyAssetsWithoutRoomBlocksPreventAdmissionAndPreserveGuestDeparture()
    {
        await using var f = await Open();
        await f.Login("OPERATION_MANAGER");
        var service = new RoomService(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock,
            new(f.Db, f.Actor, f.Clock), f.Work);
        var rooms = await (from room in f.Db.Rooms
                           join state in f.Db.VRoomReadinesses on room.RoomId equals state.RoomId
                           where room.BranchId == f.Branch && room.OperationalStatus == "READY" && state.Readiness == "READY"
                               && f.Db.Assets.Count(a => a.RoomId == room.RoomId && a.IsActive && a.ConditionCode == "GOOD") >= 2
                               && !f.Db.Assets.Any(a => a.RoomId == room.RoomId && a.IsActive && a.ConditionCode == "FAULTY")
                           orderby room.RoomId
                           select room).Take(2).ToArrayAsync(Ct);
        var target = rooms[0];
        var source = rooms[1];
        var assets = await f.Db.Assets.Where(a => a.RoomId == target.RoomId && a.IsActive && a.ConditionCode == "GOOD")
            .OrderBy(a => a.AssetId).Take(2).ToArrayAsync(Ct);
        static RoomActionRequest Command(Room room) => new(Convert.ToBase64String(room.RowVersion), Guid.NewGuid(), null);
        JsonElement TargetRow(object list) => JsonSerializer.SerializeToElement(list).EnumerateArray()
            .Single(r => r.GetProperty("RoomId").GetInt64() == target.RoomId);

        foreach (var asset in assets) asset.ConditionCode = "FAULTY";
        await f.Db.SaveChangesAsync(Ct);
        Assert.False(await f.Db.RoomBlocks.AnyAsync(b => b.RoomId == target.RoomId && b.ReleasedAt == null, Ct));
        Assert.True(TargetRow(await service.List(f.Branch, Ct)).GetProperty("isBlocked").GetBoolean());
        Assert.Equal("BLOCKED", TargetRow(await service.PmsRooms(Ct)).GetProperty("Readiness").GetString());
        var detail = JsonSerializer.SerializeToElement(await service.OperationalDetail(target.RoomId, 1, Ct));
        Assert.Equal("BLOCKED", detail.GetProperty("overview").GetProperty("Readiness").GetString());
        await service.ActFromPms(source.RoomId, "reserve", Command(source), Ct);
        var move = Command(source) with { TargetRoomId = target.RoomId, TargetRowVersion = Command(target).RowVersion, Reason = "Move reservation" };
        Assert.Equal("ROOM_NOT_READY", (await Assert.ThrowsAsync<ApiException>(() =>
            service.ActFromPms(source.RoomId, "move", move, Ct))).Code);

        assets[0].ConditionCode = "GOOD";
        await f.Db.SaveChangesAsync(Ct);
        Assert.Equal("ROOM_NOT_READY", (await Assert.ThrowsAsync<ApiException>(() =>
            service.ActFromPms(target.RoomId, "reserve", Command(target), Ct))).Code);
        assets[1].ConditionCode = "GOOD";
        await f.Db.SaveChangesAsync(Ct);
        await service.ActFromPms(target.RoomId, "reserve", Command(target), Ct);
        assets[0].ConditionCode = "FAULTY";
        await f.Db.SaveChangesAsync(Ct);
        Assert.Equal("ROOM_NOT_READY", (await Assert.ThrowsAsync<ApiException>(() =>
            service.ActFromPms(target.RoomId, "check-in", Command(target), Ct))).Code);
        Assert.Equal("RESERVED", target.OperationalStatus);

        assets[0].ConditionCode = "GOOD";
        await f.Db.SaveChangesAsync(Ct);
        await service.ActFromPms(target.RoomId, "check-in", Command(target), Ct);
        assets[0].ConditionCode = "FAULTY";
        await f.Db.SaveChangesAsync(Ct);
        var occupied = TargetRow(await service.List(f.Branch, Ct));
        Assert.True(occupied.GetProperty("IsOccupied").GetBoolean());
        Assert.True(occupied.GetProperty("isBlocked").GetBoolean());
        var checkout = await service.ActFromPms(target.RoomId, "check-out", Command(target), Ct);
        Assert.Equal("DIRTY", target.OperationalStatus);
        Assert.Equal("BLOCKED", JsonSerializer.SerializeToElement(checkout).GetProperty("readiness")
            .GetProperty("Fields").GetProperty("readiness").GetString());
    }

    [V3DatabaseFact]
    public async Task OwnerRoomTotalsUseReadinessWhenNoCleaningOrderExists()
    {
        await using var f = await Open();
        await f.Login("OPERATION_MANAGER");
        var rooms = await (from room in f.Db.Rooms.AsNoTracking()
                           join state in f.Db.VRoomReadinesses on room.RoomId equals state.RoomId
                           where room.BranchId == f.Branch && room.IsActive
                           select new { state.Readiness, room.CurrentCleaningWorkId }).ToArrayAsync(Ct);
        Assert.Contains(rooms, room => room.Readiness == "READY" && room.CurrentCleaningWorkId == null);
        var service = new InsightService(f.Db, f.Access, f.Actor, f.Clock, f.Notifications);
        var overview = JsonSerializer.SerializeToElement(await service.OwnerOverview(f.Branch, null, null, Ct));
        var metrics = overview.GetProperty("metrics");
        Assert.Equal(rooms.Length, metrics.GetProperty("rooms").GetInt32());
        Assert.Equal(rooms.Count(r => r.Readiness is "PENDING_CLEANING" or "CLEANING_IN_PROGRESS" or "REWORK_REQUIRED"),
            metrics.GetProperty("needCleaning").GetInt32());
    }

    [V3DatabaseFact]
    public async Task PublishedChecklistPreservesZeroAndFractionalWeightsAcrossVersions()
    {
        await using var f = await Open();
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var service = new TemplateService(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock);
        var code = $"CHK-{Guid.NewGuid():N}"[..20];
        var input = new ChecklistCreateRequest(f.Branch, code, "Vệ sinh sàn", "CLEANING",
            [new("Sàn khô", false, 0m), new("Mặt sàn sạch", true, 1.5m)]);
        var first = (ResourceDto)await service.Checklist(input, Ct);
        var id = Convert.ToInt64(first.Fields["checklistTemplateId"]);
        await service.Checklist(input with { Items = [new("Sàn khô", true, 1m)] }, Ct);
        var items = await f.Db.ChecklistItems.AsNoTracking().Where(i => i.ChecklistTemplateId == id)
            .OrderBy(i => i.LineNo).ToArrayAsync(Ct);
        Assert.Equal(new[] { 0m, 1.5m }, items.Select(i => i.Weight));
        Assert.False(items[0].IsRequired);
        Assert.True(items[1].IsRequired);
        var negative = input with { Items = [new("Sàn khô", false, -1m)] };
        var error = await Assert.ThrowsAsync<ApiException>(() => service.Checklist(negative, Ct));
        Assert.Equal("CHECKLIST_ITEMS_REQUIRED", error.Code);
    }
}
