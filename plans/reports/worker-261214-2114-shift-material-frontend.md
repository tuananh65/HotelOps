# Frontend vòng đời vật tư theo ca

Status: DONE

## Kết quả

- Thêm mục sidebar HK `Vật tư của tôi` / `#my-materials`, tái sử dụng PersonalMaterials và giữ nguyên đường dẫn/form nhắc vật tư đầu ca cùng cơ chế ghi nhận chính xác assignment của form.
- Chế độ số dư hiện tại chỉ lấy assignment HK `WORKING`, giữ vật tư có số lượng dương, hiển thị riêng vật tư tiêu hao/tái sử dụng. Trước ca và sau kết ca danh sách trống; chế độ lịch sử của quản trị giữ nguyên.
- Form ghi nhận số dùng gọi một POST `supplies/balances/{id}/use`, kiểm tra số lượng > 0 và <= available. Khóa quantity/note/version/key khi phản hồi không chắc chắn; retry không tạo payload mới. Đồ tái sử dụng không có nút ghi tiêu hao.
- Cả InventoryDocuments (màn fulfillment thực tế của thủ kho) và Documents đều dùng capability `inventory.canConfirmIssue` và một POST `documents/{id}/actions/confirm-issue`; không có chuỗi derive/post từ client. Popup xác nhận, thông báo thiếu tồn cho cả hai mã lỗi đã thống nhất, toast `Xuất kho thành công`. Sửa APPROVED bị hiển thị Chờ duyệt.
- Cập nhật nội dung kết ca/ca cũ để nói rõ hoàn phần còn giữ cùng giao dịch kết ca. Số dư tự đọc lại khi notification, focus, shift-required, hoặc mutation vật tư. Không thay màn hoàn tất vệ sinh/chụp ảnh.

## Tệp

Tạo: `frontend/src/compact/confirm-personal-issue.tsx`, `frontend/src/compact/use-personal-material.tsx`, `frontend/tests/compact-shift-material-lifecycle.test.mjs`.

Sửa: `frontend/src/compact/app.tsx`, `documents.tsx`, `inventory-documents.tsx`, `personal-materials.tsx`, `shift-access-notice.ts`, `shift-close.tsx`, `shift-supply-balances.tsx`, `workday.tsx`; `frontend/tests/compact-shift-access-notice.test.mjs`, `compact-shift-reminders.test.mjs`.

## Kiểm chứng

- `npm.cmd run build`: Passed. TypeScript và Vite qua; còn hai cảnh báo annotation PURE có sẵn ở SignalR Utils.js dòng 190/208. Lần chạy trong sandbox bị EPERM ghi tsbuildinfo/Vite temp; chạy lại với quyền ghi được cấp đã thành công.
- `npx.cmd tsc --noEmit --incremental false --pretty false`: Passed.
- `node --test tests/compact-shift-material-lifecycle.test.mjs tests/compact-shift-access-notice.test.mjs`: Passed, 8 tests. Các component React thực chạy trong trình duyệt, HTTP intercepted. Bao gồm before/initial/additional/use validation/retry/end, shortage và success ở cả hai trang kho, payload/key không đổi, không có derive/post phụ.
- `node --test tests/compact-shift-reminders.test.mjs`: Passed, 15 tests. Lần chạy đầu lộ race trong fixture Date.now khi reload hủy context; handler chỉ bỏ request bị điều hướng/đóng trang, vẫn throw lỗi khác. Không nới assertion nghiệp vụ. Form trước workday, assignment stale/empty, quyền, multi-role, overnight và mobile đều qua.
- `compact-v3-round02-materials.test.mjs`: Passed, 8 tests trong lượt chạy chung. Luồng vật tư theo công việc/nhận thực tế cũ giữ nguyên.
- `git diff --check -- frontend`: Passed; Git chỉ nhắc chuẩn hóa LF/CRLF.

## Giới hạn

Không chạy backend build, DB hay API thật theo phân công; controller giao diện đã đối chiếu `SuppliesController`/`StaffSupplyService.PersonalUse.cs` và DTO supplies hiện có. Parent kiểm chứng transaction/backend integration. Không khởi động dev server, không Git mutation, không deploy. Các tiến trình build/test đã kết thúc.

Unresolved questions: Không có.
