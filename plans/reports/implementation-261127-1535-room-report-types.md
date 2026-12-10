# Giới hạn loại đồ báo sự cố và hủy báo cáo khăn

## Kết quả

- Hỏng đồ chỉ cho chọn tài sản trong phòng. Khăn/ga và vật tư thay thế chỉ xuất hiện trong loại mất/thiếu đồ. Đổi loại báo cáo xóa lựa chọn cũ.
- API dùng chung cho gửi đơn/gửi nhiều kiểm tra tài sản bắt buộc đối với loại hỏng; trả HTTP 400 và thông báo rõ nếu gửi vật tư.
- Theo xác nhận người dùng, hủy hai báo hỏng khăn phòng 103: 708 và 709, qua quy trình từ chối cấp thay thế rồi giám sát hủy. Có lịch sử/audit và giải phóng chặn tương ứng, không ghi giảm kho.
- Sự cố điều hòa 707 giữ nguyên trạng thái IN_PROGRESS / ROOM_ISSUE_REPAIR_REQUESTED, rowVersion không đổi. Vì điều hòa chưa khắc phục, phòng không được đổi thành sẵn sàng giả.

## Kiểm chứng

- Build backend Passed, 0 warnings/errors. Lần đầu thất bại do API khóa DLL; đã dừng API do phiên này tạo, build và mở lại ở cổng 5081.
- Backend 308 Passed, 29 Skipped (các kiểm thử tích hợp cần cấu hình môi trường riêng).
- Frontend build Passed; còn hai cảnh báo annotation SignalR có sẵn. Frontend 34 Passed, gồm kiểm thử trình duyệt tương tác danh sách hỏng/thiếu và payload.
- API thực tế từ chối báo hỏng khăn với HTTP 400 ROOM_ISSUE_BROKEN_ASSET_REQUIRED; không tạo báo cáo.
- Kiểm thử SQL trên bản sao đã backup, rollback toàn bộ: MissingItemsWorkflowDatabaseTests Passed (1/1), bao gồm quy tắc mới và luồng mất/thiếu hiện có.
- Trình duyệt thực tế: không còn nút xác nhận hai báo hỏng khăn, form hỏng chỉ có tài sản, không có lỗi JavaScript. Lần kiểm tra đầu chờ nút báo sự cố ở màn đang chuyển trạng thái bị timeout; mở trực tiếp form và kiểm lại Passed.
- Database đã COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY trước hủy báo cáo. Script backup ban đầu lỗi cú pháp; sửa và chạy thành công trước thao tác nghiệp vụ. Sáu phiên đăng nhập tạm đã tạo trước lần backup thành công; đây là sai thứ tự kiểm chứng, không phải thay đổi nghiệp vụ.

## Tệp sửa

- frontend/src/compact/room-issue-report-form.tsx
- frontend/src/compact/api.ts
- src/HotelOps.Api/Compact/Services/WorkService.RoomIssues.cs
- frontend/tests/room-report-object-types.test.mjs
- tests/HotelOps.Compact.Tests/MissingItemsWorkflowDatabaseTests.cs
- docs/ui/compact-ux.md

Chứng cứ cục bộ: `.artifacts/room-report-1535/` (backup, kết quả hủy, ảnh kiểm chứng, tiến trình API). Không commit/push.
