# Frontend — simplified material verification

Status: DONE_WITH_CONCERNS

Đã triển khai bảng 5 cột trong công việc CLEANING; chỉ UsableQuantity được nhập, mặc định trống, phân biệt số 0. Tự tính phần cần bổ sung; hiển thị tên, số cần, khả dụng và còn thiếu; dẫn đến #requests?create=CONSUMABLE_REFILL_REQUEST. Có tải lại khả dụng và tự làm mới khi cửa sổ lấy focus, giữ dữ liệu nhập khi API lỗi. Một nút xác nhận chung; khóa đồng bộ chống double-click, operationKey giữ nguyên khi retry, chỉ đổi khi sửa nội dung. Phiếu đã xác nhận và lịch sử cũ chỉ đọc. CLEANING chỉ mở hoàn thành sau xác nhận; REWORK hiển thị phiếu CLEANING liên quan ở chế độ lịch sử, không yêu cầu nhập lại. Giữ ảnh báo cáo, sự cố và lịch sử hiện có.

Files:
- frontend/src/compact/room-material-verification.tsx (new)
- frontend/src/compact/room-material-verification.css (new)
- frontend/src/compact/work.tsx
- frontend/src/compact/api.ts (only new error messages)
- frontend/tests/compact-material-verification.test.mjs (new)
- frontend/tests/compact-no-manual-material-verification.test.mjs (superseded removal assertion replaced)

Contract verified against backend RoomSupplyAssessmentContracts.cs and StaffSupplyService.Assessment.cs: GET/POST supplies/room-assessments/{workId}; GET itemName/integerOnly, NOT proposed name/wholeUnit. GET RowVersion is used for POST, which submits only operationKey,rowVersion,lines[{itemId,usableQuantity}]. Required and shortage fields may be null. Historical=true is described as previously recorded, not a new actual replenishment confirmation.

Validation: initial production build PASSED; 19 compact tests PASSED; node --check targeted test PASSED. Final build/tests rerun after alignment below. Existing SignalR Rollup PURE annotation warnings remain.

Concerns: browser/live API/database testing delegated to parent, not run here. No backend/schema/data edited. Current backend rejects above-standard quantities; frontend follows that contract. IntegerOnly=null allows whole counts but blocks fractional quantities pending approved unit policy. Legacy historical lines with unknown usable/required stay unknown. No fake default norm or quantity.
Final verification: production build PASSED; compact regression suite 19/19 PASSED. Corrected UTF-8 message writing after review; final typecheck below.
Final UTF-8 correction verification: tsc -b PASSED; node --check PASSED; compact tests 19/19 PASSED.
