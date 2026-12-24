# Tạo video hướng dẫn HotelOps

Mỗi mã A–J tương ứng với một video có các chương trong [danh mục](catalog.mjs).
Mười video có tổng cộng 40 chương. Lệnh `npm.cmd run list` liệt kê từng vai trò và số chương.

## Chạy trên máy Windows

Dùng Node.js, PowerShell 5.1, .NET 10 và SQL Server 2022 trở lên trên máy cục bộ với quyền tạo cơ sở dữ liệu demo. Cài giọng Tiếng Việt Microsoft An trong Windows và các gói của frontend. Chạy từ thư mục công cụ.

```powershell
npm.cmd ci --ignore-scripts
npx.cmd playwright install chromium
npm.cmd run list
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\record-local.ps1 -Videos F
npm.cmd run render -- F
npm.cmd run verify -- F
```

`record-local.ps1` dựng giao diện và API từ mã nguồn trong dự án, tạo cơ sở dữ liệu SQL có mã ngẫu nhiên và dấu nhận diện riêng, khởi động máy chủ tại `http://127.0.0.1:5278`, quay bằng Chromium và dọn phiên trong khối `finally`. SQL Server lưu bản sao của từng phiên demo trong thư mục sao lưu mặc định, tên `HotelOpsCompactTutorial_<mã phiên>.bak`. Khi giao diện thay đổi, chạy lại lệnh quay rồi dựng. Cờ `-SkipBuild` tái sử dụng bản build đã có. Video E cần giao diện lễ tân có chức năng nhận và trả phòng trực tiếp. Nên quay G khi nhân viên còn đủ thời gian nhận thêm phòng trước mốc trả đồ cuối ca.

Để tạo hàng loạt, dùng cùng danh sách mã khi quay và dựng. Mỗi lượt quay trong danh sách dùng một phiên demo mới. Kiểm tra kết quả quay trước khi chạy lệnh dựng, vì lệnh dựng đọc lượt quay thành công gần nhất của từng phần.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\record-local.ps1 -Videos "A,B,C,D,E,F,G,H,I,J"
npm.cmd run render -- A B C D E F G H I J
```

Nếu bị ngắt khi quay, kiểm tra `demo/.runtime/owner.json` rồi dùng `demo/stop.ps1` cho phiên dở dang. Script kiểm tra đúng tiến trình và dấu nhận diện của cơ sở dữ liệu trước khi dọn.

## Dữ liệu và cách dựng

- [Các kịch bản](flows/) dùng tên và nhãn điều khiển thật. A ghi hình từ lúc đăng nhập. Các phần còn lại bắt đầu sau bước đăng nhập tự động. Chỉ phần F (Nhân viên buồng phòng) dùng giao diện điện thoại. Chín phần còn lại dùng trình duyệt trên máy tính. Vai trò phối hợp thao tác qua giao diện hoặc API của cùng phiên demo.
- [Trình quay](capture.mjs) lưu khung hình Playwright Screencast khi thao tác. Khung hình trước và sau thao tác giúp người xem có đủ thời gian đọc. Các tài khoản và khóa PMS được tạo cho từng lượt rồi xóa khi kết thúc.
- [Dòng thời gian](timeline.mjs) dựa trên thời lượng từng câu đọc. Giọng nói được lưu đệm theo nội dung. [Bố cục](composition.mjs) dùng ảnh và biểu trưng trong frontend, con trỏ và khung phóng to bám theo tọa độ điều khiển. FFmpeg ghép hình, âm thanh, mục lục chương và phụ đề tiếng Việt. Phụ đề đã hiện sẵn trong hình. Có thêm một luồng phụ đề rời trong MP4 cho trình phát hỗ trợ.
- [Kiểm tra](verify.mjs) đối chiếu thời lượng, số khung, độ phân giải, nhịp hình, các chương, âm thanh theo từng câu và toàn bộ nội dung cùng thời điểm phụ đề. Video chỉ chuyển vào `output/` khi đạt kiểm tra. Tệp trung gian, âm thanh và báo cáo chất lượng ở `.work/`.
- Dùng `npm.cmd run render -- F` để dựng lại từ lượt quay thành công gần nhất. Có thể đổi bố cục, tốc độ hiệu ứng và cách ghép âm thanh mà vẫn dùng lại hình quay thật. Khi thay đổi thao tác nghiệp vụ, chạy lại luồng từ đầu trên dữ liệu mới để bảo toàn quan hệ giữa các chương.
