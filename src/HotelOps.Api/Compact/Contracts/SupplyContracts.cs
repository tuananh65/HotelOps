using System.Text.Json.Serialization;

namespace HotelOps.Api.Compact.Contracts;

public sealed record SaveSupplyConfigurationRequest(long BranchId,long? ItemId,long? AssetId,string SupplyGroup,long? WarehouseId,long? UnitId,[WholeNumber] decimal InitialQuantity,[WholeNumber] decimal MinimumStock,[WholeNumber] decimal PerGuestQuantity,bool IsActive,string? RowVersion);
public sealed record SupplyConfigurationDto(long ConfigurationId,long BranchId,long? ItemId,long? AssetId,string Code,string Name,string SupplyGroup,long? WarehouseId,long? UnitId,string? Unit,decimal InitialQuantity,decimal MinimumStock,decimal PerGuestQuantity,bool IsActive,int Revision,long UpdatedBy,DateTime UpdatedAt,string RowVersion)
{
    public string? UpdatedByName { get; init; }
}
public sealed record StaffSupplyBalanceDto(long BalanceId,long ItemId,string Code,string Name,long UnitId,long WarehouseId,decimal InitialTarget,decimal InitialIssued,decimal AdditionalIssued,decimal Reserved,decimal Used,decimal Returned,decimal Remaining,decimal Available,string RowVersion);
public sealed record StaffSupplyAllocationDto(long AllocationId,long BranchId,long UserId,long AssignmentId,string Status,string? ShortageReason,DateTime CreatedAt,DateTime? ClosedAt,string RowVersion,IReadOnlyList<StaffSupplyBalanceDto> Items,DateTime? ReturnDueAt=null,IReadOnlyList<StaffReusableBalanceDto>? ReusableItems=null);
public sealed record StaffReusableBalanceDto(long PositionId,long ItemId,string Code,string Name,string Status,decimal Quantity)
{
    public decimal InitialIssued { get; init; }
    public decimal AdditionalIssued { get; init; }
    public decimal Used { get; init; }
    public decimal Returned { get; init; }
}
public sealed record SupplyLedgerDto(long LedgerId,long ItemId,string Kind,decimal Quantity,long? WorkId,long? ReservationId,long? DocumentLineId,long ActorUserId,DateTime OccurredAt);
public sealed record SupplyIssueQuantity(long ItemId,[WholeNumber] decimal Quantity);
public sealed record InitialIssueRequest(string RowVersion, Guid OperationKey, bool Wait,
    IReadOnlyList<SupplyIssueQuantity> Lines, IReadOnlyList<SupplyIssueQuantity> ExtraItems);
public sealed record ConfirmMaterialReceiptRequest(Guid OperationKey,IReadOnlyList<MaterialReceiptLine> Lines,string? DiscrepancyReason=null);
public sealed record MaterialReceiptLine(long LineId, decimal Quantity,
    // Preserve the serialized payload for retries of receipts recorded before line reasons.
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    string? DiscrepancyReason = null);
public sealed record RequestMaterialReturnRequest(Guid OperationKey,long BalanceId,decimal Quantity,string Condition,string Reason,long? PositionId=null,long? WarehouseId=null);
public sealed record ConfirmMaterialReturnRequest(Guid OperationKey,decimal Quantity,string Condition);
public sealed record RecordMaterialUseRequest(Guid OperationKey,IReadOnlyList<MaterialUseLine> Lines,string? Note=null,IReadOnlyList<SupplyIssueQuantity>? RoomUsableQuantities=null,bool Additional=false);
public sealed record MaterialUseLine(long BalanceId,decimal Quantity);
public sealed record PersonalMaterialUseRequest(string RowVersion,Guid OperationKey,decimal Quantity,string? Note=null);
public sealed record WorkMaterialRequest(
    Guid OperationKey, long WarehouseId = 0, long DepartmentId = 0, long ItemId = 0,
    [WholeNumber] decimal Quantity = 0, string? Reason = null,
    // Preserve the audit payload for retries of existing single-item requests.
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    IReadOnlyList<SupplyIssueQuantity>? Lines = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)]
    bool Draft = false);
/// <summary>Lines left out keep the saved quantities, for example when sending a draft unchanged.</summary>
public sealed record UpdateWorkMaterialRequest(Guid OperationKey, string RowVersion,
    IReadOnlyList<SupplyIssueQuantity>? Lines = null, bool Submit = false);
public sealed record SaveStockMinimumRequest(long BranchId,long WarehouseId,long ItemId,[WholeNumber] decimal MinimumStock,string? RowVersion,string? ConfigurationRowVersion);
