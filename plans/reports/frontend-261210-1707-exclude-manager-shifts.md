# Loại Quản lý vận hành khỏi đối tượng nhận ca

- Cập nhật `frontend/src/compact/workday-settings.tsx`: lọc `OPERATION_MANAGER` theo mã vai trò khỏi danh sách tạo/sửa. Mẫu cũ của vai trò này chỉ còn hiển thị và ngừng sử dụng; không mở sửa để tránh lưu lại đối tượng đã loại.
- Cập nhật `frontend/src/compact/workday.tsx`: mẫu cũ vẫn xem được lịch sử/hủy phân công theo quyền hiện tại; không có nút phân mới hoặc form phân mới cho mẫu `OPERATION_MANAGER`.
- Thêm `frontend/tests/compact-workday-manager-target.test.mjs`: kiểm tra bằng trình duyệt thật với API fixture cô lập, không gọi database. Kiểm tra cả quản lý vẫn mở cấu hình và phân ca kỹ thuật cho nhân viên có đồng thời vai trò kỹ thuật và quản lý.
- Giữ nguyên thay đổi trước đó về ngày/cặp tầng và bỏ nút Thiết lập 3 ca; không sửa backend, helper, hoặc server đang chạy.

## Kiểm chứng

- `node --check tests/compact-workday-manager-target.test.mjs`: Passed.
- `node --test tests/compact-workday-manager-target.test.mjs`: Passed, 1/1.
- `node --test tests/compact-workday-cycle.test.mjs tests/compact-workday-floor-pairs.test.mjs`: Passed, 7/7.
- `git diff --check` cho hai file giao diện: Passed; Git báo chuyển LF sang CRLF theo cấu hình hiện có.
- Lượt test mới đầu tiên thất bại vì selector nhãn quá chặt; đã đổi sang selector tên trường và chạy lại thành công.
- `tsc -b`: bị chặn ghi `tsconfig.tsbuildinfo` bởi EPERM; không phải chẩn đoán lỗi kiểu. `node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false`: Passed.
- Chưa chạy build bundle/API/database thực; controller thực hiện bước tích hợp.

Không commit/push, không chạy thêm dev server, không can thiệp tiến trình của phiên khác.
