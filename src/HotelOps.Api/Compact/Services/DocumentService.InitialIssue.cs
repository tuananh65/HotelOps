using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    internal static bool IsInitialDuty(string? json) =>
        ReadDuty(json) is { Initial: true, AssignmentId: > 0 };

    private async Task<bool> IsInitialRequest(InventoryDocument request, CancellationToken ct)
    {
        if (request.Kind != "MATERIAL_REQUEST" || request.SourceWorkId != null ||
            request.ReceivingRoomId != null || request.SourceWarehouseId == null) return false;
        var json = await db.AuditLogs.AsNoTracking().Where(a => a.EntityType == "PersonalMaterialRequest"
            && a.Action == "REQUESTED" && a.BranchId == request.BranchId
            && a.ActorUserId == request.CreatedBy && a.EntityKey == request.DocumentId.ToString())
            .Select(a => a.AfterJson).SingleOrDefaultAsync(ct);
        return IsInitialDuty(json);
    }

    /// <summary>Requests with issued goods the requester has not counted in full.</summary>
    internal static IQueryable<long> AwaitingReceipt(HotelOpsCompactDbContext db, long[] requestIds) =>
        (from issue in db.InventoryDocuments.AsNoTracking()
            join line in db.InventoryDocumentLines on issue.DocumentId equals line.DocumentId
            where issue.SourceDocumentId != null && requestIds.Contains(issue.SourceDocumentId.Value)
                && issue.Kind == "ISSUE" && issue.PostedAt != null
                && !db.StockMovements.Any(m => m.LineId == line.LineId
                    && db.StockMovements.Any(r => r.ReversalOfMovementId == m.MovementId))
                && line.BaseQty > (db.StaffSupplyLedgers.Where(l => l.DocumentLineId == line.LineId && l.Kind == "ADDITIONAL")
                        .Sum(l => (decimal?)l.Quantity) ?? 0)
                    + (db.ReusableMovements.Where(m => m.DocumentLineId == line.LineId && m.Kind == "RECEIPT")
                        .Sum(m => (decimal?)m.Quantity) ?? 0)
            select issue.SourceDocumentId.Value).Distinct();

    private async Task<PersonalMaterialOption[]> InitialExtras(InventoryDocument request, long[] existing, CancellationToken ct)
    {
        var options = await RequestWorkflowService.PersonalMaterialItems(db, request.BranchId, request.SourceWarehouseId)
            .ToArrayAsync(ct);
        return options.Where(item => !existing.Contains(item.ItemId) &&
            (RequestWorkflowService.PersonalStockRequestEligible(item.Code, item.CategoryCode, item.Classification)
             || item is { Classification: "REUSABLE", CategoryCode: "LINEN", UnitCode: "P0-EACH" })).ToArray();
    }

    private async Task<List<object>> InitialOptions(InventoryDocument request, long[] existing, CancellationToken ct)
    {
        var result = new List<object>();
        var warehouse = request.SourceWarehouseId!.Value;
        foreach (var item in await InitialExtras(request, existing, ct))
        {
            var balance = await db.StockMovements.Where(m => m.WarehouseId == warehouse && m.ItemId == item.ItemId)
                .SumAsync(m => m.SignedBaseQty, ct);
            var availableQty = await StockBatchAccounting.Available(db, warehouse, item.ItemId, clock.GetUtcNow().UtcDateTime, ct);
            result.Add(new { item.ItemId, item.Name, item.Unit, balance, availableQty, item.Classification });
        }
        return result;
    }

    public Task<ResourceDto> DecideInitialIssue(long id, InitialIssueRequest input, CancellationToken ct) => atomic.Run(async () =>
    {
        Output.Key(input.OperationKey);
        await StaffSupplyService.Lock(db, ct);
        var request = await Load(id, "read", ct);
        Output.Require(await IsInitialRequest(request, ct), "EMPLOYEE_ISSUE_REQUIRED", 409);
        var pending = request.Status == "PENDING_APPROVAL" && request.ApprovedBy == null;
        if (pending || input.Wait) await ApprovalAuthority(request, ct);
        if (!input.Wait) await RequireIssueAuthority(request.BranchId, ct);
        Output.Require(input.ExtraItems is { Count: <= 100 } && input.Lines is { Count: <= 100 }
            && input.ExtraItems.All(x => x != null && SupplyMath.ValidQuantity(x.Quantity) && x.Quantity is > 0 and < 10000000000000m)
            && input.Lines.All(x => x != null && SupplyMath.ValidQuantity(x.Quantity)), "INVALID_QUANTITY", 400);

        var previous = await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a => a.EntityType == "InitialIssue"
            && a.ActorUserId == actor.Id && a.OperationKey == input.OperationKey, ct);
        if (previous != null)
        {
            var saved = JsonSerializer.Deserialize<InitialIssueRequest>(previous.AfterJson!)!;
            Output.Require(previous.EntityKey == id.ToString() && previous.BranchId == request.BranchId
                && saved.RowVersion == input.RowVersion && saved.Wait == input.Wait
                && saved.Lines.SequenceEqual(input.Lines) && saved.ExtraItems.SequenceEqual(input.ExtraItems),
                "IDEMPOTENCY_KEY_REUSED", 409);
            return Output.Record(request);
        }
        Output.Version(request.RowVersion, input.RowVersion);
        Output.Require(!await db.DocumentEvents.AnyAsync(e => e.DocumentId == id && e.ActorUserId == actor.Id
            && e.OperationKey == input.OperationKey, ct), "IDEMPOTENCY_KEY_REUSED", 409);
        Output.Require(request.ClosedAt == null && (pending || (!input.Wait && input.ExtraItems.Count == 0
            && request.Status is "APPROVED" or "PARTIALLY_ISSUED")), "INVALID_DOCUMENT_TRANSITION");
        var lines = await db.InventoryDocumentLines.AsNoTracking().Where(l => l.DocumentId == id).ToArrayAsync(ct);
        var items = lines.Select(l => l.ItemId).Concat(input.ExtraItems.Select(x => x.ItemId)).ToArray();
        Output.Require(lines.Length > 0 && items.Length <= 100 && items.Distinct().Count() == items.Length,
            "DUPLICATE_LINE_ITEM", 400);
        Output.Require(input.Wait ? input.Lines.Count == 0 :
            input.Lines.Any(l => l.Quantity > 0) && input.Lines.Count == items.Length
            && items.ToHashSet().SetEquals(input.Lines.Select(x => x.ItemId)), "DOCUMENT_LINES_REQUIRED", 400);

        var quantities = input.Lines.ToDictionary(l => l.ItemId, l => l.Quantity);
        var fractional = input.Lines.Concat(input.ExtraItems).Where(l => l.Quantity != decimal.Truncate(l.Quantity))
            .Select(l => l.ItemId).Distinct().ToArray();
        if (fractional.Length > 0)
            Output.Require(await db.ItemLifecycleProfiles.CountAsync(p => p.BranchId == request.BranchId
                && fractional.Contains(p.ItemId) && p.Classification == "CONSUMABLE", ct) == fractional.Length,
                "SUPPLY_WHOLE_QUANTITY_REQUIRED", 400);

        if (input.ExtraItems.Count > 0)
        {
            var options = await InitialExtras(request, lines.Select(l => l.ItemId).ToArray(), ct);
            var number = lines.Max(l => l.LineNo);
            foreach (var extra in input.ExtraItems)
            {
                var item = options.SingleOrDefault(i => i.ItemId == extra.ItemId)
                    ?? throw new ApiException(400, "MATERIAL_ITEM_NOT_ELIGIBLE");
                db.InventoryDocumentLines.Add(new InventoryDocumentLine
                {
                    DocumentId = id, BranchId = request.BranchId, LineNo = ++number,
                    ItemId = item.ItemId, UnitId = item.UnitId, ConversionFactor = 1,
                    RequestedQty = extra.Quantity, ActualQty = extra.Quantity
                });
            }
        }
        audit.Add("InitialIssue", id, pending ? "APPROVED" : "ISSUED", request.BranchId,
            after: input, key: input.OperationKey);
        await db.SaveChangesAsync(ct);
        if (pending)
        {
            await ValidateLinenFulfillment(request, ct);
            await Act(id, "approve", new(input.RowVersion, input.Wait ? input.OperationKey : Guid.NewGuid()), ct);
        }
        if (!input.Wait)
            await ConfirmPersonalIssue(id, new(Convert.ToBase64String(request.RowVersion), input.OperationKey), ct, quantities);
        return Output.Record(request);
    }, ct);
}
