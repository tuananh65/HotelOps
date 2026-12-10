# Rà soát inventory và báo cáo Compact

Status: DONE_WITH_CONCERNS. Hoàn thành đọc ngữ nghĩa 6/6 tệp được giao, 3.509 dòng; không đồng nghĩa hoàn tất audit repository hoặc xác minh runtime. Ledger [inventory-ui-coverage.csv](inventory-ui-coverage.csv) chứa SHA-256 hiện tại và khoảng dòng thực đọc.

## Phát hiện mới

### UI-I01 — Medium — sắp xếp theo tên làm lỗi render báo cáo Owner ngoài nhân sự

- `frontend/src/compact/owner-reports.tsx:70-82`: `staffRows` luôn được tính ngay trong render, không kiểm tra `report === "staffing"`. Khi `sort === "title"`, callback dòng 78 gọi `a.department.localeCompare(b.department, "vi")`.
- `owner-reports.tsx:235-260`: các báo cáo không phải staffing có lựa chọn “Tên”, value `title`. Dòng 65 gửi sort đến server; dòng 369-407 hiển thị dữ liệu báo cáo chung, nhưng phép tính staffRows đã chạy trước JSX.
- `src/HotelOps.Api/Compact/Services/InsightService.OwnerReports.cs:9-10`: MonitoringRow có Branch/Title nhưng không có Department. Dòng 38-44 trả loại này cho báo cáo phòng; 46-75 trả cùng dạng cho tài sản, kế hoạch, chứng từ và công việc. Staffing có trường department riêng tại dòng 93.
- Điều kiện tái hiện theo source: mở báo cáo phòng có ít nhất hai dòng phù hợp trong trang, để tìm kiếm trống, chọn Bộ lọc → Sắp xếp → Tên. Sau phản hồi API, sort chạy comparator với department undefined và ném TypeError trong render. Không khẳng định đã thử browser hoặc production.
- Kiểm chứng: trích nguyên biểu thức staffRows từ source, chỉ bỏ annotation TypeScript `: Row`, thực thi Node với hai giá trị đầu vào theo cấu trúc MonitoringRow. Sort latest trả hai dòng; sort title ném TypeError như dự đoán. `node --check` và assertions Passed. Đây là kiểm phép tính thuần bằng dữ liệu đầu vào kiểm tra, không phải mock API, dữ liệu DB hay kiểm thử tích hợp.
- Đề xuất: chỉ tính/lọc/sắp xếp staffRows khi report là staffing; báo cáo còn lại dùng kết quả sort server. Bổ sung kiểm render báo cáo phòng/tài sản theo tên với nhiều dòng trước khi đóng lỗi.

## Phạm vi ngữ nghĩa đã hoàn tất

- `catalog.tsx:1-848`: lookup, phạm vi danh mục, quyền đọc/ghi global và branch, loadAll/paging, lọc/tìm kiếm/sắp xếp, tạo/sửa có rowVersion, bật/tắt trạng thái, cây khách sạn/phòng, phân quyền role, drawer vật tư và kiểm lookup trước lưu. Khoảng output đọc: 1-290; 291-848.
- `documents.tsx:1-738`: tuyến Transfers, nhóm loại/quyền, scope đọc, danh sách/chọn chứng từ, quyền sở hữu MR và capability duyệt, lifecycle action, tạo với operation key, thêm dòng theo base unit, ghi sổ/duyệt/từ chối/hủy/đóng và history. Khoảng đọc: 1-380; 381-738.
- `inventory-documents.tsx:1-618`: nhóm chứng từ, lịch sử cấp nhân viên, tìm/lọc/ngày, page size 25 nhất quán Pager, tạo receipt có khóa useRef, capability server, ghi sổ và dẫn xuất theo số còn lại, bảng kiểm kê, form con, batch adjustment và history. Khoảng đọc: 1-310; 311-618.
- `insights.tsx:1-498`: danh sách báo cáo theo quyền, query ngày/branch, flatten transfer lines, CSV và giới hạn bản ghi, dashboard theo vai trò, thông báo đọc/xác nhận và mở đúng domain, audit paging, bảng báo cáo và biểu đồ. Khoảng đọc: 1-255; 256-498.
- `owner-overview.tsx:1-347`: metrics snapshot, bảng so sánh chi nhánh, phạm vi/ngày, CSV so sánh, drawer và timeline cộng theo ngày/tuần thứ Hai/tháng từng chi nhánh. Đọc 1-347.
- `owner-reports.tsx:1-460`: loại báo cáo theo canGlobal, scope/date/search/status/sort/page, snapshot so với kỳ phát sinh, xuất trang CSV, staffing paging client, liên kết domain và chi tiết preventive. Đọc 1-460.

## Loại bỏ nghi vấn và không đếm trùng

- FE-S02 đã bao gồm giới hạn `23:59:59` trong Insights:106; không tạo finding mới. InventoryDocuments:85 dùng mốc local với `.999`, không gán cùng lỗi một giây chỉ từ tên bộ lọc.
- DATA-S02 (LOW dựa BaseQty) và BFIN-S01 (casing đại diện) giữ là phát hiện trước; không nhân bản ở báo cáo này.
- Nhãn APPROVED thành “Chờ duyệt” tại InventoryDocuments:333,393 là quyết định UX ghi rõ `docs/ui/compact-ux.md:232`; không báo lỗi đảo trạng thái.
- Không báo lỗi mất dữ liệu khi đổi route chỉ dựa useState: báo cáo trước đã xác minh remount app.tsx:605. Không nâng bằng chứng đã đọc của người khác thành READ_FULL trong ledger này.
- Không báo xuất CSV Owner chỉ có một trang là thiếu phạm vi: OwnerReports:168 ghi rõ “Xuất trang CSV”; quy tắc UX dòng 160 yêu cầu đúng trang. Tổng quan xuất bảng so sánh riêng tại OwnerOverview:150-159.
- useQuery tại ui.tsx:19-40 bỏ dữ liệu khi path đổi và khi lỗi; loại bỏ nghi vấn CSV xuất dữ liệu cũ sau request thất bại trong OwnerOverview chỉ dựa thiếu query.error ở disabled.

## Bằng chứng bổ sung và khoảng trống

Đọc đầy đủ plan.md và ui-final-review.md (lần sau explicit UTF-8), skill ak-code-review/SKILL.md và references/codebase-scan-workflow.md. Đọc đầy đủ InsightService.OwnerReports.cs:1-109 để xác minh hợp đồng finding, ui.tsx:1-80 để xác minh useQuery. Chỉ tìm đoạn liên quan trong các báo cáo cũ; không coi đã đọc toàn bộ chúng. docs/ui/compact-ux.md có output bị cắt; chỉ các phần nhìn thấy và kết quả tìm dòng được dùng, không đánh READ_FULL tài liệu này. Sáu tệp source được đọc trọn theo chunk, không output nào của sáu tệp bị cắt.

Chưa đọc lại toàn bộ child modules InventoryDocumentForm/StocktakeItems/ReceiptDraftHeader/Transfers/CSV helper và toàn bộ backend quyền/lifecycle trong lượt này; không chứng nhận các luồng ấy end-to-end. Không kiểm browser/mobile/accessibility, API, DB, xuất CSV thật, mất response sau commit hay cạnh tranh rowVersion. Chưa đối chiếu toàn bộ SRS/SDS hoặc sơ đồ trong phạm vi này. Bốn tệp còn lại từ khoảng trống báo cáo UI trước (assets, rooms, work, workday) thuộc phần phân công khác, không được đóng bởi báo cáo này.

## Kiểm chứng và thay đổi

- Chỉ tạo inventory-ui-review.md và inventory-ui-coverage.csv trong thư mục audit. Không sửa source/DB/docs gốc/báo cáo khác; không commit/push/deploy; không khởi chạy process nền.
- Build: Not Run; automated suite: Not Run theo yêu cầu không chạy lại. Node syntax và probe biểu thức: Passed. Browser/API/database: Not Run.
- Đọc qua exec_command require_escalated vì controller đã ghi nhận helper thông thường lỗi; không có automatic approval rejection trong lượt này.
- Hai lần rg dùng wildcard đường dẫn Windows không hợp lệ được chạy lại với -g và giới hạn -m; không dựa vào kết quả lỗi để kết luận không trùng.
- Hash/line count ledger và UTF-8 được kiểm tra lại sau ghi. Không có câu hỏi nghiệp vụ chặn review; vấn đề còn mở là kiểm chứng runtime và các phạm vi chưa được giao.