using System.Data.Common;
using System.Reflection;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Controllers;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private static readonly JsonSerializerOptions DirectReceiptJson = new(JsonSerializerDefaults.Web);

    [Fact]
    public void DirectReceiptRouteRequiresAuthenticationAndParticipatesInShiftChecks()
    {
        var controller = typeof(DocumentsController);
        Assert.Equal("api/v2/documents", controller.GetCustomAttribute<RouteAttribute>()!.Template);
        Assert.NotNull(controller.GetCustomAttribute<AuthorizeAttribute>());
        var method = controller.GetMethod(nameof(DocumentsController.CreateReceipt))!;
        Assert.Equal("receipts", method.GetCustomAttribute<HttpPostAttribute>()!.Template);
        Assert.Equal(typeof(Task<ResourceDto>), method.ReturnType);
        Assert.True(ShiftCommandAccess.IsBusinessCommand("POST", "/api/v2/documents/receipts"));
    }

    [Fact]
    public void DirectReceiptJsonContractAcceptsOptionalSupplierReasonAndExpiry()
    {
        var input = JsonSerializer.Deserialize<CreateReceiptRequest>("""
            {"branchId":12,"destinationWarehouseId":34,"operationKey":"1539115a-b45c-41c7-82fa-f20eef88b4ce",
             "lines":[{"itemId":56,"unitId":78,"quantity":2.5,"expiresOn":"2027-12-24"},
                      {"itemId":57,"unitId":78,"quantity":1}]}
            """, DirectReceiptJson)!;
        Assert.Equal(12L, input.BranchId);
        Assert.Equal(34L, input.DestinationWarehouseId);
        Assert.NotEqual(Guid.Empty, input.OperationKey);
        Assert.Null(input.SupplierName);
        Assert.Null(input.Reason);
        Assert.Equal(2.5m, input.Lines[0].Quantity);
        Assert.Equal(new DateOnly(2027, 12, 24), input.Lines[0].ExpiresOn);
        Assert.Null(input.Lines[1].ExpiresOn);
    }

    [V3DatabaseFact]
    public async Task DirectReceiptPostsConvertedLinesAndPreservesQuarantinedBatchExpiries()
    {
        await using var f = await Open();
        await f.Login("STOREKEEPER");
        var first = await DirectReceiptItem(f);
        var convertedUnit = new ReferenceValue
        {
            Kind = "UOM", Code = "RECEIPT-" + Guid.NewGuid().ToString("N"), Name = "Receipt box of six",
            BaseUnitId = first.UnitId, ConversionFactor = 6, IsActive = true
        };
        f.Db.ReferenceValues.Add(convertedUnit);
        await f.Db.SaveChangesAsync(Ct);
        var second = first with { UnitId = convertedUnit.ReferenceId, Quantity = 3, ExpiresOn = first.ExpiresOn!.Value.AddDays(30) };
        var input = new CreateReceiptRequest(f.Branch, f.Warehouse, Guid.NewGuid(), [first, second], "Receipt supplier", "Goods received");
        var before = await f.Db.StockMovements.Where(m => m.WarehouseId == f.Warehouse && m.ItemId == first.ItemId)
            .SumAsync(m => (decimal?)m.SignedBaseQty, Ct) ?? 0;
        var posted = await new DocumentsController(f.Documents, f.Work).CreateReceipt(input, Ct);
        var id = DirectReceiptId(posted);
        Assert.Equal("POSTED", DirectReceiptFields(posted).GetProperty("status").GetString());
        var document = await f.Db.InventoryDocuments.AsNoTracking().SingleAsync(d => d.DocumentId == id, Ct);
        Assert.Equal("RECEIPT", document.Kind);
        Assert.Equal(f.Branch, document.BranchId);
        Assert.Equal(f.Warehouse, document.DestinationWarehouseId);
        Assert.Equal(f.Actor.Id, document.PostedBy);
        Assert.NotNull(document.PostedAt);
        Assert.Null(document.SourceDocumentId);
        Assert.Equal(input.SupplierName, document.SupplierName);
        Assert.Equal(input.Reason, document.Reason);
        var rows = await (from line in f.Db.InventoryDocumentLines.AsNoTracking()
            join movement in f.Db.StockMovements on line.LineId equals movement.LineId
            join batch in f.Db.StockBatches on line.LineId equals batch.ReceiptLineId
            where line.DocumentId == id orderby line.LineNo
            select new { Line = line, Movement = movement, Batch = batch }).ToArrayAsync(Ct);
        Assert.Equal(2, rows.Length);
        Assert.Equal(new[] { 2m, 18m }, rows.Select(row => row.Movement.SignedBaseQty));
        Assert.Equal(new[] { 1m, 6m }, rows.Select(row => row.Line.ConversionFactor));
        Assert.Equal(new[] { first.ExpiresOn, second.ExpiresOn }, rows.Select(row => row.Batch.ExpiresOn));
        foreach (var row in rows)
        {
            Assert.Equal("QUARANTINED", row.Batch.Status);
            Assert.Equal(row.Movement.SignedBaseQty, row.Batch.WarehouseQuantity);
            Assert.Equal(row.Batch.WarehouseQuantity, row.Batch.ReceivedQuantity);
            var entry = await f.Db.StockBatchEntries.SingleAsync(e => e.MovementId == row.Movement.MovementId, Ct);
            Assert.Equal(row.Batch.BatchId, entry.BatchId);
            Assert.Equal(row.Movement.SignedBaseQty, entry.Quantity);
        }
        Assert.Equal(before + 20, await f.Db.StockMovements.Where(m => m.WarehouseId == f.Warehouse && m.ItemId == first.ItemId)
            .SumAsync(m => m.SignedBaseQty, Ct));
        Assert.Equal(1, await f.Db.DocumentEvents.CountAsync(e => e.DocumentId == id && e.EventType == "POST" && e.OperationKey == input.OperationKey, Ct));
        Assert.Equal(2, await f.Db.DocumentEvents.CountAsync(e => e.DocumentId == id && e.EventType == "LINE_SAVED", Ct));
        Assert.Equal(1, await f.Db.AuditLogs.CountAsync(a => a.EntityType == "DirectReceipt" && a.OperationKey == input.OperationKey, Ct));
    }

    [V3DatabaseFact]
    public async Task DirectReceiptRetryReturnsSameResourceWithoutAdditionalWrites()
    {
        await using var f = await Open();
        await f.Login("STOREKEEPER");
        var line = await DirectReceiptItem(f);
        var input = new CreateReceiptRequest(f.Branch, f.Warehouse, Guid.NewGuid(), [line with { ExpiresOn = null }]);
        var posted = await f.Documents.CreateReceipt(input, Ct);
        var before = await DirectReceiptCounts(f.Db);
        f.Db.ChangeTracker.Clear();
        // A fresh request instance and an equivalent decimal representation remain the same payload.
        var retry = input with { Lines = [input.Lines[0] with { Quantity = 2.000m }] };
        var repeated = await f.Documents.CreateReceipt(retry, Ct);
        Assert.Equal(JsonSerializer.Serialize(posted, DirectReceiptJson), JsonSerializer.Serialize(repeated, DirectReceiptJson));
        Assert.Equal(before, await DirectReceiptCounts(f.Db));
    }

    [V3DatabaseFact]
    public async Task DirectReceiptRejectsChangedPayloadForEverySavedField()
    {
        await using var f = await Open();
        await f.Login("STOREKEEPER");
        var line = await DirectReceiptItem(f);
        var input = new CreateReceiptRequest(f.Branch, f.Warehouse, Guid.NewGuid(), [line, line with { Quantity = 3 }], "Supplier", "Receipt");
        await f.Documents.CreateReceipt(input, Ct);
        var before = await DirectReceiptCounts(f.Db);
        CreateReceiptRequest[] changed =
        [
            input with { DestinationWarehouseId = long.MaxValue },
            input with { SupplierName = "Different supplier" },
            input with { Reason = "Different reason" },
            input with { Lines = [line with { ItemId = long.MaxValue }, input.Lines[1]] },
            input with { Lines = [line with { UnitId = long.MaxValue }, input.Lines[1]] },
            input with { Lines = [line with { Quantity = 4 }, input.Lines[1]] },
            input with { Lines = [line with { ExpiresOn = null }, input.Lines[1]] },
            input with { Lines = [input.Lines[1], line] },
            input with { Lines = [line] }
        ];
        foreach (var retry in changed)
        {
            var error = await Assert.ThrowsAsync<ApiException>(() => f.Documents.CreateReceipt(retry, Ct));
            Assert.Equal(409, error.Status);
            Assert.Equal("IDEMPOTENCY_KEY_REUSED", error.Code);
        }
        Assert.Equal(before, await DirectReceiptCounts(f.Db));
    }

    [V3DatabaseFact]
    public async Task DirectReceiptDoesNotReuseLegacyDocumentKeysOrChangeExistingDraft()
    {
        await using var f = await Open();
        await f.Login("STOREKEEPER");
        var key = Guid.NewGuid();
        var draft = (ResourceDto)await f.Documents.Create(new(f.Branch, "RECEIPT", null, null, f.Warehouse,
            null, null, null, null, null, OperationKey: key), Ct);
        var input = new CreateReceiptRequest(f.Branch, f.Warehouse, key, [await DirectReceiptItem(f)]);
        var before = await DirectReceiptCounts(f.Db);
        var error = await Assert.ThrowsAsync<ApiException>(() => f.Documents.CreateReceipt(input, Ct));
        Assert.Equal("IDEMPOTENCY_KEY_REUSED", error.Code);
        Assert.Equal(before, await DirectReceiptCounts(f.Db));
        var draftId = DirectReceiptId(draft);
        Assert.Equal("DRAFT", await f.Db.InventoryDocuments.Where(d => d.DocumentId == draftId).Select(d => d.Status).SingleAsync(Ct));
    }

    [V3DatabaseFact]
    public async Task DirectReceiptPreservesRoleBranchAndWarehouseRestrictions()
    {
        await using var f = await Open();
        await f.Login("STOREKEEPER");
        var input = new CreateReceiptRequest(f.Branch, f.Warehouse, Guid.NewGuid(), [await DirectReceiptItem(f)]);
        var otherWarehouse = await f.Db.Warehouses.Where(w => w.BranchId != f.Branch && w.IsActive).Select(w => w.WarehouseId).FirstAsync(Ct);
        var before = await DirectReceiptCounts(f.Db);
        var warehouseError = await Assert.ThrowsAsync<ApiException>(() => f.Documents.CreateReceipt(input with { DestinationWarehouseId = otherWarehouse }, Ct));
        Assert.Equal("WAREHOUSE_UNAVAILABLE", warehouseError.Code);
        var branchError = await Assert.ThrowsAsync<ApiException>(() => f.Documents.CreateReceipt(input with { BranchId = long.MaxValue }, Ct));
        Assert.Equal(403, branchError.Status);
        await f.Login("HK_STAFF");
        var roleError = await Assert.ThrowsAsync<ApiException>(() => f.Documents.CreateReceipt(input, Ct));
        Assert.Equal(403, roleError.Status);
        Assert.Equal(before, await DirectReceiptCounts(f.Db));
    }

    [V3DatabaseFact]
    public async Task DirectReceiptRejectsMissingKeyEmptyLinesAndOversizedHeaders()
    {
        await using var f = await Open();
        await f.Login("STOREKEEPER");
        var input = new CreateReceiptRequest(f.Branch, f.Warehouse, Guid.NewGuid(), [await DirectReceiptItem(f)]);
        var before = await DirectReceiptCounts(f.Db);
        (CreateReceiptRequest Request, string Code)[] invalid =
        [
            (input with { OperationKey = Guid.Empty }, "OPERATION_KEY_REQUIRED"),
            (input with { Lines = [] }, "DOCUMENT_LINES_REQUIRED"),
            (input with { Lines = null! }, "DOCUMENT_LINES_REQUIRED"),
            (input with { Lines = [null!] }, "DOCUMENT_LINES_REQUIRED"),
            (input with { Lines = Enumerable.Repeat(input.Lines[0], 101).ToArray() }, "DOCUMENT_LINES_REQUIRED"),
            (input with { SupplierName = new string('s', 201) }, "INVALID_FIELD_VALUE"),
            (input with { Reason = new string('r', 2001) }, "INVALID_FIELD_VALUE")
        ];
        foreach (var (request, code) in invalid)
        {
            var error = await Assert.ThrowsAsync<ApiException>(() => f.Documents.CreateReceipt(request, Ct));
            Assert.Equal(400, error.Status);
            Assert.Equal(code, error.Code);
        }
        Assert.Equal(before, await DirectReceiptCounts(f.Db));
    }

    // These tests let Atomic own the transaction. An outer fixture rollback must not
    // conceal a partially committed draft or stock movement after a failed request.
    [V3ConcurrencyFact]
    public async Task DirectReceiptInvalidLaterLineRollsBackAndAllowsCorrectedRetry()
    {
        await using var f = await DirectReceiptCommittedFixture();
        var line = await DirectReceiptItem(f);
        var input = new CreateReceiptRequest(f.Branch, f.Warehouse, Guid.NewGuid(), [line, line]);
        var before = await DirectReceiptCounts(f.Db);
        (ReceiptLineRequest Line, string Code)[] invalid =
        [
            (line with { Quantity = 0 }, "INVALID_QUANTITY"),
            (line with { UnitId = long.MaxValue }, "UNIT_UNAVAILABLE"),
            (line with { ItemId = long.MaxValue }, "ITEM_UNAVAILABLE"),
            (line with { ExpiresOn = DateOnly.FromDateTime(f.Clock.GetUtcNow().UtcDateTime.AddHours(7)).AddDays(-1) }, "EXPIRY_BEFORE_RECEIPT")
        ];
        foreach (var (badLine, code) in invalid)
        {
            await using var workerDb = RaceDb();
            var worker = new Fixture(workerDb, null) { Actor = f.Actor, Clock = f.Clock };
            var error = await Assert.ThrowsAsync<ApiException>(() => worker.Documents.CreateReceipt(input with { Lines = [line, badLine] }, Ct));
            Assert.Equal(code, error.Code);
            Assert.Null(workerDb.Database.CurrentTransaction);
            Assert.Equal(before, await DirectReceiptCounts(f.Db));
        }
        var posted = await f.Documents.CreateReceipt(input, Ct);
        Assert.Equal("POSTED", DirectReceiptFields(posted).GetProperty("status").GetString());
        Assert.Equal(before.Documents + 1, await f.Db.InventoryDocuments.CountAsync(Ct));
    }

    [V3ConcurrencyFact]
    public async Task DirectReceiptFinalAuditFailureRollsBackPostedLedgerAndBatches()
    {
        await using var f = await DirectReceiptCommittedFixture();
        var input = new CreateReceiptRequest(f.Branch, f.Warehouse, Guid.NewGuid(), [await DirectReceiptItem(f)]);
        var before = await DirectReceiptCounts(f.Db);
        var failure = new DirectReceiptAuditFailure();
        await using (var workerDb = new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>()
            .UseSqlServer(f.Db.Database.GetConnectionString()).AddInterceptors(failure).Options))
        {
            var worker = new Fixture(workerDb, null) { Actor = f.Actor, Clock = f.Clock };
            var error = await Assert.ThrowsAsync<DbUpdateException>(() => worker.Documents.CreateReceipt(input, Ct));
            Assert.IsType<InvalidOperationException>(error.InnerException);
            Assert.True(failure.ReachedReceiptAudit);
            Assert.Null(workerDb.Database.CurrentTransaction);
        }
        Assert.Equal(before, await DirectReceiptCounts(f.Db));
        var posted = await f.Documents.CreateReceipt(input, Ct);
        Assert.Equal("POSTED", DirectReceiptFields(posted).GetProperty("status").GetString());
        Assert.Equal(before.Documents + 1, await f.Db.InventoryDocuments.CountAsync(Ct));
    }

    [V3ConcurrencyFact]
    public async Task DirectReceiptConcurrentRetryCommitsExactlyOneDocument()
    {
        await using var f = await DirectReceiptCommittedFixture();
        var input = new CreateReceiptRequest(f.Branch, f.Warehouse, Guid.NewGuid(), [await DirectReceiptItem(f)]);
        var before = await DirectReceiptCounts(f.Db);
        using var ready = new CountdownEvent(2);
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var tasks = Enumerable.Range(0, 2).Select(async _ =>
        {
            await using var workerDb = RaceDb();
            await workerDb.Database.OpenConnectionAsync(Ct);
            var session = ((SqlConnection)workerDb.Database.GetDbConnection()).ServerProcessId;
            var worker = new Fixture(workerDb, null) { Actor = f.Actor, Clock = f.Clock };
            ready.Signal();
            await release.Task.WaitAsync(TimeSpan.FromSeconds(30));
            var result = await worker.Documents.CreateReceipt(input, Ct);
            return (Session: session, DocumentId: DirectReceiptId(result), Status: DirectReceiptFields(result).GetProperty("status").GetString());
        }).ToArray();
        try { Assert.True(await Task.Run(() => ready.Wait(TimeSpan.FromSeconds(30)))); }
        finally { release.TrySetResult(); }
        var results = await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(120));
        Assert.Equal(2, results.Select(r => r.Session).Distinct().Count());
        Assert.Single(results.Select(r => r.DocumentId).Distinct());
        Assert.All(results, r => Assert.Equal("POSTED", r.Status));
        var after = await DirectReceiptCounts(f.Db);
        Assert.Equal(before.Documents + 1, after.Documents);
        Assert.Equal(before.Lines + 1, after.Lines);
        Assert.Equal(before.Movements + 1, after.Movements);
        Assert.Equal(before.Batches + 1, after.Batches);
        Assert.Equal(before.Entries + 1, after.Entries);
        Assert.Equal(1, await f.Db.AuditLogs.CountAsync(a => a.EntityType == "DirectReceipt" && a.OperationKey == input.OperationKey, Ct));
    }

    private static JsonElement DirectReceiptFields(ResourceDto result) => JsonSerializer.SerializeToElement(result, DirectReceiptJson).GetProperty("fields");
    private static long DirectReceiptId(ResourceDto result) => DirectReceiptFields(result).GetProperty("documentId").GetInt64();

    private static async Task<ReceiptLineRequest> DirectReceiptItem(Fixture f)
    {
        var item = await (from i in f.Db.InventoryItems.AsNoTracking()
            join p in f.Db.ItemLifecycleProfiles on i.ItemId equals p.ItemId
            join u in f.Db.ReferenceValues on i.BaseUnitId equals u.ReferenceId
            where p.BranchId == f.Branch && p.Classification == "CONSUMABLE" && i.IsActive && u.IsActive && u.Kind == "UOM"
            orderby i.ItemId select new { i.ItemId, i.BaseUnitId }).FirstAsync(Ct);
        return new(item.ItemId, item.BaseUnitId, 2, DateOnly.FromDateTime(f.Clock.GetUtcNow().UtcDateTime.AddHours(7)).AddDays(60));
    }

    private static async Task<Fixture> DirectReceiptCommittedFixture()
    {
        var db = RaceDb();
        var f = new Fixture(db, null) { Branch = await db.Branches.Where(b => b.IsActive).MinAsync(b => b.BranchId, Ct) };
        f.Warehouse = await db.Warehouses.Where(w => w.BranchId == f.Branch && w.IsActive).Select(w => w.WarehouseId).SingleAsync(Ct);
        await f.Login("STOREKEEPER");
        return f;
    }

    private sealed record DirectReceiptState(int Documents, int Lines, int Events, int Movements, int Batches, int Entries, int Audits, int Notifications);
    private static async Task<DirectReceiptState> DirectReceiptCounts(HotelOpsCompactDbContext db) => new(
        await db.InventoryDocuments.CountAsync(Ct), await db.InventoryDocumentLines.CountAsync(Ct),
        await db.DocumentEvents.CountAsync(Ct), await db.StockMovements.CountAsync(Ct),
        await db.StockBatches.CountAsync(Ct), await db.StockBatchEntries.CountAsync(Ct),
        await db.AuditLogs.CountAsync(Ct), await db.Notifications.CountAsync(Ct));

    private sealed class DirectReceiptAuditFailure : DbCommandInterceptor
    {
        public bool ReachedReceiptAudit { get; private set; }
        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand command, CommandEventData eventData,
            InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
        {
            if (command.CommandText.Contains("INSERT INTO [audit_logs]")
                && command.Parameters.Cast<DbParameter>().Any(p => Equals(p.Value, "DirectReceipt")))
            {
                ReachedReceiptAudit = true;
                throw new InvalidOperationException("Injected failure while saving the direct receipt audit");
            }
            return base.ReaderExecutingAsync(command, eventData, result, cancellationToken);
        }
    }
}
