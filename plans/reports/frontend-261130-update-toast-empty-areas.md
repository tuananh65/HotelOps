# Thông báo cập nhật và khu vực trống

Thay đổi `frontend/src/compact/catalog.tsx`, `frontend/src/compact/hotel-workspace.tsx`, `frontend/tests/location-create-form.mjs`, `docs/ui/compact-ux.md`.

Lưu thành công hiển thị popup trong 5 giây. Thông báo tầng/khu vực đặt ngoài phần tải lại để không mất khi đóng form; có bộ đếm lần lưu và timer dọn dẹp để hiển thị lại cùng nội dung. Không hiển thị tiêu đề/khung khu vực khi danh sách rỗng.

Browser regression Passed, gồm lưu phòng và khu vực, thông báo hiện rồi tự ẩn, form validation và tầng không có khu vực. Các lần kiểm tra đầu phát hiện thông báo mất qua reload và timer không chạy trong development; đã sửa rồi chạy lại Passed. Kiểm thử dùng API fixture, không ghi database thực. Không sửa backend/schema, không commit/push.
