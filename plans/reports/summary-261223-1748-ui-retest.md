# HotelOps · Tổng kết sửa lỗi ngày 23/12/2026

[Đối chiếu từng mục trong 36 vấn đề và 12 lỗi phát sinh](progress-261223-1748-ui-retest.md)

## Thay đổi theo vai trò

- **Nhân viên và giám sát buồng phòng** xem việc theo hạn, đánh dấu hạng mục làm lại, nhận thông báo khi phòng vừa được giao. Nhân viên có thể sửa số thực nhận mà vẫn giữ dữ liệu đã nhập.
- **Thủ kho** thấy tồn khả dụng theo quyền, ghi sổ trong chi tiết, nhập hạn dùng từng dòng, xem tổng chênh lệch trước chốt và xác nhận nhiều dòng trả sau khi đếm lại.
- **Quản lý vận hành** thấy ca chồng giờ, tên ca trùng và phiếu vật tư quá hạn bốn giờ. Đánh dấu tài sản phòng hỏng tự chuyển sự cố đến giám sát và chặn phòng. Khi lắp thiết bị mua mới, quản lý ghi nhà cung cấp, giá và mã chứng từ.
- **Bảo trì và lễ tân** theo dõi ưu tiên, hạn và kết quả xử lý. Quy tắc chặn bán bao gồm mọi mức sự cố và cả dữ liệu tài sản hỏng cũ.
- **Các vai trò dùng chung** có nhãn dễ đọc, thông báo sự cố được gộp, vùng chạm lớn hơn và khôi phục nháp yêu cầu thông thường trong cùng phiên.

## Kết quả kiểm chứng

| Kiểm tra | Kết quả |
|---|---|
| Build .NET Release | Đạt, 0 lỗi và 0 cảnh báo. Dùng Release vì tiến trình API local đang giữ bản Debug. |
| Kiểm thử .NET mặc định | 539 đạt, 0 lỗi, 256 bỏ qua do điều kiện chạy của từng bộ. |
| Kiểm thử bổ sung | 16/16 đạt gồm 13 ca SQL Server và 3 ca kiểm tra quy tắc, nội dung và dịch truy vấn. Thêm 1/1 ca SQL về danh sách nhân viên trên bản dữ liệu riêng. |
| Build frontend | Đạt sau khi sửa kiểu dữ liệu danh sách kiểm kê. Rollup cảnh báo hai chú thích trong thư viện SignalR. |
| Toàn bộ frontend | Lượt chạy trong khi sửa ghi nhận 3.979 đạt, 4 lỗi, 1 bỏ qua trên 3.984 ca. Hai lỗi con hộp thư, nhóm cha và một lần hết thời gian chờ cây khách sạn. |
| Chạy lại các nhóm liên quan | 103/103 đạt, gồm hộp thư sau khi sửa bộ chọn trạng thái. Cây khách sạn đạt 14/14 khi chạy riêng. Nhóm ca và nhắc ca đạt 16/16. Bốn tình huống giao diện cũ trong báo cáo đã đạt khi chạy theo tên. Các bộ có thể trùng ca. |
| Kiểm tra thay đổi | git diff --check đạt. Báo cáo gốc ghi 887 tệp cần định dạng. Chưa chạy lại kiểm tra định dạng toàn kho. |

Khi chạy lần đầu, ba ca thay mới thất bại do thông báo thiếu nội dung cần kiểm tra lại phòng. Đã khôi phục nội dung kèm người thực hiện và chạy lại thành công. Ca kiểm tra nhân sự cũ đã được chạy lại trên đúng bản dữ liệu mà bộ kiểm thử yêu cầu.

## API, dữ liệu và giới hạn

- Kiểm thử SQL dùng giao dịch hoàn tác trên HotelOpsCompactV3Test202612190304 và kiểm tra danh sách ứng viên trên HotelOpsCompactDispatchTest202612062008. Bản thử chính đã được sao lưu và kiểm tra bằng RESTORE VERIFYONLY. Schema, quyền và dữ liệu vận hành được giữ nguyên.
- Đã kiểm tra ở tầng dịch vụ với SQL thật các trường hợp phòng hỏng cũ, báo hỏng lặp, đăng ký hàng loạt, khôi phục khóa bị thiếu, nghiệm thu, thay mới, che thông tin mua theo quyền, lịch chồng, hạn dùng, trả vật tư theo lô và mốc nhắc quản lý. Kiểm thử trình duyệt dùng dữ liệu API mô phỏng. Chưa kiểm thử HTTP từ đăng nhập tới hết từng luồng.
- Khi Compact:WorkerEnabled được bật, tiến trình nền quét theo chu kỳ khoảng 30 giây. Phiếu đủ bốn giờ được đưa vào lượt quét tiếp theo. Kiểm thử điều khiển đồng hồ và gọi hàm quét trực tiếp, kiểm tra cả trước hạn, đúng hạn và lượt lặp.
- Quyền duyệt điều chỉnh giảm và xử lý thiếu người theo quyết định đã chốt. Chi nhánh thiếu người đủ quyền vẫn cần bố trí người duyệt. Đồ vải cần người nhận đủ điều kiện. Chưa tái hiện đầy đủ ca đêm vắng thủ kho, hết ứng viên điều phối, ảnh của kỹ thuật viên qua HTTP và tự kết ca theo thời gian thực.
- Dữ liệu lịch sử như việc phối hợp cũ, ca trùng tên và số phiếu giao ghi trong ghi chú cần được đối soát theo từng hồ sơ. Bản sửa được lưu ở nhánh làm việc local.

## Tệp tạo hoặc sửa

- [docs/ui/compact-ux.md](../../docs/ui/compact-ux.md)
- [frontend/src/compact/alert-popup.css](../../frontend/src/compact/alert-popup.css)
- [frontend/src/compact/api.ts](../../frontend/src/compact/api.ts)
- [frontend/src/compact/asset-replacement.tsx](../../frontend/src/compact/asset-replacement.tsx)
- [frontend/src/compact/assets.tsx](../../frontend/src/compact/assets.tsx)
- [frontend/src/compact/attendance-summary.tsx](../../frontend/src/compact/attendance-summary.tsx)
- [frontend/src/compact/auth.tsx](../../frontend/src/compact/auth.tsx)
- [frontend/src/compact/cleaning-completion-report.tsx](../../frontend/src/compact/cleaning-completion-report.tsx)
- [frontend/src/compact/cleaning-dispatch-fields.tsx](../../frontend/src/compact/cleaning-dispatch-fields.tsx)
- [frontend/src/compact/cleaning-dispatch.ts](../../frontend/src/compact/cleaning-dispatch.ts)
- [frontend/src/compact/cleaning-material-checklist.tsx](../../frontend/src/compact/cleaning-material-checklist.tsx)
- [frontend/src/compact/cleaning-queue.tsx](../../frontend/src/compact/cleaning-queue.tsx)
- [frontend/src/compact/dashboard-colors.css](../../frontend/src/compact/dashboard-colors.css)
- [frontend/src/compact/form-validation.ts](../../frontend/src/compact/form-validation.ts)
- [frontend/src/compact/housekeeping-history.tsx](../../frontend/src/compact/housekeeping-history.tsx)
- [frontend/src/compact/inventory-dashboard.tsx](../../frontend/src/compact/inventory-dashboard.tsx)
- [frontend/src/compact/inventory-document-form.tsx](../../frontend/src/compact/inventory-document-form.tsx)
- [frontend/src/compact/inventory-documents.tsx](../../frontend/src/compact/inventory-documents.tsx)
- [frontend/src/compact/maintenance-overview.tsx](../../frontend/src/compact/maintenance-overview.tsx)
- [frontend/src/compact/maintenance-workspace.tsx](../../frontend/src/compact/maintenance-workspace.tsx)
- [frontend/src/compact/material-handovers.tsx](../../frontend/src/compact/material-handovers.tsx)
- [frontend/src/compact/material-request-inbox.ts](../../frontend/src/compact/material-request-inbox.ts)
- [frontend/src/compact/material-request-summary.tsx](../../frontend/src/compact/material-request-summary.tsx)
- [frontend/src/compact/operations-metrics.tsx](../../frontend/src/compact/operations-metrics.tsx)
- [frontend/src/compact/ordinary-request-draft.ts](../../frontend/src/compact/ordinary-request-draft.ts) · mới
- [frontend/src/compact/p0-error-messages.ts](../../frontend/src/compact/p0-error-messages.ts)
- [frontend/src/compact/paper-inspection.tsx](../../frontend/src/compact/paper-inspection.tsx)
- [frontend/src/compact/personal-material-request.tsx](../../frontend/src/compact/personal-material-request.tsx)
- [frontend/src/compact/receipt-material-picker.tsx](../../frontend/src/compact/receipt-material-picker.tsx)
- [frontend/src/compact/request-recipient-fields.tsx](../../frontend/src/compact/request-recipient-fields.tsx)
- [frontend/src/compact/requests.tsx](../../frontend/src/compact/requests.tsx)
- [frontend/src/compact/room-issue-report-form.tsx](../../frontend/src/compact/room-issue-report-form.tsx)
- [frontend/src/compact/room-issues.tsx](../../frontend/src/compact/room-issues.tsx)
- [frontend/src/compact/shift-close.tsx](../../frontend/src/compact/shift-close.tsx)
- [frontend/src/compact/shift-command-guard.tsx](../../frontend/src/compact/shift-command-guard.tsx)
- [frontend/src/compact/shift-supply-balances.tsx](../../frontend/src/compact/shift-supply-balances.tsx)
- [frontend/src/compact/stocktake-items.tsx](../../frontend/src/compact/stocktake-items.tsx)
- [frontend/src/compact/work.tsx](../../frontend/src/compact/work.tsx)
- [frontend/src/compact/workday-assignment.tsx](../../frontend/src/compact/workday-assignment.tsx)
- [frontend/src/compact/workday-scheduling.ts](../../frontend/src/compact/workday-scheduling.ts)
- [frontend/src/compact/workday-settings.tsx](../../frontend/src/compact/workday-settings.tsx)
- [frontend/src/compact/workday.css](../../frontend/src/compact/workday.css)
- [frontend/src/compact/workday.tsx](../../frontend/src/compact/workday.tsx)
- [frontend/tests/asset-replacement-flow.test.mjs](../../frontend/tests/asset-replacement-flow.test.mjs)
- [frontend/tests/compact-hk15-materials.test.mjs](../../frontend/tests/compact-hk15-materials.test.mjs)
- [frontend/tests/compact-material-inbox.test.mjs](../../frontend/tests/compact-material-inbox.test.mjs)
- [frontend/tests/compact-material-verification.test.mjs](../../frontend/tests/compact-material-verification.test.mjs)
- [frontend/tests/compact-operations-ui.test.mjs](../../frontend/tests/compact-operations-ui.test.mjs)
- [frontend/tests/compact-ordinary-request-draft.test.mjs](../../frontend/tests/compact-ordinary-request-draft.test.mjs) · mới
- [frontend/tests/compact-post-integration.test.mjs](../../frontend/tests/compact-post-integration.test.mjs)
- [frontend/tests/compact-reusable-incidents.test.mjs](../../frontend/tests/compact-reusable-incidents.test.mjs)
- [frontend/tests/compact-shift-access-browser.test.mjs](../../frontend/tests/compact-shift-access-browser.test.mjs)
- [frontend/tests/compact-v3-round02-materials.test.mjs](../../frontend/tests/compact-v3-round02-materials.test.mjs)
- [frontend/tests/compact-v3-round02-room.test.mjs](../../frontend/tests/compact-v3-round02-room.test.mjs)
- [frontend/tests/forgot-password.test.mjs](../../frontend/tests/forgot-password.test.mjs)
- [frontend/tests/hotel-router-integration.test.mjs](../../frontend/tests/hotel-router-integration.test.mjs)
- [frontend/tests/shift-planning-vietnamese.test.mjs](../../frontend/tests/shift-planning-vietnamese.test.mjs)
- [frontend/tests/workday-router.test.mjs](../../frontend/tests/workday-router.test.mjs)
- [plans/261223-1723-ui-retest/plan.md](../../plans/261223-1723-ui-retest/plan.md) · mới
- [plans/reports/progress-261223-1748-ui-retest.md](../../plans/reports/progress-261223-1748-ui-retest.md) · mới
- [plans/reports/summary-261223-1748-ui-retest.md](../../plans/reports/summary-261223-1748-ui-retest.md) · mới
- [src/HotelOps.Api/Compact/Contracts/Common.cs](../../src/HotelOps.Api/Compact/Contracts/Common.cs)
- [src/HotelOps.Api/Compact/Contracts/ReplacementContracts.cs](../../src/HotelOps.Api/Compact/Contracts/ReplacementContracts.cs)
- [src/HotelOps.Api/Compact/Contracts/RoomIssueRequests.cs](../../src/HotelOps.Api/Compact/Contracts/RoomIssueRequests.cs)
- [src/HotelOps.Api/Compact/Contracts/WorkdayRequests.cs](../../src/HotelOps.Api/Compact/Contracts/WorkdayRequests.cs)
- [src/HotelOps.Api/Compact/Services/AssetService.AutomaticRegistration.cs](../../src/HotelOps.Api/Compact/Services/AssetService.AutomaticRegistration.cs)
- [src/HotelOps.Api/Compact/Services/AssetService.Registration.cs](../../src/HotelOps.Api/Compact/Services/AssetService.Registration.cs)
- [src/HotelOps.Api/Compact/Services/AssetService.cs](../../src/HotelOps.Api/Compact/Services/AssetService.cs)
- [src/HotelOps.Api/Compact/Services/DocumentService.Inventory.cs](../../src/HotelOps.Api/Compact/Services/DocumentService.Inventory.cs)
- [src/HotelOps.Api/Compact/Services/DocumentService.LinenSupply.cs](../../src/HotelOps.Api/Compact/Services/DocumentService.LinenSupply.cs)
- [src/HotelOps.Api/Compact/Services/DocumentService.cs](../../src/HotelOps.Api/Compact/Services/DocumentService.cs)
- [src/HotelOps.Api/Compact/Services/InsightService.Housekeeping.cs](../../src/HotelOps.Api/Compact/Services/InsightService.Housekeeping.cs)
- [src/HotelOps.Api/Compact/Services/InsightService.Maintenance.cs](../../src/HotelOps.Api/Compact/Services/InsightService.Maintenance.cs)
- [src/HotelOps.Api/Compact/Services/InsightService.Owner.cs](../../src/HotelOps.Api/Compact/Services/InsightService.Owner.cs)
- [src/HotelOps.Api/Compact/Services/InsightService.cs](../../src/HotelOps.Api/Compact/Services/InsightService.cs)
- [src/HotelOps.Api/Compact/Services/MaterialApprovalDeadline.cs](../../src/HotelOps.Api/Compact/Services/MaterialApprovalDeadline.cs) · mới
- [src/HotelOps.Api/Compact/Services/NotificationService.cs](../../src/HotelOps.Api/Compact/Services/NotificationService.cs)
- [src/HotelOps.Api/Compact/Services/NotificationText.cs](../../src/HotelOps.Api/Compact/Services/NotificationText.cs)
- [src/HotelOps.Api/Compact/Services/OperationsWorker.cs](../../src/HotelOps.Api/Compact/Services/OperationsWorker.cs)
- [src/HotelOps.Api/Compact/Services/RequestWorkflowService.Domain.cs](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Domain.cs)
- [src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs)
- [src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs)
- [src/HotelOps.Api/Compact/Services/RoomReadinessService.cs](../../src/HotelOps.Api/Compact/Services/RoomReadinessService.cs)
- [src/HotelOps.Api/Compact/Services/RoomService.OperationalDetail.cs](../../src/HotelOps.Api/Compact/Services/RoomService.OperationalDetail.cs)
- [src/HotelOps.Api/Compact/Services/RoomService.Pms.cs](../../src/HotelOps.Api/Compact/Services/RoomService.Pms.cs)
- [src/HotelOps.Api/Compact/Services/RoomService.cs](../../src/HotelOps.Api/Compact/Services/RoomService.cs)
- [src/HotelOps.Api/Compact/Services/StaffSupplyService.ManualReturn.cs](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.ManualReturn.cs)
- [src/HotelOps.Api/Compact/Services/StaffSupplyService.Receipt.cs](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Receipt.cs)
- [src/HotelOps.Api/Compact/Services/StockBatchAccounting.cs](../../src/HotelOps.Api/Compact/Services/StockBatchAccounting.cs)
- [src/HotelOps.Api/Compact/Services/WorkRules.cs](../../src/HotelOps.Api/Compact/Services/WorkRules.cs)
- [src/HotelOps.Api/Compact/Services/WorkService.MaintenanceInbox.cs](../../src/HotelOps.Api/Compact/Services/WorkService.MaintenanceInbox.cs)
- [src/HotelOps.Api/Compact/Services/WorkService.Replacement.cs](../../src/HotelOps.Api/Compact/Services/WorkService.Replacement.cs)
- [src/HotelOps.Api/Compact/Services/WorkService.ReplacementFollowup.cs](../../src/HotelOps.Api/Compact/Services/WorkService.ReplacementFollowup.cs)
- [src/HotelOps.Api/Compact/Services/WorkService.ReplacementInstallation.cs](../../src/HotelOps.Api/Compact/Services/WorkService.ReplacementInstallation.cs)
- [src/HotelOps.Api/Compact/Services/WorkService.RoomIssueActions.cs](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssueActions.cs)
- [src/HotelOps.Api/Compact/Services/WorkService.RoomIssues.cs](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssues.cs)
- [src/HotelOps.Api/Compact/Services/WorkService.cs](../../src/HotelOps.Api/Compact/Services/WorkService.cs)
- [src/HotelOps.Api/Compact/Services/WorkdayService.Overlap.cs](../../src/HotelOps.Api/Compact/Services/WorkdayService.Overlap.cs)
- [src/HotelOps.Api/Compact/Services/WorkdayService.Scheduling.cs](../../src/HotelOps.Api/Compact/Services/WorkdayService.Scheduling.cs)
- [tests/HotelOps.Compact.Tests/MissingAssetClosureTests.cs](../../tests/HotelOps.Compact.Tests/MissingAssetClosureTests.cs)
- [tests/HotelOps.Compact.Tests/Note2511MaintenanceDatabaseTests.cs](../../tests/HotelOps.Compact.Tests/Note2511MaintenanceDatabaseTests.cs)
- [tests/HotelOps.Compact.Tests/OperationsReminderTests.cs](../../tests/HotelOps.Compact.Tests/OperationsReminderTests.cs) · mới
- [tests/HotelOps.Compact.Tests/RoomMetricsAndChecklistTests.cs](../../tests/HotelOps.Compact.Tests/RoomMetricsAndChecklistTests.cs)
- [tests/HotelOps.Compact.Tests/V3AssetRegistrationTests.cs](../../tests/HotelOps.Compact.Tests/V3AssetRegistrationTests.cs)
- [tests/HotelOps.Compact.Tests/V3FaultyAssetRegistrationTests.cs](../../tests/HotelOps.Compact.Tests/V3FaultyAssetRegistrationTests.cs) · mới
- [tests/HotelOps.Compact.Tests/V3IntegrationTests.cs](../../tests/HotelOps.Compact.Tests/V3IntegrationTests.cs)
- [tests/HotelOps.Compact.Tests/V3MaintenanceResumedTests.cs](../../tests/HotelOps.Compact.Tests/V3MaintenanceResumedTests.cs)
- [tests/HotelOps.Compact.Tests/V3ReceiptBatchIntegrityTests.cs](../../tests/HotelOps.Compact.Tests/V3ReceiptBatchIntegrityTests.cs)
- [tests/HotelOps.Compact.Tests/WorkdayConflictTests.cs](../../tests/HotelOps.Compact.Tests/WorkdayConflictTests.cs) · mới
