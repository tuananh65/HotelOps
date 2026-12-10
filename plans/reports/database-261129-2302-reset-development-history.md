# Reset nghiệp vụ Development — hoàn tất

## Phạm vi được xác nhận

Chỉ `meita / HotelOpsCompactWorkdayTestLocalDev_20261126`, phục vụ http://127.0.0.1:5173 (API 5081). Người dùng chọn reset toàn bộ nghiệp vụ, gồm ca/yêu cầu đang mở và tồn kho về 0; giữ tài khoản, danh mục, cấu hình. Không tác động Production.

## Kết quả

- Đã xóa 3.957 bản ghi trong danh sách 33 bảng nghiệp vụ. Bao gồm 92 phân ca, 72 công việc/yêu cầu, 49 chứng từ, 186 sự kiện phòng, 4 sự kiện tài sản, toàn bộ ledger/batch/số dư vật tư nghiệp vụ và các bản ghi con.
- SHA-256 xác nhận 24 bảng nền giữ nguyên ngay trong transaction; giữ 58 tài khoản, 96 phòng, 6 tài sản, 46 định nghĩa ca, quyền, membership, session, cấu hình và template. Metadata phòng giữ nguyên; trạng thái chuyển DIRTY, tăng turnover, bỏ liên kết công việc cũ. 96 phòng hiện PENDING_CLEANING.
- Không giữ kết quả vệ sinh/kiểm tra giả. Không reset identity, sửa EF entity, thay đổi cấu trúc bảng hoặc sửa ứng dụng.
- Trigger của bảng xóa chỉ tạm dừng bên trong transaction; đã khôi phục đúng trạng thái ban đầu. FK/CHECK luôn bật, không dùng NOCHECK.
- Một audit mới `RESET_OPERATIONAL_DATA` ghi nhận thao tác. Worker đã tạo 16 thông báo LOW_STOCK mới vì kho trống; không phải lịch sử cũ. Không xóa tệp đính kèm vật lý trên đĩa.

## Kiểm chứng

- Backup COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY: Passed trước mỗi lần chạy.
- Rollback trial: Passed; xác nhận 92 phân ca còn nguyên sau các lần rollback lỗi trước đó.
- Apply: Passed, commit một transaction; kiểm tra rỗng tất cả bảng trong phạm vi trước khi tạo audit reset.
- DBCC CHECKDB và CHECKCONSTRAINTS: Passed, không trả lỗi.
- FK/CHECK bị vô hiệu hoặc untrusted: 0. Trigger disabled: 0.
- API GET http://127.0.0.1:5081/health: Passed, status=ok.
- Build: Not Run; không sửa C# hoặc frontend. Automated application tests: Not Run; đã chạy kiểm chứng SQL trực tiếp và rollback trial.
- Chưa kiểm thử lại các màn hình bằng trình duyệt đăng nhập. Người dùng cần tải lại trang để bỏ dữ liệu giao diện đang giữ.

## Lỗi đã xử lý trong quá trình

- Sandbox khởi tạo lỗi ACL; sử dụng thực thi ngoài sandbox được phê duyệt. Không thay đổi ACL.
- Windows không cho đọc trực tiếp thư mục backup SQL; xác minh bằng RESTORE VERIFYONLY trên SQL Server.
- HASHBYTES của kết quả JSON bảng rỗng trả NULL; chuẩn hóa thành [] và chạy lại rollback trial thành công, không giảm kiểm tra bảo toàn dữ liệu.
- Query kiểm chứng đầu tiên dùng sai tên cột notification; sửa thành notification_type, đã chạy lại đầy đủ thành công.

## Tệp và bằng chứng

Tạo trong [thư mục tác vụ](../261129-2302-reset-development-history/): `plan.md`, `reset-history.sql`, `invoke-reset.ps1`, `rollback-trial.json`, `applied.json`, `verification.json`.
Script backup hiện có cập nhật `artifacts/workday/backup-HotelOpsCompactWorkdayTestLocalDev_20261126.json`. Các thay đổi có sẵn của người dùng được giữ nguyên; không commit/push/deploy.

## Sao lưu và phục hồi

Backup áp dụng: `C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\HotelOpsCompactWorkdayTestLocalDev_20261126_before_workday_20261129_230720662.bak`.

Bản backup giữ toàn bộ dữ liệu trước reset. Chỉ phục hồi khi được yêu cầu rõ vì restore sẽ ghi đè dữ liệu phát sinh sau đó. Không tự khôi phục hoặc xóa backup.

