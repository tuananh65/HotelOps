# Giao diện yêu cầu

Status: DONE_WITH_CONCERNS

## Đã thực hiện

- `frontend/src/compact/requests.tsx`: thay bảng chọn vật tư bằng danh sách nhiều dòng, checkbox nhỏ, tên/đơn vị và số lượng rõ ràng; khóa trường khi đang gửi.
- `frontend/src/compact/requests.css`: bố cục responsive, modal giữa màn hình, nhãn trạng thái vàng/xanh dương/xanh lá/xám có chữ.
- Chi tiết yêu cầu phòng nhúng `RoomIssues detailOnly` ngay trên trang, dùng callback cập nhật và đóng; không điều hướng sang trang khác. Luồng claim/cấp của refill tiếp tục tải lại capability sau thao tác.
- Hàng đợi luôn hiển thị; trưởng đội bảo trì mặc định Cần tôi xử lý, vẫn có Hoàn thành và Tất cả.
- Không thay quyền/API/backend, không commit/push.

## Kiểm chứng

- `npm.cmd run build`: Passed (TypeScript + Vite).
- 15 tests Passed qua compact-workflow, compact-material-verification, compact-reusable-incidents.
- Chuyển TSX bằng TypeScript và `node --input-type=module --check`: Passed.
- Cảnh báo Rollup có sẵn về vị trí PURE annotation trong @microsoft/signalr; build thành công.
- PowerShell chặn npm.ps1; chạy thành công bằng npm.cmd.

## Giới hạn

- Chưa kiểm thử browser/screenshot cho các kích thước màn hình; chưa xác minh API/DB thực tế. Parent cần kiểm thử trực quan và claim→cấp với tài khoản thật.
- Không sửa file ngoài hai module được giao và báo cáo này.
