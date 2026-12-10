# Frontend — phân công hỗ trợ dọn phòng

Status: DONE

Đã sửa đúng bốn file frontend, giữ nguyên work.tsx/cleaning-rooms.tsx và các chỉnh sửa có sẵn của đội.

- frontend/src/compact/cleaning-dispatch-fields.tsx: checkbox Hỗ trợ dọn phòng mặc định tắt; tự chọn nhân viên cặp tầng từ ứng viên API, ưu tiên người rảnh rồi thứ tự dự kiến API. Khi giao ca có hai người rảnh đủ thời gian mới hiện bộ chọn; một người hoặc một rảnh/một bận tự chọn. Hỗ trợ luôn chọn thủ công và giải thích quy tắc chỉ rảnh hoặc một việc tầng mình đã bắt đầu, tối đa một hỗ trợ chưa hoàn thành.
- frontend/src/compact/cleaning-dispatch.ts: canAssist chỉ dựa trên canRequestAssistance; thêm thông báo CLEANING_SUPPORT_ALREADY_ASSIGNED; bỏ thông báo cũ chặn giao ca/đòi vượt tải.
- frontend/src/compact/cleaning-dispatch-board.tsx: nút Hỗ trợ dọn phòng dùng khả năng API, không chặn bởi giao ca/vượt tải; giữ nguyên explicit support callback và quyền.
- frontend/tests/compact-housekeeping-dispatch.test.mjs: mở rộng kiểm thử thực thi React trên Chromium, dùng phản hồi API fixture.

Readiness và hidden payload assigneeUserId/userId, durationMinutes, isCrossFloorSupport được giữ. Thay phòng, thời lượng, mode, revision hoặc retry tạo lần đọc mới và loại lựa chọn cũ ngay. Notification refresh qua useQuery và làm mới định kỳ 30 giây cập nhật điều kiện theo thời gian; API vẫn quyết định điều kiện ứng viên.

## Kiểm chứng

- node --check tests/compact-housekeeping-dispatch.test.mjs: Passed.
- node --test tests/compact-housekeeping-dispatch.test.mjs: Passed, 3/3; bài browser khoảng 16.8 giây. Bao gồm tự chọn người tầng mình, ca trước thiếu thời gian tự chọn ca sau, hai người rảnh hiện chooser, một rảnh/một bận tự chọn người rảnh, cả hai bận theo thứ tự API, hỗ trợ thủ công, loại người có việc tầng mình chưa bắt đầu, đã có hỗ trợ chưa xong, payload tạo/giao lại, thay duration/mode/room/revision bỏ lựa chọn cũ, phản hồi cũ bị bỏ, notification + polling refresh, board cho hỗ trợ trong/ngoài overlap ngay cả không quá tải, personal board không có nút giao.
- npm.cmd run build: Passed (TypeScript và Vite). Lần sandbox đầu lỗi TS5033 EPERM ghi tsconfig.tsbuildinfo; chạy lại bằng require_escalated thành công.
- Prettier --check bốn file: Passed. Format cần require_escalated do sandbox EPERM ghi file; đã thành công.
- git diff --check trên bốn file: Passed. Git nhắc chuyển LF sang CRLF theo cấu hình; không có whitespace error.
- Build còn hai cảnh báo Rollup trong node_modules/@microsoft/signalr về vị trí annotation PURE; không do thay đổi này.

## Giới hạn

Browser test render component thật với API fixtures, không ghi DB, không chứng minh truy vấn SQL thực tế. Chưa thực thi end-to-end Work page với backend thật; parent/backend worker chịu phần integration và dữ liệu. Không khởi động/dừng dev server, không commit/push. Backend phải trả danh sách ứng viên local/support đúng phạm vi và thứ tự expected completion như hợp đồng đã giao; frontend không tự thay luật đủ điều kiện.

Câu hỏi còn lại: không.
