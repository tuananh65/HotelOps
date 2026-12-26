# Phân tầng và nghiệm thu sửa chữa phòng

Phạm vi gồm lịch làm việc của nhân viên bảo trì, sự cố kỹ thuật phòng, ảnh hoàn thành và xác nhận của trưởng bảo trì. Giữ luồng xử lý thiếu đồ, đồ tái sử dụng, mua thay thế và các điều kiện chặn bán độc lập.

- [x] Đối chiếu quyền, lịch, ràng buộc SQL, dịch vụ Compact và giao diện.
- [x] Chốt ngày 26/12 với người dùng. Dùng cặp tầng như buồng phòng theo ca, trưởng đội duyệt cuối và kiểm tra vệ sinh độc lập.
- [x] Lưu cặp tầng theo ca bảo trì, kiểm tra trùng riêng theo vai trò và giữ lịch đã có.
- [x] Khi giám sát buồng phòng xác nhận sự cố kỹ thuật, tự giao thợ đang trực đúng tầng hoặc báo trưởng đội giao tay. Chặn phòng từ lúc lập báo cáo.
- [x] Trưởng bảo trì xem ảnh của lần sửa hiện tại, duyệt hoặc yêu cầu sửa lại kèm lý do. Khi duyệt, đóng sự cố và xét lại điều kiện sẵn sàng.
- [x] Kiểm chứng bằng build, kiểm thử phân quyền, ca làm việc, gửi lặp, bằng chứng và trạng thái phòng.

## Bổ sung quyết định nghiệm thu ngày 26/12

- [x] Từ chối kèm lý do, giao lại theo ca và tầng hiện tại, báo trưởng đội nếu cần giao tay.
- [x] Cho trưởng đội chọn hoàn thành hoặc hoàn thành kèm yêu cầu dọn phòng. Tạo phiếu **Dọn dẹp lại** riêng cho nhân viên đang trực đúng tầng tại thời điểm xác nhận, giữ báo cáo và vật tư lượt đầu.
- [x] Kiểm tra gửi lặp, thay đổi ca, điều kiện chặn phòng, phân quyền, giao diện và luồng dọn tới kiểm tra đạt.

## Tiêu chí kiểm chứng

Lỗi kỹ thuật trong phòng chỉ tạo một việc cho đúng người đang trực tại chi nhánh. Gửi lại yêu cầu không nhân đôi việc hay thông báo. Phòng còn sự cố khác, chặn an toàn, khách, đặt trước hoặc chưa đạt vệ sinh phải giữ đúng trạng thái. Lịch và phiếu cũ phải đọc được. Trước khi cập nhật SQL local, tạo và kiểm tra bản sao lưu riêng cho từng DB đích.

## Tệp triển khai và kiểm thử

- `src/HotelOps.Api/Compact/Services/` — `WorkdayService.Floors.cs`, `WorkdayService.Scheduling.cs`, `WorkdayService.cs`, `WorkService.RoomRepairDispatch.cs`, `WorkService.RoomRepairReview.cs`, `WorkService.RoomIssueActions.cs`, `WorkService.RoomIssueChildren.cs`, `WorkService.RoomIssueRecovery.cs`, `WorkService.RoomIssues.cs`, `WorkService.Maintenance.cs`, `WorkService.MaintenanceOutcome.cs`, `WorkService.MaintenanceInbox.cs`, `WorkService.cs`, `RequestWorkflowService.cs`, `RequestWorkflowService.Domain.cs`, `NotificationText.cs`, `InsightService.OperationsEvents.cs`, `InsightService.Personal.cs`.
- `src/HotelOps.Api/Compact/Contracts/` — `RequestWorkflowContracts.cs`.
- `frontend/src/compact/` — `maintenance-workspace.tsx`, `room-issues.tsx`, `work.tsx`, `workday-assignment.tsx`, `workday-scheduling.ts`, `requests.tsx`, `room-issue-report-form.tsx`, `cleaning-incidents.tsx`, `status-colors.ts`, `api.ts`.
- `tests/HotelOps.Compact.Tests/` — `WorkdayConflictTests.cs`, `WorkdayBatchCancellationTests.cs`, `V3ExecutionFlowTests.cs`, `V3MaintenanceResumedTests.cs`, `Note2511MaintenanceDatabaseTests.cs`, `DispatchRegressionFixture.cs`.
- `frontend/tests/` — `compact-operations-ui.test.mjs`, `compact-workday-floor-pairs.test.mjs`.
- `database/patches/` — `20261226_maintenance_floor_pairs.sql`.
- `docs/` — `ui/compact-ux.md`, `database/housekeeping-dispatch.md`.
