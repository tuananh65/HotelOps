# Ca buồng phòng và dọn lịch thử nghiệm

## Phạm vi được xác nhận
Bỏ cảnh báo 8 giờ/ngày riêng HK_STAFF, giữ 40 giờ/tuần và chống trùng. Thiết lập bộ ba ca giao nhau trên AWS. Người dùng xác nhận xóa lịch phân ca thử nghiệm ở cả local và AWS; không xóa đặt phòng, công việc, vật tư hoặc người dùng. Sao lưu và kiểm chứng trước khi thay DB. Không tự push/deploy.

## Tiến độ
- [x] Xác định cảnh báo chung tại HoursReviews và dữ liệu cấu hình ca khác giữa môi trường.
- [x] Sửa backend, nội dung giao diện và bổ sung regression tests.
- [x] Build/test và review độc lập; 443 tests Passed, 96 tùy chọn Skipped.
- [x] Backup VERIFYONLY, diễn tập rollback rồi dọn 16 lịch và 16 sự kiện local; không có liên kết công việc/vật tư.
- [ ] Chuẩn bị thao tác AWS qua SSM, xác minh sau khi người dùng chạy.
- [x] Tổng kết local và hạn chế AWS trong báo cáo; remote chưa hoàn tất.

## Trạng thái bàn giao
Local API PID 5972/cổng 5081 và Vite PID 42456/cổng 5173 đã chạy lại. Health ok/57 bảng. AWS chưa có kết nối quản trị trực tiếp; đã gửi câu hỏi SSM chỉ đọc để xác định database/snapshot lịch và liên kết trước backup/reset. Hai script vận hành đã chuẩn bị trong scripts/database/compact-v2; không chạy tự động lúc deploy. Chưa commit/push/deploy thay đổi hiện tại.
