# Shared host và workday router — 30/11/2026

Status: DONE

## Phạm vi

Chỉ sửa `frontend/tests/shared-auth-host.test.mjs` và `frontend/tests/workday-router.test.mjs`; không sửa production, Git branch/commit/push hoặc database. Giữ AuthRouteHost thật trong shared-host; workday canonical dùng entry retained `tests/legacy-app-entry.tsx` đã được duyệt.

## Nguyên nhân và sửa chữa

- Shared host: selector tiếng Anh và tiêu đề cũ không còn khớp UI Việt hóa; form phân công ở ActionDialog; bộ lọc dashboard mặc định đóng; login fallback hiện là `/home`; audit detail bắt buộc `provenance`.
- Cài fetch forwarding trước bundle để HTTP client khởi tạo cấp module vẫn dùng fixture. Trả riêng JSON cho navigation và operation-grants, chỉ cấp INCIDENT_VIEW trong chi nhánh 7; không biến DTO nghiệp vụ thành quyền điều hướng.
- Incident routes hiện đã kích hoạt nên kiểm tra từ chối theo quyền hiện hành: chỉ đọc authorization, không đọc tài nguyên bị cấm hoặc gửi ghi; nút Báo sự cố và action tạo vẫn bị ẩn với read grant.
- Workday: fixture API workspace/branch options theo hợp đồng hiện tại; chọn từ chi nhánh được phép, hiển thị giờ ca thay mã kỹ thuật. Giữ độc lập hai API own-shifts/current; thêm 6 ca chặn ID không hợp lệ ngay trong options.
- Giữ kiểm tra abort/late response khi đổi chi nhánh và đổi authority, CSRF, không replay write, GET-only, credentials/cache, không lộ fixture secret. Luồng hồ sơ dùng menu tài khoản hiện tại, cấu trúc nằm nhóm Khách sạn.
- Bundle CSS thật của entry workday để portal menu có fixed positioning; CSS bị bỏ trước đây khiến focus cuộn trang rồi tự đóng menu. Logo dùng file public thật, mọi network không dự kiến khác vẫn bị chặn/kiểm tra.

## Kiểm chứng

- `node artifacts/fixes-261130/run-tests.cjs agent-host-final shared-auth-host.test.mjs workday-router.test.mjs`: **152 passed, 0 failed, 0 skipped**, exit 0, 79.79 giây.
- Toàn bộ shared-host: 128 ca; workday-router: 24 ca.
- Log: `artifacts/fixes-261130/agent-host-final.log`.
- `node --check` cả hai tệp: Passed.
- Prettier check cả hai tệp: Passed.
- `git diff --check` hai tệp: Passed; Git chỉ báo LF sẽ đổi thành CRLF khi Git ghi lại working copy.
- Bundle esbuild trong hai suite: Passed. Build toàn dự án/.NET: Not Run trong module kiểm thử này, không sửa C#.
- API kiểm chứng bằng fixture hiện hành và browser thật; không truy cập/ghi SQL Server hoặc xác nhận endpoint live.
- Tiến trình suite cuối PID 31040 đã thoát 0, browser/server được đóng bởi after hooks. Không dừng runtime người dùng.

Không còn lỗi hoặc câu hỏi trong phạm vi hai tệp.
