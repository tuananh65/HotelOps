# Rà soát đơn giản hóa chu kỳ ba ca

Ngày 07/12/2026. Phạm vi chỉ đọc: `WorkdayService.Cycle.cs`, `WorkdayService.Overlap.cs`, `workday-housekeeping-cycle.tsx` và `20261207_housekeeping_cycle.sql`.

## Kết quả

Ran clean: không có đơn giản hóa nào vừa hữu ích rõ ràng vừa an toàn để đề xuất trong phạm vi hiện tại. Không sửa mã nguồn.

- `WorkdayService.Cycle.cs`: việc tách xác thực bộ ba ca, snapshot optimistic-concurrency, idempotency fingerprint, kiểm tra ca được phép ngừng dùng và bảo vệ chu kỳ khi sửa từng mẫu đều có trách nhiệm riêng. Gộp các truy vấn/guard hoặc thay các vòng lặp bằng biểu thức ngắn hơn sẽ giảm khả năng đọc mà không loại bỏ độ phức tạp thực tế. Các mốc phải giữ nguyên là `0..540`, `480..1020`, `960..1500`.
- `WorkdayService.Overlap.cs`: vật hóa cửa sổ ứng viên rồi so thời điểm tuyệt đối là cần thiết vì helper múi giờ không dịch được sang SQL. Biên `-2/+2` ngày và việc giữ assignment `ENDED` trong lịch là chủ ý để bắt xung đột qua đêm/qua múi giờ; không nên rút thành so sánh cùng `WorkDate`.
- `workday-housekeeping-cycle.tsx`: các tập `roles`, `departments`, `eligibleRoles`, `existing` thể hiện bốn bước lọc khác nhau. Có lặp `Number(departmentId)`/`Number(roleId)`, nhưng thêm memo/helper chỉ chuyển độ phức tạp và dễ tạo trạng thái cũ trong form nhỏ này. `attempt` phải tồn tại để retry cùng payload dùng lại operation key nhưng payload mới nhận key mới.
- `20261207_housekeeping_cycle.sql`: phần `@prior`/`@cycle`, so khớp định nghĩa trigger, số lượng đối tượng, CHECK chuẩn hóa, extended property và trusted constraints là provenance/schema validation bắt buộc cho patch lặp an toàn. Không xóa hoặc gom các guard này chỉ để giảm số dòng. Trigger overlap mới cần khóa transaction và so thời điểm theo múi giờ để chặn xung đột giữa hai ngày hoặc hai chi nhánh.

## Xác minh và rủi ro

- Chỉ thực hiện review tĩnh; không chạy build/test vì không có thay đổi mã và các lượt integration test/reviewer đang chạy song song.
- Rủi ro còn lại thuộc hành vi/runtime và SQL Server: cần dựa vào rehearsal/database tests hiện đang được luồng tích hợp thực hiện để xác nhận timezone mapping, idempotent reapply, trusted constraints và lịch sử không bị viết lại.
- Không commit, push, deploy hoặc thay đổi plan status.

Status: DONE
Summary: Rà soát có điều kiện hoàn tất; mã hiện tại không có đơn giản hóa an toàn, hữu ích rõ ràng trong phạm vi được giao.
Concerns/Blockers: Không có blocker; giữ nguyên các guard provenance/schema và cửa sổ overlap qua đêm.
