using System.ComponentModel.DataAnnotations;
namespace HotelOps.Api.Compact.Contracts;

public sealed record ReplacementRequest([Required]string RowVersion,Guid OperationKey,
    [MaxLength(2000)]string? Reason=null,[MaxLength(2000)]string? Plan=null,long? ReplacementAssetId=null,
    [MaxLength(100)]string? SerialNumber=null,DateOnly? WarrantyUntil=null,string? AssetRowVersion=null,
    [MaxLength(200)]string? SupplierName=null,long? PurchaseCostVnd=null,[MaxLength(100)]string? PurchaseDocumentNumber=null);

public sealed record ReplacementSnapshot(long OriginalAssetId,string Reason,string Plan,long? ReplacementAssetId=null,long? RoomId=null,long? LocationId=null,
    string? SerialNumber=null,DateOnly? WarrantyUntil=null,string? AssetRowVersion=null,string? PreviousSerialNumber=null,DateOnly? PreviousWarrantyUntil=null,
    string? SupplierName=null,long? PurchaseCostVnd=null,string? PurchaseDocumentNumber=null,
    [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] long[]? AssetIds=null);
