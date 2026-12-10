# Kiểm thử vật tư đơn giản — bàn giao tích hợp

Authority: attachment 3d19c32c-c03b-4edc-9822-6d1078580e5c/Pasted text.txt, thay thế yêu cầu tiêu hao toàn định mức khi start.

Đã sửa tests/HotelOps.Compact.Tests/TaskSupplyDatabaseTests.cs, AutomaticShiftDatabaseTests.cs và RoomSupplyAssessmentTests.cs. LegacyCleaningShiftDatabaseTests.cs giữ nguyên ngoại lệ legacy đã được parent giao.

Backup trước fixture: deployment/private/before-manual-removal-auto-20261127.bak tồn tại 39,938,560 bytes; RESTORE VERIFYONLY WITH CHECKSUM chạy thành công (The backup set on file 1 is valid). Chỉ cấu hình clone HotelOpsCompactWorkdayTestAuto20261126, không ghi database chính/schema. Tất cả fixture mới giữ outer transaction rollback.

## Kết quả thực tế
- node --check: PASS cho hai script chỉnh test trong deployment/private; không sửa JavaScript sản phẩm.
- dotnet build HotelOps.slnx -p:UseAppHost=false --no-restore: FAILED trong lúc backend đang tích hợp: CS1061 RoomAssessment/ConfirmRoomAssessment chưa xuất hiện tại lần build đầu; WorkService.cs:410 gọi ConsumeAtStart và :425 gọi Consume đã gỡ.
- dotnet test HotelOps.slnx -p:UseAppHost=false --no-restore --filter 'FullyQualifiedName~TaskSupplyDatabaseTests|FullyQualifiedName~LegacyCleaningShiftDatabaseTests|FullyQualifiedName~AutomaticShiftDatabaseTests|FullyQualifiedName~RoomSupplyAssessmentTests': FAILED compilation do hai lời gọi WorkService kể trên. Backend đã bổ sung Assessment lúc lần test chạy, nhưng CS8602 tại Assessment.cs:111 và CS8604 tại :115 cũng được quan sát.
- Không test nào được thực thi. Không báo PASS cho nghiệp vụ. API/browser chưa chạy. Không có process nền do agent khởi tạo.

## Coverage đã viết, toàn bộ NOT RUN
- T01/T02/T03: cùng snapshot cấp đầu ca thật, xác nhận đủ/thiếu một phần/thiếu toàn bộ; kiểm Used đúng actual, ledger USE chỉ cho dòng dương; StockMovements không đổi sau confirm. AutomaticShift kiểm start không reserve/consume và GET không mặc định usable.
- T04/T05/T06: âm/null/vượt định mức bị từ chối không có USE. Decimal 0.5 bị từ chối khi unit policy chưa xác nhận. DTO JSON phân biệt omitted/null với 0.
- T07: expired custody không đủ => STAFF_SUPPLIES_INSUFFICIENT, không ghi USE hay tự xuất kho. Chưa kiểm nội dung UI guidance UC-153.
- T09: retry cùng key giữ nguyên ledger; key khác nhận MATERIAL_CONFIRMATION_LOCKED, ledger không nhân đôi. GET sau confirm readonly.
- T11: savepoint rollback sau confirm khôi phục Used, Reserved, USE và SUPPLIES_CONFIRMED. Đây là rollback transaction integration, chưa fault-inject writer thực tại giữa chừng.
- T14: gọi ValidateForCompletion sau confirm, Used và warehouse movements không đổi. Parent cần cung cấp hook; chưa chạy full completion endpoint.
- T15: End canonical writer trả dương toàn bộ kit chưa dùng, RETURN document và warehouse movement thật; fixture chuyển task qua PENDING_INSPECTION để hết blocker, không coi là test completion.
- T17: retained legacy test xác nhận disposition LEGACY, ledger/balance/reservation rowversion không đổi và expired shift bị chặn.

## Gaps cần parent hoàn tất
T08 combined real refill→confirmation; T10 two-connection concurrent confirmation; T12/T13 photo completion; T16 rework; T18 inspection. T11 cần mạnh hơn bằng failure injection giữa ledger/custody nếu có thời gian. Không có assertion nào được hạ để che lỗi sản phẩm. Không mutation-check phiên bản cũ.

Contract source: plans/reports/backend-261127-0226-simplified-materials.md và RoomSupplyAssessmentContracts.cs. API dùng ConfirmRoomAssessment (không phải AssessRoom). DTO IntegerOnly nullable vì catalog thiếu unit policy, không giả định unit đầu tiên là nguyên. Tests đã điều chỉnh AcceptedAt để fixture đúng task đang thực thi.

Rerun sau parent sửa WorkService: đặt HOTELOPS_AUTO_SHIFT_TEST và HOTELOPS_TASK_SUPPLY_TEST = Server=localhost;Database=HotelOpsCompactWorkdayTestAuto20261126;Integrated Security=True;TrustServerCertificate=True. Không gửi connection tới db chính. Cần fix các lỗi fixture thực tế nếu test lần đầu phát hiện; chưa biết trạng thái xanh.
