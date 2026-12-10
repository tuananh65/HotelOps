# 4.6.3 Kiểu request/response

[Mục lục SDS](../SDS_HotelOps.md) · [API](api.md). Chữ ký nguồn giữ validation/default; nullability của C# không thay kiểm nghiệp vụ. JSON dùng camelCase. Không tự xuất bản entity như một DTO ổn định.

## 4.6.3.1 RoomIssueRequests

[src/HotelOps.Api/Compact/Contracts/RoomIssueRequests.cs](../../src/HotelOps.Api/Compact/Contracts/RoomIssueRequests.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `RoomIssueCreateRequest` | `public sealed record RoomIssueCreateRequest(long BranchId,long RoomId,long TypeId,long? AssetId,long? ItemId, [Required] string RoomRowVersion,Guid OperationKey,[StringLength(2000)] string? Note, decimal Quantity=1,string Impact="READINESS",long? CleaningWorkId=null,long? DetectedByUserId=null)` |
| `RoomIssueTypeRequest` | `public sealed record RoomIssueTypeRequest(string Kind,[Required,StringLength(120,MinimumLength=1)] string Name, bool IsActive,string? RowVersion=null,[StringLength(2000)] string? Description=null, RoomIssueImpactOption[]? Impacts=null,bool RequireNote=false,long? ReferenceId=null,bool CreateNew=false)` |
| `RoomIssueImpactOption` | `public sealed record RoomIssueImpactOption(string Code,[Required,StringLength(120,MinimumLength=1)] string Name,bool IsActive)` |
| `LegacyRoomIssueRecoveryRequest` | `public sealed record LegacyRoomIssueRecoveryRequest([Required] string RowVersion,[Required] string RoomRowVersion, Guid OperationKey,long AssetId,[Required,StringLength(2000)] string Note)` |
| `RoomIssueActionRequest` | `public sealed record RoomIssueActionRequest([Required] string RowVersion,Guid OperationKey, [StringLength(2000)] string? Note=null,long? UserId=null,long? DocumentId=null,string? RoomRowVersion=null, long? DepartmentId=null,long? ItemId=null,long? UnitId=null,decimal? Quantity=null,long? WarehouseId=null,bool ExternalRepair=false,long? ChecklistTemplateId=null,decimal ReturnedQuantity=0,long? ReplacementAssetId=null)` |
| `RoomIssueBatchLine` | `public sealed record RoomIssueBatchLine(long? ItemId,long? AssetId,decimal Quantity=1)` |
| `RoomIssueBatchRequest` | `public sealed record RoomIssueBatchRequest(long BranchId,long RoomId,long TypeId, [Required] string RoomRowVersion,Guid OperationKey,[Required] RoomIssueBatchLine[] Lines, [StringLength(2000)] string? Note=null,string Impact="READINESS",long? CleaningWorkId=null,long? DetectedByUserId=null)` |

## 4.6.3.2 RoomSupplyAssessmentContracts

[src/HotelOps.Api/Compact/Contracts/RoomSupplyAssessmentContracts.cs](../../src/HotelOps.Api/Compact/Contracts/RoomSupplyAssessmentContracts.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `RoomSupplyAssessmentLine` | `public sealed record RoomSupplyAssessmentLine(long ItemId,string ItemName,decimal StandardQuantity,decimal? UsableQuantity, decimal? RequiredQuantity,decimal AvailableQuantity,decimal? ShortageQuantity,long UnitId,string UnitCode,bool? IntegerOnly)` |
| `RoomSupplyAssessmentDto` | `public sealed record RoomSupplyAssessmentDto(long WorkId,long RoomId,bool Confirmed,bool ReadOnly,long? ExecutionId, string RowVersion,long? AllocationId,IReadOnlyList<RoomSupplyAssessmentLine> Lines,bool Historical=false)` |

## 4.6.3.3 SupplyContracts

[src/HotelOps.Api/Compact/Contracts/SupplyContracts.cs](../../src/HotelOps.Api/Compact/Contracts/SupplyContracts.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `SaveSupplyConfigurationRequest` | `public sealed record SaveSupplyConfigurationRequest(long BranchId,long? ItemId,long? AssetId,string SupplyGroup,long? WarehouseId,long? UnitId,decimal InitialQuantity,decimal MinimumStock,decimal PerGuestQuantity,bool IsActive,string? RowVersion)` |
| `SupplyConfigurationDto` | `public sealed record SupplyConfigurationDto(long ConfigurationId,long BranchId,long? ItemId,long? AssetId,string Code,string Name,string SupplyGroup,long? WarehouseId,long? UnitId,string? Unit,decimal InitialQuantity,decimal MinimumStock,decimal PerGuestQuantity,bool IsActive,int Revision,long UpdatedBy,DateTime UpdatedAt,string RowVersion)` |
| `StaffSupplyBalanceDto` | `public sealed record StaffSupplyBalanceDto(long BalanceId,long ItemId,string Code,string Name,long UnitId,long WarehouseId,decimal InitialTarget,decimal InitialIssued,decimal AdditionalIssued,decimal Reserved,decimal Used,decimal Returned,decimal Remaining,decimal Available,string RowVersion)` |
| `StaffSupplyAllocationDto` | `public sealed record StaffSupplyAllocationDto(long AllocationId,long BranchId,long UserId,long AssignmentId,string Status,string? ShortageReason,DateTime CreatedAt,DateTime? ClosedAt,string RowVersion,IReadOnlyList<StaffSupplyBalanceDto> Items,DateTime? ReturnDueAt=null,IReadOnlyList<StaffReusableBalanceDto>? ReusableItems=null)` |
| `StaffReusableBalanceDto` | `public sealed record StaffReusableBalanceDto(long PositionId,long ItemId,string Code,string Name,string Status,decimal Quantity)` |
| `SupplyLedgerDto` | `public sealed record SupplyLedgerDto(long LedgerId,long ItemId,string Kind,decimal Quantity,long? WorkId,long? ReservationId,long? DocumentLineId,long ActorUserId,DateTime OccurredAt)` |
| `SupplyIssueQuantity` | `public sealed record SupplyIssueQuantity(long ItemId,decimal Quantity)` |
| `SaveStockMinimumRequest` | `public sealed record SaveStockMinimumRequest(long BranchId,long WarehouseId,long ItemId,decimal MinimumStock,string? RowVersion,string? ConfigurationRowVersion)` |

## 4.6.3.4 UserDirectory

[src/HotelOps.Api/Compact/Contracts/UserDirectory.cs](../../src/HotelOps.Api/Compact/Contracts/UserDirectory.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `UserEmploymentDto` | `public sealed record UserEmploymentDto(long UserId, long BranchId, string BranchName, long? DepartmentId, string? DepartmentName)` |
| `UserDirectoryRoleDto` | `public sealed record UserDirectoryRoleDto(long UserId, long RoleId, string Name, long? BranchId)` |
| `UserDirectoryBranchDto` | `public sealed record UserDirectoryBranchDto(long UserId, long BranchId, string BranchName)` |
| `UserDirectoryDepartmentDto` | `public sealed record UserDirectoryDepartmentDto(long UserId, long BranchId, string BranchName, long DepartmentId, string DepartmentName, string Kind)` |

## 4.6.3.5 WorkdayRequests

[src/HotelOps.Api/Compact/Contracts/WorkdayRequests.cs](../../src/HotelOps.Api/Compact/Contracts/WorkdayRequests.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `AssignShiftsRequest` | `public sealed record AssignShiftsRequest(long ShiftId, long[] UserIds, DateOnly[] WorkDates, string RowVersion, Guid OperationKey, bool HolidaysAcknowledged = false, Dictionary<long, string>? HoursAcknowledgements = null)` |
| `SaveWorkdayShiftRequest` | `public sealed record SaveWorkdayShiftRequest(long BranchId, long DepartmentId, long RoleId, string Name, int StartMinute, int EndMinute, int Capacity, bool IsActive, string? RowVersion, Guid OperationKey)` |
| `WorkdayCandidateDto` | `public sealed record WorkdayCandidateDto(long UserId, string EmployeeCode, string FullName, WorkdayHourWarning[]? HourWarnings = null, string? HoursToken = null)` |
| `WorkdayHourWarning` | `public sealed record WorkdayHourWarning(string Period, DateOnly From, DateOnly To, int ExistingMinutes, int AddedMinutes, int LimitMinutes)` |
| `WorkdayHoursReview` | `public sealed record WorkdayHoursReview(WorkdayHourWarning[] Warnings, string Token)` |
| `WorkdaySlotDto` | `public sealed record WorkdaySlotDto(DateOnly WorkDate, int Remaining)` |
| `WorkdayCandidatesDto` | `public sealed record WorkdayCandidatesDto(WorkdayCandidateDto[] Users, WorkdaySlotDto[] Slots)` |
| `WorkdayCalendarMarker` | `public sealed record WorkdayCalendarMarker(DateOnly Date, string Name, string Kind, string Source)` |
