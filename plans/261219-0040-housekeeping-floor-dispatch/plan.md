# Điều phối phòng trả theo tầng

## Mục tiêu

Lễ tân báo trả phòng cần dọn thì nhân viên đang trực đúng tầng nhận một việc chờ nhận. Giám sát theo dõi tải, gọi hỗ trợ khác tầng và kiểm tra kết quả. Giữ quyền chi nhánh, chống tạo trùng và giữ lịch sử.

## Thực hiện

- [x] Tạo việc theo lượt phòng trong giao dịch và đưa vào danh sách cá nhân. Khi thiếu người, giữ phòng để điều phối.
- [x] Cộng thời gian còn lại và hàng chờ theo người. Hiện cảnh báo trên danh sách khi dự kiến kết thúc sau mốc trả đồ trước hết ca 15 phút. Cho phép chuyển việc chờ sang người đủ thời gian.
- [x] Thay ba ca lồng bằng ba ca 8 giờ nối tiếp. Đối chiếu lịch cũ, sao lưu trước khi cập nhật dữ liệu.
- [x] Kiểm thử luồng tiếp nhận, hỗ trợ, biên giờ, quyền, lịch sử và cập nhật quy ước giao diện.

## Kiểm chứng và phục hồi

Chạy kiểm thử tập trung rồi build và test hệ thống. Dùng môi trường SQL cô lập khi kiểm thử ghi dữ liệu. Nếu cập nhật lịch thất bại, hoàn tác giao dịch và giữ bản sao lưu trước chuyển đổi.

## Kết quả 19/12/2026

- Build .NET đạt, 0 cảnh báo. Test solution đạt 531, bỏ qua 239 do điều kiện môi trường kiểm thử, 0 lỗi.
- Build giao diện đạt, Rollup bỏ hai chú thích PURE của SignalR. 28 kiểm thử giao diện và lịch ca đạt.
- Trên bản sao SQL cô lập, 9 kịch bản đạt và đã xác minh rollback. Có thử trả ba phòng cùng tầng cuối ca, thiếu người, cảnh báo qua phân trang và chuyển việc sang tầng khác. Kiểm tra tải sau chuyển từ 90 phút về 60 và 30 phút cho hai người.
- Đã sao lưu và xác minh trước khi thay đổi hai trigger và cập nhật 8 mẫu trên DB local. Sau cập nhật, 52 lịch trực có cùng checksum, DBCC CHECKDB và CHECKCONSTRAINTS đạt. Bản sao sau cập nhật đã qua RESTORE VERIFYONLY.
- API /health trả ok, web trả 200. Các yêu cầu chưa đăng nhập vào danh sách và thao tác checkout trả 401. Chưa chạy luồng HTTP đăng nhập hoặc kiểm thử checkout đồng thời.

## Tệp liên quan

- `database/patches/20261219_housekeeping_eight_hour_shifts.sql`
- `docs/database/housekeeping-dispatch.md`
- `docs/ui/compact-ux.md`
- `frontend/src/compact/cleaning-dispatch-board.tsx`
- `frontend/src/compact/cleaning-dispatch-fields.tsx`
- `frontend/src/compact/cleaning-dispatch.ts`
- `frontend/src/compact/cleaning-queue.tsx`
- `frontend/src/compact/housekeeping-workspace.css`
- `frontend/src/compact/work.tsx`
- `frontend/src/compact/workday-floor-pairs.ts`
- `frontend/src/compact/workday-housekeeping-cycle.tsx`
- `frontend/src/compact/workday-scheduling.ts`
- `frontend/src/compact/workday-settings.tsx`
- `frontend/tests/compact-housekeeping-dispatch.test.mjs`
- `frontend/tests/compact-operations-ui.test.mjs`
- `frontend/tests/compact-workday-cycle.test.mjs`
- `frontend/tests/compact-workday-floor-pairs.test.mjs`
- `src/HotelOps.Api/Compact/Contracts/HousekeepingDispatch.cs`
- `src/HotelOps.Api/Compact/Services/HousekeepingDispatchEvaluator.cs`
- `src/HotelOps.Api/Compact/Services/RoomService.Pms.cs`
- `src/HotelOps.Api/Compact/Services/RoomService.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.Cleaning.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.DepartureCleaning.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.cs`
- `src/HotelOps.Api/Compact/Services/WorkdayService.Cycle.cs`
- `src/HotelOps.Api/Compact/Services/WorkdayService.Hours.cs`
- `tests/HotelOps.Compact.Tests/CycleDatabaseTests.cs`
- `tests/HotelOps.Compact.Tests/CycleTimezoneDatabaseTests.cs`
- `tests/HotelOps.Compact.Tests/DepartureCleaningTests.cs`
- `tests/HotelOps.Compact.Tests/DispatchRegressionFixture.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchConcurrencyTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchDatabaseTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchEvaluatorTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchFixture.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchReviewTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchSupportTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingOvernightRuntimeTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingRosterDatabaseTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingSchedulingTests.cs`
- `tests/HotelOps.Compact.Tests/SupervisorHandoverDatabaseTests.cs`
- `tests/HotelOps.Compact.Tests/V3AssetRegistrationTests.cs`
- `tests/HotelOps.Compact.Tests/V3IntegrationTests.cs`
- `tests/HotelOps.Compact.Tests/V3RoundAAIntegrationTests.cs`
- `tests/HotelOps.Compact.Tests/V3RoundABIntegrationTests.cs`
- `tests/HotelOps.Compact.Tests/WorkdayHoursTests.cs`

## Phân cặp tầng theo tuần và tháng · 19/12/2026

- [x] Mỗi người có một ô chọn cặp tầng cho mọi ngày đã tích. Khi đổi ngày trong cùng phạm vi, giữ các lựa chọn hợp lệ. Ngày bỏ tích được phân riêng.
- [x] Lọc cặp đã có người theo ca và ngày. Kiểm tra lại khi lưu lẻ và lưu nhiều ngày trong khóa giao dịch. Bỏ qua các lịch đã hủy.
- [x] Khôi phục **Xóa ca**, chặn khi còn lịch mở, giữ lịch sử. Lịch hướng dẫn khôi phục đủ ba mẫu trước khi phân tiếp.

### Kiểm chứng

- Build .NET đạt, 0 cảnh báo. Kiểm thử toàn bộ solution đạt 534, bỏ qua 241 do điều kiện môi trường, 0 lỗi.
- Build giao diện đạt với hai cảnh báo chú thích PURE trong SignalR. Prettier đạt trên các tệp đã sửa. Sáu kiểm thử tập trung và hai kịch bản Edge cho phân ca và cấu hình đều đạt với API giả lập.
- Dịch vụ thực trên bản sao SQL Server lưu đúng bốn người trong 6 ngày và 30 ngày, chặn trùng cả hai cách lưu với mã 409, cho phép phân riêng ngày ngoại lệ sau khi xác nhận vượt giờ, giải phóng cặp sau khi hủy và khôi phục đúng mẫu ca cũ. Đã kiểm tra hoàn tác giao dịch và dọn bản sao. Đợt này không cần cập nhật DB vận hành.
- API trả trạng thái khỏe và từ chối yêu cầu xem ứng viên, phân ca hàng loạt khi chưa đăng nhập với mã 401. Chưa thử lưu qua HTTP có đăng nhập hoặc chạy hai phiên đồng thời.

### Tệp cập nhật trong đợt phân cặp tầng

- `docs/ui/compact-ux.md`
- `frontend/src/compact/workday-assignment.tsx`
- `frontend/src/compact/workday-floor-pairs.ts`
- `frontend/src/compact/workday-housekeeping-cycle.tsx`
- `frontend/src/compact/workday-scheduling.ts`
- `frontend/src/compact/workday-settings.tsx`
- `frontend/src/compact/workday.tsx`
- `frontend/tests/compact-workday-floor-pairs.test.mjs`
- `frontend/tests/compact-workday-scheduling.mjs`
- `frontend/tests/operations-configuration-browser.mjs`
- `src/HotelOps.Api/Compact/Contracts/WorkdayRequests.cs`
- `src/HotelOps.Api/Compact/Services/WorkdayService.Cycle.cs`
- `src/HotelOps.Api/Compact/Services/WorkdayService.Floors.cs`
- `src/HotelOps.Api/Compact/Services/WorkdayService.Scheduling.cs`
- `src/HotelOps.Api/Compact/Services/WorkdayService.cs`
- `tests/HotelOps.Compact.Tests/CycleDatabaseTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingSchedulingTests.cs`
- `plans/261219-0040-housekeeping-floor-dispatch/plan.md`
