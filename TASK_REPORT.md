# Báo cáo triển khai HotelOps

## Kết quả ngày 18/12/2026

Đã hoàn thành **17/17 nhiệm vụ** trong [TASKS.md](TASKS.md). Có 0 mục bị chặn, 0 thất bại và 0 mục đang chờ. Yêu cầu Thủ kho duyệt và xuất vật tư đã được xử lý trước 17 mục này.

Nhánh `feature/BE2-room-material-request` và `origin/main` cùng mốc `374acb28` khi kiểm tra. Dữ liệu local dùng bản SQL Server từ `FinalDB_1.sql` gồm 57 bảng. Kiểm tra sức khỏe API local trả HTTP 200. Các kiểm thử ghi dữ liệu dùng một bản sao SQL Server có sao lưu và hoàn tác giao dịch.

Ở lần kiểm tra đầu, danh sách có sẵn tại `.github/workflows/TASKS.md`. Đã lấy bản này làm nguồn cho tệp gốc. Xem [tiến độ theo giờ địa phương](TASK_PROGRESS.md) và [phương án, lý do và rủi ro](TASK_DECISIONS.md). Mã và tài liệu đang ở thư mục làm việc local.

## Thủ kho duyệt và xuất vật tư

Trong **Yêu cầu nội bộ → Chi tiết yêu cầu**, phiếu vật tư đang chờ có dòng hàng hiện **Duyệt** khi người dùng có quyền duyệt và xuất, **Từ chối** khi có quyền duyệt. Kiểm tra người tạo, chi nhánh, quyền, ca, phiên bản và trạng thái của phiếu ở các bước liên quan. Từ chối yêu cầu lý do. Duyệt cấp đủ trong cùng giao dịch, ghi xuất, trừ tồn và cập nhật kết quả. Thiếu hàng sẽ hoàn tác và giữ phiếu chờ. Các phiếu đã duyệt hoặc xuất một phần tiếp tục theo luồng xuất hiện có.

Hai lệnh ghi dùng `POST /api/v2/documents/{id}/actions/approve-and-issue` và `POST /api/v2/documents/{id}/actions/reject`. Sau xử lý, giao diện thông báo và tải lại chi tiết, danh sách, chỉ số liên quan. Đã đối chiếu tuyến, dữ liệu gửi và điều kiện ở máy chủ, chạy kiểm thử giao diện với API mô phỏng và kiểm thử dịch vụ với SQL Server.

**Test tay trên dữ liệu thử**

1. Đăng nhập Thủ kho đang trong ca. Chọn phiếu chờ do người khác tạo trong chi nhánh, ghi lại tồn từng vật tư. Mở chi tiết, bấm Duyệt, xác nhận. Đối chiếu số phiếu xuất, lượng xuất và tồn sau bằng tồn trước trừ lượng xuất. Thử gửi lặp và mở lại từ phiên khác để kiểm tra chỉ trừ một lần.
2. Với phiếu nhiều dòng có một dòng thiếu tồn, thử duyệt. Kiểm tra lỗi, phiếu tiếp tục chờ và tất cả dòng giữ số lượng cũ.
3. Mở phiếu chờ khác. Thử từ chối với lý do trống, sau đó nhập lý do và xác nhận. Kiểm tra danh sách, trạng thái từ chối và tồn trước sau.
4. Kiểm tra phiếu đã xử lý, phiếu của chính người tạo và tài khoản thiếu quyền. Kiểm tra giới hạn truy cập khác chi nhánh. Nhấn từng KPI để mở danh sách và so sánh tổng.

## Kết quả kiểm chứng cuối

| Phạm vi | Kết quả |
|---|---|
| `dotnet build HotelOps.slnx` | Đạt, 0 cảnh báo, 0 lỗi |
| `dotnet test HotelOps.slnx` | 531 đạt, 235 bỏ qua, 0 thất bại trên 766 bài |
| Kiểm thử riêng trên bản sao SQL Server | 19/19 đạt, 0 bỏ qua, gồm phân quyền, trừ tồn, chống lặp, thiếu tồn, biên nhận, KPI, ca chặn, hàng đợi và ứng viên bị loại |
| `npm.cmd run build` tại frontend | Đạt. Rollup cảnh báo hai chú thích PURE trong SignalR |
| `npm.cmd test` tại frontend | 3.953 đạt, 1 bỏ qua, 0 thất bại trên 3.954 bài |
| `compact-paper-inspection.mjs` trên bản build | Đạt với API mô phỏng. Kiểm tra ghi kết quả, xung đột, ghi chú, xem lại và lịch sử ở 1440, 768, 375, 320 px |
| `git diff --check` | Đạt. Git có cảnh báo chuyển LF sang CRLF trên Windows |

Các số liệu ở từng mục bên dưới thuộc từng lần chạy khi triển khai. Các nhóm kiểm thử chọn lọc có thể trùng với bộ đầy đủ. 19 bài SQL được bật riêng bằng cấu hình bản sao kiểm thử.

## Kết quả và hướng dẫn kiểm tra từng nhiệm vụ

Dùng tài khoản đúng vai trò và chi nhánh, có ca đang hoạt động với thao tác yêu cầu ca. Thử đổi trạng thái trên dữ liệu thử. Dùng hai phiên trình duyệt độc lập khi kiểm tra đồng thời.

### 01 · Yêu cầu bàn giao khó được phát hiện

Thay vì mở từng việc để tìm đề nghị, dùng truy vấn sự kiện bàn giao hiện hành cho danh sách có phân quyền. Nút Tiếp nhận mở bước nhập lý do hiện có. Nhân viên nhận thông báo theo đúng sự kiện và có tải lại dự phòng mỗi 5 giây khi chờ.

- **Giả định và phạm vi.** Chỉ người gửi cũ được nhận thông báo khi mất quyền xem việc. Quyền đọc chi tiết và điều kiện kết ca vẫn do máy chủ kiểm tra.
- **Kiểm chứng tại bước triển khai.** Build .NET và web đạt. 531 test .NET đạt, 231 bỏ qua. Hai kiểm thử trình duyệt với API giả lập đạt. Đã soát diff. Chưa chạy hai phiên thật. Đã bổ sung children cho State và sửa bộ chọn kiểm thử bị trùng tiêu đề.
- **Test tay.** Nhân viên đề nghị bàn giao phòng chưa nhận. Giám sát mở Tổng quan, kiểm tra tên, phòng, thời gian và hạn, bấm Tiếp nhận, nhập lý do rồi xác nhận. Kiểm tra cảnh báo chặn kết ca biến mất ở phiên nhân viên.

### 02 · Kết quả kiểm tra phòng mặc định là Đạt

Dùng lựa chọn trống mỗi lần mở và chặn gửi cả trong hàm lưu để tránh ghi Đạt mặc định. Hiện phòng và kết quả cạnh nút lưu.

- **Giả định và phạm vi.** Dùng mã phòng từ chi tiết, dự phòng bằng tiêu đề. Giữ quyền xử lý lỗi và yêu cầu ghi chú có nội dung khi Không đạt.
- **Kiểm chứng tại bước triển khai.** Build web và 3 kiểm thử giao diện đạt. Đã đối chiếu điều kiện API và diff.
- **Test tay.** Mở phòng chờ kiểm tra, kiểm tra Lưu bị khóa. Chọn Không đạt, thử ghi khoảng trắng rồi nhập lý do. Trên phòng khác chọn Đạt và đối chiếu phòng, kết quả trước khi lưu.

### 03 · Thiếu thông tin khi chọn nhân viên hỗ trợ

Hiển thị cặp tầng, ca, số việc chưa hoàn thành và số phút từ lúc bắt đầu dự kiến đến mốc bàn giao. Chỉ mở danh sách nhân viên ngoài tầng khi bật hỗ trợ.

- **Giả định và phạm vi.** Đếm việc hiện tại và việc kế tiếp từ bộ đánh giá điều phối. Mốc bàn giao trước khi hết ca 10 phút.
- **Kiểm chứng tại bước triển khai.** Build web, 3 kiểm thử điều phối và kiểm tra diff đạt.
- **Test tay.** Chọn phòng, bật Hỗ trợ dọn phòng. Đối chiếu tầng, ca, 0 hoặc 1 việc đang mở và số phút còn lại. Tắt hỗ trợ và kiểm tra người ngoài tầng không thể được gửi.

### 04 · Form phân công cũ báo lỗi nhưng cập nhật chưa đầy đủ

Giữ hộp thoại khi bị từ chối do xung đột. Tải lại phiên bản phòng, chi tiết, ứng viên và danh sách qua cùng lần làm mới, đưa người dùng về bước chọn phòng khi tạo. Phân biệt người nhận trước. Nếu việc đã chuyển sang chờ kiểm tra, khóa phân công và dừng tải ứng viên.

- **Giả định và phạm vi.** Phiên cũ phải chọn lại thay cho tự gửi lại. Chỉ xử lý lỗi tranh chấp khi ghi phân công.
- **Kiểm chứng tại bước triển khai.** Build web, 7 kiểm thử và diff đạt. Đã mô phỏng lỗi 409, kiểm tra một thông báo và hai phiên bản phòng khác nhau khi gửi lại.
- **Test tay.** Mở cùng phòng trên hai phiên. Lưu ở phiên đầu rồi xác nhận ở phiên còn lại. Kiểm tra một cảnh báo, danh sách mới và chỉ một việc. Lặp lại với Phân công lại, kiểm tra tên hiện tại.

### 05 · Trang giám sát dài và lặp thông tin phòng

Đặt bảng phòng làm mặc định và cho mở điều phối theo cặp tầng ở chế độ riêng để tránh lặp phòng. Dùng bộ lọc tầng trên máy chủ trước phân trang, kết hợp tìm phòng, trạng thái và nhãn quá hạn. Chọn lượt dọn lại chưa gửi kiểm tra trước khi đếm và phân trang. Khi chờ kiểm tra lại, mở việc gốc.

- **Giả định và phạm vi.** Dựa vào điều kiện chỉ lấy việc đang mở, quy tắc một lần dọn hiện tại và lịch sử vệ sinh riêng. Chỉ liệt kê tầng của chi nhánh được phép.
- **Kiểm chứng tại bước triển khai.** Build web và .NET đạt, 8 kiểm thử web đạt, .NET 531 đạt và 232 bỏ qua. Kiểm thử SQL riêng đạt về lọc tầng, hàng chờ và từ chối quyền nhân viên. Diff đạt.
- **Test tay.** Tìm một số phòng, chọn tầng và trạng thái, đổi trang và kiểm tra thời hạn. Chuyển sang Điều phối theo cặp tầng, kiểm tra nhóm trống, sau đó vào Lịch sử vệ sinh.

### 06 · Form giao việc chưa phân biệt rõ người chính và hỗ trợ

Giữ tự chọn chủ tầng trừ lúc cần chọn ca. Nêu chế độ ngay trên ô hỗ trợ 18 px và giải thích khả năng nhận việc cạnh ứng viên. Lọc theo cờ hỗ trợ của API.

- **Giả định và phạm vi.** Chỉ nêu tên người trong phạm vi ca và chế độ tầng đã chọn. API trả lý do của từng người bị loại tách khỏi danh sách có thể giao.
- **Kiểm chứng tại bước triển khai.** Build web, 8 kiểm thử web và diff đạt. Đã kiểm tra chọn chủ tầng, chuyển chế độ, loại người bận và làm mới.
- **Test tay.** Mở Tạo dọn phòng, chọn phòng, kiểm tra chủ tầng. Tích hỗ trợ, chọn người, đổi thời lượng, kiểm tra lý do và bỏ tích để về chủ tầng.

### 07 · Nút phân công bị khóa nhưng thiếu lý do tại chỗ

Đặt lý do khóa cạnh nút, dùng kết quả đánh giá của API và thông tin người nhận đang hoạt động. Hiển thị người mới trước khi gửi và đọc lại sau khi lưu.

- **Giả định và phạm vi.** Dùng ca và quyền hiện có, không tự tính lại giờ được giao. Khi xung đột, phải chọn lại người hỗ trợ.
- **Kiểm chứng tại bước triển khai.** Build web, 9 kiểm thử web và diff đạt. Mô phỏng 409, xác minh nút khóa, lý do quá hạn, tên mới và phiên bản khi gửi lại.
- **Test tay.** Mở Phân công lại, kiểm tra phòng và người hiện tại. Chọn hỗ trợ, kiểm tra nút khóa đến khi chọn người. Xác nhận, kiểm tra tên mới trong chi tiết.

### 08 · Công việc hỗ trợ khác tầng không nổi bật trong danh sách

Tra cờ hỗ trợ và ca được lưu trên từng phân công. Truy vấn theo nhóm việc đã được phép xem và hiển thị tầng chính cạnh phòng đích, kèm người giao, người nhận và trạng thái trong chi tiết.

- **Giả định và phạm vi.** Tên tầng lấy từ danh mục của chi nhánh. Nếu thiếu ca cũ thì hiển thị chưa rõ, tránh đoán theo lịch hôm nay.
- **Kiểm chứng tại bước triển khai.** Build web và .NET đạt, 7 kiểm thử web đạt, .NET 531 đạt và 232 bỏ qua. SQL kiểm tra hàng chờ và quyền 1/1 đạt. Diff đạt.
- **Test tay.** Giao một phòng cho nhân viên khác tầng. Đối chiếu nhãn, tầng và phòng ở cả hai tài khoản. Mở chi tiết, kiểm tra người giao và trạng thái sau phân công lại.

### 09 · Luồng làm lại sau kiểm tra không đạt khó theo dõi

Tách nhãn lượt dọn gốc đã kết thúc và lần làm lại. Giữ trạng thái quy trình của việc gốc. Nạp liên kết từ API related khi mở lịch sử, nêu lý do và cách chọn người trong form.

- **Giả định và phạm vi.** Lấy lần kiểm tra không đạt gần nhất trước mã việc làm lại theo thứ tự tạo của hệ thống. Chi tiết chỉ trả về 10 lần kiểm tra gần nhất. Quyền xem từng liên kết do API kiểm soát.
- **Kiểm chứng tại bước triển khai.** Build web, 11 kiểm thử web và diff đạt. Đã kiểm tra liên kết cá nhân và chọn đúng lý do khi có nhiều lần kiểm tra.
- **Test tay.** Chọn Không đạt và ghi lý do, tạo dọn lại, xem người dự kiến. Mở việc mới và lịch sử, mở Việc gốc và các lần làm lại, đối chiếu lý do và trạng thái.

### 10 · Kết thúc ca chưa nêu công việc đang chặn

Dùng một mẫu xác nhận cho lịch và nút kết ca. Truy vấn danh sách chặn bằng cùng điều kiện kiểm tra khi ghi, giới hạn theo tài khoản và chi nhánh. Gắn liên kết phòng và trạng thái bàn giao.

- **Giả định và phạm vi.** Thời điểm hiển thị là lúc đang xác nhận. Máy chủ quyết định thời gian ghi thực tế và kiểm tra lại điều kiện.
- **Kiểm chứng tại bước triển khai.** Build .NET và web đạt. 29 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL ca làm có phòng chặn đạt 1/1, diff đạt. Kiểm thử hồi quy phát hiện thiếu thông tin hoàn vật tư trong cùng lần kết ca. Đã khôi phục nội dung và chạy lại đạt.
- **Test tay.** Mở kết ca khi có phòng đang chờ bàn giao, bấm liên kết để mở phòng. Sau khi giám sát tiếp nhận, thử xác nhận từ lịch và từ nút kết ca. So sánh tên ca, giờ và việc hoàn vật tư.

### 11 · Gửi yêu cầu vật tư xong nhưng form vẫn giống chưa gửi

Thay form đã gửi bằng biên nhận từng nhóm. Truy vấn số và trạng thái thực của phiếu kể cả khi gửi lại cùng mã thao tác, dẫn tới chứng từ đồ vải liên kết. Nêu trường còn thiếu ngay trên nút gửi.

- **Giả định và phạm vi.** Giữ mã nhóm, khóa gửi và cơ chế thử lại hiện tại. Đóng hoặc mở phiếu sẽ tải lại lịch sử. Dữ liệu cũ thiếu số dùng mã định danh.
- **Kiểm chứng tại bước triển khai.** Build web và .NET đạt. 30 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL tạo biên nhận rồi duyệt, trừ tồn đúng một lần đạt 1/1. Diff đạt.
- **Test tay.** Chọn bộ đầu ca có đồ vải, thử để trống người nhận rồi chọn thủ kho. Nhấn gửi nhanh hai lần, kiểm tra chỉ một lần ghi và liên kết Xem phiếu cho từng nhóm.

### 12 · Giao diện hiển thị mã kỹ thuật thay vì tên dễ hiểu

Bổ sung tên người thao tác, mã vật tư và nhãn tiếng Việt cho trạng thái, bàn giao, lịch sử. Kết hợp tên với mã tra cứu và chỉ rõ dữ liệu thiếu.

- **Giả định và phạm vi.** Dùng tên hiện tại từ danh mục cho lịch sử khi có định danh, không suy đoán từ mã DEMO. Mã sự kiện chưa có bản dịch vẫn được giữ để tra cứu.
- **Kiểm chứng tại bước triển khai.** Build web và .NET đạt. 32 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL duyệt cấp đạt 1/1. Diff đạt.
- **Test tay.** Kiểm tra lịch sử bàn giao, người thực hiện và báo cáo vệ sinh. Mở chi tiết phiếu từ kho và yêu cầu nội bộ, đối chiếu tên vật tư với mã và đơn vị.

### 13 · Danh sách yêu cầu vật tư khó phân biệt từng phiếu

Gộp thông tin cho từng trang chứng từ từ người tạo, sự kiện gửi, ca ghi nhận và phòng. Dùng chung hiển thị trên hộp thư và tab vật tư, thêm lọc theo trạng thái và sắp xếp theo trạng thái hoặc thời gian chờ.

- **Giả định và phạm vi.** Ưu tiên phiếu chờ duyệt lâu nhất, không tự thêm mức ưu tiên. Phiếu cũ thiếu sự kiện dùng giờ tạo có ghi nhãn, thiếu liên kết ca thì bỏ tên ca.
- **Kiểm chứng tại bước triển khai.** Build web và .NET đạt. 33 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL xác minh tên, ca, thời điểm gửi, lọc chờ duyệt và thứ tự chờ trên phiếu mới đạt. Diff đạt.
- **Test tay.** Đăng nhập thủ kho và OM, mở Yêu cầu nội bộ, chọn Loại yêu cầu vật tư, lọc Chờ duyệt và sắp xếp chờ lâu nhất. Đối chiếu số, người, ca và phòng với chi tiết.

### 14 · Chỉ số vật tư trên dashboard chưa giải thích phạm vi

Đếm riêng chờ duyệt, đã duyệt chờ xuất và đã xuất một phần qua GET /api/v2/documents/material-counts. Dùng cùng truy vấn phân quyền với danh sách. Hiển thị chi nhánh, thời điểm và mở tab vật tư đúng trạng thái.

- **Giả định và phạm vi.** KPI đếm chứng từ được xem tại thời điểm tải. Danh sách có thể đổi khi một phiên khác xử lý phiếu. Giá trị 0 áp dụng khi truy vấn thành công và không có trạng thái đó.
- **Kiểm chứng tại bước triển khai.** Build .NET và web đạt, 29 kiểm thử web đạt. .NET 531 đạt và 233 bỏ qua. SQL đối chiếu cả ba KPI với tổng danh sách đã lọc đạt. Diff đạt.
- **Test tay.** Dùng thủ kho rồi OM, đối chiếu tên chi nhánh. Bấm từng KPI, so trạng thái lọc và tổng danh sách. Duyệt một phiếu đủ tồn rồi tải lại để đối chiếu số mới.

### 15 · Form đăng nhập trống thiếu lỗi hiển thị trong trang

Dùng lỗi tiếng Việt bên dưới từng ô đăng nhập, liên kết aria-describedby và focus trường trống đầu tiên. Dùng chung thông báo khi thông tin đăng nhập sai.

- **Giả định và phạm vi.** Tên chỉ có khoảng trắng xem là trống. Giữ nguyên nội dung mật khẩu và xác thực của màn đổi mật khẩu.
- **Kiểm chứng tại bước triển khai.** Build web, 14 kiểm thử giao diện và diff đạt. Đã thử gửi bằng Enter, chuyển focus, xóa lỗi theo ô, số lần gọi đăng nhập và lỗi 401 chung.
- **Test tay.** Bấm Đăng nhập khi trống. Kiểm tra focus, nhập tên rồi Enter. Nhập mật khẩu sai, kiểm tra thông báo chung.

### 16 · Ngày giờ và nhãn chưa nhất quán

Dùng chung dd/MM/yyyy và HH:mm, giữ giây cho nhật ký. Chuẩn hóa cách đọc thời điểm SQL không có độ lệch UTC, bảo toàn ngày lịch. Dùng mẫu nút xác nhận và hủy chung cho kiểm tra phòng.

- **Giả định và phạm vi.** Giữ múi giờ thiết bị ở các màn đang dùng giờ địa phương, dùng múi giờ chi nhánh khi điều phối có dữ liệu múi giờ. Giá trị ngày trao đổi API vẫn là ISO.
- **Kiểm chứng tại bước triển khai.** Build web, 41 kiểm thử và diff đạt, bao gồm chuyển ngày qua nửa đêm, giờ theo chi nhánh, giây và lịch cặp tầng. Đã xử lý lỗi TS5097 bằng cách dùng đường dẫn import chuẩn và đóng gói kiểm thử qua esbuild. Cập nhật kỳ vọng ngày 07/12 theo định dạng mới.
- **Test tay.** Đối chiếu ngày nhỏ hơn 10 trên lịch và lịch sử. So sánh thời gian dự kiến, giờ kết ca và nhật ký có giây. Kiểm tra nút lưu, hủy kiểm tra phòng.

### 17 · Tên chi nhánh biến mất khi menu thu gọn

Đặt tên và mã chi nhánh bên trên tiêu đề, tách khỏi bộ chọn sẵn có. Chủ khách sạn thấy đúng phạm vi giám sát, kể cả Tất cả chi nhánh.

- **Giả định và phạm vi.** Dùng chi nhánh của phiên hoặc phạm vi chủ khách sạn. Quản trị hệ thống toàn cục giữ quy tắc ẩn phạm vi chi nhánh như menu.
- **Kiểm chứng tại bước triển khai.** Build web, 17 kiểm thử và diff đạt. Kiểm tra giao diện thật với CSS ở 375 px, menu thu gọn và thay đổi phạm vi chủ khách sạn. Đã sửa thứ tự khởi tạo biến vai trò sau khi kiểm thử phát hiện lỗi hiển thị. Cấu hình kiểm thử xử lý ảnh nền tĩnh qua URL.
- **Test tay.** Thu gọn thanh trái rồi mở ở chiều rộng 375 px. Kiểm tra tên và mã. Với Chủ khách sạn, chuyển từ tất cả sang một chi nhánh và đối chiếu header.

## Hậu kiểm, giới hạn và rủi ro

- Đã sửa cách diễn giải thời gian đến mốc bàn giao, khóa thao tác trên việc vừa gửi kiểm tra, trả về đúng lượt làm lại và giải thích lý do bên cạnh từng người bị loại. Đã chạy lại nhóm 37 kiểm thử giao diện và các ca SQL tương ứng.
- Lần chạy web trước có 12 lỗi. Cập nhật bộ kiểm thử biên nhận, hộp xác nhận kết ca và phụ thuộc hiển thị tên. Nhóm 47 bài liên quan đạt. Bài lập lịch tiếng Việt từng đọc được ô Bộ phận còn mở ngay sau khi thêm dòng. Lần chạy toàn bộ sau đã đạt với mã lập lịch giữ nguyên. Vẫn có rủi ro lỗi theo thời điểm khi chạy lại.
- Kiểm thử trình duyệt mô phỏng phản hồi API. Chưa thực hiện đồng thời hai phiên trình duyệt kết nối máy chủ thật và SQL để đo thời gian đồng bộ thông báo, chưa xác minh toàn bộ lệnh ghi qua HTTP thật. Dữ liệu giao dịch đã kiểm chứng ở lớp dịch vụ trên SQL Server.
- Bộ .NET mặc định bỏ qua các bài cần môi trường riêng. Một kiểm thử frontend về xác thực phụ thuộc môi trường trình duyệt được chính bộ kiểm thử đánh dấu bỏ qua. Phạm vi đã chạy nêu trong bảng. Chưa xác minh trên thiết bị di động vật lý.
- Phiếu cũ thiếu sự kiện gửi dùng mốc tạo có nhãn. Dữ liệu thiếu người hoặc ca có thể chỉ hiện mã dự phòng. KPI và danh sách có thể lệch tạm thời nếu một phiên khác vừa xử lý phiếu.
- Không có quyết định nghiệp vụ đang chờ xác nhận. Các lựa chọn cần lưu ý gồm xuất đủ khi duyệt, trả về phiếu gốc khi kiểm tra lại, cách hiển thị ca và thời gian. Các điều kiện phân quyền và kiểm tra ở máy chủ vẫn áp dụng.

## Trước khi đưa lên production

1. Chạy thử hai phiên Thủ kho và hai phiên điều phối trên môi trường tích hợp, kiểm tra tranh chấp, quyền chi nhánh, thông báo và số dư kho.
2. Chạy các nhóm tích hợp cần môi trường riêng theo quy trình dự án. Kiểm tra lại độ ổn định của bài lập lịch và đối chiếu KPI trên dữ liệu gần với thực tế.
3. Rà soát đầy đủ các tệp mới cùng các tệp đã sửa trước khi lập bản phát hành. Việc triển khai cần quyết định riêng của nhóm.

## Danh sách tệp trong phạm vi

### Tạo mới · 11 tệp

- `TASKS.md`
- `TASK_DECISIONS.md`
- `TASK_PROGRESS.md`
- `TASK_REPORT.md`
- `frontend/src/compact/date-display.ts`
- `frontend/src/compact/material-metrics.tsx`
- `frontend/src/compact/material-request-decision.tsx`
- `frontend/src/compact/material-request-summary.tsx`
- `frontend/src/compact/shift-end-confirmation.tsx`
- `frontend/tests/compact-operations-ui.test.mjs`
- `tests/HotelOps.Compact.Tests/V3CleaningQueueTests.cs`

### Chỉnh sửa · 63 tệp

- `docs/ui/compact-ux.md`
- `frontend/src/compact/api.ts`
- `frontend/src/compact/app.tsx`
- `frontend/src/compact/attendance-summary.tsx`
- `frontend/src/compact/auth.tsx`
- `frontend/src/compact/cleaning-completion-report.tsx`
- `frontend/src/compact/cleaning-dispatch-board.tsx`
- `frontend/src/compact/cleaning-dispatch-fields.tsx`
- `frontend/src/compact/cleaning-dispatch.ts`
- `frontend/src/compact/cleaning-queue.tsx`
- `frontend/src/compact/documents.tsx`
- `frontend/src/compact/housekeeping-history.tsx`
- `frontend/src/compact/housekeeping-overview.tsx`
- `frontend/src/compact/housekeeping-personal.tsx`
- `frontend/src/compact/housekeeping-staff.tsx`
- `frontend/src/compact/housekeeping-workspace.css`
- `frontend/src/compact/insights.tsx`
- `frontend/src/compact/inventory-dashboard.tsx`
- `frontend/src/compact/inventory-documents.tsx`
- `frontend/src/compact/login-refresh.css`
- `frontend/src/compact/maintenance-personal.tsx`
- `frontend/src/compact/material-request-history.tsx`
- `frontend/src/compact/paper-inspection.tsx`
- `frontend/src/compact/personal-material-request.tsx`
- `frontend/src/compact/requests.tsx`
- `frontend/src/compact/room-allocation.tsx`
- `frontend/src/compact/scheduling-staff.tsx`
- `frontend/src/compact/shift-close.tsx`
- `frontend/src/compact/shift-reminders.ts`
- `frontend/src/compact/task-ux.css`
- `frontend/src/compact/ui.tsx`
- `frontend/src/compact/weekly-calendar.tsx`
- `frontend/src/compact/work.tsx`
- `frontend/src/compact/workday-assignment.tsx`
- `frontend/src/compact/workday.tsx`
- `frontend/tests/compact-hk15-materials.test.mjs`
- `frontend/tests/compact-housekeeping-dispatch.test.mjs`
- `frontend/tests/compact-material-inbox.test.mjs`
- `frontend/tests/compact-material-verification.test.mjs`
- `frontend/tests/compact-paper-inspection.mjs`
- `frontend/tests/compact-post-integration.test.mjs`
- `frontend/tests/compact-workday-floor-pairs.test.mjs`
- `frontend/tests/maintenance-photo-report.test.mjs`
- `src/HotelOps.Api/Compact/Contracts/HousekeepingDispatch.cs`
- `src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs`
- `src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs`
- `src/HotelOps.Api/Compact/Security/CleaningContinuationAccess.cs`
- `src/HotelOps.Api/Compact/Services/DocumentService.Inventory.cs`
- `src/HotelOps.Api/Compact/Services/DocumentService.MaterialHistory.cs`
- `src/HotelOps.Api/Compact/Services/DocumentService.PersonalFulfillment.cs`
- `src/HotelOps.Api/Compact/Services/DocumentService.cs`
- `src/HotelOps.Api/Compact/Services/NotificationService.cs`
- `src/HotelOps.Api/Compact/Services/RequestWorkflowService.MaterialCoordination.cs`
- `src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs`
- `src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs`
- `src/HotelOps.Api/Compact/Services/StaffSupplyService.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.Maintenance.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.MaterialFulfillment.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.cs`
- `src/HotelOps.Api/Compact/Services/WorkdayService.cs`
- `tests/HotelOps.Compact.Tests/V3PersonalIssueTests.cs`
- `tests/HotelOps.Compact.Tests/V3RoomSupplyAuthorizationTests.cs`

### Xóa · 0 tệp

Danh sách trên gồm mã, tài liệu và kiểm thử. Log chạy local và ảnh do kiểm thử tự sinh là dữ liệu kiểm chứng tạm thời.
