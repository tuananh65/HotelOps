# 7. Thiết kế frontend

[Mục lục SDS](../SDS_HotelOps.md) · [32 ngữ cảnh màn hình SRS](../srs/interfaces.md) · [kiểm kê 359 TSX](../srs/screen-inventory.md).

## 7.1 Entry point, navigation và tổ chức

`main.tsx` render Compact app. `compact/app.tsx` quản lý shell, hash navigation, nhánh view theo role/quyền và branch; lazy import/Suspense tải các workspace. Manifest có react-router-dom nhưng Compact không dùng router đó để suy ra route hiện hành. Không có server-side rendering được chứng minh. [src: main](../../frontend/src/main.tsx), [src: app](../../frontend/src/compact/app.tsx).

| Surface | Thành phần chính / nguồn |
|---|---|
| Shell/login/session | [app.tsx](../../frontend/src/compact/app.tsx), [auth.tsx](../../frontend/src/compact/auth.tsx), [setup-password](../../frontend/src/compact/setup-password.tsx), [forgot-password](../../frontend/src/compact/forgot-password.tsx) |
| Room/housekeeping | [rooms](../../frontend/src/compact/rooms.tsx), [housekeeping-workspace](../../frontend/src/compact/housekeeping-workspace.tsx), [cleaning-personal](../../frontend/src/compact/cleaning-personal.tsx), [room-issues](../../frontend/src/compact/room-issues.tsx) |
| Maintenance/assets | [maintenance-workspace](../../frontend/src/compact/maintenance-workspace.tsx), [maintenance-overview](../../frontend/src/compact/maintenance-overview.tsx), [assets](../../frontend/src/compact/assets.tsx) |
| Inventory/supply/request | [inventory-documents](../../frontend/src/compact/inventory-documents.tsx), [stock](../../frontend/src/compact/stock.tsx), [supply-configuration](../../frontend/src/compact/supply-configuration.tsx), [requests](../../frontend/src/compact/requests.tsx) |
| Calendar/admin/insights | [workday](../../frontend/src/compact/workday.tsx), [admin](../../frontend/src/compact/admin.tsx), [management](../../frontend/src/compact/management.tsx), [owner-workspace](../../frontend/src/compact/owner-workspace.tsx), [operations-workspace](../../frontend/src/compact/operations-workspace.tsx) |
| Shared API/presentation | [api.ts](../../frontend/src/compact/api.ts), [workflow](../../frontend/src/compact/workflow.ts), [notification-realtime](../../frontend/src/compact/notification-realtime.tsx), [shift-command-guard](../../frontend/src/compact/shift-command-guard.tsx) |

Import closure tĩnh từ main gồm 130 source files (cả helper/style); không gọi đó là 130 màn hình. 359 TSX toàn repo gồm component con và legacy; SRS ghi từng file và trạng thái reachable. 10 TSX Compact chưa nối closure đã được nêu ở SRS interfaces; không đưa thành route dùng được chỉ vì file tồn tại.

## 7.2 State và API boundary

React Auth Context giữ profile, branch, can/canGlobal, refresh/logout. Profile có user.fields, grants, branches, roles, memberships, requiresPasswordChange. Mỗi workspace dùng local React state/effect; không thấy Redux/global query cache làm owner data. Mutation thành công thường tải lại phần dữ liệu theo component; không có cơ chế offline-first được chứng minh.

`api.ts` giữ token tại memory + sessionStorage key `hotelops.compact.session`; fetch `/api/v2/`, thêm Bearer, JSON.stringify hoặc FormData, nhận AbortSignal. Network error thành NETWORK_UNAVAILABLE; AbortError giữ nguyên. 401 ngoài login xóa session và phát compact:expired. ACTIVE_SHIFT_REQUIRED phát sự kiện để UI phản hồi. Lỗi business được ánh xạ tiếng Việt qua message/p0Errors; traceId còn có thể dùng khi điều tra.

Row/Resource là record động (nhiều any); Page<T> chỉ là kỳ vọng compile-time, không phải runtime schema validation. Action helper thêm rowVersion và crypto.randomUUID. Không bảo đảm UI tự retry giữ key hoặc tự merge khi stale; service là authority cuối. Evidence download dùng blob/objectURL và revoke riêng. [src: auth](../../frontend/src/compact/auth.tsx), [src: API](../../frontend/src/compact/api.ts).

## 7.3 Phân quyền UI và dữ liệu

Shell chọn trải nghiệm theo role hiện tại và branch, nhưng kiểm can/canGlobal/permission để hiển thị chức năng. Role presentation profile không thay quyền server. OWN không chỉ là lọc sidebar: service phải kiểm người tạo/người được giao/người nhận. Branch đổi phải reload workspace và realtime subscription; không coi ID trong hash là quyền truy cập resource. [src: shell](../../frontend/src/compact/app.tsx), [src: Auth Context](../../frontend/src/compact/auth.tsx), [src: Access backend](../../src/HotelOps.Api/Compact/Security/Access.cs).

## 7.4 Realtime và lỗi kết nối

Notification hook tạo SignalR LongPolling, accessTokenFactory lấy session, withCredentials false, reconnect 0/2/10/30 giây và retry start 15 giây. Subscribe theo branch; chống hiện popup lặp bằng eventId/seen IDs, reset bộ nhớ khi vượt 2000. REST unread count polling 30 giây vẫn tồn tại, read/ack phát event refresh. Cleanup clear timers, unsubscribe và stop connection. Không cam kết exactly-once hoặc trạng thái realtime thay thế snapshot REST. [src: notification-realtime](../../frontend/src/compact/notification-realtime.tsx).

## 7.5 Design/theme và khả năng dùng

UI Compact dùng CSS riêng (compact/task-ux và style nghiệp vụ), icon lucide, bảng/form/modal/popup, responsive và nội dung tiếng Việt. DESIGN Cacao còn mô tả shell/NavLink cũ: áp dụng chọn lọc theo Compact UX đã được chấp nhận, không thay shell hash để “khớp tài liệu”. Chuỗi ngày hiển thị vi-VN/browser local; timestamp thiếu offset được helper xử lý như UTC theo code. Không chứng minh locale switch, multi-currency, WCAG level hay danh sách browser đã nghiệm thu.

[src: compact.css](../../frontend/src/compact/compact.css), [src: task-ux.css](../../frontend/src/compact/task-ux.css), [src: api.ts](../../frontend/src/compact/api.ts), [DESIGN](../../DESIGN.md), [Compact UX](../ui/compact-ux.md).
