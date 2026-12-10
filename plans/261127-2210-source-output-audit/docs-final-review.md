# Rà soát bổ sung tài liệu database và Mermaid

Status: DONE_WITH_CONCERNS. Chỉ tạo hai báo cáo được giao; không sửa tài liệu gốc, source, schema, dữ liệu hoặc cấu hình Git.

## Kết quả

### DOCS-F01 — Low — lỗi cấu trúc 67 bảng Markdown

Bảng từ điển vật lý có 5 ô tiêu đề và dữ liệu nhưng dòng phân cách có 6 ô. Ví dụ: docs/sds/database-access.md:11–13, database-stock.md:154–156, database-supplies.md:11–13 và database-legacy-created.md:11–13. Kiểm tra toàn bộ database*.md xác nhận 67 bảng: access 8, core 7, legacy-created 10, lifecycle 7, stock 7, supplies 6, templates-assets 6, work 7, workday-requests 9.

Số cột tiêu đề/phân cách không khớp cấu trúc bảng GFM. Có nguy cơ hiển thị văn bản thô thay vì bảng; chưa chạy renderer đích nên không tuyên bố đã thấy lỗi trực quan. Khuyến nghị bỏ một ô phân cách tại 67 vị trí rồi kiểm tra output. Đây là lỗi tài liệu, không phải lỗi database.

### Findings đã biết — không đếm lại

- DATA-D01: docs/sds/database.md:159 cho phép nhiều request_workflows trên một document; scripts/database/compact-v2/p0-requests.sql:32 có UNIQUE filtered document_id. Đã xác nhận lại. Mapping Requests.cs:15 đặt WorkId ValueGeneratedNever; không suy ra DB thiếu unique từ việc EF không lặp index.
- DATA-D02: docs/sds/database-stock.md:166 ghi AS như kiểu SQL. Compact/Data/HotelOpsCompactDbContext.cs:606–609 mô tả computed decimal(19,6), persisted. Mermaid inventory.mmd ghi decimal(19,6); nullable trong snapshot không chứng minh nullable live hiện tại.

## Phạm vi

Đọc nội dung đủ 10 tài liệu trước đây PARTIAL/NOT_READ: access, index, stock, supplies, work, workday-requests và bốn legacy. Năm database*.md đã FULL_READ trong data-coverage được kế thừa, không nhận là tự đọc lại toàn bộ.

Đọc đủ 8 Mermaid: access, assets, inventory, overview, structure, system, work, workday. hotelops-full.mmd chỉ đối chiếu cơ học: 40 block trùng chính xác hợp của 7 sơ đồ nhóm; 159 đường quan hệ trùng overview và hợp 7 nhóm. Không nâng thành đọc toàn văn. Hai FK F081/F082 dùng chung đường, phù hợp README. Không kiểm render SVG/PNG/HTML, tọa độ, giao cắt hoặc chữ bị cắt.

docs/database/compact-v2/erd/README.md:5–9 ghi snapshot ngày 22/11/2026, 40 bảng, 493 cột. Không coi thiếu 17 bảng so với SDS 57 bảng là lỗi của snapshot có ngày rõ ràng. Bảng ngoài nhóm chỉ hiện PK đúng như README. Nullable FK, UK đơn cột không lọc không thay thế CHECK nghiệp vụ hoặc unique ghép/filtered. Không tuyên bố snapshot phản ánh DB đang chạy.

## Kiểm chứng

- 536 trích SQL ledger trong database*.md khớp đúng file SQL được liên kết sau chuẩn hóa khoảng trắng. Đây là xác minh trích dẫn, không chứng minh ledger đủ mọi DDL hay là catalog cuối.
- 114 mệnh đề khóa/index/FK của ba legacy-referenced khớp HotelOpsDbContext.cs sau bỏ khoảng trắng: 41 + 44 + 29. Chưa đối chiếu riêng từng CLR property/entity và từng chuỗi EF Property.
- Không có liên kết file tương đối bị thiếu trong 15 database*.md; chưa kiểm anchor.
- Đã đọc MapRequests hoàn chỉnh và đoạn computed BaseQty. Source SQL khác chỉ kiểm snippet cơ học; CSV ghi rõ.
- node --check deployment/render-migration.mjs: Passed, exit 0. Không sửa JavaScript.
- Hai lần chạy Python tạm bị SyntaxError do escape xuống dòng; lần sửa chạy thành công. Không tạo script sản phẩm.
- Hook chặn kiểm tra parser trong thư mục dependency; không thay cấu hình để vượt chặn. Python không có markdown/markdown_it/mistune, nên chưa kiểm render.
- git status báo dubious ownership; đọc lại bằng git -c safe.directory=F:/Hotelops2 thành công, không đổi cấu hình toàn cục.
- Lần ghi báo cáo đầu bị PowerShell chuyển Unicode thành dấu hỏi; đã phát hiện khi đọc lại, ghi lại bằng UTF-8 trực tiếp và kiểm tra.

## Coverage và giới hạn

CSV có 51 đường dẫn duy nhất: 19 FULL_READ, 5 INHERITED_FULL_READ, 1 MECHANICAL_MATCH, 2 PARTIAL_READ, 24 MECHANICAL_SNIPPET_CHECK. FULL_READ chỉ nghĩa đọc nội dung; không đồng nghĩa đối chiếu độc lập mọi cột hoặc đã kiểm runtime. Các trạng thái source cục bộ không thay thế FULL_READ của reviewer data trước đó.

Build: Not Run (không sửa C#; không lặp build). Test: Not Run. API/live DB: Not Run. Chưa apply SQL, restore, xác minh catalog/default/nullable/FK trusted tại DB live hoặc render Mermaid. Không phát hiện lỗi nghiệp vụ/DB mới ngoài hai finding kế thừa; không coi đây là chứng minh không còn lỗi.

Bàn giao docs-final-review.md và docs-final-coverage.csv. Không có câu hỏi nghiệp vụ cần quyết định để hoàn tất phần audit tĩnh này.
