# Cảnh báo giờ và lịch phân ca thử nghiệm

Ngày 08/12/2026, Asia/Bangkok. Local đã hoàn tất; AWS chờ thao tác SSM.

## Thay đổi
- Backend tra role của mẫu ca: chỉ HK_STAFF bỏ cảnh báo DAY 480 phút. Vẫn tính đủ thời lượng, cảnh báo WEEK 2.400 phút và giữ kiểm tra trùng ca. Token xác nhận chứa chính sách áp dụng để không tái dùng xác nhận cũ khi chính sách đổi.
- Giao diện phân ca và thiết lập ba ca phản ánh đúng chính sách; thông báo lỗi chung không áp đặt 8 giờ cho mọi vai trò.
- Cập nhật tests unit/SQL: HK9h không cần xác nhận ngày; HK45h/tuần vẫn cần token; giám sát vẫn cảnh báo ngày. Fixture lịch sử tự đặt lại mẫu cũ bên trong transaction rollback của clone, giữ nguyên toàn bộ assertions bảo toàn lịch sử và chặn lịch đang mở.

## Database local
- Database: HotelOpsCompactWorkdayTestLocalDev_20261126, nguồn FinalDB đã xác nhận ở tác vụ trước.
- Backup COPY_ONLY/CHECKSUM và VERIFYONLY đạt: C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/HotelOps_before_workday_reset_20261208_1425.bak.
- Xóa 16 assignments và 16 workday events sau diễn tập rollback đạt. Không có liên kết work_assignments hoặc staff_supply_allocations. Giữ mẫu ca, audit, người dùng, đặt phòng, công việc và vật tư; ghi thêm audit reset.
- Sau reset: assignments=0, events=0; disabled trigger=0, untrusted/disabled CHECK=0, untrusted/disabled FK=0. Hai chi nhánh giữ đúng 00–09,08–17,16–01 với sức chứa4. Script cấu hình chạy lại configured_scopes=0.
- API local đã chạy lại, health ok/57 bảng. API PID5972, Vite PID42456; metadata dưới artifacts/local-runtime.

## Kiểm chứng
- dotnet build HotelOps.slnx: Passed,0 warnings,0 errors.
- dotnet test HotelOps.slnx -c Release với clone cycle/dispatch: 443 Passed,96 Skipped,0 Failed. Các test SQL tùy chọn khác chưa có môi trường nên không coi là đã kiểm chứng.
- 13 regression giờ làm: Passed; có kiểm thử dịch vụ thật với SQL rollback clone.
- Frontend TypeScript/Vite build: Passed; còn hai warning PURE annotation của dependency SignalR.
- Browser regression compact-workday-cycle:1/1 Passed. Diff check Passed (Git nhắc LF/CRLF).
- Review độc lập phát hiện test SQL cũ còn yêu cầu DAY; đã cập nhật và bổ sung weekly/supervisor regression.

## File trong phạm vi
- src/HotelOps.Api/Compact/Services/WorkdayService.Hours.cs
- frontend/src/compact/workday-assignment.tsx
- frontend/src/compact/workday-housekeeping-cycle.tsx
- frontend/src/compact/workday-scheduling.ts
- tests/HotelOps.Compact.Tests/WorkdayHoursTests.cs
- tests/HotelOps.Compact.Tests/CycleDatabaseTests.cs
- scripts/database/compact-v2/reset-test-workday.sql
- scripts/database/compact-v2/configure-housekeeping-cycle.sql
- docs/ui/compact-ux.md và báo cáo/kế hoạch/journal liên quan.

## Lỗi trong quá trình và cách xử lý
Python không có trong PATH; dùng apply_patch/Node. Lượt build đầu bị quyền NuGet, lượt sau bị API cũ khóa DLL; nâng quyền và dừng đúng tiến trình được quản lý rồi build thành công. Backup đầu thiếu dấu phân cách đường dẫn, chưa ghi backup hoặc xóa dữ liệu; đã sửa và VERIFYONLY đạt. Diễn tập reset đầu thiếu QUOTED_IDENTIFIER nên rollback, đã bổ sung SET options và diễn tập lại đạt. Script cấu hình có BOM giữa file do ghép nội dung, đã loại bỏ trước khi chạy thành công. Test đầu có lỗi tạo trùng ca giám sát và ba test lệ thuộc clone chưa từng cấu hình; đã sửa fixture dữ liệu, giữ nguyên assertions, toàn bộ suite cuối đạt.

## Chưa hoàn tất trên AWS
Không có AWS CLI/profile/SSH trên máy. Đã yêu cầu người dùng chạy SSM chỉ đọc để xác định đúng DB, số lịch, MAX ID, liên kết công việc/vật tư và cấu hình ca. Chưa xóa hoặc sửa dữ liệu AWS trong tác vụ này. Sau output cần backup/VERIFYONLY, diễn tập rồi reset đúng snapshot và chạy script cấu hình ba ca. Nếu có liên kết, script dừng thay vì xóa dữ liệu nghiệp vụ ngoài phạm vi. Cảnh báo giờ mới cần bản code này được phát hành; chưa commit/push/deploy.

AgentWiki publish skipped; journal chỉ lưu local. Bằng chứng: artifacts/local-runtime/housekeeping-hours-*.log.
