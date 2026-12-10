# Cấu hình Booking local gọi HotelOps AWS

## Kết quả cần đạt

Booking tại `F:/Booking` dùng `https://hotelops.ap.vn`, API key riêng trong .NET User Secrets. HotelOps nhận cùng khóa qua biến `PMS_API_KEY` của Docker Compose. Không ghi khóa vào Git/log, không đổi nghiệp vụ hoặc database. Chỉ kiểm tra các API đọc.

## Kế hoạch và Action Record

- [x] Đọc code Booking, script cấu hình và cấu hình HotelOps. API gọi một chiều, không có callback hoặc DB Booking.
- [x] Xác nhận hai User Secrets chưa có khóa hợp lệ; không có Booking đang chạy. HotelOps local vẫn chạy PID 21208/24728.
- [x] Chuẩn bị truyền `PMS_API_KEY` vào service api.
- [x] Ghi BaseUrl và cùng khóa vào User Secrets của hai project, bảo toàn các giá trị khác.
- [x] Build/kiểm tra cấu hình và thực hiện GET qua backend Booking: upstream AWS 401, local 502; chưa xác thực thành công.
- [x] Cấu hình container AWS qua đường truy cập do người dùng cung cấp; xác minh 401 không khóa và 200 với khóa.
- [x] Tài liệu và tổng kết trạng thái thực tế.

## Giới hạn đang xác minh

Không có AWS CLI/profile hoặc SSH route quan sát được trên máy. Đã hỏi người dùng cách truy cập server. Việc sửa Compose và User Secrets local chưa thay cấu hình AWS. Git push/deploy không tự suy là đã thành công.

Nguồn cho phép: yêu cầu trực tiếp ngày 08/12/2026 đọc `F:/Booking`, đặt BaseUrl AWS, đồng bộ khóa và cấu hình HotelOps. Không tự ghi Human approval vào artifact của Booking.

Người dùng xác nhận vận hành SSM, đường /opt/hotelops; chưa có profile/instance. Kiểm tra chỉ đọc máy local không có AWS CLI/profile. Xem [báo cáo](../../plans/reports/config-261208-1327-booking-aws.md).

## Kết quả cuối cùng ngày 08/12/2026

Tích hợp đã thành công sau khi người dùng đồng bộ đúng khóa qua SSM và tạo lại container API. Kiểm tra độc lập bằng khóa Booking: PMS branches HTTP 200; không khóa HTTP 401. Backend Booking chạy tạm trên cổng 5220: GET /api/rooms HTTP 200, 96 phòng. Tiến trình kiểm thử đã dừng. Không thực hiện thao tác ghi dữ liệu nghiệp vụ.

Build Booking Passed, 0 warning; 14 gateway tests Passed từ bước trước. Không sửa C# trong bước xác minh cuối. Chưa kiểm thử đặt/hủy phòng hoặc check-in/check-out. Thay đổi Compose và tài liệu trong repository chưa commit/push. Cần đưa mapping khóa vào bản phát hành tiếp theo để duy trì cấu hình. Bằng chứng: artifacts/local-runtime/booking-aws-final-result.json. Các trạng thái 401/502 và pending trước đó là lịch sử trước khi đồng bộ khóa.

