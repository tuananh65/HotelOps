# Backend điều phối hỗ trợ buồng phòng — 10/12/2026

Status: DONE_WITH_CONCERNS

## Đã triển khai

- Phân công mặc định vẫn lọc đúng cặp tầng. Chế độ hỗ trợ chủ động tìm người khác cặp tầng, không còn bắt buộc dự báo quá tải hoặc ở ngoài thời gian giao ca.
- Hỗ trợ chỉ cho người rảnh hoặc đúng một CLEANING/REWORK đang IN_PROGRESS tại tầng thuộc ca hiện tại, có provenance không phải hỗ trợ. Việc mới giao/đã nhận nhưng chưa bắt đầu, ON_HOLD, nhiều việc, tầng không xác định hoặc công việc không thuộc ca/tầng/chi nhánh hiện tại đều không đủ điều kiện hỗ trợ mới.
- Đọc IsCrossFloorSupport trên toàn bộ việc CLEANING/REWORK chưa hoàn thành của nhân viên, không lọc theo chi nhánh/ca công việc. Bất kỳ việc hỗ trợ ACTIVE còn ASSIGNED/PENDING_ACCEPTANCE/ACCEPTED/IN_PROGRESS/ON_HOLD đều chặn hỗ trợ mới bằng CLEANING_SUPPORT_ALREADY_ASSIGNED, kể cả ca cũ/tầng đã đổi. Hoàn thành, hủy hoặc phân công khỏi người đó giải phóng giới hạn.
- Giữ các kiểm tra quyền, ca đang hoạt động, phạm vi, quá hạn, thiếu ước tính và hạn kết thúc ca trừ 10 phút; lịch dự kiến 20/25/30 phút bắt đầu sau tải hiện tại. Giữ overlapActive làm thông tin và giữ dự báo quá tải trên board.
- Cả tạo mới và phân công lại đã gọi RequireDispatchAssignee trong transaction serializable, sau khóa transaction toàn cục HotelOps.Workday hiện có. Kiểm tra mới chạy cùng đường đó; không thêm một kiểm tra chỉ ở GET. Mã lỗi command lấy theo đúng nhân viên được chọn thay vì lỗi của ứng viên khác.
- Không đổi shape DTO. isBusy/currentWorkId/nextWorkId/isSupport giữ ý nghĩa; canRequestAssistance của màn giám sát cho phép lựa chọn chủ động khi tầng hợp lệ. Không thay schema, entity, quyền hoặc cấu hình dùng chung.

## Tệp

- src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs
- src/HotelOps.Api/Compact/Services/HousekeepingDispatchEvaluator.cs
- tests/HotelOps.Compact.Tests/HousekeepingDispatchEvaluatorTests.cs
- tests/HotelOps.Compact.Tests/HousekeepingDispatchDatabaseTests.cs
- tests/HotelOps.Compact.Tests/HousekeepingDispatchReviewTests.cs
- tests/HotelOps.Compact.Tests/HousekeepingDispatchConcurrencyTests.cs
- tests/HotelOps.Compact.Tests/HousekeepingDispatchSupportTests.cs (mới)

## Kiểm chứng

- `dotnet build HotelOps.slnx --artifacts-path .artifacts/support-dispatch-tests --no-restore`: **Passed, 0 warnings, 0 errors**.
- `dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --artifacts-path .artifacts/support-dispatch-tests --filter FullyQualifiedName~HousekeepingDispatch --logger 'console;verbosity=minimal' --no-restore`: **Passed 33, Failed 0, Skipped 31, Total 64**. API và test project biên dịch thành công, không có compiler warning trong output.
- Test SQL có điều kiện đã bổ sung: việc local phải bắt đầu; hỗ trợ theo từng trạng thái gồm REWORK pending; giải phóng khi hoàn thành/hủy/phân công lại; candidate cũ; ON_HOLD và đổi tầng; hỗ trợ ca cũ; hai create đồng thời và hai reassign đồng thời.
- **31 test SQL/concurrency bị skip**, do không cấu hình HOTELOPS_DISPATCH_TEST và HOTELOPS_DISPATCH_CONCURRENCY_TEST. Chưa xác minh query SQL, trigger, HTTP thực tế hoặc cạnh tranh bằng hai phiên SQL trên môi trường này. Không ghi database.
- Lần restore đầu bị sandbox chặn đọc NuGet.Config; chạy lại với quyền được công cụ phê duyệt đã restore/compile/test thành công. Các lần sau dùng --no-restore.
- `git diff --check` không có lỗi whitespace; Git có cảnh báo chuyển LF thành CRLF theo cấu hình checkout.
- `node --check deployment/generate-cycle-timezones.mjs`: Passed; đây là script hiện có, không phải phép kiểm cú pháp C#. C# đã được compiler kiểm khi test.
- Output riêng trong .artifacts/support-dispatch-tests, không khởi động/dừng API hoặc ghi đè binary đang chạy. Không commit/push/deploy.

## Giới hạn bàn giao

Controller tiếp tục kiểm chứng tích hợp frontend và toàn bộ solution. Các test SQL/concurrency đã biên dịch nhưng chưa thực thi, không coi skip là pass. Tài liệu UX/database do controller phụ trách đồng bộ quyết định mới.

Câu hỏi còn mở: không.
