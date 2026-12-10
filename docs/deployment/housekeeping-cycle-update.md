# Cập nhật ca buồng phòng sau khi pull main

Người mới cần .NET 10 SDK, Node.js và SQL Server với database FinalDB đã nâng cấp theo [hướng dẫn database](../database/housekeeping-dispatch.md). Cấu hình kết nối riêng bằng .NET User Secrets; không có mật khẩu hoặc API key trong repository. Theo [hướng dẫn local](local-development-production.md) để chạy dự án.

## Chính sách giờ làm

HK_STAFF không cảnh báo vượt 8 giờ/ngày. Cảnh báo/xác nhận vượt 40 giờ/tuần và kiểm tra trùng ca vẫn giữ nguyên. Giám sát buồng phòng và các vai trò khác vẫn có cảnh báo ngày. Build lại và khởi động lại backend sau pull; frontend cũng phải build lại khi deploy.

## Dữ liệu cấu hình không tự đi theo Git

Deploy code hoặc chạy patch schema không tự đổi dữ liệu mẫu ca. Với mỗi chi nhánh, mở **Cấu hình ca → Thiết lập 3 ca buồng phòng**, chọn bộ phận/đối tượng, tên và sức chứa thực tế cho ba ca 00–09, 08–17, 16–01 hôm sau. Sức chứa mặc định trên form là 1; đặt 4 nếu đơn vị dùng 4 người/ca. Bộ ca không tự phân nhân viên.

Sao lưu database COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY trước cập nhật dữ liệu. Nếu lịch hiện tại/tương lai đang dùng mẫu cũ, xử lý theo nghiệp vụ; không sửa hồi tố lịch sử. DBA có thể dùng [script cấu hình](../../scripts/database/compact-v2/configure-housekeeping-cycle.sql) sau backup mới: truyền SQLCMD `DatabaseName` tường minh, giữ sức chứa/tên của bộ cũ và lịch sử. Script dừng nếu baseline khác dự kiến hoặc còn lịch mở chặn thay mẫu; chạy lại khi bộ đã đúng là no-op.

## Chỉ dành cho môi trường được phép dọn lịch thử nghiệm

[Script reset](../../scripts/database/compact-v2/reset-test-workday.sql) là thao tác bảo trì riêng, không chạy khi startup hoặc deploy. Nó xóa toàn bộ lịch phân ca và sự kiện ca của database đã chọn; không xóa mẫu ca, audit, người dùng, đặt phòng, công việc hoặc vật tư. Script từ chối nếu có liên kết công việc/vật tư. Không dùng trên dữ liệu cần giữ.

1. Xác định đúng database đang được API sử dụng; dừng API/worker ghi dữ liệu trong cửa sổ bảo trì.
2. Tạo backup full riêng, `COPY_ONLY, CHECKSUM`, `RESTORE VERIFYONLY`. Script yêu cầu backup mới trong một giờ, file backup độc lập có position=1.
3. Đọc `COUNT(*)` và `COALESCE(MAX(assignment_id),0)` của `dbo.workday_assignments`, đối chiếu đây là toàn bộ lịch thử nghiệm được phép xóa. Kiểm tra các liên kết trước khi tiếp tục.
4. Chạy reset bằng SQLCMD với `-d <database>` và `-v DatabaseName=<database> ExpectedAssignments=<count> ExpectedMaxId=<max-id> ApplyChanges=0 -b -i scripts/database/compact-v2/reset-test-workday.sql`. Đây là diễn tập rollback.
5. Chỉ sau khi diễn tập đạt, chạy lại đúng snapshot với `ApplyChanges=1`. Kiểm tra lịch/sự kiện còn 0, mọi trigger/FK/CHECK vẫn enabled/trusted. Nếu số liệu đổi, đọc lại và đánh giá, không tự tăng ngưỡng để bỏ qua kiểm tra.
6. Chạy script cấu hình bộ ba nếu cần, rồi khởi động lại API và kiểm tra giao diện.

Không đẩy User Secrets, file môi trường riêng hoặc backup database lên Git. Cấu hình Booking → AWS được mô tả trong [hướng dẫn AWS](aws-docker.md).
