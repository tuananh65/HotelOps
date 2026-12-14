namespace HotelOps.Api.Compact.Contracts;

public sealed record SaveSupplyConfigurationRequest(long BranchId,long? ItemId,long? AssetId,string SupplyGroup,long? WarehouseId,long? UnitId,decimal InitialQuantity,decimal MinimumStock,decimal PerGuestQuantity,bool IsActive,string? RowVersion);
public sealed record SupplyConfigurationDto(long ConfigurationId,long BranchId,long? ItemId,long? AssetId,string Code,string Name,string SupplyGroup,long? WarehouseId,long? UnitId,string? Unit,decimal InitialQuantity,decimal MinimumStock,decimal PerGuestQuantity,bool IsActive,int Revision,long UpdatedBy,DateTime UpdatedAt,string RowVersion);
public sealed record StaffSupplyBalanceDto(long BalanceId,long ItemId,string Code,string Name,long UnitId,long WarehouseId,decimal InitialTarget,decimal InitialIssued,decimal AdditionalIssued,decimal Reserved,decimal Used,decimal Returned,decimal Remaining,decimal Available,string RowVersion);
public sealed record StaffSupplyAllocationDto(long AllocationId,long BranchId,long UserId,long AssignmentId,string Status,string? ShortageReason,DateTime CreatedAt,DateTime? ClosedAt,string RowVersion,IReadOnlyList<StaffSupplyBalanceDto> Items,DateTime? ReturnDueAt=null,IReadOnlyList<StaffReusableBalanceDto>? ReusableItems=null);
public sealed record StaffReusableBalanceDto(long PositionId,long ItemId,string Code,string Name,string Status,decimal Quantity);
public sealed record SupplyLedgerDto(long LedgerId,long ItemId,string Kind,decimal Quantity,long? WorkId,long? ReservationId,long? DocumentLineId,long ActorUserId,DateTime OccurredAt);
public sealed record SupplyIssueQuantity(long ItemId,decimal Quantity);
public sealed record ConfirmMaterialReceiptRequest(Guid OperationKey,IReadOnlyList<MaterialReceiptLine> Lines,string? DiscrepancyReason=null);
public sealed record MaterialReceiptLine(long LineId,decimal Quantity);
public sealed record RequestMaterialReturnRequest(Guid OperationKey,long BalanceId,decimal Quantity,string Condition,string Reason,long? PositionId=null,long? WarehouseId=null);
public sealed record ConfirmMaterialReturnRequest(Guid OperationKey,decimal Quantity,string Condition);
public sealed record RecordMaterialUseRequest(Guid OperationKey,IReadOnlyList<MaterialUseLine> Lines,string? Note=null,IReadOnlyList<SupplyIssueQuantity>? RoomUsableQuantities=null,bool Additional=false);
public sealed record MaterialUseLine(long BalanceId,decimal Quantity);
public sealed record PersonalMaterialUseRequest(string RowVersion,Guid OperationKey,decimal Quantity,string? Note=null);
public sealed record WorkMaterialRequest(Guid OperationKey,long WarehouseId,long DepartmentId,long ItemId,decimal Quantity,string Reason);
public sealed record SaveStockMinimumRequest(long BranchId,long WarehouseId,long ItemId,decimal MinimumStock,string? RowVersion,string? ConfigurationRowVersion);
