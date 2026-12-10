# Hiển thị phòng và khu vực trong tầng

Nguyên nhân: trang được mở từ cây tầng chỉ render catalog phòng, bỏ qua các location AREA đã lưu. Đã thêm danh sách khu vực lọc theo tầng cha, đổi nhãn nút Xem phòng và khu vực, bắt buộc chọn tầng khi thêm khu vực và chặn lưu chỉnh sửa nếu bỏ trống tầng.

Files thay đổi:
- `frontend/src/compact/hotel-workspace.tsx`
- `frontend/src/compact/structure-tree.tsx`
- `frontend/src/compact/location-create-form.tsx`
- `frontend/src/compact/catalog.tsx`
- `frontend/tests/location-create-form.mjs`
- `docs/ui/compact-ux.md`

Build: Passed (`npm.cmd run build`), hai cảnh báo PURE annotation SignalR có sẵn.
Browser test: Passed (`node tests/location-create-form.mjs`), gồm phòng B101 và khu vực cùng dưới B1, tầng khác không hiện khu vực B1, dropdown tầng bắt buộc, giữ dữ liệu khi API lỗi. Lần đầu kiểm thử thất bại vì matcher toBeDisabled không nhận option; đổi sang kiểm tra thuộc tính DOM disabled và chạy lại Passed.

Kiểm thử dùng API fixture, chưa ghi database thật. Không thay backend hoặc schema; quy tắc bắt buộc tầng được áp dụng trong form Compact, không bổ sung ràng buộc database. Không commit/push.
