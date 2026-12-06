Status: DONE_WITH_CONCERNS

Đã triển khai backend dispatch theo contracts.md:
- API cleaning-dispatch có room/duration/work/parent/support; tách quyền giám sát giao lại khỏi self-handover.
- Bộ đánh giá dùng chung cho candidate và create/assign; đếm 1 started + 1 not-started kể cả accepted, cleaning/rework/support trên toàn bộ tải cá nhân. Pending inspection không chiếm chỗ. Quá hạn/ước tính thiếu/legacy overload chặn thêm.
- Ca HK hợp lệ, account/membership/role/grant/department và floor pair hiện tại; giờ UTC server, mốc cuối ca trừ 10 phút. Không tự đồng bộ bên trong supply lock.
- Ghi PlannedStartAt/DueAt dự kiến, WorkdayAssignmentId và IsCrossFloorSupport; audit trước/sau lịch và người nhận. Giữ lịch các công việc khác và lịch sử assignment.
- Board lấy toàn bộ hàng chờ không phân trang, không trùng turnover, cả rework; greedy forecast nhiều phòng tuần tự, duration chưa xác định là 30 phút với EstimatedDuration. Assistance chỉ phòng quá tải ngoài overlap 60 phút, khác cặp cùng branch, sort earliest finish rồi floor distance.
- Personal board lọc phía server chỉ cặp hiện tại và staff của chính actor; current/next, waiting read-only; không trả unmapped toàn chi nhánh.
- Start/resume chặn một cleaning/rework khác đang chạy hoặc on-hold. Completion/materials V3 và supervisor handover tiếp tục luồng hiện có.
- Khóa Workday trước StaffSupplies. Public Act đọc immutable kind trước transaction để tránh giữ shared row lock khi chờ application lock.

Files owned modified/created:
- src/HotelOps.Api/Compact/Services/WorkService.cs
- src/HotelOps.Api/Compact/Services/WorkService.Cleaning.cs
- src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs (new)
- src/HotelOps.Api/Compact/Services/HousekeepingDispatchEvaluator.cs (new)
- src/HotelOps.Api/Compact/Contracts/Common.cs
- src/HotelOps.Api/Compact/Contracts/HousekeepingDispatch.cs (new)
- src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs
- tests/HotelOps.Compact.Tests/HousekeepingDispatchEvaluatorTests.cs (new)

Contracts: giữ hợp đồng đã duyệt. Room DTO thêm optional ParentWorkId để frontend mở tạo rework; candidate DTO thêm optional UnavailableReason cho readiness trên board. Dùng HousekeepingFloorPairs.Load/ResolveRoomFloor/ResolveFloor và schema provenance từ scheduling worker, không sửa file của worker khác.

Verification:
- dotnet build HotelOps.slnx --no-restore -v:q: Passed, 0 warning, 0 error (final rebuild 23.61s).
- Dispatch focused: Passed 24/24.
- Full solution test before final rebuild: Passed 372, skipped 94, failed 0. Final no-build rerun pending below.
- git diff --check owned tracked files: Passed.

Concerns / integration verification for parent:
- Không kết nối hoặc thay đổi database. Không đặt các biến SQL test chứa historical DB; 94 ca SQL/environment-gated bỏ qua trong worker. Parent cần kiểm chứng trên đúng localhost/HotelOpsCompactWorkdayTestLocalDev_20261126 sau patch.
- Chưa thực thi HTTP/API hoặc kiểm thử race 2 supervisor trên SQL thật. Cần kiểm tra candidate/create/assign cùng timestamp, accepted next slot, early finish/cancel/reassign, rework, hỗ trợ đúng/ngoài overlap, personal branch scope và trigger provenance.
- Không commit/push/deploy.
Final rerun dotnet test HotelOps.slnx --no-build --no-restore -v:q: Passed 372, skipped 94, failed 0, total 466. Implementation complete; SQL/HTTP integration remains parent-owned.
