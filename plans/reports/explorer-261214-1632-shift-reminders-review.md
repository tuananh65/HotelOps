# Review độc lập — nhắc đầu/cuối ca HK

Status: DONE_WITH_CONCERNS

## Kết luận

Không phát hiện lỗi production có bằng chứng trong phạm vi thay đổi đã đọc. Không sửa source. Chưa thể xác nhận toàn bộ test của phiên bản cuối vì file test đang được worker cập nhật trong lúc chạy.

## Đối chiếu yêu cầu

- `shift-reminders.ts:31,44`: nhắc theo vai trò của ca WORKING thực tế; dùng today/currentMinute của API và workDate của assignment. Giữ nhắc sau giờ kết ca, hỗ trợ EndMinute > 1440 và ca từ tuần trước.
- `WorkdayService.cs:36,47,60`: danh sách shifts không phụ thuộc tuần; active lấy theo actor + branch ngoài bộ lọc assignments tuần. API trả clock tại timezone chi nhánh. Frontend giữ calendarDate cố định không làm mất active khi qua ngày/tuần.
- `shift-close.tsx:47-100`: storage key theo user/branch/assignment; chờ snapshot trước khi consume sự kiện mở form, có listener storage; app remount ShiftClose khi đổi user/branch.
- `documents.tsx:124-146`: chỉ báo đã mở khi có MR_CREATE, đúng loại MATERIAL_REQUEST, không readScope, options đã tải thành công. Popup mở cùng form chứng từ hiện hữu; không ghi vật tư khi chỉ mở form.
- Popup kết ca và nút kết ca dùng showClose chung; đóng/hủy, canEnd=false và lỗi POST không acknowledge hay ẩn lời nhắc. Hai popup persistent không timeout/nút đóng. AlertPopup mặc định giữ cơ chế cũ; hành động popup hỗ trợ Enter/Space.
- `requests.tsx`, `personal-overview.tsx`: lối tạo HK chuyển tới MATERIAL_REQUEST; không gọi refill cũ. Các thay đổi inbox có sẵn được giữ.

## Kiểm chứng đã chạy

Lệnh: `node --test tests/compact-shift-reminders.test.mjs` tại frontend.

Kết quả trên snapshot lúc khởi chạy: 8 subtests passed, 2 subtests failed; Node tính thêm test cha failed nên tổng 11 tests / 8 pass / 3 fail.

1. Phân quyền: click nút phụ `Refresh profile` của harness bị popup đỏ che, timeout 30 giây. Đây là vị trí nút harness, không phải bằng chứng lỗi quyền production. Sau khi chạy, source hiện tại ở tình huống `a missing material-create permission...` đã đổi sang `page.reload()`; cần rerun phiên bản cuối.
2. Test ảnh desktop/mobile: ghi `artifacts/shift-reminders/desktop.png` bị EPERM. File tồn tại và có cập nhật cùng thời điểm công việc song song. Chưa đủ bằng chứng quy lỗi vào UI; controller cần chạy tuần tự để tránh cùng ghi artifact.

Những test đã đạt: ngưỡng 15 phút/quá giờ, popup/nút chung, hủy/chặn/lỗi và kết ca thành công, reload/ca mới, branch/user isolation, mở form trước snapshot, navigation/loading không acknowledge, mixed roles, overnight/previous-week.

## Giới hạn

- Không chạy lại build/backend test hay DB; controller đã có bằng chứng tương ứng. Không ghi DB, không khởi động server, không sửa Git.
- Browser test dùng Auth/ShiftClose/Requests thực nhưng HTTP được intercept; không thay thế xác nhận live API của controller.
- Chưa có finding production cần ưu tiên P1/P2. Cần xác nhận bộ test cuối Passed trước bàn giao.

Unresolved questions: Không.
