using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    // Real SQL service entry points; these tests intentionally bypass Derive.
    private static async Task<InventoryDocument> DirectIssue(Fixture f, long? requestId, long? sourceLineId, decimal quantity)
    {
        var (item, unit) = await f.Reusable();
        var created = (ResourceDto)await f.Documents.Create(new(f.Branch, "ISSUE", null, f.Warehouse,
            null, requestId, null, null, "Direct issue validation", null), Ct);
        var id = Convert.ToInt64(created.Fields["documentId"]);
        var issue = await f.Db.InventoryDocuments.SingleAsync(d => d.DocumentId == id);
        await f.Documents.Line(id, null, new(Convert.ToBase64String(issue.RowVersion), item, unit, quantity, null, sourceLineId), Ct);
        return issue;
    }

    private static async Task<(int Stock, int Reusable, decimal Quantity)> DirectStockSnapshot(Fixture f) =>
        (await f.Db.StockMovements.CountAsync(), await f.Db.ReusableMovements.CountAsync(),
            await f.Db.ReusablePositions.SumAsync(p => p.Quantity));

    [V3DatabaseFact]
    public async Task DirectIssueWithoutSourceCannotPostOrMoveStock()
    {
        await using var f = await Open();
        await f.Login("STOREKEEPER");
        var before = await DirectStockSnapshot(f);
        var issue = await DirectIssue(f, null, null, 1);
        var error = await Assert.ThrowsAsync<ApiException>(() => f.Documents.Act(issue.DocumentId, "post",
            new(Convert.ToBase64String(issue.RowVersion), Guid.NewGuid()), Ct));
        Assert.Equal("SOURCE_DOCUMENT_REQUIRED", error.Code);
        Assert.Null(issue.PostedAt);
        Assert.Equal("DRAFT", issue.Status);
        Assert.Equal(before, await DirectStockSnapshot(f));
    }

    [V3DatabaseFact]
    public async Task DirectIssueAgainstPendingRequestCannotPostOrMoveStock()
    {
        await using var f = await Open();
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var request = await f.Request(3);
        var line = await f.Db.InventoryDocumentLines.SingleAsync(l => l.DocumentId == request.DocumentId);
        await f.Login("STOREKEEPER");
        var before = await DirectStockSnapshot(f);
        var issue = await DirectIssue(f, request.DocumentId, line.LineId, 2);
        var error = await Assert.ThrowsAsync<ApiException>(() => f.Documents.Act(issue.DocumentId, "post",
            new(Convert.ToBase64String(issue.RowVersion), Guid.NewGuid()), Ct));
        Assert.Equal("APPROVED_REQUEST_REQUIRED", error.Code);
        Assert.Equal("PENDING_APPROVAL", request.Status);
        Assert.Null(issue.PostedAt);
        Assert.Equal(before, await DirectStockSnapshot(f));
    }

    [V3DatabaseFact]
    public Task DirectIssueOverApprovedQuantityIsRejectedByDatabaseWithoutStockDelta() => DirectOverApproval(false);

    [V3DatabaseFact]
    public Task DirectIssueSplitLinesCannotExceedApprovalInAggregate() => DirectOverApproval(true);

    private static async Task DirectOverApproval(bool split)
    {
        var f = await Open();
        try
        {
            var baseline = await DirectStockSnapshot(f);
            await f.Login("HOUSEKEEPING_SUPERVISOR");
            var request = await f.Request(3);
            var line = await f.Db.InventoryDocumentLines.SingleAsync(l => l.DocumentId == request.DocumentId);
            await f.Login("STOREKEEPER");
            await f.Documents.Act(request.DocumentId, "approve", new(Convert.ToBase64String(request.RowVersion),
                Guid.NewGuid(), ApprovedLines: [new(line.LineId, 3)]), Ct);
            var issue = await DirectIssue(f, request.DocumentId, line.LineId, split ? 2 : 4);
            if (split)
                await f.Documents.Line(issue.DocumentId, null, new(Convert.ToBase64String(issue.RowVersion),
                    line.ItemId, line.UnitId, 2, null, line.LineId), Ct);

            var error = await Assert.ThrowsAnyAsync<Exception>(() => f.Documents.Act(issue.DocumentId, "post",
                new(Convert.ToBase64String(issue.RowVersion), Guid.NewGuid()), Ct));
            var serviceError=Assert.IsType<ApiException>(error);
            Assert.Equal("SOURCE_QUANTITY_EXCEEDED",serviceError.Code);
            Assert.Equal(baseline,await DirectStockSnapshot(f));
            // Current service now rejects earlier. Independently bypass the
            // service to retain the original database-trigger regression.
            issue.Status="POSTED";issue.PostedBy=f.Actor.Id;issue.PostedAt=f.Clock.GetUtcNow().UtcDateTime;
            await f.Db.SaveChangesAsync(Ct);
            foreach(var issuedLine in await f.Db.InventoryDocumentLines.Where(l=>l.DocumentId==issue.DocumentId).ToArrayAsync(Ct))
                f.Db.StockMovements.Add(new StockMovement{BranchId=f.Branch,LineId=issuedLine.LineId,
                    WarehouseId=f.Warehouse,ItemId=issuedLine.ItemId,SignedBaseQty=-issuedLine.ActualQty*issuedLine.ConversionFactor,
                    CreatedBy=f.Actor.Id,OccurredAt=f.Clock.GetUtcNow().UtcDateTime});
            error=await Assert.ThrowsAnyAsync<Exception>(()=>f.Db.SaveChangesAsync(Ct));
            SqlException? sql = null;
            for (Exception? cause = error; cause != null; cause = cause.InnerException)
                if (cause is SqlException found) { sql = found; break; }
            Assert.NotNull(sql);
            Assert.Equal(51211, sql.Number);
            // THROW in the trigger can abort the outer fixture transaction. Dispose it
            // before querying persisted state; no mutation is committed by this test.
            var transaction = f.Db.Database.CurrentTransaction!;
            try { await transaction.RollbackAsync(Ct); }
            catch (InvalidOperationException) when (sql.Number == 51211) { }
            await transaction.DisposeAsync();
            f.Db.ChangeTracker.Clear();
            Assert.Equal(baseline, await DirectStockSnapshot(f));
            Assert.False(await f.Db.InventoryDocuments.AnyAsync(d => d.DocumentId == issue.DocumentId));
        }
        finally
        {
            if (f.Db.Database.CurrentTransaction is { } transaction)
            {
                try { await transaction.RollbackAsync(Ct); }
                catch (InvalidOperationException) { }
                await transaction.DisposeAsync();
            }
            await f.Db.DisposeAsync();
        }
    }

    [V3DatabaseFact]
    public async Task DirectWarehouseToRoomReusableMoveRequiresApprovedRequest()
    {
        await using var f = await Open();
        await f.Login("STOREKEEPER");
        var (item, _) = await f.Reusable();
        var source = await f.Db.ReusablePositions.SingleAsync(p => p.WarehouseId == f.Warehouse && p.ItemId == item && p.Status == "READY");
        var before = await DirectStockSnapshot(f);
        var quantity = source.Quantity;
        var room = await f.Room();
        var service = new ReusableInventoryService(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock,
            f.Notifications, new(f.Db, f.Notifications, f.Clock));
        var error = await Assert.ThrowsAsync<ApiException>(() => service.Move(source.PositionId,
            new(Convert.ToBase64String(source.RowVersion), Guid.NewGuid(), 1, "IN_USE", null,
                room, null, "Direct warehouse room bypass"), Ct));
        Assert.Equal("USE_APPROVED_MATERIAL_REQUEST", error.Code);
        Assert.Equal(409, error.Status);
        Assert.Equal(quantity, source.Quantity);
        Assert.Equal(before, await DirectStockSnapshot(f));
    }
}
