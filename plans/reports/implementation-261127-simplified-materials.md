# Xác nhận vật tư buồng phòng — kết quả triển khai

Trạng thái: đã triển khai, build đạt và kiểm chứng các luồng chính trên SQL clone/API/browser. Ngày 27/11/2026.

## Nguyên nhân và hành vi mới

Luồng trước dùng giữ chỗ/tiêu hao tại thời điểm bắt đầu hoặc yêu cầu nhân viên khai báo bổ sung riêng. Vì vậy công việc cũ có giữ chỗ nhưng chưa có USE bị chặn hoàn thành; quy tắc này cũng không đáp ứng yêu cầu chỉ tiêu hao số thực tế sau xác nhận.

Luồng mới không giữ chỗ/tiêu hao khi nhận hoặc bắt đầu công việc. Bảng vật tư lấy định mức chuẩn từ dữ liệu ca/phòng; chỉ nhập số còn sử dụng được, ban đầu để trống. Theo quyết định trực tiếp của người dùng, chỉ nhận số nguyên không âm và không vượt định mức. Backend tự tính lượng cần bổ sung, không tin số tính từ client.

Xác nhận chung có nghĩa nhân viên đã bổ sung thực tế. Backend kiểm quyền, người nhận, ca, trạng thái, phiên bản và vật tư khả dụng; ghi USE bằng lượng cần bổ sung. Phiếu được khóa sau xác nhận. Tất cả bằng 0 vẫn xác nhận được, không tạo USE hoặc xuất kho. Hoàn thành cần ảnh hợp lệ và phiếu hợp lệ, không tiêu hao lại. Giữ kiểm tra giám sát, lịch sử, làm lại, báo sự cố, cấp đầu ca, bổ sung và hoàn trả.

## Hợp đồng và giao dịch

- GET/POST `/api/v2/supplies/room-assessments/{workId}`. POST nhận `operationKey`, `rowVersion`, `lines[{itemId,usableQuantity}]`; không nhận định mức, lượng cần bổ sung hoặc lượng tiêu hao từ client.
- GET trả định mức, số khả dụng, lượng thiếu, quy tắc số nguyên, trạng thái khóa/xác nhận và `legacyCompletionAllowed` do server xác định.
- `Atomic.Run` dùng transaction Serializable; khóa ứng dụng vật tư dùng chung. Phiếu, balance, USE, batch accounting và audit ghi trong cùng giao dịch; không có inventory writer thứ hai.
- Retry cùng key/người/payload trả kết quả đã ghi. Key/payload khác sau xác nhận bị khóa. HTTP hai yêu cầu đồng thời đã được kiểm chứng không trừ lặp.
- Audit `SUPPLIES_CONFIRMED` gắn công việc, phòng, nhân viên, phân công, ca và START execution. Công việc mới thiếu phiếu không được dùng bằng chứng ledger rời rạc để vượt kiểm tra.
- Không thay schema, generated entity, migration, quyền hoặc cấu hình kết nối dùng chung.

## Tương thích dữ liệu cũ

Công việc có tiêu hao lịch sử hợp lệ được đọc lại và không trừ lần hai. Công việc cũ thiếu hoặc sai bằng chứng USE được gửi ảnh hoàn thành theo quyết định người dùng; ghi `LEGACY_MATERIAL_RECONCILIATION_PENDING`, giữ nguyên custody/giữ chỗ/ledger. Giao diện giải thích chờ đối soát riêng, không ghi giả rằng phiếu đã xác nhận. Vật tư đang giữ chưa đối soát vẫn có thể chặn hoàn trả ca cũ.

Báo thiếu vật tư trước xác nhận không còn đòi reservation không tồn tại: dùng giới hạn từ định mức chuẩn và USE thực, giữ các giới hạn báo cáo/cam kết trước đó. Không giả lập kiểm kê, tồn kho hoặc tiêu hao.

## File chính của lần thay đổi này

Backend:
- `src/HotelOps.Api/Compact/Contracts/RoomSupplyAssessmentContracts.cs`
- `src/HotelOps.Api/Compact/Controllers/SuppliesController.cs`
- `src/HotelOps.Api/Compact/Services/StaffSupplyService.Assessment.cs`
- `src/HotelOps.Api/Compact/Services/StaffSupplyService.Completion.cs` (mới)
- `src/HotelOps.Api/Compact/Services/StaffSupplyService.Reservations.cs`
- `src/HotelOps.Api/Compact/Services/RoomSupplyAssessmentRules.cs`
- `src/HotelOps.Api/Compact/Services/RoomIssueQuantityRules.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.cs`

Frontend:
- `frontend/src/compact/room-material-verification.tsx` và `.css` (mới)
- `frontend/src/compact/work.tsx`, `frontend/src/compact/api.ts`
- Bỏ component kiểm đếm nhiều trường `room-supply-assessment.tsx`; bảng mới thay thế.

Kiểm thử/tài liệu:
- `TaskSupplyDatabaseTests.cs`, `LegacyCleaningShiftDatabaseTests.cs`, `RoomSupplyAssessmentTests.cs`, `RoomIssueQuantityTests.cs`, `HistoricalSupplyEvidenceTests.cs` trong `tests/HotelOps.Compact.Tests/`.
- `frontend/tests/compact-material-verification.test.mjs`, `compact-no-manual-material-verification.test.mjs`, `compact-simplified-material-live.mjs`.
- `docs/ui/compact-ux.md`; kế hoạch `plans/261127-0244-simplified-materials/plan.md`; các báo cáo liên kết dưới đây.

Các thay đổi ca tự động, ảnh hoàn thành và BF-03 đã có từ các bước trước của cùng yêu cầu được giữ; không revert các thay đổi khác đang có trong workspace.

## Kiểm chứng thực tế

- `dotnet build HotelOps.slnx --no-restore`: Passed, 0 warning/0 error.
- `dotnet test HotelOps.slnx --no-build` với HOTELOPS_TASK_SUPPLY_TEST và HOTELOPS_AUTO_SHIFT_TEST trỏ clone đã backup, chạy tuần tự: **239 Passed, 10 Skipped, 0 Failed**. TRX: `deployment/private/confirmation-test-results/simplified-final.trx`.
- SQL phủ zero/partial/full, blank/negative/fractional/above-norm, thiếu batch khả dụng, retry, rollback savepoint, hoàn trả, ca tự động, thiếu bộ đầu ca, legacy không USE và legacy USE không đầy đủ; truy vấn báo thiếu khi chưa có reservation chạy thật.
- `npm.cmd run build`: Passed. Có hai cảnh báo annotation PURE từ dependency SignalR; không phải lỗi TypeScript.
- `npm.cmd run test:compact:ci`: **19 Passed, 0 Failed**.
- HTTP/browser: bảng 5 cột, chỉ usable nhập được/ban đầu trống; nhập không trừ vật tư; confirm thực dùng, concurrent/retry không trừ lặp; khóa phiếu; không ảnh bị chặn; có ảnh hoàn thành không trừ lặp; kiểm tra FAIL/PASS, rework, zero-use và hoàn trả thực đều đã chạy trên clone.
- API chính khởi động lại PID38460 port5081; `/health` trả ok, schema3.0.0/57tables. Frontend PID24308 port5173 trả200; proxy API trả401 đúng khi không đăng nhập. User Secrets vẫn trỏ database LocalDev đã có.

## Bằng chứng và giới hạn

- [SQL](test-261127-0244-simplified-materials.md)
- [HTTP/browser](browser-261127-0244-simplified-materials.md) và [kiểm tra bổ sung cuối](browser-261127-0255-material-final.md)
- [Báo thiếu trước xác nhận](incident-261127-0244-simplified-materials.md)
- [Review ban đầu](review-261127-0244-simplified-materials.md) và [review sau sửa](review-261127-0259-material-final.md): cả ba phát hiện đã được xử lý, không xác lập blocker còn lại.

Bổ sung HTTP/browser cuối: T03 tiêu hao đủ định mức bằng luồng dọn thật; T07 hết vật tư thực, hiển thị tên/cần/khả dụng/thiếu và khóa xác nhận; T08 nhân viên yêu cầu UC-153, quản lý duyệt, kho cấp FULFILLED rồi xác nhận; bấm liên tiếp chỉ một POST/6 USE đúng lượng/1 audit, không xuất kho lại; reload giữ phiếu khóa. Mobile390px không tràn ngang.

10 test SQL ngoài phạm vi còn skip vì cần fixture riêng. T11 đã tiêm lỗi ở câu lệnh ghi audit xác nhận sau các ghi balance/USE; test kiểm thấy USE đã ghi trong transaction rồi rollback savepoint, xác minh balance/ledger/audit/tồn kho khôi phục nguyên trạng. Chưa mô phỏng crash tiến trình hoặc mất kết nối SQL. T17 legacy đang làm thiếu/sai USE đã kiểm trên SQL; riêng dữ liệu legacy đã tiêu hao đủ chỉ kiểm pure evidence và các guard/idempotency, chưa dựng riêng qua HTTP vì audit lịch sử bất biến. Các lỗi build do khóa DLL trong quá trình tích hợp và lỗi prerequisite của harness đã được ghi ở báo cáo, xử lý rồi chạy lại; không tính các lượt đó là PASS.

Không commit, push hoặc deploy. Chưa ghi lại dữ liệu vật tư lịch sử trên database chính.

Ảnh trên mobile390px: preview tải được, thay/xóa/chọn lại ảnh đạt; upload/complete thật thành công, hai activation chỉ một POST, vật tư không đổi. API clone5082 và proxy5182 đã dừng; năm token test đã revoke. Chỉ giữ API chính5081 và frontend5173 theo yêu cầu chạy dự án.
