using System.ComponentModel.DataAnnotations;

namespace HotelOps.Api.Compact.Contracts;

public sealed record AssetRegistrationPlan(long BranchId, long AssetTypeId,
    [Required] IReadOnlyList<long> RoomIds, [Range(1,100)] int Quantity = 1,
    bool Target = false, string Condition = "GOOD", [StringLength(200)] string? Name = null,
    long? DepartmentId = null, long? LocationId = null, [StringLength(100)] string? SerialNumber = null,
    DateOnly? PurchasedOn = null, DateOnly? WarrantyUntil = null);
public sealed record ConfirmAssetRegistration([Required] AssetRegistrationPlan Plan,
    [Required] string Version, Guid OperationKey);
public sealed record AssetRegistrationRow(long? RoomId, string? RoomCode, string? RoomType,
    long DepartmentId, string Department, string Name, int Existing, int Add, int After, string[] Codes);
public sealed record AssetRegistrationPreview(string Version, string TypeName, string Condition,
    AssetRegistrationRow[] Rooms, int SelectedRooms, int RoomsNeedingAssets, int CoveredRooms, int Total);
