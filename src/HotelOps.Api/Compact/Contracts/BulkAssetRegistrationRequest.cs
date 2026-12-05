using System.ComponentModel.DataAnnotations;

namespace HotelOps.Api.Compact.Contracts;

public sealed record BulkAssetRegistrationRequest(long BranchId, long AssetTypeId,
    [Required, StringLength(200)] string Name, Guid OperationKey,
    [Required] IReadOnlyList<RoomAssetRegistration> Rooms, [Range(1,100)] int? TargetQuantity = null);
public sealed record RoomAssetRegistration(long RoomId, [Required] IReadOnlyList<PhysicalAssetRegistration> Assets);
public sealed record PhysicalAssetRegistration([Required, StringLength(60)] string AssetCode,
    [StringLength(100)] string? SerialNumber, [Required] string Condition);
