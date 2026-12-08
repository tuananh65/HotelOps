# Frontend — chu kỳ 3 ca buồng phòng

## Phạm vi đã triển khai

- Thêm nút và dialog **Thiết lập 3 ca buồng phòng** trong cấu hình ca, giữ gate `SHIFT_MANAGE` và chi nhánh hiện tại. Bộ phận/đối tượng lấy từ cấu hình và liên kết thực; không hard-code ID.
- Ba khung giờ cố định `(0,540)`, `(480,1020)`, `(960,1500)`, tên và sức chứa chỉnh được. Giải thích ba lần giao ca 60 phút, bàn giao cuối ca 10 phút riêng, chỉ là mẫu ca và không tự phân người. Giữ cảnh báo 8 giờ/ngày, 40 giờ/tuần.
- Gửi một `POST /api/v2/workday/housekeeping-cycle` với đúng `branchId`, `departmentId`, `roleId`, `shifts`, **toàn bộ** `existingShifts` đang active trong đúng audience và `operationKey`. Hiển thị số/danh sách mẫu sẽ thay; không gửi phân công nhân viên.
- Retry cùng nội dung giữ mã thao tác; sửa payload đổi mã; tải lại cấu hình sau xung đột cập nhật rowVersion. Lỗi giữ dialog và dữ liệu nhập. Không refresh roster sau lỗi hoặc ghi từng ca riêng trong luồng bộ ba.
- Có thông báo tiếng Việt cho `HOUSEKEEPING_CYCLE_INVALID`, `HOUSEKEEPING_CYCLE_CHANGED`, `HOUSEKEEPING_CYCLE_REQUIRED`, `SHIFT_HAS_OPEN_ASSIGNMENTS`.
- Dùng formatter chung: `1500` → `01:00 (ngày hôm sau)`, giữ `1440` → `24:00`. Picker giờ kết thúc có lựa chọn ngày hôm sau; form chặn duration không dương hoặc >24 giờ.
- Tính ca kế tiếp theo modulo 1440: `1500 - 60` vòng về `00:00`. Ngày lịch và payload phân công giữ ngày bắt đầu ca.
- Danh sách cá nhân thêm ca qua đêm từ ngày trước nếu API trả assignment và mẫu tương ứng; ghi rõ ca bắt đầu ngày trước. Không thêm nút bắt đầu ca hay mở phân ca hồi tố.

## Files

- Sửa `frontend/src/compact/workday-scheduling.ts`.
- Sửa `frontend/src/compact/workday-floor-pairs.ts`.
- Sửa `frontend/src/compact/workday.tsx`.
- Sửa `frontend/src/compact/shift-time-picker.tsx`.
- Sửa `frontend/src/compact/workday-settings.tsx`.
- Sửa `frontend/src/compact/workday-assignment.tsx`.
- Tạo `frontend/src/compact/workday-housekeeping-cycle.tsx`.
- Tạo `frontend/tests/compact-workday-cycle.test.mjs`.

## Kiểm chứng

- `node --check tests/compact-workday-cycle.test.mjs`: **Passed**.
- `node --test tests/compact-workday-cycle.test.mjs`: **Passed**, 1 browser test với assertions formatter, picker 1500/1440, qua năm mới, successor vòng, payload nguyên tử và actual IDs/versions, phạm vi audience, hủy không ghi, open assignments conflict, stale config reload/retry, chặn >24h, ca riêng overnight và gate quyền. Chạy Edge headless với fixture API; không ghi DB.
- `compact-workday-floor-pairs.test.mjs`: **Passed 5/5**, gồm rendered scheduling và khóa mẫu có lịch sử (đã chạy cùng lượt đầu của test mới).
- Prettier check tất cả 8 file source/test: **Passed**.
- `git diff --check` các file tracked sửa trong phạm vi: không phát hiện whitespace error; Git báo thông tin LF→CRLF.
- `npm.cmd run build` (`tsc -b && vite build`): **Passed**, 1756 modules. Có 2 cảnh báo Rollup về vị trí annotation `/*#__PURE__*/` trong dependency `@microsoft/signalr/dist/esm/Utils.js` (190, 208); không có TypeScript/build error.

Lần chạy đầu test mới lỗi selector nhãn form; đã sửa selector theo `name` và chạy lại đạt. Sandbox chặn Prettier ghi file (`EPERM`) và làm một lượt build/test treo; đã dừng đúng tiến trình do tác vụ tạo và chạy lại theo cơ chế escalation. PowerShell chặn npm.ps1/npx.ps1 nên dùng npm.cmd/npx.cmd. Không thay execution policy.

## Giới hạn

- Chưa xác minh API thật/SQL Server; controller phụ trách tích hợp backend, DB và smoke test thật. Browser test dùng fixture chỉ để kiểm tra frontend.
- Không sửa backend/SQL/shared infrastructure hoặc dữ liệu đang hoạt động; không commit/push/deploy.
- Không khẳng định mẫu phủ 24h đồng nghĩa có người trực. Giao diện không tự gán nhân viên.
- Không đổi docs UX thường trực trong module được giao; controller cập nhật owning docs nếu cần.

Status: DONE_WITH_CONCERNS
Summary: Đã hoàn tất frontend chu kỳ 3 ca và xử lý overnight; browser tests, syntax, formatting và build đạt.
Concerns/Blockers: Chưa có kiểm chứng API/DB thật.
