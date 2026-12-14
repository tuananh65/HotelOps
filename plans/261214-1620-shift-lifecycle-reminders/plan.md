# Kết ca tự động và nhắc việc đầu/cuối ca

## Kết quả được yêu cầu

- Các vai trò có ca làm tự kết thúc khi đến giờ kết thúc. Nhân viên buồng phòng HK_STAFF là ngoại lệ, phải kết ca bằng tay.
- Với HK_STAFF, từ 15 phút cuối ca hiện popup đỏ nhắc chuẩn bị kết ca; tiếp tục nhắc sau giờ kết ca nếu ca vẫn mở. Bấm popup hoặc nút kết ca đều mở cùng luồng kết ca thủ công. Hủy/đóng form chưa kết ca không làm mất nhắc nhở.
- Mỗi ca HK_STAFF mới hiện popup vật tư đầu ca. Bấm popup hoặc nút yêu cầu vật tư mở luồng yêu cầu đầu ca hiện có và ẩn popup của ca đó. Ca tiếp theo nhắc lại.

## Giới hạn

Giữ kiểm tra quyền, chi nhánh, vật tư, công việc và điều kiện kết ca hiện có; không tự ghi nhận nhận/cấp vật tư khi chỉ bấm thông báo. Không thay đổi schema hoặc dữ liệu trực tiếp. Kiểm tra backend hiện có trước khi sửa. Giữ mọi thay đổi chưa commit từ tác vụ trước; không commit/push. Dùng AgentKit và subagent theo yêu cầu.

## Tiến độ

- [x] Subagent khảo sát backend: ShiftExpiryService đã tự kết ca mọi role trừ HK_STAFF; worker mặc định bật, chạy mỗi 30 giây. Giữ quy tắc huỷ PLANNED chưa bắt đầu, audit và custody hiện hành.
- [x] Subagent khảo sát UI: ShiftClose ở topbar; AlertPopup có đóng/tự ẩn nên cần chế độ persistent. Dùng Workday active + shifts + today/currentMinute cho giờ chi nhánh, hỗ trợ qua ngày.
- [x] Chốt luồng vật tư: mở form chứng từ MATERIAL_REQUEST hiện có qua Yêu cầu nội bộ; không dùng refill cũ đang bị backend từ chối. Chỉ acknowledge khi mở form, không tự tạo/cấp vật tư.
- [x] Phân công: shift_reminders_implementation sở hữu production frontend; shift_auto_end_tests sở hữu hai C# unit test ca; shift_reminders_browser_tests sở hữu test trình duyệt mới; controller tài liệu/tích hợp.
- [x] Triển khai giao diện và kiểm chứng backend hiện có.
- [x] Kiểm thử các mốc 15 phút, qua giờ kết ca, qua ngày, ca mới, hai lối thao tác và quyền/chi nhánh.
- [x] Build/test phù hợp, review độc lập, cập nhật tài liệu, journal và bàn giao.

Frontend build Passed (hai warning PURE annotation từ SignalR); browser riêng 11/11 và toàn bộ Compact 75/75. Lượt CI song song treo ở browser test OM; đã dừng đúng cây tiến trình, chạy riêng OM 6/6 rồi chạy toàn bộ tuần tự với timeout 60 giây/test đạt. Chưa chứng minh nguyên nhân treo nên không sửa production dựa trên giả thuyết. [Báo cáo cuối](../reports/fix-261214-1620-shift-lifecycle-reminders.md).

Kiểm chứng backend: đã mở rộng 2 file unit test. Test hẹp 35/35 đạt, gồm 5 mã role thực tế, ngưỡng kết ca và ca qua ngày. `dotnet build HotelOps.slnx` đạt 0 warning/error; `dotnet test HotelOps.slnx` 447 passed, 148 skipped theo điều kiện fixture SQL, 0 failed. Production backend không đổi, runtime không cần restart.

## Runtime

Reused Development API PID 29596 port 5081; Vite PID 24688 port 5173. Không tạo thêm server.

## Bằng chứng đọc database

Development hiện có 4 ca HK_STAFF WORKING, 2 ca HOUSEKEEPING_SUPERVISOR ENDED và 1 ca RECEPTION ENDED; audit hệ thống có 12 AUTO_END và 20 AUTO_START. Chỉ SELECT thống kê, không đổi dữ liệu. Launcher Development đặt Compact__AutoEndShiftsEnabled=true; worker mặc định bật và chạy mỗi 30 giây. Không cần sửa production backend để đạt quy tắc tự kết ca.
