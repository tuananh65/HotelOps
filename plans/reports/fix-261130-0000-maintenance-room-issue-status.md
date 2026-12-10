# Sửa thông báo sai trên chi tiết sự cố bảo trì

## Nguyên nhân và sửa đổi

`room-issues.tsx` tạo `ApiError(409, actionBlockedReason)` cho mọi lý do không có quyền thao tác tại bước hiện tại. Các lý do như `PERMISSION_DENIED` và `ROLE_PERMISSION_PATH_REQUIRED` thực tế xuất phát từ kiểm tra quyền 403, nhưng bị đổi thành thông báo xung đột dữ liệu. Khi sự cố chờ giám sát kiểm tra, người bảo trì vẫn được xem chi tiết nhưng không sở hữu bước xử lý đó.

Thay bằng thông báo nghiệp vụ theo mã lý do, `request.queueRole` và `request.handlerName`. Không thay quyền backend, không mở nút khi API chưa cho phép, không sửa dữ liệu. Lỗi HTTP thật vẫn qua cơ chế báo lỗi hiện có.

## File

- Sửa `frontend/src/compact/room-issues.tsx` và `docs/ui/compact-ux.md`.
- Tạo `frontend/src/compact/room-issue-action-status.ts`.
- Tạo `frontend/tests/room-issue-action-status.test.mjs` và `frontend/tests/maintenance-room-issue-status.mjs`.

## Kiểm chứng

- Unit test thông báo: 2 passed.
- Frontend build: Passed; hai cảnh báo PURE annotation SignalR/Rollup có sẵn.
- Browser test bằng Playwright trên Vite đang chạy: Passed. Kiểm tra hàng đợi giám sát, thiếu ca, người khác tiếp nhận và bảo trì đủ quyền tiếp nhận/phân công. Không có pageerror.
- Không sửa C#, không chạy lại build/test backend. Không tạo server nền mới; trình duyệt test đã đóng.
- API trong browser test được intercept. Không xác minh lại bản ghi thật trong ảnh vì database Development đã reset. Không thay Production, không commit/merge/push trong tác vụ này.

Thực hiện trên nhánh tính năng hiện tại `feature/BE2-stock-alert-fix`; nhánh này chưa có sửa đổi tồn kho từ tác vụ trước. Giữ nguyên các thay đổi không liên quan đang có trong workspace.
