# Luồng vật tư và ca buồng phòng

## Quyết định mới nhất (người dùng 27/11 11:54)

KHÔNG cần phê duyệt làm quá giờ. Nhân viên tiếp tục việc đã bắt đầu hợp lệ; gửi báo cáo cho OM. Supervisor vẫn nhận cảnh báo chưa xong khi hết giờ. Không triển khai bước xin/duyệt overtime.

## Kết quả cần đạt

- HK_STAFF không tự kết thúc khi hết giờ; khóa nhận/bắt đầu việc mới; tiếp tục việc đã bắt đầu. Kết thúc ca thủ công ghi giờ thực tế, không chờ kiểm tra phòng.
- Ngoại lệ cá nhân/sự cố có bàn giao giám sát; kho xử lý thiếu/hỏng, giám sát đánh giá, không giữ nhân viên vì sự cố đã giao kho.
- Cấp bộ đầu ca gồm tiêu hao và reusable; thiếu bộ không cấp dở. Kiểm tra đủ trước nhận, tiêu hao theo capacity một lần; reusable trao đổi đồ sạch và thu thực tế không sinh tài sản.
- Refill cả hai loại: đầy đủ yêu cầu hoặc từ chối, không cấp một phần; chống trùng và vượt nhu cầu.
- Hoàn trả 5 phút sau kết thúc ca hợp lệ, không nhận kit ca sau trước hoàn hết kit cũ. Đồ sạch khả dụng, bẩn/hỏng tách riêng.

## Phân công

- shift_closure_backend: ShiftExpiry, Workday, continuation security/controller và tests.
- supply_lifecycle_backend: StaffSupply*, refill, reusable service/contracts và tests.
- Controller: incident/remediation, frontend, tích hợp, docs, build/test/review.

## Ràng buộc

Giữ thay đổi hiện có; không branch/commit/push/deploy. Không đổi schema hoặc dữ liệu vận hành. Trước kiểm thử ghi SQL phải backup. Không sửa entities sinh tự động. Dùng quyền hiện hữu, không tạo permission mới.

## Kiểm chứng

- [x] Kiểm thử đơn vị tập trung ca/quá giờ/5 phút/vật tư/incident; 260 backend passed, 19 integration skipped.
- [x] Build/test solution qua thư mục artifacts riêng. Build mặc định bị API PID 28288 khóa DLL.
- [x] Frontend build passed; 12 kiểm thử vật tư passed. Suite tổng bị timeout ở các test router ngoài phạm vi, đã dừng và ghi log.
- [x] Review độc lập, cập nhật docs, ghi rõ giới hạn kiểm chứng runtime trong plans/reports/261127-housekeeping-materials-integration.md.
- [ ] Kiểm chứng API/SQL/browser trên database cô lập; chưa reload API đang chạy.
