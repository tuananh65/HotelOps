# Kiểm chứng tự kết thúc ca Compact

Status: DONE

Đã bổ sung kiểm thử trong phạm vi hai lớp `ShiftExpiryTests` và `HousekeepingShiftClosureTests`, không thay đổi production, cấu hình hoặc dữ liệu SQL.

## Hợp đồng và thay đổi

- Nguồn: yêu cầu được giao và `src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs` (`TryExpire` chỉ miễn tự kết thúc ca WORKING của `HK_STAFF`). Mã vai trò xác nhận qua các service Compact hiện tại.
- `HousekeepingShiftClosureTests.cs`: thay mã lỗi thời `HK_SUPERVISOR` bằng `HOUSEKEEPING_SUPERVISOR`; kiểm tra thêm `STOREKEEPER`, `RECEPTION`, `MAINTENANCE_SUPERVISOR` và giữ `MAINTENANCE_STAFF`. Mỗi vai trò được kiểm tra ngay trước mốc kết thúc, đúng mốc, chạy lại sau một ngày, trạng thái và thời điểm chấm công.
- Bổ sung trường hợp `HK_STAFF` ca qua ngày vẫn giữ WORKING đúng giờ kết thúc và sau một ngày.
- `ShiftExpiryTests.cs`: kiểm tra ca 22:00–06:00 của Reception trước/đúng/sau mốc kết thúc theo giờ Việt Nam; khi worker chạy trễ một giờ, EndedAt vẫn là giờ kết thúc lịch. Mốc UTC kỳ vọng ghi độc lập với hàm Boundary.

## Kiểm chứng

```text
dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --no-restore --filter "FullyQualifiedName~ShiftExpiryTests|FullyQualifiedName~HousekeepingShiftClosureTests" --verbosity minimal
Exit code: 0
Failed: 0, Passed: 35, Skipped: 0, Total: 35
```

- Build project API và test qua lệnh trên: Passed; không có warning/error trong output.
- `dotnet build HotelOps.slnx` và `dotnet test HotelOps.slnx`: chuyển cho controller theo phân công, chưa chạy tại subagent.
- Chỉ unit test logic thuần; không xác nhận SQL persistence, audit/notification, timer hoặc API thực tế. Không ghi SQL.
- Tiến trình test bounded đã kết thúc, không dừng hoặc khởi động lại API PID 29596.
- Không có lỗi test quan sát được. Không thực hiện mutation testing; không tuyên bố chứng minh red/green.

## Dấu vân tay nguồn

SHA-256 trước và sau kiểm thử trùng nhau:

| File | SHA-256 |
| --- | --- |
| tests/HotelOps.Compact.Tests/ShiftExpiryTests.cs | 93B283C33BB78E9CF20C9A83D140EAEC5E45844ABFB5873B0CF2AB35A6BEE680 |
| tests/HotelOps.Compact.Tests/HousekeepingShiftClosureTests.cs | C91A89E6CAF1BA8A0883B272228ADFC14256E5F5EC01AC027F47203AD1925234 |
| src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs | 400F14DE677E3067276756228BAA6239A1F5B8E5526E648023289851FA286C04 |

Unresolved questions: Không có trong phạm vi được giao.
