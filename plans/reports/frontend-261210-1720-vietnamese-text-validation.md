# Kết quả frontend — kiểm tra văn bản tiếng Việt

Status: DONE_WITH_CONCERNS

Đã gỡ mọi `minLength` không phải mật khẩu trong `frontend/src/compact`, gồm các điều kiện JSX động cho ghi chú/lý do. Đổi kiểm tra riêng kết quả không thể sửa chữa từ 10 ký tự thành không được trống; sửa hướng dẫn yêu cầu/vật tư tương ứng. Giữ required, maxLength, quy tắc số/ngày/điện thoại và toàn bộ chính sách mật khẩu.

Hook dịch lỗi chuyển từ Auth lên App để bao phủ cả thiết lập mật khẩu ngoài Auth. Bổ sung chặn trường văn bản bắt buộc chỉ có khoảng trắng, kể cả giá trị mặc định không phát input/change. Lỗi native được dịch sang tiếng Việt và xóa khi người dùng sửa/chọn lại. API và accountMessage đã có ánh xạ/fallback tiếng Việt; không đưa lỗi máy chủ tiếng Anh thẳng ra biểu mẫu.

## Tệp thay đổi

Trong `frontend/src/compact/`: `account-management.tsx`, `app.tsx`, `assets.tsx`, `auth.tsx`, `cleaning-completion-report.tsx`, `cleaning-incidents.tsx`, `cleaning-supply-reconciliation.tsx`, `documents.tsx`, `form-validation.ts`, `internal-settings.tsx`, `inventory-document-form.tsx`, `requests.tsx`, `reset-password-form.tsx`, `room-issues.tsx`, `rooms.tsx`, `transfers.tsx`, `work.tsx`, `workday.tsx`.

Tạo `frontend/tests/compact-text-validation.mjs`, `frontend/tests/fixtures/compact-validation.html`, `frontend/tests/fixtures/compact-validation.tsx`. Không sửa các thay đổi cũ về OM, cặp tầng hoặc phạm vi ngày; tại workday.tsx chỉ bỏ minlength của ô lý do hủy.

## Kiểm chứng

- Passed: `node --check tests/compact-text-validation.mjs`.
- Passed: `node tests/compact-text-validation.mjs`, dùng server có sẵn 5173 và Edge headless locale en-US. “Hủy” tới API được chặn bởi Playwright với đúng reason, rowVersion, operationKey; trường rỗng/khoảng trắng không gửi. Kiểm tra email, số dưới/trên giới hạn, bước số, pattern, select, xóa lỗi trên input/change, tên một ký tự, trường mặc định chỉ có khoảng trắng; mật khẩu thiết lập vẫn min=8/max=128 và báo tiếng Việt.
- Passed: `node --test tests/compact-workflow.test.mjs tests/compact-workday-cycle.test.mjs tests/compact-workday-floor-pairs.test.mjs tests/compact-workday-manager-target.test.mjs` — 13/13.
- Build chuẩn `npm.cmd run build`: Failed do EPERM ghi `frontend/tsconfig.tsbuildinfo` có sẵn. Không có lỗi TypeScript được báo.
- Passed với cache riêng: `node node_modules/typescript/bin/tsc --incremental --tsBuildInfoFile ../.artifacts/text-validation.tsbuildinfo`.
- Passed build production: `node node_modules/vite/bin/vite.js build --configLoader runner --outDir ../.artifacts/text-validation-dist` — 1.756 modules, 12,39 giây. `--configLoader runner` tránh EPERM ghi cache Vite trong node_modules.
- Cảnh báo build: hai chú thích PURE của thư viện SignalR bị Rollup bỏ; output nằm ngoài frontend root nên Vite không tự làm rỗng thư mục. Không sửa thư viện/cấu hình vì ngoài phạm vi.

## Giới hạn

Không ghi database thật; mọi `/api/**` trong browser test đều được intercept. Chưa xác nhận backend thật chấp nhận nội dung ngắn — thuộc phần backend của controller/agent khác. Không khởi động/dừng server, không commit/push/deploy. Prettier --write gặp EPERM với tệp test vừa tạo; nội dung được format bằng API Prettier và ghi qua apply_patch.

Unresolved questions: Không có quyết định sản phẩm cần hỏi thêm.
