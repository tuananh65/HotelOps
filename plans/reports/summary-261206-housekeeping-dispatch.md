# Tổng kết phân ca và điều phối buồng phòng HotelOps — 06/12/2026

Trạng thái: hoàn tất triển khai, review độc lập và kiểm chứng; patch đã áp dụng Development. Đã dùng AgentKit cùng các subagent khảo sát, backend, scheduling/schema, frontend, SQL tests, review và simplifier. Giai đoạn triển khai không commit/push/deploy. Theo yêu cầu tiếp theo, source đã đóng gói trong commit f655dacc để đưa lên main; cờ tự deploy đã xác minh đang tắt.

## Nguồn code và database

- Nhánh làm việc: `feature/BE2-room-material-request`. Đã cập nhật fast-forward từ `d8fe4867` tới `origin/main` tại `ca94944d` trong bước trước; không commit/push/merge/deploy thêm trong lượt triển khai.
- Từ nay chỉ sử dụng `F:/DO AN FILE/FinalDB.sql` hoặc bản sao được kiểm chứng từ nguồn này. SHA-256: `0488C0C74E3E0456607252402DE54F2AB8EF8485B92995E5254C8CCDBED30AFA`.
- Development: `localhost / HotelOpsCompactWorkdayTestLocalDev_20261126`, kết nối qua .NET User Secrets. Không sửa kết nối chung hoặc xuất credential. Production `HotelOpsCompactDB` không được thay đổi.
- Backup trước triển khai: `C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/HotelOps_FinalDB_before_dispatch_20261206_2008.bak`.
- Backup mới trước áp dụng Development: `C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/HotelOps_FinalDB_before_dispatch_apply_20261206_2046.bak`. COPY_ONLY/CHECKSUM và VERIFYONLY Passed.
- Kiểm thử dùng các clone riêng hậu tố `202612062008` (rollback), `20261206200802` (concurrency), `20261206200803` (HTTP/browser). Không chạy lên database nguồn cũ NormSql.

## Nghiệp vụ đã triển khai

1. Mẫu ca HK kế tiếp chọn ca trước, bắt đầu trước giờ kết thúc ca trước đúng 60 phút. Hai nhóm được giao nhau; cùng nhân viên vẫn bị chặn ca trùng. Giờ mẫu đã dùng không bị sửa hồi tố. Mẫu kế tiếp cũ không đáp ứng giao nhau phải được thay bằng mẫu mới khi phân lịch tương lai.
2. Mỗi nhân viên/ca/ngày có cặp tầng thật trong chi nhánh; ghép theo thứ tự FloorNumber, nhóm cuối cho phép một tầng. Thiếu/trùng số tầng được báo lỗi, không đoán theo mã phòng. Lịch cũ thiếu tầng giữ NULL và không được tự backfill.
3. Hàng chờ theo cặp tầng tách khỏi việc cá nhân. Phòng chưa giao vẫn hiển thị khi thiếu nhân sự. Giám sát giao từng phòng; không tự giao toàn bộ hàng chờ và không mở self-pick.
4. Tối đa một việc đang làm và một việc chưa bắt đầu, kể cả đã nhận; CLEANING/REWORK/hỗ trợ cùng chiếm slot. Chờ kiểm tra không chiếm chỗ dọn. Việc quá hạn chưa hoàn thành hoặc chưa có ước tính hợp lệ chặn nhận thêm.
5. Bắt đầu dự kiến bằng thời điểm sớm nhất sau tải đã giao; kết thúc bằng bắt đầu cộng 20/25/30 phút. Chỉ dành 10 phút cuối ca một lần. Nhân viên ca trước vẫn được chọn trong overlap nếu còn đủ thời gian; ca chưa bắt đầu không nhận việc ngay.
6. Form đổi phòng/thời lượng tải lại ứng viên và xóa lựa chọn cũ, hiển thị lịch dự kiến và lý do trống bằng tiếng Việt. Backend đánh giá lại trong transaction khi lưu; thứ tự khóa Workday rồi StaffSupplies.
7. Dự báo xếp lần lượt hàng chờ theo ưu tiên/thời điểm đến, cập nhật thời gian từng người; không cộng mọi phòng vào tải mọi nhân viên. Dự báo nhiều phòng nối tiếp không tạo assignment thật. Mặc định 30 phút được ghi rõ là ước tính.
8. Hỗ trợ khác tầng chỉ cho phần vượt khả năng và ngoài overlap; cùng chi nhánh, đủ ca/quyền/slot/thời gian. Xếp ứng viên theo hoàn thành sớm, sau đó khoảng cách tầng. Ghi ca và dấu hỗ trợ, không đổi tầng phụ trách gốc.
9. Nhân viên có Đang thực hiện, Công việc tiếp theo và hàng chờ tầng chỉ đọc. Quyền, branch/department, tài khoản, turnover, bàn giao giám sát, ảnh hoàn thành và vật tư V3 được giữ.
10. Phân công lại hỗ trợ tính phòng mục tiêu một lần trong dự báo, giữ ưu tiên/thời điểm đến và kiểm tra lại khi lưu. Công việc cá nhân quá giờ vẫn hiển thị theo ca/tầng đã ghi; người hết ca không được nhận việc mới, lịch cũ NULL không bị suy đoán tầng.

## Thay đổi database

[SQL Database First](../../database/patches/20261206_housekeeping_dispatch.sql) thêm bốn cột nullable, ba FK, hai CHECK và ba trigger; không thêm bảng hoặc EF migration. Sau nâng cấp: 57 bảng,237 FK,119 CHECK,44 trigger; marker V3 vẫn 3.0.0 và thêm `HotelOpsHousekeepingDispatch=1.0.0`.

- `workday_assignments.first_floor_location_id`, `second_floor_location_id`: lịch sử cặp tầng.
- `work_assignments.workday_assignment_id`, `is_cross_floor_support`: lịch sử ca và hỗ trợ khi giao phòng.
- Tận dụng `PlannedStartAt`/`DueAt`, không thêm cột thời lượng và không tự viết lại hạn lịch sử.
- Startup SchemaGate đòi hợp đồng mới. Renderer có mode `housekeeping`, nối delta sau V3; lần chạy lại không replay patch V3 cũ có bộ đếm khác.

[Hướng dẫn áp dụng/rollback](../../docs/database/housekeeping-dispatch.md). Patch đã được rehearsal rollback, áp dụng và chạy lặp trên clone; DBCC không lỗi, giá trị các cột gốc của 57 bảng không đổi. Gói `v3` do renderer sinh cũng chạy lặp thành công trên clone đã nâng cấp.

Development đã áp dụng thành công và chạy lặp thành công. `DBCC CHECKDB`/`CHECKCONSTRAINTS` Passed; manifest trước/sau giữ nguyên số dòng và SHA-256 giá trị các cột gốc của cả 57 bảng. Bằng chứng: `apply-development.log`, `development-idempotency.log`, `development-integrity.log`, `app-after.json` trong thư mục artifacts của lượt này. Bốn cột mới giữ NULL cho lịch sử; không cập nhật hồi tố.

## File chính

- Backend: `Compact/Services/WorkService.Dispatch.cs`, `HousekeepingDispatchEvaluator.cs`, `WorkService.cs`, `WorkService.Cleaning.cs`, `WorkdayService.cs`, `WorkdayService.Scheduling.cs`, `WorkdayService.Floors.cs`, `HousekeepingFloorPairs.cs`.
- Contract/controller: `Compact/Contracts/HousekeepingDispatch.cs`, `Common.cs`, `WorkdayRequests.cs`, `Controllers/OperationsControllers.cs`, `WorkdayController.cs`.
- Entity/mapping/schema gate: `Compact/Entities/WorkAssignment.cs`, `Workday.cs`, `Data/HotelOpsCompactDbContext.cs`, `.Workday.cs`, `Infrastructure/SchemaGate.cs`.
- Frontend Compact: `cleaning-dispatch.ts`, `cleaning-dispatch-fields.tsx`, `cleaning-dispatch-board.tsx`, `cleaning-queue.tsx`, `work.tsx`, `workday-floor-pairs.ts`, `workday-assignment.tsx`, `workday-settings.tsx`, `workday-scheduling.ts`, `workday.tsx`, `workday.css`, `api.ts`.
- Deployment: `deployment/render-migration.mjs`, `migrate-database.sh`, `tests/migration.test.mjs`.
- Tests: nhóm `HousekeepingDispatch*`, `HousekeepingSchedulingTests.cs`, `DispatchRegressionFixture.cs`, các fixture V3 liên quan; `compact-housekeeping-dispatch.test.mjs`, `compact-workday-floor-pairs.test.mjs`, `compact-material-verification.test.mjs`.
- Docs: [nguồn database](../../docs/database/README.md), [ghi chú lịch sử Compact v2](../../docs/database/compact-v2/README.md), [hướng dẫn nâng cấp](../../docs/database/housekeeping-dispatch.md), [UX hiện hành](../../docs/ui/compact-ux.md), [local runtime](../../docs/deployment/local-development-production.md).

Danh sách đường dẫn đầy đủ theo Git: `artifacts/housekeeping-dispatch-20261206/changed-files.txt`. Các tài liệu và file ngoài phạm vi đã có trước phiên được giữ nguyên; không tính là phần triển khai này.

[Nhật ký AgentKit](../journals/2026-12-06-housekeeping-dispatch-on-finaldb-verified.md) đã tạo và validate thành công. AgentWiki publish skipped.

## Kiểm chứng

Kết quả cuối trên source bàn giao:

| Gate | Kết quả thực tế |
| --- | --- |
| `dotnet build HotelOps.slnx --no-restore` | Passed, 0 warning, 0 error |
| `dotnet test HotelOps.slnx --no-restore` với bốn biến SQL trỏ hai clone FinalDB | 472 Passed, 0 Failed, 16 Skipped; tổng 488 |
| `npm.cmd run build` trong frontend | Passed; hai cảnh báo PURE annotation của SignalR |
| Toàn bộ `frontend/tests/compact-*.test.mjs` | 55 Passed, 0 Failed, 0 Skipped |
| `node --test deployment/tests/migration.test.mjs` | 9 Passed, 0 Failed |
| HTTP/browser Edge thật trên clone riêng | Passed, gồm tạo/lưu công việc 20 phút từ UI |
| Development SQL patch/idempotency/DBCC/đối chiếu 57 bảng | Passed |
| API Development sau nâng cấp | SchemaGate Passed; `/health`200, V3/57 bảng; `/api/v2/auth/me` chưa đăng nhập401 |

- Bộ backend bao gồm 24 evaluator,12 SQL dispatch,8 SQL hồi quy review,2 race test dùng SQL SPID riêng và13 scheduling tests. Hai race kiểm chứng một commit/một domain rejection; không nuốt SQL exception. Các con số bộ con nằm trong kết quả tổng, không cộng lặp.
- 16 test bị bỏ qua là các test tích hợp legacy/worker/account chưa bật nguồn fixture tương ứng và một luồng legacy; không tính chúng là Passed. Danh sách: `artifacts/housekeeping-dispatch-20261206/backend-skipped.txt`. Không bật lại database nguồn NormSql để chạy các test này.
- HTTP/browser thật kiểm tra phân ca/tầng, checkout vào hàng chờ,401/403, đổi thời lượng xóa lựa chọn và refetch, lưu công việc20 phút, phòng rời hàng chờ và xuất hiện trong next slot, UI cá nhân chỉ đọc, mobile không tràn ngang, không JS exception. Phiên test được thu hồi và API/Vite đã dừng.
- Bộ Compact frontend lượt đầu có một assertion cũ cấm mọi `onReady`. Đã giới hạn assertion đúng phần vật tư/hoàn thành; giữ kiểm tra ảnh/vật tư. Lượt cuối55/55 Passed. Full suite frontend legacy chưa chạy lại; lỗi có sẵn `shift-planning-vietnamese.test.mjs:125` ngoài Compact vẫn là giới hạn chưa xử lý của lượt này.
- Hai lỗi review đã sửa,44 test dispatch/evaluator/review Passed và review độc lập lại xác nhận resolved. Simplifier thực hiện đúng một lượt, chỉ gộp điều kiện submit và tra tên nhân viên trong màn phân ca.

Bằng chứng cuối: `backend-build-final.log`, `backend-test-final.log`, `backend-final.trx`, `frontend-compact-final.log`, `http-browser-results.json` trong `artifacts/housekeeping-dispatch-20261206/`. [Review đầu](review-261206-housekeeping-dispatch.md), [bản sửa và8 regression](fix-261206-housekeeping-dispatch-review.md), [review cuối](review-261206-housekeeping-dispatch-final.md), [SQL tests](test-261206-housekeeping-dispatch-sql.md), [hồi quy V3](regression-261206-housekeeping-fixtures.md).

## Các bước kiểm thử thủ công

1. Đăng nhập OM, chọn đúng chi nhánh. Trong cấu hình ca, tạo mẫu HK kế tiếp từ một mẫu trước; kiểm tra giờ bắt đầu tự tính trừ 60 phút. Mẫu đã có lịch sử không cho đổi giờ; thử cùng nhân viên ở hai ca giao nhau phải bị từ chối.
2. Phân lịch hôm nay/tương lai, chọn cặp tầng riêng từng người/ngày. Bỏ thiếu một dòng hoặc dùng tầng chi nhánh khác phải bị từ chối; lịch lưu hiển thị đúng tầng.
3. Giám sát mở Công việc hiện tại. Phòng cần dọn phải nằm ở cặp tầng dù chưa có người; bấm Giao phòng, chọn 20/25/30 phút. Đổi thời lượng phải bỏ lựa chọn nhân viên cũ và cập nhật lịch dự kiến.
4. Giao một phòng, cho nhân viên nhận/bắt đầu rồi giao một phòng tiếp theo. Thử phòng thứ ba phải bị chặn; nhận việc tiếp theo nhưng chưa bắt đầu vẫn không giải phóng slot. Hoàn thành để chờ kiểm tra thì slot dọn được giải phóng.
5. Với ca kết thúc 05:00: rảnh 04:20 nhận được 30 phút; đang làm tới 04:30 không nhận 30 phút; rảnh 04:30 nhận được 20 phút. Ca sau chỉ xuất hiện khi đã bắt đầu. Giữ riêng 10 phút cuối ca.
6. Tạo tải khiến dự báo không xếp hết phòng. Ngoài overlap, phòng vượt khả năng có Ưu tiên — tìm nhân viên hỗ trợ; trong overlap phải giữ chờ và báo lý do. Kiểm tra chi tiết assignment có dấu hỗ trợ mà lịch tầng gốc không đổi.
7. Nhân viên xem Đang thực hiện/Công việc tiếp theo và hàng chờ chỉ đọc; kiểm tra không thấy nhân viên/tầng ngoài phạm vi. Việc đang làm quá giờ vẫn phải nhìn thấy; không nhận thêm việc khi đã hết ca.
8. Mở hai phiên giám sát cùng giao một phòng hoặc cùng chỗ nhận của một nhân viên. Chỉ một thao tác được lưu; phiên còn lại nhận lý do và tải lại ứng viên.

## Giới hạn cần đọc

- Không kiểm thử Production, đăng nhập bằng mật khẩu thật, email, tải lớn hoặc nhiều trình duyệt. HTTP/browser sử dụng phiên SQL riêng có thời hạn trên clone và thu hồi sau kiểm thử.
- Không tự chuyển lịch cũ sang mẫu mới hoặc gán tầng hồi tố. OM cần lập lịch mới đúng quy tắc để nhận giao phòng mới.
- Hai cảnh báo PURE annotation từ thư viện SignalR là cảnh báo frontend đã có, không bị che.
- Trong kiểm thử song song từng gặp file DLL bị giữ, SQL timeout/deadlock giữa suite dùng cùng clone; đã tách output build và chạy lại tuần tự/riêng. Không nuốt exception hoặc giảm assertion để làm xanh test.
- Rerun browser từng gặp sức chứa ca test đã đầy; fixture đã tăng capacity qua API trên clone, giữ nguyên giờ ca. Một lượt UI chờ5 giây chưa tải xong; lượt chạy tuần tự với timeout30 giây đã Passed. Guard Development ban đầu phát hiện pool do chính script tạo; đóng pool rồi kiểm tra lại. `sqlcmd` lần đầu không nhận đường dẫn slash; chuyển đường dẫn Windows trước khi áp thành công. Các lần dừng này chưa ghi patch dang dở.
- Server kiểm thử đã dừng sau xác minh; đây là source và database Development đã cập nhật, không phải bản deploy hay runtime Production mới.
