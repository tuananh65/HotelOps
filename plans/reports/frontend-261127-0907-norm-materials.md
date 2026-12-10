# Frontend vật tư theo định mức
Status: DONE_WITH_CONCERNS

Đã bỏ materialReady, input usable và POST xác nhận thủ công. Bảng GET chỉ đọc hiển thị định mức/cần dùng/khả dụng/thiếu; giữ ảnh, lịch sử, inspection/rework. Phân biệt requiredQuantity của historical snapshot và preview mới để không hiển thị sai đã dùng bằng 0. Có liên kết bổ sung khi thiếu và khi complete trả STAFF_SUPPLIES_INSUFFICIENT.

Workday bỏ panel pendingReconciliations và copy cũ; thêm bảng cá nhân theo quyền STAFF_SUPPLY_VIEW với initialIssued+additionalIssued, used, returned, remaining và lịch sử ledger. Link refill chỉ cho allocation của active assignment chưa CLOSED. Requests/options refresh 30 giây/focus; đóng action modal không còn được API cho phép.

Files:
- frontend/src/compact/work.tsx
- frontend/src/compact/room-material-verification.tsx
- frontend/src/compact/room-material-verification.css
- frontend/src/compact/cleaning-completion-report.tsx
- frontend/src/compact/workday.tsx
- frontend/src/compact/shift-supply-balances.tsx (mới)
- frontend/src/compact/requests.tsx
- frontend/src/compact/p0-error-messages.ts
- frontend/tests/compact-material-verification.test.mjs
- frontend/tests/compact-no-manual-material-verification.test.mjs
- frontend/tests/compact-automatic-shifts.mjs

Validation:
- npm.cmd --prefix frontend run build PASSED; 2 warning PURE annotation từ dependency SignalR.
- test:compact PASSED 5/5; test:compact:ci PASSED 17/17.
- node --check các test scripts sửa: PASSED.
- API/SQL/browser live NOT RUN; parent cần kiểm tra clone/session hợp lệ, desktop/mobile.
- Không sửa backend/schema/docs sản phẩm, không start/stop process, không commit/push.

Concerns cần parent xử lý:
1. Backend report: partial legacy USE còn chặn SUPPLY_NORM_REMAINDER_SCHEMA_REQUIRED; UI có thông báo rõ. Legacy completed RESERVED còn giữ lại: không thể tuyên bố mọi ca cũ tự đóng.
2. UI bỏ pending reconciliation panel theo quyết định mới; số dư chưa đóng vẫn đọc được theo ngày của ca trong bảng.
3. Manual end còn EndBlocker/refill trong backend cũ. Parent cần bảo đảm manual end cũng đóng pending refill/hoàn trả đúng policy và copy mới.
4. ApiSupport chưa trả ApiException detail; lỗi complete thiếu vật tư chỉ có code, bảng GET cung cấp tên/cần/khả dụng/thiếu. Nếu cần chi tiết ngay lỗi complete, parent cần sửa contract.
5. compact-automatic-shifts.mjs đã đổi kỳ vọng không pending reconcile, chưa chạy live. compact-simplified-material-live.mjs chuyên POST phiếu thủ công đã lỗi thời, không chạy; cần thay scenario trên clone.
6. Parent cần xác minh lịch sử room-assessments không đổi theo cấu hình sau khi hoàn thành.
