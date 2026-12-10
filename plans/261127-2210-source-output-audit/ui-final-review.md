# Audit compact tiếp nối — chưa đóng toàn bộ phạm vi

Status: DONE_WITH_CONCERNS cho báo cáo bàn giao; **chưa đạt điều kiện đọc đủ 40/40 tệp**.

Đã đọc ngữ nghĩa đầy đủ 30/40 tệp được giao, tương ứng 8.577 dòng theo ledger đầu vào. Còn 10 tệp chưa đọc ở lượt này. [ui-final-coverage.csv](ui-final-coverage.csv) ghi chính xác từng tệp, phạm vi dòng và trạng thái trước đó. Không thay thế hoặc sửa các báo cáo trước; không được suy ra hoàn tất từ tên “final”.

## Phát hiện mới

### UI-F01 — Medium — lỗi mạng làm mất payload retry của thao tác sự cố phòng

- `frontend/src/compact/api.ts:51-53`: fetch thất bại vì mạng được chuyển thành `ApiError(0, "NETWORK_UNAVAILABLE")`.
- `frontend/src/compact/room-issues.tsx:55-63`: save lưu payload theo intent, nhưng catch xóa payload khi `e instanceof ApiError && e.status < 500`. Giá trị 0 thỏa điều kiện này. Lần gửi lại cùng intent ở dòng 60 sẽ sinh operation key mới, không giữ payload ban đầu như chú thích dòng 57.
- Server batch `src/HotelOps.Api/Compact/Services/WorkService.MissingItems.cs:16-29` tra receipt bằng actor + operation key và so hash trước khi kiểm rowVersion. Receipt thành công chứa danh sách workIds được lưu ở dòng 38-40. Khóa mới không truy xuất được receipt của lần đã commit nhưng mất response.
- `src/HotelOps.Api/Compact/Services/WorkService.RoomIssues.cs:99-106` tạo sự cố, block và làm thay đổi room rowVersion. Vì vậy, gửi lại với khóa mới có thể nhận lỗi stale nếu giữ version cũ; nếu UI đã refresh version thì không còn đảm bảo replay đúng kết quả của lần đầu. Không khẳng định đã tái hiện ghi trùng DB; các ràng buộc nghiệp vụ có thể từ chối thao tác tiếp.
- Probe JavaScript đọc chính điều kiện catch từ source: status 0/400/409 xóa payload; status 500/503 giữ payload. `node --check` và thực thi probe đều Passed. Đây là kiểm phép phân nhánh thuần, không mock response API và không gọi endpoint.
- Đề xuất: chỉ xóa payload sau lỗi HTTP xác định là không thành công, tối thiểu phân biệt `status >= 400 && status < 500` với status 0; giữ operation key và version gốc cho kết quả mạng chưa biết. Bổ sung kiểm tình huống server commit rồi response bị mất trước khi tuyên bố retry toàn luồng đúng.

## Các nghi vấn đã loại bỏ hoặc không đếm lại

- Ba thông báo hỏng dấu tại api.ts:104-106 đã có FE-S01 trong frontend-review.md và 04_SOURCE_CODE_ISSUES.md. Không tạo lỗi mới trùng nội dung này; UI-C01/UI-C02 cũng giữ nguyên là phát hiện của lượt trước.
- CleaningQueue dùng Pager mặc định 50 tại cleaning-queue.tsx:138, ui.tsx:268. WorkService.cs:170,175 dùng đúng 50, nên không có lỗi lệch page size ở đây.
- Không kết luận các component giữ state sai khi đổi branch/tab chỉ từ useState: app.tsx:605 đổi key của main theo branch, scope, trang và query; owner-workspace.tsx:53-55 được khởi tạo lại theo tuyến đó.
- Không coi thiếu nút ca làm việc của nhân viên là lỗi chỉ dựa ATTENDANCE_RECORD: app.tsx:408,440 và các tổng quan chủ động dùng SHIFT_MANAGE; chưa đối chiếu đủ quyết định UX để đảo quy tắc hiện hành.

## Nội dung đã đọc

- API/UI: token sessionStorage, xử lý 401/network, error mapping, datetime, abort query và ngăn response cũ, realtime refresh, State giữ nội dung khi reload nhưng inert, Dialog native và khôi phục focus, Pager. Không kiểm chứng trình duyệt hoặc accessibility thực tế.
- Shell/owner workspace: nhánh trình bày theo role, quyền truy cập menu, alias route cũ, scope chi nhánh, remount màn khi đổi ngữ cảnh; không xem điều kiện UI là cơ chế phân quyền server.
- Hàng đợi và tổng quan housekeeping/maintenance/inventory/personal: lọc, paging, link công việc, metrics và trạng thái rỗng. Chỉ xác minh hợp đồng backend CleaningQueue nêu trên, không chứng nhận mọi thống kê đúng với dữ liệu thật.
- Cấu hình nội bộ/vật tư/catalog-specs/permission-copy: form người gửi-người nhận, trạng thái cấu hình, loại ảnh hưởng, lookup, định mức và lifecycle; không thay đổi quyền hoặc schema theo nội dung nhãn hiển thị.
- Hotel workspace: chuyển branch theo khách sạn được chọn, chỉnh metadata qua rowVersion, cây tầng/phòng và form catalog. Catalog.tsx còn chưa đọc nên chưa đóng đánh giá toàn luồng quản lý cấu trúc.
- Checklist/template/maintenance plans: copy checklist thành phiên bản mới, danh sách loại, lịch bảo trì, thông tin occurrence, form datetime và dừng lịch. Không thực thi scheduler hoặc kiểm DB.
- Workday settings/assignment: khóa thông tin ca có lịch sử, soft deactivation, chọn ngày/tuần/tháng, lịch lễ qua năm, capacity và token xác nhận vượt giờ. Workday.tsx còn chưa đọc, chưa chứng nhận toàn module phân ca.
- Requests/room issues: hàng đợi hợp nhất domain, phân trang client, claim/cấp đủ/từ chối/nhận thực tế, batch báo cáo, vai trò và capability detail, xử lý đồ thiếu/tài sản thay thế, lỗi retry UI-F01. Các module con đã có reviewer khác hoặc chưa đọc không được nâng thành coverage của lượt này.
- compact.css, task-ux.css, workday.css: đọc toàn cascade, breakpoints, dialog/sidebar, phòng, bảng, lịch, reduced motion và focus. Không có kiểm pixel, contrast thực tế hoặc mobile browser.

## Khoảng trống bắt buộc tiếp tục

10 tệp chưa đọc ở lượt này: assets.tsx, catalog.tsx, documents.tsx, insights.tsx, inventory-documents.tsx, owner-overview.tsx, owner-reports.tsx, rooms.tsx, work.tsx, workday.tsx, đều trong frontend/src/compact. CSV giữ previous_status cho các tệp đã được đọc một phần trước đó, không ghi đè thành chưa từng đọc. Lượt này chưa đủ dung lượng để đọc ngữ nghĩa các tệp lớn còn lại; không có câu hỏi nghiệp vụ buộc dừng audit read-only.

Backend chỉ đọc các đoạn WorkService.cs:130-179, WorkService.RoomIssues.cs:1-115 và WorkService.MissingItems.cs:1-100 để kiểm hợp đồng/phát hiện, không đánh READ_FULL cho các tệp backend. Đọc plan.md, ui-completion-review.md, ui-completion-coverage.csv; đọc đầy đủ skill ak-code-review và hướng dẫn codebase scan. Các report cũ khác chỉ tìm đoạn liên quan để tránh đếm trùng.

## Kiểm chứng và thay đổi

- Chỉ tạo ui-final-review.md và ui-final-coverage.csv trong thư mục audit. Không sửa source, docs gốc, DB hoặc báo cáo của reviewer khác; không commit/push/deploy.
- Build: Not Run; automated suite: Not Run, theo phân công không chạy lại. Probe node syntax và phép phân nhánh: Passed. Browser/API/database/email: Not Run. Không tạo process nền.
- Shell sandbox lỗi khởi tạo hai lần; dùng đường escalation đã được phép cho đọc và ghi hai báo cáo. Đây là lỗi helper, không phải automatic approval review từ chối hành động.
- Output đọc đầu có truncation. Đã đọc bù toàn các tệp bị cắt trước khi đánh READ_FULL; api.ts được ghép từ các đoạn output đầy đủ, các tệp còn lại được đọc riêng theo batch nhỏ. CSV không suy ra coverage từ việc lệnh đã in file.
- Đã đọc lại báo cáo UTF-8 và kiểm CSV có đúng 40 dòng, gồm 30 READ_FULL và 10 NOT_READ_THIS_PASS; không có ký tự thay thế Unicode. Git status ban đầu bị dubious ownership; chạy lại với safe.directory chỉ trong lệnh, không sửa cấu hình Git toàn cục.

Controller cần tiếp tục đúng 10 dòng NOT_READ_THIS_PASS trước khi đánh hoàn tất audit compact. Không có câu hỏi chưa giải quyết ngoài phạm vi kiểm chứng còn mở nêu trên.
