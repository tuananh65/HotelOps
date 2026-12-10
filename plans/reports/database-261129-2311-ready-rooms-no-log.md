# 96 phòng Development sẵn sàng, không ghi log

Đã hoàn tất theo yêu cầu chỉ thay đổi database `HotelOpsCompactWorkdayTestLocalDev_20261126`. Không sửa mã ứng dụng, EF entities, không deploy và không tác động Production.

- Database thêm cột nullable `rooms.baseline_ready_turnover_no` và bổ sung điều kiện vào `v_room_readiness`; giữ nguyên mọi điều kiện block, vệ sinh và nghiệm thu hiện hành. Cột đánh dấu lượt hiện tại, không phải nhật ký nghiệp vụ và không được ứng dụng tự cập nhật.
- 96 phòng có operational_status=READY và readiness=READY. Sau trả phòng tăng turnover, dấu khởi tạo hết hiệu lực, readiness=PENDING_CLEANING.
- Không thêm room_events hoặc audit_logs. Room history=0. Số audit trước/sau thao tác đều 5; không xóa các log có sẵn hay tắt logging của những thao tác khác.
- Không vô hiệu trigger hoặc FK/CHECK. Tài khoản, danh mục và cấu hình khác giữ nguyên.
- Backup COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY: Passed.
- Rollback trial và apply: Passed. Kiểm chứng SQL đặt phòng, nhận phòng, trả phòng rồi rollback phần thử: Passed.
- DBCC CHECKCONSTRAINTS: Passed. Trigger disabled=0. GET /health: ok.
- Build và application tests: Not Run (không sửa mã). Chưa kiểm thử trình duyệt đăng nhập; đã xác minh view mà API danh sách phòng đọc.

Tệp thực hiện/bằng chứng trong `plans/261129-2311-ready-rooms-no-log/`: `ready-rooms.sql`, `invoke-ready.ps1`, `original-readiness-view.sql`, `backup.json`, `rollback-trial.json`, `applied.json`. Đây là thay đổi local có chủ đích; script từ chối chạy trên database khác hoặc chạy lại sau khi đã khởi tạo.

Phục hồi chỉ khi được yêu cầu: dùng backup được lưu trong backup.json. Không restore đè dữ liệu mới tự động. Không commit/push.

Backup: `C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\HotelOpsCompactWorkdayTestLocalDev_20261126_before_workday_20261129_231429144.bak`.
