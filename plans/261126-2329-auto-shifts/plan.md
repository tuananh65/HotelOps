# Ca tự có hiệu lực

Yêu cầu đã chốt: quản lý phân ca; trong giờ ca nhân viên thao tác theo quyền hiện có, không cần bấm bắt đầu. Người dùng cho phép sửa bản làm việc hiện tại, không tạo nhánh mới.

Không đổi schema, role/grant, dữ liệu lịch sử hay tự đối soát vật tư.

- [x] Tự kích hoạt ca đủ điều kiện, đóng ca hết giờ, đồng bộ trước API nghiệp vụ.
- [x] Tách vật tư ca cũ, chuẩn bị vật tư ca tự kích hoạt khi nhận việc.
- [x] Bỏ nút bắt đầu, cập nhật hướng dẫn và hiển thị ca chờ đối soát riêng.
- [x] Kiểm thử biên giờ, quyền, ca cũ, idempotency; build và test; kiểm chứng SQL/API.
- [x] Review và báo cáo kết quả: [báo cáo](../reports/implementation-261126-2329-auto-shifts.md).

Chấp nhận: người được phân ca hiện trong danh sách giao việc đúng giờ; không mở quyền ngoài giờ hoặc sai chi nhánh; ca cũ chưa đối soát không chặn ca mới. Sao lưu trước thay đổi dữ liệu; không commit/push.
