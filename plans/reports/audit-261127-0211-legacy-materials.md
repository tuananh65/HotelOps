# Audit tương thích vật tư legacy — task 690

Ngày kiểm tra: 27/11/2026, Asia/Bangkok. Phạm vi: chỉ đọc mã nguồn và SELECT trên localhost / HotelOpsCompactWorkdayTestLocalDev_20261126. Không sửa mã, không thay đổi dữ liệu.

## Kết luận và khuyến nghị

Bỏ hoàn toàn manual assessment khỏi luồng Complete theo yêu cầu mới; không gọi Consume cũ, không tự tạo USE hoặc chuyển reservation thành CONSUMED. Với task legacy đã bắt đầu mà chưa có consumption, cho phép hoàn thành báo cáo ảnh theo chính sách grandfather được ghi audit rõ ràng, đồng thời giữ nguyên reservation/custody chờ đối soát. Đây là phương án không tạo tiêu hao giả, không tự trả kho giả và không sửa lịch sử.

Hệ quả bắt buộc công khai: allocation legacy vẫn bị chặn đóng ca bởi SUPPLY_RESERVATIONS_OPEN. Cần quyết định nghiệp vụ về đối soát custody có bằng chứng và người chịu trách nhiệm trước khi cho đóng allocation đó. Không thể đồng thời tự đóng allocation, không ghi tiêu hao và bảo đảm trả đúng lượng thực tế khi chưa có số liệu vật lý. Quy trình đối soát phải riêng với nhân viên kho/người có thẩm quyền, không đưa manual room verification trở lại màn Cleaning Task.

## Bằng chứng trực tiếp

- Work 690: CLEANING, IN_PROGRESS, room_id 413, actual_start_at 2026-11-25 16:54:10.7468777 (giá trị lưu DB), chưa completed_at.
- Reservations 57–62, balances 25–30, allocation 4 OPEN: đều RESERVED, capacity 2, per_guest_quantity 1, quantity 2, usable_quantity 0.
- Items 212, 214, 217, 219, 220, 221 đều CONSUMABLE. Mỗi balance: initial_issued 0, additional_issued 2, reserved 2, used 0, returned 0, reclassified_quantity 0.
- Staff batch custody mỗi balance cũng bằng 2. Tổng 12 đơn vị vẫn là custody theo sổ; không thể suy ra lượng vật lý đã đặt trong phòng.
- Ledger task 690 có ADDITIONAL 143–148 và RESERVE 149–154; không có USE.
- Audit 1005 SUPPLIES_RESERVED; 1012 SUPPLIES_ASSESSED. Bản assessment cả sáu dòng CurrentQuantity/UsableQuantity/ReplenishedQuantity đều 0. Không được diễn giải dữ liệu này thành đã bổ sung 2.

## Root cause và nguồn thông báo

- frontend/src/compact/p0-error-messages.ts:6 ánh xạ ROOM_SUPPLIES_NOT_REPLENISHED thành nguyên văn thông báo người dùng gặp.
- WorkService.cs:425 gọi supplies.Consume khi complete CLEANING.
- StaffSupplyService.Reservations.cs: Consume kiểm tra AssessedAt, đọc assessment audit, so sánh ReplenishedQuantity với lượng thiếu; nếu không có báo cáo thiếu đủ lượng thì ném ROOM_SUPPLIES_NOT_REPLENISHED. Đây là validation nghiệp vụ backend, không chỉ UI.
- ConsumeAtStart bỏ qua work.ActualStartAt != null. Comment cũ chủ ý giữ actual-assessment consumption lúc Complete cho task legacy, trái yêu cầu mới.
- StaffSupplyService.Assessment.cs vẫn có API ghi assessment làm thay đổi lượng reserve. Reserve còn đọc assessment snapshot và có nhánh REASSIGNMENT_PLACEMENT_SETTLED ghi USE cho số thực tế khi chuyển người; cần xử lý consumer này trước khi xóa assessment helper hoàn toàn.
- Test TaskSupplyDatabaseTests.cs:126–131 hiện xác nhận chính hành vi legacy cũ; phải thay kỳ vọng bằng quy tắc mới, không giữ test cũ như đặc tả được duyệt.

## SQL và custody

- Tìm sys.sql_modules không thấy ROOM_SUPPLIES_NOT_REPLENISHED hoặc ROOM_SUPPLY_ASSESSMENT_REQUIRED trong định nghĩa SQL khả kiến.
- Module SQL tham chiếu supply_reservations/staff_supply_ledger chỉ thấy TR_supply_reservation_scope và TR_supply_ledger_immutable. Không thấy stored procedure tiêu hao khác trong phạm vi tìm kiếm này.
- TR_supply_reservation_scope bảo vệ branch/room/snapshot, chỉ cho RESERVED chuyển RESERVED/CONSUMED/RELEASED và cấm trùng item RESERVED/CONSUMED. Không phải nguồn thông báo tiếng Việt.
- StaffSupplyService.cs:151,173 chặn đóng ca nếu còn reservation; 177–178 tự RETURN toàn bộ Remaining.
- StockBatchAccounting.Consume chỉ giảm staff batch custody và ghi STAFF_USE, không trừ warehouse lần hai. Post(SUPPLY_RETURN) tăng WarehouseQuantity, xóa custody theo số dư. Vì vậy release toàn bộ hold rồi End sẽ trả 12 đơn vị vào kho dù chưa có kiểm chứng vật lý: không an toàn.

## Các phương án

1. Khuyến nghị: Complete legacy có ảnh và quyền hợp lệ; ghi quyết định tương thích trong audit; giữ hold/custody và lịch sử. Đóng ca legacy tiếp tục chờ đối soát có thẩm quyền. Không cần schema mới cho báo cáo audit hoặc status reservation. Đây là giới hạn vận hành cần thông báo, không được tuyên bố T13 legacy đã thông suốt.
2. Nếu có bằng chứng độc lập lượng đã dùng/đã trả: quy trình reconciliation được duyệt riêng, ghi ledger thực và audit qua canonical writer trong transaction; không suy ra định mức là thực dùng và không chạy âm thầm ở Complete. Chưa có đủ bằng chứng cho task 690.
3. Không chấp nhận: tự Consume đủ định mức tại Complete; đặt CONSUMED không có ledger; tạo assessment giả; reset ActualStartAt; xóa lịch sử; RELEASE toàn bộ rồi cho End tự trả kho. Các lựa chọn này vi phạm trực tiếp yêu cầu hoặc có thể tạo tồn kho giả.

## Chính sách phân biệt legacy và mới

Không dùng riêng thiếu USE hoặc ActualStartAt != null làm miễn trừ cho mọi task: task mới bị thiếu transaction cũng sẽ được lọt. Cần bằng chứng grandfather ổn định từ thời điểm cutover được xác lập hoặc audit/adoption explicit chỉ áp dụng tập task đã bắt đầu trước thay đổi. Không hardcode 690. Task mới phải có đầy đủ reservation/USE/STAFF_USE hợp lệ và liên kết theo item, không chỉ Any(CONSUMED). Partial consumed, assessment cũ và chuyển người phải được test riêng.

## Kiểm chứng đề nghị controller

- Legacy 690 tương đương fixture: valid photos -> PENDING_INSPECTION; ledger/custody/assessment không đổi, audit compatibility rõ; retry không tạo USE.
- Legacy thiếu ảnh vẫn bị chặn; permission/assignment/shift/RoomBlock giữ nguyên theo action.
- End legacy vẫn chặn khi còn custody chưa đối soát; không tự RETURN.
- New Start đủ/thiếu/retry/concurrency/rollback; Complete chỉ validate bằng chứng tiêu hao, không ghi USE; rework không trừ thêm.
- Tests hiện tại về assessment/reassignment cần rà soát để không còn consumer business cũ.

Build: Not Run (audit chỉ đọc, không sửa C#). Tests: Not Run. API live: Not Run. SQL SELECT: thực hiện thành công; có lỗi truy vấn tên cột room_no và xung đột option sqlcmd đã sửa bằng đọc metadata. node --check: không áp dụng vì không tạo/sửa JavaScript. Không ghi PASS cho nghiệp vụ chưa chạy.

Câu hỏi còn mở: ai có quyền đối soát custody legacy và bằng chứng lượng vật tư thực tế nào được dùng để giải phóng/tiêu hao/trả số đang giữ? Cần chốt trước khi cam kết đóng ca legacy hoàn chỉnh.
