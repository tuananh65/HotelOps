# Kết quả kiểm tra dọn phòng và giao diện theo vai trò

Ngày 24/12/2026 · HotelOps Compact · Nhánh `feature/BE2-room-material-request`

## Kết quả nghiệp vụ

- Khi lễ tân hoặc PMS trả phòng cần dọn, nhân viên đang trực đúng tầng nhận việc và thông báo có số phòng. Danh sách đang mở tải lại khi nhận sự kiện thông báo. Thiếu người trực có quyền xem và thực hiện thì phòng chờ giám sát điều phối.
- Quản trị hệ thống chọn **Cấu hình hệ thống → Nội dung cấu hình → Loại phòng**. Thời gian dọn có ba mức 20, 25 và 30 phút, mặc định 30 phút. Hệ thống dùng thời lượng này khi dự báo và giao việc. Giao lại việc đã có lịch giữ thời lượng đã lưu. Dữ liệu cấu hình nằm trong `reference_values.settings_json` theo chi nhánh và loại phòng.
- Lịch sử trong hộp thoại chi tiết chỉ hiện với quản lý vận hành thuộc phạm vi chi nhánh đang xem. Thay đổi ở lớp hiển thị. Các quyền đọc API và trang lịch sử chuyên biệt theo nghiệp vụ hiện hành.
- Bảng màu bao gồm 99 trạng thái. Kiểm thử trên trình duyệt so sánh màu nền đã hiển thị, màu giữa các màn hình và độ tương phản chữ. Trạng thái ngoài bảng lấy màu theo tên mã.

## Kiểm chứng

| Hạng mục | Kết quả |
| --- | --- |
| Backend Release | Build đạt, 0 lỗi và 0 cảnh báo. |
| Frontend | Build đạt. Rollup cảnh báo về hai chú thích trong thư viện SignalR. |
| Kiểm thử .NET | 539 đạt, 258 bỏ qua theo điều kiện môi trường, 0 lỗi. |
| SQL Server biệt lập | Chạy riêng 2 kiểm thử tích hợp lễ tân và PMS, cả hai đạt. Đã sao lưu, xác minh bản sao và hoàn tác dữ liệu thử. |
| Giao diện Compact | 190/190 đạt. Ba kịch bản trình duyệt riêng về phòng lễ tân, xác minh lô và chi tiết ca cá nhân đều đạt với API mô phỏng. |
| Kiểm tra thay đổi | Rà soát độc lập backend và giao diện. Kiểm tra khoảng trắng bằng git diff --check đạt. |

Kiểm thử SQL gọi trực tiếp dịch vụ, kiểm tra lưu và đọc 25 phút, từ chối 21 phút và phiên bản cũ, kiểm tra đúng một việc và thông báo tới nhân viên, việc xuất hiện trong danh sách chờ nhận và thông báo xuất hiện trong dữ liệu thời gian thực.

Chưa kiểm tra toàn tuyến qua HTTP và kết nối SignalR thật. Tiến trình API local cổng 5081 đang chạy bản cũ. Cần khởi động lại API để dùng bản mới. Các ca kiểm thử đồng thời cần môi trường SQL riêng của dự án.

## Tệp trong phạm vi thay đổi

### `frontend/src/compact/`

- [api.ts](../../frontend/src/compact/api.ts)
- [asset-replacement.tsx](../../frontend/src/compact/asset-replacement.tsx)
- [asset-tree.tsx](../../frontend/src/compact/asset-tree.tsx)
- [asset-types.tsx](../../frontend/src/compact/asset-types.tsx)
- [assets.tsx](../../frontend/src/compact/assets.tsx)
- [bf04-replenishment.tsx](../../frontend/src/compact/bf04-replenishment.tsx)
- [catalog-specs.ts](../../frontend/src/compact/catalog-specs.ts)
- [catalog.tsx](../../frontend/src/compact/catalog.tsx)
- [cleaning-dispatch-fields.tsx](../../frontend/src/compact/cleaning-dispatch-fields.tsx)
- [cleaning-dispatch.ts](../../frontend/src/compact/cleaning-dispatch.ts)
- [compact.css](../../frontend/src/compact/compact.css)
- [detail-history.ts](../../frontend/src/compact/detail-history.ts)
- [documents.tsx](../../frontend/src/compact/documents.tsx)
- [housekeeping-workspace.css](../../frontend/src/compact/housekeeping-workspace.css)
- [insights.tsx](../../frontend/src/compact/insights.tsx)
- [inventory-documents.tsx](../../frontend/src/compact/inventory-documents.tsx)
- [inventory-lifecycle.tsx](../../frontend/src/compact/inventory-lifecycle.tsx)
- [maintenance-overview.tsx](../../frontend/src/compact/maintenance-overview.tsx)
- [maintenance-plans.tsx](../../frontend/src/compact/maintenance-plans.tsx)
- [material-handovers.tsx](../../frontend/src/compact/material-handovers.tsx)
- [material-request-summary.tsx](../../frontend/src/compact/material-request-summary.tsx)
- [requests.css](../../frontend/src/compact/requests.css)
- [requests.tsx](../../frontend/src/compact/requests.tsx)
- [reusable-inventory.tsx](../../frontend/src/compact/reusable-inventory.tsx)
- [room-allocation.tsx](../../frontend/src/compact/room-allocation.tsx)
- [room-issues.tsx](../../frontend/src/compact/room-issues.tsx)
- [rooms.tsx](../../frontend/src/compact/rooms.tsx)
- [shift-status.css](../../frontend/src/compact/shift-status.css)
- [status-colors.ts](../../frontend/src/compact/status-colors.ts)
- [supply-configuration.tsx](../../frontend/src/compact/supply-configuration.tsx)
- [task-ux.css](../../frontend/src/compact/task-ux.css)
- [templates.tsx](../../frontend/src/compact/templates.tsx)
- [transfers.tsx](../../frontend/src/compact/transfers.tsx)
- [ui.tsx](../../frontend/src/compact/ui.tsx)
- [work-material-use.tsx](../../frontend/src/compact/work-material-use.tsx)
- [work.tsx](../../frontend/src/compact/work.tsx)
- [workday-settings.tsx](../../frontend/src/compact/workday-settings.tsx)
- [workday.tsx](../../frontend/src/compact/workday.tsx)

### `src/HotelOps.Api/Compact/`

- [Contracts/HousekeepingDispatch.cs](../../src/HotelOps.Api/Compact/Contracts/HousekeepingDispatch.cs)
- [Controllers/OperationsControllers.cs](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs)
- [Controllers/WorkspaceController.cs](../../src/HotelOps.Api/Compact/Controllers/WorkspaceController.cs)
- [Services/CatalogService.cs](../../src/HotelOps.Api/Compact/Services/CatalogService.cs)
- [Services/RoomCleaningTime.cs](../../src/HotelOps.Api/Compact/Services/RoomCleaningTime.cs)
- [Services/WorkService.DepartureCleaning.cs](../../src/HotelOps.Api/Compact/Services/WorkService.DepartureCleaning.cs)
- [Services/WorkService.Dispatch.cs](../../src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs)
- [Services/WorkService.PaperInspection.cs](../../src/HotelOps.Api/Compact/Services/WorkService.PaperInspection.cs)
- [Services/WorkService.cs](../../src/HotelOps.Api/Compact/Services/WorkService.cs)

### `tests/HotelOps.Compact.Tests/`

- [CycleDatabaseTests.cs](../../tests/HotelOps.Compact.Tests/CycleDatabaseTests.cs)
- [DepartureCleaningTests.cs](../../tests/HotelOps.Compact.Tests/DepartureCleaningTests.cs)
- [HousekeepingDispatchDatabaseTests.cs](../../tests/HotelOps.Compact.Tests/HousekeepingDispatchDatabaseTests.cs)
- [HousekeepingDispatchFixture.cs](../../tests/HotelOps.Compact.Tests/HousekeepingDispatchFixture.cs)
- [HousekeepingDispatchReviewTests.cs](../../tests/HotelOps.Compact.Tests/HousekeepingDispatchReviewTests.cs)
- [HousekeepingDispatchSupportTests.cs](../../tests/HotelOps.Compact.Tests/HousekeepingDispatchSupportTests.cs)
- [V3IntegrationTests.cs](../../tests/HotelOps.Compact.Tests/V3IntegrationTests.cs)
- [V3PersonalMaterialTests.cs](../../tests/HotelOps.Compact.Tests/V3PersonalMaterialTests.cs)

### `frontend/tests/`

- [asset-replacement-flow.test.mjs](../../frontend/tests/asset-replacement-flow.test.mjs)
- [compact-housekeeping-dispatch.test.mjs](../../frontend/tests/compact-housekeeping-dispatch.test.mjs)
- [compact-operations-ui.test.mjs](../../frontend/tests/compact-operations-ui.test.mjs)
- [compact-reception-rooms.mjs](../../frontend/tests/compact-reception-rooms.mjs)
- [compact-reusable-incidents.test.mjs](../../frontend/tests/compact-reusable-incidents.test.mjs)
- [compact-shift-expiry.mjs](../../frontend/tests/compact-shift-expiry.mjs)
- [compact-status-colors.test.mjs](../../frontend/tests/compact-status-colors.test.mjs)
- [compact-workday-manager-target.test.mjs](../../frontend/tests/compact-workday-manager-target.test.mjs)
- [stock-verification-popup.mjs](../../frontend/tests/stock-verification-popup.mjs)

### `docs/ui/`

- [compact-ux.md](../../docs/ui/compact-ux.md)

### `plans/261224-0004-room-cleaning-ux/`

- [plan.md](../../plans/261224-0004-room-cleaning-ux/plan.md)
