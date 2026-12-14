# Tích hợp frontend với origin/main

Status: DONE_WITH_CONCERNS

## Kết quả

- Giải quyết dấu xung đột trong `frontend/src/compact/documents.tsx` và `requests.tsx`; giữ quyền cấp đồ dùng nhiều phòng của giám sát/OM trên main và hộp yêu cầu vật tư đã sửa ở local.
- Popup đầu ca tiếp tục dùng URL `#requests?tab=materials&kind=MATERIAL_REQUEST&create=1`, nhưng mở `PersonalMaterialRequest initial={true}` qua `PersonalMaterials`, đọc `requests/refill-options?initial=true` và gửi qua API bộ đầu ca trên main. Không quay lại giả định backend cũ từ chối cấp đầu ca.
- Chỉ xác nhận đã mở khi form đầu ca tải dữ liệu thành công. Giữ persistence theo user/branch/assignment, trường hợp workday trả chậm, mở lại cùng URL, lỗi options rồi thử lại. Form bổ sung giữa ca không làm mất nhắc đầu ca.
- Quyền nhắc đầu ca thống nhất với route mới: MR_VIEW, MR_CREATE, IR_CREATE; không mở luồng HK cho OM. Giữ phân loại nhắc kết ca theo vai trò ca đang làm.
- HK bấm chứng từ từ hộp thư vẫn mở `Documents` theo `id`, cho sửa/chuyển duyệt chứng từ của mình. Trang vật tư cá nhân vẫn là mặc định khi không có `id`. Giữ luồng thủ kho và dedup workflow.

## File đã sửa trong phần việc được giao

- `frontend/src/compact/documents.tsx`
- `frontend/src/compact/requests.tsx`
- `frontend/src/compact/shift-close.tsx`
- `frontend/src/compact/personal-overview.tsx`
- `frontend/src/compact/personal-material-request.tsx`
- `frontend/src/compact/personal-materials.tsx`
- `frontend/tests/compact-shift-reminders.test.mjs`

Không sửa backend, schema, `shift-reminders.ts`, `compact-material-inbox.test.mjs` hay `compact-post-integration.test.mjs`. Không stage/commit/push.

## Kiểm chứng

- `npm.cmd run typecheck`: Passed.
- `npm.cmd run build`: Passed, TypeScript + Vite. Hai cảnh báo Rollup về vị trí annotation PURE của dependency `@microsoft/signalr` trong `Utils.js` dòng 190 và 208; không phải lỗi build.
- `node --test tests/compact-shift-reminders.test.mjs tests/compact-material-inbox.test.mjs tests/compact-post-integration.test.mjs`: **40 passed, 0 failed**. Bao gồm kiểm thử main nguyên trạng và thêm hồi quy lỗi tải bộ đầu ca, bổ sung giữa ca không ẩn nhắc đầu ca, thiếu IR_CREATE/MR_CREATE.
- Không còn marker xung đột trong hai file được giao; `git diff --check` sạch lỗi whitespace. Git cảnh báo chuyển LF thành CRLF theo cấu hình hiện tại.
- Đã kiểm thử Edge headless thật với API intercepted; không gọi API ghi dữ liệu thực, không viết SQL Server. Backend/API/database thực thuộc phần parent kiểm chứng.
- Không khởi động dev server. Các phiên test/build đã hoàn tất; hai lượt kiểm thử cũ đang sửa fixture đã dừng bằng Ctrl+C.

## Điểm parent cần hoàn tất

- Sửa phần docs đang nói popup đầu ca mở form chứng từ generic: route giữ nguyên nhưng hiện mở form bộ đầu ca của main với IR_CREATE/MR_CREATE và API refill-options initial=true.
- Parent xử lý git index (hai file vẫn unmerged cho tới khi parent stage), review cuối, backend validation và push main theo yêu cầu người dùng.
- Windows sandbox gặp lỗi đăng nhập 1909; các lệnh kiểm chứng sau đó chạy bằng escalation được auto-review chấp thuận. Không có rejection chưa giải quyết.

Unresolved Qs: Không có quyết định sản phẩm còn thiếu trong phạm vi frontend.
