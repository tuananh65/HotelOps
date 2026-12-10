# Màu nút tồn kho

Sửa `frontend/src/compact/stock.tsx`, `frontend/src/compact/inventory-lifecycle.tsx`; tạo `frontend/src/compact/inventory-button-colors.css`; cập nhật `docs/ui/compact-ux.md`.

Xác minh lô xanh lá/chữ trắng; lịch sử vàng nhạt; lô và hạn dùng xanh dương nhạt; vật tư tái sử dụng tím nhạt; biến động xanh ngọc. Có hover và focus-visible, giữ hành vi nút.

Frontend build Passed với hai cảnh báo PURE annotation SignalR có sẵn. Browser kiểm tra computed background-color của đủ năm loại nút Passed và regression popup/xác minh Passed; không có pageerror. Test dùng API interception, không thay database. Lần đầu test tạm lỗi encoding nhãn tiếng Việt khi truyền PowerShell; chuyển selector ASCII và chạy lại đạt. Test tạm đã xóa.

Không sửa backend; không chạy lại backend tests cho thay đổi màu. Chưa commit/merge/push.
