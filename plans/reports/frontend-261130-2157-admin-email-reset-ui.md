# Form gửi mật khẩu tạm của Admin

Đã sửa theo yêu cầu trên nhánh `feature/BE1-admin-email-reset-ui`, được phép tạo từ `main`. Theo yêu cầu tiếp theo, đã commit và fast-forward/push lên `origin/main`: `d237fd5d` (form) và `d738bf4d` (định dạng page-title). SHA local và remote đều là `d738bf4d09f9c89b5810fae9551cfae43b6e7b8d`, ahead/behind 0/0. Không còn source/test/script chưa commit trong frontend, src, tests, scripts hoặc .github. Tài liệu local khác và artifacts giữ trên máy.

## Hành vi

- Bỏ checkbox chọn Gmail, dòng người gửi mặc định và ô nhập Gmail Admin.
- Tự lấy email tài khoản Admin đang đăng nhập từ hồ sơ auth/me, cắt khoảng trắng đầu/cuối, gửi bằng contract gmailAddress hiện có. Giữ hỗ trợ Google Workspace tên miền riêng.
- Ô mật khẩu ứng dụng đổi tên **Mã xác nhận**; chú thích vẫn nói rõ mật khẩu ứng dụng Gmail 16 ký tự, không phải OTP hoặc mật khẩu Gmail thông thường.
- Ô mật khẩu xác nhận Admin đổi tên **Mật khẩu tài khoản admin**.
- Thiếu/sai email Admin chặn cả nút và hàm submit. Giữ email người nhận chỉ đọc, lý do, rowVersion, kiểm tra quyền và xóa hai ô mật khẩu sau mỗi lần gửi.

## File thay đổi

- `frontend/src/compact/reset-password-form.tsx`
- `frontend/src/compact/account-management.tsx`
- `frontend/src/compact/api.ts` — cập nhật thông báo validation phù hợp form.
- `frontend/tests/compact-account-management.mjs` — cập nhật test script hiện có theo hợp đồng giao diện mới.
- `frontend/tests/compact-admin-email-reset.mjs` — mới; chạy riêng trên Vite đang có, mọi request API đều bị intercept.
- `docs/requirements/ACCOUNT-PASSWORD-EMAIL.md`

## Kiểm chứng

- Frontend build: **Passed**. Có hai cảnh báo PURE annotation của SignalR đã tồn tại.
- TypeScript `tsc --noEmit` sau guard cuối: **Passed**.
- Browser `node --test tests/compact-admin-email-reset.mjs`: **7 Passed, 0 Failed, 0 Skipped**. Gồm Gmail không SMTP, Workspace có SMTP, email thiếu/rỗng/sai, lỗi gửi/xóa secrets/thử lại và mobile 375px.
- Test và reviewer độc lập cùng phát hiện thiếu guard trong onSubmit khi gọi form.requestSubmit(); đã sửa và chạy lại 7 ca đạt. Không hạ assertion để bỏ qua lỗi.
- Prettier cho toàn bộ file source/test của tác vụ: **Passed**. Lint toàn frontend ban đầu **Failed** tại `frontend/src/compact/page-title.tsx`, có sẵn từ commit `5379c836`. Khi người dùng yêu cầu push, đã sửa riêng định dạng file này, không đổi hành vi; chạy lại lint toàn frontend **Passed**.
- Kiểm tra trước push `npm run test:compact:ci`: **28 Passed, 0 Failed, 0 Skipped**. Quét credential-pattern trên phần staged: không có match. Chưa xác nhận GitHub Actions hoàn tất; lần truy vấn ngay sau push chưa trả workflow run.
- `node --check` script account-management hiện có: **Passed**; không chạy script live này vì nó có các API thật.
- `git diff --check` trên phạm vi sửa: **Passed**.
- Lượt build/format trong sandbox gặp EPERM; đã chạy lại bằng quyền phù hợp và đạt.
- Development đang chạy: API healthy, 57 bảng. Dùng lại API PID 30876/cổng 5081 và Vite PID 24436/cổng 5173 tại `F:\Hotelops2`; không tạo thêm server. Các browser test đã đóng context/browser.

## Giới hạn

Không sửa backend, database hoặc cấu hình email. Không gửi mail thật, không reset tài khoản thật, không xác minh inbox. Email hồ sơ Admin phải thực sự thuộc Gmail/Google Workspace và mã ứng dụng phải thuộc chính email đó; đúng định dạng không chứng minh provider. API vẫn giữ tương thích sender tùy chọn; ẩn trường trên UI không phải ràng buộc authorization mới.

Build/test .NET không chạy vì không sửa C#. Không thay đổi Production. Nhật ký local: `plans/journals/2026-11-30-simplify-admin-email-reset-form.md`; AgentWiki publish skipped.
