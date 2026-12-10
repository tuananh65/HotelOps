# Yêu cầu và báo thiếu đồ phòng

Đã hợp nhất lối vào yêu cầu vật tư, rút gọn nhãn hàng đợi, chỉnh thông báo và hai hàng thao tác. Báo thiếu tách đồ thay thế khỏi tài sản; người dùng xác nhận giám sát phải xác minh trước khi ghi giảm đồ cũ. Không trừ sạch hai lần, không tạo nguồn đồ cũ giả cho lịch sử chưa có placement.

Review phát hiện bước duyệt mua chưa có kết thúc, batch thiếu binding cho tiếp tục việc ngoài giờ và nguy cơ trừ dở dang khi recovery bắt lỗi thiếu vật tư. Đã bổ sung giao tài sản thực tế/kiểm tra độc lập, binding cùng điều kiện single và preflight đầy đủ trước mutation. Các fixture ca/refill được cập nhật theo chính sách đã chốt, giữ kiểm tra sổ vật tư và retry.

Build backend 0 warnings/errors; frontend có hai cảnh báo PURE của SignalR. Test tích hợp 306 đạt, 9 bỏ qua, 0 lỗi; compact 23 đạt; trình duyệt 5 vai trò đạt trên runtime mới. Backup live/clone verified; kiểm thử nghiệp vụ trên clone rollback. Thu hồi phiên tạm và xóa token file. API 5081 PID42556, Vite 5173 PID27456 giữ chạy theo yêu cầu.

AgentKit skills được áp dụng cùng subagents; CLI ak/agent-browser không có trong PATH nên dùng công cụ native và Playwright dự án. Journal local này thay cho CLI, không publish. Không commit/push hoặc thay schema.

[Báo cáo và file thay đổi](../reports/implementation-261127-1332-request-and-missing-items.md)
