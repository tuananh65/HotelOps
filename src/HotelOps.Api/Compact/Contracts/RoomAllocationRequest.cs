using System.ComponentModel.DataAnnotations;
namespace HotelOps.Api.Compact.Contracts;

public sealed record RoomAllocationRequest(long BranchId,long WarehouseId,long DepartmentId,long ItemId,
    [Required] IReadOnlyList<long> RoomIds,[WholeNumber] decimal Quantity,bool Target,Guid OperationKey);
