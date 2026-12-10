# Bảo trì có ảnh và danh sách cấp vật tư

Đã dùng AgentKit cook, frontend, review và sub-agent theo phạm vi tệp. Bổ sung danh sách cấp thực tế, lọc kỹ thuật viên trong ca/rảnh trước, bàn giao trước nhận và hai kết quả sửa chữa có bằng chứng. Loại bỏ phân tích/xác minh nguyên nhân; giữ lịch sử.

Review phát hiện tên sự kiện thất bại không khớp giao diện ảnh; đã sửa và thêm test. Kiểm tra SQL ban đầu vướng fixture đọc attachmentId ở ngoài envelope fields, đã sửa theo phản hồi API thật. Không thay validation sản phẩm để làm test qua.

Windows sandbox helper lỗi nên dùng escalation theo từng lệnh. npm.ps1 bị execution policy chặn, dùng npm.cmd. AgentKit CLI không có trong PATH; nhật ký được ghi trực tiếp theo cấu trúc hiện có. AgentWiki publish skipped.

Kết quả cuối và giới hạn: [báo cáo triển khai](../reports/implementation-261127-1416-maintenance-and-supply.md). Không commit/push; API và Vite được giữ chạy phục vụ người dùng. Phiên trình duyệt kiểm chứng đã thu hồi.
