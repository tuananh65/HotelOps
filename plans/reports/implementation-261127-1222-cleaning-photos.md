# Bàn giao màn hình ảnh bằng chứng và chạy lại dự án

- Đã bỏ bảng tiêu hao và reusable khỏi chi tiết CLEANING/REWORK. Giữ nguyên hạch toán vật tư.
- Thêm nút Thêm ảnh bằng chứng khi IN_PROGRESS và có quyền hoàn thành. Mở form báo cáo có chọn nhiều ảnh, xem trước/thay/xóa, giới hạn PNG/JPEG 10 MB. Chỉ xác nhận mới tải ảnh và gửi hoàn thành; không tạo bước giả trong database.
- File sửa: frontend/src/compact/work.tsx, frontend/src/compact/cleaning-completion-report.tsx, frontend/tests/compact-no-manual-material-verification.test.mjs; docs/ui/compact-ux.md.

## Database và runtime

Đã xác nhận API dùng HotelOpsCompactWorkdayTestLocalDev_20261126. Sao lưu COPY_ONLY/CHECKSUM, RESTORE VERIFYONLY thành công tại `C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\HotelOps-before-cleaning-photos-20261127-1222.bak` trước chạy code mới. Không cần sửa schema: 57 bảng, không có check constraint bị vô hiệu/không trusted. Không xóa vật tư, ảnh hoặc sửa kết quả công việc.

API mới PID38780, cổng5081, content root src/HotelOps.Api; kho ảnh App_Data/compact-evidence giữ nguyên. Vite PID27456, launcher28748, cổng5173; proxy API5081. PID/log lưu `.artifacts/cleaning-photos-runtime`. Giữ hai dịch vụ phục vụ người dùng theo yêu cầu. Không tác động dự án HotelOps_Latest hoặc publish/commit/push.

## Kiểm chứng

- dotnet build HotelOps.slnx --no-restore: Passed, 0 warnings/errors.
- dotnet test HotelOps.slnx --no-build --no-restore: 260 passed, 19 integration skipped.
- Frontend build: Passed; còn hai cảnh báo PURE annotation thư viện SignalR.
- 12 tests frontend tập trung: Passed; git diff --check Passed (thông báo LF/CRLF).
- Health API ok/schema3.0.0/57 bảng; frontend HTTP200; proxy auth 401 đúng khi chưa đăng nhập.
- Browser Edge thật dùng phiên kiểm thử 5 phút của người được giao việc: mở công việc692, không còn bảng vật tư, nút thêm ảnh hoạt động, chọn/xem trước/hủy ảnh, viewport390px không tràn, không pageerror. Ảnh chụp `.artifacts/cleaning-photos-runtime/photo-preview.png`.
- Phiên test đã thu hồi; token tạm đã xóa; số attachment vẫn3. Không gửi ảnh thử vào hồ sơ thật hoặc bấm hoàn thành phòng thật. Luồng upload+complete ghi dữ liệu thật chưa được thực hiện trong lượt này.

Một hook tối ưu context chặn lệnh gọi trực tiếp đường thư viện Vite; dùng npm script hiện hữu thay thế, không sửa cấu hình hook. Skill AgentKit và sub-agent triển khai đã dùng. Không coi 19 SQL tests bị skip là đã qua.
