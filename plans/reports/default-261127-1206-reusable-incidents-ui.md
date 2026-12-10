Status: DONE_WITH_CONCERNS

Đã tích hợp đồ tái sử dụng BROKEN/MISSING vào room-issues.tsx: chọn đồ, số lượng, kho cấp đủ một lần, thực nhận đồ hỏng, từ chối, giám sát xác minh lại/hủy, kiểm tra và gửi lại sau không đạt. Chặn đạt khi chưa nhận đủ đồ hỏng; cảnh báo đối soát đồ mất. Luồng sự cố thường giữ riêng. Mã thao tác và payload giữ nguyên khi thử lại lỗi mạng/5xx; khóa gửi đồng thời.

Files:
- frontend/src/compact/room-issues.tsx
- frontend/tests/compact-reusable-incidents.test.mjs

Validation:
- node --check frontend/tests/compact-reusable-incidents.test.mjs: Passed.
- node --test frontend/tests/compact-reusable-incidents.test.mjs: Passed, 5/5 render tests.
- npm.cmd --prefix frontend run typecheck: Passed (initial completed invocation).
- Build: Not Run; không sửa C#.
- API/database/browser live: Not Run; cần controller session kiểm chứng tích hợp.
- git diff không khả dụng: thư mục hiện tại không được Git nhận là repository. Không thao tác Git ghi.

Concerns: Các capability API canIssueReusable/canReviewReusable kết hợp canHandle từ request workflow. Chưa kiểm thử tương tác browser hoặc chạy API thật. Bộ kiểm thử dùng fixture để render component thật qua React server renderer, không thay đổi dữ liệu sản phẩm.
