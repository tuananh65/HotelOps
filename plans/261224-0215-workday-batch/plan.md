# Phân và hủy ca theo lịch

- [x] Kiểm tra FE-12, quyền SHIFT_MANAGE, sức chứa từng ngày, lịch theo chi nhánh và điều kiện hủy ca PLANNED.
- [x] Tự loại ngày đủ người khỏi lượt phân theo tuần/tháng. Nêu ngày, ca và nguyên nhân bị chặn, giữ các kiểm tra tầng, mốc lễ và vượt giờ.
- [x] Hủy nhiều phân công theo ngày bắt đầu ca trong ngày, tuần hoặc tháng. Xem trước đúng nhóm đang chọn, kiểm tra phiên bản, lý do, quyền, lưu lịch sử và hủy nguyên lượt trong cùng giao dịch.
- [x] Kiểm tra màu nút, ngày giao tháng, lọc người, lỗi khi lịch đổi, gửi lại yêu cầu và cập nhật lịch. Kiểm tra quy tắc ca qua đêm theo mã nguồn. Chạy build và test liên quan.

Phạm vi gồm giao diện Compact và API Workday. Dùng bảng hiện có. Kiểm thử bằng dữ liệu cô lập.

## Kết quả

- Frontend build đạt, có hai cảnh báo chú thích trong SignalR. Đạt 61/61 kiểm thử liên quan với dữ liệu trình duyệt cô lập.
- Build solution đạt sau khi dừng API cũ đang giữ DLL. Kiểm thử toàn solution đạt 547, bỏ qua 260 theo cấu hình môi trường. Chạy riêng nhóm phân ca với DB kiểm thử đã sao lưu đạt 11/11, gồm hủy, gửi lại, phiên bản cũ và xung đột lịch.
- API Development đã khởi động lại. Health trả ok, website trả 200, yêu cầu hủy chưa đăng nhập qua proxy trả 401. Luồng ghi đã kiểm tra ở lớp dịch vụ SQL trong giao dịch rollback.

## Tệp thay đổi

- Giao diện trong `frontend/src/compact/` gồm `workday.tsx`, `workday.css`, `workday-assignment.tsx`, `workday-cancellation.tsx`.
- Backend trong `src/HotelOps.Api/Compact/` gồm `Controllers/WorkdayController.cs`, `Contracts/WorkdayRequests.cs`, `Services/WorkdayService.cs`, `Services/WorkdayService.Cancellation.cs`.
- Kiểm thử trong `frontend/tests/compact-operations-ui.test.mjs` và `tests/HotelOps.Compact.Tests/WorkdayBatchCancellationTests.cs`.
- Quy ước giao diện trong `docs/ui/compact-ux.md` và bản ghi này.
