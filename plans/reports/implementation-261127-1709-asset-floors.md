# Hiển thị đủ tầng và phòng ở Tài sản

Nguyên nhân: AssetTree dựng tầng từ các dòng tài sản. SQL thực tế có 8 tầng, 48 phòng; chỉ 6 phòng tầng 1 có tài sản. Không phải phân trang API tài sản hay thiếu tầng trong database.

Đã sửa `frontend/src/compact/assets.tsx` và `asset-tree.tsx`: đọc toàn bộ trang danh mục locations/rooms trong phạm vi chi nhánh, hiển thị tầng/phòng trống với số lượng 0; giữ tìm kiếm/lọc tài sản, thông báo lỗi tải danh mục và nút thay thế. Không tạo tài sản giả hoặc sửa dữ liệu nghiệp vụ.

Thêm `frontend/tests/asset-tree.test.mjs` kiểm tra tầng trống, phòng trống và lọc; cập nhật `docs/ui/compact-ux.md`.

Kiểm chứng: frontend build Passed (2 cảnh báo PURE annotation SignalR có sẵn); 2 browser component tests Passed gồm cây tài sản và luồng thay thế. Edge trên ứng dụng thật xác nhận 8 tầng, 48 phòng và trạng thái trống tại phòng 201; ảnh `.artifacts/assets-1709/all-floors.png`. SQL chỉ đọc dữ liệu nghiệp vụ; tạo phiên kiểm thử sau backup và đã thu hồi. Không đổi backend/schema nên không chạy lại dotnet build/test. Không commit/push.
