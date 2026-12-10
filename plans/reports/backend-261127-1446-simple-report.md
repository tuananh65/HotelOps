# Backend: nhận bảo trì và báo cáo kết quả

Status: IN_PROGRESS

Hợp đồng: accept MAINTENANCE không cần lý do, atomically đặt AcceptedAt + IN_PROGRESS + ActualStartAt + một interval + ACCEPT/START audit. Giữ chống trùng, single timer, shift/role/branch, pending handover; không bàn giao sau nhận. complete yêu cầu ảnh hợp lệ gắn execution, không bắt buộc lý do/checklist; unrepairable yêu cầu lý do+ảnh, kết thúc attempt FAIL và giữ tuyến lead→OM. Không sửa HK/schema/config, không restart API5081, không ghi SQL trực tiếp; parent chạy SQL trên bản clone.

Các endpoint giữ nguyên accept, complete, unrepairable; START event có operation key riêng, ACCEPT giữ operation key client cho retry. START cũ vẫn dùng được cho assignment đã nhận trước thay đổi.

## Kết quả triển khai

Status: DONE_WITH_CONCERNS

- accept bảo trì chuyển PENDING→IN_PROGRESS; ghi AcceptedAt/ActualStartAt, một timer và ACCEPT+START trong cùng transaction. START dùng key riêng để không vi phạm unique(work, actor, operationKey); retry ACCEPT dùng key gốc không tạo thêm interval/sự kiện.
- Có timer đang mở thì từ chối nhận thêm trước khi sửa assignment. Pending handover vẫn chặn nhận/start; nhận xong không được bàn giao.
- Báo thành công vẫn xác thực ảnh thật/ownership/execution/hash nhưng không bắt buộc reason hoặc checklist. Checklist cũ chưa hoàn thành không chặn gửi kết quả. Không sửa EvidenceService/MaintenanceOutcome: luồng thất bại đã yêu cầu reason+photo, đóng timer/assignment và thông báo lead; giữ tuyến đề xuất→OM.
- Không sửa HK, schema/entities/config/frontend hoặc restart API. START endpoint giữ khả năng xử lý assignment legacy đã nhận trước thay đổi.

## Tệp sửa trong phạm vi phiên này

1. src/HotelOps.Api/Compact/Services/WorkService.cs
2. src/HotelOps.Api/Compact/Services/WorkRules.cs
3. src/HotelOps.Api/Compact/Services/WorkService.ExecutionChecklist.cs
4. tests/HotelOps.Compact.Tests/ExecutionChecklistPolicyTests.cs
5. tests/HotelOps.Compact.Tests/MaintenanceWorkflowPolicyTests.cs
6. tests/HotelOps.Compact.Tests/MaintenanceExecutionDatabaseTests.cs
7. tests/HotelOps.Compact.Tests/Note2511MaintenanceDatabaseTests.cs
8. plans/reports/backend-261127-1446-simple-report.md

Các thay đổi có sẵn trong dirty tree được giữ nguyên; không coi toàn bộ git diff là thay đổi phiên này.

## Kiểm chứng

- node --check cho hai script sửa tạm: Passed; đã xóa script sau sử dụng.
- dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --artifacts-path .artifacts/maintenance-simple-1446 --filter FullyQualifiedName~MaintenanceWorkflowPolicyTests|FullyQualifiedName~ExecutionChecklistPolicyTests: Passed 23/23.
- dotnet build HotelOps.slnx --artifacts-path .artifacts/maintenance-simple-1446 --nologo: Passed, 0 warnings, 0 errors.
- dotnet test HotelOps.slnx --artifacts-path .artifacts/maintenance-simple-1446-test --nologo: Passed 306, skipped 28, failed 0 (334 total).
- Các test SQL được skip có chủ ý do chưa đặt HOTELOPS_TASK_SUPPLY_TEST; parent thực hiện trên clone đã backup. Fixture đã cập nhật accept tự START, retry, single timer, failure reason, success reason null, không checklist và checklist legacy chưa làm.
- HTTP/live database: Not Run bởi phiên backend; không tự dùng SQL thật.

## Bàn giao tích hợp

Frontend dùng accept (không reason) rồi complete (AttachmentIds, reason optional) hoặc unrepairable (Reason 10–2000 ký tự + AttachmentIds). Cùng RowVersion/OperationKey hiện có. Chạy MaintenanceExecutionDatabaseTests và Note2511MaintenanceDatabaseTests trên clone xác nhận triggers SQL/atomic transaction và ảnh thực tế trước kết luận đầy đủ.

Unresolved: chỉ còn xác minh SQL/HTTP tích hợp do parent phụ trách; không có quyết định sản phẩm còn thiếu.
