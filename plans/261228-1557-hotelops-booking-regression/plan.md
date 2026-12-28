# Kiểm tra lại HotelOps và Booking ngày 28/12

Phạm vi đã chốt gồm các lỗi 1–31 của báo cáo test 28_12. Giữ quy trình, quyền truy cập và các nhánh bảo trì, dọn phòng, đặt phòng đã đạt. Dùng bộ kiểm thử theo vai trò, cả màn hình 390 px và máy tính.

- [x] Kho và phiếu vật tư (5, 7, 8, 11, 24, 25). Kiểm tra quyền người gửi, trạng thái chờ, cấp một phần và giờ Việt Nam.
- [x] Sự cố, bảo trì và tài sản (2, 9, 10, 13, 17). Đối chiếu lịch sử, trạng thái và thông báo với bước thực tế.
- [x] Nhân sự và cấu hình (12, 14, 27–29). Kiểm tra thao tác ở chiều rộng nhỏ.
- [x] Lịch, buồng phòng, ca làm và giao diện dùng chung (1–4, 6, 15, 16, 18–23). Kiểm tra thẻ cuối, giờ quá hạn, kết ca và nhãn từng vai trò.
- [x] Nhật ký và báo cáo (26). Hiện tên người, phòng và số phiếu đúng phạm vi.
- [x] Booking (30–31). So sánh tên phòng, hạng phòng, lượt và màu trạng thái với HotelOps.
- [x] Chạy kiểm thử tập trung và hồi quy, build hai ứng dụng, rà soát độc lập và ghi nhận giới hạn xác minh.

## Kết quả theo báo cáo 28/12

| Mục | Kết quả triển khai |
| --- | --- |
| 1–2 | Bỏ hướng dẫn lặp ở lịch, báo cáo, phân công và xác nhận sự cố. Giữ thông tin sức chứa, ngày lễ, ngày bỏ qua và giới hạn dữ liệu khi áp dụng. |
| 3–4 | Phân trang nằm dưới thẻ cuối. Câu xác nhận bắt đầu nêu rõ việc dọn phòng. |
| 5, 7–8 | Nhân viên xem chi tiết phiếu đã gửi. Thủ kho có quyền cấp tiếp tục thấy phiếu đầu ca chờ cấp hoặc cấp một phần. Đồng nhất nhãn “Chờ cấp đồ” cả ở lịch sử. |
| 6 | Hiện “Thay” và “Thu hỏng”. Dòng chỉ thu đồ vải ghi thêm số đã thu về dưới tên để đọc được số liệu cũ. |
| 9–10, 13, 17 | Hai lối vào lịch sử đội bảo trì dùng cùng danh sách theo quyền. Đồng bộ trạng thái tiếp nhận, sửa chữa, chờ xác nhận và thông báo sự cố. Tài sản chưa có kế hoạch hiển thị rõ lý do mục trống. |
| 11 | Xác minh lô theo giờ Việt Nam, giữ cả phần giây của thời điểm gốc khi người dùng chỉ sửa thông tin khác. |
| 12, 14–16, 18–19 | Đồng bộ nút chuyển tuần, cho nút quản lý xuống dòng, thu gọn nhãn, dùng ngày giờ địa phương, bỏ mô tả lặp và tách số giờ của lễ tân khỏi nhãn. |
| 20–23 | Thông báo đúng khi nhân viên buồng phòng đã kết ca, ưu tiên ca sắp tới. Hiển thị tên việc trong lịch sử, Việt hóa tổng quan và hiển thị thời lượng quá hạn. |
| 24–26 | Hiển thị số phiếu ngắn, căn bộ lọc tồn kho, Việt hóa nhật ký và báo cáo. Bổ sung tên người thực hiện, số phòng theo chi nhánh và hỗ trợ tìm theo nhãn. |
| 27–29 | Thẻ nhân viên trên điện thoại, ô phạm vi dưới tên quyền, thống nhất nút và tiêu đề thêm chi nhánh, vai trò. |
| 30–31 | Booking dùng tên trang, hạng phòng và lượt bằng tiếng Việt. Nhãn “Đã đặt” dùng cùng nền tím với HotelOps, “Cần dọn dẹp” dùng nền vàng. |

## Kiểm chứng

- HotelOps API build đạt, 0 lỗi và 0 cảnh báo. Lượt `dotnet test HotelOps.slnx` mặc định có 583 đạt, 294 bỏ qua, 0 lỗi.
- SQL Server trên bản sao kiểm thử V3 có 27/27 bài bảo trì và vật tư đạt. Nhóm thông báo ca đạt 2/2, gồm một bài truy vấn SQL và một bài kiểm tra thời điểm. Các bài ghi SQL dùng giao dịch hoàn tác. Bản sao điều phối cũ có ràng buộc tầng cũ, bản sao ca tháng 11 thiếu cột tầng. Đã kiểm tra lại trên bản sao phù hợp, giữ điều kiện chỉ chạy với tên DB kiểm thử. Dữ liệu kiểm thử cấp phát có thêm bước xác nhận thực nhận trước khi kiểm tra số dư.
- HotelOps frontend build đạt. Lượt `npm test` ban đầu có 4.087 đạt, 1 bỏ qua và 1 lỗi do kiểm tra còn tìm “Làm lại #9”. Đã kiểm tra tên việc thật, liên kết đến đúng phiếu và lý do làm lại. Lượt sau chạy lại 12 tệp liên quan, đạt 192/192 (75 + 78 + 39). Chưa chạy lại toàn bộ bộ kiểm thử sau điều chỉnh cuối.
- Booking frontend build đạt, 10/10 bài Vitest và 2/2 kịch bản Playwright đạt trên Edge. Máy thiếu bản Chromium mặc định của Playwright.
- Kiểm tra trình duyệt với dữ liệu thử ở nhiều chiều rộng, gồm 390 px và máy tính. Tại 390 px, phân trang dọn phòng nằm dưới thẻ cuối 19 px. Màu nền Đã đặt của Booking là `#e1cbff`. Chưa chạy giao dịch liên thông qua hai API thật hoặc trên điện thoại vật lý.
- Cảnh báo khi build HotelOps liên quan chú thích SignalR và gói ExcelJS trên 500 kB. Lint Booking có hai cảnh báo tại `web/src/lib/use-resource.ts`. Kiểm tra `git diff --check` đạt ở cả hai dự án, Git có thông báo chuyển đổi LF/CRLF trên Windows.
- Phạm vi gồm 31 lỗi. Các câu hỏi nghiệp vụ trong tài liệu được để riêng chờ quyết định. Không thay đổi lược đồ hoặc triển khai lên hệ thống vận hành.

## Tệp đã sửa và tạo

Năm nhóm đầu cùng thư mục kế hoạch thuộc HotelOps. Nhóm `web/src/` thuộc Booking.

- `frontend/src/compact/` — `admin.tsx`, `app.tsx`, `assets.tsx`, `attendance-summary.tsx`, `catalog.tsx`, `cleaning-completion-report.tsx`, `cleaning-dispatch-board.tsx`, `cleaning-material-report-table.tsx` (mới), `cleaning-queue.tsx`, `compact.css`, `dashboard-colors.css`, `documents.tsx`, `hotel-workspace.tsx`, `housekeeping-history.css`, `housekeeping-history.tsx`, `housekeeping-mobile.css`, `housekeeping-overview.tsx`, `initial-issue.tsx`, `insights.tsx`, `inventory-dashboard.tsx`, `inventory-document-model.ts`, `inventory-documents.tsx`, `inventory-lifecycle.tsx`, `maintenance-overview.tsx`, `maintenance-workspace.tsx`, `material-request-history.tsx`, `material-request-inbox.ts`, `personal-material-request.tsx`, `personal-materials.tsx`, `requests.tsx`, `reusable-inventory.tsx`, `role-permissions.tsx`, `room-issues.tsx`, `room-operational-detail.tsx`, `scheduling-staff.tsx`, `shift-access-notice.ts`, `shift-command-guard.tsx`, `shift-status.css`, `stock.css`, `stock.tsx`, `task-ux.css`, `use-domain-requests.ts`, `work.tsx`, `workday-assignment.tsx`, `workday.tsx`
- `frontend/tests/` — `compact-admin-catalog-invitations.test.mjs`, `compact-attendance-summary.mjs`, `compact-housekeeping-supervisor.mjs`, `compact-material-inbox.test.mjs`, `compact-navbar-titles.mjs`, `compact-operations-ui.test.mjs`, `compact-post-integration.test.mjs`, `compact-report-access.test.mjs`, `compact-shift-access-browser.test.mjs`, `compact-shift-access-notice.test.mjs`, `compact-v10-flows.mjs`, `compact-workday-manager-target.test.mjs`
- `src/HotelOps.Api/Compact/Services/` — `DocumentService.InitialIssue.cs`, `DocumentService.Inventory.cs`, `DocumentService.MaterialHistory.cs`, `DocumentService.cs`, `InsightService.Audit.cs` (mới), `InsightService.Inventory.cs`, `InsightService.Maintenance.cs`, `InsightService.OperationsEvents.cs`, `InsightService.Personal.cs`, `InsightService.cs`, `MaintenanceQueries.cs` (mới), `WorkService.Maintenance.cs`, `WorkService.MaintenanceInbox.cs`, `WorkService.RoomIssues.cs`, `WorkService.cs`, `WorkdayService.CommandAccess.cs`
- `tests/HotelOps.Compact.Tests/` — `InsightAuditTests.cs` (mới), `Note2511MaintenanceDatabaseTests.cs`, `ShiftAccessNoticeDatabaseTests.cs`, `V3MaintenanceResumedTests.cs`, `V3PersonalIssueTests.cs`
- `docs/ui/` — `compact-ux.md`
- `plans/261228-1557-hotelops-booking-regression/` — `plan.md` (mới)
- `web/src/` — `components/AppLayout.tsx`, `lib/labels.ts`, `lib/rooms.ts`, `pages/RoomBoardPage.test.tsx`, `pages/RoomBoardPage.tsx`
