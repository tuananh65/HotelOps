> REVERTED 2026-12-01: Người dùng đã hủy tính năng; code và tests đã hoàn tác. Nội dung bên dưới chỉ là lịch sử triển khai.

# Yêu cầu vật tư trực tiếp từ phòng

## Phạm vi đã chấp thuận
Nhân viên chọn nhiều vật tư hợp lệ, nhập số lượng nguyên dương, gửi kho cùng chi nhánh. Gửi không trừ tồn; kho xác nhận mới trừ đúng số lượng trong transaction và bảo vệ gửi lặp. Giữ riêng báo mất đồ cũ, không sửa schema hoặc dữ liệu Production, không commit/push/deploy.

## Tiến độ
- [x] Khảo sát form và luồng kho: danh sách báo thiếu hiện tại là đồ cũ đã thay.
- [x] Được phép dùng feature/BE2-room-material-request từ main.
- [x] Backend: catalog, chế độ yêu cầu, thông báo, xác nhận cấp.
- [x] Frontend: checkbox và số lượng, nút yêu cầu, xử lý tại kho.
- [x] Tests, build, review và docs. SQL service test thực tế Passed; HTTP/browser end-to-end và concurrency chưa chạy.

## Nghiệm thu
Không phụ thuộc lịch sử đồ bẩn; không trừ kho lúc gửi; đúng quyền và chi nhánh; đủ tồn; không xuất hai lần khi retry; báo mất cũ không hồi quy. Báo rõ giới hạn kiểm chứng API/DB thực tế.

## Workspace
Giữ nguyên tài liệu và báo cáo cũ. Process dotnet 30876 và node 24436 chạy từ 30/11, không do tác vụ này khởi chạy.

