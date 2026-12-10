# Bàn giao, yêu cầu và phân việc — 27/11/2026

## Kết quả

- Một nút đề nghị bàn giao CLEANING/REWORK trước nhận việc; API và UI khóa nhận/bắt đầu khi chờ giám sát, chặn bàn giao sau nhận. Gửi lại cùng operation không ghi trùng. Người được phân lại vẫn được đề nghị trước nhận.
- Form vật tư có checkbox 18px, nhãn và số lượng rõ, dùng được trên màn 390px. Chi tiết vật tư và quy trình sự cố ở giữa trang; thao tác cấp/từ chối đặt trước vật tư.
- Thông báo mới màu thông tin; cảnh báo vàng, lỗi đỏ, thành công xanh. Trưởng bảo trì mặc định hàng đợi cần xử lý, màu trạng thái kèm chữ; form giao sửa chữa đặt trước phần phân tích bổ sung.
- Gỡ lịch nhân viên khỏi menu, đầu trang, liên kết tổng quan và route trực tiếp. OM giữ phân ca; HK kết thúc ca bằng nút riêng trên đầu trang, giữ kiểm tra việc mở và hoàn trả sau 5 phút.
- Gỡ cấu hình checklist của trưởng bảo trì ở UI và API. Kiểm tra trực tiếp ID kỹ thuật viên loại tài khoản Owner giống danh sách lựa chọn. Khóa nút giao sửa chữa khi danh sách kỹ thuật viên chưa tải thành công.

## File thuộc phạm vi lượt này

Frontend `frontend/src/compact/`: `app.tsx`, `alert-popup.tsx`, `alert-popup.css`, `notification-realtime.tsx`, `ui.tsx`, `api.ts`, `work.tsx`, `workflow.ts`, `requests.tsx`, `requests.css`, `room-issues.tsx`, `rooms.tsx`, `shift-command-guard.tsx`, `shift-close.tsx` (mới), `operations-configuration.tsx`, `personal-overview.tsx`, `housekeeping-personal.tsx`, `housekeeping-overview.tsx`, `housekeeping-staff.tsx`, `maintenance-personal.tsx`, `maintenance-overview.tsx`.

Backend `src/HotelOps.Api/Compact/`: `Services/WorkService.cs`, `Services/WorkService.SupervisorHandover.cs`, `Services/WorkService.ExecutionChecklist.cs`, `Services/TemplateService.cs`, `Security/CleaningContinuationAccess.cs`.

Tests `tests/HotelOps.Compact.Tests/`: `SupervisorHandoverPolicyTests.cs`, `SupervisorHandoverDatabaseTests.cs`, `MaintenanceChecklistConfigurationTests.cs`. Quy tắc UX cập nhật trong `docs/ui/compact-ux.md`. Giữ nguyên thay đổi có sẵn của workspace; không commit/push.

## Kiểm chứng

- `dotnet build HotelOps.slnx --no-restore`: Passed, 0 warnings/errors.
- `dotnet test HotelOps.slnx --no-build --no-restore`: 282 passed, 20 SQL-dependent skipped.
- SQL test SupervisorHandoverDatabaseTests chạy riêng trên `HotelOpsCompactWorkdayTestNormSql20261127`: Passed, rollback sau thử. Kiểm chứng gửi lại, chặn start/accept/legacy, không tiêu hao, phân công lại và đã nhận không bàn giao.
- 17 frontend focused tests: Passed. TypeScript/Vite build: Passed; còn 2 cảnh báo PURE annotation từ SignalR.
- Browser thật: HK Staff, Maintenance Supervisor, OM, Storekeeper qua menu/route/modal; form desktop/mobile 390px; không có page errors. API thực tế trưởng bảo trì bị 403 tại cấu hình checklist; quyền thao tác đúng ca vẫn giữ.
- Database chạy `HotelOpsCompactWorkdayTestLocalDev_20261126`, không đổi schema. Backup COPY_ONLY/CHECKSUM và VERIFYONLY: `HotelOps-before-operations-ux-20261127-1315.bak` trong thư mục Backup của SQL Server.
- API mới port 5081 PID 38012; Vite tái sử dụng port 5173 PID 27456. Runtime/ảnh: `.artifacts/operations-ux-runtime/`.

## Giới hạn và lỗi đã xử lý

- Không gửi cấp phát hoặc phân công thật chỉ để thử: yêu cầu kho hiện có đã fulfilled. UI/đọc API đã kiểm chứng; chuỗi claim→issue mới không chạy với dữ liệu vận hành.
- Chưa stress test hai HTTP requests đồng thời. Backend serialize bằng khóa transaction StaffSupplies; SQL regression xác nhận các guard và idempotency.
- Lần gọi SQL test đầu bị guard tên database chặn trước truy cập; đã sửa cách đặt connection catalog và chạy lại Passed. Backup đầu thiếu dấu phân cách đường dẫn, chưa tạo được; lần sau backup/verify thành công. Browser lần đầu chạy sớm hơn API sẵn sàng; kiểm tra lại bốn vai trò Passed. Build trung gian phát hiện khóa thông báo trùng, đã sửa và build lại.
