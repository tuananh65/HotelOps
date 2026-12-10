# Bỏ độ dài tối thiểu nội dung và Việt hóa kiểm tra biểu mẫu

Ngày 10/12/2026. Status: Complete. Dùng AgentKit (ak-agentkit → ak-cook), hai worker backend/frontend, audit SQL và review độc lập.

## Kết quả

Các ô tên, nội dung, ghi chú và lý do trong Compact nhận nội dung ngắn như `Hủy`, không bắt đủ 10 ký tự. Giữ bắt buộc nhập nội dung không trắng, giới hạn tối đa, định dạng, số/ngày/nghiệp vụ. Người dùng xác nhận giữ quy tắc mật khẩu.

Thông báo validation native hiển thị tiếng Việt kể cả trình duyệt en-US. Hook dùng ở App, bao phủ cả thiết lập mật khẩu ngoài Auth. Khi người dùng sửa dữ liệu hoặc React thay ràng buộc, lỗi dịch cũ được xóa và điều kiện mới được kiểm tra. Review phát hiện trường ghi chú hết required vẫn bị lỗi cũ chặn; đã tái hiện bằng test FAIL → PASS, sửa, rồi kiểm chứng cả PASS → FAIL và submit ngay lần đầu.

`Output.Reason` giữ mã lỗi máy lịch sử `REASON_REQUIRES_10_TO_2000_CHARACTERS` để tương thích; UI dùng thông báo tiếng Việt, không hiển thị mã này. Không thay quyền, token, generated entities, lịch sử hay các chỉnh sửa phân ca trước đó.

## File sửa/tạo

- Backend: `src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs`; trong `src/HotelOps.Api/Compact/Contracts/`: `AccountManagement.cs`, `AccountRequests.cs`, `Common.cs`, `InternalRequestTypeRequest.cs`, `RoomIssueRequests.cs`.
- Frontend trong `frontend/src/compact/`: `account-management.tsx`, `app.tsx`, `assets.tsx`, `auth.tsx`, `cleaning-completion-report.tsx`, `cleaning-incidents.tsx`, `cleaning-supply-reconciliation.tsx`, `documents.tsx`, `form-validation.ts`, `internal-settings.tsx`, `inventory-document-form.tsx`, `requests.tsx`, `reset-password-form.tsx`, `room-issues.tsx`, `rooms.tsx`, `transfers.tsx`, `work.tsx`, `workday.tsx`.
- Test mới: `tests/HotelOps.Compact.Tests/TextValidationTests.cs`; `frontend/tests/compact-text-validation.mjs`; `frontend/tests/fixtures/compact-validation.html`, `compact-validation.tsx`.
- SQL mới: `scripts/database/allow-short-request-reasons.sql`.
- Tài liệu: `docs/ui/compact-ux.md`, `docs/database/README.md`, kế hoạch, báo cáo và nhật ký liên quan.

Chi tiết phân công: [backend](backend-261210-1720-vietnamese-text-validation.md), [frontend](frontend-261210-1720-vietnamese-text-validation.md).

## Build và test

- `dotnet build HotelOps.slnx`: Passed, 0 warning, 0 error.
- `dotnet test HotelOps.slnx --no-build --no-restore --logger 'console;verbosity=quiet'`: 430 passed, 135 skipped, 0 failed; 565 tổng. Bao gồm 16 test mới cho văn bản ngắn/blank/max và giữ chính sách password/token.
- `npm.cmd run build` sau bản sửa cuối: Passed. Còn hai cảnh báo PURE annotation SignalR có sẵn.
- `node tests/compact-text-validation.mjs`: Passed sau sửa. Kiểm tra form hủy ca gửi `Hủy` cùng rowVersion/operationKey, chặn trắng, email/số/pattern/select tiếng Việt, xóa lỗi, đổi required động và mật khẩu 8–128.
- `node --test tests/compact-workflow.test.mjs tests/compact-workday-cycle.test.mjs tests/compact-workday-floor-pairs.test.mjs tests/compact-workday-manager-target.test.mjs`: 13/13 Passed trên revision cuối.
- Prettier các file frontend và `node --check` test: Passed; `git diff --check`: Passed (Git cảnh báo LF/CRLF thông thường).
- Review cuối không có lỗi chặn bàn giao; không cần thêm abstraction để xóa các attribute đơn giản.

Lỗi công cụ đã xử lý: build chuẩn trong sandbox từng gặp EPERM cache, đọc NuGet/SQL SSPI bị hạn chế. Chạy lại với quyền phù hợp đã thành công. Test hồi quy mới ban đầu lỗi locator select; sau sửa locator đã tái hiện đúng lỗi giữ custom validity (expected 3 submissions, actual 2), rồi Passed sau bản sửa. Không hạ điều kiện kiểm thử.

## Database đã được duyệt

Metadata thực tế xác nhận `CK_request_event_rejection_reason` trên `dbo.request_workflow_events` vẫn yêu cầu lý do dài 10 ký tự cho reject/rework/fail. Người dùng duyệt cập nhật duy nhất ràng buộc này trên `HotelOpsCompactWorkdayTestLocalDev_20261126`.

Đã backup COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY thành công trước khi áp dụng SQL trong transaction. Backup: `C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/HotelOpsCompactWorkdayTestLocalDev_20261126_before_short_text_20261210_172815.bak`.

CHECK mới giữ yêu cầu không rỗng sau trim (`>=1`), tên constraint và giới hạn cột 2.000 ký tự. Biểu thức SQL đạt 7/7 ca SELECT gồm lý do ngắn, trắng/null và action khác. Constraint sau apply enabled/trusted; số event giữ nguyên 10 trước/sau. Không sửa bản ghi. Receipt: `artifacts/local-runtime/short-text-validation-database.json`. Production chưa áp dụng và không bị sửa.

## Runtime và giới hạn

Đã khởi động lại Development từ bản backend mới: API PID 28512 tại cổng 5081, web PID 27716 tại cổng 5173, workspace `F:/Hotelops2`. Web http://127.0.0.1:5173 trả HTTP 200; API `/health` ok, 57 bảng. Giữ runtime cho người dùng theo yêu cầu chạy dự án.

Browser test dùng API intercept; không hủy/phê duyệt yêu cầu hoặc ghi nghiệp vụ thật qua HTTP. Kiểm chứng backend trực tiếp bằng test validator/DTO; SQL kiểm chứng biểu thức, metadata và apply thật. 135 test có điều kiện vẫn skipped. Không tuyên bố đã chạy toàn bộ luồng tích hợp database. Không commit, push hoặc deploy.

Không còn câu hỏi sản phẩm chưa giải quyết.
