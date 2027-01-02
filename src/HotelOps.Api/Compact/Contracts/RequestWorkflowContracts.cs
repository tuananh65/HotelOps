namespace HotelOps.Api.Compact.Contracts;

public sealed record PersonalMaterialRequest(long BranchId,long WarehouseId,IReadOnlyList<SupplyIssueQuantity> Items,string Reason,Guid OperationKey,bool Initial=true,string? KitVersion=null,long? RoomWorkId=null,long? LinenRecipientId=null,long? LinenRequestTypeId=null);
public sealed record PersonalMaterialOption(long ItemId,string Name,long UnitId,string Unit,long WarehouseId,string Warehouse,string Classification,
    string Code,string UnitCode,long CategoryId,string CategoryCode,string CategoryName);
public sealed record PersonalKitLine(long ItemId,string Name,string Unit,string Section,decimal Target,decimal Held,decimal Outstanding,decimal Quantity);
public sealed record PersonalKitPreview(IReadOnlyList<PersonalKitLine> Lines,string Version,IReadOnlyList<string> Warnings,long? PendingDocumentId,string? PendingStatus);

public sealed record MaterialRequestGroup(string Purpose,long Id,string Resource,long? DocumentId=null);

public sealed record CreateRefillWorkflowRequest(long AllocationId,IReadOnlyList<SupplyIssueQuantity> Items,string Reason,Guid OperationKey);
public sealed record CreateReplenishmentWorkflowRequest(long BranchId,long WarehouseId,IReadOnlyList<SupplyIssueQuantity> Items,string Reason,Guid OperationKey,long? PriorityId=null,
    string? SupplierName=null,Guid? RequirementKey=null,long? SourceDemandDocumentId=null,long? LinkToWorkId=null,string? LinkRowVersion=null,string? IndependentReason=null);
public sealed record RequestWorkflowAction(string RowVersion,Guid OperationKey,string? Reason=null,IReadOnlyList<SupplyIssueQuantity>? ApprovedItems=null);
public sealed record ReceiveReplenishmentWorkflowRequest(string RowVersion,Guid OperationKey,IReadOnlyList<SupplyIssueQuantity> Items,string? SupplierName=null,string? Note=null,
    string? DeliveryReference=null,IReadOnlyList<ReplenishmentDeliveryLine>? DeliveryLines=null);
public sealed record ReplenishmentDeliveryLine(long RequestedItemId,long DeliveredItemId,[WholeNumber] decimal DeliveredQuantity,[WholeNumber] decimal AcceptedQuantity,[WholeNumber] decimal RejectedQuantity,string Condition,bool AcceptExcess=false,string? Reason=null);
public sealed record ReplenishmentPlanRequest(string RowVersion,Guid OperationKey,string SupplierName,DateOnly ExpectedOn,IReadOnlyList<SupplyIssueQuantity> Items,string? Reason=null);
public sealed record ReplenishmentCandidate(long WorkId,string Number,string Status,string RowVersion,string? SupplierName,IReadOnlyList<SupplyIssueQuantity> Outstanding);
public sealed record ReplenishmentDelivery(Guid Identity,string SupplierName,string DeliveryReference,IReadOnlyList<ReplenishmentDeliveryLine> Lines,string PayloadHash,long ReceiverId,DateTime At,long? ReceiptId);
public sealed record ReplenishmentPlan(string SupplierName,DateOnly ExpectedOn,IReadOnlyList<SupplyIssueQuantity> Items,long ActorId,DateTime At);
public sealed record ReplenishmentContext(string Version,string SupplierName,ReplenishmentPlan? Plan,IReadOnlyList<ReplenishmentDelivery> Deliveries);
public sealed record RequestWorkflowSummary(long WorkId,string Number,string RequestType,string Title,long BranchId,long? RoomId,long CreatedBy,long? RequesterDepartmentId,long? TargetDepartmentId,string Status,string? QueueRole,long? HandlerUserId,long? PriorityId,DateTime CreatedAt,DateTime UpdatedAt,Guid? CorrelationId,string RowVersion,bool Structured,string? CreatedByName=null,string? HandlerName=null,string? RoomIssueStage=null,string? HandlerDepartment=null);
public sealed record RequestWorkflowLineDto(long ItemId,string Name,long UnitId,decimal RequestedQuantity,decimal? ApprovedQuantity,decimal StockAtRequest,decimal MinimumAtRequest,decimal? CurrentStock,decimal ReceivedQuantity,string? Code=null);
public sealed record RequestWorkflowHistoryDto(long EventId,string Action,string? PreviousStatus,string NewStatus,string? PreviousQueue,string? NewQueue,long? PreviousHandler,long? NewHandler,long ActorUserId,string ActorRole,DateTime At,string? Reason,long? DocumentId,Guid CorrelationId,string? PreviousVersion,string? ActorName=null);
public sealed record RequestWorkflowDetail(RequestWorkflowSummary Request,string? Description,long? AllocationId,long? WarehouseId,long? DocumentId,long? ParentRequestWorkId,IReadOnlyList<RequestWorkflowLineDto> Items,IReadOnlyList<RequestWorkflowHistoryDto> History,IReadOnlyList<string> Actions,string? ActionBlockedReason=null,ReplenishmentContext? Replenishment=null,string? CurrentReason=null);
