using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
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
