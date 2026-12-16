using System.ComponentModel.DataAnnotations;
namespace HotelOps.Api.Compact.Contracts;

public sealed record InternalRequestTypeRequest(
    [Required(ErrorMessage="Vui lòng nhập tên loại yêu cầu."),StringLength(120,ErrorMessage="Tên loại yêu cầu không được vượt quá 120 ký tự.")] string Name,
    [StringLength(2000)] string? Description,
    long? DefaultDepartmentId,bool IsActive,string? RowVersion=null,
    long[]? SenderRoleIds=null,long[]? RecipientDepartmentIds=null,long[]? RecipientUserIds=null,long[]? RecipientRoleIds=null,long[]? SenderDepartmentIds=null,bool RequireDescription=false,bool LinenSupply=false);
