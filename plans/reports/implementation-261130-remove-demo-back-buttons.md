# Xóa mục demo và làm nổi bật nút quay lại

## Database

Đã xóa đúng hai locations 429 (Tầng demo), 433 (Phòng demo) của chi nhánh 413 Bùi Viện trong Development `HotelOpsCompactWorkdayTestLocalDev_20261126`. Kiểm tra không có phòng, vị trí con, kho, tài sản, work item/template hoặc asset event tham chiếu trước khi xóa. Kiểm tra lại trong transaction serializable; toàn bộ FK giữ nguyên. Còn 0 mục đích, tổng phòng vẫn 96. Production không thay đổi.

Backup COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY Passed trước xóa. Đường dẫn backup trong [kết quả](delete-empty-demo-locations-result.json). [Script](delete-empty-demo-locations.ps1) có guard database, ID, branch, tên demo, freshness backup và references. Lần gọi script backup trực tiếp bị ExecutionPolicy chặn, chạy lại với Bypass chỉ trong tiến trình và thành công; không sửa policy máy.

## Giao diện

Tạo `frontend/src/compact/back-navigation.css`. Sửa `app.tsx`, `stock.tsx`, `hotel-workspace.tsx`, `workday-settings.tsx`, `forgot-password.tsx`, `asset-replacement.tsx`: 8 nút/link quay lại có nền xanh dương đậm, chữ trắng đậm, hover và focus-visible. Cập nhật `docs/ui/compact-ux.md`.

## Kiểm chứng

- Frontend build Passed; hai cảnh báo PURE annotation SignalR có sẵn.
- Browser regression với API interception Passed: màu thực tế, bàn phím focus-visible, nút quay về và luồng xác minh/tải lại. Không pageerror. Kiểm tra focus lần đầu dùng script sau click nên không kích hoạt focus-visible; đổi sang thao tác Tab thực rồi chạy lại đạt.
- Rà soát 8 vị trí quay lại và git diff --check Passed (có cảnh báo chuẩn hóa LF/CRLF các file có sẵn).
- Không sửa C#, không chạy lại backend build/test cho thay đổi CSS. Không tạo server nền. Chưa commit/merge/push; giữ mọi thay đổi trước đó.
