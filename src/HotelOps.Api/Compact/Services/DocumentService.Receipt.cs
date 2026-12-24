using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    private sealed record DirectReceiptSnapshot(CreateReceiptRequest Request, ResourceDto Document);

    public Task<ResourceDto> CreateReceipt(CreateReceiptRequest input, CancellationToken ct) => atomic.Run(async () =>
    {
        Output.Key(input.OperationKey);
        var lines = input.Lines ?? throw new ApiException(400, "DOCUMENT_LINES_REQUIRED");
        Output.Require(lines.Count is > 0 and <= 100
            && lines.All(line => line is not null), "DOCUMENT_LINES_REQUIRED", 400);
        Output.Require(lines.All(line => line.Quantity is > 0 and < 10000000000000m
            && decimal.Round(line.Quantity, 6) == line.Quantity), "INVALID_QUANTITY", 400);
        Output.Require(input.SupplierName is null or { Length: <= 200 }
            && input.Reason is null or { Length: <= 2000 }, "INVALID_FIELD_VALUE", 400);

        // Acquire the posting lock before reading the retry receipt or writing a draft.
        // Nested Create/Line/Act calls join this transaction and cannot commit separately.
        await StaffSupplyService.Lock(db, ct);
        await access.RequireRolePermission("STOREKEEPER", Permission("RECEIPT", "post"), input.BranchId, ct);
        var previous = await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a =>
            a.EntityType == "DirectReceipt" && a.ActorUserId == actor.Id && a.OperationKey == input.OperationKey, ct);
        if (previous is not null)
        {
            var saved = JsonSerializer.Deserialize<DirectReceiptSnapshot>(previous.AfterJson!)!;
            Output.Require(SameReceiptRequest(saved.Request, input), "IDEMPOTENCY_KEY_REUSED", 409);
            return saved.Document;
        }
        // A key from a legacy document command must not become a new direct receipt.
        Output.Require(!await db.DocumentEvents.AnyAsync(e => e.ActorUserId == actor.Id
            && e.OperationKey == input.OperationKey, ct), "IDEMPOTENCY_KEY_REUSED", 409);

        var created = (ResourceDto)await Create(new CreateDocumentRequest(input.BranchId, "RECEIPT",
            null, null, input.DestinationWarehouseId, null, null, input.SupplierName, input.Reason, null), ct);
        var id = Convert.ToInt64(created.Fields["documentId"]);
        var document = await db.InventoryDocuments.SingleAsync(d => d.DocumentId == id, ct);
        foreach (var line in lines)
        {
            await Line(id, null, new DocumentLineRequest(Convert.ToBase64String(document.RowVersion),
                line.ItemId, line.UnitId, line.Quantity, null, null, ExpiresOn: line.ExpiresOn), ct);
        }
        var posted = (ResourceDto)await Act(id, "post", new ActionRequest(
            Convert.ToBase64String(document.RowVersion), input.OperationKey, input.Reason), ct);
        audit.Add("DirectReceipt", id, "POST", input.BranchId,
            after: new DirectReceiptSnapshot(input, posted), key: input.OperationKey);
        await db.SaveChangesAsync(ct);
        return posted;
    }, ct);

    private static bool SameReceiptRequest(CreateReceiptRequest saved, CreateReceiptRequest input) =>
        saved.BranchId == input.BranchId && saved.DestinationWarehouseId == input.DestinationWarehouseId
        && saved.SupplierName == input.SupplierName && saved.Reason == input.Reason
        && saved.OperationKey == input.OperationKey && saved.Lines.SequenceEqual(input.Lines);
}
