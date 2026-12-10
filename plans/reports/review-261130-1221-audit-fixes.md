# Rà soát độc lập bản sửa audit

Ngày: 30/11/2026. Phạm vi: bản sửa launcher, thông báo quyền thao tác theo ca, khóa mutation của màn khách sạn, lệnh lint và tính toàn vẹn của các test được giao. Skill: `ak-code-review`. Chỉ đọc mã và bằng chứng; chỉ tạo báo cáo này, không thay production/test, không ghi database hay thực hiện Git mutation.

## Kết luận

**Không phát hiện lỗi chặn bàn giao trong phạm vi đã rà soát.** Đây là kết luận có giới hạn theo các file được giao, không chứng nhận toàn bộ khoảng 817 file hoặc toàn bộ frontend đã đạt. Không có finding cần sửa production mới trong lượt review này.

## Bằng chứng chính

- `scripts/local/run-local.ps1:4,58`: mặc định Development khớp tên database được xác minh; phép đếm loại đúng đối tượng `dbo.sysdiagrams` và vẫn giữ kiểm tra tên database, số 57 bảng nghiệp vụ. `artifacts/fixes-261130/launcher-results.json` ghi nhận cả hai database có 58 bảng vật lý, schema hợp lệ được chấp nhận và tên sai bị từ chối. Không thấy thao tác migrate hoặc ghi dữ liệu được thêm.
- `src/HotelOps.Api/Compact/Services/WorkdayService.CommandAccess.cs:10-53`: vẫn gọi `access.Eligible` và `ShiftCommandAccess.CanOperate`; lấy một giá trị thời gian chung. Trường `reason` giữ hợp đồng cũ, trường `block` bổ sung lý do. Các truy vấn mới chỉ đọc bản ghi của chính actor; ca/vật tư tại chi nhánh khác phù hợp điều kiện chặn kích hoạt xuyên chi nhánh hiện hữu trong `ShiftExpiryService.Synchronize`. Không thay chính sách quyền hoặc tự đóng ca khi GET.
- `ShiftCommandAccess.Covers` giữ khoảng thời gian đầu bao gồm/cuối loại trừ. `WorkdayService.Scheduling.cs:144` chỉ nhận `0 <= StartMinute < EndMinute <= 1440`; vì thế dùng `ShiftExpiryService.Boundary` với EndMinute trong thông báo không tạo lỗi ca qua nửa đêm. `ShiftExpiryTests` đã có kiểm tra mốc 1440 và thời điểm ngay trước/tại mốc kết thúc. Không suy diễn yêu cầu hỗ trợ ca có EndMinute nhỏ hơn StartMinute vốn bị từ chối khi lập lịch.
- `StaffSupplyService.Return.cs:10-33` dùng sự kiện `RETURN_SCHEDULED` đầu tiên cộng 5 phút. Thông báo mới lấy cùng nguồn/thứ tự và không mở quyền chỉ vì đã qua deadline; phải chờ backend thực sự đóng vật tư. Trường hợp chờ xác minh dùng cùng `HasPendingMissingCustody` với bộ kích hoạt ca hiện hữu.
- `frontend/src/compact/shift-command-guard.tsx`: giữ điều kiện role/permission và ngoại lệ tiếp tục công việc vệ sinh; bổ sung số thứ tự request để bỏ response cũ, lỗi mạng trở về trạng thái chặn. `shift-access-notice.ts` phân biệt tải/lỗi/ca cũ/hoàn trả/xác minh, xử lý DateTime UTC không có hậu tố và không tự suy ra đã hoàn trả.
- `frontend/src/hotel/operations.ts:139-151`: khôi phục `Floor`, `Area`, `Type`, `Room`, `Department` để tạo đúng khóa nội bộ có định nghĩa field. Đây là sửa lỗi khóa đã bị dịch trong baseline; không mở thêm quyền nghiệp vụ. `hotel-mutation-routing.test.mjs` kiểm tra cả create/edit và trường hợp không có mutation.
- `frontend/package.json:11-13`: bỏ đường dẫn cấu hình Playwright không tồn tại khỏi lint/format, vẫn kiểm tra toàn bộ `src` và `tests`.

## Tính toàn vẹn kiểm thử

- `ShiftAccessNoticeDatabaseTests.cs` chạy trong transaction trên catalog có tiền tố clone audit; kiểm tra `canOperate=false`, reason cũ, đúng assignment và ca vẫn WORKING sau khi đọc; kiểm tra deadline, vẫn chờ sau deadline, và chỉ trả allowed khi có ca hợp lệ. Cuối test rollback. Test này kiểm tra giải thích trạng thái, không giả nhận nó đã kiểm thử toàn bộ worker hoàn trả: ca kết thúc và allocation đóng được thiết lập trực tiếp trong fixture.
- `compact-shift-access-browser.test.mjs` chạy component thật với API fixture, kiểm tra nút thao tác bị chặn, nút kết thúc/tiếp tục được giữ, pending-return, allowed và lỗi mạng. Không thay component bằng mock. Test chưa bao phủ đầy đủ việc chuyển chi nhánh hoặc response bất đồng bộ đảo thứ tự; đây là giới hạn coverage, chưa có lỗi cụ thể được chứng minh.
- `custom-role-browser.test.mjs`: đổi test cũ “không bao giờ PATCH” sang metadata update có version đúng implementation hiện hữu; vẫn kiểm tra chưa PATCH trước xác nhận, đúng một PATCH, payload allowlist và `If-Match` chính xác. Các case system role, session replacement, CSRF, gửi trùng và unknown outcome vẫn còn. `custom-role-api.test.mjs` đổi kết quả lời gọi `update()` thiếu input sang `INVALID_REQUEST`, không bỏ kiểm tra không có network.
- `structure-deactivation-browser.test.mjs`: fixture mặc định `writerCoordinationRequired=false` để thực sự đi tới nhánh dispatch; bổ sung case riêng `true` khóa thao tác dù dispatchEnabled. Khi có dependencies, kiểm tra không hiện form/nút và không POST phù hợp UI hiện tại. Không bỏ kiểm tra 409/412/503, session change, unknown outcome, chống gửi lại và phân tách principal/branch/record.
- `create-user-router-integration.test.mjs`: thêm operation-grants và danh mục cho dropdown hiện hữu; có case grants bị từ chối không hiển thị form/không POST. Kiểm tra safe ID chuyển sang API adapter vì UI không còn ô nhập ID tự do. Vẫn giữ payload vai trò theo bộ phận, chỉ gửi một lần, CSRF, lỗi quyền, late result, mật khẩu không rò rỉ, không tự retry. Hạn sử dụng kiểm tra thuộc tính `time[datetime]` thay vì chuỗi hiển thị đã được địa phương hóa.
- `legacy-app-entry.tsx` nêu rõ entry test cho host giữ lại. `production-entry.test.mjs` kiểm tra đồ thị bundle của `src/main.tsx` có Compact và không lẫn legacy entry/Standalone host. Đây là kiểm tra đồ thị dependency, không phải kiểm tra runtime end-to-end của entry production. Các suite shared-auth-host/workday và internal-request-history do reviewer/agent khác phụ trách, không kết luận thay họ.

## Xác minh và giới hạn

- Build backend: **Passed theo log hiện có**, 0 warning/0 error (`backend-build.log`). Không chạy lại build vì lượt này không đổi nguồn.
- Test backend: **Passed theo log hiện có**, 308 pass/31 skip (`backend-tests.log`). Test SQL thông báo ca riêng: 1 pass (`shift-database-test.log`). Không coi 31 skip là đã kiểm thử.
- Đã chạy `node --check` thành công cho tám file: hai test shift-access, hotel-mutation-routing, production-entry, custom-role-browser, structure-deactivation-browser, create-user-router-integration và check-format-equivalence.cjs. Không chạy lại test browser/SQL trong review read-only này.
- Đã đọc `check-format-equivalence.cjs`, `inspect-format-output.cjs` và `format-normalized.log`: 75/75 khác biệt đầu ra đã tương đương sau chuẩn hóa các chuỗi con React liền nhau và khoảng trắng fallback CSS var. Bằng chứng này thuộc lượt format đã ghi nhận, không tự chứng minh các thay đổi test sau đó hoặc mọi hành vi runtime.
- Không có API/SQL request trực tiếp từ lượt review này; sử dụng bằng chứng launcher và SQL test đã lưu. Kết quả full frontend hiện tại phải lấy từ lượt kiểm thử tích hợp cuối của controller.

Status: DONE
Summary: Không có finding chặn trong phần production và mẫu test được giao; quyền, version và chống gửi trùng được giữ trong các nhánh đã đối chiếu.
Concerns/Blockers: Không có blocker cụ thể. Giới hạn là 31 backend test skip, browser dùng API fixture, và chưa xác nhận full frontend cuối cùng.
Unresolved questions: Không có câu hỏi cần người dùng quyết định trong phạm vi review.
