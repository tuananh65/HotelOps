# 4.6.2 Kiểu request/response

[Mục lục SDS](../SDS_HotelOps.md) · [API](api.md). Chữ ký nguồn giữ validation/default; nullability của C# không thay kiểm nghiệp vụ. JSON dùng camelCase. Không tự xuất bản entity như một DTO ổn định.

## 4.6.2.1 InventoryDraftRequests

[src/HotelOps.Api/Compact/Contracts/InventoryDraftRequests.cs](../../src/HotelOps.Api/Compact/Contracts/InventoryDraftRequests.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `ReceiptDraftRequest` | `public sealed record ReceiptDraftRequest(string RowVersion, string? SupplierName, string? Reason)` |
| `StocktakeItemsRequest` | `public sealed record StocktakeItemsRequest(string RowVersion, IReadOnlyList<long> ItemIds)` |

## 4.6.2.2 InventoryLifecycleContracts

[src/HotelOps.Api/Compact/Contracts/InventoryLifecycleContracts.cs](../../src/HotelOps.Api/Compact/Contracts/InventoryLifecycleContracts.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `ItemLifecycleRequest` | `public sealed record ItemLifecycleRequest(long BranchId,long ItemId,string? RowVersion, [Required]string Classification,[Required]string ExpiryPolicy,[Required,StringLength(2000)]string Reason)` |
| `BatchMetadataRequest` | `public sealed record BatchMetadataRequest([Required]string RowVersion,[Required,StringLength(100)]string LotNumber, DateTime ReceivedAt,DateOnly? ExpiresOn,[Required]string Status,[Required,StringLength(2000)]string Reason)` |

## 4.6.2.3 InvitationContracts

[src/HotelOps.Api/Compact/Contracts/InvitationContracts.cs](../../src/HotelOps.Api/Compact/Contracts/InvitationContracts.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `SetupAccountPasswordRequest` | `public sealed record SetupAccountPasswordRequest([Required,StringLength(64,MinimumLength=64)]string Token, [Required,StringLength(128,MinimumLength=8)]string NewPassword)` |
| `ResendInvitationRequest` | `public sealed record ResendInvitationRequest([Required]string UserRowVersion)` |
| `ForgotAccountPasswordRequest` | `public sealed record ForgotAccountPasswordRequest([Required,StringLength(100)]string Username)` |

## 4.6.2.4 OperationsInsightContracts

[src/HotelOps.Api/Compact/Contracts/OperationsInsightContracts.cs](../../src/HotelOps.Api/Compact/Contracts/OperationsInsightContracts.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `ActionCenterItem` | `public sealed record ActionCenterItem(string EntityKind,long Id,string Kind,string Title,string Status, DateTime OccurredAt,DateTime? DueAt,bool CanAct)` |
| `ActionCenterGroup` | `public sealed record ActionCenterGroup(string Code,int Count,IReadOnlyList<ActionCenterItem> Items)` |
| `OperationsActionCenter` | `public sealed record OperationsActionCenter(DateTime UpdatedAt,IReadOnlyList<ActionCenterGroup> Groups, int ActiveAssets,int RetiredAssets,int LowStockItems,int TransfersInTransit)` |

## 4.6.2.5 PaperInspectionRequest

[src/HotelOps.Api/Compact/Contracts/PaperInspectionRequest.cs](../../src/HotelOps.Api/Compact/Contracts/PaperInspectionRequest.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `PaperInspectionRequest` | `public sealed record PaperInspectionRequest( [Required] string RowVersion, Guid OperationKey, [Required, RegularExpression("^(PASS\|FAIL)$")] string Result, [StringLength(2000)] string? Note, bool ResolveFindings = false, string? InspectionRowVersion = null)` |

## 4.6.2.6 ReplacementContracts

[src/HotelOps.Api/Compact/Contracts/ReplacementContracts.cs](../../src/HotelOps.Api/Compact/Contracts/ReplacementContracts.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `ReplacementRequest` | `public sealed record ReplacementRequest([Required]string RowVersion,Guid OperationKey, [MaxLength(2000)]string? Reason=null,[MaxLength(2000)]string? Plan=null,long? ReplacementAssetId=null)` |
| `ReplacementSnapshot` | `public sealed record ReplacementSnapshot(long OriginalAssetId,string Reason,string Plan,long? ReplacementAssetId=null,long? RoomId=null,long? LocationId=null)` |

## 4.6.2.7 RequestWorkflowContracts

[src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs](../../src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `CreateRefillWorkflowRequest` | `public sealed record CreateRefillWorkflowRequest(long AllocationId,IReadOnlyList<SupplyIssueQuantity> Items,string Reason,Guid OperationKey)` |
| `CreateReplenishmentWorkflowRequest` | `public sealed record CreateReplenishmentWorkflowRequest(long BranchId,long WarehouseId,IReadOnlyList<SupplyIssueQuantity> Items,string Reason,Guid OperationKey,long? PriorityId=null, string? SupplierName=null,Guid? RequirementKey=null,long? SourceDemandDocumentId=null,long? LinkToWorkId=null,string? LinkRowVersion=null,string? IndependentReason=null)` |
| `RequestWorkflowAction` | `public sealed record RequestWorkflowAction(string RowVersion,Guid OperationKey,string? Reason=null,IReadOnlyList<SupplyIssueQuantity>? ApprovedItems=null)` |
| `ReceiveReplenishmentWorkflowRequest` | `public sealed record ReceiveReplenishmentWorkflowRequest(string RowVersion,Guid OperationKey,IReadOnlyList<SupplyIssueQuantity> Items,string? SupplierName=null,string? Note=null, string? DeliveryReference=null,IReadOnlyList<ReplenishmentDeliveryLine>? DeliveryLines=null)` |
| `RequestWorkflowSummary` | `public sealed record RequestWorkflowSummary(long WorkId,string Number,string RequestType,string Title,long BranchId,long? RoomId,long CreatedBy,long? RequesterDepartmentId,long? TargetDepartmentId,string Status,string? QueueRole,long? HandlerUserId,long? PriorityId,DateTime CreatedAt,DateTime UpdatedAt,Guid? CorrelationId,string RowVersion,bool Structured,string? CreatedByName=null,string? HandlerName=null)` |
| `RequestWorkflowLineDto` | `public sealed record RequestWorkflowLineDto(long ItemId,string Name,long UnitId,decimal RequestedQuantity,decimal? ApprovedQuantity,decimal StockAtRequest,decimal MinimumAtRequest,decimal? CurrentStock,decimal ReceivedQuantity)` |
| `RequestWorkflowHistoryDto` | `public sealed record RequestWorkflowHistoryDto(long EventId,string Action,string? PreviousStatus,string NewStatus,string? PreviousQueue,string? NewQueue,long? PreviousHandler,long? NewHandler,long ActorUserId,string ActorRole,DateTime At,string? Reason,long? DocumentId,Guid CorrelationId,string? PreviousVersion)` |
| `RequestWorkflowDetail` | `public sealed record RequestWorkflowDetail(RequestWorkflowSummary Request,string? Description,long? AllocationId,long? WarehouseId,long? DocumentId,long? ParentRequestWorkId,IReadOnlyList<RequestWorkflowLineDto> Items,IReadOnlyList<RequestWorkflowHistoryDto> History,IReadOnlyList<string> Actions,string? ActionBlockedReason=null,ReplenishmentContext? Replenishment=null)` |

## 4.6.2.8 ReusableRequests

[src/HotelOps.Api/Compact/Contracts/ReusableRequests.cs](../../src/HotelOps.Api/Compact/Contracts/ReusableRequests.cs)

| Kiểu | Định nghĩa từ source |
|---|---|
| `ReusableMoveRequest` | `public sealed record ReusableMoveRequest([Required]string RowVersion,Guid OperationKey,decimal Quantity,[Required]string Status, long? WarehouseId,long? UserId,long? RoomId,[Required,StringLength(2000)]string Reason,long? WorkId=null,bool Replace=false)` |
| `ReusableWriteOffRequest` | `public sealed record ReusableWriteOffRequest([Required]string RowVersion,Guid OperationKey,decimal Quantity,[Required,StringLength(2000)]string Reason)` |
| `DecideWriteOffRequest` | `public sealed record DecideWriteOffRequest([Required]string RowVersion,Guid OperationKey,bool Approve,[StringLength(2000)]string? Reason)` |

## BF04/1 — delivery records (Round AC)

`ReplenishmentPlanRequest`: RowVersion, OperationKey, SupplierName (1–200), ExpectedOn, Items, Reason. `ReplenishmentDeliveryLine`: RequestedItemId, DeliveredItemId, DeliveredQuantity, AcceptedQuantity, RejectedQuantity, Condition (GOOD/DAMAGED/EXPIRED/DIRTY/UNVERIFIED), AcceptExcess, Reason.

`ReplenishmentContext`: Version, SupplierName, Plan, Deliveries. Plan lưu actor/time; delivery lưu Identity, SupplierName, DeliveryReference (1–100), Lines, PayloadHash, ReceiverId, At, ReceiptId nullable. Các DTO ở RequestWorkflowContracts.cs là nguồn contract; không trả EF entities. OperationKey dùng retry HTTP; RequirementKey dùng nhu cầu; Identity supplier delivery khác cả hai. Requested và approved lịch sử không bị viết lại.
