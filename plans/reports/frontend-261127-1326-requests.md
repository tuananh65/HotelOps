# Gộp yêu cầu vật tư vào yêu cầu nội bộ

Status: DONE_WITH_CONCERNS

- Sửa frontend/src/compact/app.tsx, requests.tsx, requests.css. Không sửa API, DB, git branch hoặc commit.
- Bỏ menu fulfillment trùng của thủ kho; chuyển #fulfillment sang #requests?tab=materials bằng replace, giữ ID, kind và tham số truy vấn. Liên kết documents loại MATERIAL_REQUEST của thủ kho được chuyển cùng cách.
- MR_VIEW vẫn cho phép vào tab vật tư khi không có IR_VIEW; không gọi API danh sách/types/chi tiết yêu cầu khi thiếu IR_VIEW. ID chứng từ không được sử dụng làm ID yêu cầu.
- InventoryDocuments group=fulfillment và Documents materialOnly đều đọc documents kind=MATERIAL_REQUEST. Giữ InventoryDocuments cho thủ kho để duyệt/tạo chứng từ xuất, giữ Documents cho các vai trò khác để bảo toàn tạo/sửa theo quyền. Đây không phải CONSUMABLE_REFILL_REQUEST trong requests; bổ sung giữa ca vẫn ở Hộp yêu cầu, không trộn ID/lịch sử.
- Nhãn Tất cả, Đã gửi, Cần xử lý. Giải thích Đã gửi theo người tạo mọi trạng thái, Hoàn thành theo kết thúc xử lý.
- RequestWorkflowService.Actions claim chỉ gán HandlerUserId; issue gọi supplies.Refill trong transaction. Thêm hướng dẫn trong chi tiết và dialog claim, không đổi logic cấp đủ hiện hành hoặc tồn kho.
- Giữ CSS dialog giữa màn hình và mobile, thêm văn bản hướng dẫn gọn.

Kiểm chứng: npm.cmd run build Passed (TypeScript và Vite); node --test tests/compact-workflow.test.mjs Passed 5/5; node --check bản JS chuyển từ app.tsx/requests.tsx Passed. Build có hai cảnh báo chú thích PURE từ thư viện SignalR, không phải lỗi mới. Không chạy browser/API/DB thực tế cho module này, không khẳng định đã kiểm tra trực quan mobile hoặc giao dịch kho. Parent cần kiểm tra browser đường dẫn cũ, quyền MR_VIEW-only và tab vật tư với phiên người dùng thực.

Các thay đổi bẩn có sẵn được giữ nguyên. Lần đọc regex từng bị hook hiểu sai là đường dẫn nhạy cảm; không có file nhạy cảm được đọc, sửa bằng thao tác chuỗi trên đúng hai file nguồn.
