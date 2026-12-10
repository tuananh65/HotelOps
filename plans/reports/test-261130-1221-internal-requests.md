# Internal request browser contract tests — 30/11/2026

Status: DONE

Đã sửa duy nhất `frontend/tests/internal-request-history-browser.test.mjs`; không sửa production, không tạo commit/push, không ghi database. Giữ các thay đổi trước đó trong workspace chung.

Nguyên nhân: test còn nhãn tiếng Anh và form inline, trong khi UI dùng ActionDialog/portal và details Công việc liên quan. Fixture CSRF thiếu headerName; fixture chuyển cấp thiếu trường theo decoder hiện tại; fixture quyết định không phản ánh trạng thái đã lưu khi trang tải lại. Một số workflow bị thu hồi quyền 403/404 được gỡ khỏi UI mà không hiện thông báo lỗi cũ.

Thay đổi:
- Mở dialog bằng trigger hiển thị; định vị cả nút footer trong dialog và mở details trước khi thao tác liên kết.
- Đồng bộ nhãn tiếng Việt, thông báo hiện tại, fixture CSRF/chuyển cấp và trạng thái tiếp nhận/phân công/chuyển bộ phận đã lưu.
- Kiểm tra dữ liệu/thao tác biến mất trên toàn trang khi mất quyền; đợi phản hồi 403 trước khi xác nhận workflow bị gỡ.
- Giữ kiểm tra CSRF, ETag, payload, trạng thái stale, chống gửi hai lần, phiên đăng nhập, mandatory flag và blocker hoàn tất. Bàn giao thiếu dữ liệu được kiểm tra bằng nút disabled và không POST, đúng UI hiện tại.
- Không xóa hoặc skip test; tổng vẫn là 35 test.

Kiểm chứng:
- Before: `agent-ir-before.log`: 3/3 test tập trung thất bại (decision stale, progress read, linked task read).
- Focus cuối: `node artifacts/fixes-261130/run-tests.cjs agent-ir-final-focus internal-request-history-browser.test.mjs` với TEST_NAME_PATTERN `older evidence rejects|handover receiver|progress read|older evidence preserves`: 5 pass, 0 fail, 0 skip; 26880.2717 ms.
- Full cuối: `node artifacts/fixes-261130/run-tests.cjs agent-ir internal-request-history-browser.test.mjs`: 35 pass, 0 fail, 0 skip, 0 cancelled; 137882.111 ms, exit 0. Log: `artifacts/fixes-261130/agent-ir.log`.
- `node --check frontend/tests/internal-request-history-browser.test.mjs`: Passed.
- Prettier check file: Passed.
- `git diff --check -- frontend/tests/internal-request-history-browser.test.mjs`: Passed; Git nhắc LF sẽ đổi CRLF, không phải lỗi cú pháp/định dạng.
- Bundle esbuild trong suite: Passed. Không chạy build frontend/.NET toàn dự án vì chỉ sửa test và controller đang điều phối kiểm chứng chung.
- API dùng route fixtures trong trình duyệt Edge headless; không xác minh API thật hoặc DB trong module này.
- Test runner PID 36544 đã kết thúc exit 0; browser đóng bằng after hook. Không khởi động dev server.

Không có blocker còn lại trong file được giao. Kiểm chứng toàn dự án thuộc controller.
