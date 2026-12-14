# Chẩn đoán vật tư đầu ca trên runtime local

Mục tiêu: tìm nguyên nhân form đầu ca lỗi dù đã phân ca; khôi phục đúng luồng hiện tại, không nới quyền/giờ ca, không sửa schema hay dữ liệu nghiệp vụ.

- [x] Scout độc lập frontend/backend qua AgentKit debug và subagent.
- [x] SELECT xác nhận nhân viên trong ảnh có ca chiều 16:00-01:00 ngày 14/12, WORKING từ 19:06; shift/department/role/account active.
- [x] Runtime API PID 29596 dùng Debug build14:57; OpenAPI refill-options chỉ có branchId, thiếu initial; code hiện tại có branchId và initial. Guard cũ đòi allocation chưa CLOSED, thực tế có 0 allocation khớp. Đây là lỗi backend local chưa cập nhật sau merge, không phải chưa phân ca.
- [x] Restart owned Development runtime bằng Release build18:15 đã kiểm chứng trên main.
- [ ] Kiểm tra health, OpenAPI mới, UI và giới hạn kiểm chứng; ghi báo cáo.

Không cần sửa production source hoặc database cho lỗi xác định này. Không commit/push/deploy trong tác vụ chẩn đoán. Giữ quy tắc không cấp mới vật tư ngoài giờ ca. Nút xin đầu ca hiện tại ở Yêu cầu nội bộ > Yêu cầu vật tư > Vật tư của tôi.

Ng??i d?ng x?c nh?n ho?t ??ng ?n l?c 19:21 ng?y 14/12/2026 (Asia/Bangkok), sau ?? y?u c?u ??a t?i li?u m?i nh?t l?n main.
