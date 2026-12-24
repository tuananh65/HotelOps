# 8.1 — Danh sách trên điện thoại

Đã áp dụng bố cục thẻ có nhãn cho 24 bảng bổ sung khi chiều rộng màn hình tối đa 760 px. Các nút thao tác nằm cuối thẻ và có thể xuống hàng. Giảm khoảng cách giữa các dòng tồn kho. Màn hình đến 900 px có vùng chạm tối thiểu 40 px cho các nút, tiêu đề đóng/mở và điều khiển bảng. Điện thoại có nhãn chữ cho menu, thông báo và đăng xuất. Nút đóng hộp thoại hiện chữ Đóng. Nút chi tiết tài sản có tên truy cập gồm tên và mã tài sản.

## Tệp trong frontend/src/compact

- `work.tsx`, `maintenance-overview.tsx`, `maintenance-workspace.tsx`, `maintenance-plans.tsx`, `assets.tsx`, `asset-tree.tsx`, `asset-bulk-registration.tsx`, `asset-types.tsx`, `inventory-documents.tsx`, `inventory-lifecycle.tsx`, `documents.tsx`, `stocktake-items.tsx`, `receipt-material-picker.tsx`, `transfer-progress.tsx`, `cleaning-queue.tsx`, `housekeeping-review-queue.tsx`, `housekeeping-checklists.tsx`, `reusable-inventory.tsx`, `stock.tsx`.
- `task-ux.css`, `ui.tsx`.

## Kiểm chứng

- TypeScript và build frontend đạt. Rollup cảnh báo chú thích PURE trong thư viện SignalR tại Utils.js dòng 190 và 208. Git cảnh báo chuyển LF sang CRLF.
- 40/40 kiểm thử đạt trong compact-hk15-materials.test.mjs và compact-operations-ui.test.mjs.
- Đo bổ sung bằng Playwright với dữ liệu kiểm thử sẵn có. Danh sách kiểm kê tràn ngang 0 px ở 375, 390, 768 và 1440 px. Ở 390 px, nút Chi tiết nằm cuối thẻ, kích thước 178 × 40 px. Ở 768 px, nút trong bảng cao 40 px. Các nút thanh tiêu đề đạt 40 px trở lên ở 320, 375, 390 và 768 px. Đã chạy lại hai phép đo sau lần chỉnh CSS cuối.
- Chưa đo từng bảng theo mọi vai trò, chiều dài danh sách tồn kho với dữ liệu khách sạn, hoặc trên thiết bị thật. Chưa kiểm thử API và SQL trực tiếp. Việc ưu tiên vai trò dùng điện thoại hằng ngày chờ khách sạn xác nhận.
