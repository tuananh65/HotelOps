using System.ComponentModel.DataAnnotations;
namespace HotelOps.Api.Compact.Contracts;

public sealed record RoomIssueCreateRequest(long BranchId,long RoomId,long TypeId,long? AssetId,long? ItemId,
    [Required] string RoomRowVersion,Guid OperationKey,[StringLength(2000)] string? Note,
    [WholeNumber] decimal Quantity=1,string Impact="READINESS",long? CleaningWorkId=null,long? DetectedByUserId=null,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingDefault)] bool GeneralIssue=false,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] long? SeverityId=null,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] [StringLength(200)] string? Title=null,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] [MaxLength(10485760)] byte[]? Photo=null);
public sealed record RoomIssueTypeRequest(string Kind,[Required(ErrorMessage="Vui lòng nhập tên loại sự cố."),StringLength(120,ErrorMessage="Tên loại sự cố không được vượt quá 120 ký tự.")] string Name,
    bool IsActive,string? RowVersion=null,[StringLength(2000)] string? Description=null,
    RoomIssueImpactOption[]? Impacts=null,bool RequireNote=false,long? ReferenceId=null,bool CreateNew=false);
public sealed record RoomIssueImpactOption(string Code,[Required(ErrorMessage="Vui lòng nhập tên mức ảnh hưởng."),StringLength(120,ErrorMessage="Tên mức ảnh hưởng không được vượt quá 120 ký tự.")] string Name,bool IsActive);
public sealed record LegacyRoomIssueRecoveryRequest([Required] string RowVersion,[Required] string RoomRowVersion,
    Guid OperationKey,long AssetId,[Required,StringLength(2000)] string Note);
public sealed record RoomIssueActionRequest([Required] string RowVersion,Guid OperationKey,
    [StringLength(2000)] string? Note=null,long? UserId=null,long? DocumentId=null,string? RoomRowVersion=null,
    long? DepartmentId=null,long? ItemId=null,long? UnitId=null,[WholeNumber] decimal? Quantity=null,long? WarehouseId=null,bool ExternalRepair=false,long? ChecklistTemplateId=null,[WholeNumber] decimal ReturnedQuantity=0,long? ReplacementAssetId=null,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] long? PriorityId=null,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] DateTimeOffset? DueAt=null,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingDefault)] bool RequiresCleaning=false);

public sealed record RoomIssueBatchLine(long? ItemId,long? AssetId,[WholeNumber] decimal Quantity=1,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingDefault)] bool GeneralIssue=false);
public sealed record RoomIssueBatchRequest(long BranchId,long RoomId,long TypeId,
    [Required] string RoomRowVersion,Guid OperationKey,[Required] RoomIssueBatchLine[] Lines,
    [StringLength(2000)] string? Note=null,string Impact="READINESS",long? CleaningWorkId=null,long? DetectedByUserId=null,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] long? SeverityId=null,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] [StringLength(200)] string? Title=null,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] [MaxLength(10485760)] byte[]? Photo=null);
