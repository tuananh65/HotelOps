# HotelOps · Tiến độ xử lý báo cáo kiểm thử lại ngày 22/12/2026

Cập nhật ngày 23/12/2026 trên nhánh `feature/BE2-room-material-request`. Đối chiếu theo số mục trong `reports.zip`. [Tóm tắt, kết quả kiểm thử và danh sách tệp](summary-261223-1748-ui-retest.md).

**Cách đọc** — “Đã sửa” mô tả thay đổi trong mã. “Đã có” ghi nhận hành vi đã có từ trước. “Theo quyết định” nêu lựa chọn nghiệp vụ của khách sạn. Phần kiểm thử bên dưới ghi mức xác minh thực tế.

## 36 mục trong báo cáo

| Mục | Kết quả | Hành vi và giới hạn |
|---|---|---|
| 1.1 | Đã sửa | Giám sát đóng việc có lý do, danh sách và lịch sử dùng nhãn đóng việc nhất quán. Phân biệt kết thúc công việc với thoát hộp thoại. |
| 1.2 | Đã sửa | Giám sát và nhân viên mặc định xem hạn gần nhất, có thể đổi cách sắp xếp. |
| 1.3 | Đã có | Dành 15 phút cuối ca trả đồ. Nút thoát được chỉnh theo mục 2.2. |
| 2.1 | Theo quyết định | Giám sát chọn hạng mục cần làm lại theo phiếu kiểm tra giấy. Nhân viên tiếp tục đối soát vật tư, đồ vải và nộp ảnh qua ba bước. |
| 2.2 | Đã sửa | Thu gọn dòng có số dư đã xác minh bằng 0. Vẫn hiển thị dữ liệu cần thu hồi hoặc chưa xác minh. Nút Hủy để thoát có màu trung tính. |
| 3.1 | Đã sửa | Hiện tồn theo quyền, cảnh báo thiếu, duyệt xuất đủ hoặc từ chối. Nhận thiếu yêu cầu lý do ngay tại dòng, lỗi nhập liệu cho sửa lại. Khi số chờ nhận thay đổi, tải lại và giữ số còn hợp lệ. |
| 3.2 | Đã sửa | Có ghi sổ và hủy nháp trong chi tiết nhập kho. Hạn dùng lưu theo dòng, có thể sửa hoặc xóa, chuyển vào lô khi ghi sổ. Lô chờ xác minh. Số phiếu giao tiếp tục lưu trong ghi chú. Chứng từ có mã nội bộ dài hiển thị theo loại và số phiếu. |
| 3.3 | Theo quyết định | Giữ quyền và tách người duyệt khỏi người ghi sổ. Chi nhánh thiếu người duyệt hợp lệ vẫn cần quản trị viên xử lý phân quyền. |
| 3.4 | Đã sửa | Sắp xếp theo nhóm và tên vật tư khi chọn và xem kiểm kê. Tự lưu khi rời ô hợp lệ, phân biệt chưa đếm với số 0. Khi chốt có tổng dòng lệch, tăng và giảm. |
| 3.5 | Đã sửa | Biểu mẫu giữa ca cho chọn thủ kho nhận thông báo khi có người trực. Hiện tồn theo quyền. Bộ đầu ca theo định mức. |
| 3.6 | Đã sửa | Việc phối hợp đồ vải đóng khi cấp đủ, giữ lý do từ chối riêng. Bản sửa áp dụng khi phát sinh thao tác mới. |
| 3.7 | Đã sửa | Hiện mã và tên một lần. Trạng thái bên ngoài phản ánh cả phiếu con đang chờ. |
| 3.8 | Đã sửa | Chờ đủ 4 giờ kể từ lần gửi duyệt gần nhất thì hiển thị quá hạn, lên tổng quan và nhắc quản lý vận hành đúng chi nhánh. Phiếu cũ thiếu sự kiện gửi dùng thời điểm tạo. |
| 3.9 | Một phần | Phiếu cá nhân giữa ca có lựa chọn hàng đợi khi thiếu thủ kho trực. Quy trình đồ vải vẫn yêu cầu người nhận hợp lệ. Chưa chạy xuyên suốt ca đêm vắng thủ kho. |
| 4.1 | Đã sửa | Danh sách gợi ý loại người vừa xin bàn giao. Giữ giới hạn và quyền điều phối đã chốt. |
| 4.2 | Theo quyết định | Khi thiếu người, tiếp tục áp dụng quy trình bàn giao, điều phối và kiểm tra việc dở. Đề xuất tạo trạng thái Vắng và giao vượt giới hạn nằm ngoài quyết định này. |
| 4.3 | Đã sửa | Cập nhật lịch và trạng thái ngay khi kết ca. Thủ kho đếm lại nhiều dòng trong cùng màn hình, sửa từng lượng, xác nhận việc đã đếm và gửi lại riêng dòng lỗi. |
| 4.4 | Đã có | Dải nhắc đầu ca trên điện thoại có thể đóng. Đã kiểm tra lại nhóm nhắc ca và trạng thái sau kết ca. |
| 4.5 | Đã sửa | Cảnh báo ca chồng, báo tên người, ngày và giờ bận trong chi nhánh, có đường đến cấu hình. Ẩn chi tiết ca ở chi nhánh khác. Chặn tạo, đổi tên hoặc kích hoạt ca trùng tên đang dùng. Lịch sử và tên cũ cần quản lý xử lý trên giao diện. |
| 5.1 | Theo quyết định | Mọi mức sự cố đều chặn bán. Có cảnh báo và hướng dẫn khi đang có khách. Khách đang ở vẫn trả phòng được. |
| 5.2 | Đã sửa | Có tiêu đề và ảnh JPEG/PNG tùy chọn tối đa 10 MB khi báo đơn. Báo đúng điều kiện dọn hoặc kiểm tra phòng được giao. |
| 5.3 | Đã sửa | Khi giao bảo trì có ưu tiên và hạn xử lý. Hiển thị thông tin trên danh sách, dùng trạng thái sự cố để theo dõi tiến độ. |
| 5.4 | Đã sửa | Quản lý có thể đến đề nghị thay mới từ sự cố. Dùng nhãn theo cùng giai đoạn ở danh sách và chi tiết. |
| 5.5 | Đã sửa | Nhận diện chờ quản lý xử lý và đã đồng ý thay mới. Bảo toàn kết quả lần sửa không thành công. Chưa kiểm tra ảnh kỹ thuật viên xuyên suốt bằng HTTP. |
| 5.6 | Đã sửa | Chọn Không đạt cần ghi chú mới được xác nhận. Từ chối nghiệm thu đạt nếu tài sản đang lắp lại bị đánh dấu hỏng. |
| 6.1 | Đã sửa | Mua mới lắp tại chỗ yêu cầu nhà cung cấp, giá VND dương và mã chứng từ khi xác nhận lắp. Lưu lịch sử số máy, bảo hành và dữ liệu mua theo quyền. Có thể dùng tài sản thay thế sẵn có theo luồng riêng. |
| 6.2 | Đã sửa | Quản lý ghi Hỏng tự tạo sự cố, chuyển giám sát và chặn phòng trong cùng giao dịch. Dùng lại sự cố đang mở, kể cả hồ sơ đã khôi phục. Hỗ trợ đăng ký hàng loạt. Tài sản hỏng cũ thiếu khóa vẫn chặn nhận khách. |
| 6.3 | Đã có và củng cố | Khi kiểm tra không đạt, tiếp tục khắc phục và chặn phòng. Kiểm tra đúng tài sản đang lắp khi thay bằng một tài sản khác. |
| 6.4 | Đã có và bổ sung | Lịch sử có người thao tác, kết quả và thay đổi cũ sang mới. Thêm lịch sử thay số máy và bảo hành. |
| 7.1 | Đã sửa | Tổng quan dùng tiêu đề dễ đọc và trạng thái nghiệp vụ. Loại việc đã hoàn thành hoặc đang chờ kiểm tra khỏi số quá hạn. Đồng nhất cách tính phòng bị chặn giữa các vai trò. |
| 7.2 | Đã sửa | Gộp cập nhật cùng sự cố theo người nhận và chi nhánh, nêu người thao tác và kết quả. Thông báo bắt buộc xác nhận được giữ riêng. |
| 8.1 | Đã sửa | Tăng vùng chạm liên kết danh sách và ô chọn lịch trên màn hình nhỏ lên ít nhất 40 px. |
| 8.2 | Đã sửa | Khi phòng vừa được giao, nêu người nhận nếu có và cho tải lại danh sách phòng. Phiếu thay đổi được đọc lại trước khi tiếp tục. |
| 8.3 | Đã sửa | Đăng nhập hiển thị lỗi tại biểu mẫu cho cả tên đăng nhập và mật khẩu. |
| 8.4 | Đã có | Hiển thị ngày giờ nghiệp vụ theo phút, giữ độ chính xác khi cần tra nhật ký. |
| 8.5 | Đã sửa theo biểu mẫu | Khôi phục tám trường của yêu cầu thông thường theo tài khoản và chi nhánh trong cùng thẻ trình duyệt. Xóa nháp khi hủy, gửi thành công, đăng xuất, hết phiên hoặc đổi mật khẩu. |

## Đối chiếu 12 lỗi phát sinh

| Mã | Kết quả | Mục |
|---|---|---|
| N1 | Chỉ hiển thị một khối vật tư chờ nhận thực tế. | 3.1, 7.1 |
| N2 | Cho sửa lý do và số lượng sau lỗi xác thực. | 3.1 |
| N3 | Loại mã định danh dài khỏi tổng quan kho và vận hành. | 3.2, 7.1 |
| N4 | Chặn bán cả phòng có tài sản hỏng từ dữ liệu cũ. | 6.2 |
| N5 | Làm mới thông báo và thao tác khi ca đã kết thúc. | 4.3 |
| N6 | Xác nhận nhiều dòng sau khi đếm, giữ khả năng sửa lệch. | 4.3 |
| N7 | Loại người bàn giao khỏi gợi ý nhận lại. | 4.1 |
| N8 | Gộp trạng thái và bỏ mã, tên bị lặp. | 3.7 |
| N9 | Đóng việc phối hợp khi cấp đủ ở giao dịch mới. Việc lịch sử cần đối soát riêng. | 3.6 |
| N10 | Đồng nhất nhãn đóng việc và giai đoạn sửa chữa. | 1.1, 5.4 |
| N11 | Cảnh báo tên trùng hiện có, ngăn trùng mới. | 4.5 |
| N12 | Nút Hủy dùng để thoát có màu trung tính. | 2.2 |

## Phạm vi xác minh

Đã chạy kiểm thử trình duyệt với phản hồi API mô phỏng, kiểm thử dịch vụ với SQL Server trên bản thử và kiểm thử tự động của dự án. Chưa chạy lại toàn bộ 36 tình huống qua trình duyệt nối trực tiếp với API. Các tình huống cần người duyệt hợp lệ, thiếu nhân sự, ca đêm và bộ đếm giờ thật được ghi rõ trong [báo cáo tổng kết](summary-261223-1748-ui-retest.md).
