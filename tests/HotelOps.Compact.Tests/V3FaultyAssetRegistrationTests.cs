using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task FaultyRegistrationsBlockEachRoomAndRouteEachAssetOnce()
    {
        await using var f = await Open();
        await f.Login("OPERATION_MANAGER");
        var service = AssetServiceFor(f);
        var catalog = AssetCatalogFor(f);
        var rooms = await f.Db.Rooms.Where(r => r.BranchId == f.Branch && r.IsActive)
            .OrderBy(r => r.RoomId).Select(r => r.RoomId).Take(2).ToArrayAsync();
        var plan = (await AssetPlan(f)) with { RoomIds = rooms, Quantity = 2, Condition = "FAULTY" };
        var preview = await service.PreviewRegistration(plan, Ct);
        var request = new ConfirmAssetRegistration(plan, preview.Version, Guid.NewGuid());
        await service.RegisterAutomatic(request, catalog, Ct);
        await service.RegisterAutomatic(request, catalog, Ct);

        var bulk = new BulkAssetRegistrationRequest(f.Branch, plan.AssetTypeId, "Thiết bị", Guid.NewGuid(),
            [new(rooms[0], [new(Guid.NewGuid().ToString("N"), null, "FAULTY"), new(Guid.NewGuid().ToString("N"), null, "GOOD")])]);
        await service.RegisterBulk(bulk, catalog, Ct);
        await service.RegisterBulk(bulk, catalog, Ct);
        var registered = await f.Db.AssetEvents.Where(e => e.EventType == "REGISTER"
            && (e.OperationKey == request.OperationKey || e.OperationKey == bulk.OperationKey)).ToArrayAsync();
        Assert.Equal(6, registered.Length);
        Assert.Null(Assert.Single(registered, e => e.NewCondition == "GOOD").SourceWorkId);
        var faulty = registered.Where(e => e.NewCondition == "FAULTY").ToArray();
        Assert.Equal(5, faulty.Select(e => e.SourceWorkId).Distinct().Count());
        foreach (var entry in faulty)
        {
            var report = await f.Db.WorkItems.SingleAsync(w => w.Kind == "INCIDENT" && w.AssetId == entry.AssetId);
            Assert.Equal(report.WorkId, entry.SourceWorkId);
            Assert.Equal(entry.ToRoomId, report.RoomId);
            Assert.Single(await f.Db.RoomBlocks.Where(b => b.SourceWorkId == report.WorkId
                && b.RoomId == report.RoomId && b.ReleasedAt == null).ToArrayAsync());
            Assert.True(await f.Db.RequestWorkflows.AnyAsync(w => w.WorkId == report.WorkId && w.Status == "PENDING_SUPERVISOR"
                && f.Db.Roles.Any(r => r.RoleId == w.QueueRoleId && r.Code == "HOUSEKEEPING_SUPERVISOR")));
        }
    }

    [V3DatabaseFact]
    public async Task ManagerFaultRestoresRecoveredIncidentBlockOnce()
    {
        await using var f = await Open();
        await f.Login("OPERATION_MANAGER");
        var service = AssetServiceFor(f);
        var plan = await AssetPlan(f);
        var preview = await service.PreviewRegistration(plan, Ct);
        var result = await service.RegisterAutomatic(new(plan, preview.Version, Guid.NewGuid()), AssetCatalogFor(f), Ct);
        var id = JsonSerializer.SerializeToElement(result).GetProperty("assetIds")[0].GetInt64();
        var asset = await f.Db.Assets.SingleAsync(a => a.AssetId == id);
        var now = f.Clock.GetUtcNow().UtcDateTime;
        var incident = new WorkItem
        {
            Kind = "INCIDENT", WorkNo = Guid.NewGuid().ToString("N"), Status = "IN_PROGRESS",
            BranchId = f.Branch, AssetId = id, RoomId = asset.RoomId, Title = "Sự cố đã khôi phục",
            CreatedAt = now, CreatedBy = f.Actor.Id
        };
        f.Db.WorkItems.Add(incident);
        await f.Db.SaveChangesAsync();
        f.Db.WorkEvents.Add(new WorkEvent
        {
            WorkId = incident.WorkId, BranchId = f.Branch, EventType = "LEGACY_ROOM_ISSUE_RECOVERED",
            SnapshotJson = JsonSerializer.Serialize(new { Kind = "BROKEN", ObjectName = asset.Name }),
            ActorUserId = f.Actor.Id, OperationKey = Guid.NewGuid(), OccurredAt = now
        });
        await f.Db.SaveChangesAsync();
        for (var i = 0; i < 2; i++)
            await service.Act(id, "condition", new(Convert.ToBase64String(asset.RowVersion), Guid.NewGuid(),
                "Thiết bị vẫn hỏng", null, null, null, "FAULTY"), Ct);
        Assert.Equal(1, await f.Db.WorkItems.CountAsync(w => w.Kind == "INCIDENT" && w.AssetId == id));
        Assert.Equal(2, await f.Db.AssetEvents.CountAsync(e => e.AssetId == id && e.SourceWorkId == incident.WorkId));
        Assert.Single(await f.Db.RoomBlocks.Where(b => b.SourceWorkId == incident.WorkId
            && b.RoomId == asset.RoomId && b.ReleasedAt == null).ToArrayAsync());
        Assert.True(JsonSerializer.SerializeToElement(await service.Detail(id, Ct)).GetProperty("hasDamageReport").GetBoolean());
    }
}
