# Norm lifecycle regression tests

Status: BLOCKED

Đã cập nhật đúng 3 file kiểm thử được giao:
- `tests/HotelOps.Compact.Tests/TaskSupplyDatabaseTests.cs`: bỏ kỳ vọng xác nhận thủ công; kiểm tra endpoint service cũ bị retired, preview không tiêu hao, hoàn tất đủ định mức, gọi lại không tạo USE trùng, lỗi audit sau ghi được rollback bởi giao dịch ngoài, hết hạn batch báo thiếu UC-153 không phát sinh stock movement/USE, cuối ca trả hết dù công việc chưa xong, lặp cleanup không trả trùng, yêu cầu cấp bù được CANCELLED/clear queue/handler với audit hệ thống và giữ dòng/lịch sử.
- `tests/HotelOps.Compact.Tests/LegacyCleaningShiftDatabaseTests.cs`: công việc bắt đầu ngày trước phải tiêu hao đủ định mức từ ca đang WORKING, không legacy bypass, giữ nguyên USE của các công việc lịch sử, kiểm tra ngoài ca bị từ chối.
- `tests/HotelOps.Compact.Tests/AutomaticShiftDatabaseTests.cs`: fixture ngày 28/11 tránh trùng lịch hiện hữu ngày 27; ca cũ phải CLOSED và không còn pendingReconciliations; bỏ gọi confirm thủ công; tuần tự bằng collection SQL hiện hữu.

`RoomSupplyAssessmentTests.cs` và `HistoricalSupplyEvidenceTests.cs` không sửa: serialization của dữ liệu lịch sử và kiểm tra USE khớp reservation vẫn hợp lệ.

Build: FAILED. Chạy `dotnet build HotelOps.slnx --artifacts-path F:/Hotelops2/plans/reports/norm-test-build --ignore-failed-sources -v minimal` gặp 47 lỗi cú pháp dây chuyền, đầu tiên `WorkService.cs:107` CS1003. Đọc lại thấy đoạn `canReconcileCleaningSupplies=false,XXX db.WorkIntervals.AnyAsync(...)` trong mã sản phẩm đang được phiên khác sửa. Không sửa file sản phẩm, không retry build lặp, không chạm output API chạy.

Test C#/SQL: NOT RUN vì build sản phẩm chưa hợp lệ. Đã truy vấn readonly clone `HotelOpsCompactWorkdayTestNorm20261127`, xác nhận ngày 27 có staff427/442 WORKING, assignment75/76 shift12; không ghi SQL chính hoặc clone ngoài transaction fixture (chưa chạy). Tên schema thật dbo; lần truy vấn ops.workday_assignments lỗi 208 đã được sửa truy vấn dbo.

Syntax: `node --check scripts/verification/p0-runtime-supply-scenarios.mjs` không lỗi (script hiện hữu, không thay đổi; không thay thế build C#).

Lệnh chạy tiếp sau khi product build hợp lệ:
```powershell
$env:HOTELOPS_TASK_SUPPLY_TEST='Server=localhost;Database=HotelOpsCompactWorkdayTestNorm20261127;Integrated Security=True;TrustServerCertificate=True'
$env:HOTELOPS_AUTO_SHIFT_TEST=$env:HOTELOPS_TASK_SUPPLY_TEST
dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --artifacts-path F:/Hotelops2/plans/reports/norm-test-build --filter 'FullyQualifiedName~TaskSupplyDatabaseTests|FullyQualifiedName~LegacyCleaningShiftDatabaseTests|FullyQualifiedName~AutomaticShiftDatabaseTests|FullyQualifiedName~RoomSupplyAssessmentTests|FullyQualifiedName~HistoricalSupplyEvidenceTests' -v minimal
```

Còn thiếu bằng chứng: runtime tất cả fixture sửa; HTTP completion ảnh/rollback (parent phụ trách); late storekeeper fulfill sau expiry; pending storekeeper cancellation (test mới hiện dùng pending manager); legacy RESERVED settlement và partial historical top-up schema limitation. Không coi các ca này là đã pass. Các fixture mới phải được chạy và sửa lỗi setup nếu có, không giảm assertions nghiệp vụ.

Không commit/push/deploy, không khởi động/dừng API, không đổi schema/entities. Workspace ngoài Git nên `git diff --stat` không dùng được; file ownership ở trên là phạm vi chỉnh sửa.
