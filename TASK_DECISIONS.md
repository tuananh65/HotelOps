# Quyết định triển khai HotelOps

## Nguồn nhiệm vụ và phạm vi chung

- **Vấn đề và phương án.** Gốc dự án thiếu danh sách. Có thể dừng để hỏi hoặc dùng bản duy nhất ở `.github/workflows/TASKS.md`.
- **Lựa chọn và giả định.** Sao chép toàn bộ 17 mục lên gốc và thêm bảng trạng thái vì tên, thời điểm tạo và nội dung khớp yêu cầu. Bản nguồn được bảo toàn. Bốn tệp gốc là hồ sơ làm việc theo yêu cầu.
- **Rủi ro và phạm vi.** Các thay đổi có sẵn của luồng duyệt xuất kho là nền để kiểm tra hồi quy. Chỉ điều chỉnh giao diện và dữ liệu cần thiết theo từng mục, dùng quyền và kiểm tra nghiệp vụ hiện hành.
- **Kiểm chứng.** Kiểm tra thư mục gốc, tìm tệp trong dự án, đối chiếu kết quả độc lập của subagent và git status.

## 01 · Yêu cầu bàn giao khó được phát hiện

- **Phương án và lý do.** Thay vì mở từng việc để tìm đề nghị, dùng truy vấn sự kiện bàn giao hiện hành cho danh sách có phân quyền. Nút Tiếp nhận mở bước nhập lý do hiện có. Nhân viên nhận thông báo theo đúng sự kiện và có tải lại dự phòng mỗi 5 giây khi chờ.
- **Giả định, rủi ro và phạm vi.** Chỉ người gửi cũ được nhận thông báo khi mất quyền xem việc. Quyền đọc chi tiết và điều kiện kết ca vẫn do máy chủ kiểm tra.
- **Kiểm chứng mục 01.** Build .NET và web đạt. 531 test .NET đạt, 231 bỏ qua. Hai kiểm thử trình duyệt với API giả lập đạt. Đã soát diff. Chưa chạy hai phiên thật.

## 02 · Kết quả kiểm tra phòng mặc định là Đạt

- **Phương án và lý do.** Dùng lựa chọn trống mỗi lần mở và chặn gửi cả trong hàm lưu để tránh ghi Đạt mặc định. Hiện phòng và kết quả cạnh nút lưu.
- **Giả định, rủi ro và phạm vi.** Dùng mã phòng từ chi tiết, dự phòng bằng tiêu đề. Giữ quyền xử lý lỗi và yêu cầu ghi chú có nội dung khi Không đạt.
- **Kiểm chứng mục 02.** Build web và 3 kiểm thử giao diện đạt. Đã đối chiếu điều kiện API và diff.

## 03 · Thiếu thông tin khi chọn nhân viên hỗ trợ

- **Phương án và lý do.** Dùng cặp tầng, việc hiện tại, việc kế và phút dự phòng do API cung cấp thay cho truy vấn thêm từng nhân viên. Chỉ mở bộ chọn ngoài tầng sau khi bật hỗ trợ.
- **Giả định, rủi ro và phạm vi.** Số việc dựa trên hai vị trí hợp lệ trong DispatchEvaluator. Người bị loại chỉ có thống kê nguyên nhân, nên hiển thị lý do tổng hợp bên cạnh danh sách.
- **Kiểm chứng mục 03.** Build web, 3 kiểm thử điều phối và kiểm tra diff đạt.

## 04 · Form phân công cũ báo lỗi nhưng cập nhật chưa đầy đủ

- **Phương án và lý do.** Giữ hộp thoại khi bị từ chối do xung đột. Tải lại phiên bản phòng, chi tiết, ứng viên và danh sách qua cùng lần làm mới, đưa người dùng về bước chọn phòng khi tạo. Phân biệt người nhận trước.
- **Giả định, rủi ro và phạm vi.** Phiên cũ phải chọn lại thay cho tự gửi lại. Chỉ xử lý lỗi tranh chấp khi ghi phân công.
- **Kiểm chứng mục 04.** Build web, 7 kiểm thử và diff đạt. Đã mô phỏng lỗi 409, kiểm tra một thông báo và hai phiên bản phòng khác nhau khi gửi lại.

## 05 · Trang giám sát dài và lặp thông tin phòng

- **Phương án và lý do.** Đặt bảng phòng làm mặc định và cho mở điều phối theo cặp tầng ở chế độ riêng để tránh lặp phòng. Dùng bộ lọc tầng trên máy chủ trước phân trang, kết hợp tìm phòng, trạng thái và nhãn quá hạn.
- **Giả định, rủi ro và phạm vi.** Dựa vào điều kiện chỉ lấy việc đang mở, quy tắc một lần dọn hiện tại và lịch sử vệ sinh riêng. Chỉ liệt kê tầng của chi nhánh được phép.
- **Kiểm chứng mục 05.** Build web và .NET đạt, 8 kiểm thử web đạt, .NET 531 đạt và 232 bỏ qua. Kiểm thử SQL riêng đạt về lọc tầng, hàng chờ và từ chối quyền nhân viên. Diff đạt.

## 06 · Form giao việc chưa phân biệt rõ người chính và hỗ trợ

- **Phương án và lý do.** Giữ tự chọn chủ tầng trừ lúc cần chọn ca. Nêu chế độ ngay trên ô hỗ trợ 18 px và giải thích khả năng nhận việc cạnh ứng viên. Lọc theo cờ hỗ trợ của API.
- **Giả định, rủi ro và phạm vi.** Bấm Hỗ trợ trên bảng là lựa chọn chủ động. API chỉ cung cấp lý do tổng hợp cho những người bị lọc từ máy chủ, nên không gán lý do đó cho cá nhân.
- **Kiểm chứng mục 06.** Build web, 8 kiểm thử web và diff đạt. Đã kiểm tra chọn chủ tầng, chuyển chế độ, loại người bận và làm mới.

## 07 · Nút phân công bị khóa nhưng thiếu lý do tại chỗ

- **Phương án và lý do.** Đặt lý do khóa cạnh nút, dùng kết quả đánh giá của API và thông tin người nhận đang hoạt động. Hiển thị người mới trước khi gửi và đọc lại sau khi lưu.
- **Giả định, rủi ro và phạm vi.** Dùng ca và quyền hiện có, không tự tính lại giờ được giao. Khi xung đột, phải chọn lại người hỗ trợ.
- **Kiểm chứng mục 07.** Build web, 9 kiểm thử web và diff đạt. Mô phỏng 409, xác minh nút khóa, lý do quá hạn, tên mới và phiên bản khi gửi lại.

## 08 · Công việc hỗ trợ khác tầng không nổi bật trong danh sách

- **Phương án và lý do.** Tra cờ hỗ trợ và ca được lưu trên từng phân công. Truy vấn theo nhóm việc đã được phép xem và hiển thị tầng chính cạnh phòng đích, kèm người giao, người nhận và trạng thái trong chi tiết.
- **Giả định, rủi ro và phạm vi.** Tên tầng lấy từ danh mục của chi nhánh. Nếu thiếu ca cũ thì hiển thị chưa rõ, tránh đoán theo lịch hôm nay.
- **Kiểm chứng mục 08.** Build web và .NET đạt, 7 kiểm thử web đạt, .NET 531 đạt và 232 bỏ qua. SQL kiểm tra hàng chờ và quyền 1/1 đạt. Diff đạt.

## 09 · Luồng làm lại sau kiểm tra không đạt khó theo dõi

- **Phương án và lý do.** Tách nhãn lượt dọn gốc đã kết thúc và lần làm lại. Giữ trạng thái quy trình của việc gốc. Nạp liên kết từ API related khi mở lịch sử, nêu lý do và cách chọn người trong form.
- **Giả định, rủi ro và phạm vi.** Lấy lần kiểm tra không đạt gần nhất trước mã việc làm lại theo thứ tự tạo của hệ thống. Chi tiết chỉ trả về 10 lần kiểm tra gần nhất. Quyền xem từng liên kết do API kiểm soát.
- **Kiểm chứng mục 09.** Build web, 11 kiểm thử web và diff đạt. Đã kiểm tra liên kết cá nhân và chọn đúng lý do khi có nhiều lần kiểm tra.

## 10 · Kết thúc ca chưa nêu công việc đang chặn

- **Phương án và lý do.** Dùng một mẫu xác nhận cho lịch và nút kết ca. Truy vấn danh sách chặn bằng cùng điều kiện kiểm tra khi ghi, giới hạn theo tài khoản và chi nhánh. Gắn liên kết phòng và trạng thái bàn giao.
- **Giả định, rủi ro và phạm vi.** Thời điểm hiển thị là lúc đang xác nhận. Máy chủ quyết định thời gian ghi thực tế và kiểm tra lại điều kiện.
- **Kiểm chứng mục 10.** Build .NET và web đạt. 29 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL ca làm có phòng chặn đạt 1/1, diff đạt.

## 11 · Gửi yêu cầu vật tư xong nhưng form vẫn giống chưa gửi

- **Phương án và lý do.** Thay form đã gửi bằng biên nhận từng nhóm. Truy vấn số và trạng thái thực của phiếu kể cả khi gửi lại cùng mã thao tác, dẫn tới chứng từ đồ vải liên kết. Nêu trường còn thiếu ngay trên nút gửi.
- **Giả định, rủi ro và phạm vi.** Giữ mã nhóm, khóa gửi và cơ chế thử lại hiện tại. Đóng hoặc mở phiếu sẽ tải lại lịch sử. Dữ liệu cũ thiếu số dùng mã định danh.
- **Kiểm chứng mục 11.** Build web và .NET đạt. 30 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL tạo biên nhận rồi duyệt, trừ tồn đúng một lần đạt 1/1. Diff đạt.

## 12 · Giao diện hiển thị mã kỹ thuật thay vì tên dễ hiểu

- **Phương án và lý do.** Bổ sung tên người thao tác, mã vật tư và nhãn tiếng Việt cho trạng thái, bàn giao, lịch sử. Kết hợp tên với mã tra cứu và chỉ rõ dữ liệu thiếu.
- **Giả định, rủi ro và phạm vi.** Dùng tên hiện tại từ danh mục cho lịch sử khi có định danh, không suy đoán từ mã DEMO. Mã sự kiện chưa có bản dịch vẫn được giữ để tra cứu.
- **Kiểm chứng mục 12.** Build web và .NET đạt. 32 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL duyệt cấp đạt 1/1. Diff đạt.

## 13 · Danh sách yêu cầu vật tư khó phân biệt từng phiếu

- **Phương án và lý do.** Gộp thông tin cho từng trang chứng từ từ người tạo, sự kiện gửi, ca ghi nhận và phòng. Dùng chung hiển thị trên hộp thư và tab vật tư, thêm lọc theo trạng thái và sắp xếp theo trạng thái hoặc thời gian chờ.
- **Giả định, rủi ro và phạm vi.** Ưu tiên phiếu chờ duyệt lâu nhất, không tự thêm mức ưu tiên. Phiếu cũ thiếu sự kiện dùng giờ tạo có ghi nhãn, thiếu liên kết ca thì bỏ tên ca.
- **Kiểm chứng mục 13.** Build web và .NET đạt. 33 kiểm thử web đạt, .NET 531 đạt và 233 bỏ qua. SQL xác minh tên, ca, thời điểm gửi, lọc chờ duyệt và thứ tự chờ trên phiếu mới đạt. Diff đạt.

## 14 · Chỉ số vật tư trên dashboard chưa giải thích phạm vi

- **Phương án và lý do.** Đếm riêng chờ duyệt, đã duyệt chờ xuất và đã xuất một phần qua GET /api/v2/documents/material-counts. Dùng cùng truy vấn phân quyền với danh sách. Hiển thị chi nhánh, thời điểm và mở tab vật tư đúng trạng thái.
- **Giả định, rủi ro và phạm vi.** KPI đếm chứng từ được xem tại thời điểm tải. Danh sách có thể đổi khi một phiên khác xử lý phiếu. Giá trị 0 áp dụng khi truy vấn thành công và không có trạng thái đó.
- **Kiểm chứng mục 14.** Build .NET và web đạt, 29 kiểm thử web đạt. .NET 531 đạt và 233 bỏ qua. SQL đối chiếu cả ba KPI với tổng danh sách đã lọc đạt. Diff đạt.

## 15 · Form đăng nhập trống thiếu lỗi hiển thị trong trang

- **Phương án và lý do.** Dùng lỗi tiếng Việt bên dưới từng ô đăng nhập, liên kết aria-describedby và focus trường trống đầu tiên. Dùng chung thông báo khi thông tin đăng nhập sai.
- **Giả định, rủi ro và phạm vi.** Tên chỉ có khoảng trắng xem là trống. Giữ nguyên nội dung mật khẩu và xác thực của màn đổi mật khẩu.
- **Kiểm chứng mục 15.** Build web, 14 kiểm thử giao diện và diff đạt. Đã thử gửi bằng Enter, chuyển focus, xóa lỗi theo ô, số lần gọi đăng nhập và lỗi 401 chung.

## 16 · Ngày giờ và nhãn chưa nhất quán

- **Phương án và lý do.** Dùng chung dd/MM/yyyy và HH:mm, giữ giây cho nhật ký. Chuẩn hóa cách đọc thời điểm SQL không có độ lệch UTC, bảo toàn ngày lịch. Dùng mẫu nút xác nhận và hủy chung cho kiểm tra phòng.
- **Giả định, rủi ro và phạm vi.** Giữ múi giờ thiết bị ở các màn đang dùng giờ địa phương, dùng múi giờ chi nhánh khi điều phối có dữ liệu múi giờ. Giá trị ngày trao đổi API vẫn là ISO.
- **Kiểm chứng mục 16.** Build web, 41 kiểm thử và diff đạt, bao gồm chuyển ngày qua nửa đêm, giờ theo chi nhánh, giây và lịch cặp tầng.

## 17 · Tên chi nhánh biến mất khi menu thu gọn

- **Phương án và lý do.** Đặt tên và mã chi nhánh bên trên tiêu đề, tách khỏi bộ chọn sẵn có. Chủ khách sạn thấy đúng phạm vi giám sát, kể cả Tất cả chi nhánh.
- **Giả định, rủi ro và phạm vi.** Dùng chi nhánh của phiên hoặc phạm vi chủ khách sạn. Quản trị hệ thống toàn cục giữ quy tắc ẩn phạm vi chi nhánh như menu.
- **Kiểm chứng mục 17.** Build web, 17 kiểm thử và diff đạt. Kiểm tra giao diện thật với CSS ở 375 px, menu thu gọn và thay đổi phạm vi chủ khách sạn.

## Hậu kiểm và quyết định cuối cùng cho mục 03–09

- **03, 06** — Có thể giữ thống kê chung hoặc bổ sung người bị loại. Chọn bổ sung danh sách riêng để hiện lý do ngay cạnh tên, giữ mảng người được giao chỉ gồm ứng viên hợp lệ. Chỉ lấy nhân viên đã qua kiểm tra chi nhánh, ca, quyền, cặp tầng và chế độ của giám sát. Dùng khoảng từ lúc bắt đầu dự kiến đến trước giờ hết ca 10 phút theo bộ tính hiện tại. SQL kiểm tra người bị loại chỉ xuất hiện một lần, nhân viên thường bị từ chối truy vấn. Kiểm thử giao diện xác nhận lý do, thời gian và không chọn được người bị loại.
- **04, 07** — Có thể đóng ngay hộp thoại hoặc đọc lại trạng thái và giữ tại chỗ. Chọn đọc lại để người dùng thấy thay đổi và tiếp tục nếu còn hợp lệ. Khóa cả gửi bằng phím và chuột khi việc đã chuyển trạng thái. Kiểm thử mô phỏng hai loại xung đột đều đạt, chưa kiểm chứng hai phiên thật.
- **05, 08, 09** — So với chỉ ẩn dòng trùng trên web, lấy lượt hoạt động mới nhất theo phòng phía máy chủ giúp khớp bộ đếm, phân trang, hạn và người nhận. Dùng thứ tự WorkId theo quy trình tạo lượt, cùng phòng và vòng dọn. Giai đoạn chờ kiểm tra lại vẫn mở việc gốc. SQL đã thử cả hai giai đoạn, bộ lọc và quyền xem.
- **10–12** — Giữ trải nghiệm biên nhận và hộp xác nhận kết ca chung. Cập nhật các kiểm thử phụ thuộc câu chữ, sự kiện đóng và hàm hiển thị tên. Kiểm tra cả lần mở mới, mã phiếu và nội dung ghi lại khi thử gửi lại. 47 kiểm thử liên quan đạt.

## Đối chiếu phương án theo từng vấn đề

Các mục cùng số ở trên ghi rủi ro và kết quả kiểm chứng. Các quyết định hậu kiểm thay thế nhận định ban đầu về thời gian và dữ liệu người bị loại.

| Mục | Phương án đã cân nhắc | Lựa chọn cuối cùng |
|---|---|---|
| 01 | Hiển thị sự kiện trên tổng quan hoặc chỉ trong từng chi tiết. | Thay vì mở từng việc để tìm đề nghị, dùng truy vấn sự kiện bàn giao hiện hành cho danh sách có phân quyền. Nút Tiếp nhận mở bước nhập lý do hiện có. Nhân viên nhận thông báo theo đúng sự kiện và có tải lại dự phòng mỗi 5 giây khi chờ. |
| 02 | Tự chọn Đạt rồi hỏi lại hoặc buộc chọn chủ động. | Dùng lựa chọn trống mỗi lần mở và chặn gửi cả trong hàm lưu để tránh ghi Đạt mặc định. Hiện phòng và kết quả cạnh nút lưu. |
| 03 | Tận dụng dữ liệu điều phối hoặc truy vấn từng người. | Hiển thị cặp tầng, ca, số việc chưa hoàn thành và số phút từ lúc bắt đầu dự kiến đến mốc bàn giao. Chỉ mở danh sách nhân viên ngoài tầng khi bật hỗ trợ. |
| 04 | Đóng hộp thoại sau tranh chấp hoặc giữ lại và tải dữ liệu mới. | Giữ hộp thoại khi bị từ chối do xung đột. Tải lại phiên bản phòng, chi tiết, ứng viên và danh sách qua cùng lần làm mới, đưa người dùng về bước chọn phòng khi tạo. Phân biệt người nhận trước. Nếu việc đã chuyển sang chờ kiểm tra, khóa phân công và dừng tải ứng viên. |
| 05 | Gộp dòng trên từng trang hoặc chọn lượt hiện tại trước khi lọc ở máy chủ. | Đặt bảng phòng làm mặc định và cho mở điều phối theo cặp tầng ở chế độ riêng để tránh lặp phòng. Dùng bộ lọc tầng trên máy chủ trước phân trang, kết hợp tìm phòng, trạng thái và nhãn quá hạn. Chọn lượt dọn lại chưa gửi kiểm tra trước khi đếm và phân trang. Khi chờ kiểm tra lại, mở việc gốc. |
| 06 | Chỉ đếm người bị loại hoặc nêu lý do cạnh tên trong ca. | Giữ tự chọn chủ tầng trừ lúc cần chọn ca. Nêu chế độ ngay trên ô hỗ trợ 18 px và giải thích khả năng nhận việc cạnh ứng viên. Lọc theo cờ hỗ trợ của API. |
| 07 | Chỉ báo lỗi khi gửi hoặc nêu điều kiện thiếu cạnh nút. | Đặt lý do khóa cạnh nút, dùng kết quả đánh giá của API và thông tin người nhận đang hoạt động. Hiển thị người mới trước khi gửi và đọc lại sau khi lưu. |
| 08 | Dựa trên lịch mới nhất hoặc ca gắn với lần phân công. | Tra cờ hỗ trợ và ca được lưu trên từng phân công. Truy vấn theo nhóm việc đã được phép xem và hiển thị tầng chính cạnh phòng đích, kèm người giao, người nhận và trạng thái trong chi tiết. |
| 09 | Gộp các lượt hoặc liên kết chúng trong lịch sử. | Tách nhãn lượt dọn gốc đã kết thúc và lần làm lại. Giữ trạng thái quy trình của việc gốc. Nạp liên kết từ API related khi mở lịch sử, nêu lý do và cách chọn người trong form. |
| 10 | Thông báo chặn chung hoặc liệt kê việc đang chặn. | Dùng một mẫu xác nhận cho lịch và nút kết ca. Truy vấn danh sách chặn bằng cùng điều kiện kiểm tra khi ghi, giới hạn theo tài khoản và chi nhánh. Gắn liên kết phòng và trạng thái bàn giao. |
| 11 | Đóng ngay hoặc chuyển sang biên nhận từng nhóm. | Thay form đã gửi bằng biên nhận từng nhóm. Truy vấn số và trạng thái thực của phiếu kể cả khi gửi lại cùng mã thao tác, dẫn tới chứng từ đồ vải liên kết. Nêu trường còn thiếu ngay trên nút gửi. |
| 12 | Chỉ hiện mã hoặc kèm tên và nhãn khi thiếu dữ liệu. | Bổ sung tên người thao tác, mã vật tư và nhãn tiếng Việt cho trạng thái, bàn giao, lịch sử. Kết hợp tên với mã tra cứu và chỉ rõ dữ liệu thiếu. |
| 13 | Sắp xếp theo ngày tạo hoặc sự kiện gửi phiếu. | Gộp thông tin cho từng trang chứng từ từ người tạo, sự kiện gửi, ca ghi nhận và phòng. Dùng chung hiển thị trên hộp thư và tab vật tư, thêm lọc theo trạng thái và sắp xếp theo trạng thái hoặc thời gian chờ. |
| 14 | Đếm trên một trang hoặc trên toàn bộ phạm vi được phép. | Đếm riêng chờ duyệt, đã duyệt chờ xuất và đã xuất một phần qua GET /api/v2/documents/material-counts. Dùng cùng truy vấn phân quyền với danh sách. Hiển thị chi nhánh, thời điểm và mở tab vật tư đúng trạng thái. |
| 15 | Dùng tooltip trình duyệt hoặc lỗi cố định dưới từng ô. | Dùng lỗi tiếng Việt bên dưới từng ô đăng nhập, liên kết aria-describedby và focus trường trống đầu tiên. Dùng chung thông báo khi thông tin đăng nhập sai. |
| 16 | Định dạng riêng hoặc dùng chung bộ hiển thị. | Dùng chung dd/MM/yyyy và HH:mm, giữ giây cho nhật ký. Chuẩn hóa cách đọc thời điểm SQL không có độ lệch UTC, bảo toàn ngày lịch. Dùng mẫu nút xác nhận và hủy chung cho kiểm tra phòng. |
| 17 | Chỉ để ở menu hoặc giữ chi nhánh trên header. | Đặt tên và mã chi nhánh bên trên tiêu đề, tách khỏi bộ chọn sẵn có. Chủ khách sạn thấy đúng phạm vi giám sát, kể cả Tất cả chi nhánh. |

## Nền dữ liệu và phiếu của Thủ kho

- Giữ nhánh tính năng hiện tại, dùng mốc main đã lấy về. Chọn bản SQL cục bộ tạo từ FinalDB_1.sql và kiểm thử có hoàn tác trên bản sao đã sao lưu để bảo toàn dữ liệu vận hành.
- Có thể gọi duyệt và xuất bằng hai yêu cầu riêng hoặc thực hiện trong một giao dịch. Chọn giao dịch chung để tránh phiếu đã duyệt nhưng kho chưa xuất. Nếu thiếu bất kỳ dòng nào, phiếu tiếp tục chờ duyệt. Từ chối cần lý do. Chỉ cho thao tác theo quyền do API tính và kiểm tra lại khi ghi.
- Đã kiểm tra ghi lặp, thiếu hàng, phạm vi truy cập, biên nhận, cấp cho phòng và KPI trên bản sao SQL. Cần lưu ý tài khoản chỉ có quyền duyệt có thể từ chối nhưng thiếu quyền thực hiện lệnh duyệt kèm xuất.
- Kiểm thử riêng trên bản web build dùng mẫu quyền đang trong ca và quyền ghi kết quả, trả đúng chi tiết làm lại và kiểm tra nút lưu. Khi Đạt, backend xử lý lỗi còn mở theo quyền. Bộ kiểm thử dùng kết quả và ghi chú đúng hợp đồng hiện tại.
- Lần chạy toàn web cuối đạt. Bài lập lịch có lúc đọc trạng thái trước khi giao diện cập nhật. Giữ mã màn lập lịch và bài kiểm thử đó theo phạm vi hiện hành.
