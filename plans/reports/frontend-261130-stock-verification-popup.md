# Popup xác minh lô tồn kho

- Sửa `frontend/src/compact/stock.tsx`: popup cho thủ kho, danh sách vật tư báo đỏ có lô chưa xác minh, nút Xác minh lô ngay và tải lại tồn khi quay về.
- Đọc API lô hiện có để không suy đoán mọi cảnh báo thiếu tồn là do chưa xác minh. Không sửa backend/database.
- Tạo `frontend/tests/stock-verification-popup.mjs`; cập nhật `docs/ui/compact-ux.md`.
- Browser test Passed: popup chỉ liệt kê hàng cần xác minh, loại hàng thiếu tồn/hết hạn/giữ chỗ, đóng/mở, chuyển màn lô và refresh sau xác minh. Viewport 390px, không pageerror. API được intercept, không ghi database thật.
- Frontend build Passed; hai cảnh báo PURE annotation SignalR có sẵn. Không chạy backend build/test vì không sửa C#.
- Chưa commit/merge/push. Giữ nguyên các sửa đổi bảo trì và thay đổi có sẵn khác.
