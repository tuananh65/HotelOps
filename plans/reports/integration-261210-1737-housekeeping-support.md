# Kết quả điều phối dọn phòng và hỗ trợ khác tầng

Status: DONE

## Hành vi bàn giao

- Mặc định chọn nhân viên phụ trách cặp tầng của phòng. Checkbox **Hỗ trợ dọn phòng** mở danh sách nhân viên cặp tầng khác đủ điều kiện.
- Hỗ trợ dành cho người rảnh hoặc chỉ có một việc tại tầng mình đang thực sự dọn. Việc mới giao hoặc đã nhận nhưng chưa bắt đầu không đủ điều kiện, theo xác nhận của người dùng.
- Mỗi nhân viên chỉ có một phòng hỗ trợ chưa hoàn thành, tính ngay từ lúc giao. Kiểm tra trên mọi việc đang mở của người đó, kể cả ca/chi nhánh khác. Hoàn thành, hủy hoặc chuyển người theo lifecycle hiện có sẽ đánh giá lại khả năng hỗ trợ.
- Giữ 20/25/30 phút và dự kiến hoàn thành sau tải hiện tại, không muộn hơn kết thúc ca trừ 10 phút bàn giao.
- Trong 60 phút giao ca, hai người phụ trách cùng rảnh và đủ thời gian có bộ chọn. Người ca trước không đủ thời gian sẽ bị loại và tự chọn ca sau. Ngoài trường hợp đó, ưu tiên người rảnh rồi người có dự kiến hoàn thành sớm nhất theo API.
- Tạo và phân công lại đều kiểm tra lại ứng viên trong transaction và khóa hiện có; danh sách cũ hoặc hai lệnh đồng thời không vượt được giới hạn hỗ trợ.
- Giao diện loại lựa chọn cũ khi đổi phòng, thời lượng, chế độ hoặc dữ liệu; làm mới theo thông báo và mỗi 30 giây.

Không đổi schema, entity, quyền hay Production. Giữ các thay đổi đã có về lịch, cặp tầng, loại Quản lý vận hành khỏi đối tượng phân ca và validation tiếng Việt. Không commit/push/deploy.

## Tệp thuộc thay đổi này

- `src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs`
- `src/HotelOps.Api/Compact/Services/HousekeepingDispatchEvaluator.cs`
- `frontend/src/compact/cleaning-dispatch-fields.tsx`
- `frontend/src/compact/cleaning-dispatch.ts`
- `frontend/src/compact/cleaning-dispatch-board.tsx`
- `frontend/tests/compact-housekeeping-dispatch.test.mjs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchEvaluatorTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchDatabaseTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchReviewTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchConcurrencyTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchSupportTests.cs` — mới
- `docs/ui/compact-ux.md`

Kế hoạch, báo cáo và nhật ký nằm dưới `plans/`. Các thay đổi có sẵn ngoài phạm vi được giữ nguyên.

## Kiểm chứng

| Kiểm tra | Kết quả |
| --- | --- |
| `dotnet build HotelOps.slnx` | Passed, 0 warnings, 0 errors |
| `dotnet test HotelOps.slnx` trên bản test cuối | 439 passed, 144 skipped, 0 failed; tổng 583 |
| Nhóm `FullyQualifiedName~HousekeepingDispatch` với cả hai biến SQL fixture | 64 passed, 0 skipped, 0 failed; gồm 33 pure và 31 SQL/concurrency |
| `node --test tests/compact-housekeeping-dispatch.test.mjs` | Passed 3/3, gồm Chromium render thật và payload tạo/giao lại với API fixtures |
| `npm.cmd run build` | Passed TypeScript/Vite |
| Kiểm tra cú pháp, Prettier và diff frontend | Passed |
| Review độc lập và code-simplifier | Không có vấn đề chặn; simplifier ran clean |
| Runtime API `/health` | `ok`, 57 tables |
| Frontend HTTP | 200 |
| GET `/api/v2/work/cleaning-dispatch` chưa đăng nhập | 401 |

144 bài skip trong full suite cần các biến môi trường database chuyên biệt; không coi skip là pass. Riêng toàn bộ 31 bài SQL/concurrency của dispatch đã chạy thành công trong lần targeted run.

Lần SQL đầu đạt 63/64, một test thiết lập trực tiếp CLEANING thành ACCEPTED sai CHECK hiện hành. Đã sửa riêng test để chạy accept/start/pause/resume/complete thật; CLEANING giữ ASSIGNED và ghi AcceptedAt trên assignment. Test còn xác nhận vật tư, upload bằng chứng, đóng interval, PENDING_INSPECTION và khả năng hỗ trợ tiếp theo. Lần chạy lại toàn bộ 64 bài đạt. Không nới CHECK hay sửa production để vượt test. Timestamp attachment được căn theo clock cố định của fixture, không dùng test này để kết luận về timestamp upload ngoài thực tế.

TRX tại `.artifacts/support-dispatch-results/support-dispatch-full.trx` và `support-dispatch-sql.trx`; log full suite tại `full-suite.log` cùng thư mục.

Frontend còn hai cảnh báo Rollup PURE annotation từ thư viện SignalR. Git cảnh báo LF/CRLF theo cấu hình checkout; không có lỗi whitespace. Cảnh báo ghi đè TRX là do chạy lại cùng tên kết quả.

## SQL và phạm vi dữ liệu

Audit read-only metadata Development xác nhận trigger/CHECK hiện hành tương thích; không cần script/schema mới. Truy vấn và race test thực thi trên clone `HotelOpsCompactCycleTest20261207`, không chạy mutation nghiệp vụ trên database Development đang phục vụ người dùng. Fixture rollback dữ liệu tạm; concurrency fixture dùng dữ liệu riêng có tag trong clone theo hợp đồng test hiện có.

Clone đã backup và RESTORE VERIFYONLY thành công trước kiểm thử. Biên nhận: `artifacts/local-runtime/support-dispatch-test-backup.json`. Backup: `C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/HotelOpsCompactCycleTest20261207_before_support_tests_20261210_174256.bak`.

## Runtime và giới hạn

Bản mới đang chạy tại <http://127.0.0.1:5173>, API <http://127.0.0.1:5081>. API PID 32784, web PID 5800; metadata lệnh/PID/thời điểm trong `artifacts/local-runtime/Development-Api.json` và `Development-Web.json`, được quản lý bởi `scripts/local/run-local.ps1`. Hai tiến trình cũ đã dừng đúng ownership; giữ hai tiến trình mới để người dùng sử dụng.

Đã kiểm tra frontend trên browser với API fixtures và service/backend với SQL thật riêng biệt. Chưa chạy trọn luồng đăng nhập/phân phòng qua HTTP bằng tài khoản người dùng trên Development; kết quả health/401 không thay thế kiểm thử đó.

AgentKit route: ak-agentkit → ak-cook; subagent backend/frontend, audit SQL, review độc lập, simplifier và counsel cho SQL test. Báo cáo thành phần: [backend](backend-261210-1737-housekeeping-support.md), [frontend](frontend-261210-1737-housekeeping-support.md). Kết quả SQL tích hợp trong báo cáo này thay thế giới hạn SQL skipped ở báo cáo worker backend.

AgentWiki publish skipped; chỉ lưu nhật ký cục bộ.
