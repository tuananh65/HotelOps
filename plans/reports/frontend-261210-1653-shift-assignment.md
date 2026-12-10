# Điều chỉnh form phân ca — 10/12/2026

## Kết quả

- Phạm vi mặc định hiển thị ngày tại ô lịch vừa bấm; bỏ dòng checkbox ngày và phần hướng dẫn chọn ngày dư thừa ở chế độ một ngày.
- Giữ lựa chọn tuần/tháng, chọn thứ, bỏ từng ngày, xác nhận ngày lễ và vượt giờ.
- Cặp tầng đã chọn không xuất hiện cho nhân viên khác trong cùng ca/ngày. Kiểm tra đủ lựa chọn hợp lệ và không trùng trước khi bật xác nhận, đồng thời kiểm tra lại trước khi gửi form.
- Bỏ nhân viên giải phóng cặp tầng. Chọn lại người đó phải chọn tầng lại. Đổi danh sách ngày xóa lựa chọn nhân viên/tầng cũ; cặp tầng vẫn dùng lại được ở ngày khác.
- Bỏ nút và liên kết mở dialog thiết lập ba ca trong cấu hình ca. Giữ API và component cũ; kiểm thử component trực tiếp vẫn kiểm tra hành vi lưu bộ ca.
- Thông báo lỗi cấu hình không hướng người dùng tới nút đã bỏ.

## File thay đổi

- `frontend/src/compact/workday-assignment.tsx`
- `frontend/src/compact/workday-floor-pairs.ts`
- `frontend/src/compact/workday-settings.tsx`
- `frontend/src/compact/workday-scheduling.ts`
- `frontend/tests/compact-workday-floor-pairs.test.mjs`
- `frontend/tests/compact-workday-cycle.test.mjs`
- `docs/ui/compact-ux.md`
- Báo cáo này.

Các thay đổi tài liệu chưa commit từ trước vẫn được giữ. Không sửa backend, schema hoặc dữ liệu; không commit/push/deploy.

## Kiểm chứng

- Build frontend: Passed (`npm.cmd run build`). TypeScript và Vite thành công; hai cảnh báo PURE annotation của SignalR vẫn có như trước.
- Kiểm thử tập trung: Passed, 7/7 bằng `node --test tests/compact-workday-floor-pairs.test.mjs tests/compact-workday-cycle.test.mjs`.
- Kiểm tra đủ tầng, thiếu tầng, trùng tầng, tầng không hợp lệ, hết tầng, bỏ/chọn lại nhân viên, payload ID tầng thật, tái sử dụng ở ngày khác, mặc định ngày đang phân, đổi tuần/tháng và bỏ nút cấu hình đều đạt.
- Prettier trên sáu file TypeScript/test thay đổi: Passed. `git diff --check`: Passed, có thông báo Git chuẩn hóa LF/CRLF.
- Trình duyệt Edge headless: chụp form đủ/thiếu lựa chọn và cấu hình ca ở 375, 768, 1440 px; không tràn ngang.
- Script render-check: Passed, 0 lỗi; còn một cảnh báo nhóm control nhỏ hơn 44px trên mobile. Giữ kích thước compact đã được chấp nhận, không thay design system trong lượt này. Khoảng trống do phần lịch bị ẩn đã được phát hiện và sửa.
- Frontend đang chạy tại http://127.0.0.1:5173; module mới được Vite phục vụ. Health API tại cổng 5081 trả `ok`, database 57 bảng.
- Không chạy lại .NET build/test vì không sửa C#. Không gửi phân ca vào database thật; browser tests cô lập API, kiểm tra UI và payload.

## Hạn chế của bộ hồi quy cũ

Đã thử `tests/compact-workday-scheduling.mjs` trên frontend đang chạy. Script lỗi do fixture coi POST realtime không có body là payload phân ca. Thử cô lập realtime cho phép kiểm tra tuần/tháng, ngày lễ qua năm, vượt giờ và retry chạy qua; sau đó script vẫn lỗi tại màn nhân viên vì fixture không cung cấp `insights/personal.metrics` (`assignedToday` undefined). Đây không phải kết quả Passed của toàn script. Đã trả file script này về nội dung ban đầu; không sửa module tổng quan hoặc nới kiểm thử ngoài phạm vi yêu cầu.

## Rà giao diện và code

Phạm vi giữ giao diện sản phẩm hiện hữu: Segoe UI, nền sáng, xanh teal, form compact và một nút xác nhận chính. Rà bằng ak-code-review không phát hiện lỗi còn lại trong phần thay đổi. Không đổi quyền, tuyến API hoặc quy tắc dữ liệu lịch sử. Việc chống trùng áp dụng các lựa chọn trong form hiện tại, không tạo ràng buộc database mới hoặc thay quy tắc API cho lịch đã lưu.

Đánh giá ảnh: 21/24. Bố cục, phân cấp, khoảng cách, căn hàng, chữ, màu, hình khối, nội dung và tính nhất quán đạt 2/2 mỗi mục. Trạng thái đạt 1/2 vì ảnh tập trung vào đủ/thiếu lựa chọn; responsive đạt 1/2 do control compact dưới 44px; chi tiết đạt 1/2 do giữ select/checkbox native. Không có mục 0 điểm. Ảnh dùng dữ liệu kiểm thử được xác định rõ, không phải dữ liệu nghiệp vụ mới.

Bằng chứng tại `.artifacts/shift-assignment-261210/`: ảnh chụp, snapshot HTML, thư mục render-check và build.log. Bằng chứng lỗi hồi quy cũ tại `artifacts/workday-scheduling/failure.json`.
