# Cấu hình yêu cầu nội bộ — 27/11/2026
Status: DONE_WITH_CONCERNS

## Phạm vi và bằng chứng
Yêu cầu 4: OM quản lý người/bộ phận gửi, vai trò/người/bộ phận nhận, hướng dẫn và nội dung bắt buộc. Nguyên nhân: requests/types chỉ liệt kê refill/replenishment nhưng form kho dùng tiêu đề chung. API cấu hình có bộ phận/người nhận nhưng UI chỉ chỉnh vai trò. Đã đọc compact UX, change notes, WorkService Create, RequestWorkflowService Types/Create, Membership và DbContext.

## Đã thực hiện
- SenderDepartmentIds lưu SettingsJson, cùng SenderRoleIds theo điều kiện AND. Server kiểm tra membership còn hiệu lực, đúng chi nhánh, bộ phận hoạt động và requesterDepartmentId. Bỏ trống danh sách bộ phận giữ phạm vi công tác hiện có.
- OM chọn người theo vai trò hoặc bộ phận/người cụ thể bằng danh sách hiện có, không thay permission.
- RequireDescription mặc định false cho cấu hình cũ; UI loại mới mặc định true. Server chặn mô tả whitespace/rỗng khi bắt buộc. Description cấu hình là hướng dẫn hiển thị cho người tạo.
- Bảng và form hiển thị phạm vi gửi/nhận, nội dung bắt buộc. Nút tạo thông thường chuyển tới Work; biểu mẫu vật tư ghi đúng loại, tuyến duyệt và nội dung cần nhập.
- Thẻ read-only refill/replenishment cho OM; giữ nguyên engine cấp đủ/từ chối và quy trình duyệt/nhận hàng.

## Tệp
src/HotelOps.Api/Compact/Contracts/InternalRequestTypeRequest.cs
src/HotelOps.Api/Compact/Services/WorkService.InternalRequestConfig.cs
frontend/src/compact/internal-settings.tsx
frontend/src/compact/internal-settings.css
frontend/src/compact/request-recipient-fields.tsx
frontend/src/compact/requests.tsx
frontend/src/compact/api.ts (chỉ thêm REQUEST_DESCRIPTION_REQUIRED, giữ dirty tree)
frontend/tests/compact-request-config.test.mjs (mới)

## Kiểm chứng
Build HotelOps.slnx với --artifacts-path .artifacts/requests-1459: Passed 0 warnings/errors. Lần đầu no-restore thiếu assets, đã chạy lại có restore thành công.
Test cùng solution/output: Passed 308, skipped 28, failed 0.
TypeScript npx.cmd tsc -b --pretty false: Passed.
node --check frontend/tests/compact-request-config.test.mjs: Passed.
Browser test node --test tests/compact-request-config.test.mjs: Passed 1; xác nhận payload bộ phận/người nhận, giữ cấu hình khi toggle, và giới hạn nơi nhận/hướng dẫn người tạo.
git diff --check các tệp sở hữu: Passed.

## Bàn giao
Không ghi DB thật, không Git mutation, không restart. Parent cần backup và chạy API save/create SQL thật nếu kiểm chứng tích hợp; 28 DB tests skipped. Browser test dùng component thật và HTTP fixture.
Form Work vẫn dùng textarea description cũ: bắt buộc được nêu ở tóm tắt loại và enforce server. HTML required chưa nối selected type do work.tsx thuộc module khác; parent có thể bổ sung để kiểm tra sớm phía trình duyệt.
Parent cập nhật docs/ui/compact-ux.md với quyết định trên, tránh ghi đồng thời tài liệu chung.
