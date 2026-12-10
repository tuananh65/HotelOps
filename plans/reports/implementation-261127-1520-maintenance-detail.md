# Chi tiết và phân công bảo trì

- Phân công hiển thị tên công việc, vị trí/phòng, thiết bị nếu có và người nhận. Không tự suy đoán phòng khi công việc chưa có phòng.
- Chỉ hiện kết quả, ảnh báo cáo và lịch sử sau khi có báo cáo đã xác nhận. Bỏ ô tải minh chứng riêng khỏi chi tiết bảo trì; tải ảnh trong popup báo cáo kết quả.
- Đổi tên thành **Kết quả xử lý**, đọc kết quả PASS/FAIL và sự kiện báo cáo thay vì lịch sử nghiệm thu cũ. Hiển thị trạng thái và thời điểm trong chi tiết.

## Tệp thay đổi

- `frontend/src/compact/work.tsx`
- `frontend/src/compact/maintenance-detail.css`
- `docs/ui/compact-ux.md`

## Kiểm chứng

- TypeScript/Vite build cuối Passed; kiểm tra diff không có lỗi khoảng trắng.
- Kiểm thử frontend cuối: 33 Passed, 0 Failed. Lần gọi từ thư mục gốc không tìm thấy kiểm thử; đã chạy lại đúng thư mục frontend.
- Trình duyệt Edge thực tế: popup phân công, ẩn các khối trước báo cáo, trạng thái thành công/ảnh sau báo cáo, không có uploader riêng, không tràn ngang ở 390px: Passed.
- Kiểm thử trình duyệt lần đầu thất bại do bộ chọn exact của nhãn select; sửa bộ chọn theo accessible name và chạy lại Passed.
- Không gửi phân công/báo cáo nghiệp vụ giả lên dữ liệu đang dùng. Trường hợp FAIL chưa kiểm thử trực tiếp trên dữ liệu thật trong lượt này.
- Không sửa C#, schema hoặc dữ liệu nghiệp vụ; không chạy lại build/test backend. Các phiên đăng nhập tạm dùng kiểm thử đã thu hồi.
- Build có hai cảnh báo PURE annotation từ SignalR hiện có.
