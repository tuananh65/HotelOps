# Initial kit preflight correction

Status: DONE

Đã sửa `src/HotelOps.Api/Compact/Services/StaffSupplyService.cs` và bổ sung regression trong `tests/HotelOps.Compact.Tests/AutomaticShiftDatabaseTests.cs`.

- Kiểm tra item active/base unit, warehouse active/branch và các trường/định mức snapshot trước khi lưu snapshot hoặc xuất kho.
- Cấu hình sai tạo allocation SHORT, thông báo có configuration/item/warehouse ID cùng hướng dẫn sửa. Không xuất một phần, không tự tạo đơn vị và không catch bỏ qua exception bất ngờ.
- Nếu cấu hình không thể tạo snapshot hợp lệ, không lưu bất kỳ balance nào của bộ đó. Thiếu tồn kho thông thường vẫn giữ đầy đủ snapshot cho refill. Sửa cấu hình không tự tái cấp allocation cũ thiếu snapshot; luồng phục hồi allocation đó không thuộc phạm vi thay đổi này.
- Đổi comment refill bỏ diễn đạt per-task lỗi thời.
- Regression SQL dùng unit UOM khác với unit cấu hình, tồn kho thật đủ cho dòng lỗi, gọi synchronization và xác nhận WORKING + SHORT, quyền vận hành còn hoạt động, không snapshot/chứng từ/ledger/movement một phần, thông báo/idempotence ổn định. Mọi thay đổi fixture rollback; không tắt trigger hoặc sửa schema.
- Fixture lấy shared supply-test lock và Workday lock trước ghi để tránh tranh chấp giữa các runner.

## Kiểm chứng

- `dotnet build HotelOps.slnx --nologo`: Passed, 0 warnings, 0 errors.
- `dotnet test HotelOps.slnx --filter FullyQualifiedName~AutomaticShiftDatabaseTests --no-build --nologo`: Passed 3/3, không skip, SQL clone HotelOpsCompactWorkdayTestAuto20261126.
- Final `dotnet test HotelOps.slnx --no-build --nologo --logger "console;verbosity=quiet"`: Passed 220, skipped 11, failed 0. Các integration tests khác skip vì chưa bật biến môi trường riêng.
- Regression ban đầu phát hiện SQL trigger `Supply balance snapshot or branch mismatch`, buộc chuyển validation lên trước SaveChanges của balances. Đã sửa và chạy lại pass.
- Một lượt full suite trước final gặp Workday lock unavailable do fixture ghi trước lấy khóa Workday; đã sửa thứ tự fixture và final suite pass.
- Không thay endpoint; HTTP end-to-end chưa chạy. SQL service integration đã chạy thực tế. Không có JS thay đổi nên `node --check` không áp dụng cho C#; syntax được compiler .NET kiểm chứng.
- Không commit/push/deploy. Chỉ ba đường dẫn được giao ở trên (gồm report này) được sửa.

Unresolved questions: none.
