> REVERTED 2026-12-01: Người dùng đã hủy tính năng; code và tests đã hoàn tác. Nội dung bên dưới chỉ là lịch sử triển khai.

# Yêu cầu vật tư từ phòng — kết quả triển khai

## Hành vi
- MISSING mặc định mở Yêu cầu vật tư; tích nhiều vật tư, số lượng nguyên dương từng dòng, ghi chú tùy chọn.
- Danh mục từ inventory_items + item_lifecycle_profiles + đơn vị hợp lệ của chi nhánh, không giới hạn vào đồ cũ đã thay.
- Gửi batch tạo yêu cầu từng vật tư và thông báo kho cùng chi nhánh, chưa xuất kho.
- Kho xác nhận cấp đúng đủ yêu cầu, kiểm tra kho/ca/quyền/người duyệt độc lập. Ghi nguồn MATERIAL_REQUEST, ISSUE, stock movement và custody đồ tái sử dụng trong transaction chung.
- Gửi lặp cùng operation key trả kết quả đã có; khác key sau hoàn tất bị chặn bởi version/stage/posted document.
- Báo mất cũ giữ riêng. Không sửa schema/entities, không chạy thay đổi trên Production, không push/deploy.

## File
Frontend sửa: `frontend/src/compact/room-issue-report-form.tsx`, `room-issues.tsx`, `api.ts`; tests `frontend/tests/compact-reusable-incidents.test.mjs`, mới `room-material-request.test.mjs`.
Backend sửa trong `src/HotelOps.Api/Compact`: `Contracts/RoomIssueRequests.cs`; `Services/WorkService.RoomIssues.cs`, `WorkService.RoomIssueConfig.cs`, `WorkService.MissingItems.cs`, `WorkService.RoomIssueActions.cs`, `WorkService.ReusableIncidents.cs`, `RoomIssueQuantityRules.cs`. Mới: `Services/WorkService.RoomSupply.cs`, `DocumentService.RoomSupply.cs`; `tests/HotelOps.Compact.Tests/RoomSupplyRequestContractTests.cs`, `RoomSupplyRequestDatabaseTests.cs`.
Docs: `docs/ui/compact-ux.md`, kế hoạch `plans/261201-room-material-request/plan.md` và báo cáo này.

## Kiểm chứng đã hoàn thành
- dotnet build HotelOps.slnx --no-restore: Passed, 0 warning/error trên bản cuối.
- dotnet test HotelOps.slnx --no-restore: 328 Passed, 32 Skipped trong suite mặc định chưa bật các SQL fixture.
- npm run build: Passed, có 2 cảnh báo PURE annotation trong dependency SignalR.
- npm run test:compact:ci: 30 Passed.
- node --test tests/room-material-request.test.mjs tests/compact-reusable-incidents.test.mjs: 13 Passed.
- Prettier các file thay đổi: Passed.
- Independent review: đã sửa capability canConfirmSupply cho đủ quyền, ca, người duyệt độc lập. Simplifier rà hai file frontend, giữ nguyên.

## SQL integration đã hoàn thành
1 test SQL thực tế Passed (không skip) trên HotelOpsCompactWorkdayTestNormSql20261127: batch không giảm tồn, thông báo đúng chi nhánh, sai vai trò/số lượng/kho bị chặn, thiếu tồn khôi phục bằng savepoint, cấp REUSABLE và ASSET đúng một lần, retry không cấp lại, READY sang IN_USE, toàn bộ fixture rollback. Test gọi service thật; chưa kiểm tra nhiều client đồng thời hoặc riêng Atomic tự mở transaction.

## Demo
1. Nhân viên đang làm công việc phòng chọn Thiếu đồ vật > Yêu cầu vật tư.
2. Tích khăn mặt/khăn tắm/ấm trong danh mục, nhập số lượng và gửi. Quan sát yêu cầu từng vật tư; tồn kho chưa giảm.
3. Thủ kho cùng chi nhánh và trong ca mở thông báo, chọn kho, xác nhận cấp. Kiểm tra tồn giảm đúng số lượng và yêu cầu hoàn tất.
4. Gửi lại xác nhận không phát sinh xuất kho lần hai. Kho thiếu tồn không ghi cấp dở dang.
5. Kiểm tra Báo mất đồ đã thay/Tài sản trong phòng vẫn là luồng báo mất riêng.

## Giới hạn
Chưa chạy HTTP API end-to-end hoặc kiểm tra trình duyệt trực tiếp trên bản code mới. Các test frontend hiện kiểm tra handler/JSX và render, không phải thao tác trên website Production.


## Kiểm chứng sau hoàn tác (01/12/2026)
- Build Passed: 0 warnings/errors; backend tests 325 passed, 31 skipped; frontend reusable incidents 5 passed.
- Đã publish lại backend local và khởi động Development bằng launcher hiện có; health API OK, frontend HTTP 200; form không còn supplyItems, DLL publish khớp Release.
- Giữ nguyên thay đổi ngoài phạm vi; không commit/push/deploy hoặc thực hiện script sửa dữ liệu DB.

