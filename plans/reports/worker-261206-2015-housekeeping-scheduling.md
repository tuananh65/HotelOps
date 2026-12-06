# Phân ca và schema điều phối buồng phòng

Status: DONE_WITH_CONCERNS

Đã triển khai hợp đồng lịch/tầng và bản vá Database First; chưa thực thi SQL hay gọi API thật. Phiên chính sở hữu rehearsal trên bản sao FinalDB.

## Nghiệp vụ

- `HousekeepingFloorPairs.Load` tạo cặp theo FLOOR đang hoạt động và FloorNumber thật; không suy từ mã phòng. Số tầng NULL/trùng và chi nhánh chưa có tầng trả lỗi rõ nghĩa. Tầng lẻ cuối được phân một mình. `ResolveRoomFloor` đi theo location FLOOR/AREA thật, chặn vòng lặp, inactive và lệch chi nhánh.
- `GET /api/v2/workday/floor-pairs` dùng SHIFT_MANAGE, trả floorPairs/unavailableReason. Week/configuration thêm roleCode/requiresFloorPair; roles cũng có code tương thích UI. Lịch có IDs tầng và nhãn phạm vi cũ chưa ghi nhận.
- Phân ca đơn/batch yêu cầu đúng một cặp cho mỗi HK_STAFF/ngày, chặn thiếu/trùng/ngoài lựa chọn/cặp sai/khác vai trò. Lưu toàn bộ dưới transaction Serializable và khóa Workday hiện có; giữ kiểm tra branch, role, capacity, giờ ca và trùng ca cùng người.
- Tạo ca HK kế tiếp dùng PreviousShiftId, cùng branch/department/role, bắt đầu đúng end ca trước - 60 và kết thúc sau ca trước. Ca đầu có thể không có predecessor. Ca đã có lịch sử không đổi giờ/role/department. Giữ riêng 10 phút bàn giao của điều phối.
- **Phân công HK mới không được tái dùng ca kế tiếp cũ không giao nhau 60 phút.** Ví dụ mẫu 08–16 sau 00–08 cần được thay bằng mẫu mới phù hợp, không sửa mẫu/attendance lịch sử. Dữ liệu cũ không bị cập nhật; các ca lịch sử tiếp tục hoạt động theo giờ đã ghi.
- WorkAssignment ghi nullable WorkdayAssignmentId/IsCrossFloorSupport cho đường điều phối mới. Trigger bảo vệ nguồn phân công khỏi bị đổi hoặc xóa; không áp hạn chế xóa mới cho công việc ngoài housekeeping không có provenance.

## File

Mới:
- `src/HotelOps.Api/Compact/Services/HousekeepingFloorPairs.cs`
- `src/HotelOps.Api/Compact/Services/WorkdayService.Floors.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingSchedulingTests.cs`
- `database/patches/20261206_housekeeping_dispatch.sql`

Sửa:
- `src/HotelOps.Api/Compact/Services/WorkdayService.cs`
- `src/HotelOps.Api/Compact/Services/WorkdayService.Scheduling.cs`
- `src/HotelOps.Api/Compact/Contracts/WorkdayRequests.cs`
- `src/HotelOps.Api/Compact/Controllers/WorkdayController.cs`
- `src/HotelOps.Api/Compact/Entities/Workday.cs`, `WorkAssignment.cs`
- `src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Workday.cs` và chỉ mapping WorkAssignment trong DbContext chính
- `src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs`
- `deployment/render-migration.mjs`, `deployment/migrate-database.sh`, `deployment/tests/migration.test.mjs`

## SQL và deployment

Bản vá 20261206 thêm 4 nullable columns, 3 FK, 2 CHECK, 3 trigger. Không backfill, không cập nhật business rows, không grant/status mới, không EF migration; giữ 57 bảng, kỳ vọng 237 FK / 119 CHECK / 44 trigger. Giữ marker V3 3.0.0, thêm HotelOpsHousekeepingDispatch=1.0.0. Chạy lặp kiểm tra target, cột, FK, CHECK, trigger definitions và trusted/enabled guards; từ chối partial schema. Phần tạo trigger dùng dynamic SQL để tránh compile trước khi cột mới tồn tại.

`render-migration.mjs schema-only` và `v3` nối thêm delta. V3 đã nâng cấp bỏ qua script V3 cũ có guard count cũ và kiểm tra delta mới. Có mode `housekeeping` / `migrate-database.sh --housekeeping`; cơ chế reviewed digest và backup hiện có vẫn giữ. Không sửa 4 frozen mutation batches/hash V3.

## Kiểm chứng

- `dotnet build HotelOps.slnx --no-restore -v minimal`: Passed, 0 warning / 0 error ở lượt build đầu.
- `dotnet test HotelOps.slnx --no-restore --filter FullyQualifiedName~HousekeepingSchedulingTests -v minimal`: Passed 13/13.
- `dotnet test HotelOps.slnx --no-restore -v minimal`: Passed 372, Failed 0, Skipped 94, Total 466. DB integration tests bị skip theo cấu hình môi trường; không tuyên bố SQL đã chạy.
- Lượt test toàn solution có **MSB3026 retry một lần** vì apphost.exe bị tiến trình khác giữ trong workspace dùng chung; cuối cùng build/test thành công. Không dừng tiến trình người khác.
- `node --check deployment/render-migration.mjs`: Passed.
- `node --test deployment/tests/migration.test.mjs deployment/tests/database-package.test.mjs`: Passed 10/10, gồm bảo toàn frozen V3 hash.
- `git diff --check` cho các file tracked sở hữu: Passed.

## Cần phiên chính xác minh

- Áp bản vá mới nhất trên bản sao FinalDB, kiểm tra hai lần apply và số constraints/triggers, preservation các bảng lịch sử; rehearsal SQL chưa được worker chạy.
- API thật với quyền hợp lệ/bị từ chối và UI chọn tầng/ngày, predecessor, lỗi thiếu cấu trúc tầng; không có grant mới.
- Fixtures SQL cũ tạo HK duty hoặc cleaning assignment mới mà không ghi floor/provenance sẽ cần bổ sung dữ liệu hợp lệ khi chạy trên schema mới. Các legacy rows hiện có giữ NULL và được phép thay đổi trạng thái theo luồng cũ.
- Worker không commit/push/deploy, không mở background server và không chạy DB mutation.

Unresolved questions: không có quyết định nghiệp vụ đang chờ; còn validation tích hợp do phiên chính phụ trách.
