using System.Text.RegularExpressions;
using HotelOps.Api.Compact.Entities;

namespace HotelOps.Api.Compact.Services;

public static partial class NotificationText
{
    private const string LegacyTransferUpdate = "Điều chuyển vật tư được cập nhật";

    [GeneratedRegex(@"\b(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})\b")]
    private static partial Regex Identifiers();
    public static string RoomIssue(string stage, string actor, string title)
    {
        var action = stage switch
        {
            "ROOM_ISSUE_REPORTED" or "PENDING_SUPERVISOR" => "đã gửi báo cáo cho giám sát",
            "ROOM_ISSUE_APPROVED" => "đã xác nhận sự cố",
            "ROOM_ISSUE_REJECTED" or "REJECTED" => "đã từ chối báo cáo",
            "ROOM_ISSUE_REPAIR_REQUESTED" or "PENDING_MAINTENANCE_SUPERVISOR" => "đã chuyển cho bộ phận bảo trì",
            "ROOM_ISSUE_REPAIR_CREATED" or "IN_PROGRESS" => "đã cập nhật công việc sửa chữa",
            "ROOM_ISSUE_REPAIR_REVIEW" => "đã báo sửa xong, chờ trưởng đội xác nhận",
            "REPLACEMENT_INSTALLED" => "đã thay mới thiết bị, chờ trưởng đội kiểm tra",
            "ROOM_ISSUE_REPAIR_APPROVED" => "đã xác nhận sửa đạt và đóng sự cố",
            "ROOM_ISSUE_MATERIAL_REQUESTED" or "PENDING_STOREKEEPER" => "đã chuyển yêu cầu cho thủ kho",
            "ROOM_ISSUE_HOUSEKEEPING_ASSIGNED" => "đã giao nhân viên dọn phòng khắc phục",
            "ROOM_ISSUE_HOUSEKEEPING_REWORK" => "đã yêu cầu nhân viên dọn phòng khắc phục lại",
            "ROOM_ISSUE_HOUSEKEEPING_DONE" => "đã khắc phục xong, chờ giám sát buồng phòng kiểm tra",
            "ROOM_ISSUE_INSPECTION_REQUESTED" or "PENDING_REINSPECTION" => "đã xử lý sự cố, cần kiểm tra lại phòng",
            "ROOM_ISSUE_INSPECTION_PASSED" or "COMPLETED" => "đã xác nhận kiểm tra đạt",
            "ROOM_ISSUE_INSPECTION_FAILED" or "REWORK_REQUIRED" => "đã yêu cầu khắc phục lại",
            "ACCEPTED" => "đã tiếp nhận sự cố",
            _ => "đã cập nhật sự cố"
        };
        return $"{actor} {action} · {title}";
    }

    public static string Transfer(string type, InventoryDocument document, string? stored = null)
    {
        // Old rows contain the generic prefix alone or followed by the business number.
        if (!string.IsNullOrWhiteSpace(stored) && stored != LegacyTransferUpdate && stored != Title(type, "")
            && stored != Title(type, document.DocumentNo ?? "") && !Identifiers().IsMatch(stored))
            return stored;

        var number = string.IsNullOrWhiteSpace(document.DocumentNo) || Identifiers().IsMatch(document.DocumentNo)
            ? $"#{document.DocumentId}" : document.DocumentNo;
        var label = document.Kind switch
        {
            "TRANSFER_REQUEST" => "Yêu cầu điều chuyển",
            "TRANSFER" => "Phiếu xuất điều chuyển",
            "TRANSFER_RECEIPT" => "Phiếu nhận điều chuyển",
            _ => throw new ArgumentException("Expected a transfer document.", nameof(document))
        };
        // The same POST event is used for dispatch and receipt. A receipt may cover only part of a shipment.
        var status = type switch
        {
            "TRANSFER_SUBMIT" => "Chờ phê duyệt",
            "TRANSFER_APPROVE" => "Đã duyệt",
            "TRANSFER_REJECT" => "Đã từ chối",
            "TRANSFER_CANCEL" => "Đã hủy",
            "TRANSFER_POST" when document.Kind == "TRANSFER" => "Đã xuất kho, đang vận chuyển",
            "TRANSFER_POST" when document.Kind == "TRANSFER_RECEIPT" => "Đã ghi sổ nhập kho",
            _ => "Đã cập nhật"
        };
        return $"{label} {number} · {status}";
    }

    public static string Title(string type,string title)
    {
        var subject=Identifiers().Replace(title,"").Trim(' ','·','-');
        var prefix=type switch {
            "WORK_ASSIGNED"=>"Công việc mới được phân công",
            "WORK_OVERDUE"=>"Công việc đã quá hạn",
            "SCHEDULE_GENERATED"=>"Công việc định kỳ cần phân công",
            "HANDOVER_OFFERED"=>"Đề nghị bàn giao công việc",
            "PENDING_APPROVAL"=>"Yêu cầu vật tư chờ phê duyệt",
            "DOCUMENT_POST"=>"Phiếu kho đã được ghi sổ thành công",
            "DOCUMENT_APPROVE"=>"Phiếu vật tư đã được duyệt",
            "DOCUMENT_REJECT"=>"Phiếu vật tư đã bị từ chối",
            "TRANSFER_SUBMIT"=>"Yêu cầu điều chuyển vật tư chờ phê duyệt",
            "TRANSFER_APPROVE"=>"Yêu cầu điều chuyển đã được duyệt",
            "TRANSFER_REJECT"=>"Yêu cầu điều chuyển đã bị từ chối",
            _ when type.StartsWith("DOCUMENT_")=>"Phiếu vật tư được cập nhật",
            _ when type.StartsWith("TRANSFER_")=>LegacyTransferUpdate,
            _=>"Thông báo công việc"
        };
        if(subject.Length==0)return prefix;
        var mapped=type is "WORK_ASSIGNED" or "WORK_OVERDUE" or "SCHEDULE_GENERATED" or "HANDOVER_OFFERED" or "PENDING_APPROVAL"
            ||type.StartsWith("DOCUMENT_")||type.StartsWith("TRANSFER_");
        var result=mapped?$"{prefix}: {subject}":subject;
        return result.Length>240?result[..237]+"…":result;
    }
}
