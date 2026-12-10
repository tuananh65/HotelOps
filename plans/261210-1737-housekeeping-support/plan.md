# Điều phối dọn phòng và hỗ trợ khác tầng

Status: Complete

## Outcome và quyết định người dùng

Giám sát chọn phòng/tầng thì mặc định phân cho nhân viên phụ trách cặp tầng đó. Checkbox **Hỗ trợ dọn phòng** chuyển sang chọn nhân viên cặp tầng khác. Hỗ trợ là lựa chọn chủ động, thay điều kiện cũ chỉ mở khi vượt khả năng xử lý và ngoài giao ca.

Nhân viên hỗ trợ phải đang rảnh hoặc chỉ có đúng một phòng thuộc tầng mình đang dọn. Người dùng xác nhận: một phòng mới được giao/nhận nhưng chưa bắt đầu không đủ điều kiện hỗ trợ. Khi đã được giao một phòng hỗ trợ chưa hoàn thành, người đó bị loại khỏi mọi danh sách hỗ trợ đến khi hoàn thành hoặc công việc không còn gắn với họ theo lifecycle hiện hành.

Giữ thời lượng 20/25/30 phút, tính toàn bộ tải và dự kiến hoàn thành không muộn hơn mốc kết ca trừ 10 phút bàn giao. Giữ tối đa một việc đang làm và một việc chưa bắt đầu, chặn quá hạn/ước tính không hợp lệ, quyền/chi nhánh/ca. Trong giờ giao ca, nếu cả hai nhân viên cùng tầng đang rảnh và đủ thời gian, hiển thị lựa chọn giữa hai người. Khi ca trước không đủ thời gian, tự chọn ca sau và không hiện bộ chọn hai người. Ưu tiên người rảnh nếu chỉ một người rảnh; nếu các ứng viên đều đang bận nhưng vẫn đủ điều kiện nhận việc tiếp theo, chọn người có dự kiến hoàn thành sớm nhất.

## Phân công

- Backend worker: WorkService dispatch, evaluator và command guards, tests .NET. Kiểm tra lại ứng viên trong transaction để chặn gọi API trực tiếp/giao đồng thời.
- Frontend worker: form/board điều phối và test browser; dùng DTO hiện có, checkbox explicit và lựa chọn mặc định an toàn khi dữ liệu đổi.
- SQL audit: đọc trigger/CHECK/mappings, xác định có cần đổi database; không ghi dữ liệu.
- Controller: tích hợp, docs, build/test toàn solution, review độc lập và runtime bàn giao.

## Phạm vi và giới hạn

Không thay quyền, role, schema hoặc dữ liệu nếu chưa được duyệt riêng. Giữ các chỉnh sửa trước đó về ca, cặp tầng, OM và validation tiếng Việt. Không commit/push/deploy. Dùng runtime Development hiện có 5081/5173, tránh chạy bản sao.

## Acceptance

- Mặc định đúng người phụ trách tầng; chỉ tick hỗ trợ mới cho chọn người khác tầng.
- Hỗ trợ: idle/one-started-local được, local-queued/two-jobs/any-open-support không được; hoàn thành hỗ trợ giải phóng điều kiện theo lifecycle cũ.
- Không giao được hỗ trợ thứ hai bằng GET cũ/API trực tiếp/hai lệnh đồng thời.
- Dự kiến bao gồm việc hiện tại và 10 phút bàn giao; cả hỗ trợ và giao ca dùng cùng quy tắc thời gian.
- Hai người rảnh đủ thời gian trong giao ca có chooser; ca trước thiếu thời gian thì tự chọn ca sau.
- Đổi phòng/thời lượng/mode/tải không gửi lựa chọn cũ; lỗi tiếng Việt.
- Chạy focused tests, full build/test, review độc lập; báo rõ SQL test skipped hoặc HTTP thật chưa kiểm chứng.

## Tiến độ

- [x] Rà soát và xác nhận điều kiện phòng chưa bắt đầu.
- [x] Audit SQL: không cần delta/schema; trigger hiện hành tương thích quy tắc mới.
- [x] Backend implementation và SQL/concurrency: 64 passed, 0 failed, 0 skipped trên clone đã backup và VERIFYONLY.
- [x] Frontend và browser tests: 3/3 passed; TypeScript/Vite build passed.
- [x] Build/test, review và runtime: solution build 0 warnings/errors; full test 439 passed, 144 conditional skips; review và simplifier sạch; API health ok/57 tables, web 200.
- [x] Docs và báo cáo tích hợp: [kết quả bàn giao](../reports/integration-261210-1737-housekeeping-support.md). Nhật ký AgentKit được lưu cục bộ khi hoàn tất.
