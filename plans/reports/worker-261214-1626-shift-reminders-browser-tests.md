# Kiểm thử trình duyệt nhắc việc ca HK

Status: DONE

## Phạm vi

Thêm `frontend/tests/compact-shift-reminders.test.mjs`. Dùng component thực `Auth`, `ShiftClose`, `Requests`, `Documents` và CSS thực; chặn toàn bộ API trong Edge headless. Không chạy server mới, đăng nhập thật hoặc ghi database.

## Kết quả xác minh

Lệnh `node --test tests/compact-shift-reminders.test.mjs` tại `frontend`: **Passed — 10 tình huống, 11 mục tính cả suite, 0 lỗi**, khoảng 9.8 giây.

- Mốc từ 16 phút chuyển sang đúng 15 phút trước giờ kết ca; vẫn nhắc sau giờ kết ca; không tự gửi POST.
- Popup và nút Kết thúc ca cùng mở luồng thực; hủy, bị chặn và API trả lỗi đều giữ nhắc; thành công mới xóa hai nhắc.
- Popup vật tư mở form chứng từ thật, không gửi yêu cầu tự động; trạng thái lưu qua reload, ca khác lại nhắc.
- Nút tạo chứng từ hiện có xác nhận cùng nhắc; tách trạng thái theo người dùng, chi nhánh, assignment.
- Mở form trước khi workday trả về vẫn xác nhận đúng ca.
- Chỉ điều hướng hoặc mở dialog đang tải không xác nhận; mở lại cùng hash hoạt động.
- Thiếu quyền tạo không xác nhận; cấp quyền lại vẫn còn nhắc.
- Ca vai trò khác không có nhắc HK; người nhiều vai trò đang có ca HK vẫn có nhắc.
- Ca qua đêm với endMinute >1440 và ca còn mở từ tuần trước dựa vào workDate thật.
- Hai popup vừa màn hình desktop/mobile, không chồng nhau và đều có thể bấm.

Ảnh đã xem thực tế: `artifacts/shift-reminders/desktop.png` (1280×900), `artifacts/shift-reminders/mobile.png` (390×844).

## Giới hạn và môi trường

- Đây là kiểm thử component trên trình duyệt với HTTP fixtures theo API Workday hiện có; không xác nhận database SQL Server hoặc toàn bộ Shell/app route gating.
- Lần đầu bundle CSS cần khai báo external cho ảnh nền login. Sandbox cho phép browser chạy nhưng từ chối ghi ảnh/test qua Node; chạy lại cùng suite với quyền ghi đã được auto-review chấp thuận.
- Một lỗi harness khi nút đổi quyền giả lập nằm sau popup đã sửa bằng reload profile qua trang, không đổi production.
- Build C# không áp dụng với file test JavaScript này; controller tổng hợp phụ trách build/test chung.

Unresolved questions: none.
