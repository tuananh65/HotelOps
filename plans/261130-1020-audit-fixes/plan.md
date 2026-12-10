# Sửa bốn vấn đề audit — 30/11/2026

Nhánh được duyệt: feature/audit-fixes-20261130 từ main. Không commit/push. Giữ nguyên thay đổi đã có và dữ liệu Dev/Prod.

Kết quả cần đạt: launcher chọn đúng DB và bỏ sysdiagrams khỏi số bảng nghiệp vụ; lint kiểm tra file có thật và đạt; phân loại/sửa test lệch hợp đồng mà không giảm bảo vệ quyền/version/idempotency; thông báo phân biệt ca cũ và chờ hoàn trả, giữ quyền thao tác hiện tại.

- [x] Đối chiếu audit và nguyên nhân, tạo nhánh được duyệt.
- [x] Sửa launcher và kiểm chứng schema chỉ đọc.
- [x] Sửa lệnh lint/format, chạy kiểm tra định dạng.
- [x] Sửa các nhóm test và đối chiếu hợp đồng hiện hành.
- [x] Hoàn tất lượt tích hợp 157 file: 3828 pass/1 fail/1 skip; sửa lỗi duy nhất và kiểm chứng toàn file 14/14, nhóm hồi quy sau merge 44/44. Không chạy lại toàn bộ suite sau sửa.
- [x] Bổ sung thông báo ca cũ/chờ hoàn trả và kiểm tra hồi quy.
- [x] Build backend/frontend, lint, SQL test trên clone và review độc lập.
- [x] Chốt báo cáo bằng chứng; người dùng sau đó cho phép commit/push lên main, hoàn tất tại `1e117944`.

Tiếp tục sau kiểm tra mở rộng: đã sửa thêm lỗi dịch nhầm khóa thao tác trong `frontend/src/hotel/operations.ts`; toàn nhóm retained host đạt 169 test (`confirmed-host-suites.log`). Lượt 75 file ngoài audit hoàn tất với 552 pass/362 fail trước các sửa tiếp theo. Đây là bằng chứng ban đầu, không phải trạng thái hiện tại. Chưa kết luận toàn bộ frontend đạt.

## Phân công tiếp tục ngày 30/11 lúc 12:21

Người dùng yêu cầu dùng AgentKit và sub-agent. Dùng `ak-agentkit` điều phối, `ak-fix` sửa và kiểm chứng; giữ nhánh đã được duyệt, không commit/push/deploy và không ghi Dev/Prod.

- Agent internal_requests_tests sở hữu `internal-request-history-browser.test.mjs`: cập nhật popup và API fixture theo quyền hiện hành.
- Agent shared_host_tests sở hữu `shared-auth-host.test.mjs`, `workday-router.test.mjs`: kiểm tra các route giữ lại và session/scope.
- Agent shift_plan_tests sở hữu ba file test lập lịch ca: secure, preview và Vietnamese.
- Controller sở hữu các nhóm test còn lại, review mã ứng dụng, lint/build và báo cáo tích hợp. Không chạy format toàn thư mục khi agent còn sửa.

Bằng chứng mới: `labels-verified.log` đạt 103/105; lỗi email fixture đã sửa lại title API tiếng Anh (chỉ thông báo UI tiếng Việt), lỗi roster thuộc agent lập lịch. `dialog-check.log` đạt 7/7, gồm chặn tạo tài khoản khi thiếu quyền và chặn vô hiệu hóa khi còn ràng buộc. `local-contracts-final.log` đang xác nhận đầy đủ 13 file.

- Lượt 13 file hoàn tất 307 pass/1 fail; lỗi còn lại là test không cho đọc tùy chọn hiển thị trang chủ. Đã giới hạn fixture chỉ cho GET key tùy chọn đó, giữ chặn lưu thông tin nhạy cảm; `users-login-final.log` đạt.
- Agent lập ca đạt 26/26; agent yêu cầu nội bộ đạt 35/35; shared host/workday đạt 152/152 sau sửa CSS fixture.
- `audit-final.log`: 76 file gốc đạt 2332 pass/1 skip/0 fail sau format cuối. `compact-ci-check.log`: 6/6, bổ sung kiểm tra phản hồi quyền đảo thứ tự.
- `frontend-build-final.log` đạt; hai cảnh báo PURE hiện hữu từ SignalR. `frontend-lint-final.log` đạt sau khi toàn bộ agent bàn giao.
- Đã bắt đầu `frontend-all-final.log`, 157 file, concurrency 2 như npm test. Đây là lượt tích hợp cuối; chưa có kết luận khi còn chạy.
- Tất cả sub-agent đã bàn giao: shared host/workday 152/152; review độc lập không có finding chặn. Lint cuối đã đạt sau format của agent. Chỉ còn chờ lượt 157 file và tổng hợp báo cáo/nhật ký.

Bằng chứng trước sửa: artifacts/audit-261130/. Bằng chứng mới: artifacts/fixes-261130/. Chỉ dùng clone kiểm thử nếu cần ghi database; backup trước thay đổi dữ liệu/schema. Các lỗi ngoài phạm vi được báo rõ, không bỏ test hoặc sửa kỳ vọng để che lỗi.

## Tiến độ kiểm chứng

- Launcher: cả Development và Production chấp nhận đúng 57 bảng nghiệp vụ; mỗi DB có thêm `sysdiagrams`. Runtime hiện hữu vẫn khỏe.
- Lint đã đạt sau chuẩn hóa định dạng. 822 file kiểm tra trước/sau; 75 khác biệt đầu ra biên dịch đều tương đương sau gộp chuỗi con React và chuẩn hóa khoảng trắng dự phòng CSS `var`.
- Backend build: 0 warning/0 error; mặc định 308 pass, 31 skip. Test ca cũ/hoàn trả riêng trên SQL clone đạt và rollback.
- Nhóm 76 file trong audit: 201 lỗi ban đầu đã được sửa; chạy lại sau định dạng phát hiện hai assertion phụ thuộc khoảng trắng, đã sửa cách so khớp và giữ nguyên điều kiện nghiệp vụ.
- Compact CI: 28 pass. UX nhiều vai trò: 5 pass. Đổi mật khẩu: 33 pass. Activation: đã đạt toàn bộ trong log `all.log` trước khi chuyển sang các suite tiếp theo.
- Đã xử lý các test trình duyệt legacy ngoài nhóm 76: nhãn tiếng Anh cũ, form chuyển sang dropdown, thiếu API fixture/CSS loader. Lượt full đầu dừng sau timeout lặp; cây tiến trình đã dọn. Các nhóm đã đạt riêng; đang kiểm chứng tổng hợp bằng lượt 157 file duy nhất.

Báo cáo kết quả: [fix-261130-1020-audit-fixes.md](../reports/fix-261130-1020-audit-fixes.md). Không có bước đang chờ phê duyệt. Yêu cầu tiếp theo đã cho phép commit/push; main local và GitHub được xác nhận cùng `1e117944`. Không deploy hoặc ghi DB Development/Production trong lượt push. Các ghi chú đang chờ test ở phía trên là tiến độ lịch sử; kết quả cuối nằm trong báo cáo.
