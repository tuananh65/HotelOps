# Bàn giao backend bảo trì — 27/11/2026

Status: DONE_WITH_CONCERNS

## Đã triển khai
- Chỉ liệt kê kỹ thuật viên tài khoản/quyền/chi nhánh hợp lệ, đang WORKING trong đúng giờ ca MAINTENANCE_STAFF và đúng bộ phận còn hiệu lực. Ưu tiên không có timer đang chạy, sau đó số việc mở, rồi tên. Loại tài khoản đồng thời là OWNER hoặc MAINTENANCE_SUPERVISOR vì không được thực thi dưới luồng staff.
- API tạo có người nhận, phân công lại và đường create-repair trực tiếp đều kiểm tra lại ca. Đường create-repair dùng EligibleMaintenanceAssignee nên tự nhận guard mới, không sửa file RoomIssueActions của parent. Validation nằm trong transaction hiện có.
- Maintenance dùng request-handover / accept-handover-request trước lần nhận việc đầu tiên; chờ giám sát chặn accept/start. Giám sát nhận trả việc PENDING và đóng assignment REASSIGNED để phân lại. Role/permission, actual role shift, version, idempotency payload đều được kiểm tra. Không sửa SupervisorHandover hay CleaningContinuationAccess.
- Complete/unrepairable bắt buộc attachmentIds duy nhất, dương, có ít nhất một ảnh PNG/JPEG thật <=10 MB. Upload chỉ khi IN_PROGRESS và đúng nhân viên đã nhận việc; audit gắn work/room/assignment/START. Completion kiểm tra binding, file thực, kích thước, SHA256 và decode ảnh. Giữ ảnh đã nộp bất biến và chặn đổi tập ảnh khi replay cùng operation key.
- Giữ COMPLETED/PASS trực tiếp và independent HK readiness; không mở bước duyệt lead mới. Giữ COMPLETED/FAIL -> lead replacement/propose xác nhận với kế hoạch -> OM approve/reject và luồng lắp thiết bị thật hiện có.
- Xóa endpoint và service ghi investigation/cause; xóa request DTO không còn dùng. Giữ phương thức đọc lịch sử Investigation và toàn bộ dữ liệu cũ.

## Tệp thuộc lượt thay đổi
- Sửa src/HotelOps.Api/Compact/Services/WorkService.cs
- Sửa src/HotelOps.Api/Compact/Services/WorkService.Maintenance.cs
- Sửa src/HotelOps.Api/Compact/Services/WorkService.MaintenanceOutcome.cs
- Sửa src/HotelOps.Api/Compact/Services/WorkService.ExecutionChecklist.cs
- Sửa src/HotelOps.Api/Compact/Services/EvidenceService.cs
- Sửa src/HotelOps.Api/Compact/Services/WorkService.Investigation.cs
- Sửa src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs (chỉ bỏ route investigation)
- Xóa src/HotelOps.Api/Compact/Contracts/IncidentInvestigationContracts.cs
- Tạo src/HotelOps.Api/Compact/Services/WorkService.MaintenanceHandover.cs
- Tạo src/HotelOps.Api/Compact/Services/WorkService.MaintenanceReports.cs
- Tạo tests/HotelOps.Compact.Tests/MaintenanceWorkflowPolicyTests.cs
- Sửa tests/HotelOps.Compact.Tests/Note2511MaintenanceDatabaseTests.cs: photo fixtures thật trên đĩa, assertions thiếu ảnh/replay, handover/pending/shift; khóa clone NormSql20261127 và dùng HOTELOPS_TASK_SUPPLY_TEST, transaction rollback.
- Contract: plans/reports/backend-261127-1416-maintenance-contract.md.

## Kiểm chứng
- dotnet build HotelOps.slnx --artifacts-path F:/Hotelops2/.artifacts/maintenance-1416 -p:UseSharedCompilation=false: Passed, 0 warnings / 0 errors (lần cuối sau guard create-repair).
- Focused policy/image/HK handover/checklist tests: 47 Passed.
- dotnet test HotelOps.slnx --artifacts-path F:/Hotelops2/.artifacts/maintenance-1416 --no-build: 305 Passed / 28 Skipped / 0 Failed (333 total; final shared-source snapshot).
- node --check frontend/tests/compact-v10-flows.mjs: Passed, file hiện có không sửa; không có JS mới trong backend.
- git diff --check scoped: Passed.
- Review inline đã kiểm tra các đường tạo/phân công/handover/evidence/replay; chưa phải independent review.

## Giới hạn cần parent hoàn tất
- Không chạy HTTP hoặc restart runtime. Không thay đổi SQL/schema/entity/config/Git. Ba SQL maintenance tests cần chạy trên clone HotelOpsCompactWorkdayTestNormSql20261127 sau verified backup, cấu hình HOTELOPS_TASK_SUPPLY_TEST; toàn bộ SQL integration tests bị skip vì chưa cấu hình environment trong lượt này. Không khẳng định đã xác minh SQL/HTTP.
- SQL fixture maintenance dùng ngày 02/12/2026 và ca bao gồm 09:10; cần dữ liệu ca/role/bộ phận phù hợp trong clone. Hai test maintenance cũ đã cập nhật photo requirement, không bỏ assertion lifecycle.
- Parent tích hợp frontend gửi attachmentIds cho cả complete/unrepairable và đọc capabilities handover; ngoài frontend lỗi ảnh dùng validator hiện có nên có thể trả mã CLEANING_IMAGE_* khi file hỏng (chỉ tên mã, validation thực có hiệu lực).
- Parent cập nhật docs sản phẩm theo quyết định cuối. Không thay quy tắc HK hoặc checklist bảo trì (yêu cầu nhận chỉ bổ sung ảnh).
- Không có background process của worker còn chạy.
