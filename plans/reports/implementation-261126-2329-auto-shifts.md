# Kết quả sửa ca tự có hiệu lực

Đã bỏ yêu cầu bấm bắt đầu ca. Ca được phân tự chuyển sang WORKING trong giờ hợp lệ, kiểm tra tài khoản, chi nhánh, bộ phận, vai trò và quyền. Đồng bộ trước API đã xác thực và qua tác vụ nền. Ca cũ chờ đối soát không chặn ca mới. Không đổi schema hoặc grants; không commit/push và không tạo nhánh theo yêu cầu người dùng.

## Hành vi

- Bỏ cả hai nút bắt đầu ca ở lịch cá nhân và chi tiết; cập nhật hướng dẫn liên quan.
- Lịch hiển thị ca hiện tại và các ca chờ đối soát riêng biệt.
- Ghi AUTO_START với tác nhân hệ thống, không ghi lùi thời điểm bắt đầu. Ca đã kết thúc/hủy không tự mở lại.
- Ca mới không tự chuyển hoặc cấp vật tư. Khi nhận việc đầu tiên, bản định mức vật tư được tạo trong cùng transaction nhận việc, vẫn kiểm tra tồn kho; giữ nguyên allocation ca cũ.
- Endpoint start cũ chỉ trả trạng thái ca đang có hiệu lực để tương thích; không còn bước chấm công thủ công.

## Kiểm chứng

- `dotnet build HotelOps.slnx --no-restore`: **Passed**, 0 lỗi, 0 cảnh báo trong lần build sau khi dừng API cũ.
- `dotnet test HotelOps.slnx --no-build`: **Passed**, 207 passed, 11 skipped, 0 failed. Các test bỏ qua cần fixture database riêng ngoài phạm vi này.
- Test SQL mới chạy thật trên `HotelOpsCompactWorkdayTestAuto20261126`: sáu vai trò, trước giờ/đúng giờ/hết giờ, tài khoản inactive, role bị thu hồi, sai chi nhánh, idempotency; tạo và nhận công việc, allocation mới, ca cũ không đổi, lịch trả cả active và pendingReconciliations. Fixture .NET được rollback.
- `npm.cmd run build`: **Passed**. Hai cảnh báo Rollup về annotation PURE của thư viện SignalR vẫn còn.
- `npm.cmd run test:compact:ci`: **Passed**, 11/11.
- `frontend/tests/compact-automatic-shifts.mjs`: **Passed**, Edge/Playwright với HTTP thật tới API/database thử, không mock API. Kiểm tra command-access, danh sách nhân viên, ca hiện tại/ca chờ đối soát, không có nút hoặc request start, màn hình 1440 và 390 px, không lỗi JavaScript/overflow ngang. Đã xem ảnh mobile.
- Ảnh: `artifacts/automatic-shifts/workday-1440.png`, `workday-390.png`.
- Sub-agent `hotelops-reviewer` đã rà soát mã và các phụ thuộc: không còn phát hiện lỗi cụ thể; kết quả chạy do phiên chính kiểm chứng.
- Script PowerShell kiểm thử giao việc cũ được cập nhật kỳ vọng tự vào ca và kiểm tra cú pháp; **chưa chạy toàn bộ harness Test-Backend.ps1 cũ**.
- `git diff --check`: Passed.

## Dữ liệu và môi trường

Đã BACKUP COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY database local trước thay đổi; file `deployment/private/before-auto-shifts-20261126.bak`. Database kiểm thử cũng có bản sao lưu baseline riêng. Không sửa schema. Hai phiên HTTP tạm đã được thu hồi và file chứa token đã xóa; API kiểm thử cổng 5082 đã dừng.

Ứng dụng local đã chạy lại: API PID 21276, `src/HotelOps.Api/bin/Debug/net10.0/HotelOps.Api.exe`, cwd `F:/Hotelops2/src/HotelOps.Api`, cổng 5081, health 200; Vite PID 24308 cổng 5173, cwd `F:/Hotelops2/frontend`, HTTP 200. Giữ hai tiến trình này để người dùng tiếp tục sử dụng; log ở `deployment/private/local-api.*.log` và `local-web.*.log`.

**Giới hạn dữ liệu:** database local được phục hồi chỉ có ca sáng 26/11 của nhân viên trong ảnh, đã CANCELLED; không có phân công ca chiều như ảnh. Không tự tạo lịch thật. Muốn thấy nhân viên trong danh sách trên bản local cần phân ca hợp lệ trong giờ hiện tại. Luồng đã được kiểm chứng bằng phân công trên database thử riêng.

Các lỗi trong lúc kiểm chứng đã xử lý: npm.ps1 bị ExecutionPolicy chặn nên dùng npm.cmd; API cũ giữ DLL nên dừng đúng tiến trình rồi build lại; fixture cần phòng mới trong transaction; sqlcmd cần QUOTED_IDENTIFIER; Playwright cần đóng long-poll trước context. Không che lỗi hoặc bỏ qua assertion.

## File thay đổi

- Backend: `src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs`, `WorkdayService.cs`, `StaffSupplyService.Reservations.cs`; `src/HotelOps.Api/Compact/Security/ShiftCommandFilter.cs`.
- Giao diện: `frontend/src/compact/workday.tsx`, `work.tsx`, `rooms.tsx`, `room-issues.tsx`, `requests.tsx`, `shift-command-guard.tsx`, `supply-configuration.tsx`, `ui.tsx`, `api.ts`, `p0-error-messages.ts`.
- Kiểm thử: `tests/HotelOps.Compact.Tests/ShiftExpiryTests.cs`; tạo mới `AutomaticShiftDatabaseTests.cs`; tạo mới `frontend/tests/compact-automatic-shifts.mjs`; sửa `scripts/database/compact-v2/test-cleaning-on-shift.ps1`.
- Tài liệu: `docs/ui/compact-ux.md`; tạo kế hoạch `plans/261126-2329-auto-shifts/plan.md` và báo cáo này.
- Các file `.codex`, tài liệu sub-agent và báo cáo sub-agent đã có từ công việc trước, không bị ghi đè.

Không còn câu hỏi cần quyết định.
