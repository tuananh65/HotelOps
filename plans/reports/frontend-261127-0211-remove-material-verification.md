# Frontend: bỏ kiểm vật tư thủ công — 27/11/2026

Status: DONE_WITH_CONCERNS

## Đã thực hiện
- Bỏ import và render RoomSupplyAssessment trong work.tsx. Công việc CLEANING cũ chưa có suppliesConsumed cũng không mở form kiểm đếm; REWORK tiếp tục không có form này.
- Giữ thông báo tiêu hao khi có dữ liệu, photo completion, ghi chú tùy chọn, lịch sử ảnh, report incident, ReusableInventory và các luồng cấp đầu ca/refill/hoàn trả.
- Xóa component room-supply-assessment.tsx cùng DTO cục bộ Line/Values, validation số lượng, operationKey và các GET/POST riêng của form.
- Xóa bốn ánh xạ lỗi chỉ phục vụ kiểm đếm: ASSESSMENT_QUANTITIES_REQUIRED, ASSESSMENT_COUNTS_MISMATCH, REFILL_EXCEEDS_MISSING_QUANTITY, ROOM_SUPPLIES_NOT_REPLENISHED. Giữ STAFF_SUPPLIES_INSUFFICIENT hướng dẫn refill tại Start.
- Không sửa generic message/API handler để che lỗi backend. ROOM_SUPPLY_ASSESSMENT_REQUIRED vẫn giữ vì RoomIssueQuantityRules còn sử dụng; backend owner phải xử lý dependency này.

## Consumer API chính xác
1. GET supplies/room-assessments/{workId}: useQuery trong RoomSupplyAssessment (đã xóa).
2. POST supplies/room-assessments/{workId}: onSubmit trong RoomSupplyAssessment (đã xóa).
3. GET/POST cùng endpoint trong frontend/tests/compact-cleaning-bf03.mjs: thay bước tự điền xác nhận cũ bằng assertion không có form, giữ test hoàn thành ảnh phía sau.
4. Các route mock trong cleaning-assessment-browser.mjs và scenario assessment của note-25-11-browser.mjs: đã xóa cùng import harness tương ứng.
Không có DTO/API client riêng trong api.ts cho endpoint này; chưa sửa api.ts.

## File thay đổi trong lượt này
- Sửa frontend/src/compact/work.tsx.
- Sửa frontend/src/compact/p0-error-messages.ts.
- Xóa frontend/src/compact/room-supply-assessment.tsx.
- Xóa frontend/tests/cleaning-assessment-browser.mjs và cleaning-assessment-harness.html (chỉ kiểm tra chức năng đã bỏ).
- Sửa frontend/tests/note-25-11-browser.mjs và note-25-11-harness.html (chỉ bỏ scenario/import assessment).
- Sửa frontend/tests/compact-cleaning-bf03.mjs (một bước legacy; giữ phần còn lại).
- Thêm frontend/tests/compact-no-manual-material-verification.test.mjs.

## Kiểm chứng
- Compact tests: Passed, 13/13 (npm.cmd run test:compact:ci).
- node --check: Passed cho test regression mới, note-25-11-browser.mjs và compact-cleaning-bf03.mjs.
- git diff --check các file tracked trong phạm vi: Passed.
- Build: Passed (npm.cmd run build, tsc -b và vite build). Có 2 cảnh báo Rollup về vị trí annotation PURE trong dependency @microsoft/signalr; không có lỗi build.
- Browser/API/database: Not Run trong module này; agent chính kiểm chứng end-to-end backend. Không thay schema/data/backend.
- Lần build/test đầu phát hiện JSX thay thế chưa khớp encoding; đã sửa đúng nhánh và compact tests chạy lại đạt, không bỏ hoặc nới assertion.

## Điểm cần agent chính kiểm tra
- Backend còn phát lỗi legacy trong StaffSupplyService.Reservations và RoomIssueQuantityRules tại thời điểm audit; gỡ UI không đủ để hoàn thành yêu cầu tổng thể.
- CleaningSupplyReconciliation và endpoint work/{id}/reconcile-supplies vẫn được giữ: đây là công cụ cấp/giữ chỗ đối soát với lý do, không phải nhập số lượng xác nhận phòng. Agent chính cần đánh giá còn phù hợp với chính sách legacy mới không.
- Các CSS .supply-assessment-group còn trong compact.css; ngoài quyền sở hữu source được giao. Có thể xóa sau khi owner xác nhận.
- Browser scenario không liên quan trong note-25-11 vẫn giữ, chưa chạy browser suite vì cần server/fixture.
- Không commit/push/deploy; bảo toàn các thay đổi có sẵn trong workspace.

