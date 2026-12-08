# Tổng kết chu kỳ ba ca buồng phòng

Ngày 07/12/2026. Đã triển khai, áp dụng vào Development và chạy lại dự án.

## Kết quả

| Ca | Khung giờ | Giao ca |
|---|---|---|
| Đêm | 00:00–09:00 | Chồng ca sáng 08:00–09:00 |
| Sáng | 08:00–17:00 | Chồng ca chiều 16:00–17:00 |
| Chiều | 16:00–01:00 hôm sau | Chồng ca đêm hôm sau 00:00–01:00 |

Đúng ba mẫu ca mỗi nhóm nhân viên buồng phòng, phủ đủ 24 giờ và mỗi lần bàn giao có 60 phút. Mỗi ca dài 9 giờ. Giữ cảnh báo/xác nhận vượt 8 giờ/ngày, 40 giờ/tuần; toàn bộ thời lượng tính vào ngày bắt đầu ca.

- Cấu hình nguyên bộ ba ca trong một giao dịch; kiểm tra phiên bản cấu hình, chống lưu đè và xử lý gửi lại an toàn.
- Phân ca, kiểm tra trùng lịch, danh sách người trực và điều phối nhận đúng ca từ ngày hôm trước sau nửa đêm, kể cả ranh giới tuần/năm.
- Hiển thị giờ kết thúc 01:00 hôm sau và ngày bắt đầu thực tế. Không tự thay đổi cặp tầng, quyền, giờ dự phòng điều phối hoặc quy tắc hoàn tất công việc đang làm.
- Giữ nguyên lịch sử phân công; ngừng mẫu cũ và tạo bộ mới. Chặn thay bộ nếu còn phân công chưa hết khung giờ hiện tại/tương lai.
- SQL hỗ trợ tên múi giờ Windows và 598 tên IANA/alias qua dữ liệu Unicode CLDR 48 được ghim nguồn và hash.
- Chỉ nhân viên buồng phòng áp dụng chu kỳ này. Giờ ca của giám sát, kho và các đối tượng khác được giữ nguyên.

**Phủ giờ của mẫu ca không đồng nghĩa đã có người trực.** Cấu hình giữ sức chứa 4 người/ca; các ô chưa phân công vẫn cần được xếp nhân viên. Không tự tạo phân công để che tình trạng thiếu người.

## Database đã áp dụng

- Nguồn duy nhất: `F:/DO AN FILE/FinalDB.sql`, SHA256 `0488C0C74E3E0456607252402DE54F2AB8EF8485B92995E5254C8CCDBED30AFA`.
- Development: `HotelOpsCompactWorkdayTestLocalDev_20261126`. Clone diễn tập: `HotelOpsCompactCycleTest20261207`. Không thay Production.
- Backup mới COPY_ONLY/CHECKSUM và VERIFYONLY thành công: `C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/HotelOps_FinalDB_before_cycle_20261207.bak`.
- Hai scope buồng phòng có đúng ba ca active mỗi scope, sức chứa 4; các mẫu cũ chỉ ngừng dùng. Năm phân công lịch sử còn nguyên (3 WORKING, 2 CANCELLED), không tự kết thúc hoặc chuyển assignment.
- Script cấu hình so sánh toàn bộ assignment/event trước và sau trong giao dịch, đồng thời kiểm tra định nghĩa mẫu cũ không bị sửa.
- Marker `HotelOpsHousekeepingCycle=1.0.0`; vẫn 57 bảng, 237 FK, 119 CHECK, 44 trigger; không có FK/CHECK disabled hoặc untrusted. DBCC CHECKDB và CHECKCONSTRAINTS đạt ở clone và Development.
- Bundle schema chạy lại trên clone thành công; cấu hình chạy lại có `configured_scopes=0`. Không dùng EF migrations hoặc sửa generated entities.

## Xác minh

| Hạng mục | Kết quả |
|---|---|
| `dotnet build HotelOps.slnx --no-restore -p:UseSharedCompilation=false` | Passed, 0 warning, 0 error |
| Solution tests với cycle/dispatch DB clone | 433 Passed, 96 Skipped, 0 Failed |
| SQL integration cycle/dispatch của subagent | 38/38 Passed; fixture rollback |
| Rerun SQL sau hoàn thiện mapping timezone | 28/28 Passed, gồm timezone, roster và dispatch |
| Compact frontend tests chạy tuần tự | 56/56 Passed |
| Frontend TypeScript + Vite build | Passed |
| Migration renderer + timezone generator tests | 14/14 Passed |
| Live Development API/browser | Health 200/ok, 57 bảng; API và Vite proxy trả 401 khi chưa đăng nhập; trang đăng nhập hiện, không có pageerror |
| Rà soát diff | Passed; Git thông báo chuyển LF→CRLF ở một số file |

96 test bị skip thuộc các bộ SQL tùy chọn chưa cấp biến môi trường riêng. Không coi chúng là đã kiểm thử. Các lượt test nêu trên có phần trùng nhau, không cộng thành tổng số test độc lập. Browser test chức năng sử dụng fixture; kiểm thử nghiệp vụ DB dùng service/EF/SQL thật. Chưa thực hiện thao tác lưu cấu hình qua HTTP bằng phiên đăng nhập thật sau restart.

Frontend build còn hai cảnh báo annotation PURE từ dependency SignalR. Lượt browser song song ban đầu timeout; đã dừng runner, kiểm tra tiến trình và chạy tuần tự thành công, không nới assertion.

Review độc lập phát hiện thiếu ca hôm trước trong roster, mapping timezone SQL hẹp hơn API và mã lỗi snapshot không khớp. Cả ba đã sửa; roster và timezone có SQL regression tests, mã lỗi frontend được đồng nhất. Xem [review gốc](review-261207-1309-cycle.md), [timezone](fix-261207-1309-cycle-timezones.md) và [simplification](simplify-261207-1309-cycle.md).

## File tạo/sửa trong phạm vi

Backend (`src/HotelOps.Api/Compact/`):

- `Services/WorkdayService.Cycle.cs`, `Services/WorkdayService.Overlap.cs` (mới).
- `Services/WorkdayService.cs`, `Services/WorkdayService.Scheduling.cs`, `Services/WorkdayService.Floors.cs`, `Services/WorkdayService.Hours.cs`.
- `Services/WorkService.Cleaning.cs`, `Services/WorkService.Dispatch.cs`, `Services/WorkService.Housekeeping.cs`, `Services/StaffSupplyService.cs`.
- `Security/CleaningContinuationAccess.cs`, `Contracts/WorkdayRequests.cs`, `Controllers/WorkdayController.cs`, `Infrastructure/SchemaGate.cs`.

Frontend (`frontend/src/compact/`):

- `workday-housekeeping-cycle.tsx` (mới).
- `workday.tsx`, `workday-settings.tsx`, `workday-assignment.tsx`, `workday-scheduling.ts`, `workday-floor-pairs.ts`, `shift-time-picker.tsx`, `housekeeping-staff.tsx`.

SQL/deployment:

- `database/patches/20261207_housekeeping_cycle.sql` (mới).
- `database/timezones/windowsZones.xml`, `database/timezones/timezone.xml`, `database/timezones/LICENSE` (mới).
- `deployment/generate-cycle-timezones.mjs`, `deployment/tests/cycle-timezones.test.mjs` (mới).
- `deployment/render-migration.mjs`, `deployment/tests/migration.test.mjs`.

Tests:

- `tests/HotelOps.Compact.Tests/CycleDatabaseTests.cs`, `CycleTimezoneDatabaseTests.cs`, `HousekeepingOvernightRuntimeTests.cs`, `HousekeepingRosterDatabaseTests.cs` (mới).
- Cùng thư mục: `HousekeepingDispatchDatabaseTests.cs`, `HousekeepingDispatchFixture.cs`, `HousekeepingDispatchReviewTests.cs`, `HousekeepingSchedulingTests.cs`, `WorkdayHoursTests.cs`, `WorkdayTests.cs`.
- `frontend/tests/compact-workday-cycle.test.mjs` (mới).

Tài liệu: `docs/database/housekeeping-dispatch.md`, `docs/ui/compact-ux.md`, [kế hoạch](../261207-1309-housekeeping-cycle/plan.md), các report `*-261207-1309-cycle*` và tổng kết này. Các thay đổi tài liệu khác có sẵn trong workspace không thuộc tác vụ này.

## Runtime và bằng chứng

- Web: http://127.0.0.1:5173/#workday ; API: http://127.0.0.1:5081/health.
- API PID 21208 (`dotnet HotelOps.Api.dll`, Debug build), Vite PID 24728, workspace `F:/Hotelops2`. Metadata, lệnh khởi động và log do `scripts/local/run-local.ps1` quản lý tại `artifacts/local-runtime/`. Giữ hai tiến trình để người dùng tiếp tục dùng; build server và browser kiểm thử đã đóng.
- Bằng chứng: `artifacts/local-runtime/cycle-final-build.log`, `cycle-final-tests.log`, `cycle-timezone-tests.log`, `cycle-frontend-tests.log`, `cycle-final-frontend-build.log`, `cycle-clone-final-verification.log`, `cycle-development-configure.log`, `cycle-development-verification.log`, `cycle-live-smoke.log` và `cycle-test-results/*.trx`.
- SQL cấu hình/kiểm chứng vận hành: `artifacts/local-runtime/configure-housekeeping-cycle.sql`, `verify-housekeeping-cycle.sql`.
- Không commit/push trong tác vụ này. Journal lưu cục bộ; AgentWiki publish skipped.
