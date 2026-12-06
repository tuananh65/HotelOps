# Review độc lập — housekeeping dispatch

## Phạm vi

- Đối chiếu `requirements.md`, `contracts.md`, `integration-findings.md`, Compact UX và ba báo cáo worker với thay đổi trong backend Compact, frontend Compact, bản vá SQL và wiring triển khai.
- Có đọc các file mới chưa tracked thuộc phạm vi. Không review tài liệu cũ ngoài phạm vi, không sửa sản phẩm/test/SQL và không thay đổi database.
- Kiểm chứng review: `node --check deployment/render-migration.mjs` Passed; `dotnet test HotelOps.slnx --no-build --no-restore --filter FullyQualifiedName~HousekeepingDispatchEvaluatorTests -v:q` Passed 24/24.
- Bằng chứng SQL do phiên chính cung cấp: apply/rollback/idempotency/integrity trên clone FinalDB Passed; database Development chưa áp patch. Các regression SQL tích hợp vẫn do phiên test riêng chạy.

## Kết luận

Pre-Landing Review: 2 issues (2 blocking, 0 informational).

Spec compliance: **FAIL** vì hai đường chạy đã nêu rõ trong hợp đồng/integration findings chưa được đáp ứng. Các phần còn lại được kiểm tra gồm evaluator read/write chung, current/next slot, overdue/unknown estimate, full cross-branch workload, overlap 60 phút, floor-pair provenance, trigger immutability, lock order, stale-candidate revalidation, reason rendering và migration wiring; không phát hiện thêm blocker có bằng chứng trong phạm vi này.

## Phát hiện blocking

### HIGH — Không thể dùng hỗ trợ khác tầng khi tái phân công công việc đang có assignment

- Bằng chứng: `src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs:101-113` loại mọi work có active assignment khỏi `DispatchQueue`. Khi API được gọi với `workId`, `DispatchState` đúng là loại chính work đó khỏi tải nhân viên (`:65`), nhưng `EvaluateDispatch` lại chỉ quyết định `canSupport` bằng cách tìm room trong board (`:215-224`). Room của work đang tái phân công không có trong queue nên `room == null`, `canSupport == false`, và mọi request `support=true` bị trả `CLEANING_SUPPORT_NOT_REQUIRED`.
- Tác động: supervisor có thể tái phân công trong cùng cặp tầng, nhưng không thể chuyển một cleaning/rework đang được giao sang nhân viên hỗ trợ ở cặp khác, kể cả khi dự báo của cặp gốc đã quá tải và ngoài 60 phút overlap. Điều này vi phạm `contracts.md:31-32,43`: `workId` phải scope reassignment và server phải đánh giá lại support/forecast khi ghi.
- Tái hiện: tạo work phòng cặp A có active assignee; làm cặp A không thể hoàn thành room đó trong ca, giữ cặp B còn sức chứa, ngoài overlap; gọi `GET ...cleaning-dispatch?...&workId=<id>&support=true`. Kết quả hiện tại không có candidate và báo support không cần thiết.
- Fix: khi có `workId`, đưa chính target room vào forecast dưới dạng hypothetical queue item đúng vị trí priority/arrival, đồng thời vẫn loại target work khỏi load của assignee hiện tại. Không đưa các active assignment khác vào queue. Dùng kết quả hypothetical này để tính `canSupport`, rồi giữ evaluator/lock hiện tại cho write path.
- Regression cần có: support reassignment thành công; support reassignment bị từ chối trong overlap; stale support reassignment bị từ chối nếu forecast thay đổi trước submit; target work chỉ được tính đúng một lần.

### HIGH — Personal board làm mất current/next và cặp tầng ngay sau giờ ca

- Bằng chứng: `DispatchState` chỉ lấy duty có shift active, `WORKING`, đúng ngày (`src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs:40-41`), rồi tiếp tục lọc `Start <= now < End` (`:60`). `BuildDispatchBoard` chỉ dựng personal group khi actor còn nằm trong `snapshot.Staff` (`:140-141`) và current/next cũng chỉ lấy từ cùng snapshot (`:159-163`). Vì vậy một nhân viên vẫn có active cleaning/rework sau giờ ca sẽ nhận `groups=[]`, `currentWorkId=null`, `nextWorkId=null`.
- Tác động: UI cá nhân báo “Chưa có công việc” và “Chưa có cặp tầng phụ trách” trong khi assignment vẫn active. Luồng thực thi hiện có chủ ý cho phép hoàn tất công việc overtime qua `CleaningContinuationAccess`; board vì thế mâu thuẫn với chính luồng execution và với cảnh báo bắt buộc trong `integration-findings.md` về current/next sau shift.
- Tái hiện: giao và start cleaning cho HK trong ca; đẩy server clock qua `shift.EndMinute` nhưng chưa complete/end active work; gọi `GET ...cleaning-dispatch-board?personal=true`. Current work biến mất.
- Fix: tách projection cá nhân khỏi danh sách nhân sự đủ điều kiện nhận việc mới. Với `personal=true`, lấy own active cleaning/rework assignments trước, dùng immutable `WorkAssignment.WorkdayAssignmentId` để khôi phục cặp tầng/ca đã ghi nhận và trả own current/next sau giờ ca. Waiting rooms vẫn read-only và chỉ của cặp đó; actor ngoài active shift không được trở thành dispatch candidate mới.
- Regression cần có: current overtime sau shift end; accepted next cùng provenance; không rò staff/room cặp khác; personal board không khiến actor hết ca đủ điều kiện nhận assignment mới.

## Rà soát rủi ro còn lại

- Concurrency/lock order: create/assign cleaning lấy `HotelOps.Workday` trước supply lock; evaluator write chạy trong Serializable transaction. Không thấy đảo lock trong thay đổi được review.
- Room turnover: create được serialize và kiểm tra lại room/turnover; assign kiểm tra turnover hiện tại trong transaction.
- Trigger/schema: provenance và floor duty immutable; legacy null rows được giữ; patch có guard partial schema và deployment renderer nối delta cho `schema-only`, `v3`, `housekeeping`.
- Security/data exposure: endpoint đều `[Authorize]`; supervisor board/candidate yêu cầu role+permission+branch, personal board lọc phía server. Không thấy IDOR hoặc dữ liệu staff toàn branch lọt qua personal response.
- UI stale state: query dùng `AbortController`, selection gắn với exact path, và write path đánh giá lại atomically. Reason codes hiện dùng message server hoặc mapping tiếng Việt.

## Câu hỏi chưa giải quyết

- Không có câu hỏi nghiệp vụ. Hai lỗi trên có hướng sửa xác định từ hợp đồng hiện tại.

Status: DONE_WITH_CONCERNS
Summary: Review phát hiện 2 blocker chức năng: cross-floor support không hoạt động cho reassignment và personal board mất work đang tiếp tục sau giờ ca.
Concerns/Blockers: Cần sửa và chạy lại regression SQL/API cho hai đường chạy trước khi bàn giao.
