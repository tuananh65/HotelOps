# 4.6.1 Kiểu request/response

[Mục lục SDS](../SDS_HotelOps.md) · [API](api.md). Chữ ký nguồn giữ validation/default; nullability của C# không thay kiểm nghiệp vụ. JSON dùng camelCase. Không tự xuất bản entity như một DTO ổn định.

## 4.6.1.1 AccountManagement

[src/HotelOps.Api/Compact/Contracts/AccountManagement.cs](../../src/HotelOps.Api/Compact/Contracts/AccountManagement.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `UpdateAccountRequest` | `public sealed record UpdateAccountRequest([Required] string RowVersion, [Required,StringLength(200,MinimumLength=1)] string FullName, [EmailAddress,StringLength(254)] string? Email, [Phone,StringLength(30)] string? Phone)` |
| `ResetAccountPasswordRequest` | `public sealed record ResetAccountPasswordRequest([Required] string RowVersion, [Required,StringLength(1024)] string AdminPassword, [Required,StringLength(2000,MinimumLength=10)] string Reason, [EmailAddress,StringLength(254)] string? GmailAddress=null, [StringLength(64)] string? GmailAppPassword=null)` |

## 4.6.1.2 AccountRequests

[src/HotelOps.Api/Compact/Contracts/AccountRequests.cs](../../src/HotelOps.Api/Compact/Contracts/AccountRequests.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `CreateAccountRequest` | `public sealed record CreateAccountRequest( [Required,StringLength(100)] string Username, [Required,StringLength(200)] string FullName, [Required,StringLength(128,MinimumLength=8)] string Password, [Range(1,long.MaxValue)] long BranchId, [EmailAddress,StringLength(254)] string? Email=null, [Phone,StringLength(30)] string? Phone=null, [Range(1,long.MaxValue)] long? DepartmentId=null)` |
| `ChangeAccountPasswordRequest` | `public sealed record ChangeAccountPasswordRequest( [Required,StringLength(1024)] string CurrentPassword, [Required,StringLength(128,MinimumLength=8)] string NewPassword)` |
| `UpdatePersonalProfileRequest` | `public sealed record UpdatePersonalProfileRequest( [Required] string RowVersion, [Required,StringLength(200,MinimumLength=1)] string FullName, [EmailAddress,StringLength(254)] string? Email, [Phone,StringLength(30)] string? Phone)` |

## 4.6.1.3 AdvisoryContracts

[src/HotelOps.Api/Compact/Contracts/AdvisoryContracts.cs](../../src/HotelOps.Api/Compact/Contracts/AdvisoryContracts.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `AdvisoryRequest` | `public sealed record AdvisoryRequest([Range(1,long.MaxValue)]long BranchId, [Required,RegularExpression("^(DEMAND\|TRANSFER)$")]string Kind, [Range(1,90)]int Days=14)` |
| `DemandEstimate` | `public sealed record DemandEstimate(long BranchId,long WarehouseId,long ItemId,string Item,string Unit, int Days,decimal UsedInLast30Days,int ObservedDays,decimal Available,decimal Minimum, decimal ExpectedDemand,decimal ExpiringBeforeHorizon,decimal SuggestedReplenishment,string Limitation, decimal IssuedInLast30Days,decimal ReturnedInLast30Days,decimal RecentDailyUse,decimal PreviousDailyUse, int RoomsNeedingCleaning,int GuestCapacity,decimal RoomDemandUpperBound)` |
| `TransferSuggestion` | `public sealed record TransferSuggestion(long SourceBranchId,long SourceWarehouseId,long DestinationBranchId, long DestinationWarehouseId,long ItemId,string Item,decimal Quantity,string Reason)` |
| `AdvisoryResult` | `public sealed record AdvisoryResult(string Method,string ExternalStatus,string? Provider,string? Model, DateTime GeneratedAt,object Evidence,string Explanation,bool RequiresHumanDecision=true)` |

## 4.6.1.4 AttendanceSummaryDto

[src/HotelOps.Api/Compact/Contracts/AttendanceSummaryDto.cs](../../src/HotelOps.Api/Compact/Contracts/AttendanceSummaryDto.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `AttendanceEntry` | `public sealed record AttendanceEntry(DateOnly WorkDate, string Status, DateTime? StartedAt, DateTime? EndedAt)` |
| `AttendancePeriod` | `public sealed record AttendancePeriod(string Period, DateOnly From, DateOnly To, int CompletedShifts, long WorkedSeconds, decimal WorkedHours, int WorkingShifts)` |
| `AttendanceSummaryDto` | `public sealed record AttendanceSummaryDto(long BranchId, string Timezone, DateTime UpdatedAt, AttendancePeriod[] Periods)` |

## 4.6.1.5 BatchAdjustmentContracts

[src/HotelOps.Api/Compact/Contracts/BatchAdjustmentContracts.cs](../../src/HotelOps.Api/Compact/Contracts/BatchAdjustmentContracts.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `BatchAdjustmentLine` | `public sealed record BatchAdjustmentLine(long LineId,long BatchId,decimal Quantity)` |
| `BatchAdjustmentRequest` | `public sealed record BatchAdjustmentRequest([Required]string RowVersion,Guid OperationKey, [Required,MinLength(1),MaxLength(200)]BatchAdjustmentLine[] Lines,[Required,StringLength(2000)]string Reason)` |

## 4.6.1.6 Common

[src/HotelOps.Api/Compact/Contracts/Common.cs](../../src/HotelOps.Api/Compact/Contracts/Common.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `PageDto<T>` | `public sealed record PageDto<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize)` |
| `ResourceDto` | `public sealed record ResourceDto(string Type, IReadOnlyDictionary<string, object?> Fields)` |
| `VersionRequest` | `public record VersionRequest([Required] string RowVersion)` |
| `ActionRequest` | `public record ActionRequest([Required] string RowVersion, Guid OperationKey, string? Reason = null, long? UserId = null, long? RelatedId = null, decimal? Progress = null, DateTime? DueAt = null, IReadOnlyList<ApprovedLineRequest>? ApprovedLines = null, long? PriorityId = null, long? SeverityId = null, long? CategoryId = null, [Range(10,30)] int? DurationMinutes = null, IReadOnlyList<long>? AttachmentIds = null)` |
| `ApprovedLineRequest` | `public sealed record ApprovedLineRequest(long LineId, decimal Quantity)` |
| `CreateWorkRequest` | `public sealed record CreateWorkRequest(long BranchId, [Required] string Kind, [Required, StringLength(250,MinimumLength=1)] string Title, string? Description, long? DepartmentId, long? RoomId, long? LocationId, long? AssetId, long? ParentWorkId, long? ChecklistTemplateId, long? PriorityId, long? SeverityId, long? CategoryId, DateTime? DueAt, long? RequesterDepartmentId = null, string? RoomRowVersion = null, long? AssigneeUserId = null, [Range(10,30)] int? DurationMinutes = null)` |
| `ChecklistResultRequest` | `public sealed record ChecklistResultRequest(string RowVersion, [Required] string Outcome, string? Note)` |
| `FindingRequest` | `public sealed record FindingRequest(string RowVersion, [Required] string Description, long? WorkChecklistItemId, long? SeverityId, long? ReworkWorkId)` |
| `LinkRequest` | `public sealed record LinkRequest(string RowVersion, long TargetWorkId, [Required] string Relation)` |
| `RoomActionRequest` | `public sealed record RoomActionRequest(string RowVersion, Guid OperationKey, string? Reason, long? TargetRoomId = null, string? TargetRowVersion = null, long? SourceWorkId = null)` |
| `CatalogWriteRequest` | `public sealed record CatalogWriteRequest(JsonElement Fields, string? RowVersion = null)` |
| `LoginRequest` | `public sealed record LoginRequest([Required,StringLength(100)] string Username, [Required,StringLength(1024)] string Password)` |
| `PasswordRequest` | `public sealed record PasswordRequest([Required] string CurrentPassword, [Required,StringLength(128,MinimumLength=8)] string NewPassword)` |
| `CreateUserRequest` | `public sealed record CreateUserRequest([Required,StringLength(30)] string EmployeeCode, [Required,StringLength(100)] string Username, [Required,StringLength(200)] string FullName, [Required,StringLength(128,MinimumLength=8)] string Password, string? Email)` |
| `MembershipRequest` | `public sealed record MembershipRequest(long BranchId, string Kind, long? DepartmentId, bool IsPrimary = false)` |
| `UserRoleRequest` | `public sealed record UserRoleRequest(long RoleId, long? BranchId, DateTime? ExpiresAt)` |
| `GrantRequest` | `public sealed record GrantRequest(long PermissionId, string DataScope)` |
| `CreateDocumentRequest` | `public sealed record CreateDocumentRequest(long BranchId, [Required] string Kind, long? DepartmentId, long? SourceWarehouseId, long? DestinationWarehouseId, long? SourceDocumentId, long? SourceWorkId, string? SupplierName, string? Reason, DateOnly? ExpectedOn, Guid? OperationKey = null, long? DestinationBranchId = null)` |
| `DocumentLineRequest` | `public sealed record DocumentLineRequest(string RowVersion, long ItemId, long UnitId, decimal Quantity, decimal? UnitCost, long? SourceLineId, decimal? CountedQty = null)` |
| `DeriveDocumentRequest` | `public sealed record DeriveDocumentRequest(string RowVersion, Guid OperationKey, string Kind, long? WarehouseId, string? Reason, IReadOnlyList<DerivedLineRequest> Lines)` |
| `DerivedLineRequest` | `public sealed record DerivedLineRequest(long LineId, decimal Quantity)` |
| `MaintenanceFromIncidentRequest` | `public sealed record MaintenanceFromIncidentRequest(string RowVersion,Guid OperationKey,[Required,StringLength(250)]string Title,DateTime? DueAt,string? Reason)` |
| `AssetActionRequest` | `public sealed record AssetActionRequest(string RowVersion, Guid OperationKey, [Required] string Reason, long? RoomId, long? LocationId, long? UserId, string? Condition)` |
| `TemplateRequest` | `public sealed record TemplateRequest(long BranchId, [StringLength(60)] string Code, [Required] string Kind,[Required,StringLength(200)] string Title, long? DepartmentId, long? RoomId,long? AssetId,long? ChecklistTemplateId,string? Frequency,int? FrequencyInterval,DateTime? NextDueAt)` |
| `ChecklistCreateRequest` | `public sealed record ChecklistCreateRequest(long BranchId,string Code,string Name,string Kind, IReadOnlyList<ChecklistDefinitionItem> Items)` |
| `ChecklistDefinitionItem` | `public sealed record ChecklistDefinitionItem(string Description,bool IsRequired,decimal Weight)` |
| `UpdateTemplateRequest` | `public sealed record UpdateTemplateRequest(string RowVersion,TemplateRequest Plan)` |

## 4.6.1.7 ExecutionChecklistContracts

[src/HotelOps.Api/Compact/Contracts/ExecutionChecklistContracts.cs](../../src/HotelOps.Api/Compact/Contracts/ExecutionChecklistContracts.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `AttachChecklistRequest` | `public sealed record AttachChecklistRequest([Required]string RowVersion,[Range(1,long.MaxValue)]long ChecklistTemplateId)` |

## 4.6.1.8 InternalRequestTypeRequest

[src/HotelOps.Api/Compact/Contracts/InternalRequestTypeRequest.cs](../../src/HotelOps.Api/Compact/Contracts/InternalRequestTypeRequest.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `InternalRequestTypeRequest` | `public sealed record InternalRequestTypeRequest( [Required,StringLength(120,MinimumLength=1)] string Name, [StringLength(2000)] string? Description, long? DefaultDepartmentId,bool IsActive,string? RowVersion=null, long[]? SenderRoleIds=null,long[]? RecipientDepartmentIds=null,long[]? RecipientUserIds=null,long[]? RecipientRoleIds=null,long[]? SenderDepartmentIds=null,bool RequireDescription=false)` |
