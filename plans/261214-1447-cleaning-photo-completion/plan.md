# Sửa lỗi hoàn thành dọn phòng sau khi tải ảnh

## Phạm vi

Quyết định mới của người dùng ngày 14/12/2026: nhân viên buồng phòng chỉ cần ảnh hợp lệ để gửi hoàn thành, không phải yêu cầu vật tư hoặc xác nhận sử dụng ở công việc. Bỏ phần vật tư thực tế sử dụng/yêu cầu vật tư trong chi tiết CLEANING/REWORK; yêu cầu vật tư qua Yêu cầu nội bộ hiện có. Giữ quyền, phiên bản, trạng thái, binding ảnh và audit; không tự tiêu hao hoặc xác nhận vật tư. Không đổi schema, không tự hoàn thành công việc thật, không commit/push. Luồng bảo trì giữ nguyên.

## Tiến độ

- [x] AgentKit và hai subagent khảo sát frontend/backend.
- [x] Console người dùng xác nhận POST work/729/actions/complete trả 409; chưa có response title.
- [x] Development tại máy này không có work 729; API 5081 và web 5173 vẫn chạy.
- [x] Backup COPY_ONLY CHECKSUM và RESTORE VERIFYONLY thành công cho HotelOpsCompactCycleTest20261207.
- [x] Tái hiện lỗi: upload thành công nhưng complete trả MATERIAL_CONSUMPTION_REQUIRED khi chưa xác nhận vật tư; người dùng xác nhận chưa bấm bước này. Bốn regression SQL trước sửa đã chạy thành công, gồm chứng minh guard này.
- [x] Bỏ guard vật tư cho hoàn thành CLEANING, giữ kiểm tra ảnh và phiên bản; UI chỉ giữ WorkMaterialUse cho bảo trì.
- [x] 4/4 SQL regression sau sửa đạt. Solution 439 đạt, 148 bỏ qua do điều kiện môi trường. Build backend đạt 0 cảnh báo/lỗi; build frontend đạt, còn cảnh báo annotation thư viện SignalR.
- [x] 14/14 kiểm thử form ảnh/vật tư đạt. Trình duyệt Edge desktop 1440x1000 và mobile 390x844 đạt với API intercepted; không request vật tư, không phần vật tư, thiếu ảnh khóa nút, gửi ảnh chuyển chờ kiểm tra. Không có pageerror.
- [x] Review độc lập không có blocker; xác nhận luồng Yêu cầu nội bộ có sẵn và tiếp tục sau ca không phụ thuộc xác nhận sử dụng.
- [x] Compact CI 58/58 đạt. Đã ghi journal local; AgentWiki publish skipped.
- [x] Khởi động lại Development API 5081 và web 5173; health ok, 57 bảng. Ghi kết quả và giới hạn kiểm chứng trong báo cáo.

## Bằng chứng

Upload thêm Attachment và audit binding, không đổi WorkItem trong source. STALE_ROW_VERSION đã có thông báo riêng khác ảnh. Không tự lấy phiên bản mới để bỏ qua xung đột thật.

Backup kiểm thử: C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/HotelOpsCompactCycleTest20261207_before_completion_20261214_1455.bak. Lần ghép đường dẫn đầu thiếu dấu phân cách thất bại; lần đúng đường dẫn đã backup và verify thành công.

Subagent kiểm thử sở hữu tests/HotelOps.Compact.Tests/CleaningPhotoCompletionTests.cs; controller tích hợp và sửa production sau chẩn đoán.
