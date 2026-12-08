# Independent review — HK overnight cycle

Ngày 07/12/2026. Review-only, gồm một lượt xem xét đơn giản hóa có phạm vi; không sửa source, SQL, fixture hoặc cấu hình live. Đã đọc AGENTS, kế hoạch, compact UX và skill `ak-code-review`.

## Findings cần xử lý

### P2 — Ca trực hôm trước biến mất trong màn Nhân viên & Ca trực sau nửa đêm

- `src/HotelOps.Api/Compact/Services/WorkService.Housekeeping.cs:48`: `Housekeepers()` vẫn chọn `a.WorkDate == day`. `CandidateRows` đã nhận ca hôm trước qua `CleaningShiftsAt`, nên lúc 00:30 nhân viên ca 16:00 D–01:00 D+1 có mặt trong danh sách nhưng `shifts` rỗng nếu không có assignment khác bắt đầu D+1.
- `frontend/src/compact/housekeeping-staff.tsx:18` dùng trực tiếp endpoint này, còn thay đổi formatter chỉ sửa cách hiển thị giờ. Do đó sửa formatter không sửa sự thiếu ca trên màn đang dùng.
- Cần đưa assignment ngày trước có `EndMinute > 1440` vào ngày đang xem, kèm WorkDate để không diễn giải nhầm ngày bắt đầu. Kiểm tra ngày/tuần/năm đổi ở 00:30 và loại ca đã kết thúc theo semantics hiện tại của màn. Không cần mở thêm quyền.

### P2 — Guard SQL overlap từ chối múi giờ IANA mà API hiện chấp nhận

- `database/patches/20261207_housekeeping_cycle.sql:172–181` chỉ ánh xạ `Asia/Ho_Chi_Minh` và `Asia/Bangkok`; các giá trị còn lại truyền nguyên vẹn vào `AT TIME ZONE`.
- `src/HotelOps.Api/Compact/Services/CatalogService.cs:139–142` chấp nhận mọi timezone tìm được bằng `TimeZoneInfo.FindSystemTimeZoneById`; không giới hạn chi nhánh vào Vietnam/Bangkok/UTC. Test hiện hữu `OperationsWindowTests.cs:26` còn dùng `America/New_York`, chứng minh IANA ngoài Việt Nam nằm trong các đường hỗ trợ hiện có.
- Xác minh độc lập, chỉ đọc `localhost/master`: `sys.time_zone_info` trả `UTC`, `SE Asia Standard Time`, `Tokyo Standard Time`, không có `Asia/Tokyo`; câu `SELECT CONVERT(datetime2,'2026-12-07T00:00:00') AT TIME ZONE 'Asia/Tokyo'` trả **9820**, “The time zone parameter 'Asia/Tokyo' provided to AT TIME ZONE clause is invalid.”
- Khi một nhân viên có lịch ở chi nhánh dùng IANA khác và trigger đánh giá cặp assignment, thao tác phân ca có thể thất bại bằng lỗi SQL thay vì kiểm tra overlap. Tác động cả role khác vì trigger không giới hạn role trong đoạn overlap. Việt Nam/Bangkok/UTC đã được xử lý, không phải lỗi của ba giá trị đó.
- Cần đồng nhất miền timezone của SQL với miền API đã hỗ trợ; không âm thầm thu hẹp cấu hình hiện có. Bổ sung kiểm tra hai assignment không trùng giờ với `America/New_York` hoặc `Asia/Tokyo`, rồi một cặp trùng giờ qua branch.

### P3 — Mã lỗi snapshot không khớp thông báo hướng dẫn riêng

- `WorkdayService.Cycle.cs:30,32` trả `SHIFT_CONFIGURATION_CHANGED`; `frontend/src/compact/workday-scheduling.ts:59` lại ánh xạ `HOUSEKEEPING_CYCLE_CHANGED`.
- Khi danh sách active thay đổi từ lúc mở form, backend từ chối đúng nhưng UI chỉ hiện thông báo 409 chung thay vì lời nhắc kiểm tra lại bộ ca đã chuẩn bị. Nút tải lại vẫn có, nên đây là lỗi thông báo, không mất dữ liệu.
- Dùng thống nhất mã hiện có ở backend/frontend. Không cần thêm abstraction hoặc thay cơ chế snapshot.

## Các đường đã rà soát và không ghi nhận lỗi cụ thể

- `IsHousekeepingCycle` yêu cầu chính xác `(0,540),(480,1020),(960,1500)`; ba overlap đều 60 phút; validate đủ ba tên/capacity.
- `SaveHousekeepingCycle`: transaction Serializable + khóa Workday; snapshot gồm toàn bộ active IDs và row versions; fingerprint gồm scope, nội dung và snapshot; retry cùng operation key trả response cũ, payload khác bị chặn; cập nhật metadata/reuse exact tuple, không sửa assignment/history.
- `ProtectHousekeepingCycle` bảo vệ cả scope cũ và mới; `ValidateHousekeepingDefinition` không cho tạo/reactivate/đổi giờ HK đơn lẻ; đổi tên/capacity không làm hỏng chu kỳ.
- Retire kiểm tra mọi PLANNED/WORKING đã qua end boundary; assignment WORKING được giữ. `CleaningContinuationAccess` vẫn ràng buộc quyền hiện tại, owner, START event, material provenance và giờ bắt đầu; bỏ active template chỉ để hoàn tất việc cũ. `StaffSupplyService` chỉ chấp nhận retired template trong nhánh finishing sau end; runtime dispatch vẫn cần active template và đúng thời gian.
- Runtime cleaning/dispatch dùng WorkDate hôm nay/hôm trước rồi tính boundary theo chính WorkDate; không trao quyền cho ca cũ đã hết giờ. `Week` có carry-in Chủ nhật qua thứ Hai; frontend daily assignment tính ngày kế tiếp; hours giữ toàn bộ 540 phút theo ngày bắt đầu.
- SQL giữ bất biến definition có lịch sử, identity/floor pair, dispatch owner/branch/room-floor và support provenance; overlap kiểm tra insert và CANCELLED→live, có shared lock. Patch không chứa thao tác rewrite dữ liệu nghiệp vụ, có exact target/version/definition/trust guards.
- Renderer bỏ replay dispatch cũ sau cycle marker, rồi chạy kiểm tra cycle contract. Marker sai version vẫn bị patch từ chối.

## Lượt simplification riêng — khuyến nghị, không chỉnh sửa

`WorkdayService.Overlap.cs:15–18` đã tính UTC `start/end` của ca đang xét, nhưng `rows.Where` gọi `ScheduledWindowsOverlap` và tính lại chính hai boundary này cho từng assignment. Dùng hai giá trị đã tính để so với boundary của từng row sẽ giảm hai lần timezone conversion trên mỗi bản ghi và làm rõ phép so nửa mở. Giữ helper public cho kiểm thử/consumer khác nếu còn dùng. Đây là simplification nhỏ có lợi ích trực tiếp; không cần tạo dịch vụ interval mới hoặc đổi quy ước WorkDate.

## Xác minh và giới hạn

- `node --check deployment/render-migration.mjs`: **Passed**.
- `node --test deployment/tests/migration.test.mjs`: **Passed, 10/10**.
- SQL catalog + `AT TIME ZONE` read-only probe: đã chạy thực tế, kết quả 9820 ở trên; connection đã đóng. Không thay DB.
- C# build và full/unit/browser tests: **Not Run trong lượt review này**. Kết quả 82 targeted units, frontend build/browser và clone patch twice do controller cung cấp; không nhận là kết quả tự chạy. SQL fixture update còn do worker khác phụ trách.
- Chưa chạy endpoint Housekeepers vào 00:30; finding dựa trên predicate nguồn và đường frontend dùng endpoint. Chưa apply cấu hình Development; controller chịu trách nhiệm xác minh thực tế sau tích hợp.
- Chỉ tạo `plans/reports/review-261207-1309-cycle.md`; không commit/push, không thay source đồng thời của worker khác.

Unresolved: controller chọn phương án tương thích timezone trước bàn giao. Không có câu hỏi nghiệp vụ mới.

Status: DONE_WITH_CONCERNS
Summary: Có hai finding P2 (Housekeepers bỏ ca carry-in; SQL timezone mapping hẹp hơn API) và một P3 thông báo snapshot. Các guard cycle/history/authority chính phù hợp phạm vi đã đọc; renderer syntax và 10 migration tests đạt.
