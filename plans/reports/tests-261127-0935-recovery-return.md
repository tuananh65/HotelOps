# Recovery / automatic return SQL verification

Status: DONE_WITH_CONCERNS

## Phạm vi
- Thêm `tests/HotelOps.Compact.Tests/AcceptedRecoveryDatabaseTests.cs`; không sửa service/schema/database chính.
- SQL thật, Windows authentication, bắt buộc catalog `HotelOpsCompactWorkdayTestNormSql20261127`; transaction rollback và khóa fixture → workday → supplies.
- Fixture được giao: work 692 chưa có USE, allocation 9 đang WORKING; lịch sử USE work 690 phải bất biến.

## Đã kiểm chứng
- Làm batch của vật tư cuối không khả dụng chỉ trong transaction: không ghi dở ledger, reservation, stock movement hoặc balance; shortage audit chỉ một lần khi retry.
- Thiếu vật tư không chặn expiry: assignment ENDED, allocation CLOSED, không tạo USE giả.
- Rollback savepoint rồi chạy Synchronize: USE đúng capacity × định mức allocation hiện tại, không ghi vào allocation cũ, không trừ lần hai khi đồng bộ lại.
- Expiry hoàn đúng issued + additional − used; RETURN ledger khớp balance, reserved bằng 0; retry không tăng documents/movements/ledgers.
- Lịch sử USE 690 giữ nguyên ID, quantity, balance và reservation. Rollback cuối khôi phục WORKING và work 692 chưa có USE.

## Kết quả
- `dotnet build HotelOps.slnx --artifacts-path plans/reports/recovery-return-build`: Passed, 0 warnings, 0 errors.
- Focused SQL test: Passed 1, Failed 0, Skipped 0. TRX: `recovery-return-results/recovery-return.trx`.
- Bộ liên quan gồm test mới, AutomaticReturnDatabaseTests, ShiftExpiryTests, SupplyMathTests, ReusableShelfLifeTests: Passed 38, Failed 0, Skipped 0; TRX `recovery-return-results/recovery-return-related.trx`.
- `node --check deployment/private/guard-auto-reusable-return.cjs`: Passed (helper hiện có, không sửa).
- Không chạy HTTP endpoint; không commit/push/đổi branch. Không khởi động server.

## Giới hạn
- Chưa thêm SQL chuyên biệt cho pooled reusable custody mới hơn, DIRTY/DAMAGED và pending write-off. Đây là phần chưa được chứng minh độc lập bởi test mới.
- Không mutation-test service; kiểm chứng trên source hiện tại.
- Lệnh Git ban đầu bị ownership guard; dùng `-c safe.directory=F:/Hotelops2` chỉ cho lần đọc, không đổi cấu hình toàn cục.
