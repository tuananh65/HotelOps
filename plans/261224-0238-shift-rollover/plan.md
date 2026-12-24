# Chuyển ca buồng phòng

- [x] Đối chiếu lịch tuần, quy tắc FE-12, dữ liệu ca mở, việc và vật tư trên DB local. Người dùng chọn tự đóng ca buồng phòng cũ đã hết giờ khi đến ca hợp lệ tiếp theo và đã hết vướng mắc.
- [x] Kiểm tra ca mới, việc, vật tư và chi nhánh trong giao dịch đồng bộ. Ghi lịch sử, giữ giờ bắt đầu thực tế, bảo đảm mỗi người chỉ có một ca đang mở.
- [x] Hiện lý do chưa vào ca ngay trong lịch và chi tiết, giữ đúng phạm vi truy cập.
- [x] Kiểm thử bốn nhân viên, ca tương lai, đồng bộ lặp, ca còn việc và vật tư, build và kiểm tra API local. Kiểm thử SQL trên DB riêng trong giao dịch rollback.

## Kết quả

- Build .NET đạt, 0 cảnh báo. Toàn bộ solution có 547 kiểm thử đạt và 263 bỏ qua theo môi trường. Chạy riêng với SQL Server kiểm thử đạt 38/38, bao gồm 3 kiểm thử chuyển ca mới.
- Giao diện đạt 62/62 kiểm thử. Build thành công với 2 cảnh báo chú thích của SignalR. Playwright dùng dữ liệu kiểm thử cho lịch quản lý và cá nhân.
- API local trả health ok. Website trả 200. API lịch trả 401 khi chưa đăng nhập. Chưa kiểm tra HTTP bằng phiên quản lý đã đăng nhập.
- DB Development sau đồng bộ lúc 12:24 ngày 24/12/2026 có hai ca sáng tự mở, mỗi ca ghi nhận một lần. Hai ca còn vướng vật tư, một trong số đó còn việc phòng 106. Đã sao lưu và xác minh DB trước khi chạy.

## Tệp thay đổi

- Backend trong `src/HotelOps.Api/Compact/Services/` gồm `ShiftExpiryService.cs`, `StaffSupplyService.Return.cs`, `WorkdayService.cs`.
- Giao diện trong `frontend/src/compact/workday.tsx`.
- Kiểm thử trong `frontend/tests/compact-operations-ui.test.mjs` và `tests/HotelOps.Compact.Tests/WorkdayRolloverTests.cs`.
- Tài liệu trong `docs/ui/compact-ux.md` và `plans/261224-0238-shift-rollover/plan.md`.
