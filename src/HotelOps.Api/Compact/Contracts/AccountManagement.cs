using System.ComponentModel.DataAnnotations;

namespace HotelOps.Api.Compact.Contracts;

public sealed record UpdateAccountRequest([Required] string RowVersion,
    [Required(ErrorMessage="Vui lòng nhập họ tên."),StringLength(200,ErrorMessage="Họ tên không được vượt quá 200 ký tự.")] string FullName,
    [EmailAddress,StringLength(254)] string? Email, [Phone,StringLength(30)] string? Phone);
public sealed record ResetAccountPasswordRequest([Required] string RowVersion,
    [Required,StringLength(1024)] string AdminPassword,
    [Required(ErrorMessage="Vui lòng nhập lý do."),StringLength(2000,ErrorMessage="Lý do không được vượt quá 2.000 ký tự.")] string Reason,
    [EmailAddress,StringLength(254)] string? GmailAddress=null,
    [StringLength(64)] string? GmailAppPassword=null);
