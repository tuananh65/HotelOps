# Khôi phục Production từ Development và chạy hai môi trường

Ngày 30/11/2026, múi giờ Asia/Bangkok. Người dùng chọn tạo lại Production từ toàn bộ database Development hiện tại.

## Kết quả

- Development hoạt động tại http://127.0.0.1:5173, API http://127.0.0.1:5081, database `HotelOpsCompactWorkdayTestLocalDev_20261126`.
- Production local hoạt động tại https://localhost:5080, database `HotelOpsCompactDB`.
- Hai database dùng SQL Server `localhost`; sau khi khôi phục, mỗi môi trường ghi vào database riêng.
- Backend dùng bản Release từ source `ed06d06d`, frontend Production lấy từ build của cùng working tree.

## Khôi phục dữ liệu

Đã dừng đúng các tiến trình Development được launcher quản lý để tạo snapshot. Script xác nhận database đích chưa tồn tại trước khi restore. Backup COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY thành công; restore không dùng WITH REPLACE.

Nguồn backup và kết quả kiểm tra nằm tại `artifacts/sandbox-repair/production-restore.json`. Script thực hiện là `artifacts/sandbox-repair/restore-production.ps1`.

- DBCC CHECKDB đạt.
- Số bản ghi của toàn bộ 58 bảng khớp ngay sau restore, gồm 57 bảng nghiệp vụ và bảng SSMS `sysdiagrams`.
- 58 tài khoản, 96 phòng, 2 chứng từ kho, 4 công việc và 1 bản ghi tệp đính kèm được bảo toàn.
- Đối chiếu hai chiều user ID, username và password hash đạt, không xuất nội dung credential.
- Đối chiếu metadata cột, view, module SQL và CHECK constraint không phát hiện khác biệt. Bản metadata nằm trong `artifacts/sandbox-repair/database-metadata.json`.
- Đã chép 1 tệp minh chứng được database tham chiếu sang thư mục Production và kiểm SHA256, byte length theo database.

## Khởi động

Đã publish API riêng cho hai môi trường, phục vụ frontend Production từ `.artifacts/runtime-production/api/wwwroot`. Development dùng Vite.

Launcher chung `scripts/local/run-local.ps1` có mặc định DB Development cũ và đếm cả sysdiagrams. Người dùng yêu cầu giải thích trước khi đồng ý tạo nhánh sửa script. Lượt này dùng bản launcher cục bộ `artifacts/local-runtime/run-verified-local.ps1`, chỉnh bộ đếm bỏ `dbo.sysdiagrams` đúng như SchemaGate của ứng dụng. Tên DB Development được truyền rõ bằng tham số. Không đổi launcher chung, không tạo nhánh hoặc commit.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local/run-local.ps1 -Action Status
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local/run-local.ps1 -Action Stop
powershell -NoProfile -ExecutionPolicy Bypass -File artifacts/local-runtime/run-verified-local.ps1 -Action Start -DevelopmentDatabase HotelOpsCompactWorkdayTestLocalDev_20261126
```

Các tiến trình phục vụ người dùng được giữ chạy. Metadata tên tiến trình, PID, thời gian bắt đầu, môi trường và database nằm tại `artifacts/local-runtime/Development-Api.json`, `Development-Web.json`, `Production-Api.json`. Tại thời điểm kiểm tra, PID tương ứng là 18476, 26580 và 29280.

## Kiểm chứng

- Build backend đạt, 0 warning và 0 error trong lượt chuẩn bị ngay trước restore.
- Backend test đạt 308, bỏ qua 30, không có test thất bại.
- Build frontend đạt, hai cảnh báo SignalR PURE annotation từ dependency.
- Publish Production đạt sau một cảnh báo retry OFL.txt bị khóa tạm thời. Publish Development đạt.
- Hai health endpoint trả ok/schema 3.0.0/57 bảng nghiệp vụ.
- `node scripts/local/verify-local-runtime.mjs` đạt cả hai môi trường, gồm trang đăng nhập, bật/tắt mật khẩu, popup khôi phục trên mobile, API chưa xác thực 401, URL API không tồn tại 404 và realtime chưa xác thực 401.
- Production kiểm TLS thực, tài nguyên JS và SPA routing đạt. Không bỏ qua kiểm tra certificate.
- Log hai API có cảnh báo Data Protection chưa cấu hình XML key encryption, như giới hạn local đã ghi trong hướng dẫn vận hành.
- Bằng chứng trình duyệt tại `artifacts/local-runtime/browser-smoke.json` và ảnh login/recovery tương ứng.

Chưa kiểm thử phiên đăng nhập bằng mật khẩu người dùng hoặc toàn bộ thao tác nghiệp vụ sau restore. Việc sửa launcher chung để dùng lâu dài đang chờ quyết định của người dùng. Khôi phục lại snapshot sau khi phát sinh dữ liệu mới cần đối chiếu dữ liệu trước khi thực hiện.
