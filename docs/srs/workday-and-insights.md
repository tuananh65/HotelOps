# 4.5 Ca làm, tổng hợp và thông báo

[Mục lục SRS](../SRS_HotelOps.md).

## 4.5.1 FR-WD-001 — Cấu hình mẫu ca

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người quản lý lịch tạo/sửa mẫu ca theo chi nhánh, bộ phận, role và capacity. |
| Tiền điều kiện | Quyền SHIFT_MANAGE ở branch, department/role active và tổ hợp hợp lệ. |
| Luồng chính | 1. Đọc configuration. 2. Tạo hoặc cập nhật shift với start/end minute, capacity, active. 3. Kiểm lịch sử/dependency/version. 4. Lưu template và trả kết quả. |
| Thay thế / Ngoại lệ | Tên rỗng/quá 150, giờ không hợp lệ, capacity không đáp ứng số đã xếp, mẫu trùng hoặc deactivate khi còn lịch không cho phép bị chặn. |
| Quy tắc / Validation | 0 ≤ start < end ≤ 1440 theo contract; không mô tả ca qua nửa đêm như capability đã có. Khi có history, không tùy ý đổi department/role/giờ gắn mẫu cũ. |
| Dữ liệu vào → ra | SaveWorkdayShiftRequest/RowVersion → shift/configuration options. |
| Quyền | `SHIFT_MANAGE`, scope branch và quan hệ department/role. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: WorkdayService.Scheduling](../../src/HotelOps.Api/Compact/Services/WorkdayService.Scheduling.cs), [src: WorkdayController](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs), [src: workday-settings.tsx](../../frontend/src/compact/workday-settings.tsx). |

## 4.5.2 FR-WD-002 — Lịch, ứng viên và phân ca đơn/lô

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Quản lý xem personnel/calendar/tuần và phân ca; nhân viên đọc phần lịch được phép. |
| Tiền điều kiện | Shift active, nhân viên/membership/role đáp ứng ngày chọn; ngày chưa hết ca, không trùng lịch, còn capacity. |
| Luồng chính | 1. Lấy calendar/personnel/week/candidates. 2. Chọn ngày và nhân viên. 3. Xem cảnh báo giờ/lễ. 4. Xác nhận token cảnh báo khi có. 5. Assign đơn hoặc batch nguyên tử, ghi assignment/event/audit. |
| Thay thế / Ngoại lệ | Ngày ngoài hôm nay đến +366 ngày, ngày trùng, capacity đầy, overlap hoặc ứng viên hết điều kiện bị chặn. Batch tối đa 31 ngày và 100 user, chịu ràng buộc tháng/lịch trong service; cảnh báo đã thay đổi làm token xác nhận cũ không hợp lệ. |
| Quy tắc / Validation | Cảnh báo >480 phút/ngày hoặc >2400 phút/tuần là ngưỡng trong code, không phải kết luận pháp luật lao động. Tổng lịch cộng nhiều branch/department nhưng không trả chi tiết ngoài phạm vi; ENDED vẫn tính, CANCELLED không tính. |
| Dữ liệu vào → ra | shiftId/dates/userIds/version/operation key, holiday/hour acknowledgements → candidates/slots/warnings và assignments. |
| Quyền | Ghi/candidates `SHIFT_MANAGE`; đọc cá nhân theo `ATTENDANCE_RECORD` và ReadScope; personnel theo authority riêng. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: WorkdayService](../../src/HotelOps.Api/Compact/Services/WorkdayService.cs), [src: WorkdayService.Scheduling](../../src/HotelOps.Api/Compact/Services/WorkdayService.Scheduling.cs), [src: WorkdayService.Hours](../../src/HotelOps.Api/Compact/Services/WorkdayService.Hours.cs), [src: WorkdayService.Personnel](../../src/HotelOps.Api/Compact/Services/WorkdayService.Personnel.cs). |

## 4.5.3 FR-WD-003 — Bắt đầu tự động, kết ca, hủy lịch và quyền thao tác trong ca

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Hệ thống đồng bộ lịch thành ca làm; nhân viên kết thúc ca của mình; quản lý hủy lịch chưa bắt đầu; người dùng xem command-access/history/personal-summary. |
| Tiền điều kiện | Lịch/role/membership active và cửa sổ thời gian theo timezone branch; không có ca/allocation xung đột. |
| Luồng chính | 1. Synchronize đến giờ đưa PLANNED đủ điều kiện sang WORKING. 2. Command-access trả khả năng thao tác. 3. Nhân viên end ca WORKING. 4. Ghi EndedAt/event và lịch hoàn vật tư HK. 5. Summary/history phản ánh thời gian và trạng thái. |
| Thay thế / Ngoại lệ | Chỉ PLANNED được cancel có lý do. Ca không bắt đầu được expiry xử lý theo grace của service. Ca WORKING HK không auto-end; loại khác có đường hết hạn. Không cho end ca của người khác; trách nhiệm công việc đang mở chịu guard closure. |
| Quy tắc / Validation | Không có endpoint start ca thủ công trong inventory hiện hành. Clock/worker và một số đường đọc/sync kích hoạt đồng bộ; kỳ tick không bảo đảm thời gian thực tuyệt đối. Tiếp tục việc đã nhận không đồng nghĩa được nhận việc mới sau giờ ca. |
| Dữ liệu vào → ra | actor/branch/date; end/cancel ActionRequest; tick → command-access, assignment/history/personal hours/summary. |
| Quyền | End `ATTENDANCE_RECORD` own; cancel `SHIFT_MANAGE`; query theo own/branch. Exempt shift của SYS_ADMIN/OWNER/OM không cấp thêm quyền nghiệp vụ. |
| Trạng thái | **Đầy đủ (source)**; runtime worker chưa kiểm chứng. |
| Nguồn | [src: ShiftExpiryService](../../src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs), [src: WorkdayService](../../src/HotelOps.Api/Compact/Services/WorkdayService.cs), [src: WorkdayService.CommandAccess](../../src/HotelOps.Api/Compact/Services/WorkdayService.CommandAccess.cs), [src: WorkdayService.Summary](../../src/HotelOps.Api/Compact/Services/WorkdayService.Summary.cs). |

## 4.5.4 FR-INS-001 — Dashboard theo vai trò

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người dùng mở tổng quan cá nhân, quản trị, vận hành, buồng phòng, bảo trì hoặc kho theo quyền. |
| Tiền điều kiện | Đã xác thực, đúng branch và quyền của dashboard cụ thể. |
| Luồng chính | 1. Shell chọn workspace theo role. 2. Gọi personal/administration/dashboard/housekeeping/maintenance/inventory/stock. 3. Backend tính dữ liệu có quyền xem. 4. Hiển thị số liệu/hàng đợi và điều hướng tới đối tượng liên quan. |
| Thay thế / Ngoại lệ | Quyền module thiếu thì dữ liệu bị loại hoặc request bị từ chối theo endpoint; dashboard không hứa mọi user đều thấy mọi chỉ số. taskPeriod sai bị chặn; OM không hiển thị OPERATIONAL như module đang quản lý. |
| Quy tắc / Validation | Dashboard là projection, không tự thực hiện quyết định nghiệp vụ. Administration chấp nhận quyền quản trị liên quan; không đánh đồng với DASHBOARD_VIEW của nghiệp vụ. |
| Dữ liệu vào → ra | branch/period và actor → DTO tổng hợp các module được phép, liên kết work/documents. |
| Quyền | `DASHBOARD_VIEW` ở dashboard chung; endpoint chuyên biệt kiểm role/grant/own theo InsightService partial tương ứng. |
| Trạng thái | **Đầy đủ (source)**; không cam kết tần suất refresh/SLA ngoài cơ chế đã mô tả. |
| Nguồn | [src: InsightService](../../src/HotelOps.Api/Compact/Services/InsightService.cs), [src: InsightService.Personal](../../src/HotelOps.Api/Compact/Services/InsightService.Personal.cs), [src: InsightService.Housekeeping](../../src/HotelOps.Api/Compact/Services/InsightService.Housekeeping.cs), [src: InsightService.Maintenance](../../src/HotelOps.Api/Compact/Services/InsightService.Maintenance.cs), [src: InsightService.Inventory](../../src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs). |

## 4.5.5 FR-INS-002 — Tổng hợp chủ sở hữu và drill-down

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Owner xem tổng quan nhiều chi nhánh, phòng/tài sản/tồn kho, liên kết phòng, bảo trì định kỳ và báo cáo Owner. |
| Tiền điều kiện | Đáp ứng guard Owner và quyền đọc liên quan; phạm vi branch/filters hợp lệ. |
| Luồng chính | 1. Gọi insights/owner. 2. Chọn rooms/assets/stock. 3. Mở room-links/preventive hoặc report theo loại. 4. Backend tổng hợp và trả dữ liệu đọc. |
| Thay thế / Ngoại lệ | Loại report hoặc phạm vi sai bị từ chối; không dùng drill-down để bypass quyền nguồn. Không có nút/API mutation đặc biệt chỉ vì là Owner. |
| Quy tắc / Validation | Hạn chế read-only trong WorkService vẫn áp dụng; số liệu là kết quả query snapshot thời điểm gọi, không chứng minh dữ liệu lịch sử đã đầy đủ. |
| Dữ liệu vào → ra | filter/branch/id/report/date → Owner overview, resource rows, links và report rows. |
| Quyền | Guard Owner và permission checks tại Owner/OwnerReports; seed read ALL không đồng nghĩa quyền sửa ALL. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: InsightService.Owner](../../src/HotelOps.Api/Compact/Services/InsightService.Owner.cs), [src: InsightService.OwnerReports](../../src/HotelOps.Api/Compact/Services/InsightService.OwnerReports.cs), [src: owner-workspace.tsx](../../frontend/src/compact/owner-workspace.tsx). |

## 4.5.6 FR-INS-003 — Báo cáo, ledger, thời gian và audit

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người có quyền phân tích báo cáo nghiệp vụ, sổ kho, thời gian công việc và audit; UI có xuất CSV. |
| Tiền điều kiện | Permission đúng report/module và branch; khoảng ngày hợp lệ. |
| Luồng chính | 1. Chọn report/filter. 2. Query data/read model theo loại. 3. Xem bảng/drill-down. 4. UI tạo CSV từ dữ liệu trả về. 5. Audit/ledger/time cho phép lần ngược event/movement/interval liên quan. |
| Thay thế / Ngoại lệ | Report lạ, start > end hoặc range >366 ngày bị lỗi ở report service. Không đủ ASSET_VIEW/ROOM_VIEW/MR_VIEW/SHIFT_MANAGE/INVENTORY_VIEW tương ứng thì không được đọc dù có REPORT_VIEW. |
| Quy tắc / Validation | Có giới hạn query theo report: ví dụ stock Take(10000), time Take(500); không khẳng định export toàn DB. Time đọc WorkInterval không phải bảng lương. CSV frontend không chứng minh endpoint PDF/XLSX Compact. |
| Dữ liệu vào → ra | report/branch/from/to/page/search/userId → report rows/audit rows/movements/intervals; CSV ở client. |
| Quyền | `REPORT_VIEW` + quyền module; audit `AUDIT_VIEW`; time `TASK_VIEW` và own scope; ledger/inventory theo service. |
| Trạng thái | **Đầy đủ (source)** cho các loại switch hiện có; giới hạn từng loại giữ ở executable owner. |
| Nguồn | [src: InsightService](../../src/HotelOps.Api/Compact/Services/InsightService.cs), [src: InsightService.ResourceReports](../../src/HotelOps.Api/Compact/Services/InsightService.ResourceReports.cs), [src: report-csv.ts](../../frontend/src/compact/report-csv.ts). |

## 4.5.7 FR-NOT-001 — Hộp thư, đã đọc, xác nhận và realtime

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người nhận theo dõi notification liên quan, đánh dấu đọc hoặc acknowledge khi cần. |
| Tiền điều kiện | Session hợp lệ, notification thuộc người nhận và vẫn được thấy theo quyền nguồn. |
| Luồng chính | 1. Lấy unread count/inbox theo branch/page. 2. Realtime pulse hoặc polling báo thay đổi. 3. Mở nội dung/liên kết. 4. Read ghi DeliveredAt/ReadAt nếu chưa có. 5. Acknowledge ghi AcknowledgedAt với loại yêu cầu xác nhận. |
| Thay thế / Ngoại lệ | Quyền nguồn bị thu hồi làm notification không còn visible; acknowledge loại không yêu cầu bị lỗi. Mất kết nối dùng reconnect/polling, không bảo đảm push tức thời. |
| Quy tắc / Validation | Không lấy userId tùy ý từ client để đọc hộp thư khác; low-stock/expiry và transfer/replacement có visibility riêng. Read/ack không đồng nghĩa đã hoàn thành công việc. |
| Dữ liệu vào → ra | page/pageSize/branch, notificationId → inbox/unread/pulse và read/ack timestamps. |
| Quyền | Actor nhận + NotificationService.Visible, quyền module và role-path theo loại; hub authenticated. |
| Trạng thái | **Đầy đủ (source)**; transport LongPolling, chưa thử realtime runtime. |
| Nguồn | [src: NotificationService](../../src/HotelOps.Api/Compact/Services/NotificationService.cs), [src: NotificationRealtimeReader](../../src/HotelOps.Api/Compact/Services/NotificationRealtimeReader.cs), [src: notification-realtime.tsx](../../frontend/src/compact/notification-realtime.tsx). |

## 4.5.8 FR-ADV-001 — Tư vấn nhu cầu và điều chuyển

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người có quyền tương ứng yêu cầu gợi ý DEMAND hoặc TRANSFER, phục vụ quyết định của con người. |
| Tiền điều kiện | Intent được hỗ trợ, branch/data scope hợp lệ; horizon 1–90 ngày. |
| Luồng chính | 1. Gửi advisory request. 2. Tải dữ liệu được phép. 3. Tính thống kê/quy tắc. 4. Nếu provider cấu hình, gọi Responses API để bổ sung kết quả; dùng fallback theo xử lý provider. 5. Trả gợi ý, cơ sở và provider mode. |
| Thay thế / Ngoại lệ | Intent/horizon sai hoặc thiếu quyền bị từ chối; không có provider dùng `STATISTICAL_RULES`. Lỗi provider được xử lý theo fallback/error code hiện có, không ghi một giao dịch thay cho lời khuyên. |
| Quy tắc / Validation | Không gọi tool thay người dùng, không tự tạo phiếu/duyệt/chuyển kho. Dữ liệu gửi provider và trạng thái tích hợp cần xác minh tại target trước nghiệm thu. |
| Dữ liệu vào → ra | AdvisoryRequest(intent/branch/days và options) → AdvisoryResult; không trả stock movement. |
| Quyền | DEMAND kiểm `INVENTORY_VIEW`; TRANSFER cần role-path OM + `TRANSFER_REQUEST_CREATE`; rate limit riêng. |
| Trạng thái | **Một phần**: deterministic path có source; external AI phụ thuộc cấu hình, chưa gọi live. |
| Nguồn | [src: AdvisoryService](../../src/HotelOps.Api/Compact/Services/AdvisoryService.cs), [src: AdvisoryMath](../../src/HotelOps.Api/Compact/Services/AdvisoryMath.cs), [src: AdvisoryProvider](../../src/HotelOps.Api/Compact/Services/AdvisoryProvider.cs), [src: AdvisoryController](../../src/HotelOps.Api/Compact/Controllers/AdvisoryController.cs). |
