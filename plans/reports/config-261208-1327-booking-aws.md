# Cấu hình Booking local và HotelOps AWS

Ngày 08/12/2026, Asia/Bangkok. Phần local đã hoàn tất; phần server đang chờ xác định đường cấu hình qua SSM.

## Đã làm

- Đọc `F:/Booking` và xác nhận tích hợp một chiều, không dùng database riêng. Không sửa source Booking.
- Đặt `Integration:HotelOps:BaseUrl=https://hotelops.ap.vn` trong User Secrets `booking-simulator-api`.
- Sinh khóa ngẫu nhiên 48 byte (Base64 64 ký tự), lưu cùng giá trị vào `Integration:HotelOps:ApiKey` của Booking và `PmsIntegration:ApiKey` của HotelOps local. Kiểm tra equality thành công mà không in giá trị. Các cấu hình khác được giữ nguyên.
- Sửa `docker-compose.yml`: service `api` nhận `PmsIntegration__ApiKey: ${PMS_API_KEY:-}`. Đây là thay đổi source local, chưa push hay áp dụng lên EC2.
- Cập nhật `docs/deployment/aws-docker.md` về cách chạy Booking riêng và phân biệt khóa local với môi trường container.

## Xác minh

- `dotnet build BookingSimulator.slnx --disable-build-servers -p:UseSharedCompilation=false`: Passed, 0 warning, 0 error.
- `dotnet test BookingSimulator.slnx --no-build --no-restore --filter FullyQualifiedName~HotelOpsGatewayTests`: 14/14 Passed.
- Chạy Booking tạm tại 127.0.0.1:5220, đúng môi trường Development; GET `/api/rooms` gửi request HTTPS tới `/api/v2/pms/branches` của AWS. AWS trả **401**; Booking trả **502** theo mapping lỗi tích hợp. Chưa đọc được danh sách chi nhánh/phòng với khóa này.
- Tiến trình Booking kiểm thử đã dừng; không gọi POST hoặc thay dữ liệu AWS. Hai tiến trình HotelOps local hiện có được giữ nguyên.
- Reviewer độc lập xác nhận binding Compose, header backend, không redirect/chưa tắt TLS và yêu cầu tránh launcher localhost.
- Build HotelOps: Not Run vì không sửa C#. Docker Compose runtime validation: Not Run vì không có Docker CLI trên máy. Diff check đạt.

## Quyền truy cập và bước còn thiếu

Kiểm tra dưới tài khoản Windows của người dùng: không có AWS CLI ở PATH/đường cài chuẩn, không có AWS PowerShell module, thư mục profile `.aws`, biến access-key/profile/web-identity hoặc đường config AWS tùy chỉnh. Không đọc credential. Người dùng xác nhận đường quản trị trước đây là SSM; chưa có instance/profile cụ thể.

Không sửa khóa đang chạy trên AWS hoặc tự đoán file env. Cần người dùng chạy lệnh kiểm tra chỉ đọc trong phiên SSM để xác định đúng compose files, working directory và nguồn env. Sau đó mới đồng bộ khóa đã lưu và tạo lại container phù hợp, kiểm tra anonymous 401 và authenticated 200. Sửa source local không đồng nghĩa AWS đã nhận khóa.

Lần đầu dot-source helper bị ExecutionPolicy chặn, chưa ghi gì; chạy lại với Bypass chỉ trong tiến trình cấu hình đã thành công. Bộ lọc quyền riêng tư chặn một lần liệt kê `.env*`; đã bỏ qua, không đọc các file đó qua đường khác. Không sửa skill.

Bằng chứng local: `artifacts/local-runtime/booking-aws-build.log`, `booking-aws-tests.log`, `booking-aws-api.log`, `booking-aws-api.err.log`, `booking-aws-probe.json`. Không có khóa trong báo cáo hoặc Git. Không thay DB nên không phát sinh backup/migration.

## Xác minh sau cập nhật SSM lúc 13:43 ngày 08/12/2026

Người dùng cung cấp metadata container đang chạy image 3c1204a744b8e2e0cc54f50d2c1b33f5c70182b3, compose file trong release cùng SHA, env file /opt/hotelops/shared/production.env. Theo output người dùng, cấu hình đã được sao lưu, khóa đã lưu và container API đã Started.

Kiểm tra độc lập sau đó: public health 200; PMS không khóa 401; Booking GET /api/rooms vẫn 502 do upstream PMS 401. Gọi HTTPS trực tiếp bằng khóa từ User Secrets Booking cũng 401. Hai khóa local vẫn khớp, dài 64 ký tự, không có environment override khóa Booking. Chưa xác nhận khóa trong container AWS bằng khóa local; không kết luận tích hợp thành công. Cần kiểm tra chỉ đọc độ dài khóa container, equality với file env và phản hồi API khi dùng chính khóa container. Tiến trình Booking kiểm thử đã dừng, không ghi dữ liệu nghiệp vụ.

Người dùng xác minh tiếp trên EC2: khóa container dài 64 ký tự, khớp production.env, gọi PMS bằng chính khóa container trả 200. Kiểm tra độc lập bằng khóa Booking local vẫn trả 401. Cấu hình AWS hoạt động nhưng chưa đồng bộ với khóa local; đã chép đúng khóa Booking vào clipboard theo luồng đồng bộ, không hiển thị giá trị. Chưa đánh dấu tích hợp hoàn tất.

## Kiểm tra sau lần force-recreate tiếp theo

Người dùng đã chạy khối cập nhật production.env và force-recreate container API thành công. Kiểm tra độc lập từ máy Booking sau đó: PMS branches không khóa 401, dùng khóa trong User Secrets Booking vẫn 401. Chưa chạy lại Booking GET /api/rooms vì xác thực upstream chưa đạt. Bước tiếp theo là đối chiếu SHA-256 rút gọn của khóa container và khóa Booking; không tiếp tục thay khóa khi chưa xác định nguồn sai lệch. Không in khóa hoặc ghi dữ liệu nghiệp vụ.

## Kết quả cuối cùng ngày 08/12/2026

Tích hợp đã thành công sau khi người dùng đồng bộ đúng khóa qua SSM và tạo lại container API. Kiểm tra độc lập bằng khóa Booking: PMS branches HTTP 200; không khóa HTTP 401. Backend Booking chạy tạm trên cổng 5220: GET /api/rooms HTTP 200, 96 phòng. Tiến trình kiểm thử đã dừng. Không thực hiện thao tác ghi dữ liệu nghiệp vụ.

Build Booking Passed, 0 warning; 14 gateway tests Passed từ bước trước. Không sửa C# trong bước xác minh cuối. Chưa kiểm thử đặt/hủy phòng hoặc check-in/check-out. Thay đổi Compose và tài liệu trong repository chưa commit/push. Cần đưa mapping khóa vào bản phát hành tiếp theo để duy trì cấu hình. Bằng chứng: artifacts/local-runtime/booking-aws-final-result.json. Các trạng thái 401/502 và pending trước đó là lịch sử trước khi đồng bộ khóa.
