# HotelOps

Hệ thống vận hành khách sạn. API ở `src/HotelOps.Api` (ASP.NET Core, SQL Server), web ở `frontend` (React, Vite).

## Chạy cùng Booking Simulator trên máy mới

Booking Simulator gửi yêu cầu đặt và hủy đặt phòng đến HotelOps. Lễ tân nhận khách đã đặt hoặc khách đến trực tiếp, trả phòng và báo sự cố trên HotelOps. Cả hai bảng phòng đọc trạng thái từ HotelOps. Script cài đặt nằm trong repository Booking Simulator.

Cần cài trước (Windows): PowerShell 7.2+, .NET SDK 10 (10.0.402 trở lên), Node.js 22.12+ hoặc 20.19+, SQL Server 2022+ (Developer hoặc Express) cho phép tài khoản Windows của bạn tạo database.

```powershell
git clone -b feat/pms-integration-20261207 https://github.com/tuananh65/HotelOps.git
git clone -b feat/booking-update-20261207 https://github.com/chihe186169/booking.git
```

Sau đó mở thư mục `booking` và nhấp đúp `START.bat` (dừng bằng `STOP.bat`, khởi động lại bằng `RESTART.bat`). Từ terminal: `pwsh -File scripts/start-integrated.ps1`.

- Web HotelOps: http://localhost:5173. Web Booking Simulator: http://localhost:5174.
- Máy chưa có cấu hình: script dựng database `HotelOpsCompactSimulationTest` từ `deployment/render-migration.mjs`, nạp dữ liệu giả lập (2 chi nhánh, 16 phòng) và hai tài khoản `sim_admin`, `sim_manager`. Lấy mật khẩu của máy bằng `pwsh -File scripts/start-integrated.ps1 -CopySimulationPassword` (chạy trong thư mục `booking`).
- Máy đã đặt `ConnectionStrings:HotelOpsDb`: script dùng database đó và không sửa schema hay dữ liệu khởi tạo.
- API Key nằm trong User Secrets (`PmsIntegration:ApiKey`), không đưa vào Git hay frontend.
- Tác vụ nền, email và AI luôn tắt khi chạy bằng script này. Tài khoản buồng phòng, giám sát để thử quy trình vệ sinh tạo bằng `sim_admin`.

Dừng: `pwsh -File scripts/start-integrated.ps1 -Stop`. Tham số khác xem README của Booking Simulator.

Không commit database, file backup chưa mã hóa, dữ liệu nhân viên, mật khẩu hay khóa.
