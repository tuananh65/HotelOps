# Xóa nhân viên 427 trong Development

Đã hoàn tất ngày 30/11/2026 theo yêu cầu xóa tài khoản và toàn bộ dữ liệu liên quan. Chỉ tác động `HotelOpsCompactWorkdayTestLocalDev_20261126`; không thay đổi Production.

## Phạm vi và kết quả

Đã xác nhận danh tính bằng user ID, mã nhân viên, tên đăng nhập, họ tên và vai trò HK_STAFF trước thao tác. Xóa 93 bản ghi:

| Bảng | Số bản ghi |
|---|---:|
| users | 1 |
| user_sessions | 68 |
| user_roles | 1 |
| memberships | 2 |
| notifications | 1 |
| workday_assignments | 3 |
| workday_events | 3 |
| staff_supply_allocations | 1 |
| staff_supply_balances | 6 |
| audit_logs | 7 |

Các số dư vật tư cần xóa đều chưa được cấp, giữ chỗ, sử dụng hoặc hoàn trả. Không có giao dịch vật tư, yêu cầu hay công việc phụ thuộc cần xóa thêm. Không xóa phòng hoặc danh mục.

## Sao lưu và kiểm chứng

- Tạm dừng đúng hai tiến trình Development do launcher quản lý trước thao tác.
- Backup COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY đạt. File: `C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\HotelOpsCompactWorkdayTestLocalDev_20261126_before_workday_20261130_214027730.bak`. Backup chứa dữ liệu trước xóa, giữ trên máy để phục hồi; không đưa vào Git.
- Diễn tập đầu rollback do thiếu QUOTED_IDENTIFIER cho filtered index. Bổ sung các tùy chọn SQL cần thiết; diễn tập thứ hai đạt và rollback toàn bộ trước lần COMMIT thật.
- Transaction SERIALIZABLE/XACT_ABORT, guard database và danh tính, guard số bản ghi, kiểm tra số dư bằng 0; không tắt khóa ngoại.
- Chỉ tạm tắt hai trigger bảo vệ audit_logs/workday_events trong transaction; bật lại trước COMMIT. Sau COMMIT cả hai đều enabled.
- So sánh số bản ghi và CHECKSUM_AGG/BINARY_CHECKSUM của các bản ghi ngoài phạm vi trên 57 bảng nghiệp vụ đạt. Checksum là kiểm tra hỗ trợ, không phải chứng minh mật mã.
- DBCC CHECKCONSTRAINTS với ALL_CONSTRAINTS không trả lỗi trước COMMIT.
- Sau COMMIT: tài khoản còn lại 0; tham chiếu khóa ngoại đến user 427 còn lại 0; chuỗi tên/mã/tên đăng nhập trong các cột văn bản còn lại 0. Có 96 phòng như trước.
- Khởi động lại Development: API healthy, 57 bảng; frontend HTTP 200. API PID 30876, cổng 5081; Vite PID 24436, cổng 5173; workspace `F:\Hotelops2`. Giữ hai tiến trình chạy để người dùng tiếp tục sử dụng.

## File và giới hạn

- Script local: `artifacts/local-runtime/delete-employee-427.sql`.
- Kết quả COMMIT: `artifacts/local-runtime/delete-employee-427-result.txt`.
- Không sửa source ứng dụng; không commit/push. Build và automated tests: Not Run (chỉ thao tác DB). Kiểm chứng SQL và health đã thực hiện; chưa đăng nhập kiểm tra giao diện bằng tài khoản người dùng.
- Không xóa dữ liệu trong backup hay file nguồn seed. Phạm vi yêu cầu là database Development đang chạy.
