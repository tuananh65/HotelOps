# Kiểm tra bổ sung của người tổng hợp

Không sửa source, DB hoặc tài liệu đầu vào. Đã đọc toàn văn WorkdayService.cs, ShiftExpiryService.cs, OperationsWorker.cs và InvitationDeliveryWorker.cs; WorkdayService.Scheduling.cs chỉ đoạn AssignBatch/Configuration, không nhận full coverage.

## Thông báo phân ca — BUS-I01

Report3 dòng 3650, UC-138 Normal Flow bước 6 yêu cầu thông báo in-app cho nhân viên chịu ảnh hưởng. WorkdayService.Assign dòng 92–110 chỉ lưu WorkdayAssignment, WorkdayEvent và Audit; AssignBatch trong WorkdayService.Scheduling.cs dòng 74–119 có cùng các side effect. Event helper chỉ thêm WorkdayEvent.

OperationsWorker Tick xử lý maintenance schedule, work overdue và low stock. InvitationDeliveryWorker xử lý email invitation. ShiftExpiryService xử lý tự bắt đầu/kết thúc ca, supplies và cảnh báo HK còn công việc khi hết giờ; không phải thông báo lúc tạo assignment. SQL 06_Workday.sql đoạn tạo bảng và trigger chỉ có immutable workday_events, không có insert trigger gửi notification trong đoạn đó.

Kết luận chắc chắn: chưa thấy producer thông báo phân ca trong các đường service/worker đã đọc. Giữ BUS-I01 là UNVERIFIED cho hành vi triển khai toàn hệ thống: chưa kiểm catalog trigger live cho Workday, chưa tạo ca và quan sát notification. Không đổi requirement thành không cần thông báo để che khoảng trống này.

## Kiểm tra lại findings

- AssetService.cs:70–71 dùng Any CLOSED verified maintenance cho asset, không ràng buộc lần hỏng; xác nhận static predicate của BUS-I02.
- DocumentService.Inventory.cs:16–17 loại người duyệt khỏi Derivations ISSUE; xác nhận predicate của WFC-S01, không suy sang typed refill.
- InsightService.Owner.cs:59 và OwnerReports.cs:33 xác nhận DATA-S01/S02. Phản ví dụ từ source không đồng nghĩa dữ liệu live đang gặp.
- account-management.tsx:293 không có MAINTENANCE_STAFF; InventoryLifecycleService.cs:67–68 kiểm timestamp bất biến trong khi UI slice(0,16). Xác nhận UI-C02/C01.

## Bảo toàn và kiểm chứng

`audit-validation.json` ghi 5.819 file đối chiếu hash không đổi, không có file baseline bị mất; cả bảy input Downloads không đổi. Kiểm tra này giới hạn các extension và kích thước ghi trong validate-audit.py, không nhận là hash lại mọi byte toàn ổ đĩa. Git tracked diff trống. Sáu report không có link Markdown nội bộ hỏng hoặc Unicode replacement character ở thời điểm kiểm tra.

Không có server nền do người tổng hợp khởi động. Process hash validation đã kết thúc bình thường. Build/test kết quả được lấy từ logs thực thi của audit; không chạy lại chỉ để tăng số test.
