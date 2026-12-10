# Kho và cấu hình yêu cầu nội bộ

## Phạm vi được xác nhận

- Chẩn đoán tồn cơ sở 100 nhưng khả dụng 0; sửa nguyên nhân có chứng cứ, không tạo tồn hoặc hạn sử dụng giả.
- Gộp cấp vật tư vào loại chứng từ trong bảng giao dịch hiện có.
- Bỏ danh mục vật tư khỏi giao diện thủ kho và đường dẫn trực tiếp.
- Làm rõ người tạo, nơi nhận, nội dung yêu cầu; mở rộng cấu hình OM hiện có và kiểm tra phía máy chủ.
- Giữ nguyên dữ liệu lịch sử, schema và các quy trình chuyên biệt. Không commit/push.
- Người dùng đã cho phép tiếp tục sửa trên workspace main hiện tại.

## Công việc

- [x] Chẩn đoán cảnh báo; theo quyết định tiếp theo của người dùng, backup và tạm ngừng ba mặt hàng, giữ nguyên tồn/lịch sử.
- [x] Gộp chứng từ cấp vật tư (issue_documents_1459).
- [x] Loại bỏ menu danh mục thủ kho; route không nằm trong navigation tự về trang mặc định.
- [x] Cấu hình yêu cầu OM và form đúng loại.
- [x] Review, build, test phù hợp; kiểm chứng API/giao diện thực tế. Backend 330 Passed/7 Skipped, frontend 33 Passed; SQL cấu hình rollback Passed.
- [x] Cập nhật tài liệu, báo cáo kết quả và các giới hạn.

Báo cáo: [triển khai và kiểm chứng](../reports/implementation-261127-1506-stock-requests.md).

## Kiểm chứng

Build backend/frontend; kiểm thử điều kiện tồn khả dụng, chứng từ cấp và cấu hình người gửi/người nhận. Kiểm tra thủ kho không mở danh mục qua URL; OM giữ chức năng cấu hình. Không gửi giao dịch nghiệp vụ giả lên dữ liệu đang dùng. Mọi sửa dữ liệu nếu thực sự cần phải có backup và căn cứ riêng.
