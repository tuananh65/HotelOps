# Thông báo đổi trạng thái và thứ tự lô

- Sửa `frontend/src/compact/inventory-lifecycle.tsx`: popup sau API lưu thành công có trạng thái khác trước, nội dung tên hàng/mã lô/trạng thái trước-sau. Không báo thành công khi lưu lỗi hoặc không đổi trạng thái.
- Sửa `src/HotelOps.Api/Compact/Services/InventoryLifecycleService.cs`: danh sách phân trang xếp READY chưa hết hạn xuống cuối trước Skip/Take. Giữ truy vấn không phân trang cho các caller phân bổ; giữ FEFO trong nhóm. Không sửa dữ liệu/schema/quyền.
- Mở rộng `frontend/tests/stock-verification-popup.mjs`; cập nhật `docs/ui/compact-ux.md`.

Build frontend Passed (hai cảnh báo PURE annotation SignalR có sẵn). Backend build Passed với 0 warning/error. Backend tests: 308 passed, 30 skipped.

Browser test với API interception Passed: lưu đổi trạng thái có popup; lỗi 409 không báo thành công; lưu không đổi trạng thái không báo đổi trạng thái; quay lại tồn kho refresh. Lần đầu selector dropdown quá chặt gây timeout, sửa selector và chạy lại đạt. Không có browser pageerror.

Thứ tự truy vấn được rà soát trước phân trang; chưa kiểm chứng trên API/database thật. Backend đang chạy chưa được khởi động lại, cần chạy bản backend mới để áp dụng thứ tự. Không commit/merge/push. Các thay đổi có sẵn được giữ nguyên.
