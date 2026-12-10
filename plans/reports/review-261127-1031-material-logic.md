# Rà soát logic vật tư và công việc buồng phòng

Ngày 27/11/2026. Phạm vi: trạng thái mã hiện tại, chỉ đọc; dùng AgentKit ak-code-review và hai sub-agent. Không sửa mã, dữ liệu, không commit/push.

## Phát hiện cần sửa

1. **P2 — Snapshot đầu ca rỗng không có đường phục hồi trong ca.** StaffSupplyService.cs:49–79 tạo allocation SHORT với balances rỗng khi cấu hình thiếu/sai; :104 bỏ qua mọi allocation đã tồn tại. SupplyConfigurationService.cs:49–68 chỉ cập nhật cấu hình, không phục hồi snapshot rỗng. RequestWorkflowService.Actions.cs:20–21 chỉ cho bổ sung vật tư có trong snapshot. Khi quản lý sửa cấu hình, nhân viên vẫn không thể yêu cầu bổ sung cho ca đó. Fixture AutomaticShiftDatabaseTests.cs:130–137 xác nhận trạng thái SHORT/balances rỗng nhưng chưa kiểm tra sửa cấu hình rồi bổ sung. Đề xuất phục hồi có kiểm soát cho allocation chưa phát sinh cấp/tiêu hao; không ghi đè snapshot đã có giao dịch.

2. **P2 — Bàn giao REWORK tạo trạng thái không thể START.** WorkService.cs:385 ghi assignment AcceptedAt, nhưng không chuyển PENDING_ACCEPTANCE sang ACCEPTED. :406 chỉ chuyển nếu AcceptedAt còn null. WorkRules.cs:36 yêu cầu ACCEPTED để START; ACCEPT lại bị ALREADY_ACCEPTED ở WorkService.cs:416. Kịch bản: giao dọn lại, đề nghị bàn giao trước nhận, người mới nhận bàn giao rồi bấm bắt đầu. Đề xuất cập nhật trạng thái cùng transaction khi nhận bàn giao.

3. **P2 — Legacy đang dọn nhưng recovery thiếu hàng bị chặn sau ca.** StaffSupplyService.AcceptedRecovery.cs:31–40 ghi thiếu và tiếp tục đóng ca; AcceptedRecoveryDatabaseTests.cs:77–81 xác nhận CLOSED và không USE. CleaningContinuationAccess.cs:48–58 không cấp quyền tiếp tục khi thiếu USE/snapshot hợp lệ; ValidateForCompletion còn yêu cầu confirmed. Chưa có nhánh hoàn tất cho nhóm dữ liệu cũ này. Không được chữa bằng tiêu hao giả hoặc sửa lịch sử. Chưa kiểm tra DB chính có ca mắc tình huống này hay không.

4. **P2 — Quy tắc số nguyên chưa áp dụng xuyên suốt.** RequestWorkflowService.Actions.cs:12 chặn refill lẻ, nhưng SupplyConfigurationService.cs:27,48,115–118 vẫn nhận định mức lẻ; frontend/src/compact/supply-configuration.tsx:99 dùng step 0.0001. Ví dụ định mức 0.5 chai/khách × sức chứa 3 = USE 1.5 chai; INITIAL và RETURN cũng cho số lẻ. Điều này không nhất quán với quyết định chỉ số nguyên. Đề xuất kiểm tra ở cấu hình/cấp/tiêu hao/hoàn trả cho vật tư đếm được, không sửa hồi tố ledger cũ.

## Đánh đổi nghiệp vụ và giới hạn

- Nhận việc đã ghi USE, hủy sau đó không hoàn USE. Đây là hệ quả chính sách hiện tại: nếu chưa dùng đồ thực tế thì sổ tiêu hao và đồ thực tế có thể lệch. Cần quyết định rõ cơ chế trả lại vật tư đã cấp cho công việc bị hủy; không tự đảo giao dịch đã ghi.
- Tự hoàn trả đúng giờ là ghi nhận hệ thống, không chứng minh đồ đã đặt vào kho thực tế. Giữ nguyên quyết định của người dùng; vận hành phải tổ chức bàn giao tương ứng.
- Đồng bộ toàn hệ thống trong ShiftCommandFilter.cs:17–18 có phạm vi ảnh hưởng lớn nếu một allocation lỗi. Chưa có tình huống dữ liệu hợp lệ chứng minh lỗi nên chỉ ghi rủi ro kiến trúc, không báo thành bug đã tái hiện.
- Không tìm thấy lỗi chắc chắn trong đường refill trực tiếp, cấp một phần, chống cấp trùng và tự trả còn lại với dữ liệu hợp lệ. DependencyGuard chặn ngừng vật tư đã có chứng từ/kho còn phụ thuộc; loại bỏ nghi vấn này.

## Kiểm chứng và giới hạn

- Đối chiếu trực tiếp mã và fixture; bốn phát hiện chưa tái hiện HTTP/SQL mới trong lượt review này.
- Sub-agent chạy kiểm thử tập trung với --no-build --no-restore: 20 Passed, 2 Skipped, 0 Failed. Hai test SQL chưa bật môi trường. Không dùng kết quả này để khẳng định bốn tình huống trên đã được bao phủ.
- Không build mới vì không sửa mã. Kết quả build/test đợt triển khai trước nằm ở implementation-261127-0955-material-lifecycle.md.
- Đã kiểm tra tiến trình: API 28288/cổng 5081, Vite 24308/cổng 5173 được giữ phục vụ dự án; không có API clone trên các cổng 5082/5083.
