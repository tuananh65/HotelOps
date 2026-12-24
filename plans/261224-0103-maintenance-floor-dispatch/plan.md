# Phân tầng và nghiệm thu sửa chữa phòng

Phạm vi gồm lịch làm việc của nhân viên bảo trì, sự cố kỹ thuật phòng, ảnh hoàn thành và xác nhận của trưởng bảo trì. Giữ luồng xử lý thiếu đồ, đồ tái sử dụng, mua thay thế và các điều kiện chặn bán độc lập.

- [x] Đối chiếu quyền, lịch, ràng buộc SQL, dịch vụ Compact và giao diện.
- [ ] Chốt phạm vi phối hợp Lịch làm việc và Bảo trì, cách xử lý nhân sự ngoài hai nhóm tầng và ca chưa có người phụ trách.
- [ ] Lưu nhóm tối đa bốn tầng theo ca. Chọn một lần mỗi người cho các ngày đã chọn và kiểm tra trùng trên mọi ngày.
- [ ] Giao việc và thông báo ngay cho nhân viên đủ điều kiện khi báo sự cố kỹ thuật. Chặn phòng từ lúc lập báo cáo.
- [ ] Trưởng bảo trì xem ảnh của lần sửa hiện tại, duyệt hoặc yêu cầu sửa lại. Khi duyệt, đóng sự cố và xét lại điều kiện sẵn sàng.
- [ ] Kiểm chứng bằng build, kiểm thử phân quyền, ca làm việc, gửi lặp, bằng chứng và trạng thái phòng.

## Tiêu chí kiểm chứng

Lỗi kỹ thuật trong phòng chỉ tạo một việc cho đúng người đang trực tại chi nhánh. Gửi lại yêu cầu không nhân đôi việc hay thông báo. Phòng còn sự cố khác, chặn an toàn, khách, đặt trước hoặc chưa đạt vệ sinh phải giữ đúng trạng thái. Lịch và phiếu cũ phải đọc được. Trước khi cập nhật SQL local, tạo và kiểm tra bản sao lưu riêng cho từng DB đích.
