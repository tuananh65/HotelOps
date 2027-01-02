using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class InsightService
{
    private sealed record OperationsEventRow(string Category, DateTime OccurredAt, string Subject,
        string Action, string Person, string? Detail);

    // Read persisted domain events, not current statuses masquerading as historical events.
    private async Task<object> OperationsEvents(long branch, DateTime start, DateTime end, CancellationToken ct, bool endExclusive = false)
    {
        const int limit = 10000;
        var result = new List<OperationsEventRow>();
        if (await access.Allows("SHIFT_MANAGE", branch, ct: ct))
        {
            var rows = await (from e in db.WorkdayEvents.AsNoTracking()
                join a in db.WorkdayAssignments on e.AssignmentId equals a.AssignmentId
                join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
                join u in db.Users on a.UserId equals u.UserId
                where s.BranchId == branch && e.OccurredAt >= start && (e.OccurredAt < end || !endExclusive && e.OccurredAt == end)
                orderby e.OccurredAt descending, e.EventId descending
                select new { e.OccurredAt, e.Action, e.Reason, s.Name, a.WorkDate, u.FullName })
                .Take(limit).ToArrayAsync(ct);
            result.AddRange(rows.Select(e => new OperationsEventRow("Ca làm việc", e.OccurredAt,
                $"{e.Name} · {e.WorkDate:dd/MM/yyyy}", OperationEventLabel(e.Action), e.FullName, e.Reason)));
            // Automatic attendance closure has no human actor and is persisted in audit,
            // rather than workday_events (whose actor is mandatory).
            var automatic = await (from e in db.AuditLogs.AsNoTracking()
                join a in db.WorkdayAssignments on e.EntityKey equals a.AssignmentId.ToString()
                join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
                join u in db.Users on a.UserId equals u.UserId
                where e.EntityType == "Workday" && e.Action == "AUTO_END" && e.ActorUserId == null
                    && e.BranchId == branch && s.BranchId == branch && e.OccurredAt >= start
                    && (e.OccurredAt < end || !endExclusive && e.OccurredAt == end)
                orderby e.OccurredAt descending, e.AuditId descending
                select new { e.OccurredAt, e.Action, s.Name, a.WorkDate, u.FullName })
                .Take(limit).ToArrayAsync(ct);
            result.AddRange(automatic.Select(e => new OperationsEventRow("Ca làm việc", e.OccurredAt,
                $"{e.Name} · {e.WorkDate:dd/MM/yyyy}", OperationEventLabel(e.Action), e.FullName,
                "Hệ thống kết thúc chấm công khi hết giờ ca; vật tư đang giữ được đối soát riêng.")));
        }
        if (await access.Allows("INCIDENT_VIEW", branch, ct: ct))
        {
            var rows = await (from e in db.WorkEvents.AsNoTracking()
                join w in db.WorkItems on e.WorkId equals w.WorkId
                join u in db.Users on e.ActorUserId equals u.UserId
                where w.BranchId == branch && e.BranchId == branch && w.Kind == "INCIDENT"
                    && e.OccurredAt >= start && (e.OccurredAt < end || !endExclusive && e.OccurredAt == end)
                orderby e.OccurredAt descending, e.WorkEventId descending
                select new { e.OccurredAt, e.EventType, e.Reason, w.Title, u.FullName })
                .Take(limit).ToArrayAsync(ct);
            result.AddRange(rows.Select(e => new OperationsEventRow("Sự cố phòng", e.OccurredAt,
                e.Title, OperationEventLabel(e.EventType), e.FullName, e.Reason)));
        }
        if (await access.Allows("ROOM_VIEW", branch, ct: ct))
        {
            var rows = await (from e in db.RoomEvents.AsNoTracking()
                join r in db.Rooms on e.RoomId equals r.RoomId
                join u in db.Users on e.ActorUserId equals u.UserId
                where e.BranchId == branch && r.BranchId == branch && e.OccurredAt >= start && (e.OccurredAt < end || !endExclusive && e.OccurredAt == end)
                orderby e.OccurredAt descending, e.RoomEventId descending
                select new { e.OccurredAt, e.EventType, e.Reason, r.Code, u.FullName })
                .Take(limit).ToArrayAsync(ct);
            result.AddRange(rows.Select(e => new OperationsEventRow("Phòng", e.OccurredAt,
                $"Phòng {e.Code}", OperationEventLabel(e.EventType, "Room"), e.FullName, e.Reason)));
            // PMS changes have no staff actor and are persisted in audit instead of room_events.
            var system = await (from e in db.AuditLogs.AsNoTracking()
                join r in db.Rooms on e.EntityKey equals r.RoomId.ToString()
                where e.EntityType == PmsRoomChange.EntityType && e.ActorUserId == null && e.BranchId == branch && r.BranchId == branch
                    && e.OccurredAt >= start && (e.OccurredAt < end || !endExclusive && e.OccurredAt == end)
                orderby e.OccurredAt descending, e.AuditId descending
                select new { e.OccurredAt, e.Action, e.AfterJson, r.Code })
                .Take(limit).ToArrayAsync(ct);
            result.AddRange(system.Select(e => (e, Change: PmsRoomChange.Read(e.AfterJson))).Where(x => x.Change != null)
                .Select(x => new OperationsEventRow("Phòng", x.e.OccurredAt, $"Phòng {x.e.Code}",
                    OperationEventLabel(x.e.Action, "Room"), PmsRoomChange.SourceName, x.Change!.Reason)));
        }
        if (await access.Allows("INVENTORY_VIEW", branch, ct: ct))
        {
            var rows = await (from e in db.DocumentEvents.AsNoTracking()
                join d in db.InventoryDocuments on e.DocumentId equals d.DocumentId
                join u in db.Users on e.ActorUserId equals u.UserId
                where e.BranchId == branch && d.BranchId == branch && e.OccurredAt >= start && (e.OccurredAt < end || !endExclusive && e.OccurredAt == end)
                orderby e.OccurredAt descending, e.DocumentEventId descending
                select new { e.OccurredAt, e.EventType, e.Reason, d.DocumentId, d.Kind, u.FullName })
                .Take(limit).ToArrayAsync(ct);
            result.AddRange(rows.Select(e => new OperationsEventRow("Kho", e.OccurredAt,
                $"{InventoryDocumentLabel(e.Kind)} #{e.DocumentId}", OperationEventLabel(e.EventType), e.FullName, e.Reason)));
        }
        if (await access.Allows("ASSET_VIEW", branch, ct: ct))
        {
            var rows = await (from e in db.AssetEvents.AsNoTracking()
                join a in db.Assets on e.AssetId equals a.AssetId
                join u in db.Users on e.ActorUserId equals u.UserId
                where e.BranchId == branch && e.OccurredAt >= start && (e.OccurredAt < end || !endExclusive && e.OccurredAt == end)
                orderby e.OccurredAt descending, e.AssetEventId descending
                select new { e.OccurredAt, e.EventType, e.Note, a.Name, a.AssetCode, u.FullName })
                .Take(limit).ToArrayAsync(ct);
            result.AddRange(rows.Select(e => new OperationsEventRow("Tài sản", e.OccurredAt,
                $"{e.Name} · {e.AssetCode}", OperationEventLabel(e.EventType), e.FullName, e.Note)));
        }
        return result.OrderByDescending(e => e.OccurredAt).ThenBy(e => e.Category).Take(limit).ToArray();
    }

    private static string InventoryDocumentLabel(string kind) => kind switch
    {
        "RECEIPT" => "Nhập kho", "ISSUE" => "Xuất kho", "RETURN" => "Hoàn kho",
        "TRANSFER" => "Điều chuyển", "TRANSFER_REQUEST" => "Yêu cầu điều chuyển",
        "TRANSFER_RECEIPT" => "Nhận điều chuyển", "STOCKTAKE" => "Kiểm kê",
        "ADJUSTMENT" => "Điều chỉnh", "MATERIAL_REQUEST" => "Yêu cầu vật tư",
        "REVERSAL" => "Đảo giao dịch", "REPLENISHMENT" => "Bổ sung vật tư",
        "REUSABLE_ISSUE" => "Bàn giao vật tư tái sử dụng", "REUSABLE_RETURN" => "Thu hồi vật tư tái sử dụng",
        _ => "Phiếu kho"
    };

    private static string OperationEventLabel(string action, string? entityType = null)
    {
        if (entityType == "Room" && action == "MOVE") return "Chuyển phòng";
        return ActionLabels.GetValueOrDefault(action, "Thao tác khác");
    }

    private static readonly Dictionary<string, string> ActionLabels = new(StringComparer.OrdinalIgnoreCase)
    {
        ["START"] = "Bắt đầu", ["END"] = "Kết thúc ca", ["AUTO_END"] = "Tự kết thúc ca hết giờ",
        ["CREATE"] = "Đã tạo", ["CREATED"] = "Đã tạo", ["ASSIGN"] = "Phân công", ["ASSIGNED"] = "Phân công",
        ["CANCEL"] = "Đã hủy", ["CANCELLED"] = "Đã hủy", ["SUBMIT"] = "Đã gửi", ["SUBMITTED"] = "Đã gửi",
        ["APPROVE"] = "Đã duyệt", ["APPROVED"] = "Đã duyệt", ["REJECT"] = "Đã từ chối", ["REJECTED"] = "Đã từ chối",
        ["POST"] = "Ghi sổ", ["POSTED"] = "Ghi sổ", ["COMPLETE"] = "Hoàn thành", ["VERIFY"] = "Xác nhận",
        ["MOVE"] = "Chuyển vị trí", ["CONDITION"] = "Cập nhật tình trạng",
        ["ROOM_ISSUE_REPORTED"] = "Phát hiện sự cố", ["ROOM_ISSUE_CONFIRMED"] = "Xác nhận sự cố",
        ["ROOM_ISSUE_APPROVED"] = "Xác nhận sự cố",
        ["ROOM_ISSUE_REPAIR_REQUESTED"] = "Chuyển sửa chữa", ["ROOM_ISSUE_REPAIR_CREATED"] = "Tạo việc sửa chữa",
        ["ROOM_ISSUE_REPAIR_REVIEW"] = "Chờ trưởng đội xác nhận", ["ROOM_ISSUE_REPAIR_APPROVED"] = "Trưởng đội đã xác nhận sửa chữa",
        ["ROOM_ISSUE_HOUSEKEEPING_ASSIGNED"] = "Giao nhân viên dọn phòng khắc phục", ["ROOM_ISSUE_HOUSEKEEPING_REWORK"] = "Yêu cầu khắc phục lại",
        ["ROOM_ISSUE_HOUSEKEEPING_DONE"] = "Nhân viên dọn phòng đã khắc phục",
        ["REPAIR_REWORK_REQUIRED"] = "Yêu cầu sửa lại",
        ["ROOM_ISSUE_REPAIR_COMPLETED"] = "Sửa chữa hoàn tất", ["ROOM_ISSUE_REINSPECTION_REQUIRED"] = "Chờ kiểm tra sau khắc phục",
        ["ROOM_ISSUE_CLOSED"] = "Đã xử lý sự cố", ["ROOM_ISSUE_REJECTED"] = "Từ chối báo cáo",
        ["REPLACEMENT_OUT"] = "Đưa tài sản cũ ra khỏi phòng", ["REPLACEMENT_IN"] = "Lắp tài sản thay thế",
        ["CHECK-IN"] = "Nhận phòng", ["CHECKIN"] = "Nhận phòng",
        ["CHECK-OUT"] = "Trả phòng", ["CHECKOUT"] = "Trả phòng",
        ["RESERVE"] = "Đặt phòng", ["CANCEL-RESERVATION"] = "Hủy đặt phòng",
        ["RESERVATION_MOVE_IN"] = "Nhận đặt phòng chuyển đến", ["RESERVATION_MOVE_OUT"] = "Chuyển đặt phòng",
        ["OCCUPANCY_MOVE_IN"] = "Nhận khách chuyển đến",
        ["BLOCK"] = "Chặn phòng", ["UNBLOCK"] = "Gỡ chặn phòng",
        ["READINESS_REEVALUATED"] = "Đánh giá lại mức sẵn sàng của phòng",
        ["REMEDIATION_REVIEWED"] = "Đánh giá lại phòng sau khắc phục",
        ["ADMIN_BASELINE_RESET"] = "Khởi tạo lại trạng thái phòng",
        ["INSPECTION_PASSED"] = "Kiểm tra phòng đạt", ["INSPECTION_FAILED"] = "Kiểm tra phòng không đạt",
        ["CREATE_ROOM_ISSUE"] = "Tạo sự cố phòng", ["CREATE_ROOM_ISSUE_BATCH"] = "Tạo nhóm sự cố phòng",
        ["AUTO_START"] = "Tự động bắt đầu ca", ["AUTO_CANCEL_EXPIRED"] = "Tự hủy ca quá hạn",
        ["SHIFT_EXPIRED_UNFINISHED"] = "Hết ca khi công việc chưa hoàn thành",
        ["SCHEDULE_GENERATED"] = "Tạo lịch làm việc", ["SHIFT_CLOSED"] = "Đã đóng ca",
        ["METADATA_VERIFIED"] = "Xác nhận thông tin lô vật tư", ["LINE_SAVED"] = "Đã lưu vật tư",
        ["BATCH_ADJUSTMENT_SELECTED"] = "Chọn lô điều chỉnh", ["MINIMUM_CHANGED"] = "Cập nhật mức tồn tối thiểu",
        ["DRAFT_UPDATED"] = "Cập nhật phiếu nháp", ["DERIVED"] = "Tạo phiếu liên quan",
        ["REQUEST-INFORMATION"] = "Yêu cầu bổ sung thông tin", ["APPROVE-AND-ISSUE"] = "Duyệt và cấp vật tư",
        ["COUNT"] = "Kiểm đếm", ["CLOSE"] = "Đóng", ["ISSUE"] = "Cấp vật tư",
        ["ISSUED"] = "Đã cấp vật tư", ["ISSUE_CONFIRMED"] = "Xác nhận cấp vật tư",
        ["RECEIVED"] = "Đã nhận", ["REQUESTED"] = "Đã yêu cầu", ["CONFIRMED"] = "Đã xác nhận",
        ["RETURN"] = "Hoàn trả", ["SUPPLY_POSTED"] = "Ghi sổ cấp vật tư",
        ["PERSONAL_USE"] = "Ghi nhận sử dụng vật tư", ["SHIFT_RETURN_REQUESTED"] = "Yêu cầu trả vật tư cuối ca",
        ["ROOM_ALLOCATION_TARGET"] = "Ghi nhận mục tiêu cấp vật tư cho phòng",
        ["ROOM_REMEDIATION_AUTHORIZED"] = "Duyệt cấp bù vật tư cho phòng",
        ["REUSABLE_MOVEMENT"] = "Luân chuyển vật tư tái sử dụng",
        ["REUSABLE_CONFIGURATION_SNAPSHOT"] = "Ghi nhận định mức vật tư tái sử dụng",
        ["REUSABLE_TASK_PLACED"] = "Bố trí vật tư tái sử dụng",
        ["PHYSICALLY_CONFIRMED"] = "Xác nhận ghi giảm thực tế", ["APPLIED"] = "Đã áp dụng",
        ["BF04_CREATED"] = "Tạo yêu cầu bổ sung", ["BF04_PLAN"] = "Lập kế hoạch bổ sung",
        ["BF04_DELIVERY"] = "Giao vật tư bổ sung", ["BF04_REQUIREMENT"] = "Ghi nhận nhu cầu bổ sung",
        ["UPDATE"] = "Cập nhật", ["CONFIGURE"] = "Cấu hình", ["CONFIGURED"] = "Đã cấu hình",
        ["ACTIVATE"] = "Kích hoạt", ["DEACTIVATE"] = "Ngừng hoạt động", ["DISABLE"] = "Ngừng sử dụng",
        ["GRANT"] = "Cấp quyền", ["REVOKE"] = "Thu hồi quyền", ["CONFIGURE_PERMISSIONS"] = "Cấu hình quyền",
        ["UPDATE_PROFILE"] = "Cập nhật hồ sơ", ["UPDATE_CONTACT"] = "Cập nhật thông tin liên hệ",
        ["PASSWORD_CHANGED"] = "Đổi mật khẩu", ["PASSWORD_RESET_EMAIL"] = "Gửi thư đặt lại mật khẩu",
        ["INVITATION_QUEUED"] = "Đưa thư mời vào hàng đợi", ["UPLOAD"] = "Tải lên", ["INVALIDATE"] = "Vô hiệu hóa",
        ["REGISTER"] = "Đăng ký", ["REGISTER_BULK"] = "Đăng ký hàng loạt", ["PUBLISH"] = "Công bố",
        ["LINK"] = "Liên kết", ["ACCEPT"] = "Tiếp nhận", ["REOPEN"] = "Mở lại",
        ["PAUSE"] = "Tạm dừng", ["RESUME"] = "Tiếp tục", ["PROGRESS"] = "Cập nhật tiến độ",
        ["ROUTE"] = "Chuyển xử lý", ["TRIAGE"] = "Phân loại", ["ESCALATE"] = "Chuyển cấp xử lý",
        ["PASS"] = "Kiểm tra đạt", ["FAIL"] = "Kiểm tra không đạt", ["CHECK"] = "Ghi kết quả kiểm tra",
        ["RESOLVED"] = "Đã xử lý", ["REWORK_REQUIRED"] = "Yêu cầu làm lại",
        ["REWORK_RESET"] = "Đặt lại kết quả kiểm tra để làm lại",
        ["HANDOVER_OFFERED"] = "Đề nghị bàn giao", ["HANDOVER_ACCEPTED"] = "Nhận bàn giao",
        ["HANDOVER_REJECTED"] = "Từ chối bàn giao", ["SUPERVISOR_HANDOVER_REQUESTED"] = "Đề nghị giám sát tiếp nhận",
        ["SUPERVISOR_HANDOVER_ACCEPTED"] = "Giám sát tiếp nhận bàn giao",
        ["CLEANING_DISPATCH"] = "Phân công dọn phòng", ["CLEANING_WITH_INCIDENT"] = "Hoàn thành dọn phòng có sự cố",
        ["CLEANING_MATERIAL_REPORT"] = "Báo cáo vật tư dọn phòng", ["CLEANING_ISSUE_CONFIRMED"] = "Xác nhận sự cố khi dọn phòng",
        ["WORK_MATERIALS_CONFIRMED"] = "Xác nhận vật tư công việc", ["MANUAL_MATERIALS_ACCEPTED"] = "Tiếp nhận vật tư thủ công",
        ["SUPPLIES_CONSUMED_AT_ACCEPTANCE"] = "Ghi nhận tiêu hao khi nhận việc",
        ["PAPER_INSPECTION_RECORDED"] = "Ghi nhận kết quả kiểm tra trên giấy",
        ["EXECUTION_CHECKLIST_ATTACHED"] = "Đính kèm danh sách kiểm tra",
        ["MAINTENANCE_CREATED"] = "Tạo việc bảo trì", ["MAINTENANCE_RESULT"] = "Ghi nhận kết quả bảo trì",
        ["MAINTENANCE_UNREPAIRABLE"] = "Xác nhận không thể sửa chữa", ["REPAIR_SUCCEEDED"] = "Sửa chữa thành công",
        ["EXTERNAL_REPAIR_ACCEPTED"] = "Nghiệm thu sửa chữa bên ngoài",
        ["REPLACEMENT_PROPOSED"] = "Đề xuất thay thế", ["REPLACEMENT_APPROVED"] = "Duyệt thay thế",
        ["REPLACEMENT_INSTALLED"] = "Đã lắp đặt thay thế", ["REPLACEMENT_CONFIRMED"] = "Xác nhận thay thế",
        ["REPLACEMENT_RECONCILED"] = "Đối soát thay thế", ["RESTORE_ROOM_BLOCK"] = "Chặn lại phòng",
        ["ROOM_ISSUE_ASSET_DELIVERED"] = "Đã giao tài sản", ["ROOM_ISSUE_ASSET_PURCHASE_REQUESTED"] = "Đề nghị mua tài sản",
        ["ROOM_ISSUE_MATERIAL_REQUESTED"] = "Yêu cầu cấp vật tư khắc phục",
        ["ROOM_ISSUE_INSPECTION_PASSED"] = "Kiểm tra khắc phục đạt",
        ["ROOM_ISSUE_INSPECTION_FAILED"] = "Kiểm tra khắc phục không đạt",
        ["ROOM_ISSUE_INSPECTION_REQUESTED"] = "Yêu cầu kiểm tra khắc phục",
        ["INCIDENT_CAUSE_VERIFIED"] = "Xác minh nguyên nhân sự cố", ["INCIDENT_TECHNICAL_OPINION"] = "Ghi nhận ý kiến kỹ thuật",
        ["WORKFLOW_REQUESTED"] = "Gửi yêu cầu", ["WORKFLOW_APPROVED"] = "Duyệt yêu cầu",
        ["WORKFLOW_RECEIVED"] = "Tiếp nhận yêu cầu"
    };
}
