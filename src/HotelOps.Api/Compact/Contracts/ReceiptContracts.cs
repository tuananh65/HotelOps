using System.ComponentModel.DataAnnotations;

namespace HotelOps.Api.Compact.Contracts;

public sealed record CreateReceiptRequest(
    long BranchId,
    long DestinationWarehouseId,
    Guid OperationKey,
    [Required, MinLength(1), MaxLength(100)] IReadOnlyList<ReceiptLineRequest> Lines,
    [StringLength(200)] string? SupplierName = null,
    [StringLength(2000)] string? Reason = null);

public sealed record ReceiptLineRequest(long ItemId, long UnitId, [WholeNumber] decimal Quantity, DateOnly? ExpiresOn = null);
