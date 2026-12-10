# Loại Quản lý vận hành khỏi đối tượng phân ca

Ngày: 2026-12-10. Trạng thái: triển khai hoàn tất, build/test đạt trong phạm vi đã chạy.

## Kết quả

- Bỏ `OPERATION_MANAGER` khỏi đối tượng tạo/sửa ca và danh sách đủ điều kiện phân ca. Backend chặn tạo/kích hoạt mẫu OM và phân mới đơn/hàng loạt qua API.
- Giữ quyền quản lý/phân ca cho nhân viên khác, lịch sử, hủy phân công và ngừng mẫu cũ. Tài khoản đa vai trò vẫn có thể được phân theo vai trò nhân viên hợp lệ.
- Không sửa quyền, schema hay dữ liệu database. Giữ các chỉnh sửa phạm vi ngày/tuần/tháng, cặp tầng và bỏ nút thiết lập ba ca từ yêu cầu trước.

## File thuộc thay đổi này

- `src/HotelOps.Api/Compact/Services/WorkdayService.Scheduling.cs`
- `src/HotelOps.Api/Compact/Services/WorkdayService.cs`
- `tests/HotelOps.Compact.Tests/WorkdayTargetRoleTests.cs` (mới)
- `frontend/src/compact/workday-settings.tsx`
- `frontend/src/compact/workday.tsx`
- `frontend/tests/compact-workday-manager-target.test.mjs` (mới)
- `docs/ui/compact-ux.md`
- `plans/261210-1707-exclude-manager-shifts/plan.md` và báo cáo/nhật ký liên quan.

## Kiểm chứng

- `dotnet build HotelOps.slnx`: Passed, 0 warning, 0 error.
- `dotnet test HotelOps.slnx --no-build --no-restore --logger 'console;verbosity=quiet'`: 414 passed, 135 skipped, 0 failed; 549 tổng.
- `npm.cmd run build`: Passed; còn 2 cảnh báo PURE annotation của SignalR.
- Test trình duyệt mới `compact-workday-manager-target.test.mjs`: 1/1 passed.
- Regression `compact-workday-floor-pairs.test.mjs` và `compact-workday-cycle.test.mjs`: 7/7 passed.
- Prettier các file frontend thuộc thay đổi này và `git diff --check`: Passed.
- Reviewer độc lập không phát hiện lỗi chặn bàn giao. Đã xác minh đường chu kỳ bắt buộc `HK_STAFF` trong `WorkdayService.Cycle.cs`, nên không bypass được bằng OM. Reviewer chạy thêm `node --check` test frontend: Passed.

## API, database và giới hạn

API local `/health` trả `ok`, nhận diện 57 bảng; web trả HTTP 200. Kiểm tra Vite xác nhận đang phục vụ điều kiện lọc OM mới. Runtime Development được chạy lại với bản backend đã build.

Không gọi API ghi có xác thực hay ghi database thật cho yêu cầu này. Test trình duyệt dùng API fixture cô lập; 10 test backend chính sách/SQL translation đã passed, 3 test SQL tích hợp mới nằm trong nhóm skipped, chưa được thực thi trên database. Health chỉ xác minh kết nối/schema, không thay thế kiểm thử nghiệp vụ SQL.

Test cũ `compact-workday-scheduling.mjs` của yêu cầu trước lỗi fixture không còn phù hợp (realtime POST body và personal insights). File được giữ nguyên; không giảm kiểm tra để làm test xanh. Không tính test này là đã passed.

## Runtime bàn giao

- Web: http://127.0.0.1:5173, PID 29448, cổng 5173.
- API: http://127.0.0.1:5081, PID 31448, cổng 5081.
- Workspace: `F:/Hotelops2`; khởi động bằng `scripts/local/run-local.ps1 -Action Start -Environment Development -DevelopmentPublishDirectory src/HotelOps.Api/bin/Debug/net10.0`.
- Giữ runtime chạy theo yêu cầu người dùng. Không commit, push hoặc deploy.
