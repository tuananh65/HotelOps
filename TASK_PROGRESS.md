# Tiến độ 18/12/2026

Giờ địa phương Asia/Bangkok. Mỗi bước cập nhật cả TASKS.md, TASK_PROGRESS.md và TASK_DECISIONS.md. Kiểm thử trình duyệt dùng API giả lập được ghi riêng với kiểm thử SQL.

## 01 · Yêu cầu bàn giao khó được phát hiện

COMPLETED · 08:32:16 – 08:42:15

- Thay vì mở từng việc để tìm đề nghị, dùng truy vấn sự kiện bàn giao hiện hành cho danh sách có phân quyền. Nút Tiếp nhận mở bước nhập lý do hiện có. Nhân viên nhận thông báo theo đúng sự kiện và có tải lại dự phòng mỗi 5 giây khi chờ.
- Tệp liên quan — CleaningContinuationAccess.cs, WorkService.Maintenance.cs, NotificationService.cs, housekeeping-overview.tsx, work.tsx, ui.tsx, compact-operations-ui.test.mjs.
- Build .NET và web đạt. 531 test .NET đạt, 231 bỏ qua. Hai kiểm thử trình duyệt với API giả lập đạt. Đã soát diff. Chưa chạy hai phiên thật.
- Đã bổ sung children cho State và sửa bộ chọn kiểm thử bị trùng tiêu đề.

## 02 · Kết quả kiểm tra phòng mặc định là Đạt

COMPLETED · 08:42:15 – 08:44:03

- Dùng lựa chọn trống mỗi lần mở và chặn gửi cả trong hàm lưu để tránh ghi Đạt mặc định. Hiện phòng và kết quả cạnh nút lưu.
- Tệp liên quan — paper-inspection.tsx, work.tsx, compact-paper-inspection.mjs, compact-operations-ui.test.mjs.
- Build web và 3 kiểm thử giao diện đạt. Đã đối chiếu điều kiện API và diff.
- Không phát sinh lỗi.

## 03 · Thiếu thông tin khi chọn nhân viên hỗ trợ

COMPLETED · 08:44:03 – 08:45:28

- Dùng cặp tầng, việc hiện tại, việc kế và phút dự phòng do API cung cấp thay cho truy vấn thêm từng nhân viên. Chỉ mở bộ chọn ngoài tầng sau khi bật hỗ trợ.
- Tệp liên quan — cleaning-dispatch-fields.tsx, compact-housekeeping-dispatch.test.mjs.
- Build web, 3 kiểm thử điều phối và kiểm tra diff đạt.
- Không phát sinh lỗi.

## 04 · Form phân công cũ báo lỗi nhưng cập nhật chưa đầy đủ

COMPLETED · 08:45:28 – 08:52:39

- Giữ hộp thoại khi bị từ chối do xung đột. Tải lại phiên bản phòng, chi tiết, ứng viên và danh sách qua cùng lần làm mới, đưa người dùng về bước chọn phòng khi tạo. Phân biệt người nhận trước.
- Tệp liên quan — work.tsx, compact-operations-ui.test.mjs.
- Build web, 7 kiểm thử và diff đạt. Đã mô phỏng lỗi 409, kiểm tra một thông báo và hai phiên bản phòng khác nhau khi gửi lại.
- Không phát sinh lỗi.

## 05 · Trang giám sát dài và lặp thông tin phòng

COMPLETED · 08:52:39 – 08:55:28

- Đặt bảng phòng làm mặc định và cho mở điều phối theo cặp tầng ở chế độ riêng để tránh lặp phòng. Dùng bộ lọc tầng trên máy chủ trước phân trang, kết hợp tìm phòng, trạng thái và nhãn quá hạn.
- Tệp liên quan — OperationsControllers.cs, WorkService.cs, cleaning-queue.tsx, cleaning-dispatch-board.tsx, housekeeping-workspace.css, compact-operations-ui.test.mjs, V3CleaningQueueTests.cs.
- Build web và .NET đạt, 8 kiểm thử web đạt, .NET 531 đạt và 232 bỏ qua. Kiểm thử SQL riêng đạt về lọc tầng, hàng chờ và từ chối quyền nhân viên. Diff đạt.
- Không phát sinh lỗi.

## 06 · Form giao việc chưa phân biệt rõ người chính và hỗ trợ

COMPLETED · 08:55:28 – 08:58:45

- Giữ tự chọn chủ tầng trừ lúc cần chọn ca. Nêu chế độ ngay trên ô hỗ trợ 18 px và giải thích khả năng nhận việc cạnh ứng viên. Lọc theo cờ hỗ trợ của API.
- Tệp liên quan — cleaning-dispatch-fields.tsx, housekeeping-workspace.css, compact-housekeeping-dispatch.test.mjs.
- Build web, 8 kiểm thử web và diff đạt. Đã kiểm tra chọn chủ tầng, chuyển chế độ, loại người bận và làm mới.
- Không phát sinh lỗi.

## 07 · Nút phân công bị khóa nhưng thiếu lý do tại chỗ

COMPLETED · 08:58:45 – 09:01:03

- Đặt lý do khóa cạnh nút, dùng kết quả đánh giá của API và thông tin người nhận đang hoạt động. Hiển thị người mới trước khi gửi và đọc lại sau khi lưu.
- Tệp liên quan — work.tsx, cleaning-dispatch-fields.tsx, compact-operations-ui.test.mjs.
- Build web, 9 kiểm thử web và diff đạt. Mô phỏng 409, xác minh nút khóa, lý do quá hạn, tên mới và phiên bản khi gửi lại.
- Không phát sinh lỗi.

## 08 · Công việc hỗ trợ khác tầng không nổi bật trong danh sách

COMPLETED · 09:01:03 – 09:04:26

- Tra cờ hỗ trợ và ca được lưu trên từng phân công. Truy vấn theo nhóm việc đã được phép xem và hiển thị tầng chính cạnh phòng đích, kèm người giao, người nhận và trạng thái trong chi tiết.
- Tệp liên quan — WorkService.Dispatch.cs, WorkService.Maintenance.cs, WorkService.cs, work.tsx, cleaning-queue.tsx, V3CleaningQueueTests.cs, compact-operations-ui.test.mjs.
- Build web và .NET đạt, 7 kiểm thử web đạt, .NET 531 đạt và 232 bỏ qua. SQL kiểm tra hàng chờ và quyền 1/1 đạt. Diff đạt.
- Không phát sinh lỗi.

## 09 · Luồng làm lại sau kiểm tra không đạt khó theo dõi

COMPLETED · 09:04:26 – 09:06:39

- Tách nhãn lượt dọn gốc đã kết thúc và lần làm lại. Giữ trạng thái quy trình của việc gốc. Nạp liên kết từ API related khi mở lịch sử, nêu lý do và cách chọn người trong form.
- Tệp liên quan — work.tsx, cleaning-queue.tsx, housekeeping-history.tsx, housekeeping-workspace.css, compact-operations-ui.test.mjs.
- Build web, 11 kiểm thử web và diff đạt. Đã kiểm tra liên kết cá nhân và chọn đúng lý do khi có nhiều lần kiểm tra.
- Không phát sinh lỗi.

## 10 · Kết thúc ca chưa nêu công việc đang chặn

COMPLETED · 09:06:39 – 09:11:03

- Dùng một mẫu xác nhận cho lịch và nút kết ca. Truy vấn danh sách chặn bằng cùng điều kiện kiểm tra khi ghi, giới hạn theo tài khoản và chi nhánh. Gắn liên kết phòng và trạng thái bàn giao.
- Tệp liên quan — StaffSupplyService.cs, WorkdayService.cs, shift-reminders.ts, shift-end-confirmation.tsx, shift-close.tsx, workday.tsx, compact-operations-ui.test.mjs, V3CleaningQueueTests.cs.
- Build .NET và web đạt. 29 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL ca làm có phòng chặn đạt 1/1, diff đạt.
- Kiểm thử hồi quy phát hiện thiếu thông tin hoàn vật tư trong cùng lần kết ca. Đã khôi phục nội dung và chạy lại đạt.

## 11 · Gửi yêu cầu vật tư xong nhưng form vẫn giống chưa gửi

COMPLETED · 09:11:03 – 09:14:12

- Thay form đã gửi bằng biên nhận từng nhóm. Truy vấn số và trạng thái thực của phiếu kể cả khi gửi lại cùng mã thao tác, dẫn tới chứng từ đồ vải liên kết. Nêu trường còn thiếu ngay trên nút gửi.
- Tệp liên quan — personal-material-request.tsx, RequestWorkflowService.MaterialCoordination.cs, RequestWorkflowService.RefillOptions.cs, V3PersonalIssueTests.cs, compact-operations-ui.test.mjs.
- Build web và .NET đạt. 30 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL tạo biên nhận rồi duyệt, trừ tồn đúng một lần đạt 1/1. Diff đạt.
- Không phát sinh lỗi.

## 12 · Giao diện hiển thị mã kỹ thuật thay vì tên dễ hiểu

COMPLETED · 09:14:12 – 09:17:28

- Bổ sung tên người thao tác, mã vật tư và nhãn tiếng Việt cho trạng thái, bàn giao, lịch sử. Kết hợp tên với mã tra cứu và chỉ rõ dữ liệu thiếu.
- Tệp liên quan — ui.tsx, requests.tsx, documents.tsx, inventory-documents.tsx, cleaning-completion-report.tsx, material-request-history.tsx, RequestWorkflowContracts.cs, RequestWorkflowService.cs, WorkService.cs, DocumentService.cs, DocumentService.MaterialHistory.cs, compact-operations-ui.test.mjs.
- Build web và .NET đạt. 32 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL duyệt cấp đạt 1/1. Diff đạt.
- Không phát sinh lỗi.

## 13 · Danh sách yêu cầu vật tư khó phân biệt từng phiếu

COMPLETED · 09:17:28 – 09:20:43

- Gộp thông tin cho từng trang chứng từ từ người tạo, sự kiện gửi, ca ghi nhận và phòng. Dùng chung hiển thị trên hộp thư và tab vật tư, thêm lọc theo trạng thái và sắp xếp theo trạng thái hoặc thời gian chờ.
- Tệp liên quan — DocumentService.cs, DocumentService.MaterialHistory.cs, material-request-summary.tsx, requests.tsx, inventory-documents.tsx, documents.tsx, compact-operations-ui.test.mjs, V3PersonalIssueTests.cs.
- Build web và .NET đạt. 33 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL xác minh tên, ca, thời điểm gửi, lọc chờ duyệt và thứ tự chờ trên phiếu mới đạt. Diff đạt.
- Không phát sinh lỗi.

## 14 · Chỉ số vật tư trên dashboard chưa giải thích phạm vi

COMPLETED · 09:20:43 – 09:23:36

- Đếm riêng chờ duyệt, đã duyệt chờ xuất và đã xuất một phần qua GET /api/v2/documents/material-counts. Dùng cùng truy vấn phân quyền với danh sách. Hiển thị chi nhánh, thời điểm và mở tab vật tư đúng trạng thái.
- Tệp liên quan — OperationsControllers.cs, DocumentService.MaterialHistory.cs, material-metrics.tsx, material-request-summary.tsx, inventory-dashboard.tsx, insights.tsx, documents.tsx, inventory-documents.tsx, V3PersonalIssueTests.cs, compact-operations-ui.test.mjs.
- Build .NET và web đạt, 29 kiểm thử web đạt. .NET 531 đạt và 233 bỏ qua. SQL đối chiếu cả ba KPI với tổng danh sách đã lọc đạt. Diff đạt.
- Không phát sinh lỗi.

## 15 · Form đăng nhập trống thiếu lỗi hiển thị trong trang

COMPLETED · 09:23:36 – 09:25:06

- Dùng lỗi tiếng Việt bên dưới từng ô đăng nhập, liên kết aria-describedby và focus trường trống đầu tiên. Dùng chung thông báo khi thông tin đăng nhập sai.
- Tệp liên quan — auth.tsx, login-refresh.css, compact-operations-ui.test.mjs.
- Build web, 14 kiểm thử giao diện và diff đạt. Đã thử gửi bằng Enter, chuyển focus, xóa lỗi theo ô, số lần gọi đăng nhập và lỗi 401 chung.
- Không phát sinh lỗi.

## 16 · Ngày giờ và nhãn chưa nhất quán

COMPLETED · 09:25:06 – 09:32:03

- Dùng chung dd/MM/yyyy và HH:mm, giữ giây cho nhật ký. Chuẩn hóa cách đọc thời điểm SQL không có độ lệch UTC, bảo toàn ngày lịch. Dùng mẫu nút xác nhận và hủy chung cho kiểm tra phòng.
- Tệp liên quan — date-display.ts, api.ts, cleaning-dispatch.ts, paper-inspection.tsx, ui.tsx, housekeeping-history.tsx, housekeeping-staff.tsx, housekeeping-personal.tsx, maintenance-personal.tsx, scheduling-staff.tsx, workday.tsx, workday-assignment.tsx, personal-material-request.tsx, inventory-dashboard.tsx, requests.tsx, insights.tsx, material-request-history.tsx, housekeeping-overview.tsx, cleaning-queue.tsx, material-request-summary.tsx, attendance-summary.tsx, weekly-calendar.tsx, compact-workday-floor-pairs.test.mjs, compact-housekeeping-dispatch.test.mjs, compact-operations-ui.test.mjs.
- Build web, 41 kiểm thử và diff đạt, bao gồm chuyển ngày qua nửa đêm, giờ theo chi nhánh, giây và lịch cặp tầng.
- Đã xử lý lỗi TS5097 bằng cách dùng đường dẫn import chuẩn và đóng gói kiểm thử qua esbuild. Cập nhật kỳ vọng ngày 07/12 theo định dạng mới.

## 17 · Tên chi nhánh biến mất khi menu thu gọn

COMPLETED · 09:32:03 – 09:36:31

- Đặt tên và mã chi nhánh bên trên tiêu đề, tách khỏi bộ chọn sẵn có. Chủ khách sạn thấy đúng phạm vi giám sát, kể cả Tất cả chi nhánh.
- Tệp liên quan — app.tsx, task-ux.css, compact-operations-ui.test.mjs.
- Build web, 17 kiểm thử và diff đạt. Kiểm tra giao diện thật với CSS ở 375 px, menu thu gọn và thay đổi phạm vi chủ khách sạn.
- Đã sửa thứ tự khởi tạo biến vai trò sau khi kiểm thử phát hiện lỗi hiển thị. Cấu hình kiểm thử xử lý ảnh nền tĩnh qua URL.

## Hậu kiểm điều phối và hồi quy · 09:53 – 10:29

- **03, 06 · COMPLETED** — Sửa nhãn phút đến mốc bàn giao, trả về người bị loại trong đúng phạm vi và hiện lý do tại tên. Tệp HousekeepingDispatch.cs, WorkService.Dispatch.cs, cleaning-dispatch.ts, cleaning-dispatch-fields.tsx, compact-housekeeping-dispatch.test.mjs, V3CleaningQueueTests.cs. Ba kiểm thử điều phối và một bài SQL về phân quyền, lý do và chế độ tầng đạt. Một lần lọc nhầm tên 03 trong bộ UI bị treo, đã dừng đúng tiến trình và chạy đúng bộ.
- **04, 07 · COMPLETED** — work.tsx, compact-operations-ui.test.mjs. Sau HTTP 409, chờ chi tiết mới trước khi tìm ứng viên. Hai ca gán lại và chuyển sang chờ kiểm tra đều đạt, kiểm tra cả nút bấm và gửi bằng bàn phím.
- **05, 08, 09 · COMPLETED** — WorkService.cs, cleaning-queue.tsx, V3CleaningQueueTests.cs. Lấy việc hiện tại trước khi lọc, đếm và phân trang. Hai kiểm thử SQL hàng đợi đạt, gồm chuyển về gốc sau khi gửi kiểm tra lại.
- **10–12 · COMPLETED** — Chạy toàn bộ web lần đầu thấy 12 lỗi. Sửa 11 kỳ vọng và phụ thuộc bộ dựng thử trong compact-hk15-materials.test.mjs, compact-post-integration.test.mjs, compact-material-verification.test.mjs và maintenance-photo-report.test.mjs. Bỏ hai kiểm tra dư trong personal-material-request.tsx. Kiểm tra biên nhận trước khi đóng và xác minh mở lại biểu mẫu trống. Nhóm 47 kiểm thử đạt. Đang kiểm tra riêng lỗi còn lại của shift-planning-vietnamese.test.mjs.
- **Kiểm chứng tổng hợp** — Build .NET 0 cảnh báo, 0 lỗi. Build web đạt. 37 ca UI điều phối, nghiệp vụ và hộp thư đạt. Toàn solution 531 đạt, 235 bỏ qua. Chạy riêng 19 ca trên bản sao SQL, 19 đạt và 0 bỏ qua. Đã cập nhật docs/ui/compact-ux.md.

## Kết thúc hậu kiểm · 10:29 – 10:37 · COMPLETED

- Toàn bộ frontend chạy lại bằng npm.cmd test đạt 3.953, bỏ qua 1, thất bại 0. Kiểm thử shift-planning-vietnamese.test.mjs từng thất bại ở bước khóa Bộ phận, sau đó đạt trong toàn bộ suite với mã màn này và kiểm thử giữ nguyên.
- Mục 02, 09, 16 — cập nhật compact-paper-inspection.mjs theo quyền ghi kết quả, quyền thao tác trong ca, phản hồi việc làm lại, liên kết lịch sử và bộ lọc ngày. Kiểm thử độc lập trên bản build dùng trình duyệt thật, API mô phỏng, đạt cả xung đột, ghi chú, kiểm tra lại và độ rộng 1440, 768, 375, 320 px. Máy chủ xem thử cục bộ đã đóng.
- Git diff --check đạt. Kiểm tra lại mốc nhánh, 63 tệp sửa và 11 tệp mới trong phạm vi. Đã tổng hợp TASK_REPORT.md, TASK_DECISIONS.md và cập nhật TASKS.md.
