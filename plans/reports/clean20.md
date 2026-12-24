# Buồng phòng Compact 20/12

- 1.1 — Đóng việc dùng lệnh cancel và quyền CLEANING_ASSIGN hiện hữu, lý do bắt buộc, lịch sử sự kiện có người và giờ. Áp dụng cho việc chưa gửi kiểm tra, không vướng sự cố hoặc đề nghị bàn giao. Cảnh báo chỉ liệt kê việc có hạn thực, hiển thị hạn từng phòng. Dự báo tải có đủ dữ liệu vẫn dùng để nhận biết nguy cơ trễ giờ trả đồ theo quyết định 19/12.
- 1.2 — Ghim việc đang làm, xếp theo hạn trước phân trang, đổi theo số phòng. Nút mở việc tiếp theo lấy hạn gần nhất.
- 1.3 — ReturnBufferMinutes của bộ điều phối là nguồn 15 phút cho tính toán và dữ liệu giao diện. Đổi hằng số cần build lại.
- 2.1 — Khi giám sát ghi Không đạt qua Compact, autoAssignRework yêu cầu tạo REWORK cùng giao dịch nếu đủ quyền, còn ca và có ứng viên đúng tầng. Ưu tiên người vừa dọn, dùng thời lượng lượt trước hoặc mặc định 30 phút. Thiếu người thì giữ bước thủ công kèm ghi chú. Ẩn lượt gốc bị trùng, cho giao lại trước khi bắt đầu. Giữ ảnh và đối soát vật tư bắt buộc 19/12, lý do hiện khi gửi lại.
- 2.2 — Kiểm tra phòng theo giấy, Đạt một chạm, Không đạt cần lý do, Hủy trung tính, ẩn dòng tiêu hao đã kiểm có số thực dùng bằng 0 khi kiểm tra.
- 4.1 và phần điều phối 4.2 — Lý do theo người, số phút trễ, gợi ý hỗ trợ khác tầng, sửa ô chọn và bỏ lý do trùng. Chờ quyết định về quyền giao vượt giới hạn, tự nhận và cách báo quản lý, thời hạn báo tự động.
- 8.2 — Xung đột phòng khi lấy ứng viên hoặc tạo phiếu đưa về danh sách mới và có nút tải lại.

Kiểm thử đạt 35 HousekeepingDispatchEvaluatorTests, 3 compact-housekeeping-dispatch, 13 compact-operations-ui liên quan, kịch bản compact-paper-inspection trên Edge. Trình duyệt dùng fixture API. Chưa xác minh ghi SQL Server, thông báo thực và giao dịch tự giao dọn lại. Build toàn bộ do phiên chính kiểm tra.
