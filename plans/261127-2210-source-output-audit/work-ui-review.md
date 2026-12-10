# Rà soát đầy đủ bốn module công việc, phòng, lịch ca và tài sản

Status: DONE_WITH_CONCERNS. Hoàn tất đọc ngữ nghĩa 4/4 tệp được giao, tổng 3.565 dòng. Không xác nhận thêm lỗi nguồn mới trong lượt này; đây không phải chứng nhận không có lỗi hoặc hoàn tất audit toàn repository.

## Phạm vi và bằng chứng

Đọc plan.md và ui-final-review.md trong cùng thư mục; áp dụng skill ak-code-review và hướng dẫn codebase scan. Đối chiếu các quyết định liên quan trong docs/ui/compact-ux.md, đặc biệt các cập nhật cuối ngày 27/11. Các báo cáo trước chỉ được tìm đoạn liên quan để tránh đếm trùng. Không thay đổi báo cáo cũ.

| Tệp | Các đoạn đã đọc đầy đủ | Nội dung kiểm tra |
| --- | --- | --- |
| frontend/src/compact/work.tsx | 1–400; 401–720; 721–1080; 1081–1430; 1431–1740; 1741–1958 | Phân loại và phạm vi danh sách, bộ lọc/phân trang, quyền tạo, assignment/capabilities, lệnh chuyển trạng thái, khóa gửi, form tạo/phân công, bàn giao, liên kết công việc, báo cáo ảnh, kiểm tra giấy, checklist lịch sử, tài sản thay thế và lịch sử |
| frontend/src/compact/rooms.tsx | 1–250; 251–500; 501–704 | Board phòng, lọc/đếm/phân trang, nhãn lễ tân, room facts, refresh 30 giây, drawer, thao tác đặt/hủy/nhận/trả/chuyển/block, version nguồn và đích, liên kết workflow/lịch sử |
| frontend/src/compact/workday.tsx | 1–230; 231–438 | Lịch quản lý và cá nhân, audience, ngày/tuần, ca ngừng sử dụng, ca quá hạn chưa bắt đầu, capacity, kết thúc ca, hoàn trả chờ, form phân công/hủy và lịch sử |
| frontend/src/compact/assets.tsx | 1–240; 241–465 | Nguồn dữ liệu theo phạm vi/vai trò, tìm/lọc/sắp xếp/phân trang, cây vị trí OM, editor Catalog, lịch sử sửa chữa, thay thế, nhận/từ chối bàn giao, action move/condition/retire và rowVersion |

[work-ui-coverage.csv](work-ui-coverage.csv) lưu SHA-256 và phạm vi chính xác của từng tệp. Có lần output gộp tài liệu bị cắt; bốn module trên đã được đọc đủ từng đoạn không có đoạn source bị bỏ qua. Không dùng số lượng file in ra làm bằng chứng đọc.

## Các nghi vấn đã loại bỏ

- Lịch tuần qua năm không thiếu mốc chỉ vì workday.tsx:56–58 gọi một year. WorkdayCalendar.cs, phương thức Calendar, chủ động thêm tháng 12 năm trước và tháng 1 năm sau. Đã đọc toàn bộ tệp này để xác minh; workday.tsx:231–250 lọc marker theo ngày hiển thị. Không tạo finding cho giả thuyết đã bị backend bác bỏ.
- Hoàn trả sau 5 phút ở workday.tsx:118,202–205 là hành vi được chốt trong compact-ux.md:258–271; không áp quy tắc tự hoàn trả ngay khi hết giờ ở phần lịch sử của tài liệu để báo lỗi.
- Không có nút bắt đầu ca thủ công là chủ đích. Việc menu lịch cá nhân đã được bỏ có quyết định tại compact-ux.md:281; không dùng phần lịch cá nhân còn trong component để kết luận menu production phải tồn tại.
- Báo sự cố của lễ tân ở rooms.tsx:615–622 có điều kiện canOperate khi là lễ tân, phù hợp quyết định bổ sung compact-ux.md:185–189; không báo lỗi theo quyết định cũ cấm lễ tân tạo sự cố.
- Checklist và pause bị ẩn đối với vệ sinh; Maintenance dùng báo cáo kết quả và ẩn nghiệm thu cũ tại work.tsx:343–346,1376–1413,1653. Các quyết định sau cùng cho phép/đòi hỏi cách này, không coi là thiếu tính năng theo mô tả cũ.
- Không kết luận mọi state bị giữ sai khi đổi chi nhánh chỉ từ useState trong các module này. ui-final-review.md đã kiểm shell remount theo branch/route; lượt này không thay thế bằng suy đoán cục bộ.
- Không đếm lại FE-S01, UI-C01, UI-C02 hoặc UI-F01; các phát hiện trước giữ nguyên bằng chứng và phạm vi của reviewer trước.

## Giới hạn và việc chưa xác minh

- Đọc đầy đủ bốn module không bao gồm kiểm toán đầy đủ các component con và các service phía server được import/gọi. Chỉ đọc bổ sung toàn WorkdayCalendar.cs, api.ts:285–300 và kết quả tìm kiếm controller/calendar để kiểm nghi vấn nêu trên. Không tăng coverage đầy đủ cho api.ts, controller hoặc các service còn lại.
- Chưa chạy browser thực, keyboard/mobile/contrast, network race, mất response sau commit, concurrent rowVersion, phân quyền phủ định, upload ảnh, API hoặc SQL. Các cờ can/capabilities phía UI không phải bằng chứng server authorization đúng.
- Chưa đối chiếu từng output/SRS/SDS/diagram/test case của bốn luồng trong lượt này; controller tiếp tục phần traceability toàn audit. Không kết luận menu legacy còn reachable chỉ từ component còn tồn tại.
- Những tệp còn mở trong ui-final-review.md ngoài bốn tệp này thuộc reviewer khác; không tự đánh dấu đã đọc hay ghi đè ledger của họ.

## Kiểm chứng và thay đổi

Chỉ tạo work-ui-review.md và work-ui-coverage.csv trong thư mục audit được giao. Không sửa application, tài liệu gốc, DB, cấu hình Git; không commit/push/deploy hoặc khởi động process nền. Shell dùng require_escalated cho đọc và ghi hai báo cáo do helper thông thường bị lỗi theo handoff; không có automatic approval rejection trong lượt này.

Build: Not Run. Automated tests: Not Run (không chạy lại theo phân công). API/database/browser: Not Run. Kiểm tra báo cáo bằng Node: syntax của script kiểm tra qua node --check và xác minh CSV 4 dòng/3.565 dòng nguồn, hash, UTF-8; không coi đây là kiểm tra cú pháp TypeScript/TSX hoặc kiểm thử nghiệp vụ.

Không có câu hỏi nghiệp vụ buộc dừng. Khoảng trống chính xác: runtime/negative API/concurrency/browser và đối chiếu output toàn bộ như trên; khoảng trống đọc bốn module được giao: không còn.