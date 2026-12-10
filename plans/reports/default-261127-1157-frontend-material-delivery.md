# Frontend material delivery

Status: DONE_WITH_CONCERNS

Đã sửa đúng bốn file được giao, giữ các thay đổi có sẵn:
- frontend/src/compact/requests.tsx: nhãn bổ sung cả tiêu hao/tái sử dụng; cấp refill dùng nguyên requestedQuantity, không có ô sửa số lượng/zero/partial; tồn kho đã biết không đủ chặn xác nhận và hướng dẫn từ chối; giữ thông tin lịch sử cấp một phần; luồng nhận hàng cho kho giữ nguyên.
- frontend/src/compact/workday.tsx: kết thúc ghi giờ thực tế và giải thích hoàn trả sau 5 phút; hiển thị pendingReconciliations đúng dữ liệu backend; không thêm bước duyệt ngoài giờ.
- frontend/src/compact/shift-supply-balances.tsx: giữ các ca chờ hoàn trả trong danh sách kể cả khác ngày đang xem, nhãn chờ tự động hoàn trả.
- frontend/src/compact/p0-error-messages.ts: thông báo PREVIOUS_SUPPLIES_RETURN_PENDING, SUPPLY_RETURN_PENDING, REFILL_ALREADY_ISSUED.

Validation:
- TypeScript: Passed (tsc --noEmit -p frontend/tsconfig.json, exit 0).
- Syntax: Passed (transpileModule + node --check cả bốn module).
- git diff --check các file tracked thuộc phạm vi: Passed.
- Build bundle: Not Run, parent chạy build chung.
- Browser/API/database: Not Run. Không ghi database, không commit/push.

Concerns:
- Workday hiện có pendingReconciliations nhưng chưa có dueAt/returnDueAt trong response. Chỉ hiển thị nhãn và chính sách 5 phút; không suy diễn countdown từ endedAt. Parent có thể nối countdown khi bổ sung hợp đồng backend.
- SupplyAllocationDto.Items hiện chỉ là consumable StaffSupplyBalance; reusable không có trong response nên không tự tạo số dư reusable trên UI. Parent cần hợp đồng nếu muốn hiển thị tồn giữ reusable tại bảng theo ca.
- Backend RequestWorkflowService.Detail cần currentStock/receivedQuantity reusable chính xác như report backend supply lifecycle đã nêu; UI chỉ chặn thiếu khi currentStock là số, vẫn để backend xác minh cuối cùng.