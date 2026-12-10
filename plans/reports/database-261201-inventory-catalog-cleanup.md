# Xóa vật tư và chuẩn hóa đơn vị — 01/12/2026

## Phạm vi được duyệt
Người dùng yêu cầu cả Development và Production AWS: xóa Dung dịch vệ sinh, Găng tay, Xà phòng; Nước uống và Dầu gội dùng Chai; Khăn tắm dùng Cái. Chỉ thao tác dữ liệu, không sửa source, schema hoặc deploy.

## Development — hoàn tất
Host localhost; database HotelOpsCompactWorkdayTestLocalDev_20261126, khớp record launcher Development-Api.
Schema thực tế dùng Compact/Data/HotelOpsCompactDbContext.cs và reference_values (kind UOM), không phải mapping EF backend cũ.

- Xóa inventory_items: 3; inventory_policies: 3; item_lifecycle_profiles: 6. Ba vật tư đã inactive và không có tham chiếu giao dịch, batch hoặc số dư trước xóa.
- Sửa base_unit_id của Dầu gội/Nước uống sang P0-BOTTLE (Chai), Khăn tắm sang P0-EACH (Cái).
- Đồng bộ unit_id: 14 inventory_document_lines, 7 supply_configurations, 6 staff_supply_balances; không có request_workflow_lines tương ứng.
- Không đổi số lượng, conversion_factor (tất cả bằng 1), giá, tồn kho, phiếu, người dùng hoặc trạng thái nghiệp vụ.
- Nhãn UOM dùng chung DEMO-EA không bị đổi để tránh ảnh hưởng bản ghi ngoài phạm vi.

## Backup và xác minh
Backup COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY trước mỗi lần diễn tập/apply. Backup áp dụng:
C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\HotelOpsCompactWorkdayTestLocalDev_20261126_before_inventory_cleanup_4C0101BA04EA432EADA54AD3D783E2F8.bak

Diễn tập rollback đạt rồi COMMIT thật. Transaction SERIALIZABLE/XACT_ABORT, khóa các bảng có item_id trong thời gian sửa. Tạm disable đúng 5 trigger chống sửa snapshot/phiếu trong transaction, chỉ sửa unit_id; enable lại trước commit. Không disable foreign keys. DBCC CHECKCONSTRAINTS không trả lỗi. So sánh count/checksum các trường không phải unit_id/row_version trong 8 bảng trước/sau đạt; checksum là kiểm tra hỗ trợ, không phải chứng minh mật mã.

Sau commit: 0 vật tư cần xóa còn lại, 0 mismatch đơn vị trong phiếu/cấu hình/số dư, 0 trigger bảo vệ bị disable. API http://127.0.0.1:5081/health trả ok/schema3.0.0/57 bảng. Không cần dừng runtime.

Script: inventory-catalog-cleanup.sql; logs: inventory-catalog-cleanup-rehearsal.txt và inventory-catalog-cleanup-development.txt trong cùng thư mục. Script có tham số ExpectedDatabase và ApplyChanges; mặc định hướng dẫn diễn tập ApplyChanges=0. Không chạy trên AWS trước khi xác minh target và các dependencies thực tế; script sẽ chặn nếu vật tư cần xóa có lịch sử giao dịch.

## AWS — chưa thực hiện
Người dùng chọn đăng nhập và mở SSM/SSH. Chưa có target/phiên kết nối dùng được trong công cụ. Máy không có AWS CLI/profile hoặc SSH config; GitHub repository hiện chỉ có AWS_REGION và DEPLOY_ENABLED, thiếu thông tin EC2/ECR/role/bucket. Đang chờ Instance ID + AWS profile hoặc lệnh SSH host/user/đường dẫn khóa; không yêu cầu gửi bí mật vào chat.

Build/test ứng dụng: Not Run (không đổi code). Kiểm chứng DB và health: Passed. Chưa đăng nhập xác minh UI thật; người dùng cần tải lại trang để lấy danh mục mới. Production local HotelOpsCompactDB và các DB kiểm thử khác không thay đổi. Không commit hoặc push các script/log/backup.
