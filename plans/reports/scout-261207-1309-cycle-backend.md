# Scout backend chu kỳ 3 ca HK qua nửa đêm

Ngày: 07/12/2026. Phạm vi: đọc mã nguồn; chỉ tạo báo cáo này. Không sửa production, không chạy build/test/API/SQL.

## Kết luận

Quy ước được giao là `WorkDate` = ngày bắt đầu; ca 00:00–09:00 `(0,540)`, 08:00–17:00 `(480,1020)`, 16:00–01:00 hôm sau `(960,1500)`. Chu kỳ có đúng 60 phút giao nhau tại 00:00–01:00, 08:00–09:00, 16:00–17:00, mỗi ca 540 phút. Các phép `WorkDate + EndMinute` hiện có xử lý được 1500; các bộ lọc chỉ lấy cùng ngày và kiểm tra trùng ca cùng ngày thì không.

Lỗi nghiêm trọng sau 00:00: quyền command có thể cho phép ca đêm còn hiệu lực, nhưng `CurrentCleaningShift` loại ca đó. `RequireExistingCleaningExecution` cũng thất bại vì ngoại lệ tiếp tục sau ca chỉ hợp lệ khi đã thực sự hết giờ. Vì vậy nhận/bắt đầu/tiếp tục/hoàn thành công việc đang trong ca có thể bị chặn. Điều phối đồng thời bỏ mất nhân viên ca đêm và không nhận ra khoảng overlap lúc nửa đêm.

## Bản đồ điểm cần sửa

Đường dẫn tương đối dưới đây có tiền tố `src/HotelOps.Api/Compact/` trừ khi ghi khác.

| Owner | Bằng chứng | Thay đổi nhỏ nhất |
|---|---|---|
| `Services/WorkService.Cleaning.cs:10–25` | `CurrentCleaningShift`: `a.WorkDate == date`, `StartMinute <= minute < EndMinute`. Comment hiện nói ca hôm qua không hợp lệ. | Query lấy hôm nay và hôm qua với offset phút 1440 cho ca hôm qua, chỉ khi interval thực sự phủ thời điểm hiện tại; giữ WORKING/StartedAt/EndedAt và scope. Không lấy mọi ca WORKING hôm qua vì HK quá hạn còn mở. |
| `Services/WorkService.Cleaning.cs:44–67` | `RequireExistingCleaningExecution`, `CleaningCreationOptions` dùng query trên. | Sửa helper là đủ; không mở rộng ngoại lệ ngoài ca. |
| `Services/WorkService.cs:202–207,235,287,443–444` | CandidateRows, Create, chọn department và accept/start/resume/pause/complete đều phụ thuộc helper. | Regression toàn bộ các caller, không viết lại workflow. |
| `Services/WorkService.Dispatch.cs:29–91` | Nhân viên chỉ lấy `WorkDate == date`; projection dùng biến `date` thay ngày của assignment. Definitions overlap cũng chỉ kiểm tra assignment ngày hôm nay. | Lấy ngày hôm qua/hôm nay, project `a.WorkDate`, tính boundary từng row. Overlap dùng distinct `(ShiftId,WorkDate)` từ assignment không CANCELLED và shift/role active; không đếm từng nhân viên làm thành nhiều ca. Tính start/end trên WorkDate thật. |
| `Services/WorkService.Dispatch.cs:136, BuildDispatchBoard, EvaluateDispatch` | Buffer cuối ca 10 phút, hàng chờ và cấm hỗ trợ khi overlap dựa snapshot. | Giữ buffer 10 phút trừ một lần; snapshot đúng sẽ sửa kết quả downstream. Vẫn tính overlap khi ca có assignment nhưng không có nhân viên đủ điều kiện. |
| `Services/WorkdayService.cs:68–71,106` | `Candidates` và `Assign` chống trùng chỉ cùng WorkDate, so phút thô. | Dùng interval tuyệt đối, kiểm tra cả assignment D-1/D/D+1 (đối với cùng timezone/giới hạn ca <24h). Giữ không CANCELLED kể cả ENDED. Kiểm tra writer dưới workday lock. |
| `Services/WorkdayService.Scheduling.cs:52–59` | `BatchCandidates` có cùng lỗi; `AssignBatch` tin vào batch candidates. | Dùng cùng một overlap helper/query với single candidates/writer để không lệch quyết định. Không bỏ kiểm tra sức chứa theo `(ShiftId,WorkDate)`. |
| `Services/WorkdayService.Scheduling.cs:SaveShift` | `EndMinute <= 1440` chặn 1500. | Cho phép encoding qua ngày đúng phạm vi HK được xác nhận; không vô tình mở quy tắc ca mới cho Reception/Maintenance/Storekeeper. |
| `Services/WorkdayService.Floors.cs:18–30,52–82` | Chỉ tìm ca trước có StartMinute nhỏ hơn; không kiểm vòng cuối→đầu, không đếm đúng ba. | Thay validation tuyến tính bằng invariant chu kỳ 3 ca trên cùng branch/department/role, kiểm tra cuối→đầu với +1440. Bảo vệ đường thêm mới, sửa, kích hoạt, vô hiệu và phân công mới. |
| `Services/WorkService.Housekeeping.cs:40–59` | `Housekeepers` hiển thị shifts chỉ theo ngày bắt đầu được chọn. | Nếu màn hình này dùng như danh sách nhân viên đang trực thì cần thêm carry-over còn hiệu lực và WorkDate trong response. Nếu là lịch theo ngày bắt đầu, giữ filter; không tự thay ngữ nghĩa lịch. UI owner xác nhận cách dùng. |
| `database/patches/20261206_housekeeping_dispatch.sql:16–71` | `TR_workday_shift_definition` và `TR_workday_floor_scope` kiểm overlap tuyến tính; trigger chống trùng cũng `a.work_date=i.work_date`. | Cần patch tương ứng cho chu kỳ và interval qua ngày; kiểm cả INSERT và chuyển trạng thái/định nghĩa có ảnh hưởng theo contract được chọn. Không sửa script cũ để giả vờ DB đã nâng cấp. |

## Các owner đã tương thích: tránh sửa rộng

- `Security/Access.cs`: không lọc ngày; gọi `ShiftCommandAccess` và ngoại lệ `CleaningContinuationAccess`. Không đổi grants/role bypass.
- `Security/ShiftCommandAccess.cs:18–25,44–49`: `Covers` dùng WorkDate thật và thêm một ngày nếu end<=start; `CanOperate` không lọc ngày. Dùng 1500 đã đúng. **Giữ tương thích end<=start**, vì `tests/HotelOps.Compact.Tests/ShiftCommandPolicyTests.cs` đã kiểm ca 22:00–06:00 encoding cũ.
- `Security/CleaningContinuationAccess.cs`: load ca chứa thời điểm START thật rồi kiểm `Covers(started)` và `!Covers(now)`. Không cần đổi; sửa CurrentCleaningShift để ca 00:30 còn hiệu lực đi theo đường bình thường. Giữ các điều kiện assignment, vật tư, role và ownership.
- `Services/WorkdayAuthority.cs:17–25`: không lọc ngày; boundary từ WorkDate, 1500 đã hoạt động.
- `Services/WorkdayService.Personnel.cs:28–40`: không lọc ngày; `ShiftCommandAccess.Covers` tính working đúng.
- `Services/WorkdayService.CommandAccess.cs:19–29`: lấy ca WORKING không theo ngày và dùng Boundary; nhận đúng 01:00 hôm sau. Giữ thông báo ca cũ chưa kết thúc, ca nhánh khác và custody.
- `Services/ShiftExpiryService.cs:21–43,70–82,98–107,157–175`: Synchronize lấy candidate date UTC ±1, TryStart/expiry đều dùng Boundary(WorkDate,minute,timezone). 1500 không cần sửa. HK WORKING **không tự kết**; thông báo chưa hoàn thành chỉ sau giờ kết; PLANNED quá giờ 1h mới CANCELLED; non-HK vẫn auto-end. Giữ global one-WORKING-per-user, lock order và chống backdate.
- `Services/StaffSupplyService.cs:ActiveShift` và `Services/RequestWorkflowService.cs:ActiveAllocation,ActiveQueueHandlers`: không lọc WorkDate==today; `AddMinutes(EndMinute)` đã qua ngày đúng. Refill chặn đúng 01:00; allowFinishing giữ ngoại lệ cũ. `RequestWorkflowService.RefillOptions.cs` chỉ trả WorkDate, không có boundary lỗi.
- `Services/WorkService.SupervisorHandover.cs`: không lọc ngày. Giám sát qua ShiftCommandAccess; HK chỉ yêu cầu bàn giao trước acceptance, không tự chuyển công việc đang chạy. Ca overlap không phải ủy quyền thêm một quy trình bàn giao. Giữ nguyên.
- `Services/WorkService.MaintenanceHandover.cs:12–30`: có sẵn predicate hôm nay/hôm qua +1440, là mẫu local cho CurrentCleaningShift. Không sửa nghiệp vụ maintenance.
- `Services/RoomService.Attendance.cs:12–27`: có bộ lọc cùng ngày nhưng **chỉ RECEPTION**. Không thuộc HK; không sửa chỉ vì tìm thấy. Dùng regression để giữ hành vi role khác.
- `Services/WorkService.Maintenance.cs`: danh sách ngày có purpose khác, CurrentMaintenanceShift đã hỗ trợ qua ngày; không mở rộng scope.

## Giờ công, lịch sử và báo cáo

- `Services/WorkdayService.Hours.cs:17–50`: duration `EndMinute-StartMinute` = 540 cho cả ba. Theo `WorkDate` cộng vào ngày/tuần bắt đầu; giữ cảnh báo >480 phút/ngày và >2400 phút/tuần, token xác nhận, audit. Mỗi ca 9h phải xác nhận vượt 8h, không lặng lẽ sửa ngưỡng. Năm ca =2700 phút, cảnh báo tuần. Tuần qua tháng/năm vẫn lấy thứ Hai đúng.
- `Services/WorkdayService.Summary.cs`: toàn bộ thời gian thực `EndedAt-StartedAt` của ENDED tính vào WorkDate; WORKING không cộng giờ. Với contract ngày bắt đầu, giữ nguyên. Ngày mới không cộng lại phần 00:00–01:00. Chỉ thay nếu user xác nhận phân bổ giờ theo từng ngày lịch.
- `Services/WorkdayService.cs:Week`: lịch tuần lọc WorkDate trong tuần là đúng; `activeRows` độc lập ngày nên ca chủ nhật còn mở vẫn có thể kết khi xem tuần sau.
- `Services/InsightService.Personal.cs:33`: trả ca hôm nay **hoặc mọi WORKING** hoặc lịch PLANNED 7 ngày tới; ca đêm không mất trên dashboard. Metrics assignedToday/completedToday theo event timestamp trong ngày, giữ nguyên.
- `Services/InsightService.cs:46–54,116–117` và `Services/InsightService.OwnerReports.cs:89–96`: weekly schedule/underfilled/attendance export đều theo WorkDate. Giữ ngày bắt đầu; tránh đổi thành attendance đang trực. Legacy active template có thể làm tăng underfilled nếu cắt đổi không xử lý đúng danh sách active.
- `Services/InsightService.OperationsEvents.cs`: lọc event timestamp và hiển thị WorkDate gốc; không đổi.
- `Services/WorkService.Housekeeping.cs:HousekeepingHistory`: CompletedAt theo ngày hoàn thành thực, không theo WorkDate; giữ nguyên. Công việc ca D hoàn thành 00:30 D+1 thuộc lịch sử hoàn thành D+1, còn attendance thuộc D.

## Helper tối thiểu và bảo vệ lịch sử

1. Tái dùng `ShiftExpiryService.Boundary` cho biểu diễn end>1440 hoặc tạo utility nhỏ cho interval `(WorkDate,start,end,timezone)` và overlap strict `aStart<bEnd && bStart<aEnd`. Nếu hợp nhất với Covers phải bảo toàn legacy end<=start đã có test.
2. Với query EF của CurrentCleaningShift, predicate hôm nay/hôm qua minh bạch dễ dịch SQL; không chèn helper C# không dịch được vào IQueryable. Với dispatch, lọc date coarse trên SQL rồi dựng interval bằng WorkDate thật trong bộ nhớ.
3. Với candidate overlap có lịch ở nhiều chi nhánh: hiện tại busy query không giới hạn branch, nhưng so phút thô bỏ qua timezone. Helper nên so UTC của từng branch, hoặc chứng minh tất cả branch cùng timezone trước khi dùng arithmetic phút/ngày. Không bóp scope về branch hiện tại vì sẽ cho phân ca trùng ở nhánh khác. D-1..D+1 chỉ đủ khi timezone giống nhau và duration bị chặn; nếu hỗ trợ timezone khác, cửa sổ coarse phải đủ rộng rồi kiểm UTC.
4. Không sửa giờ của template đã có assignment. `SHIFT_HISTORY_DEFINITION_LOCKED` và SQL trigger bảo vệ đúng. Không đổi WorkDate assignment cũ, không suy diễn/end-normalize dữ liệu đã lưu, không tự backfill cặp tầng.
5. Chuyển từ template cũ sang đúng ba template active cần một contract nguyên tử hoặc giai đoạn cấu hình rõ: không yêu cầu đủ ba sau từng lần tạo nếu UI chỉ tạo từng ca; nhưng không cho phân lịch mới vào chu kỳ thiếu ca/sai vòng. Không vô hiệu template còn PLANNED/WORKING; HK cũ còn mở có thể chặn chuyển đổi. Không tự kết/hủy/chuyển assignment để vượt guard.
6. Entity `Entities/Workday.cs` đã dùng int EndMinute, DbContext `Data/HotelOpsCompactDbContext.Workday.cs` không có giới hạn 1440 ở EF. Không cần sửa entities/schema shape. CHECK SQL có thể chặn; `scripts/database/compact-v2/06_Workday.sql:16` chứng minh CHECK lịch sử <=1440 **nhưng không phải source hiện hành để áp dụng**. Docs/database/housekeeping-dispatch.md chỉ định FinalDB và patch hiện hành. Chưa đọc catalog/live DB hoặc FinalDB ngoài workspace, cần DB owner xác minh constraint thật.

## Kiểm chứng cần bổ sung

- Pure cycle: ba interval chuẩn, đúng 60 phút ở cả ba điểm nối; reject 2/4 ca, gaps, overlap 59/61, sai scope; không ảnh hưởng non-HK.
- Boundary Asia/Ho_Chi_Minh/SE Asia Standard Time: 23:59:59,00:00,00:59:59,01:00; tương tự 08:00/09:00 và16:00/17:00. Đặc biệt D cuối tháng/năm, chủ nhật→thứ Hai. End exclusive.
- API/DB candidates và assign single/batch: ca D16–D+1 01 xung đột D+1 00–09 theo **cả hai chiều tạo**; ca kết đúng khi ca khác bắt đầu không overlap. CANCELLED không chặn; ENDED vẫn chặn phân trùng lịch. Kiểm timezone nhánh khác, concurrency và không thay rowversion/hours audit contract.
- Cleaning runtime: nhân viên ca đêm được accept/start/complete tại 00:30, vẫn cần active role/member/grant/floor; ca hôm qua đã quá 01:00 không nhận mới; việc đã bắt đầu được tiếp tục theo ngoại lệ cũ. Create/candidate/dispatch phải thống nhất.
- Dispatch overlap: false23:59,true00:00,true00:59:59,false01:00; ca thiếu nhân viên eligible vẫn tạo overlap nếu có assignment không CANCELLED; nhiều nhân viên cùng ca không đếm thành nhiều ca. Ca bắt đầu/hết giờ projected theo WorkDate; job phải hoàn tất trước00:50 cho ca kết01:00; buffer 10 phút chỉ một lần; cấm cross-floor support trong overlap, cho lại sau overlap nếu quá tải.
- Handover supervisor trước acceptance ở00:30; vẫn chặn bàn giao sau accepted/started; no duplicate event; bảo toàn version/idempotency/role.
- Auto start expiry: nhân viên ca D hoạt động00:30, không bắt đầu ca đã hết; HK không tự ENDED01:00; thông báo expired đúng01:00; planned cancel02:00; non-HK unchanged; ca cũ chưa kết tiếp tục chặn auto start ca mới cùng user.
- Hours: duration540; daily9h warning; 5 ca45h warning; token invalidated khi lịch đổi; attendance ENDED xuyên nửa đêm cộng đúng ngày bắt đầu, không double count và WORKING không cộng.
- Supply/refill/current command access00:30 cho phép,01:00 chặn nhận mới nhưng giữ finishing/handover/end cũ.
- Database patch: CHECK accepts1500 đúng HK và rejects định nghĩa ngoài contract; trigger trực tiếp ngăn overlapping D/D+1; lịch sử immutable; patch idempotent, rollback/backup rehearsal và SchemaGate đúng marker.

Test owners có sẵn: `tests/HotelOps.Compact.Tests/{WorkdayTests,WorkdayCandidateTests,WorkdayHoursTests,ShiftExpiryTests,ShiftCommandPolicyTests,AutomaticShiftDatabaseTests,ShiftAccessNoticeDatabaseTests,HousekeepingShiftClosureTests,CleaningContinuationPolicyTests,LegacyCleaningShiftDatabaseTests,HousekeepingDispatchDatabaseTests,HousekeepingDispatchEvaluatorTests,HousekeepingDispatchConcurrencyTests}.cs` và fixture tương ứng. Chưa chạy test nào trong scout.

## Phân chia ownership đề xuất

- Scheduling/helper owner: `WorkdayService.cs`, `.Scheduling.cs`, `.Floors.cs`, utility nhỏ và test schedule/hour. Chốt utility signature trước khi runtime owner gọi.
- Runtime owner: `WorkService.Cleaning.cs`, `.Dispatch.cs`, tests dispatch/overnight; `Housekeepers` chỉ đổi khi xác định UX cần live carry-over. Không chạm Access/grants/supplies nếu tests chứng minh đã đúng.
- DB owner: patch mới, SchemaGate/SQL contract, test trigger/constraint và rehearsal; đồng bộ helper overlap/role range với scheduling owner. Giữ generated entities.
- UI/docs owner riêng: nhãn `01:00 (+1 ngày)`, ngày bắt đầu, dialog xác nhận9h, cấu hình đúng ba ca và cutover được chọn; báo cáo/weekly không tự đổi nghĩa.

## Chưa xác minh / quyết định còn thiếu

- Catalog DB/FinalDB hiện hành chưa được đọc; CHECK <=1440 là evidence script lịch sử, chưa phải kết luận live DB.
- Cần controller chốt quy trình chuyển đổi mẫu cũ có lịch mở sang đúng ba ca, và scope chính xác của “3 ca” theo branch/department HK. Không suy đoán được từ yêu cầu delegated.
- Housekeepers theo ngày hiện là lịch bắt đầu hay danh sách trực hiện tại: cần UI owner truy caller.
- Build/Test/API/DB: Not Run (đúng phạm vi read-only). Không có JS thay đổi nên node --check không áp dụng.

Status: DONE_WITH_CONCERNS
Summary: Đã lập bản đồ đầy đủ các owner thời gian backend, chỉ ra các lỗi cùng ngày gây mất ca sau nửa đêm và đề xuất sửa query/overlap tối thiểu, giữ lịch sử cùng hành vi role khác.
Concerns/Blockers: Chưa kiểm catalog/live DB; cutover template cũ và ý nghĩa màn hình Housekeepers cần chốt ở controller.
