# Frontend báo cáo ảnh dọn phòng
Status: DONE_WITH_CONCERNS

Đã sửa: frontend/src/compact/work.tsx, api.ts; tạo cleaning-completion-report.tsx và cleaning-completion-report.css.

Báo cáo hoàn thành CLEANING/REWORK bắt buộc ảnh PNG/JPEG <=10 MB, chọn nhiều, xem trước, thay/xóa và ghi chú tùy chọn. Upload thật qua evidence, giữ attachmentId đã upload khi complete thất bại, khóa gửi trùng bằng ref. Hoàn thành gửi attachmentIds + rowVersion + operationKey. Lịch sử ảnh theo COMPLETE SnapshotJson, hiển thị cả công việc liên quan, tải blob bằng Authorization header và thu hồi object URL. Không xóa lịch sử rework.

Bỏ execution checklist dọn/làm lại; giữ maintenance/inspection và RoomSupplyAssessment theo phạm vi giao việc. Drawer có Mở việc đang chạy, khóa start/resume và guard submit khi timer khác còn mở.

Kiểm chứng: frontend build Passed; test:compact Passed 5/5; node --check bundle work đã Passed. Cảnh báo Rollup hiện có từ chú thích PURE của SignalR (2 dòng). Kiểm tra diff whitespace Passed. Lượt lặp lại đọc glob dist bị hook chặn; không thay config để vượt hook.

Chưa kiểm tra tương tác trình duyệt/API/database thực tế trong module này; controller session phụ trách kiểm tra tích hợp. Không đổi backend, database, commit/push hoặc khởi động server.
