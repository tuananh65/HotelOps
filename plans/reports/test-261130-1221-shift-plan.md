# Kiểm thử lập kế hoạch ca — 30/11/2026

Status: DONE

## Phạm vi và nguyên nhân

- Hai suite secure/preview còn nhập ID thô và tìm nhãn tiếng Anh đã được thay bằng dropdown tiếng Việt theo phạm vi. Fixture thiếu các GET options, định nghĩa ca và nhân viên; panel độc lập thiếu ShiftPlanningContext.
- Workspace cần BrowserRouter do cây component dùng routing. Giữ phần sửa BrowserRouter đã có trong suite tiếng Việt.
- Luồng desktop/mobile mở hộp thoại tạo mẫu ca rồi bấm tab phía sau, bị modal chặn. Test nay đóng bằng nút Hủy ở footer trước khi đổi tab. LoadingIndicator dùng accessible name trên role=status, không có text hiển thị.

## File thay đổi

- `frontend/tests/secure-shift-plan-browser.test.mjs`: thêm fixture GET có phạm vi, Router và cập nhật selector/thông báo hiện hành.
- `frontend/tests/shift-plan-preview-browser.test.mjs`: provider thật, lựa chọn đúng phạm vi, kiểm tra snapshot bất biến và giờ máy chủ, ngày không tồn tại bị input date và draftSnapshot từ chối, khóa thao tác khi bận, đổi provider scope hủy yêu cầu cũ.
- `frontend/tests/shift-planning-vietnamese.test.mjs`: đóng modal trước khi đổi tab; giữ các kiểm tra desktop/mobile, màu thành công, trùng phân công và kết quả lưu chưa rõ.
- `frontend/tests/shift-planning-fixtures.mjs`: fixture lựa chọn dùng chung và thao tác thêm bản nháp qua UI.

Không sửa mã production, API, DB, nhánh; không commit/push/deploy.

## Kiểm chứng

- Lượt labels-verified trước sửa đã kết thúc trước khi chạy suite riêng. Nhóm tập trung đầu tiên phát hiện selector loading và nút Hủy không duy nhất; đã đối chiếu component rồi sửa.
- `node artifacts/fixes-261130/run-tests.cjs agent-plan secure-shift-plan-browser.test.mjs shift-plan-preview-browser.test.mjs shift-planning-vietnamese.test.mjs`: **Passed, 26/26, 0 skipped**, log `artifacts/fixes-261130/agent-plan.log`.
- Các test phiên đăng nhập, CSRF 401/403/503, không gửi lại khi kết quả lưu chưa rõ, double-click và phản hồi trễ đều đạt.
- `node --check`: Passed cho cả bốn file JS.
- Prettier check: Passed cho cả bốn file. Write trong sandbox bị EPERM; chạy lại đúng bốn file bằng escalation thành công.
- `git diff --check`: Passed; Git chỉ cảnh báo LF sẽ đổi thành CRLF.
- Build ứng dụng: Not Run trong module test này; không sửa production/C#.
- API/DB: fixture trình duyệt, không xác minh máy chủ hoặc database thật.
- Mỗi lượt chỉ một suite tree do agent sở hữu; tất cả process đã kết thúc, browser đóng qua after hook.

Không có lỗi còn lại trong phạm vi. Không có câu hỏi chưa giải quyết.
