# Xuất kho và vật tư cá nhân theo ca

## Kết quả cần đạt

Người dùng yêu cầu thủ kho xác nhận xuất vật tư, trừ tồn kho thật và có thông báo thiếu tồn/thành công. Người dùng đã chọn: cộng ngay vật tư vào nhân viên khi thủ kho xác nhận, không có bước nhân viên xác nhận nhận riêng. Nhân viên có mục Vật tư của tôi: hiện lượng đang giữ trong ca, cộng khi cấp đầu ca/bổ sung, trừ khi ghi nhận sử dụng; chưa vào ca thì trống, kết ca hoàn phần còn lại về kho và danh sách trống.

## Ranh giới

Giữ quyền/chi nhánh, kiểm tra tồn kho, ledger/batch/reusable và transaction; không trừ/hoàn hai lần khi retry. Không invent định mức tiêu hao theo phòng. Không đổi generated entities/schema hoặc chạy SQL lên Development nếu chưa được duyệt. Không commit/push/deploy trong yêu cầu triển khai này. Thay quyết định cũ giữ vật tư qua ca bằng hoàn phần còn lại khi HK kết ca thủ công; không tự kết ca HK khi hết giờ.

## Kế hoạch

- [x] Đọc AgentKit cook, yêu cầu, Compact UX; scout frontend/backend độc lập.
- [x] Xác nhận cộng ngay vật tư cho HK khi thủ kho xuất, bỏ xác nhận thực nhận riêng cho luồng này.
- [x] Người dùng chọn nhập số đã dùng tại Vật tư của tôi; hoàn thành phòng vẫn chỉ cần ảnh.
- [x] Backup COPY_ONLY và RESTORE VERIFYONLY fixture DispatchTest202612062008; chưa sửa schema Development.
- [x] Người dùng duyệt backup, áp dụng DB test rồi Development nếu kiểm thử đạt (14/12/2026 21:41). DB test đã apply/rollback/reapply; Development đã backup/verify và apply 1 CHECK/3 trigger sau 18/18 SQL tests đạt.
- [x] SQL chấp nhận cuối 18/18 Passed, gồm issue/use/end và các biên; fixture timestamp/mặt hàng/ca trùng đã sửa, không nới guard/assertion.
- [x] Chốt owner/API/test từ scout và triển khai backend/frontend theo phạm vi tách biệt.
- [x] Kiểm thử thiếu tồn, xuất thành công, retry, nhận thêm, ghi dùng, trước ca/kết ca và hoàn số còn lại; backup fixture SQL trước test ghi.
- [x] Build/test, review độc lập, cập nhật tài liệu và nạp runtime local mới.

## Môi trường

F:/Hotelops2; Asia/Bangkok; nhánh feature/BE2-room-material-request. Runtime Development mới có API PID23636/5081, Vite PID41388/5173. Không khởi động server trùng. SQL test phải dùng fixture biệt lập, không dùng database Development đang phục vụ người dùng.

## Bàn giao
Xem [báo cáo kiểm chứng](reports/verification.md), [danh sách tệp](reports/changed-files.txt) và [review độc lập](reports/final-lifecycle-review.md). Hai test tích hợp yêu cầu Cycle baseline chưa kiểm chứng do fixture thiếu prerequisite; không che bằng cách sửa marker. Không commit/push.
