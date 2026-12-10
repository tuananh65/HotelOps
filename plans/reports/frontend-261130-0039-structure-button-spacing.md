# Màu nút và khoảng cách cây tầng/phòng

Sửa `frontend/src/compact/structure-tree.tsx`, `branch-tree.tsx`; tạo `structure-tree.css`; cập nhật `docs/ui/compact-ux.md`. Xem phòng xanh lá/chữ trắng; thông tin chi nhánh xanh dương nhạt/chữ đậm; tách tên tầng, biểu tượng và số phòng bằng flex/gap và nhãn số phòng.

Build frontend Passed; hai cảnh báo PURE annotation SignalR có sẵn. Browser kiểm tra màu thực tế, khoảng cách tên tầng/số phòng >=12px, không tràn ngang ở 390px, điều hướng Xem phòng và không pageerror: Passed. Fixture API được intercept, không sửa database. Ảnh tại `.artifacts/structure-button-desktop.png` và `.artifacts/structure-button-mobile.png`.

Không sửa backend, không chạy lại backend tests. Không commit/merge/push. Giữ nguyên các chỉnh sửa trước đó.
