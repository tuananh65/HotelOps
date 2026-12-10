# Báo cáo bảo trì và thay tài sản

## Phạm vi
- Ẩn mã kỹ thuật không có ích trên danh sách công việc và ảnh báo cáo.
- Nhân viên vẫn đọc được kết quả công việc đã thực hiện sau báo cáo thất bại, không mở rộng quyền đọc hồ sơ của người khác.
- OM đồng ý thay mới không cần lý do; chuyển tới tài sản để chọn/thêm thiết bị thay thế và xác nhận.
- Xác nhận thay mới cập nhật tài sản nguyên tử, thông báo giám sát và tạo yêu cầu kiểm tra; không tự đưa phòng về sẵn sàng.
- Giữ lịch sử, dữ liệu có sẵn, schema và quyền theo vai trò hiện hành. Không commit/push.

## Các bước
- [x] Chẩn đoán quyền xem sau báo cáo và luồng thay mới hiện tại.
- [x] Sửa giao diện và nghiệp vụ trong module hiện có.
- [x] Kiểm thử quyền, duyệt không lý do, thay tài sản, yêu cầu kiểm tra và chống xử lý lặp.
- [x] Build, kiểm chứng giao diện/API, cập nhật tài liệu và báo cáo.
