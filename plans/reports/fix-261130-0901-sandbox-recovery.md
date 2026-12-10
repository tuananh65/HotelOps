# Khôi phục công cụ chạy lệnh và kiểm tra runtime

Ngày 30/11/2026, múi giờ Asia/Bangkok.

## Nguyên nhân và khắc phục

Mọi lệnh sandbox thất bại trước khi chạy shell với `helper_unknown_error: setup refresh had errors`. Nhật ký `C:/Users/maitu/.codex/.sandbox/sandbox.2026-11-30.log` ghi `deny ACE failed on F:\Hotelops2\.git: open deny ACL target for update`.

Thư mục `.git` thuộc `MEITA\CodexSandboxOffline`; phiên chủ chạy dưới `MEITA\maitu` chỉ có quyền Modify kế thừa và không thể cập nhật DACL. Git cũng báo dubious ownership. Lệnh ngoài sandbox chạy được, xác nhận phạm vi lỗi khởi tạo sandbox.

Đã lưu SDDL gốc tại `artifacts/sandbox-repair/git-directory-before.sddl`, dùng tiến trình quản trị Windows đổi owner của riêng thư mục `.git` thành `MEITA\maitu`. Không sửa nội dung Git hoặc cấu hình sandbox. Sau đó công cụ sandbox chạy thành công nhiều lần, Git đọc trạng thái bình thường. Nhật ký xác nhận `applied deny ACE to protect F:\Hotelops2\.git` và `errors=[]`.

Còn dòng cảnh báo helper không đặt được thuộc tính ẩn cho `C:\Users\Default`; các lệnh vẫn hoàn tất. Không thay quyền profile hệ thống.

## Trạng thái dự án

- Development đang hoạt động tại http://127.0.0.1:5173, API http://127.0.0.1:5081. `/health` trả `ok`, schema 3.0.0, 57 bảng nghiệp vụ.
- Database thực tế là `HotelOpsCompactWorkdayTestLocalDev_20261126`, SQL Server `localhost`. Có thêm bảng SSMS sysdiagrams ngoài 57 bảng nghiệp vụ.
- `HotelOpsCompactDB` không tồn tại trong sys.databases, xác minh bằng login có sysadmin. Chưa tạo database Production vì đang chờ người dùng chọn tạo từ Development hoặc khôi phục backup Production cũ.
- Đã publish API Release và sao chép frontend build vào `.artifacts/runtime-production/api`. Chưa chạy Production.
- Chứng chỉ HTTPS localhost của tài khoản maitu hợp lệ và trusted.
- Launcher hiện đếm toàn bộ bảng nên cần đồng bộ ngoại lệ sysdiagrams với `SchemaGate.cs` trước khi dùng để khởi động DB có diagram. Giá trị database Development mặc định của launcher cũng là tên cũ; runtime hiện tại sử dụng tên đã nêu qua tham số.

## Backup và kiểm chứng

- Backup COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY WITH CHECKSUM thành công.
- File để chuyển giao tại `artifacts/database-export/HotelOpsCompactWorkdayTestLocalDev_20261126_20261130.bak`, 43.084.288 byte.
- SHA256 `2D828818678266647536598809575AD198D0EB15C28FAA1C6CB4983DC77E7763`, trùng file gốc tại thư mục backup SQL Server. Manifest chứa đường dẫn gốc tại `artifacts/database-export/backup-manifest.json`.
- Backend build Passed, 0 warning/0 error. Backend tests Passed, 308 passed, 30 skipped.
- Frontend build Passed, hai cảnh báo PURE annotation từ SignalR.
- Publish Passed, có một cảnh báo retry do OFL.txt bị khóa tạm thời.
- Chưa kiểm thử đăng nhập Production hoặc browser smoke hai môi trường vì Production chưa được khôi phục.

Tệp chẩn đoán và script sửa quyền đặt tại `artifacts/sandbox-repair`. Không commit/push trong lượt này. Các thay đổi tài liệu khác có sẵn trong working tree được giữ nguyên.
