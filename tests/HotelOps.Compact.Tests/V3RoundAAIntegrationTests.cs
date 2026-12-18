using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    // These tests require the owner's Round AA CLASS B target, in addition to the
    // existing integrated fixture guard. They never provision a schema or grant.
    private static string RoundAAConnection()
    {
        var connection = Environment.GetEnvironmentVariable("HOTELOPS_V3_TEST")!;
        var parsed = new SqlConnectionStringBuilder(connection);
        Assert.Equal("HotelOpsCompactDispatchTest202612062008", parsed.InitialCatalog);
        Assert.True(parsed.IntegratedSecurity);
        return connection;
    }

    [PersonalKitDatabaseFact]
    public async Task RoundAACurrentContractCompilesEveryEntityAndViewMapping()
    {
        await using var db = new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>()
            .UseSqlServer(RoundAAConnection()).Options);
        await SchemaGate.Validate(db, Ct);
        var codes = new[] { "LIN-SHEET", "LIN-PILLOWCASE", "DEMO-ITEM-3" };
        var catalog = await (from i in db.InventoryItems.AsNoTracking()
            join u in db.ReferenceValues on i.BaseUnitId equals u.ReferenceId
            join c in db.ReferenceValues on i.CategoryId equals c.ReferenceId
            where codes.Contains(i.Code)
            select new { i.ItemId, i.Code, i.IsActive, Unit = u.Code, Category = c.Code }).ToArrayAsync(Ct);
        Assert.Equal(3, catalog.Length);
        Assert.All(catalog, row => { Assert.True(row.IsActive); Assert.Equal("P0-EACH", row.Unit); Assert.Equal("LINEN", row.Category); });
        foreach (var branch in await db.Branches.Where(b => b.IsActive).Select(b => b.BranchId).ToArrayAsync(Ct))
            foreach (var row in catalog)
                Assert.True(await db.ItemLifecycleProfiles.AnyAsync(p => p.BranchId == branch && p.ItemId == row.ItemId
                    && p.Classification == "REUSABLE", Ct));
    }

    [PersonalKitDatabaseFact]
    public async Task RoundAAConfiguredLinenZeroOneAndTwoRoutesUseActualTypeAndPreserveStock()
    {
        RoundAAConnection();
        await using var f = await Open();
        await PersonalDuty(f);
        var options = JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch, Ct, work: f.Work));
        Assert.False(options.GetProperty("coordination").GetProperty("linenConfigured").GetBoolean());
        var recipient = LinenFixtureRoute(options).Recipient;
        var item = await f.Db.InventoryItems.SingleAsync(i => i.Code == "LIN-SHEET", Ct);
        var input = new PersonalMaterialRequest(f.Branch, f.Warehouse, [new(item.ItemId, 1)],
            "Synthetic linen route verification", Guid.NewGuid(), false, LinenRecipientId: recipient);
        var stock = await f.Db.StockMovements.CountAsync(Ct);
        var positions = await f.Db.ReusablePositions.SumAsync(p => p.Quantity, Ct);
        var unconfigured = JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(input, Ct, f.Work));
        await AssertLinenSourceLink(f, unconfigured);

        var senderRole = await f.Db.Roles.Where(r => r.Code == "HK_STAFF").Select(r => r.RoleId).SingleAsync(Ct);
        async Task<long> Configure(string name, bool linen)
        {
            await f.Login("OPERATION_MANAGER");
            var created = JsonSerializer.SerializeToElement(await f.Work.SaveInternalRequestType(f.Branch, null,
                new(name, "Synthetic configuration", null, true, SenderRoleIds: [senderRole],
                    RecipientUserIds: [recipient], RequireDescription: true, LinenSupply: linen), Ct));
            await f.Login("HK_STAFF");
            return created.GetProperty("ReferenceId").GetInt64();
        }
        await Configure("AA ordinary " + Guid.NewGuid().ToString("N"), false);
        options = JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch, Ct, work: f.Work));
        Assert.True(options.GetProperty("coordination").GetProperty("linenConfigured").GetBoolean());
        Assert.Empty(options.GetProperty("coordination").GetProperty("linenTypes").EnumerateArray());
        var documents = await f.Db.InventoryDocuments.CountAsync(Ct);
        var works = await f.Db.WorkItems.CountAsync(Ct);
        Assert.Equal("LINEN_REQUEST_TYPE_UNAVAILABLE", (await Assert.ThrowsAsync<ApiException>(() =>
            PersonalRequests(f).RequestPersonalMaterials(input with { OperationKey = Guid.NewGuid() }, Ct, f.Work))).Code);
        Assert.Equal(documents, await f.Db.InventoryDocuments.CountAsync(Ct));
        Assert.Equal(works, await f.Db.WorkItems.CountAsync(Ct));

        var firstType = await Configure("AA linen one " + Guid.NewGuid().ToString("N"), true);
        options = JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch, Ct, work: f.Work));
        Assert.Single(options.GetProperty("coordination").GetProperty("linenTypes").EnumerateArray());
        var one = JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(
            input with { OperationKey = Guid.NewGuid() }, Ct, f.Work));
        await AssertLinenSourceLink(f, one);
        var oneWork = one.GetProperty("groups")[0].GetProperty("Id").GetInt64();
        Assert.Equal(firstType, (await f.Db.WorkItems.SingleAsync(w => w.WorkId == oneWork, Ct)).CategoryId);

        var secondType = await Configure("AA linen two " + Guid.NewGuid().ToString("N"), true);
        options = JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch, Ct, work: f.Work));
        Assert.Equal(2, options.GetProperty("coordination").GetProperty("linenTypes").GetArrayLength());
        documents = await f.Db.InventoryDocuments.CountAsync(Ct);
        works = await f.Db.WorkItems.CountAsync(Ct);
        Assert.Equal("LINEN_REQUEST_TYPE_REQUIRED", (await Assert.ThrowsAsync<ApiException>(() =>
            PersonalRequests(f).RequestPersonalMaterials(input with { OperationKey = Guid.NewGuid() }, Ct, f.Work))).Code);
        Assert.Equal(documents, await f.Db.InventoryDocuments.CountAsync(Ct));
        Assert.Equal(works, await f.Db.WorkItems.CountAsync(Ct));
        var selected = input with { OperationKey = Guid.NewGuid(), LinenRequestTypeId = secondType };
        var result = JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(selected, Ct, f.Work));
        await AssertLinenSourceLink(f, result);
        var workId = result.GetProperty("groups")[0].GetProperty("Id").GetInt64();
        Assert.Equal(secondType, (await f.Db.WorkItems.SingleAsync(w => w.WorkId == workId, Ct)).CategoryId);
        var replay = JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(selected, Ct, f.Work));
        Assert.True(replay.GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(result.GetProperty("groups").GetRawText(), replay.GetProperty("groups").GetRawText());
        Assert.Equal("IDEMPOTENCY_KEY_REUSED", (await Assert.ThrowsAsync<ApiException>(() =>
            PersonalRequests(f).RequestPersonalMaterials(selected with { LinenRequestTypeId = firstType }, Ct, f.Work))).Code);
        Assert.Equal(stock, await f.Db.StockMovements.CountAsync(Ct));
        Assert.Equal(positions, await f.Db.ReusablePositions.SumAsync(p => p.Quantity, Ct));
    }

    [PersonalKitDatabaseFact]
    public async Task RoundAALinenIrMrPhysicalIssueCreditsActualCleanCustodyOnce()
    {
        RoundAAConnection();
        await using var f = await Open();
        await PersonalDuty(f);
        var user = f.Actor.Id;
        var options = JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch, Ct, work: f.Work));
        var route = LinenFixtureRoute(options);
        var targets = new Dictionary<string, decimal> { ["LIN-SHEET"] = 5, ["LIN-PILLOWCASE"] = 10, ["DEMO-ITEM-3"] = 10 };
        var codes = targets.Keys.ToArray();
        var items = await f.Db.InventoryItems.Where(i => codes.Contains(i.Code)).ToArrayAsync(Ct);
        Assert.Equal(3, items.Length);
        var before = new Dictionary<long, decimal>();
        foreach (var item in items)
        {
            before[item.ItemId] = await f.Db.ReusablePositions.Where(p => p.WarehouseId == f.Warehouse
                && p.ItemId == item.ItemId && p.Status == "READY").SumAsync(p => p.Quantity, Ct);
            Assert.False(await f.Db.ReusablePositions.AnyAsync(p => p.BranchId == f.Branch && p.UserId == user
                && p.ItemId == item.ItemId && p.Quantity > 0, Ct));
        }
        var result = JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(
            new(f.Branch, f.Warehouse, items.Select(i => new SupplyIssueQuantity(i.ItemId, targets[i.Code])).ToArray(),
                "Synthetic linen physical handover", Guid.NewGuid(), false,
                LinenRecipientId: route.Recipient, LinenRequestTypeId: route.Type), Ct, f.Work));
        await AssertLinenSourceLink(f, result);
        var requestId = result.GetProperty("groups")[0].GetProperty("DocumentId").GetInt64();
        var request = await f.Db.InventoryDocuments.SingleAsync(d => d.DocumentId == requestId, Ct);
        var stock = await f.Db.StockMovements.CountAsync(Ct);
        await f.Login("STOREKEEPER");
        await f.Documents.Act(requestId, "approve", new(Convert.ToBase64String(request.RowVersion), Guid.NewGuid()), Ct);
        Assert.Equal(stock, await f.Db.StockMovements.CountAsync(Ct));
        var action = new ActionRequest(Convert.ToBase64String(request.RowVersion), Guid.NewGuid());
        await f.Documents.Act(requestId, "confirm-issue", action, Ct);
        var movementCount = await f.Db.ReusableMovements.CountAsync(Ct);
        var stockCount = await f.Db.StockMovements.CountAsync(Ct);
        await f.Documents.Act(requestId, "confirm-issue", action, Ct);
        Assert.Equal(movementCount, await f.Db.ReusableMovements.CountAsync(Ct));
        Assert.Equal(stockCount, await f.Db.StockMovements.CountAsync(Ct));
        var issue = await f.Db.InventoryDocuments.SingleAsync(d => d.SourceDocumentId == requestId && d.Kind == "ISSUE", Ct);
        Assert.Equal("POSTED", issue.Status);
        Assert.Equal("FULLY_ISSUED", request.Status);
        await f.Login("HK_STAFF");
        var duty = await f.Db.WorkdayAssignments.SingleAsync(d => d.UserId == user && d.Status == "WORKING", Ct);
        var custodyRows = JsonSerializer.SerializeToElement(await f.Supplies.LinenCustody(f.Branch, duty.AssignmentId, Ct))
            .GetProperty("items").EnumerateArray().ToArray();
        foreach (var item in items)
        {
            var quantity = targets[item.Code];
            Assert.Equal(before[item.ItemId] - quantity, await f.Db.ReusablePositions.Where(p => p.WarehouseId == f.Warehouse
                && p.ItemId == item.ItemId && p.Status == "READY").SumAsync(p => p.Quantity, Ct));
            Assert.Equal(quantity, await f.Db.ReusablePositions.Where(p => p.BranchId == f.Branch && p.UserId == user
                && p.ItemId == item.ItemId && p.Status == "STAFF_HOLDING").SumAsync(p => p.Quantity, Ct));
            var custody = Assert.Single(custodyRows, row => row.GetProperty("ItemId").GetInt64() == item.ItemId);
            Assert.Equal(quantity, custody.GetProperty("Received").GetDecimal());
            Assert.Equal(quantity, custody.GetProperty("Remaining").GetDecimal());
            Assert.Equal(0, custody.GetProperty("UnverifiedQuantity").GetDecimal());
            Assert.False(await f.Db.StaffSupplyLedgers.AnyAsync(l => l.Kind == "USE"
                && f.Db.StaffSupplyBalances.Any(b => b.BalanceId == l.BalanceId && b.ItemId == item.ItemId), Ct));
        }
    }

    [PersonalKitDatabaseFact]
    public async Task RoundAADepartmentHeadReadsAllBranchRoomsWithoutAssignmentsButCannotReadForeignBranch()
    {
        RoundAAConnection();
        await using var f = await Open();
        var now = f.Clock.GetUtcNow().UtcDateTime;
        var tag = Guid.NewGuid().ToString("N")[..18];
        var user = new User { EmployeeCode = "AA" + tag, Username = "ab_om_" + tag, FullName = "Synthetic Operations Manager",
            AccountStatus = "ACTIVE", EmploymentStatus = "ACTIVE", SecurityStamp = Guid.NewGuid(), CreatedAt = now };
        f.Db.Users.Add(user);
        await f.Db.SaveChangesAsync(Ct);
        // Keep the historical test identity; AB-D01 replaces its positive actor with OM.
        var role = await f.Db.Roles.SingleAsync(r => r.Code == "OPERATION_MANAGER" && r.IsActive, Ct);
        f.Db.UserRoles.Add(new UserRole { UserId = user.UserId, RoleId = role.RoleId, BranchId = f.Branch, AssignedAt = now.AddDays(-1) });
        var department = await f.Db.Departments.Where(d => d.BranchId == f.Branch && d.IsActive).OrderBy(d => d.DepartmentId).FirstAsync(Ct);
        f.Db.Memberships.AddRange(new Membership { UserId = user.UserId, BranchId = f.Branch, Kind = "BRANCH_ACCESS", ValidFrom = now.AddDays(-1) },
            new Membership { UserId = user.UserId, BranchId = f.Branch, DepartmentId = department.DepartmentId, Kind = "EMPLOYMENT", ValidFrom = now.AddDays(-1) });
        await f.Db.SaveChangesAsync(Ct);
        f.PreferredUsers["OPERATION_MANAGER"] = user.UserId;
        Assert.Equal(user.UserId, await f.Login("OPERATION_MANAGER"));
        var retired = await f.Db.Roles.SingleAsync(r => r.Code == "DEPT_MANAGER", Ct);
        Assert.False(retired.IsActive);
        f.Db.UserRoles.Add(new UserRole { UserId = user.UserId, RoleId = retired.RoleId, BranchId = f.Branch, AssignedAt = now.AddDays(-2) });
        await f.Db.SaveChangesAsync(Ct);
        var assetAuthorityBefore = await f.Access.Allows("ASSET_MANAGE", f.Branch, ct: Ct);
        Assert.False(await f.Db.WorkdayAssignments.AnyAsync(a => a.UserId == user.UserId, Ct));
        Assert.False(await f.Db.WorkAssignments.AnyAsync(a => a.AssigneeUserId == user.UserId, Ct));
        RoomService Rooms() => new(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock, new(f.Db, f.Actor, f.Clock), f.Work);
        var rooms = await f.Db.Rooms.Where(r => r.BranchId == f.Branch && r.IsActive).OrderBy(r => r.RoomId).ToArrayAsync(Ct);
        Assert.NotEmpty(rooms);
        foreach (var room in rooms)
        {
            var detail = JsonSerializer.SerializeToElement(await Rooms().OperationalDetail(room.RoomId, 1, Ct));
            Assert.Equal(room.RoomId, detail.GetProperty("overview").GetProperty("RoomId").GetInt64());
            Assert.False(detail.GetProperty("roomConsumableInventoryAvailable").GetBoolean());
            Assert.Equal(await f.Db.Assets.CountAsync(a => a.BranchId == f.Branch && a.RoomId == room.RoomId, Ct),
                detail.GetProperty("assets").GetArrayLength());
        }
        var foreign = await f.Db.Rooms.FirstAsync(r => r.BranchId != f.Branch && r.IsActive, Ct);
        Assert.Equal(403, (await Assert.ThrowsAsync<ApiException>(() => Rooms().OperationalDetail(foreign.RoomId, 1, Ct))).Status);
        Assert.True(assetAuthorityBefore);
        Assert.Equal(assetAuthorityBefore, await f.Access.Allows("ASSET_MANAGE", f.Branch, ct: Ct));
        Assert.False(await f.Access.Allows("STOCK_ISSUE_POST", f.Branch, ct: Ct));
        (await f.Db.UserRoles.SingleAsync(r => r.UserId == user.UserId && r.RoleId == role.RoleId, Ct)).RevokedAt = now;
        await f.Db.SaveChangesAsync(Ct);
        Assert.Equal(403, (await Assert.ThrowsAsync<ApiException>(() => Rooms().OperationalDetail(rooms[0].RoomId, 1, Ct))).Status);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        Assert.Equal(403, (await Assert.ThrowsAsync<ApiException>(() => Rooms().OperationalDetail(rooms[0].RoomId, 1, Ct))).Status);
    }
}
