# Xóa vị trí test và sửa tổng tầng

Database Development `HotelOpsCompactWorkdayTestLocalDev_20261126`, chi nhánh 413: đã xóa 6 vị trí 449, 451, 452, 453, 454, 455 (Tầng B1/B2 và Khu quầy bar 2/3/4/5). Giữ Tầng 9. Có backup COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY trước thay đổi. Transaction kiểm tra tên, phạm vi, bảng tham chiếu và tổng dữ liệu; xác minh còn 0 vị trí mục tiêu, giữ đủ 96 phòng toàn database. Production không thay đổi.

Bằng chứng: `delete-test-basement-locations.ps1`, `delete-test-basement-locations-result.json` trong cùng thư mục.

Frontend: `frontend/src/compact/hotel-workspace.tsx` chỉ đếm FLOOR trong tổng và đổi nhãn thành tầng; cập nhật `docs/ui/compact-ux.md`. Bùi Viện còn các tầng 1–9.

Build Passed, còn hai cảnh báo SignalR PURE annotation. Browser regression dùng API fixture, không ghi database thật. Không commit/push.
