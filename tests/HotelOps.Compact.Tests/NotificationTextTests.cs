using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Services;
using Xunit;

namespace HotelOps.Compact.Tests;
public class NotificationTextTests
{
    [Fact] public void InternalGuidIsNotNotificationTitle() => Assert.Equal("Phiếu kho đã được ghi sổ thành công",NotificationText.Title("DOCUMENT_POST","5ac4e9973fbf4548a8adabd14a4b938f"));
    [Fact] public void BusinessSubjectRemainsReadable() => Assert.Equal("Công việc mới được phân công: Dọn phòng 305",NotificationText.Title("WORK_ASSIGNED","Dọn phòng 305"));
    [Fact] public void NoRawGuidInMixedSubject() => Assert.Equal("Yêu cầu",NotificationText.Title("REQUEST_WORKFLOW","Yêu cầu 5ac4e997-3fbf-4548-a8ad-abd14a4b938f"));

    [Theory]
    [InlineData("TRANSFER_REQUEST", "TRANSFER_SUBMIT", "Yêu cầu điều chuyển #42 · Chờ phê duyệt")]
    [InlineData("TRANSFER_REQUEST", "TRANSFER_APPROVE", "Yêu cầu điều chuyển #42 · Đã duyệt")]
    [InlineData("TRANSFER_REQUEST", "TRANSFER_REJECT", "Yêu cầu điều chuyển #42 · Đã từ chối")]
    [InlineData("TRANSFER_REQUEST", "TRANSFER_CANCEL", "Yêu cầu điều chuyển #42 · Đã hủy")]
    [InlineData("TRANSFER", "TRANSFER_POST", "Phiếu xuất điều chuyển #42 · Đã xuất kho, đang vận chuyển")]
    [InlineData("TRANSFER_RECEIPT", "TRANSFER_POST", "Phiếu nhận điều chuyển #42 · Đã ghi sổ nhập kho")]
    [InlineData("TRANSFER_RECEIPT", "TRANSFER_CANCEL", "Phiếu nhận điều chuyển #42 · Đã hủy")]
    public void TransferUsesEventAndReadableNumberForNewAndLegacyTitles(string kind, string type, string expected)
    {
        var document = new InventoryDocument
        {
            Kind = kind, DocumentId = 42, DocumentNo = "5ac4e9973fbf4548a8adabd14a4b938f"
        };
        var legacy = NotificationText.Title(type, document.DocumentNo);

        Assert.Equal(expected, NotificationText.Transfer(type, document));
        Assert.Equal(expected, NotificationText.Transfer(type, document, legacy));
        Assert.Equal(expected, NotificationText.Transfer(type, document, "Điều chuyển vật tư được cập nhật"));
    }

    [Fact]
    public void TransferKeepsBusinessNumberAndOriginalEventAfterCancellation()
    {
        var document = new InventoryDocument
        {
            Kind = "TRANSFER_REQUEST", DocumentId = 42, DocumentNo = "YC-124", Status = "CANCELLED"
        };
        Assert.Equal("Yêu cầu điều chuyển YC-124 · Đã duyệt",
            NotificationText.Transfer("TRANSFER_APPROVE", document, "Yêu cầu điều chuyển đã được duyệt: YC-124"));
        Assert.Equal("Ghi chú của thủ kho", NotificationText.Transfer("TRANSFER_APPROVE", document, "Ghi chú của thủ kho"));
    }
}
