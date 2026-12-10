# Điều chỉnh cách thêm tầng

Đã bỏ Loại tầng. Sau Thêm tầng hiện ngay lựa chọn trên tầng cao nhất/dưới tầng thấp nhất. Tên tầng tự tăng phía trên; dưới Tầng 1 đặt B1/B2/B3. Form tải lại danh sách khi mở mới, giữ nguyên logic khu vực và API lưu hiện có.

Files: `frontend/src/compact/location-create-form.tsx`, `frontend/tests/location-create-form.mjs`, `docs/ui/compact-ux.md`.

Kiểm thử browser Passed: lưu tầng 9 rồi 10, B1/B2/B3, cập nhật mốc sau lưu, khóa phía đối diện, khu vực, lỗi lưu giữ nội dung, tầng đầu tiên, thứ tự cây. Kiểm thử sử dụng API fixture, không ghi database thật. Không thay backend/schema. Báo cáo này thay quyết định loại thường/thượng/hầm trong báo cáo 0052.
