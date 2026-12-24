# HotelOps · Giao diện dùng chung

Mục tiêu là giờ 24 tiếng, hộp thoại giữa màn hình, hiển thị đủ dữ liệu trên máy tính và điện thoại, cùng ba mục Xem đơn, Tạo đơn, Duyệt đơn theo quyền hiện có.

1. Kiểm tra bộ định dạng giờ, trường nhập, hộp thoại và bố cục Compact.
2. Kết nối danh mục tạo đơn, hộp yêu cầu và hàng đợi xử lý với các biểu mẫu hiện tại. Dùng dữ liệu thực từ từng loại đơn.
3. Kiểm tra bằng trình duyệt, kiểm thử hồi quy và build frontend. Đối chiếu quyền, liên kết trực tiếp, bàn phím, chữ dài và màn hình hẹp.

Thiết kế cho nhân viên khách sạn dùng máy tính và điện thoại. Dùng bảng có nhãn và hành động, chuyển thành thẻ trên màn hình hẹp. Theo Compact với nền #f4f7f6, chữ #203b38, màu nhấn #21665e, Segoe UI, khoảng cách và bo góc 8px. Mức biến thể 3, chuyển động 2, mật độ 6.

Phạm vi là giao diện. API, quyền và dữ liệu do các nghiệp vụ hiện tại quản lý.

## Kết quả

Build frontend đạt. Rollup cảnh báo hai chú thích trong thư viện SignalR. Kiểm thử ba bộ yêu cầu đạt 27/27, gồm cả tạo và khôi phục nháp, quyền theo chi nhánh, duyệt vật tư, ghi giảm và mua bổ sung. Kiểm tra Git diff đạt.

Đã đo cả ba mục ở 320, 375, 768 và 1440 px bằng Playwright, với dữ liệu kiểm thử. Các trường hợp này đều vừa chiều ngang. Đã kiểm tra hộp thoại chi tiết phòng, đóng từng lớp và khôi phục tiêu điểm. Công cụ render-check kết thúc mà không sinh báo cáo, nên dùng ảnh và số đo trình duyệt. Kiểm tra bố cục chung có một số màn hình ở trạng thái lỗi vì bộ dữ liệu thử thiếu API thông báo và nhắc ca. Chưa chạy toàn bộ bộ kiểm thử, API hay SQL Server thật. Prettier còn báo định dạng có sẵn ở .topbar-page trong task-ux.css.

## Tệp trong phạm vi

- Thêm trong frontend/src/compact gồm request-catalog.tsx, responsive.css, local-date-time-field.tsx và local-date-time-field.css.
- Sửa trong frontend/src/compact gồm requests.tsx, requests.css, use-domain-requests.ts, reusable-inventory.tsx, app.tsx, task-ux.css, work.tsx, room-issues.tsx, inventory-lifecycle.tsx, maintenance-overview.tsx, scheduling-staff.tsx, shift-access-notice.ts và templates.tsx.
- Cập nhật trong frontend/tests gồm compact-material-inbox.test.mjs, compact-om-writeoff.test.mjs, compact-ordinary-request-draft.test.mjs, compact-reception-rooms.mjs và round-ac-browser.mjs.
- Cập nhật [quy ước Compact](../../docs/ui/compact-ux.md) và kế hoạch này.
