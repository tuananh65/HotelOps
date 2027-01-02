# Quy ước UX giao diện HotelOps compact

## Lễ tân báo sự cố và chuyển phòng — 30/12/2026

- Trên màn **Tình trạng phòng**, lễ tân bấm **Báo sự cố** thì hộp thoại báo cáo và chi tiết sự cố mở ngay tại màn phòng, không chuyển sang màn **Sự cố phòng**.
- Với lễ tân, chi tiết sự cố hiển thị **Nội dung báo cáo** ngay dưới trạng thái và bỏ khung chờ xử lý cùng nút **Kiểm tra lại**. Vai trò xử lý sự cố vẫn thấy khung này.
- Khi phòng đang có khách và sự cố chưa đóng, lễ tân trong ca có quyền chuyển phòng thấy nút **Chuyển phòng** ở cuối. Danh sách chỉ gồm phòng cùng hạng đang sẵn sàng. Lý do chuyển được ghi tự động theo tên sự cố.
- Phiếu của lễ tân có ba loại. **Sự cố tài sản** liệt kê **Đồ dùng phòng dự phòng** của chi nhánh và chuyển đến giám sát buồng phòng. **Sự cố kỹ thuật** liệt kê tài sản trong phòng và chuyển đến trưởng đội bảo trì. **Sự cố khác** cần mô tả và chuyển đến giám sát buồng phòng. Cả ba loại đều chặn phòng và không trừ tồn kho.
- Phiếu của lễ tân không có hai nút nhóm đồ vật và các dòng hướng dẫn. Phiếu của nhân viên và giám sát buồng phòng giữ nguyên loại báo cáo và nhóm đồ vật.
- Phiếu báo cáo sự cố không còn ô **Yêu cầu xử lý khẩn cấp**.

## Giám sát buồng phòng xử lý sự cố — 31/12/2026

- Giám sát buồng phòng có một trang **Sự cố phòng** (`#room-issues`), thay cho **Yêu cầu nội bộ** và trang thẻ sự cố cũ. Trang dùng chung bảng, tab, ô tìm kiếm, cỡ chữ và màu với **Công việc bảo trì**, không có **Xem đơn**, **Tạo đơn**, **Duyệt đơn** và bộ lọc nhóm đơn. Hai trang dùng popup cùng kích thước.
- Menu của trưởng đội bảo trì không còn **Yêu cầu nội bộ**. Với cả hai vai trò, `#requests` không tham số chuyển về trang sự cố của vai trò đó; liên kết tới một phiếu cụ thể vẫn mở được.
- Thông báo của giám sát buồng phòng về sự cố, việc sửa chữa hoặc kiểm tra lại thuộc sự cố đều mở phiếu sự cố trong **Sự cố phòng**.
- Báo cáo **Sự cố tài sản** của lễ tân bắt buộc chọn **Mức độ sự cố**, giống **Sự cố kỹ thuật**.
- Với sự cố tài sản hoặc sự cố khác không gắn tài sản cố định, giám sát giao một nhân viên dọn phòng đang trong ca. Hạn xử lý mặc định 30 phút sau báo cáo. Giám sát có thể đổi người. Popup này không có nút chuyển bảo trì và từ chối báo cáo.
- Nhân viên thấy **Sự cố được giao** trong trang dọn phòng và bấm **Báo đã khắc phục xong**. Giám sát chọn **Đạt — đóng sự cố** để mở lại phòng khi đủ điều kiện, hoặc **Chưa đạt — khắc phục lại** kèm lý do. Người khắc phục không tự nghiệm thu.
- Chi tiết sự cố hiện dòng **Người báo cáo sự cố**, tên và bộ phận người báo cáo ở góc phải, đối xứng với trạng thái. Lễ tân không thấy phần này.
- Tên sự cố chỉ ghi loại và đồ vật; số lượng nằm trong **Nội dung báo cáo**.

## Danh sách sự cố của trưởng đội bảo trì — 30/12/2026

- Các cột theo thứ tự: **Sự cố**, **Phòng**, **Trạng thái**, **Mức độ**, **Thời gian phát sinh**, **Thời gian hoàn thành**, **Thao tác**. Tên sự cố không lặp số phòng.
- **Mức độ** lấy từ phiếu báo cáo và có màu theo mức: Nhẹ xanh lá, Trung bình vàng, Nặng cam, Nghiêm trọng đỏ.
- **Thời gian phát sinh** là lúc gửi báo cáo. **Thời gian hoàn thành** hiện hạn xử lý kèm chữ **Dự kiến** sau khi giao sửa chữa, rồi đổi thành thời gian thực tế khi hoàn thành. Ô chưa có dữ liệu hiện dấu gạch.
- Dưới tên sự cố không có mức ưu tiên và hạn xử lý. Công việc bảo trì độc lập vẫn ghi thợ phụ trách.
- Phiếu tiếp nhận hiện **Nội dung báo cáo** ngay dưới trạng thái và không có ô **Mức ưu tiên**; mức ưu tiên lấy theo mức độ đã báo. **Hạn xử lý** điền sẵn 30 phút sau lúc báo cáo; nếu mốc đó đã qua thì lấy 30 phút sau hiện tại. Trưởng đội vẫn sửa được hạn.
- Phiếu chưa phân công mở biểu mẫu **Tiếp nhận và phân công sửa chữa**. Giao xong, popup chuyển ngay sang công việc sửa chữa với trạng thái, **Nhân viên**, hạn và thiết bị. **Tiếp nhận** hoặc **Xem chi tiết** trên phiếu đã giao cũng mở popup này, cho tới khi thợ báo kết quả.
- Ô tìm kiếm nằm cùng hàng với các tab. Màn này không có nút **Đặt lại** và **Tải lại**. Sự cố chờ tiếp nhận có nút **Tiếp nhận**.
- Quyết định 31/12/2026: khi kỹ thuật viên đã báo cáo, trưởng đội luôn đọc kết quả trên popup sự cố phòng, kể cả khi mở từ thông báo hoặc liên kết tới việc sửa chữa. Việc đang sửa vẫn mở popup công việc.
- Khung **Báo cáo sửa chữa** có kỹ thuật viên, thời gian hoàn thành, kết quả sửa chữa, vật tư đã dùng và ảnh minh chứng ở cuối. Báo cáo vẫn xem được sau khi trưởng đội xác nhận. Popup của trưởng đội không có mục **Công việc bảo trì**; đề xuất thay mới thiết bị vẫn hiện khi không thể sửa.
- Một báo cáo chọn nhiều tài sản hỏng tạo một phiếu duy nhất tên **Sự cố kỹ thuật**; nhiều đồ dùng phòng dự phòng cũng gộp một phiếu (**Sự cố tài sản** khi báo thiếu). Tiêu đề và ảnh nhập trong biểu mẫu dùng chung cho cả phiếu. Popup ghi tên các đồ vật ở **Đồ vật gặp sự cố**. Tài sản thiếu và vật tư tái sử dụng vẫn tạo phiếu riêng vì phải xác minh, hạch toán từng món.
- Khi phiếu có nhiều đồ vật, kỹ thuật viên chọn **Không thể sửa** phải đánh dấu đồ vật nào không sửa được. Chỉ những món đó vào đề xuất thay mới.
- Popup việc của kỹ thuật viên không có mục **Đề xuất thay mới thiết bị**; nội dung kết thúc ở ảnh minh chứng.
- Popup việc đã xong của kỹ thuật viên chỉ hiện ảnh của lần gửi báo cáo, không có chú thích dưới ảnh. Ảnh tải lên nhưng chưa gửi không hiện.
- Bảng **Công việc sửa chữa** và **Lịch sử sửa chữa** của kỹ thuật viên có cột **Phòng** và **Mức độ** riêng, cùng màu với trang sự cố. Tên công việc không ghi số phòng và không có dòng phụ về phòng, thiết bị.
- Trưởng đội bảo trì không còn trang **Tài sản & Thiết bị**; `#assets` chuyển về **Công việc bảo trì**.

## Lịch, tài sản và email tài khoản — 27/12/2026

- Lịch phân ca hiển thị mỗi ngày lễ một lần, kể cả tuần giao năm. Cảnh báo vượt giờ hiển thị ngày và khoảng tuần theo dạng ngày/tháng/năm.
- Tên ca đang dùng phải duy nhất trong một chi nhánh. Với ca cũ trùng tên, lịch phân công và hủy ca kèm khung giờ để phân biệt. Quản lý có thể đổi tên trong **Cấu hình ca**.
- Mục **Cặp tầng phụ trách** trong hộp thoại **Chi tiết ca làm việc** chỉ hiện với ca nhân viên buồng phòng. Lịch phân công bảo trì vẫn hiển thị tầng để điều phối thợ.
- Bảng **Loại tài sản** chỉ hiện cột **Thao tác** khi người xem có quyền thao tác. Trong phiếu cấp vật tư nhiều phòng, bấm ô tích hoặc nhãn phòng để chọn.
- Email thiết lập mật khẩu và mật khẩu tạm hiển thị ngày, giờ hết hạn theo giờ Việt Nam. Thời hạn hiệu lực được tính từ thời điểm tạo trên máy chủ.

## Kho, buồng phòng và bảo trì — 27/12/2026

- Phiếu hoàn trả hiển thị tên ca và ngày làm việc. Cấu hình vật tư hiển thị họ tên người cập nhật. Hạn dùng hiển thị theo ngày/tháng/năm. Khi nhận thiếu, nhập lý do cho từng dòng thiếu, kể cả dòng nhận 0.
- Sau khi kết ca, **Vật tư của tôi** vẫn hiển thị số dư chờ thủ kho kiểm đếm ở chế độ chỉ đọc. Hộp thoại yêu cầu vật tư giải thích điều kiện về ca. Checklist đồ vải dùng hai mục **Thay** và **Thu hỏng**.
- Giám sát buồng phòng đang trực, đủ quyền xử lý và trực tiếp báo hỏng khi kiểm tra phòng sẽ chuyển sự cố sang bảo trì ngay khi gửi. Đồ dùng dự phòng chưa ghi nhận trong phòng vẫn cần xác minh. Báo mất tài sản và ghi giảm đồ cũ cần người xác minh độc lập. Kho tiếp nhận yêu cầu thay đồ tái sử dụng theo quy trình riêng.
- Với việc bảo trì tạo tay chưa giao, trưởng đội chọn **Giao thợ** trên dòng việc rồi chọn người đủ điều kiện trong ca. Thợ chọn **Nhận việc** để bắt đầu. Việc đã xong hiển thị người thực hiện. Báo cáo sửa chữa chỉ hiển thị các phần liên quan đến sửa chữa.
- Yêu cầu vật tư công việc hiển thị tên đơn, vật tư, đơn vị và số lượng từng dòng. Trong lúc chờ duyệt, phần còn thiếu tính theo lượng yêu cầu. Sau duyệt, phần còn được cấp tính theo lượng duyệt và giao dịch kho.
- Trưởng đội mở sự cố từ **Tổng quan bảo trì** theo quyền xem sự cố tại chi nhánh, kể cả khi sự cố đang chờ giám sát buồng phòng xác nhận. Popup chỉ tải quy trình yêu cầu khi API xác nhận quyền đọc. Lịch sử hiển thị theo quyền quản lý vận hành.

## Lịch làm việc của quản lý vận hành — 24/12/2026

- Khi ca buồng phòng tiếp theo tại cùng chi nhánh đến giờ, hệ thống kiểm tra từng nhân viên. Nếu ca cũ đã hết giờ, công việc đã hoàn tất hoặc bàn giao và vật tư đã đối soát, hệ thống kết thúc ca cũ theo giờ kết thúc trên lịch rồi mở ca mới tại thời điểm đồng bộ. Chỉ hết giờ mà chưa có ca mới thì nhân viên vẫn chủ động kết ca. Quy tắc chuyển ca này thay thế yêu cầu luôn kết ca thủ công trong các ghi chú cũ.
- Lịch tuần và lịch cá nhân hiện **Chưa vào ca** kèm lý do khi còn việc, vật tư hoặc ca khác đang mở. Mở chi tiết để xem hướng xử lý. API lịch trả `startBlocks` theo mã phân công thuộc phạm vi được xem. Ca tương lai vẫn hiện **Đã phân ca**. Nhân viên xác nhận nhận vật tư và thủ kho kiểm đếm khi trả theo quy trình hiện hành.
- Khi phân theo tuần hoặc tháng, ngày đã đủ người tự bỏ chọn và ghi rõ lý do. Nhân viên trùng lịch một phần vẫn chọn được. Biểu mẫu ghi ngày bỏ qua và lý do cạnh từng người, tính số lượt, sức chứa, mốc lễ và giờ tăng thêm theo ngày thực phân. Mục **Trùng lịch** hiển thị chi tiết ca trùng. Khi xác nhận, hệ thống kiểm tra lại lịch, lưu các lượt hợp lệ và thông báo ngày bỏ qua theo nhân viên. Nếu ngày trùng thay đổi, người quản lý xem lại trước khi xác nhận.
- **Hủy phân ca hàng loạt** dùng nhóm đang xem và ngày bắt đầu ca. Chọn ngày, tuần từ thứ Hai đến Chủ nhật hoặc tháng, lọc theo ca và nhân viên, tích các lượt cần hủy, nhập lý do rồi xác nhận. Nút hủy màu đỏ, các nút chuyển tuần và **Hôm nay** màu xanh lá.
- API `POST /api/v2/workday/assignments/cancel-batch` yêu cầu quyền `SHIFT_MANAGE` tại chi nhánh và chỉ nhận các lượt `PLANNED`. Mỗi lần hủy tối đa 3.100 lượt. Nếu phiên bản hoặc trạng thái thay đổi, hệ thống từ chối cả lượt lưu và yêu cầu kiểm tra lại danh sách. Lịch sử từng phân công ghi nhận lý do hủy.

## Hiển thị theo vai trò và cấu hình thời gian dọn phòng — 24/12/2026

- Hộp thoại xem phiếu kho và đơn nội bộ hiển thị trạng thái, nội dung từng dòng và thao tác xử lý theo quyền. Ẩn mã phiếu, nút hủy đơn và lịch sử. Mặc định ẩn mô tả. Riêng **Yêu cầu thông thường**, người có quyền xem đơn thấy **Nội dung yêu cầu** ngay dưới trạng thái, giữ các dòng đã nhập và ẩn mục này khi để trống. Vật tư hiển thị theo tên, bỏ cột số lượng đã duyệt và hậu tố “đơn vị gốc”. **Chờ duyệt** có nền vàng, **Đã duyệt** có nền xanh lá.
- API chi tiết công việc, phiếu kho, yêu cầu nội bộ, sự cố, phòng và tài sản chỉ trả lịch sử thao tác cho **Quản lý vận hành** của chi nhánh tương ứng. Với vai trò khác, danh sách sự kiện trả về rỗng, kể cả `history.events` và `events` trong danh sách phiếu vật tư. Thông tin bàn giao, kết quả xử lý hiện tại và báo cáo hoàn thành gần nhất được trả riêng khi cần. Hệ thống vẫn ghi đầy đủ lịch sử. Các trang tra cứu lịch sử riêng tuân theo quyền của từng nghiệp vụ.
- Hộp thoại chi tiết mở bằng tiêu đề, trạng thái và thao tác. Bỏ các đoạn giải thích chung trong hộp thoại và biểu mẫu. Giữ hướng dẫn bắt buộc, thông tin nghiệp vụ và cảnh báo theo tình huống. Ẩn trường thiếu dữ liệu cùng nhãn và dấu phân cách, giữ số 0, ghi chú thực tế và bằng chứng. Với bảng có dữ liệu ở dòng khác, giữ vị trí ô trống trên máy tính và ẩn trường trống khi chuyển sang thẻ trên điện thoại.
- Dùng chung tên và màu trạng thái từ `frontend/src/compact/status-colors.ts` trên danh sách và chi tiết. Ví dụ, cùng một báo cáo chờ giám sát hiển thị **Chờ giám sát buồng phòng xác nhận** ở cả Yêu cầu nội bộ và Sự cố phòng.
- Tại **Cấu hình hệ thống → Nội dung cấu hình → Loại phòng**, tài khoản có quyền sửa danh mục chọn **Thời gian dọn phòng** 20, 25 hoặc 30 phút. Loại phòng chưa cấu hình mặc định 30 phút. Hàng chờ, dự báo, giao việc và dọn lại lấy thời lượng từ loại phòng. Khi đổi người phụ trách, việc đã có lịch giữ thời lượng đã ghi nhận.

## Yêu cầu nội bộ và hiển thị chung — 23/12/2026

Quy ước này thay thế các mô tả ngăn trượt bên dưới. Chi tiết và biểu mẫu mở giữa màn hình. Escape đóng lớp trên cùng. Giờ hiển thị theo hệ 24 giờ, các ô nhập ngày giờ dùng danh sách giờ và phút riêng. Bảng đơn chuyển thành thẻ có nhãn trên điện thoại.

- **Xem đơn** có bộ chọn nhóm đơn theo quyền. Chọn **Chi tiết** để mở từng phiếu, kể cả khi nhiều phiếu cũ nằm chung một dòng. Các công việc phối hợp bàn giao đồ vải tự sinh trước đây được ẩn khỏi danh sách và thông báo, đồng thời bị chặn khi mở bằng liên kết cũ. Phiếu cấp đồ vải vẫn xem được. Bộ lọc **Cần xử lý** gồm cả việc được giao, sửa phiếu của mình và cấp phát.
- Với nhân viên buồng phòng, **Xem đơn** hiển thị các phiếu vật tư đầu ca và bổ sung giữa ca do chính mình đã gửi. Chọn **Chi tiết** để xem từng phiếu. Nhân viên tạo yêu cầu tại **Vật tư của tôi** và có thể mở lại phiếu từ thông báo.
- Nút **+ Tạo chứng từ** chỉ hiện với người có quyền lập chứng từ kho tại chi nhánh đang chọn và được phép tạo loại phiếu đang xem. Người có quyền yêu cầu cấp vật tư có thể tạo phiếu từ biểu mẫu dành cho vai trò của mình.
- Khi **Tạo đơn** hoặc **Duyệt đơn** bị khóa theo ca, dòng ngay dưới thanh tab nêu tên các tab bị khóa và điều kiện làm việc trong ca tại chi nhánh đang chọn. **Xem đơn** vẫn dùng được theo quyền.
- **Tạo đơn** cho phép tìm theo tên hoặc mục đích và mở đúng biểu mẫu. Mục này chỉ hiện khi có loại đơn được phép tạo ở chi nhánh đang chọn. Với **Yêu cầu thông thường**, chọn **Lưu đơn nháp** để xem lại nội dung, sau đó chọn **Gửi đơn** trong chi tiết đơn.
- Khi gửi **Yêu cầu thông thường** đến bộ phận, hệ thống báo ngay và giữ bản nháp nếu chưa có người khác đủ quyền điều phối. Người điều phối hợp lệ nhận thông báo và thấy đơn chưa phân công trong **Cần xử lý**. Sau khi phân công, người được giao có thể nhận việc ngay. Khi chuyển đơn sang bộ phận khác, hệ thống kiểm tra nơi nhận trước khi chuyển. Nếu đơn đã gửi bị thiếu người điều phối, người gửi thấy cảnh báo trong chi tiết đơn.
- **Duyệt đơn** dành cho người có quyền quyết định theo nghiệp vụ. Chọn tên đơn hoặc nút **Chi tiết** để xem phiếu. Các nút quyết định phụ thuộc quyền, trạng thái và người phụ trách do API xác nhận.
- Chi tiết đơn hiển thị vai trò và người xử lý khi có thông tin. Chỉ đơn thuộc nhóm **Hoàn thành** mới hiện **Đã kết thúc xử lý** khi thiếu thông tin người xử lý.
- **Yêu cầu vật tư đầu ca** hiển thị các vật tư còn thiếu trong một bảng. Cột **Loại vật tư** và màu nền từng dòng phân biệt dụng cụ vệ sinh (xanh lá nhạt), vật tư tiêu hao (vàng nhạt) và đồ vải sạch (xanh dương nhạt). Hệ thống tự chuyển một phiếu chung đến hàng đợi thủ kho đủ quyền tại chi nhánh, kể cả khi có đồ vải. Thủ kho duyệt và xuất theo cùng mã yêu cầu. Nhân viên xác nhận số thực nhận theo từng dòng của phiếu xuất.

- Danh sách **Yêu cầu vật tư** có các cột **Mã chứng từ**, **Yêu cầu**, **Người gửi**, **Nội dung**, **Trạng thái**, **Ngày tạo**, **Thao tác** (quyết định 31/12/2026). Thời gian chờ duyệt, hạn duyệt và lý do từ chối nằm dưới trạng thái.
- Với thủ kho, **Yêu cầu nội bộ** mở thẳng danh sách **Yêu cầu vật tư**; các nhóm khác chọn ở ô **Nhóm đơn**. Đồ nhân viên trả nằm chung danh sách này, không còn mục **Nhận trả vật tư từ nhân viên**. Đồ trả cuối một ca là một phiếu; đồ trả lẻ trong ca là từng phiếu. Lọc riêng bằng **Chờ nhận trả vật tư** và **Đã xử lý trả vật tư**.

## Bàn giao vật tư và kết ca — 20/12/2026

Khi thủ kho duyệt và xuất đủ phiếu cá nhân, tồn kho giảm. Nhân viên chọn **Xác nhận thực nhận** để ghi tăng lượng đang giữ. Phiếu của nhân viên buồng phòng tự điền số lượng còn phải nhận của từng vật tư. Sau khi kiểm đếm, nhân viên chỉ cần sửa các dòng nhận thiếu và ghi lý do chênh lệch. Phần còn lại có thể nhận tiếp trong ca hợp lệ của chính nhân viên tại chi nhánh đó.

Nhân viên kết ca bằng một lần xác nhận sau khi xử lý các việc còn dở. Vật tư còn giữ chuyển sang chờ kiểm đếm. Thủ kho vào **Yêu cầu nội bộ**, mở phiếu **Trả vật tư** (mã `TV-…`) trong danh sách chung, chọn **Xác nhận nhận trả**, nhập số đếm và tình trạng. Cột **Nội dung** của phiếu cuối ca chỉ ghi “Trả cuối ca - bộ phận”. Phiếu `TV-…` cũng hiện trong **Nhập / Xuất / Chuyển kho**, loại chứng từ **Trả vật tư**. Popup đếm tên **Phiếu kiểm kê cuối ca**: nhân viên, ca, ngày nằm dưới tên; vật tư là bảng Tên, Trả, Thực nhận, Tình trạng; không có dòng hướng dẫn. Popup xác nhận kết thúc ca liệt kê vật tư đang giữ bằng bảng hai cột tên và số lượng. Có thể nhận nhiều lần. Kho chỉ ghi nhận lượng đã đếm. Quy trình này thay thế hẹn tự hoàn sau 5 phút. Khi thiếu người, áp dụng quyền bàn giao và điều phối hiện hành.

## Dọn phòng trên điện thoại — 24/12/2026

Trong chi tiết dọn phòng và dọn lại, nhân viên buồng phòng thấy **Hạn** và **Người nhận** ngay dưới trạng thái và các nút thao tác. Sau khi bắt đầu, **Giờ nhận** hiện cùng dòng với tên người nhận. Nhân viên cũng thấy kết quả kiểm tra và lý do cần dọn lại khi có. Giám sát buồng phòng và quản lý vận hành xem thêm vị trí, thời gian dự kiến, người giao và hướng dẫn kiểm tra.

Khi chọn **Bắt đầu** ở lượt dọn phòng hoặc dọn lại, nhân viên thấy câu hỏi “Xác nhận bắt đầu công việc?”. Chọn **Xác nhận** để bắt đầu hoặc **Hủy** để quay về chi tiết công việc.

Nhân viên đang dọn hoặc làm lại phòng chọn **Gửi hoàn thành** trong chi tiết công việc để mở trang riêng. Bảng **Vật tư tiêu hao** ghi lượng thực dùng. Bảng **Đồ vải** có hai cột nhập số **Thay** và **Thu hỏng**. Có thể nhập trực tiếp hoặc dùng nút − và +. Mỗi dòng cần xác nhận đã kiểm tra, kể cả khi số lượng bằng 0. Chọn **Tiếp tục** sẽ đưa con trỏ đến dòng đầu tiên cần sửa.

Nút **Tích tất cả** ở bước 1 và ô chọn đầu bảng **Đồ vải** ở bước 2 đánh dấu mọi dòng trong bước hiện tại, kể cả các mục có số dư 0 đang thu gọn. Có thể bỏ tích từng dòng hoặc chọn **Bỏ tích tất cả**. Các thao tác này giữ số lượng đã nhập.

Ở bước **Ảnh và gửi**, chọn ít nhất một ảnh phòng, thêm ghi chú nếu cần rồi chọn **Xác nhận hoàn thành**. Nút **Quay lại** giữa các bước giữ số lượng, dấu kiểm, ảnh và ghi chú. Chỉ lần xác nhận cuối mới tải ảnh và gửi báo cáo. Khi chưa rõ kết quả, **Thử gửi lại** dùng cùng báo cáo và mã thao tác.

## Quyết định 19/12/2026 — Phòng, yêu cầu nội bộ và quản trị

- Tổng quan Chủ khách sạn tính **Cần vệ sinh** từ các phòng chờ dọn, đang dọn hoặc cần dọn lại. Phòng sẵn sàng vẫn được tính đúng khi chưa có phiếu dọn. Quản lý vận hành chỉ thấy các loại báo cáo được phép trong chi nhánh đang chọn, kể cả khi mở liên kết cũ.
- Sau khi giám sát kiểm tra đạt việc thay tài sản, hệ thống đóng cả lệnh sửa thất bại đã dẫn đến lần thay đó, giữ kết quả sửa ban đầu và xét lại tình trạng phòng. Nếu sự cố cũ đã kiểm tra đạt mà lệnh sửa còn treo, giám sát buồng phòng đang trực mở **Sự cố phòng**, chọn **Đóng lệnh sửa cũ sau thay thế** và ghi lý do. Các lý do chặn phòng khác vẫn có hiệu lực.
- Khi **Thêm tài sản cố định** cho một hoặc nhiều phòng, tên mặc định là tên loại thiết bị. Phòng được lưu riêng. Khi thêm cho một phòng, người dùng có thể nhập tên riêng.
- Đánh dấu tài sản **Thất lạc** sẽ gỡ vị trí và lưu vết vị trí cũ. Với tài sản thất lạc trước đây còn gắn phòng, quản lý vận hành bố trí tài sản thay thế hợp lệ cùng loại vào phòng rồi chọn **Ghi nhận đã bổ sung**. Hệ thống gỡ vị trí cũ khi bàn giao thành công. Khi tìm lại tài sản, cập nhật tình trạng trước khi di chuyển.
- Trong **Yêu cầu thông thường**, người tạo xác nhận kết quả nên không thể nhận xử lý phiếu của mình. Khi đổi người đã nhận việc, người mới cần nhận việc trước khi bắt đầu. Thao tác **Nhận bàn giao** đã bao gồm bước nhận việc. Với phiếu cũ đã hoàn thành mà người tạo từng được phân công, người tạo chọn **Mở lại**, sau đó người xử lý hoặc người có thẩm quyền ở bộ phận nhận chọn **Xử lý phân công trùng** để mở bước xác nhận hủy công việc. Ghi lý do ở cả hai bước. Nếu vẫn cần xử lý, tạo phiếu mới và chọn người khác.
- Trong **Danh mục dùng chung**, khi tạo loại tài sản, kiểm tra mã gợi ý theo tên hoặc nhập mã riêng trước khi lưu. Mã đã lưu được khóa. Tài khoản đã kích hoạt qua đường dẫn hoặc đổi mật khẩu tạm sẽ ẩn thao tác gửi lại lời mời.
- Trọng số checklist bằng 0 được giữ khi công bố. Để sửa một mẫu đã công bố với trọng số khác ý định ban đầu, hãy tạo phiên bản mới.

## Quyết định 18/12/2026 — Điều phối buồng phòng, kết ca và tra cứu vật tư

- Tổng quan giám sát hiển thị đề nghị bàn giao còn hiệu lực. Nhân viên thấy việc chặn kết ca và có thể mở chi tiết để xử lý. Lịch làm việc và nút kết ca dùng chung hộp xác nhận.
- Danh sách phòng ưu tiên lượt dọn lại đang thực hiện. Khi đã gửi kiểm tra lại, giám sát mở phiếu gốc để ghi kết quả. Mỗi lần kiểm tra đều bắt đầu với kết quả trống. Chọn **Không đạt** cần ghi rõ lý do.
- Mặc định giao cho người phụ trách tầng. Bật **Hỗ trợ dọn phòng** để xem người ngoài tầng, ca, khối lượng việc và thời gian từ lúc bắt đầu dự kiến đến mốc bàn giao. Người bị loại có lý do và không thể chọn. Khi phiên khác thay đổi dữ liệu, tải lại chi tiết trước khi cho phép phân công tiếp.
- Gửi vật tư thành công sẽ hiện biên nhận và liên kết từng phiếu. **Tổng quan kho** và **Tổng quan vận hành** cùng hiển thị hai ô **Chờ duyệt** và **Đã duyệt – chờ xuất**. Bấm vào từng ô để mở danh sách theo trạng thái tương ứng trong phạm vi được xem.
- Trên máy tính, thanh điều hướng hiển thị chi nhánh ngay cả khi đóng menu. Trên màn hình rộng tối đa 760 px, thanh điều hướng ẩn dòng chi nhánh và xếp menu, nút kết thúc ca (khi có), thông báo, tài khoản và đăng xuất trên một hàng. Menu và đăng xuất dùng biểu tượng. Tiêu đề trang nằm bên dưới.
- Ngày dùng dd/MM/yyyy, giờ dùng HH:mm và nhật ký giữ giây. Đăng nhập thiếu dữ liệu hiện lỗi dưới từng ô và đưa con trỏ tới ô trống đầu tiên.

## Quyết định 01/01/2027 — danh sách đơn và lịch sử yêu cầu

- Danh sách **Yêu cầu nội bộ**: ô tìm nhỏ nằm cùng hàng với các nút lọc trạng thái. Thứ tự cột là **Đơn**, **Người / bộ phận xử lý**, **Ngày tạo**, **Cập nhật**, **Trạng thái**, **Thao tác**. Người xử lý ghi "bộ phận - tên"; khi chưa có người nhận chỉ ghi bộ phận. Nhân viên buồng phòng không có cột **Nội dung đơn**; các vai trò khác giữ cột này để phân biệt đơn của nhiều người.
- Nhân viên buồng phòng xem lịch sử phiếu vật tư ở menu trái **Lịch sử yêu cầu** (`#request-history`). Danh sách chỉ có **Mã phiếu**, **Loại đơn**, **Trạng thái** và nút **Chi tiết**; chi tiết mở thành popup, thông tin chung ghi một lần, vật tư xếp thành bảng. Lần xuất kho ghi **Đã xuất** với người xuất và thời gian, không ghi mã phiếu xuất. Ô **Nhóm đơn** và các ô trong **Bộ lọc** mở danh sách rộng bằng chính ô đó, nằm trong màn hình. Không còn mục lịch sử thu gọn trong **Vật tư của tôi** và trong danh sách chứng từ. Người có quyền xem lịch sử xử lý đọc ngay trong chi tiết phiếu.
- **Vật tư của tôi** trên điện thoại hiện mỗi vật tư một dòng. Hàng nút yêu cầu và **Xem phiếu vật tư** đứng yên khi cuộn. Nút **Yêu cầu vật tư đầu ca** ẩn khi ca đang làm đã có phiếu đầu ca; phiếu bị từ chối hoặc hủy thì nút hiện lại.
- Popup duyệt và xác nhận cấp phiếu đầu ca liệt kê vật tư thành hai cột, không có câu hướng dẫn.

## Thủ kho duyệt và xuất vật tư trong Yêu cầu nội bộ

Với **phiếu đầu ca** của nhân viên buồng phòng, thủ kho có thể **Thêm vật tư** từ danh mục của kho xuất trong lúc duyệt. Từ 01/01/2027 phiếu đầu ca đi qua các bước như phiếu bảo trì: **Chờ xử lý** → **Duyệt** → **Cần soạn hàng** (`APPROVED`, chưa trừ kho) → **Xác nhận cấp** → **Đã xuất, chờ nhận** → nhân viên nhận đủ → **Hoàn tất** (`COMPLETED`). Cấp chưa đủ thì phiếu ở **Đã cấp một phần** và cấp tiếp được. Nhân viên thấy **Chờ duyệt**, **Chờ cấp đồ**, **Đã cấp, chờ nhận**, **Hoàn tất**. Không còn nút **Chờ**; **Duyệt** chỉ ghi nhận duyệt và các dòng bổ sung. Khi xác nhận cấp, thủ kho nhập trực tiếp hoặc dùng nút tăng giảm trong cột **Xác nhận cấp**. Hệ thống gợi ý số lượng dựa trên phần còn thiếu và tồn khả dụng. Trong **Duyệt đơn**, thủ kho có quyền cấp tiếp tục thấy phiếu đầu ca đang chờ cấp hoặc đã cấp một phần cho đến khi cấp đủ. Phiếu khác đã được duyệt hiển thị **Đã duyệt**. Lệnh `POST /api/v2/documents/{id}/initial-issue` ghi nhận quyết định và các dòng trong một giao dịch.

Với **các yêu cầu vật tư khác**, phiếu `PENDING_APPROVAL` có dòng hàng chỉ cho thủ kho đúng chi nhánh, khác người tạo, xử lý theo quyền API trả về. Từ 31/12/2026 popup chỉ còn **Duyệt**, không còn **Từ chối**. **Duyệt** dùng `canApproveAndIssue`, yêu cầu cả quyền duyệt, cấp vật tư và ghi sổ xuất.

Sau khi xác nhận **Duyệt**, lệnh `approve-and-issue` duyệt phiếu, xuất đủ và trừ tồn trong cùng giao dịch. Khi thiếu hàng hoặc ca làm việc không hợp lệ, phiếu vẫn chờ duyệt và kho chưa bị trừ. Giao diện báo kết quả, tải lại chi tiết và danh sách sau khi xử lý. Với phiếu đã ở trạng thái `APPROVED` hoặc `PARTIALLY_ISSUED`, Thủ kho tiếp tục xuất phần còn lại theo quy trình cũ.

## Quyết định AB-D01 ngày 15/12/2026 — vai trò vận hành hiện tại

OPERATION_MANAGER tiếp nhận trách nhiệm vận hành của Department Head trên toàn chi nhánh được phép. Mọi ghi chú lịch sử bên dưới dùng DEPT_MANAGER, Department Head hoặc Trưởng bộ phận chỉ mô tả quyết định tại thời điểm cũ; không yêu cầu kích hoạt lại vai trò đó. Room Detail hiện đi từ Phòng của OM, giữ các thao tác phòng/tài sản theo quyền riêng. Supervisor giữ dispatch và inspection theo phạm vi công việc, không nhận Room Detail toàn chi nhánh. Yêu cầu vật tư cá nhân và đồ phòng tiếp tục đến thủ kho trực tiếp.

## Quyết định 14/12/2026 — xuất kho và vật tư cá nhân theo ca

Với phiếu đầu ca đang chờ cấp hoặc đã cấp một phần, thủ kho chọn **Xác nhận cấp**. Với yêu cầu bổ sung giữa ca đã duyệt riêng, thủ kho chọn **Xác nhận xuất kho** để xuất toàn bộ phần còn lại. Nhân viên kiểm đếm và xác nhận thực nhận trước khi sử dụng.

Nhân viên buồng phòng xem số đang giữ của ca buồng phòng WORKING hiện tại trong **Vật tư của tôi** (`#my-materials`). Khi có hàng cần nhận, nhân viên mở **Phiếu xuất** và chọn **Xác nhận thực nhận**. Chỉ những phiếu còn số lượng chưa nhận xuất hiện ở đây. Trên điện thoại, thẻ vật tư có nhãn cho từng số lượng. Phiếu đầu ca và bổ sung giữ tiêu đề cột và ô chọn tất cả khi có.

Với vật tư tiêu hao có **Ghi nhận sử dụng**, nhân viên nhập số thực dùng trong giới hạn lượng khả dụng. Thao tác này độc lập với việc hoàn thành dọn phòng bằng ảnh. Găng tay, cây lau nhà và khăn lau vẫn hiện số liệu đến hết ca khi đã dùng hoặc trả hết. **Đầu ca** và **Bổ sung** tính theo số thực nhận và loại phiếu. Với đồ tái sử dụng, **Đã dùng** tính số chuyển vào phòng, **Đã trả** tính số đã về kho và **Còn giữ** là số thực tế theo từng tình trạng.

Trước ca chưa nhận vật tư thì danh sách trống. Khi HK kết ca bằng tay, hoàn phần còn lại về đúng kho/lô, giữ số đã dùng và lịch sử; đóng lượt cấp và ca trong cùng giao dịch. Ca kết thúc thành công thì danh sách hiện tại trống. Công việc chưa xong, vật tư thiếu chưa xác minh hoặc báo trả không tốt chưa được đối soát vẫn chặn kết ca để không tạo tồn kho sai. Không chuyển vật tư bẩn/hỏng thành hàng sẵn dùng. Bấm lại cùng thao tác không xuất, tiêu hao hay hoàn lần hai.

Backend này cần bản vá [ràng buộc vòng đời vật tư](../../database/patches/20261214_shift_material_lifecycle.sql), phải được duyệt, backup và kiểm chứng trước khi áp dụng. Không thay cột/bảng hay generated EF entities.

## Quyết định 14/12/2026 — nhắc vật tư đầu ca và kết ca buồng phòng

Các ca đã bắt đầu của vai trò khác tự kết thúc theo giờ kết ca tại múi giờ chi nhánh. Nhân viên buồng phòng (`HK_STAFF`) phải kết ca bằng tay; hết giờ không tự đóng ca. Phân loại theo vai trò của ca thực tế, kể cả tài khoản có nhiều vai trò. Tác vụ đồng bộ chạy mỗi 30 giây, ghi thời điểm kết thúc theo lịch; không tự hoàn tất công việc đang dở.

Từ 15 phút cuối ca buồng phòng, hiện popup đỏ **Chuẩn bị kết thúc ca** xuyên các trang. Nhắc tiếp sau giờ kết ca nếu ca vẫn mở. Bấm popup hoặc nút **Kết thúc ca** mở cùng form xác nhận hiện có; hủy form, lỗi hoặc còn điều kiện chặn kết ca không làm mất lời nhắc. Giữ kiểm tra công việc và vật tư của backend.

Mỗi ca buồng phòng mới có popup nhắc **Yêu cầu vật tư đầu ca**. Popup không tự hết hạn và không có nút đóng tùy ý; mở form yêu cầu vật tư bằng popup hoặc nút yêu cầu vật tư sẽ ẩn lời nhắc của ca đó. Ghi nhận đã mở theo tài khoản, chi nhánh và lượt phân ca trên trình duyệt; tải lại trang giữ ghi nhận, ca mới nhắc lại. Chỉ mở form không tạo yêu cầu hoặc ghi nhận cấp/nhận vật tư.

Lời nhắc đầu ca mở **Vật tư của tôi → Yêu cầu vật tư đầu ca** (`#my-materials?create=1`). Khi nhân viên gửi phiếu, hệ thống lập chứng từ `MATERIAL_REQUEST` theo quyền và định mức đầu ca hiện có. Thủ kho duyệt rồi xác nhận xuất theo quy trình trên.

## Lịch sử 14/12/2026 — ảnh-only HK, đã được thay bằng checklist + ảnh ngày 15/12

Hai đoạn dưới giữ quyết định cũ để truy vết. Quy tắc hiện tại là mục HK01/HK02/RM01 ngày 15/12 ở cuối tài liệu: HK phải nộp checklist và ảnh, completion ghi actual usage; Maintenance giữ nguyên.

Nhân viên buồng phòng gửi hoàn thành CLEANING/REWORK bằng ảnh hợp lệ, không phải tạo yêu cầu vật tư hoặc xác nhận sử dụng vật tư tại công việc. Chi tiết dọn phòng không còn phần **Vật tư thực tế sử dụng** và nút **Yêu cầu vật tư cho công việc**. Khi cần vật tư, nhân viên dùng mục **Vật tư của tôi**.

Gửi hoàn thành không tự ghi tiêu hao hay xác nhận vật tư. Giữ lịch sử vật tư, quy tắc tiếp nhận công việc, quyền người đang được giao, trạng thái thực hiện, kiểm tra phiên bản, ảnh gắn đúng lần thực hiện và đóng giờ làm trước khi chuyển chờ kiểm tra. Luồng vật tư của bảo trì giữ nguyên.

## Quyết định 19/12/2026 — giao phòng trả theo tầng và điều phối khi quá tải

Khi lễ tân hoặc PMS trả phòng cần dọn, hệ thống tạo một việc **Chờ nhận** cho nhân viên đang trực cặp tầng của phòng, kể cả trong giờ cuối ca. Phòng nguồn sau khi chuyển khách đang ở cũng theo quy tắc này. Mỗi lượt phòng tạo một việc và một thông báo cho nhân viên phụ trách. Danh sách công việc hiện tại tự cập nhật khi có thông báo. Nếu thiếu người trực phù hợp, phòng ở lại danh sách **Phòng cần dọn** để giám sát điều phối.

Nhân viên dọn từng phòng, có thể chờ nhận nhiều phòng. Thời gian còn lại bằng thời lượng của phòng đang dọn trừ thời gian thực làm, tối thiểu bằng 0, cộng toàn bộ thời lượng các việc CLEANING và REWORK chưa bắt đầu. Phòng chờ kiểm tra đã ra khỏi tải dọn. Việc cũ thiếu thời lượng dùng ước tính dự phòng 30 phút và được đánh dấu để kiểm tra.

Trên **Công việc hiện tại**, giám sát thấy một cảnh báo theo nhân viên nếu dự kiến hoàn tất sau giờ kết ca trừ 15 phút trả đồ về kho. Cảnh báo tính trên các phòng khớp bộ lọc trước phân trang và lấy toàn bộ tải của từng người. Ví dụ ca kết thúc lúc 16:00 thì dự kiến xong đúng 15:45 vẫn kịp. Giờ hiển thị theo chi nhánh.

Giám sát chọn **Hỗ trợ dọn phòng** ở phòng chưa bắt đầu để gọi nhân viên cặp tầng khác trong cùng chi nhánh. Người hỗ trợ có thể còn việc của tầng mình nếu tổng thời lượng vẫn kịp giờ trả đồ, chỉ nhận một việc hỗ trợ chưa hoàn thành. Khi cần chuyển lại cho người đang trực đúng tầng, bỏ chọn hỗ trợ khác tầng. Biểu mẫu điều phối hiển thị thời gian dự kiến theo loại phòng. Giám sát tiếp tục kiểm tra kết quả và xử lý dọn lại.

Backend kiểm tra lại trong transaction khi giao hoặc chuyển người để danh sách cũ/hai lệnh đồng thời không giao thêm phòng hỗ trợ. Giữ nguyên lịch sử phạm vi tầng của từng phân công.

## Quyết định 10/12/2026 — nội dung ngắn và thông báo nhập liệu tiếng Việt

Các ô tên, nội dung, ghi chú và lý do trên Compact bỏ yêu cầu số ký tự tối thiểu, bao gồm lý do hủy ca. Nội dung ngắn như “Hủy” hợp lệ nếu đáp ứng các điều kiện khác. Trường bắt buộc vẫn phải có nội dung không chỉ gồm khoảng trắng; giữ giới hạn tối đa, định dạng và các điều kiện số/ngày/nghiệp vụ. Người dùng xác nhận giữ nguyên quy tắc mật khẩu. Thông báo kiểm tra biểu mẫu, kể cả thông báo native của trình duyệt, dùng tiếng Việt ở cả màn đăng nhập và các trang sau đăng nhập. Backend áp dụng cùng quy tắc nội dung, không chỉ bỏ ràng buộc trên giao diện.

## Quyết định 10/12/2026 — không phân ca cho Quản lý vận hành

Quản lý vận hành (`OPERATION_MANAGER`) không là đối tượng tạo/phân ca. Giao diện không cho chọn vai trò này khi tạo/sửa ca và không mở phân công mới cho mẫu ca quản lý cũ. Backend cũng chặn tạo ca/phân ca mới cho vai trò này; không chỉ ẩn lựa chọn trên giao diện. Giữ quyền quản lý cấu hình/phân ca cho nhân viên khác, lịch sử và thao tác ngừng/hủy lịch cũ theo điều kiện hiện có. Không thay đổi role/permission trong database.

## Quyết định 10/12/2026 — đơn giản hóa phân ca và chọn cặp tầng

Form phân ca mặc định dùng ngày tại ô lịch vừa bấm, ghi rõ ngày trong lựa chọn **Phạm vi phân ca** và không hiện thêm dòng checkbox ngày ở chế độ một ngày. Chế độ tuần/tháng giữ chọn thứ, bỏ từng ngày, mốc lễ và xác nhận vượt giờ hiện có.

Mỗi nhân viên có một ô chọn cặp tầng áp dụng cho các ngày thực phân sau khi bỏ ngày trùng lịch của người đó. Muốn phân tầng riêng cho một ngày, bỏ tích ngày đó rồi phân riêng. Khi thay đổi ngày trong tuần hoặc tháng, biểu mẫu giữ các lựa chọn còn hợp lệ. Hệ thống lưu từng ngày để giữ lịch sử. Danh sách chỉ hiện cặp còn trống trong ca trên tất cả ngày thực phân của từng người. Bỏ chọn nhân viên giải phóng cặp tầng đang chọn trên form. Máy chủ kiểm tra lại khi lưu để chặn cả trường hợp hai người quản lý cùng phân một cặp tầng cho cùng ca, cùng ngày. Hủy phân công giải phóng cặp tầng của ngày đó.

Bỏ nút **Thiết lập 3 ca buồng phòng** khỏi Cấu hình ca. Giữ tạo/sửa/ngừng từng ca và điều kiện hợp lệ của bộ ca hiện hành. Quyết định này thay thế hướng dẫn sử dụng nút thiết lập trong ghi chú ngày 07/12 bên dưới.

## Booking Simulator và HotelOps

Booking Simulator chỉ cho đặt và hủy đặt. Hai bảng phòng đọc trạng thái từ HotelOps sau khoảng một giây khi đang hiển thị và khi quay lại tab. HotelOps tạm dừng làm mới trong lúc xác nhận và kiểm tra phiên bản phòng khi gửi.

Lễ tân nhận khách trực tiếp bằng nút Check in trên từng phòng sẵn sàng. Chỉ phòng đã đặt và sẵn sàng được chọn để nhận khách hàng loạt. Chỉ phòng có khách được chọn để trả phòng. Kiểm tra bằng `node tests/compact-pms-integrated.mjs` từ frontend khi Vite chạy ở cổng 5173.

## Quyết định 19/12/2026 — ba ca buồng phòng liên tiếp

Mỗi nhóm nhân viên buồng phòng theo chi nhánh và bộ phận dùng ba ca **00:00–08:00**, **08:00–16:00**, **16:00–00:00 hôm sau**. Cấu hình lưu nguyên bộ qua **Thiết lập 3 ca buồng phòng**. Tại giờ đổi ca, người nhận phòng trả mới là nhân viên đã vào ca mới.

Từ **Lịch làm việc**, mở **Cấu hình ca** theo đúng bộ phận và đối tượng đang xem. Khi quay lại, lịch giữ ngày đã chọn và áp dụng đối tượng cùng tùy chọn lịch sử đang xem. Mở trực tiếp từ **Cấu hình** để xem tất cả đối tượng. Ca trong từng nhóm xếp theo giờ bắt đầu và hiển thị thời lượng thực tế.

Khi lọc theo nhân viên buồng phòng, dùng **Cấu hình 3 ca** để lưu cả bộ. **Sửa** cho phép đổi tên và sức chứa từng ca. **Xóa ca** ngừng riêng mẫu được chọn và giữ lịch sử. Phải cấu hình lại đủ ba ca trước khi phân lịch mới cho nhóm. Hộp thoại khôi phục điền sẵn tên và sức chứa từ mẫu 8 giờ đã ngừng. Giám sát buồng phòng sử dụng mẫu ca riêng.

Ngày trên lịch là ngày bắt đầu ca. Mỗi ca mới tính đủ 8 giờ vào ngày và tuần bắt đầu. Cảnh báo vượt 40 giờ mỗi tuần áp dụng cả với HK_STAFF. Lịch cũ tính theo thời lượng gốc.

Mẫu đã có lịch sử giữ nguyên giờ. Chỉ ngừng mẫu cũ khi mọi lịch mở của mẫu đã qua giờ kết thúc. Nhân viên vẫn có thể đóng ca, xử lý vật tư và tiếp tục công việc đã bắt đầu theo quyền hiện có.

Quản lý chọn nhân viên và cặp tầng cho những ngày cần trực. Giao diện hiển thị số người đã phân và sức chứa thực tế của mỗi ca.

## Lịch sử 06/12/2026 — các quy tắc điều phối đã được thay thế ngày 19/12

Quyết định này thay thế các quy tắc cũ về thời gian giao phòng và giới hạn việc chưa nhận. Ca HK kế tiếp giao nhau 60 phút; mỗi lịch nhân viên/ca/ngày có cặp tầng bằng ID thực. Thời gian bàn giao cuối ca là 10 phút, tính riêng và chỉ trừ một lần. Mẫu ca đã có lịch sử giữ nguyên giờ; tạo mẫu mới và lịch tương lai để chuyển sang khoảng giao nhau mới.

- Giám sát xem hàng chờ theo cặp tầng, nhân viên phụ trách và ca làm; phòng chưa giao vẫn hiển thị dù chưa có nhân viên phù hợp. Giữ tab trạng thái, tìm kiếm, phân trang và lịch sử hiện có.
- Form chọn phòng và thời lượng 20/25/30 phút trước khi chọn nhân viên. Đổi phòng/thời lượng tải lại ứng viên và bỏ lựa chọn cũ. Hiển thị giờ bắt đầu/kết thúc dự kiến theo múi giờ chi nhánh; người đang dọn có thể nhận việc tiếp theo nhưng không được hiển thị như sẵn sàng bắt đầu ngay.
- Mỗi nhân viên có tối đa một việc đang làm và một việc chưa bắt đầu, kể cả đã nhận. CLEANING, REWORK và hỗ trợ cùng tính vào giới hạn; chờ kiểm tra không chiếm chỗ dọn. Công việc quá hạn chưa hoàn thành hoặc thiếu ước tính hợp lệ chặn nhận mới; không tự dời deadline.
- Dự báo xếp lần lượt hàng chờ trên toàn bộ tải backend. Giới hạn một việc tiếp theo chỉ áp dụng khi giao thật. Phòng chưa chọn thời lượng được ghi rõ **ước tính 30 phút**; đang bận không đồng nghĩa quá tải.
- **Ưu tiên — tìm nhân viên hỗ trợ** chỉ xuất hiện cho phòng vượt khả năng xử lý và ngoài khoảng giao ca. Người tầng khác vẫn phải cùng chi nhánh, đủ quyền/ca, còn chỗ và đủ thời gian. Không đổi tầng phụ trách ban đầu, không tự đổi thứ tự việc đã giao.
- Nhân viên có **Đang thực hiện**, **Công việc tiếp theo**, **Phòng chờ của tầng phụ trách**. Hàng chờ chỉ để tham khảo, không có nút tự lấy/giao phòng. Việc đã bắt đầu và ngoại lệ hoàn thành quá giờ tiếp tục theo quyền hiện có.

Nguồn nghiệp vụ: [yêu cầu đầy đủ](../../plans/261206-2008-housekeeping-dispatch/requirements.md). Nguồn database và hướng dẫn nâng cấp: [FinalDB và patch phân ca](../database/housekeeping-dispatch.md). Không thay đổi luồng vật tư V3 bằng các ghi chú vật tư lịch sử bên dưới.

## Quyết định 26/11/2026 — ca tự có hiệu lực

Quyết định này thay thế yêu cầu bấm bắt đầu ca trong các ghi chú lịch sử bên dưới. Sau khi quản lý phân ca, nhân viên đủ điều kiện tự có ca `WORKING` trong khung giờ được phân theo múi giờ chi nhánh. Không còn nút bắt đầu ca ở lịch hoặc chi tiết. Quyền thao tác vẫn phụ thuộc vai trò, chi nhánh, bộ phận, tài khoản và giờ ca; không mở quyền ngoài giờ.

Hệ thống đồng bộ trước các API đã xác thực và mỗi 30 giây qua tác vụ nền. Ghi audit `AUTO_START` với tác nhân hệ thống; thời điểm bắt đầu là lúc hệ thống xác nhận đủ điều kiện, không ghi lùi giờ qua thời gian ngừng dịch vụ hoặc tài khoản không hợp lệ. Ngoại trừ HK Staff theo quyết định 27/11 bên dưới, hết giờ tự kết thúc; ca đã kết thúc/hủy không tự mở lại. Đã loại bỏ API bắt đầu ca thủ công; lịch chỉ còn kết thúc/hủy theo quyền hiện có.

Quyết định BF-03 ngày 27/11/2026: khi ca buồng phòng tự có hiệu lực, cấp đủ bộ vật tư đầu ca theo cấu hình. Nếu thiếu bất kỳ thành phần nào, không cấp bộ dở dang; ghi nhận thiếu và thông báo để yêu cầu bổ sung qua UC-153. Không tự xuất thêm vật tư tiêu hao từ kho khi nhận từng phòng.

## Quyết định 27/11/2026 — tự động tiêu hao và hoàn trả vật tư

Thông báo quyền thao tác trong ca (30/11/2026): khi chưa có quyền, API `workday/command-access` giữ `canOperate` và `reason` hiện hành, bổ sung `block` chỉ đọc về ca/vật tư của chính nhân viên. Giao diện phân biệt ca cũ chưa kết thúc, ca ở chi nhánh khác, đang chờ hoàn trả (kèm mốc thời gian), vật tư chờ xác minh và điều kiện ca chưa hợp lệ. Lỗi tải trạng thái được báo là lỗi kết nối, không kết luận nhân viên chưa được phân ca. Không tự kết ca hay cấp quyền dựa trên thông báo; nút kết ca và ngoại lệ tiếp tục việc đã bắt đầu giữ quy tắc cũ.

CLEANING/REWORK không còn checklist thực hiện hoặc điều kiện hoàn thành dựa trên checklist. Dữ liệu lịch sử được giữ. Nhân viên gửi hoàn thành với ít nhất một ảnh PNG/JPEG hợp lệ, tối đa 10 MB mỗi ảnh; có thể xem trước, thay hoặc bỏ ảnh chưa gửi và nhập ghi chú. Giám sát tiếp tục xem ảnh và quyết định đạt/không đạt theo luồng kiểm tra/làm lại hiện có.

Quyết định mới nhất: khi nhận CLEANING (hoặc START đồng thời nhận việc), hệ thống trừ đủ vật tư đang giữ theo định mức mỗi khách nhân sức chứa tối đa của loại phòng trong cùng transaction. Không tự xuất thêm từ kho. Thiếu vật tư thì không nhận việc, không ghi dở dang; hiển thị định mức, khả dụng, thiếu và lối yêu cầu bổ sung UC-153 trong ca. Hoàn thành, gửi lại và REWORK không trừ thêm bộ vật tư. Giữ lịch sử tiêu hao hợp lệ, không cộng trừ hồi tố.

Bổ sung giữa ca: nhân viên gửi yêu cầu đến thủ kho. Thủ kho tiếp nhận rồi cấp đủ chính yêu cầu hoặc từ chối; xác nhận cấp mới xuất kho và tăng số dư nhân viên trong cùng transaction. Không có bước OM hoặc giám sát duyệt refill mới. Yêu cầu, tiếp nhận và ghi chú không làm tăng vật tư. Chứng từ cấp một phần trong lịch sử vẫn giữ nguyên. Bổ sung hàng cho kho là luồng riêng, OM duyệt trước khi kho ghi nhận hàng thực nhận.

HK Staff không tự bị đóng ca khi hết giờ. Sau kết thúc ca thủ công hợp lệ, hệ thống lên lịch hoàn trả sau 5 phút; tác vụ đồng bộ ghi nhận khi đến hạn hoặc lần chạy tiếp theo. Không cộng kho ngay lúc kết ca. Chỉ đóng phân bổ sau xử lý hoàn trả; đồ sạch/bẩn/hỏng giữ trạng thái tương ứng, không ghi nhận lại khi chạy lặp. Không có bước xác nhận nhận trả riêng của thủ kho.

Công việc vệ sinh đã bắt đầu trong ca, có tiêu hao hợp lệ và được backend cho phép vẫn có thể tiếp tục/gửi ảnh hoàn thành sau ca mà không trừ thêm vật tư. UI chỉ mở ngoại lệ theo capabilities.canContinueCleaning của công việc, giữ nguyên quyền và phạm vi chi nhánh; nhận/bắt đầu việc mới và cấp bổ sung vẫn yêu cầu ca đang hoạt động. Nút tạm dừng tiếp tục ẩn theo UX đã chốt.

Mỗi nhân viên chỉ có một bộ đếm công việc đang chạy. Báo sự cố, kiểm tra của giám sát và làm lại giữ quyền và quy trình hiện có.

## Quyết định popup và báo sự cố — 24/11/2026, cập nhật sau cùng

- Thông báo không cần xác nhận nằm phía trên, có nút × để đóng; thay thế quy ước popup góc dưới/Thu gọn trước đây. Nhiều thông báo xếp riêng theo dialog, không chồng nhau.
- Hộp xác nhận thao tác ở giữa màn hình, Xác nhận màu xanh và Hủy màu đỏ. Màu nút xác nhận này thay thế ngoại lệ màu xác nhận hủy/chuyển phòng trước đây; màu nút mở thao tác giữ nguyên. Hủy hoặc đóng không gửi API; khóa thao tác khi đang xử lý.
- Cảnh báo vượt giờ phân ca dùng hộp xác nhận. Hủy giữ lựa chọn nhưng chưa cho lưu; đổi ngày/nhân viên hoặc phiên số giờ phải xác nhận lại.
- Form tạo báo sự cố bỏ cả Mức ảnh hưởng và Ghi chú theo trả lời trực tiếp của người dùng. Tự chọn mức ảnh hưởng hoạt động đã cấu hình; API không bắt buộc ghi chú kể cả cấu hình cũ RequireNote=true. OM không còn checkbox bắt buộc ghi chú. Các ghi chú xử lý/kiểm tra ở bước sau giữ quy tắc hiện hành.
- Trong **Báo cáo sự cố phòng**, chọn **Sự cố khác trong phòng** ngay tại **Loại báo cáo** khi chi nhánh có loại báo hỏng đang bật. Người báo nhập mô tả bắt buộc. Hai nhóm **Vật tư tái sử dụng** và **Tài sản trong phòng** chỉ hiện khi báo hỏng hoặc thiếu đồ vật.
- Khi giám sát buồng phòng báo sự cố, phiếu chỉ hiện tên tài sản và vật tư. Mục **Tài sản trong phòng** ẩn mức độ và lời nhắc chặn phòng. Mục **Vật tư tái sử dụng** liệt kê thêm **Đồ dùng phòng dự phòng** của chi nhánh. Mỗi món chỉ xuất hiện một lần. Món đủ điều kiện báo theo phòng hoặc lượt thay đồ dùng quy trình vật tư. Các món có nhãn **Báo sự cố chung** ghi nhận tên và số lượng để giám sát xác minh, không phát sinh giao dịch kho.


Xóa ca cấu hình (24/11/2026): nút Xóa ca màu đỏ mở dialog xác nhận, dùng cơ chế ngừng sử dụng hiện có (IsActive=false), giữ lịch sử. Mặc định chỉ hiện ca đang dùng; bật Hiện ca đã xóa / ngừng sử dụng để xem lại. Backend giữ SHIFT_MANAGE, branch, row version, audit và chặn PLANNED/WORKING trước khi ngừng ca. Không xóa phân công hoặc chấm công.

Kho chi nhánh (24/11/2026): hiển thị tên kho hoạt động ở đầu trang; bảng STT, vật tư, tồn cơ sở, đơn vị, tối thiểu, thao tác. Không lặp tên kho/mã vật tư/biến động cuối trong bảng. Tồn dưới tối thiểu tô đỏ kèm chữ để không phụ thuộc riêng màu. OM có ROOM_SUPPLY_CONFIG sửa tối thiểu trong dialog ngay tại tồn kho, kiểm tra version và đồng bộ cấu hình mà giữ phiên bản ca đã mở. Nút xem kho chi nhánh khác chỉ cho chọn chi nhánh có INVENTORY_VIEW trong hồ sơ, không tự mở rộng quyền. OM có trang Lịch sử yêu cầu vật tư riêng với phân loại chứng từ và tìm/lọc. Kho cũ inactive giữ lịch sử, không hiện trong tồn kho hoạt động.

Áp dụng khi bổ sung/sửa trang tại `frontend/src/compact`. Duy trì lựa chọn đã được người dùng chấp nhận; không dùng thay đổi giao diện để thay đổi quyền, phạm vi chi nhánh hoặc trạng thái nghiệp vụ.

## Tiếp nhận tài liệu mới

Quyết định 24/11/2026: trạng thái phòng BLOCKED hiển thị là “Bảo trì”, giữ nguyên mã và quy tắc nghiệp vụ. Nút Hủy đặt phòng (và xác nhận hủy) màu đỏ; Chuyển phòng (và xác nhận chuyển) màu vàng, chữ tương phản. Các alert/notice dùng popup ở góc dưới, tự mở khi nội dung thay đổi, có nút Thu gọn/Mở ra. Giữ nút thử lại, nội dung lỗi và xác nhận vượt giờ; popup trong dialog vẫn thuộc form gốc. Nhiều thông báo xếp riêng trong từng dialog, có cuộn dọc khi thiếu chiều cao, không che nút đóng drawer hoặc tràn ngang trên điện thoại.

Menu **Yêu cầu nội bộ** của Lễ tân mở trang cùng tên (`#requests`). Liên kết cũ `#work` cũng mở trang này. Theo quyết định ngày 23/11/2026, Lễ tân dùng phạm vi cá nhân và xem sự cố ở mục riêng. Nhân viên xem yêu cầu do mình tạo hoặc được giao/đề nghị bàn giao cho mình; giữ lịch sử đã hoàn thành/hủy. Backend áp dụng cùng giới hạn cho danh sách, chi tiết, related, báo cáo và tổng quan; quyền BRANCH không tự cấp quyền điều phối. Người có thẩm quyền bộ phận chỉ xem thêm đúng bộ phận, quản lý vẫn cần grant và scope hợp lệ. Không đổi grants. Lễ tân gộp Đang dọn dẹp vào Cần dọn dẹp ở tab, số đếm và nhãn phòng; lifecycle dọn phòng vẫn giữ nguyên. Đặt/hủy đặt/nhận/trả/chuyển phòng chỉ thực hiện khi đã bắt đầu ca cùng chi nhánh, còn trong giờ ca và chưa kết thúc. UI lấy canOperate từ API, cập nhật định kỳ; API kiểm tra lại trong transaction khi ghi.

Quyết định 23/11/2026: checklist dùng bản giấy do người dùng tự quyết định; đề xuất OM cấu hình/gán checklist theo hạng phòng đã hủy. Giám sát ghi Đạt/Không đạt và ghi chú ngay trên công việc chờ kiểm tra, không tạo phiếu thủ công. Không đạt bắt buộc ghi chú, chuyển luồng làm lại hiện có; Đạt kiểm tra độc lập, version, chu kỳ phòng và các lỗi cũ. Lịch sử điện tử cũ được giữ. Thay đổi trigger cho bằng chứng kiểm tra giấy phải áp dụng bằng script được duyệt trước khi dùng Production.

Nhân viên buồng phòng không nhập lý do khi nhận/bắt đầu/gửi hoàn thành, không cập nhật phần trăm tiến độ. Bàn giao chỉ trước lần bắt đầu đầu tiên, kể cả công việc hiện đang tạm dừng cũng không được bàn giao. Workspace buồng phòng ẩn mã kỹ thuật. Tab Đã làm theo ngày lấy ngày gửi hoàn thành theo múi giờ chi nhánh; không dùng ngày tạo và không coi chờ kiểm tra là đã nghiệm thu.

Theo chỉ dẫn ngày 22/11/2026: xem xét tài liệu yêu cầu có chọn lọc, không áp dụng nguyên xi. UX đã chốt trong phiên và tài liệu này tiếp tục được giữ, kể cả khi đề xuất mới khác cách bố trí. Áp dụng tương tự cho các tài liệu tiếp theo. Đối chiếu nghiệp vụ, quyền và mã hiện có; ghi rõ phần áp dụng, phần không áp dụng và phần cần làm rõ. Không tự cấp quyền hoặc thay đổi dữ liệu để đáp ứng một màn hình.

Department Head: nhóm điều hướng riêng chỉ áp dụng khi vai trò hoạt động tại chi nhánh là DEPT_MANAGER; từng menu vẫn phải có quyền tương ứng. Tài khoản đa vai trò giữ các chức năng đã được cấp. Nhân sự phục vụ phân ca chỉ đọc ứng viên theo ca/ngày và lịch tuần, không dùng API `/users`. Phòng/tồn kho là liên kết tham khảo từ Tổng quan. Khả năng duyệt vật tư lấy từ backend, không suy ra chỉ bằng role hoặc MR_APPROVE_L1.

## Bố cục

Từ 01/01/2027 Tổng quan cá nhân của nhân viên buồng phòng không còn nút **Dọn phòng & làm lại**, **Công việc khác** và phần **Vật tư của tôi** (xem ở menu trái). Các thẻ số liệu nhỏ, hai thẻ một hàng trên điện thoại; bấm cả thẻ **Làm lại đang mở** hoặc **Thông báo chưa đọc** để mở danh sách.

Trên Tổng quan cá nhân, thẻ công việc đặt tiêu đề và biểu tượng phía trên số lượng, danh sách và nút mở. Các thẻ tự xuống hàng theo chiều rộng màn hình. Giữ nguyên bộ lọc công việc cá nhân, quyền truy cập và thống kê ca làm.

Lịch cá nhân (23/11/2026): chọn ngày, Ngày trước/Ngày sau/Hôm nay, chỉ hiện ca chưa hủy trong ngày đã chọn; tiêu đề Công việc. Ca đang hoạt động vẫn có nút kết thúc khi xem ngày khác. Lịch quản lý giữ điều hướng tuần. HK Staff không có danh sách phòng riêng; xem phòng và checklist trong công việc được giao. Công việc khác giữ riêng OPERATIONAL, lọc assignedToMe, mô tả rõ là việc vận hành ngoài dọn phòng; không nhập chung lifecycle với CLEANING/REWORK và không thay đổi grants.

Giám sát buồng phòng (23/11/2026): sidebar gộp Phân công dọn phòng, Kiểm tra phòng, Xử lý làm lại vào Công việc với ba tab giữ lifecycle và quyền riêng; liên kết cũ vẫn mở đúng nội dung. Lịch làm việc có mục riêng, dùng Workday OWN hiện có để xem và bắt đầu/kết thúc ca cá nhân. Mọi dashboard có ATTENDANCE_RECORD hiển thị bảng Ca làm của tôi cho tuần/tháng hiện tại, theo chi nhánh đang chọn và múi giờ chi nhánh. Ca đã làm là ca ENDED có đủ giờ vào/ra; giờ đã làm tính từ chênh lệch thực tế, không dùng độ dài ca dự kiến hay timer công việc. Ca WORKING hiển thị riêng, không cộng giờ chưa kết thúc. Không tự thêm ATTENDANCE_RECORD cho vai trò thiếu quyền. Lễ tân có liên kết Tổng quan để xem bảng này mà không cần DASHBOARD_VIEW.

Phân ca Department Head (23/11/2026): chọn Bộ phận trước rồi mới chọn Đối tượng; danh sách đối tượng lấy từ nhân sự/role đang hoạt động của bộ phận tại chi nhánh, đổi bộ phận phải bỏ đối tượng cũ. Backend kiểm tra cùng quan hệ khi lưu cấu hình ca. Phân công có phạm vi ngày, tuần (thứ Hai–Chủ nhật, kể cả qua tháng/năm) hoặc tháng. Cộng giờ ca đã phân chưa hủy, gồm ca đã kết thúc, trên mọi ca của nhân viên; vượt 8 giờ/ngày hoặc 40 giờ/tuần phải hiển thị tổng giờ và xác nhận rõ trước khi lưu. Xác nhận gắn với dữ liệu đã xem, lịch thay đổi phải xác nhận lại; vẫn kiểm tra trùng ca, scope, sức chứa, RowVersion và ghi audit. Đây là ngưỡng cảnh báo theo yêu cầu vận hành, không phải giờ timer công việc. Logo đăng nhập căn giữa thẻ, nền ảnh có lớp tối 55%.

Quyết định bổ sung 23/11/2026 về lễ tân: Sẵn sàng → Đặt phòng (RESERVED, Đã đặt) → Khách đến nhận phòng (OCCUPIED). Hủy đặt hoặc chuyển đặt khi khách chưa ở trả phòng nguồn về Sẵn sàng, không tăng lượt vệ sinh; phòng đích của chuyển đặt vẫn Đã đặt. Chuyển khách đã ở/trả phòng chuyển nguồn sang Cần dọn và tăng lượt vệ sinh. Không có ô lý do khi đặt/hủy đặt/nhận/trả; chuyển phòng và block vẫn giữ lý do. Các hành động mới dùng quyền Reception hiện có, không thêm grants. Đã đặt được hiển thị riêng; không tính vào phòng sẵn sàng để đón khách khác.

Ca WORKING tự kết thúc tại giờ hết ca theo múi giờ chi nhánh; tác vụ nền chạy mỗi 30 giây và Workday kiểm tra lại khi tải. Quyết định 25/11/2026: ca PLANNED chưa bắt đầu được tự đóng khi đến giờ kết thúc + 1 giờ, lưu CANCELLED cùng audit AUTO_CANCEL_EXPIRED; không tạo StartedAt/EndedAt giả. API đánh dấu expiredWithoutStart để lịch cá nhân và lịch quản lý vẫn hiển thị “Đã kết thúc · chưa vào ca”, không tính vào sức chứa và không cho bắt đầu/hủy lại. Phân công hủy thủ công vẫn ẩn khỏi lịch. Hệ thống ghi audit AUTO_END (không giả danh nhân viên); lịch sử cá nhân hiển thị sự kiện này. Chỉ cho bắt đầu trong khoảng giờ của ca; giao diện cá nhân cập nhật mỗi 30 giây khi không mở form/chi tiết.

Quyết định bổ sung ngày 23/11/2026: logo login dùng PNG nền trong suốt; focus ô nhập mảnh, không che chữ và vẫn rõ khi dùng bàn phím. Hồ sơ cá nhân mở từ tên tài khoản trên navbar cho mọi vai trò. Cấu trúc khách sạn dùng cây chi nhánh/tầng/khu/phòng, có form liên hệ chi nhánh. Reception gom chờ dọn/chờ kiểm tra/cần làm lại thành nhãn Cần dọn dẹp ở bảng phòng, tách Đang dọn dẹp; giữ thông tin block, không đổi lifecycle backend. Không hiện tạo sự cố cho Reception. Phân trang dùng chung hiển thị khoảng bản ghi/tổng.

Admin tạo tài khoản không nhập mã nhân viên, chọn chi nhánh ngay trong form; mật khẩu 8–128 ký tự có checklist tiêu chí. Các danh mục có mã được sinh phía server khi tạo. Phân ca Department Head hỗ trợ nhiều người và ngày trong tháng; không mặc định coi ngày lễ là ca nghỉ. OM xem tài sản theo phòng, một thanh Tốt/Hỏng/Khác và thống kê công việc theo ngày/tuần/tháng, mặc định ngày. Mọi nút cấu hình tiếp tục theo permission thực tế.

- Ô nhập một dòng (tìm kiếm, ngày, số, văn bản) và dropdown dùng chung `--control-height` (31px), `--control-padding` và `--control-font-size` với nút bấm trên mọi trang. Giữ chiều rộng responsive theo bố cục; textarea, checkbox, radio và danh sách chọn nhiều dòng giữ kích thước riêng.
- Nút thao tác dùng token `--button-height` (31px, giảm khoảng 30% từ 44px), `--button-padding`, `--button-font-size` và `--button-icon-size`. Áp dụng đồng nhất cho nút tạo/lưu, phân trang, tab, liên kết dạng nút và menu; giữ chữ 12px để dễ đọc. Thẻ nội dung có thể bấm (phòng, tầng, nhân sự trong lịch) vẫn theo bố cục riêng; không thu nhỏ toàn trang hoặc ô nhập liệu bằng transform/zoom.
- `PageTitle` chỉ hiển thị tiêu đề trang một lần trong thanh điều hướng. Bỏ mô tả đầu trang, giữ hướng dẫn tại thao tác liên quan.
- Dùng biểu tượng X có tên truy cập “Đóng” trên hộp thoại. Nút **Kết thúc ca** có nền xanh lá và chữ trắng.
- Trạng thái và các nút xử lý trong chi tiết công việc, yêu cầu nằm cùng hàng. Trên màn hình hẹp, hàng dài có thể cuộn ngang trong hộp thoại.
- Trong **Yêu cầu nội bộ**, hiển thị phiếu vật tư và phiếu đồ vải, ẩn công việc phối hợp bàn giao tự sinh liên kết với phiếu đồ vải.
- Chi nhánh hiện tại và Đổi khách sạn nằm trong `BranchContext` dưới logo sidebar dùng chung cho mọi vai trò; không lặp lại trong nội dung. Sidebar thu gọn vẫn có biểu tượng đổi khách sạn; mobile mở menu để chọn.
- Khoảng cách đầu trang dùng `--page-top-gap` (12px) và `--control-gap` (12px) trong `task-ux.css`. Trang tài khoản có thanh bộ lọc sticky riêng bắt đầu ngay dưới navbar.
- Dùng `PageToolbar` cho bộ lọc/tìm kiếm và `actions` cho các nút tạo. Tránh để nút tạo thành một hàng riêng phía trên bộ lọc. Toolbar danh mục, phòng và lịch có bố cục chuyên biệt đã được kiểm thử.
- Không chèn hàng trống sau khi tiêu đề đã chuyển lên navbar. Không thêm lại nút Làm mới; có Thử lại khi lỗi và tải lại dữ liệu sau khi lưu.
- Nút quay lại bên trái, tìm kiếm bên phải ở danh sách phòng. Khi màn hình hẹp, cho các nhóm xuống hàng; không thu chữ/nút đến mức khó bấm hoặc dùng overflow hidden để che lỗi.
- Bảng/lịch dài cuộn trong khung riêng; tiêu đề cột luôn thấy được dưới navbar/bộ lọc. Toàn bộ trang không được tràn ngang ở 375px.

## Trạng thái và tương tác

- HK Staff chỉ có HK_STAFF tại chi nhánh dùng 6 nhóm cá nhân (đã bỏ danh sách phòng riêng); không dùng role ID để cấp quyền. Dashboard gọi `insights/personal`, không yêu cầu DASHBOARD_VIEW. Việc dọn/làm lại và công việc khác dùng `assignedToMe=true` để giữ lịch sử đã hoàn thành, không bật xem toàn nhánh. Tìm kiếm/sắp xếp/lọc ngày chạy trước phân trang. Khung chi tiết dùng drawer, các form tiến độ/hoàn thành/ghi chú/minh chứng nằm trong drawer; tạo yêu cầu/sự cố/vật tư dùng modal. IR dùng capability của backend để hiện thao tác điều phối; vật tư chỉ người tạo được sửa/gửi/hủy. Kết quả Inspection là thông tin chỉ đọc trong Cleaning/Rework; không cấp INSPECTION_VIEW/PERFORM cho HK Staff. Lịch cá nhân tiếp tục dùng Workday OWN; chỉ người được giao được ghi checklist/tiến độ và minh chứng công việc.
- Giám sát: mặc định mở Phòng cần tạo việc, gồm phòng đang cần dọn nhưng chưa có công việc housekeeping đang mở; không liệt kê phòng có khách, inactive hoặc đang bị chặn. Tìm phòng trước phân trang 25 dòng. Chọn phòng mở modal tạo yêu cầu, điền sẵn thông tin phòng. Theo quyết định ngày 23/11/2026, chọn nhân viên dọn phòng thay bộ phận; bắt buộc nhân viên HK_STAFF có CLEANING_EXECUTE, tài khoản hoạt động và thuộc chi nhánh. Người tạo có CLEANING_ASSIGN và nhân viên nhận đều phải có ca WORKING đã bắt đầu, chưa kết thúc, đúng ngày và trong giờ ca theo múi giờ chi nhánh. API kiểm tra lại khi lưu; tạo và phân công cùng transaction, không mở thêm bước phân công. Bộ phận lấy từ ca của người nhận. Phân công lại và bàn giao Cleaning cũng kiểm tra ca của người nhận. Phòng đã có việc không xuất hiện lại trong danh sách tạo; nhóm công việc cũ giữ riêng. Lựa chọn phòng được kiểm tra lại bằng version và điều kiện thực tế trong transaction, không dùng bằng chứng vệ sinh cũ sau checkout.
- Giữ loading/error/empty rõ ràng qua `State` và `Empty`; lỗi có Thử lại khi có thể tải lại. Nếu chỉ tìm trong dữ liệu trang hiện tại, ghi rõ “Tìm trong trang”. Không có kết quả tìm kiếm phải có thông báo và cách xóa tìm kiếm.
- Phân trang có tổng bản ghi, trang hiện tại/tổng trang, khóa Trước/Tiếp đúng biên. Đổi bộ lọc danh sách đầy đủ phải về trang đầu; đếm và lọc trước khi cắt trang.
- Trang **Nhân sự** của Quản lý vận hành lọc theo tên hoặc mã nhân viên, bộ phận, chức vụ và ca làm việc. **Chức vụ** lấy từ các vai trò đang có trong danh sách nhân sự của chi nhánh. Nhân viên có nhiều chức vụ chỉ xuất hiện một lần khi chọn một trong các chức vụ đó.
- Phòng: 15 ô/trang, desktop 5 cột × tối đa 3 hàng; tablet/mobile giảm số cột. Phòng có khách phải có nhãn Có khách, vẫn giữ cảnh báo vệ sinh/chặn khi cần. Lễ tân không có dashboard.
- Trên **Tình trạng phòng**, lễ tân có thể kết hợp số phòng, tầng, sức chứa chính xác và hạng phòng. Các tab trạng thái đếm phòng khớp các điều kiện này trước phân trang. **Xóa bộ lọc** đưa danh sách về tất cả phòng ở trang đầu.
- Bảng phòng lễ tân hiển thị 4 cột trên màn hình rộng, 15 phòng mỗi trang. Mỗi thẻ có vạch màu trạng thái và mở được chi tiết. Lễ tân trong ca có quyền tương ứng có thể **Check in**, **Check out** và **Báo sự cố** ngay trên thẻ.
- Lễ tân tích trực tiếp trên thẻ phòng. Phòng đầu tiên xác định thao tác check in hoặc check out. Có thể chọn thêm từng phòng hoặc chọn tất cả phòng đủ điều kiện theo bộ lọc trên mọi trang. Đổi bộ lọc sẽ xóa lựa chọn. Bấm **Check in các phòng đã chọn** hoặc **Check out các phòng đã chọn** để xem số lượng và danh sách phòng. **Hủy** để sửa lựa chọn hoặc **Xác nhận** để gửi. Hệ thống liệt kê kết quả từng phòng nếu có lỗi.
- Lịch quản lý chỉ xem từng đối tượng; không có Tất cả đối tượng/Lịch toàn chi nhánh. Mặc định chọn nhóm đầu tiên có dữ liệu, giữ lựa chọn khi chuyển tuần; danh sách rỗng hiển thị Chưa có đối tượng. Lịch cá nhân giữ nguyên phạm vi của người dùng.
- Dùng `Dialog` chung; click khoảng trắng bên trong không đóng form. Chỉ click ngoài, Escape hoặc nút Đóng mới yêu cầu đóng; callback vẫn kiểm tra thao tác đang chờ. Khóa cuộn nền khi dialog mở, trả focus về nút mở khi đóng.
- `Catalog.onFinish(saved)` phân biệt lưu thành công và hủy/đóng. Chỉ làm mới danh sách cha khi `saved` đúng để tránh mất focus và tải lại vô ích.
- Chuyển route/chi nhánh bắt đầu ở đầu trang. Skip link chỉ chuyển focus vào main, không thay hash route. Chuyển động tuân theo prefers-reduced-motion.

## Kiểm tra trước khi bàn giao

### Quản lý vận hành

- Profile chỉ có OPERATION_MANAGER tại chi nhánh hiện tại dùng 8 nhóm điều hướng; mỗi nhóm và thao tác vẫn kiểm tra grant thực. Hồ sơ đa vai trò giữ điều hướng chung.
- Buồng phòng và Bảo trì & sự cố dùng lại Work, chỉ liệt kê các loại việc thuộc nhóm. Mặc định xem trong phạm vi quyền, không tự bật mine vì thiếu quyền phân công. Tìm kiếm/lọc chạy trước phân trang trên API, đổi nhóm xóa lọc trạng thái cũ.
- Kho & vật tư, Báo cáo & nhật ký dùng tab trong trang. Không thêm trang quản trị nhân sự, lịch hay quyền chuyên môn cho OM.
- Dashboard chỉ hiển thị thống kê hiện tại có quyền đọc, không giả lập xu hướng theo thời gian. Cần chú ý lấy tối đa 5 việc quá hạn mỗi nhóm.
- Nhật ký chỉ trả metadata, tìm theo hành động/loại/mã đối tượng, 100 dòng mỗi lần. Không giả tổng bản ghi khi API chưa trả tổng.
- Tài sản dùng editor Catalog chung; thay vị trí/tình trạng phải qua action endpoint, không sửa vòng qua catalog. Phòng có khách vẫn xuất hiện trong lọc Đang chặn nếu có block đang hiệu lực.

Từ `frontend`, dùng Vite tại `http://127.0.0.1:5186` (hoặc đặt `UX_BASE` cho kiểm thử navbar):

```powershell
npm run build
npm run test:compact:ux
```

Bộ UX dùng Playwright + Edge và chặn API bằng fixtures; không login, gửi email hay ghi database thật. Kiểm tra 16 tuyến trang ở 1440/768/375, các dashboard theo vai trò, phân trang tài khoản/phòng, cấu hình, lịch, sticky header, dialog và bàn phím. Các test chuyên biệt có cấu hình URL riêng trong file; dùng server 5186 cho cả bộ.

Theo mặc định, `npm test` kiểm tra giao diện trực tiếp và nạp mã kiểm thử trong bộ nhớ. Đặt `COMPACT_UI_ARTIFACTS` thành đường dẫn thư mục nếu cần lưu ảnh. Bộ `test:compact:ux` lưu ảnh và `verification.json` trong các thư mục con `navbar-page-titles`, `reception-rooms`, `structure-settings`, `workday-filter` và `dashboard-pagination` dưới thư mục này hoặc `%TEMP%/hotelops-ui` trên Windows. Thay đổi API hoặc dữ liệu cần kiểm chứng riêng với máy chủ và cơ sở dữ liệu.
# Storekeeper — CompactDB, 23/11/2026

- Storekeeper có 8 nhóm điều hướng, từng nhóm/nút vẫn kiểm tra grant hiện hành. Dashboard kho dùng `INVENTORY_VIEW`; không bổ sung `DASHBOARD_VIEW`. Lịch cá nhân dùng Workday chung, truy cập từ dashboard.
- Danh mục vật tư mặc định mở mặt hàng, tìm kiếm trên toàn bộ danh mục trước khi phân trang; tên nhóm/đơn vị được giải mã. Chi tiết mặt hàng và biến động kho dùng drawer. Giữ ngoại lệ danh mục mặt hàng dùng chung V10 đang có; kho và định mức luôn theo chi nhánh.
- Tồn vật lý lấy từ ledger; các cặp vật tư/kho có định mức nhưng chưa có giao dịch vẫn hiện tồn 0. Không dựng số lượng giữ chỗ/khả dụng khi schema chưa có. Cảnh báo thấp chỉ tính khi có định mức.
- Chứng từ có tìm kiếm, lọc ẩn mặc định, trạng thái/ngày/sắp xếp và phân trang server 25 bản ghi. Trạng thái chuyển kho tính từ các phiếu nhận được lọc trước phân trang.
- Tạo, sửa dòng, kiểm đếm, duyệt, ghi sổ, đóng và tạo chứng từ liên kết dùng modal; chi tiết/lịch sử dùng drawer. Không mở form dưới bảng. Không báo thành công trước phản hồi backend; lỗi cập nhật số liệu mới và giữ thông báo để xử lý.
- MR đã duyệt → tạo phiếu ISSUE từ dòng nguồn và số lượng còn được cấp → xác nhận ghi sổ. Replenishment → tạo RECEIPT → ghi sổ. Bản nháp không tăng/giảm tồn. Không có nút duyệt MR cho Storekeeper.
- Trả/điều chỉnh/đảo giữ phê duyệt độc lập hiện có. Sau duyệt không sửa dòng. Ghi sổ kiểm tra lại tồn, nguồn, lượng còn lại và version trong transaction. Đảo ISSUE/RECEIPT tính lại trạng thái MR/Replenishment nguồn; không sửa header chứng từ đã post. Không đảo trực tiếp chứng từ có giao dịch phụ thuộc đã post.
- Giữ chặn chuyển liên chi nhánh. Không thay đổi role/grant/schema để vượt điều kiện workflow. Kiểm tra chỉ đọc dữ liệu chính cho thấy DVBV và DVCT mỗi nơi chỉ có một tài khoản có các quyền trả/điều chỉnh/đảo: cần giải quyết nhân sự/phê duyệt bên ngoài thay đổi này trước khi chạy các nghiệp vụ cần hai người trên primary.

## Maintenance Lead

- Giữ navbar có tiêu đề, chi nhánh dưới logo và controls gọn của toàn hệ thống. Tám nhóm chuyên môn đều kiểm tra grant; lịch cá nhân là liên kết phụ. Không thêm quyền quản trị, kho hay lập ca.
- Công việc và sự cố dùng lại Work với tìm/lọc/sắp xếp/phân trang API. Bảng có thiết bị, ưu tiên và người phụ trách thật; chi tiết bên phải. Phân công, đổi người, triage, escalation và review dùng modal. Escape đóng modal trên cùng, giữ drawer phía dưới.
- Với Trưởng đội bảo trì, chi tiết công việc bảo trì ẩn hai nút **Phân công** và **Hủy công việc**. Trưởng đội có thể **Tiếp nhận và giao sửa chữa** trên phiếu sự cố phòng khi đủ điều kiện.
- Trang nghiệm thu luôn lọc COMPLETED kể cả sau Đặt lại; chỉ có Chấp nhận hoặc Yêu cầu xử lý lại khi đủ quyền/trạng thái. Reopen trở về PENDING theo contract hiện tại, giữ lịch sử và không giả lập trạng thái REWORK. Người từng thực hiện không tự nghiệm thu hoặc yêu cầu làm lại bằng quyền review.
- Từ sự cố đang mở tạo công việc liên kết bằng transaction, key và version. Mỗi sự cố chỉ có một việc sửa đang mở hoặc chờ nghiệm thu. Với sửa chữa sự cố phòng, trưởng đội xác nhận trên phiếu sự cố theo quy trình bên dưới.
- PM có tìm/lọc ẩn/sắp xếp/phân trang, modal tạo/sửa/dừng và drawer lịch sử các lần phát sinh. Giữ mã/loại/chi nhánh, checklist snapshot và lịch sử đã dùng. Ngày giờ SQL được hiểu là UTC trước khi chuyển sang datetime-local, tránh lệch 7 giờ khi chỉ sửa tên.
- Dashboard lấy 12 chỉ số theo branch/domain grants; COMPLETED chờ nghiệm thu vẫn nằm trong tổng bảo trì chưa đóng. Không cộng Incident vào Maintenance. Nhân viên & Ca trực chỉ dùng ứng viên đủ quyền thực thi và dữ liệu ca/timer thật; chưa có ca không được hiển thị là đang trong ca.
- Kế hoạch đến hạn được scheduler hiện có tạo công việc; không chạy bảo trì giả từ UI. Worker local vẫn tắt theo cấu hình đang dùng, không tự bật để phát sinh dữ liệu primary.

## Maintenance Staff

- Bảy nhóm điều hướng cá nhân dùng capability thực tế: tổng quan, bảo trì, sự cố, thiết bị, vật tư/yêu cầu, lịch và thông báo/lịch sử. Giữ navbar, chi nhánh dưới logo, control compact, filter ẩn mặc định, phân trang/sắp xếp server và drawer bên phải. IR và công việc vận hành là tab phụ, không gộp lifecycle với bảo trì.
- Dashboard dùng `insights/personal?maintenance=true`, chỉ tính assignment của người đang đăng nhập. COMPLETED là **Chờ nghiệm thu**; CLOSED có verifiedAt mới tính đã nghiệm thu. Công việc đã đóng được mở lại cần assignment mới; lịch sử cá nhân vẫn giữ lần thực hiện cũ.
- Nhận/start/pause/resume/progress/complete dùng modal và contract Work hiện hữu; minh chứng chỉ ghi khi đang được giao và chưa kết thúc. Hiển thị lý do/kết quả review, lịch sử, ghi chú thực hiện và MR liên kết. Nhãn lịch sử công việc không dùng nhãn bắt đầu/kết thúc ca.
- Trong công việc được giao, nhân viên dùng nút −/+ hoặc nhập số lượng từng vật tư thuộc nhóm bảo trì. Hệ thống xác định kho và bộ phận, gộp các dòng có số lượng dương vào một phiếu chờ thủ kho chi nhánh duyệt. Gửi lại cùng nội dung sau lỗi kết nối dùng cùng mã thao tác. Tồn kho chỉ thay đổi khi thủ kho xác nhận xuất.
- Trong báo cáo sửa chữa, **Thay ảnh** và **Xóa ảnh** có cùng kích thước. Nút **Xóa ảnh** có nền đỏ.
- Role thực tế chưa có INCIDENT_CREATE và IR_CREATE: cho xem và thực thi công việc được giao theo INCIDENT_MANAGE/IR_PROCESS, không hiện nút tạo. Điều phối Incident cần INCIDENT_TRIAGE; IR route/assign cần thẩm quyền bộ phận hiện hữu. Không cho nhân viên tự bàn giao/reassign bảo trì hoặc nghiệm thu.
- Decline chưa có transition/API hợp lệ trong CompactDB. Không hiện nút từ chối và không tạo enum/lifecycle mới. Workday vẫn OWN, thiết bị chỉ đọc, inbox chỉ trả thông báo người nhận.

## Housekeeping Supervisor

- Giữ 11 grants thực tế; bảy nhóm điều hướng theo permission. Role chỉ chọn workspace trình bày, backend vẫn kiểm tra permission/branch/assignment. Lịch cá nhân dùng màn hình chung và ATTENDANCE_RECORD OWN; không thêm SHIFT_MANAGE/USER_VIEW.
- Tổng quan HK lấy snapshot, workload, chờ kiểm tra và ưu tiên từ API riêng. Phân biệt phòng có khách, mức sẵn sàng vệ sinh và chặn vận hành. KPI thiếu quyền được bỏ qua, không hiển thị số 0 giả.
- Phòng giữ grid 5 × 3 và drawer, bổ sung bảng/tầng/vệ sinh/có khách/chặn; liên kết công việc theo turnover hiện tại. Không tạo check-in/out hay room release/unblock cho giám sát.
- Phân công giữ danh sách phòng cần tạo việc, các hàng đợi và modal giao nhân viên. Phiếu kiểm tra nhận đúng công việc gốc từ liên kết, không giới hạn ở 100 công việc đầu. Chi tiết và lịch sử dùng drawer; hành động dùng modal, bộ lọc mặc định đóng.
- Tái kiểm tra chỉ mở sau lần làm lại được gửi sau kết luận không đạt gần nhất. Tái kiểm tra không đạt cho phép tạo lượt làm lại tiếp theo, giữ toàn bộ phiếu cũ và chặn công việc thực hiện song song. Không phân công lại công việc đã gửi kiểm tra/kết luận. Resolve finding cần cả INSPECTION_PERFORM và DEFECT_RESOLVE, đúng root/branch/turnover và người xác minh độc lập.
- Mẫu checklist đã công bố bị khóa bởi trigger hiện hành. Màn hình cho xem và tạo phiên bản mới cùng mã/loại, không sửa lịch sử hoặc giả lập ngừng mẫu. Khả năng kích hoạt/ngừng mẫu đã công bố còn bị chặn bởi contract database.
- Nhân viên/ca đọc từ ứng viên CLEANING_ASSIGN cùng Workday thực tế; trạng thái tài khoản cạnh tên, ca dựa trên giờ vào/ra, không suy diễn ACTIVE là đang làm. Danh sách ứng viên giữ giới hạn 200 của contract hiện hữu.

## Owner

- Giữ 12 grants ALL thực tế, role assignment global. Không thêm membership hay quyền ghi để hỗ trợ toàn hệ thống. Giao diện Owner có 7 nhóm được cấp quyền; nhóm audit thứ tám ẩn vì không có AUDIT_VIEW. Mỗi nhóm/tab vẫn kiểm tra grant, không dùng tên role làm authorization backend.
- Bộ chọn phạm vi dưới logo có Tất cả / từng chi nhánh, chỉ đổi truy vấn đọc. Tất cả được gửi bằng branchId vắng mặt, không coi số 0 là ID database. API kiểm tra ALL trên từng permission; ALL của DASHBOARD/REPORT không mở rộng VIEW chỉ có BRANCH. Chọn phạm vi mới tải lại dữ liệu và đưa trang về đầu.
- KPI hiện tại tách khỏi phát sinh/hoàn thành trong khoảng ngày. COMPLETED bảo trì còn chờ nghiệm thu; Incident RESOLVED còn chờ đóng. SLA chưa đóng theo DueAt giữ định nghĩa hiện hành; không cộng Incident vào Maintenance. Mốc thời gian SQL UTC được đổi sang ngày địa phương trước khi gom ngày/tuần/tháng.
- So sánh chi nhánh có cards, bảng, biểu đồ và drawer chỉ đọc. Phòng dùng grid 15 ô, metadata chi nhánh/tầng/loại/sức chứa; occupancy, cleaning, inspection và block được trình bày riêng. Block tương lai không tính là đang hiệu lực. Công việc, tài sản, kho và chứng từ dùng lại workspace/drawer hiện có với phạm vi đọc mở rộng.
- Báo cáo danh sách lọc theo ngày tạo; cột hoàn thành/nghiệm thu là mốc riêng. Phòng/tài sản/tồn/PM là snapshot hiện tại, không giả số dư quá khứ. Chỉ số hoàn thành dashboard lấy CompletedAt trong kỳ độc lập với ngày tạo. Biểu đồ có tên nhánh/đơn vị và phạm vi thời gian; không suy diễn doanh thu/lợi nhuận.
- PM chỉ đọc qua REPORT_VIEW + MAINTENANCE_VIEW, không cần PM_MANAGE. Báo cáo nhân sự chỉ trả tổng hợp theo chi nhánh/bộ phận và các ca thực tế; tỷ lệ có mẫu số, không dùng USER_VIEW/SHIFT_MANAGE/ATTENDANCE_RECORD.
- Chứng từ báo cáo chỉ có link vào domain đã được cấp quyền; không đưa Replenishment vào báo cáo Owner khi thiếu REPLENISHMENT_VIEW. CSV bảng so sánh gồm các chi nhánh trong phạm vi hiện tại; CSV danh sách xuất đúng trang đang hiển thị. UTF-8, escape đúng và vô hiệu hóa formula trong ô văn bản; không xuất dữ liệu khách/credential.
- Lời mời bàn giao cũ không cấp quyền thực thi: Work quyết định bàn giao kiểm tra lại execute grant; Asset acknowledgment cần đường quyền nghiệp vụ tại chi nhánh hoặc quyền quản lý/chuyển tài sản hiện hành. Global ASSET_VIEW thuần giám sát không đủ. Không đổi role_permissions hoặc bypass concurrency/lifecycle.

## Quyết định 23/11 — dọn phòng và khắc phục
- Trang `#staff` của Giám sát đổi thành Lịch sử vệ sinh, thay bảng Nhân viên & Ca trực. Lọc theo ngày gửi hoàn thành tại múi giờ chi nhánh, có Ngày trước/Ngày sau/Hôm nay; hiển thị dọn phòng và làm lại, phòng, người hoàn thành, thời điểm và trạng thái. Bấm tên công việc để mở chi tiết. Lịch làm việc vẫn ở trang riêng. Mobile xếp dòng có nhãn, không cuộn ngang.
- Hạn dọn 10–30 phút tính từ lúc phân công, quá hạn ghi audit hệ thống một lần/lượt giao. Nhân viên bắt đầu trực tiếp và báo hoàn thành; không báo sự cố/tải bằng chứng/bàn giao sau nhận. Mobile dùng hàng công việc có thể chạm, không tràn ngang.
- Sự cố phòng gồm hỏng/thiếu đồ đã gán vào phòng. Head cấu hình và duyệt, bảo trì/kho khắc phục, Head gửi giám sát kiểm tra giấy. Kho tiếp nhận trực tiếp phiếu khắc phục đã được Head duyệt; phiếu thường vẫn duyệt độc lập. Kiểm tra đạt mở lượt Cần dọn dẹp lại, không READY; nhiều sự cố giữ block đến khi tất cả đạt.

## Quyết định 23/11 — cấu hình

- Admin dùng công tắc xanh/đỏ tại danh sách, không checkbox trạng thái trong form chỉnh sửa. Bộ phận và hạng phòng có mô tả/trạng thái. Chỉ Admin ẩn khối chọn chi nhánh dưới logo.
- Trưởng bộ phận có trang Cấu hình nội bộ riêng: tab Yêu cầu nội bộ và Báo cáo phòng. Dùng bảng gọn với công tắc xanh/đỏ, form chỉnh sửa ngắn; không dùng modal chứa nhiều thẻ cấu hình lớn hoặc checkbox phóng to.
- Loại yêu cầu nội bộ có tên, mô tả, bộ phận nhận mặc định và bật/tắt theo chi nhánh. Khi tạo yêu cầu, chọn loại điền bộ phận nhận mặc định, người tạo vẫn có thể đổi bộ phận trong phạm vi hợp lệ. Loại đã tắt không nhận yêu cầu mới; yêu cầu cũ và lịch sử giữ nguyên. Chi nhánh chưa cấu hình loại giữ cách tạo trước đó.
- Cấu hình dùng danh mục WORK_CATEGORY hiện có, version và audit; không thêm schema hay grant. Head cần IR_PROCESS/IR_VIEW theo chi nhánh, báo cáo phòng giữ INCIDENT_TRIAGE. Trên điện thoại bảng xếp thành từng dòng có nhãn và không tràn ngang.

## Quyết định 24/11 — dashboard và nhóm yêu cầu

- OM gộp Cấu hình ca, Cấu hình vật tư và Cấu hình nội bộ vào một menu Cấu hình, route `#configuration`, gồm tab Ca làm việc / Vật tư phòng / Yêu cầu nội bộ / Báo cáo phòng. Tab theo grant hiện có; báo cáo phòng cần cả quyền cấu hình và quyền đọc loại báo cáo. Nút Cấu hình ca ở Lịch làm việc đi thẳng `#configuration?tab=shifts`, có Quay lại lịch. Giữ deep-link `#supply-config`, `#internal-settings` và `?tab=room`; tải lại giữ tab, đổi chi nhánh làm mới dữ liệu/form. Nhóm A/B/C vẫn nằm trong tab Vật tư phòng. Admin và các vai trò khác giữ điều hướng hiện có.

- Cấu hình vật tư OM chia ba tab A (Vật tư cấp theo ca), B (Đồ dùng bền), C (Thiết bị sửa chữa bên ngoài), kèm số cấu hình và hướng dẫn riêng. Form tạo kế thừa nhóm đang mở; form sửa vật tư vẫn cho đổi nhóm. Chỉ nhóm A nhập cấp đầu ca/mỗi khách; vật tư lưu kho nhập tồn tối thiểu, tài sản thuộc phòng không nhập định mức kho. Mỗi chi nhánh có đúng một kho hoạt động: hiển thị kho chung, bỏ dropdown chọn kho ở từng cấu hình; API tự xác định kho và từ chối kho khác/chi nhánh có số kho không hợp lệ. Giữ phiên bản, audit và định mức đã chụp của ca đang mở.

- Các dashboard đặt thẻ số liệu trước bảng Ca làm của tôi, rồi đến thông tin chi tiết. Bảng ca chỉ tải khi có ATTENDANCE_RECORD và giữ nguyên cách tính giờ vào/ra thực tế theo tuần/tháng.
- Màu thẻ theo ý nghĩa chỉ số: xanh lá cho sẵn sàng/hoàn thành, vàng cho chờ xử lý, đỏ cho quá hạn/sự cố, xanh dương cho số liệu chung, tím cho thông báo/yêu cầu. Luôn giữ tên và con số để không phụ thuộc riêng vào màu.
- Trạng thái Đang trong ca có nền xanh và chữ trắng; Đã kết thúc có nền đỏ và chữ trắng trong lịch và thông tin ca. Không thay đổi quy tắc bắt đầu/kết thúc ca.
- Riêng Trưởng bộ phận gộp Công việc, Yêu cầu nội bộ, Yêu cầu vật tư vào menu Yêu cầu, với ba tab tương ứng theo grant TASK_VIEW/IR_VIEW/MR_VIEW. Giữ các URL cũ và phạm vi chi nhánh; các vai trò khác giữ điều hướng hiện có.
# Phân ca sau chuyển vai trò và báo sự cố lễ tân (24/11/2026)

- Lịch quản lý mặc định chỉ hiển thị mẫu ca đang dùng. Tùy chọn “Hiện lịch sử ca đã ngừng sử dụng” cho phép xem lại ca cũ; không tạo phân công mới trên ca đã ngừng. Lịch cá nhân vẫn giữ lịch sử.
- Ca đã hết giờ không có nút phân công; API ứng viên và phân công cũng từ chối. Vai trò và membership vẫn phải có hiệu lực suốt ca, không sửa hồi tố quyền để phân vào ca trước thời điểm chuyển vai trò.
- Lễ tân chỉ thấy nút báo sự cố khi đã bắt đầu và còn trong giờ ca lễ tân tại chi nhánh hiện tại. Mở biểu mẫu trực tiếp và gửi API đều kiểm tra lại điều kiện này. Ngoài ca vẫn được xem dữ liệu theo quyền hiện có.


## Điều chỉnh vệ sinh ngày 24/11/2026 (đã xác nhận)

- Nhân viên và giám sát dùng hai tab Công việc hiện tại / Lịch sử vệ sinh; lịch sử ngày/tuần, lọc đóng mặc định, tìm kiếm/trạng thái/sắp xếp và phân trang. HK Staff chỉ đọc lịch sử việc mình hoàn thành ở backend.
- Giám sát không được truy cập trang/API Tình trạng phòng bằng đường quyền HOUSEKEEPING_SUPERVISOR; quyền phân công vệ sinh vẫn cho đọc danh sách phòng cần tạo việc.
- Hàng đợi bắt đầu bằng Tất cả, tách Đã giao khỏi Đang dọn, đặt trên khung chung tìm kiếm và sắp xếp.
- Thời lượng mới chỉ 20/25/30 phút tính từ giao việc. Tạo dọn lại chọn nhân viên và phân công cùng transaction; đóng biểu mẫu giữ trang hiện tại.
- Báo sự cố màu cam chỉ ở bước dọn/kiểm tra đủ điều kiện; API kiểm tra lại work context. Drawer vệ sinh bỏ hủy/minh chứng/ACTIVE, hiển thị người nhận và giờ nhận; báo sự cố cùng hàng với xác nhận hoàn thành.
- Bằng chứng và giới hạn: `plans/reports/implementation-261124-1833-housekeeping-workspace.md`.

## Cấu hình và vệ sinh có sự cố — quyết định bổ sung 24/11/2026

- Loại yêu cầu nội bộ gồm tên, mô tả, danh sách tích vai trò được gửi và danh sách tích người/bộ phận được nhận. Người gửi chọn đúng một nơi nhận trong danh sách được cấu hình; API kiểm tra vai trò, nơi nhận và chi nhánh. Cấu hình cũ chưa có danh sách giữ tương thích.
- Giờ bắt đầu/kết thúc ca dùng cùng bộ chọn 24 giờ; kết thúc cho phép 24:00. API từ chối ca trùng, kể cả hai yêu cầu tạo đồng thời.
- Báo sự cố chỉ hiện các trường phụ thuộc sau khi chọn loại. OM cấu hình tên và bật/tắt hai mức ảnh hưởng nghiệp vụ hiện có (READINESS/SAFETY), cùng yêu cầu ghi chú. Không thay đổi ý nghĩa xử lý của hai mức này.
- Báo sự cố từ công việc quay lại đúng công việc đang làm. Hoàn thành vệ sinh có sự cố giữ phân loại riêng trong lịch sử và vào hàng đợi “Kiểm tra phòng gặp sự cố”, không lẫn kiểm tra vệ sinh thông thường.
- Giám sát xác nhận báo cáo đã liên kết từ công việc: thiếu đồ chuyển kho, hỏng đồ chuyển kỹ thuật. Gửi lại thao tác không tạo yêu cầu khắc phục trùng. Không cho kiểm tra vệ sinh đạt khi còn sự cố chưa xử lý; chỉ xét sẵn sàng sau khắc phục, kiểm tra lại sự cố và kiểm tra vệ sinh cuối cùng.
- Bằng chứng thực tế, phiên bản local và giới hạn kiểm thử: `plans/reports/implementation-261124-1915-internal-config-incident-workflow.md`.

## Vật phẩm trong phòng — bổ sung 24/11/2026

- Đồ dùng bền nhận diện theo cặp ID phòng–ID vật phẩm đã cấp vào phòng; không dùng tên hoặc tồn kho chung để suy ra đồ thuộc phòng. Báo thiếu chỉ chọn đồ dùng bền nhóm B đã được gán.
- Đồ fill nhóm A dùng ID vật phẩm và số lượng bằng sức chứa tối đa phòng nhân định mức mỗi khách. Giữ chỗ khi phân công, trừ vật tư nhân viên khi hoàn thành, gửi lại không trừ lặp. Dọn lại không tự tiêu hao thêm một bộ fill đầy đủ.
- Dữ liệu kiểm thử đã duyệt cho 96 phòng: 8 loại fill, cùng ấm đun/ly uống nước/móc áo/thùng rác mỗi loại 1/phòng; chứng từ ghi rõ dữ liệu kiểm thử. Chi tiết và số lượng kho còn lại: `plans/reports/implementation-261124-1957-room-supplies.md`.

## Hàng đợi và workspace bảo trì — bổ sung 24/11/2026

- “Tất cả” của giám sát buồng phòng gồm công việc hiện tại và phòng cần dọn chưa có việc mở. Tab “Phòng cần dọn” đứng thứ hai; bỏ tab “Chưa phân công”, nhưng công việc chưa giao vẫn nằm trong “Tất cả”. Phòng chưa có việc có nút tạo yêu cầu ngay trong bảng chung; tổng và phân trang tính trên danh sách gộp.
- Menu HK Staff ẩn Công việc khác, Thông báo, Vật tư của tôi, Sự cố phòng và Lịch sử công việc. Vẫn giữ báo sự cố từ công việc đang thực hiện, lịch sử vệ sinh trong trang dọn phòng và các quyền nghiệp vụ đã duyệt.
- Badge Chờ kiểm tra / Kiểm tra phòng gặp sự cố dùng màu vàng, kèm nhãn trạng thái.
- Maintenance Supervisor dùng một trang Công việc bảo trì cho sự cố đã chuyển kỹ thuật và việc bảo trì độc lập. Các lần sửa chữa con được theo dõi trong sự cố gốc, không nhân đôi dòng. Có các nhóm Tất cả hiện tại, Chờ tiếp nhận, Đang xử lý, Chờ kiểm tra, Lịch sử; tìm kiếm và phân trang.
- Tiếp nhận vẫn yêu cầu bắt đầu ca hợp lệ và đúng quyền/chi nhánh/người xử lý. Khi chưa bắt đầu ca, drawer giải thích rõ và dẫn tới Lịch làm việc; không tự ghi nhận chấm công thay nhân viên. URL cũ room-issues/in-progress của giám sát bảo trì mở workspace chung.

## Giao việc chờ nhận và cấp đồ thiếu — bổ sung 24/11/2026

- Không giao thêm dọn mới hoặc dọn lại cho nhân viên đang có assignment ACTIVE chưa AcceptedAt. Kiểm tra tại API trong transaction và loại khỏi danh sách ứng viên; sau khi nhận, nhân viên đủ điều kiện xuất hiện trở lại. Hai yêu cầu giao đồng thời không tạo hai việc chờ nhận.
- HK Staff hiển thị cả ASSIGNED và PENDING_ACCEPTANCE là Chờ nhận. Bỏ nút tạm dừng trong chi tiết vệ sinh và bỏ hướng dẫn tạm dừng; form báo sự cố có khoảng cách riêng giữa ghi chú và nút gửi. Form tạo từ phòng đã chọn không có Chọn phòng khác.
- Giám sát buồng phòng ẩn menu Sự cố & Thông báo, Vật tư nhân viên, Lịch sử vệ sinh; lịch sử vẫn trong Công việc. Thủ kho ẩn Vật tư nhân viên và Sự cố phòng; quyền nghiệp vụ/deep-link vẫn giữ.
- Công việc vệ sinh chỉ chờ kho/kỹ thuật xử lý được ẩn khỏi hàng đợi hiện tại, giữ dữ liệu và lịch sử. Nếu còn sự cố cần giám sát xác nhận hoặc kiểm tra thì vẫn hiện. Sau cấp đủ/sửa xong, việc quay lại hàng đợi kiểm tra.
- Ghi sổ cấp đủ phiếu thiếu đồ tự chuyển sự cố và các yêu cầu con sang kiểm tra trong cùng transaction. Cấp một phần không chuyển. Giám sát kiểm tra bằng nút Kiểm tra sau khắc phục ngay trong drawer Công việc; chưa kiểm tra đạt không tự giải phóng phòng.
- Phiếu cũ đã xuất đủ nhưng chưa ghi bước bàn giao vẫn xuất hiện để giám sát đang trong ca Tiếp nhận kiểm tra phòng. API đối soát lượng cấp thực, hoàn/đảo chứng từ và phiếu mới nhất; chưa cấp đủ thì từ chối. Tiếp nhận không thay cho kết luận kiểm tra.
- Danh mục vật tư dùng toàn chiều rộng khi không có danh mục phụ. Trong workspace Yêu cầu vật tư, APPROVED được trình bày là Chờ duyệt màu vàng theo quyết định người dùng; trạng thái lưu và bằng chứng duyệt không bị viết lại. Địa điểm cấp hiển thị chi nhánh/tầng/phòng từ ReceivingRoomId trong chi tiết và form cấp phát.

## Kiểm tra sau khắc phục và dọn lại — 24/11/2026

- Tiếp nhận giám sát sửa chữa đồng thời bắt đầu việc bảo trì trong transaction, không hỏi ghi chú ở bước nhận. Drawer chuyển sang Kết thúc sửa chữa; số đếm workspace tải lại sau thao tác. Việc cũ chưa bắt đầu vẫn có thao tác bắt đầu tương thích.
- Vệ sinh có sự cố đã khắc phục/đã cấp đủ hiện trong Chờ kiểm tra với nhãn Chờ kiểm tra - sc màu cam. Dọn lại đã gửi kiểm tra hiện cùng tab, nhãn Chờ kiểm tra - dl màu nâu. Đây là phân loại hiển thị, không thêm trạng thái database.
- PASS sự cố cuối cùng của lần vệ sinh hiện tại đồng thời ghi kết quả kiểm tra vệ sinh, kết thúc dọn lại nếu đủ điều kiện và đánh giá READY. Không yêu cầu người dùng kiểm tra lần nữa. Giữ kiểm tra độc lập, chu kỳ phòng, việc dọn lại thực sự đã gửi, sự cố khác và các chặn an toàn/chiếm dụng.
- PASS không cần ghi chú hay checkbox xác nhận lỗi. Các finding được giải quyết bằng bằng chứng PASS và lần dọn lại đã hoàn tất; hệ thống ghi lý do chuẩn nếu không nhập ghi chú. FAIL cần ghi chú không rỗng, tối đa 2.000 ký tự, không có mức tối thiểu 10.
- Form báo sự cố bỏ bộ chọn Mức ảnh hưởng; ưu tiên READINESS đang bật, nếu cấu hình chỉ bật mức khác thì dùng mức đó. Giữ mô tả Ghi chú và cấu hình OM. Panel dùng tên Sự cố đã phát hiện.
- Audit phòng 104 (room 416) cho thấy vệ sinh 652/rework 663 đã COMPLETED, inspection 670 PASSED, nhưng incident 653 OPEN làm readiness BLOCKED. Quá hạn dọn chỉ ghi audit/thông báo, không tạo incident hoặc đổi phòng thành bảo trì. Không tự đóng sự cố chưa được xác minh để ép READY.


## Quyết định 25/11 — cấp vật tư khi nhận công việc (đã được thay thế ngày 27/11)

- Bắt đầu ca không cấp vật tư đầu ca. Khi nhân viên nhận công việc dọn phòng, cấp phần cần thêm để đủ định mức theo sức chứa khách tối đa của phòng, tính đến vật tư khả dụng đang giữ để tránh cấp trùng.
- Cấu hình nhóm A hiển thị định mức mỗi khách và tồn tối thiểu; bỏ trường cấp đầu ca khỏi biểu mẫu. Trường `initialQuantity` cũ được bảo toàn trong hợp đồng API để tương thích dữ liệu, không phải chỉ dẫn cấp phát mới.
- Kiểm đếm vật tư trong phòng vẫn giải phóng phần giữ chỗ dư; tiêu hao chỉ ghi nhận số thực tế bổ sung. Lịch sử cấp phát cũ không bị đổi tên hoặc sửa số lượng.

## Note 25_11 — cập nhật 26/11

- Quyết định mới thay thế luồng bảo trì cũ ở trên: Trưởng đội phân công; Maintenance Staff trong ca ghi kết quả sửa được/không sửa được. Sửa được chuyển HK kiểm tra, không thêm bước trưởng đội nghiệm thu. Không sửa được giữ sự cố, trưởng đội đề nghị thay thế và OM duyệt; lần thay thế là công việc liên kết mới, không ghi đè lần sửa thất bại.
- Kiểm đếm vật tư dùng accordion đóng mặc định, nhập số có kiểm tổng và giới hạn theo phần thiếu; giữ dữ liệu nhập khi API lỗi. Chỉ bỏ checklist khi công việc vệ sinh không gắn mẫu; bảo trì vẫn cần checklist.
- Vật tư tiêu hao bổ sung đi qua OM duyệt rồi kho cấp. OM không xử lý yêu cầu nội bộ thông thường, không còn trang công việc OPERATIONAL.
- Checklist cấu hình theo quyền; Owner xem tổng hợp; nhân sự OM theo chi nhánh; cây tài sản giữ cả tài sản chưa bố trí. Từ 01/01/2027 mọi popup thông báo tự đóng sau 5 giây, kể cả loại có nút; khi còn việc phải làm (**Thử lại**, **Quay lại lịch**) thì nút đó ở lại trên trang. Hộp xác nhận không tự đóng.
- Thao tác nghiệp vụ cần ca thực, đúng vai trò/quyền/chi nhánh và thời gian. Giao diện khóa lệnh, API kiểm lại độc lập; không khóa đọc dữ liệu hoặc quản trị OM/Owner/Admin.

## Quyết định 27/11 — ca buồng phòng, vật tư và sự cố

Các quy tắc dưới đây thay thế phần cấp vật tư, refill và kết thúc ca cũ khi có mâu thuẫn.

Luồng báo thiếu mới phân biệt đồ thay thế đã được đặt/thu tại công việc và tài sản đăng ký trong phòng. Giám sát độc lập xác minh rồi mới ghi giảm đồ cũ không thu hồi được, không trừ thêm đồ sạch. Khi báo cáo còn chờ, phần đồ bẩn liên quan chưa được trả/giặt; bộ ca sau chờ xử lý phần cũ. Công việc lịch sử chưa có chứng cứ đặt/thu không được tự tạo số đồ bẩn để báo thiếu. Báo mất/hỏng cũ chưa được xử lý đủ chặn tự đặt bộ mới vào phòng, giữ nguyên vật tư nhân viên.

Tài sản thiếu được chuyển OM sau xác minh. Duyệt mua chưa đóng báo cáo. OM ghi nhận tài sản thay thế đã đăng ký và bố trí thật, đúng loại/phòng/chi nhánh, đủ điều kiện sử dụng; tài sản mất phải được cập nhật rời phòng. Giám sát kiểm tra đạt mới đóng và đánh giá lại readiness; không đạt thì OM bổ sung lại. Chặn SAFETY vẫn cần xử lý riêng theo quy tắc hiện hữu.

- Ca tự có hiệu lực theo phân ca. HK Staff không phải bấm bắt đầu và không tự bị đóng ca khi hết giờ. Sau giờ chỉ tiếp tục công việc đã bắt đầu hợp lệ, không nhận/bắt đầu việc mới hoặc refill thường. Không xin duyệt overtime; hệ thống gửi thông báo OM và giám sát khi hết giờ mà còn công việc.
- Nhân viên kết thúc ca thủ công sau khi hoàn thành hoặc được giám sát tiếp nhận bàn giao; lưu giờ kết thúc thực tế. Đề nghị bàn giao có lý do, giám sát tiếp nhận rồi phân lại hoặc để chờ, không giả hoàn thành phòng.
- Bộ đầu ca gồm tiêu hao và reusable sạch theo cấu hình snapshot: đủ toàn bộ mới xuất, thiếu thì không xuất bộ dở dang. Yêu cầu bổ sung do kho xác nhận: xuất đủ chính yêu cầu hoặc từ chối. Các yêu cầu refill không phải quyền tự lấy hàng; từng yêu cầu cần kho xác nhận. Chỉ nhận phòng khi đủ vật tư cần thiết.
- Tiêu hao được ghi một lần khi nhận việc theo sức chứa tối đa và định mức. Reusable chuyển đồ sạch vào phòng và thu đồ cũ thực có về nhân viên. Đồ mất/hỏng đã báo sự cố không được tự biến thành đồ bẩn thu hồi.
- Sự cố reusable chuyển kho cấp đủ đồ khắc phục hoặc từ chối; cấp lại sau giờ được gắn với công việc đã bắt đầu, không mở refill thường. Kho ghi nhận lượng hỏng thực nhận; mất đồ không có hoàn trả giả. Giám sát kiểm tra lại; phòng còn chặn đến khi đủ điều kiện readiness. Vệ sinh hoàn thành và việc khắc phục của kho có vòng đời riêng.
- Sau kết thúc ca hợp lệ, hệ thống lên lịch hoàn trả sau 5 phút, không cộng kho trước hạn. Tác vụ đồng bộ thực hiện khi đến hạn hoặc lần chạy tiếp theo nếu dịch vụ bị ngắt. Đồ sạch về khả dụng, bẩn/hỏng giữ trạng thái riêng. Bộ ca tiếp theo chờ phần cũ trả xong. Thời gian chờ 5 phút là quy tắc ghi nhận tự động đã được chọn, không phải bằng chứng kiểm đếm vật lý.
- Drawer vật tư hiển thị lượng tiêu hao và số dư reusable sạch/bẩn/hỏng, thời hạn trả. Lịch sử cũ giữ nguyên; không viết lại phiếu partial thành full. Mất vật tư vẫn cần xử lý sai lệch sổ sách theo thẩm quyền, không tự ghi giảm tài sản.

### Điều chỉnh màn hình công việc ngày 27/11, 12:22

Chi tiết CLEANING/REWORK bỏ bảng định mức/tiêu hao và bảng luân chuyển reusable. Dữ liệu vật tư và hạch toán backend vẫn giữ. Khi đang thực hiện và có quyền hoàn thành, nút **Thêm ảnh bằng chứng** mở cùng biểu mẫu báo cáo ảnh hoàn thành: chọn nhiều PNG/JPEG, xem trước, thay/xóa trước khi gửi, tối đa 10 MB mỗi ảnh. Chọn ảnh chưa ghi hoàn thành; chỉ xác nhận gửi báo cáo mới tải ảnh và chuyển bước kiểm tra. Lịch sử ảnh vẫn hiển thị; ngoài giờ giữ điều kiện tiếp tục công việc hiện hữu.

### Điều chỉnh vận hành ngày 27/11, 12:57

- CLEANING/REWORK chỉ có **Đề nghị bàn giao** qua giám sát, trước khi nhận hoặc bắt đầu. Đã nhận việc không được bàn giao. Đang chờ giám sát tiếp nhận thì khóa nhận/bắt đầu ở cả UI và API. Người được phân công lại có quyền đề nghị trước nhận theo cùng quy tắc; không giới hạn công việc chỉ được bàn giao một lần suốt vòng đời.
- Màn lịch, biểu tượng lịch tuần và liên kết lịch cá nhân không còn trong giao diện nhân viên. OM giữ quản lý phân ca. HK Staff dùng **Kết thúc ca** trên thanh đầu trang; vẫn kiểm tra việc đang mở, ghi giờ thực tế và hoàn trả sau 5 phút.
- Yêu cầu vật tư dùng danh sách chọn gọn và ô số lượng theo từng dòng. Thủ kho tiếp nhận rồi cấp đủ/từ chối trong hộp giữa màn hình; giữ kiểm tra quyền, ca và đủ tồn kho. Chi tiết sự cố mở quy trình tại trang yêu cầu.
- Trưởng đội bảo trì mặc định xem **Cần tôi xử lý**, có các hàng đợi và nhãn trạng thái màu kèm chữ. Bỏ cấu hình checklist của vai trò này; các vai trò có quyền độc lập khác vẫn giữ quyền của mình. Không thay bước phân công kỹ thuật viên, khắc phục và kiểm tra phòng.
- Toast thông tin xanh dương, thành công xanh lá, cảnh báo vàng và lỗi đỏ. Thông báo có tin mới là thông tin, không phải lỗi.

### Điều chỉnh yêu cầu và báo thiếu ngày 27/11, 13:32

- Theo quyết định ngày 14/12/2026, chứng từ yêu cầu vật tư xuất hiện cả trong **Yêu cầu nội bộ → Hộp yêu cầu** và tab **Yêu cầu vật tư**, trong đúng phạm vi quyền xem hiện có. Không cần mở thông báo trước; thông báo vẫn giữ và danh sách tự tải lại khi có thông báo mới. Chọn phiếu trong Hộp yêu cầu mở chi tiết chứng từ để duyệt/cấp phát theo luồng cũ. URL `#fulfillment` và liên kết chứng từ cũ giữ ID khi chuyển sang tab. Yêu cầu bổ sung giữa ca tiếp tục dùng vòng đời người nhận xử lý riêng trong Hộp yêu cầu.
- Các hàng đợi dùng nhãn **Tất cả**, **Đã gửi**, **Cần xử lý**, **Đang xử lý**, **Hoàn thành**, **Từ chối**. Đã gửi lọc theo người tạo, không phải trạng thái; một yêu cầu do mình gửi rồi hoàn thành có thể xuất hiện ở cả hai hàng đợi. Hoàn thành chỉ gồm yêu cầu đã kết thúc xử lý trong quyền xem.
- **Nhận xử lý** nhận trách nhiệm, không đổi tồn kho. **Xác nhận cấp phát** ghi xuất đủ yêu cầu và cộng vật tư đang giữ của nhân viên. Phần giải thích hiện ngay trong chi tiết để tránh hiểu hai nút là một thao tác.
- Thông báo dùng **Chi tiết**, mở đúng loại công việc, chứng từ hoặc đề xuất thay tài sản. Chi tiết công việc chia hai hàng: báo sự cố/ảnh bằng chứng ở hàng hỗ trợ, thực hiện/hoàn thành ở hàng quyết định. Màu kèm nhãn chữ; không dùng màu thay cho ý nghĩa hành động.
- Báo thiếu có hai nhóm chọn nhiều dòng: **Vật tư thay thế** và **Tài sản trong phòng**. Số lượng nguyên dương; tài sản riêng lẻ có số lượng một. Gửi theo lô nguyên tử, giữ nội dung và khóa gửi khi kết quả mạng chưa rõ để không tạo báo cáo trùng.
- Với vật tư thay thế, đồ sạch được ghi nhận một lần khi nhận công việc theo định mức sức chứa. Báo thiếu không xuất thêm đồ sạch. Giám sát độc lập xác minh trước khi giảm số đồ cũ không thu hồi được, truy theo lần thu đồ của công việc. Không lấy số dư của công việc/ca khác; phần đồ cũ đang chờ xác minh không được giặt hoặc tự trả thành hàng thực có.
- Dữ liệu cũ chưa ghi nhận thu đồ không tự được tạo thành đồ bẩn. Biểu mẫu giải thích khi không có số lượng đủ căn cứ báo thiếu; không suy đoán tồn phòng hoặc viết lại lịch sử để làm xuất hiện số liệu.
- Tài sản thiếu được giám sát xác minh rồi chuyển OM xử lý mua bổ sung. Duyệt mua không tự ghi nhận đã nhận tài sản hoặc đưa phòng về sẵn sàng. Việc ghi nhận tài sản thực tế và kiểm tra độc lập phải được hoàn tất trước khi đóng chặn sự cố.
## Yêu cầu vật tư của công việc bảo trì

Quyết định ngày 31/12/2026, chỉ áp dụng cho phiếu vật tư gắn với công việc bảo trì; các luồng vật tư khác giữ nguyên.

- Popup của kỹ thuật viên lúc đầu chỉ có thông tin công việc và khung **Vật tư thực tế sử dụng** với nút **Yêu cầu vật tư cho công việc**. Phần ghi nhận sử dụng chỉ hiện khi kho đã cấp; vật tư còn giữ từ trước nằm trong mục thu gọn. Không còn mục **Nhận và trả vật tư cá nhân** trong công việc bảo trì.
- Thông tin công việc phía trên đứng yên, chỉ nội dung trong khung vật tư cuộn. Mỗi lần phiếu đổi trạng thái là một khung riêng, có thời điểm và người thực hiện; khung mới nhất nằm trên cùng. Các trạng thái đã qua vẫn hiện bên dưới. Thông báo và nút chỉ có ở trạng thái hiện tại của từng phiếu. Khi còn phiếu chờ thủ kho, khung tự làm mới mỗi 15 giây.

| Trạng thái | Kỹ thuật viên | Nút | Thủ kho | Nút | Tồn kho |
|---|---|---|---|---|---|
| DRAFT | Nháp | Gửi yêu cầu, Sửa, Huỷ | Không hiện | | Chưa đổi |
| PENDING_APPROVAL | Chờ duyệt | Huỷ yêu cầu | Chờ xử lý | Duyệt | Chưa đổi |
| NEEDS_INFORMATION | Cần bổ sung | Gửi lại, Sửa, Huỷ | Chờ nhân viên bổ sung | | Chưa đổi |
| APPROVED | Chờ cấp đồ | Xem | Cần soạn hàng | Xác nhận cấp | Chưa trừ |
| FULLY_ISSUED | Đã cấp, chờ nhận | Xác nhận đã nhận | Đã xuất, chờ nhận | | Đã trừ |
| COMPLETED | Hoàn tất | Xem | Hoàn tất | | Đã trừ |

- Thủ kho không còn nút **Từ chối** và **Yêu cầu bổ sung** trong popup yêu cầu vật tư (mọi loại yêu cầu). Phiếu đã bị từ chối hoặc trả lại trước đó vẫn đọc và xử lý tiếp được. Bảng vật tư tách riêng cột **Đã cấp** và **Còn lại**.
- Nhận thiếu phải có lý do và phiếu vẫn **Đã cấp, chờ nhận** đến khi nhận đủ.

## Nhập số lượng và mã phiếu

Quyết định ngày 31/12/2026.

- Mọi ô nhập số chỉ nhận chữ số, là số nguyên. Không nhập được dấu trừ, dấu phẩy, dấu chấm hoặc chữ `e`. Số lượng yêu cầu, cấp, trả phải từ 1; số 0 chỉ được dùng ở nơi "không có" là câu trả lời hợp lệ như thực dùng, thực nhận, thực đếm, tồn tối thiểu. API kiểm tra lại.
- Phần lẻ còn lại từ dữ liệu cũ chỉ được nhận, dùng hoặc trả hết một lần.
- Bảng **Nhập / Xuất / Chuyển kho** có cột **Mã phiếu** trước cột **Chứng từ**, lấy mã của yêu cầu đã tạo ra chứng từ. Chứng từ không xuất phát từ yêu cầu dùng mã của chính nó.

## Bảo trì và lịch sử cấp vật tư

- Trong **Nhập / Xuất / Chuyển kho**, chọn loại chứng từ **Cấp vật tư** trong bảng chung để xem bộ đầu ca, bổ sung và vật tư tái sử dụng đã cấp thực tế. Không còn danh sách lịch sử riêng phía trên. Chi tiết có người nhận, số lượng, đơn vị, kho và thời điểm; dùng chung tìm kiếm, lọc ngày và phân trang. Nhóm theo chứng từ nguồn hoặc mã thao tác khi chưa có chứng từ, người nhận và kho; giữ đầy đủ dòng lịch sử. Đây là màn đọc, không tạo thêm giao dịch xuất.
- Trưởng đội chỉ phân công kỹ thuật viên đang trong đúng ca bảo trì, cùng chi nhánh và có quyền thực hiện. Danh sách ưu tiên người không có công việc đang chạy, sau đó ít việc mở hơn; API kiểm tra lại điều kiện khi gửi phân công.
- Nhân viên bảo trì được đề nghị bàn giao trước khi nhận việc. Đang chờ bàn giao thì không nhận hoặc bắt đầu; đã nhận thì không còn nút đề nghị bàn giao. Trưởng đội tiếp nhận để phân lại. Bấm **Nhận việc** không hỏi lý do và đồng thời bắt đầu thực hiện; không có bước Bắt đầu riêng. Dữ liệu đã nhận từ phiên bản cũ còn chờ bắt đầu có thao tác tiếp tục.
- Từ 26/12/2026, khi lập lịch bảo trì, chọn một cặp tầng thực tế cho mỗi thợ theo ca và chi nhánh. Tầng lẻ cuối được chọn riêng. Mỗi cặp chỉ giao cho một thợ trong cùng ca, cùng ngày. Phân tầng bảo trì độc lập với buồng phòng.
- Khi giám sát buồng phòng xác nhận sự cố kỹ thuật, hệ thống giao việc cho thợ đang trực đúng cặp tầng. Nếu thiếu người phù hợp hoặc có nhiều người cùng đủ điều kiện, trưởng đội nhận thông báo để **Tiếp nhận và giao sửa chữa**.
- Khi thực hiện bảo trì, chỉ có một nút **Báo cáo kết quả**. Popup chọn **Sửa thành công** (ảnh bắt buộc, lý do tùy chọn) hoặc **Không thể sửa** (lý do và ảnh bắt buộc). Thợ gửi thành công thì sự cố chuyển sang **Chờ trưởng đội xác nhận** và vẫn chặn phòng.
- Trưởng đội vào **Chờ kiểm tra** → **Xem kết quả sửa chữa** để xem ảnh mới nhất. Người từng sửa không được tự duyệt. **Từ chối** yêu cầu nhập lý do và giao lại cho thợ phụ trách tầng tại thời điểm từ chối. Nếu thiếu người trực phù hợp, trưởng đội nhận thông báo để giao tay. Lịch sử, ảnh và vật tư đã dùng được lưu theo lượt.
- **Hoàn thành** đóng việc sửa và sự cố. Phòng chuyển sang **Sẵn sàng** khi đủ điều kiện về vệ sinh, khách, đặt phòng, an toàn và các sự cố khác.
- **Hoàn thành + Cần dọn lại phòng** đóng sự cố và tạo một phiếu **Dọn dẹp lại** mới. Nhân viên phải nộp kết quả dọn lần đầu dù phòng có sự cố. Phiếu mới giữ liên kết với sự cố, bảo toàn báo cáo, ảnh và vật tư lượt trước. Hệ thống giao việc cho nhân viên buồng phòng trực đúng tầng khi trưởng đội xác nhận. Nếu thiếu người, giám sát nhận thông báo để phân công. Cả hai danh sách đều có nhãn **Dọn dẹp lại**. Phòng chờ nhân viên nộp kết quả mới và giám sát kiểm tra đạt trước khi xét sẵn sàng. Phiếu cũ đã chuyển kiểm tra lại tiếp tục theo quy trình cũ.
- Không sửa được và cần thay mới: nhân viên gửi ảnh/kết luận; trưởng đội xác nhận đề xuất thay mới và chuyển OM xử lý mua. Phê duyệt mua không thay thế bước nhận/lắp tài sản thực tế.
- OM đồng ý thay mới không nhập lý do; lý do chỉ bắt buộc khi từ chối. Sau duyệt, mở **Tài sản**, bấm **Thay thế** ngay trên dòng đồ vật và xác nhận. Không chọn hay tạo thêm tài sản khác; giữ hồ sơ và vị trí hiện tại. Quyết định 31/12/2026: tạm bỏ các ô nhà cung cấp, chi phí, chứng từ, số máy, bảo hành và ghi chú lắp đặt. Nút **Xác nhận đã thay và gửi kiểm tra** chuyển phiếu sang **Chờ trưởng đội xác nhận**, không qua giám sát buồng phòng. Trưởng đội duyệt thì tài sản về Tốt, sự cố đóng và phòng về **Sẵn sàng** khi đủ điều kiện như mục trên; từ chối thì giao lại cho kỹ thuật viên. Chưa tự giải phóng phòng trước khi trưởng đội duyệt. Nhân viên bảo trì vẫn đọc được kết quả công việc mình đã thực hiện sau khi kết thúc phân công; danh sách và ảnh không hiển thị mã kỹ thuật tự sinh.
- Loại bỏ hỗ trợ phân tích sự cố và thao tác xác minh nguyên nhân. Giữ dữ liệu lịch sử đã ghi; không xóa lịch sử khi bỏ tính năng.

## Báo hỏng và thiếu đồ trong phòng

Loại hỏng đồ chỉ nhận tài sản thuộc phòng, không nhận khăn/ga hoặc vật tư thay thế. Vật tư thay thế chỉ được chọn trong loại mất/thiếu đồ; giám sát xác minh trước khi ghi giảm đồ cũ. Giao diện và API cùng kiểm tra quy tắc này, kể cả gửi nhiều dòng. Báo cáo sai được hủy có lưu lịch sử; hủy một báo cáo không giải phóng các sự cố tài sản khác còn đang xử lý trong phòng.

## Kho và cấu hình yêu cầu nội bộ

Màn phân công bảo trì hiển thị tên công việc, vị trí/phòng hiện có và người nhận; công việc chưa gắn phòng phải nói rõ, không tự đoán phòng. Danh sách nhân viên vẫn lấy người trong ca, ưu tiên người rảnh. Trước khi xác nhận báo cáo bảo trì, không hiển thị các khối lịch sử/kết quả/ảnh rỗng; chỉ gửi ảnh trong popup Báo cáo kết quả. Sau xác nhận, mục **Kết quả xử lý** đọc trạng thái và sự kiện báo cáo đã lưu, hiển thị sửa thành công hoặc không thể sửa chữa/cần mua mới, thời điểm, ảnh và lịch sử. Không dùng lịch sử nghiệm thu cũ thay cho kết quả báo cáo.

- Thủ kho không còn menu Danh mục vật tư; URL trực tiếp không mở màn này. Các bộ chọn vật tư phục vụ nghiệp vụ kho vẫn sử dụng danh mục hoạt động. OM giữ chức năng quản lý theo quyền hiện có.
- Các nút nhóm vật tư ở **Tồn kho** luôn có viền; nhóm đang chọn có viền đậm và nền xanh.
- Bảng tồn và cảnh báo hiện tại chỉ dùng vật tư hoạt động. Vật tư tạm ngừng vẫn giữ chứng từ và sổ biến động để tra cứu lịch sử. Tồn sổ có thể khác lượng đủ điều kiện cấp; giao diện giải thích khi chưa phân loại, chưa xác định chính sách hạn, chưa đối soát lô hoặc hàng bị hạn chế/giữ chỗ.
- OM vào **Cấu hình → Yêu cầu nội bộ** để cấu hình loại yêu cầu thông thường: vai trò được gửi, bộ phận được gửi (nếu giới hạn), nơi nhận theo vai trò hoặc bộ phận/người cụ thể, hướng dẫn nội dung và mô tả bắt buộc. Vai trò và bộ phận gửi được kiểm tra đồng thời; API kiểm lại membership hiện hành, chi nhánh, người nhận và nội dung. Cấu hình cũ giữ mặc định mô tả không bắt buộc.
- Form tạo hiển thị loại yêu cầu, phạm vi gửi, nơi nhận và nội dung cần có. Yêu cầu vật tư có nút riêng; bổ sung hàng cho kho dùng BF04/1 theo quyết định AC-D01: thủ kho lập kế hoạch rồi kiểm nhận, không qua OM. Hồ sơ approval lịch sử giữ riêng.
- Luồng bổ sung vật tư giữa ca và bổ sung hàng cho kho có mô tả riêng trong cấu hình OM. Đây là tuyến nghiệp vụ cố định, không bị thay đổi bằng cấu hình loại yêu cầu thông thường; giữ nguyên kiểm tra ca, quyền và cấp đủ hoặc từ chối.

## Kho chi nhánh khác và nhập hàng sau phê duyệt

- OM mở kho chi nhánh khác bằng bảng toàn màn hình có STT, vật tư, tồn cơ sở/có thể cấp, đơn vị, tối thiểu, tìm kiếm, lọc và phân trang. Chỉ xem và đề nghị điều chuyển; không có sửa định mức, biến động chi tiết hoặc thao tác ghi kho ngoài chi nhánh. Hai liên kết duyệt vật tư trên màn tồn kho đã bỏ.
- OM không cần phân ca. Đề nghị điều chuyển kiểm tra quyền tại chi nhánh nhận; duyệt/từ chối kiểm tra chi nhánh cấp. Không mở quyền quản lý chi nhánh khác, không miễn điều kiện ca cho thủ kho.
- Tìm tồn kho chi nhánh khác hỗ trợ tiếng Việt có dấu và không dấu, gồm cả d/đ. Quản lý bên cấp mở đề nghị từ **Thông báo** hoặc **Yêu cầu nội bộ → Duyệt đơn** để kiểm tra từng dòng và duyệt số lượng. Người lập bên nhận có thể **Hủy đề nghị** kèm lý do khi phiếu còn ở bước nháp, chờ duyệt hoặc đã duyệt và chưa ghi sổ xuất.
- Chi tiết đặt số **Được duyệt** cạnh số **Đề nghị**. Thủ kho chỉ thấy **Chuẩn bị xuất kho** khi còn lượng được phép xuất. Khi lập phiếu nhận, tồn dự kiến tính từ số dư của kho nhận cộng tổng lượng thực nhận quy đổi về đơn vị cơ sở.
- **Lịch sử điều chuyển** hiển thị loại và số phiếu, tên hai kho, người tạo và tiến độ. Đề nghị **Hoàn thành** khi đã xuất đủ từng dòng được duyệt và nhận đủ từng phiếu xuất đã ghi sổ. Thông báo hiển thị số phiếu và trạng thái tại thời điểm phát sinh.
- Nhập hàng đã duyệt hỗ trợ đồng thời hàng ASSET, REUSABLE và CONSUMABLE. ASSET ghi sổ số lượng, không tạo lô tiêu hao hoặc tự sinh hồ sơ tài sản/số sê-ri. Vật tư tiêu hao chưa có thông tin lô/hạn vẫn theo quy tắc cách ly hiện hữu. Nhập từng phần, giới hạn số còn được nhận và chống gửi trùng vẫn giữ.
Màn Tài sản của OM dựng cây từ toàn bộ danh mục tầng/phòng trong chi nhánh, không chỉ các vị trí đã có tài sản. Tầng/phòng chưa có tài sản vẫn hiển thị với số lượng 0 và thông báo trống. Khi tìm kiếm/lọc tình trạng, chỉ hiển thị nhánh có tài sản phù hợp; số liệu tài sản không bao gồm các vị trí trống.



## Record of Changes — 28/11/2026

Đồng bộ phần hướng dẫn đầu tài liệu với quyết định cuối ngày 27/11: refill cấp đủ hoặc từ chối, HK kết ca thủ công và hoàn trả theo lịch sau 5 phút. Các ghi chú lịch sử bên dưới không thay thế quyết định mới khi có mâu thuẫn. Nguồn: `RequestWorkflowService.Actions.cs`, `StaffSupplyService.Return.cs`, `ShiftExpiryService.cs`.

## Chứng từ thủ kho

- **Tìm kiếm** chấp nhận chữ có dấu và không dấu, kể cả d/đ. Ví dụ, gõ `den ngu` để tìm **Đèn ngủ**. Khi tìm vật tư, mã bắt đầu được đối chiếu từ hai ký tự. Để tra cứu theo mã chứng từ tự sinh gồm 32 ký tự hệ thập lục phân, nhập trọn mã hoặc dùng số phiếu.
- **Tạo chuyển kho** chỉ cho chọn kho xuất thuộc chi nhánh đang làm việc. Ô **Kho nhận** liệt kê các kho hoạt động khác. Với kho khác chi nhánh, quản lý bên nhận lập đề nghị và quản lý bên xuất duyệt. Thủ kho chọn đề nghị còn số lượng của đúng cặp kho, điều chỉnh số lượng trong phần còn được chuyển rồi tạo bản nháp. Tồn kho thay đổi khi ghi sổ.

- **Tạo nhập kho** lưu và ghi sổ một phiếu duy nhất qua `POST /api/v2/documents/receipts`. Chọn vật tư, chỉnh số lượng bằng bàn phím hoặc nút tăng giảm, nhập hạn sử dụng nếu có rồi chọn **Lưu phiếu nhập**. Khi xảy ra lỗi, dữ liệu trên biểu mẫu được giữ để thử lại. Gửi lại cùng nội dung và khóa thao tác chỉ tạo một phiếu.
- **Nhập Excel** đọc tệp `.xlsx` tối đa 10 MB. Dòng tiêu đề gồm **Mã vật tư** hoặc **Tên vật tư**, **Số lượng** theo đơn vị cơ sở và **Hạn sử dụng** nếu có. Chọn trang tính, kiểm tra các dòng lỗi rồi áp dụng vào danh sách. Mỗi phiếu mới có tối đa 100 dòng.

- Phiếu nhập kho dùng tiêu đề loại phiếu kèm nhà cung cấp/ghi chú, hoặc số thứ tự phiếu khi chưa có thông tin; không lấy chuỗi mã kỹ thuật làm tiêu đề chính. Mã gốc và hợp đồng API giữ nguyên.
- Nhà cung cấp và ghi chú bản nháp tự lưu sau khi ngừng nhập hoặc rời ô; không có nút Lưu thông tin phiếu. Chờ hoàn tất lưu trước khi đóng drawer hoặc mở thao tác khác. Lỗi giữ nội dung đang nhập, hiển thị trạng thái và cho thử lại; không báo lưu thành công khi API thất bại. Chuyển trang trong ứng dụng vẫn giữ hàng đợi lưu theo phiên đăng nhập; rời toàn bộ trang khi chưa lưu có cảnh báo trình duyệt.
- Với bản nháp cũ, khi thêm vật tư hệ thống lưu lần lượt từng dòng theo phiên bản phiếu. Nếu gián đoạn, mở lại phiếu để kiểm tra các dòng đã lưu trước khi thêm tiếp.
- Form dòng vật tư không nhập đơn giá; khi sửa dòng cũ giữ đơn giá đang có. Không thay schema hoặc cách tính tồn kho.
- Ghi sổ (nền xanh lá) và Hủy bản nháp (nền đỏ) ở cột Thao tác của danh sách, bỏ khỏi drawer. Quyền thực thi dựa trên capabilities API và được kiểm tra lại khi mở xác nhận. Phiếu rỗng được hủy với lý do; ghi sổ vẫn bắt buộc có vật tư. Giữ điều kiện ca, chi nhánh, version, phê duyệt độc lập và audit backend.

## Thông báo xử lý sự cố — 30/11/2026

Số tổng cấu trúc khách sạn phía trên chỉ đếm các vị trí loại FLOOR và ghi nhãn “tầng”, không cộng khu vực; tổng phòng hiển thị riêng.

Nhãn đếm cạnh tên tầng chỉ hiện số phòng hoặc số khu vực trực tiếp thuộc tầng khi số lượng lớn hơn 0. Tầng có cả hai hiện hai nhãn riêng; tầng trống không hiện nhãn đếm.

Khi mở rộng tầng trong cây cấu trúc, khu vực hiển thị thành dòng gọn giống phòng: biểu tượng và tên, không có mũi tên mở rộng, nhãn số phòng hay các nút thao tác bên cạnh. Bấm tên khu vực mở trang chi tiết; các nút xem/chỉnh sửa của tầng giữ nguyên.

Lưu cập nhật phòng, tầng hoặc khu vực thành công hiện popup thành công trong 5 giây rồi tự ẩn, kể cả khi form đóng; mỗi lần lưu thành công mở lại thông báo. Khi tầng không có khu vực, ẩn cả tiêu đề và khung khu vực trống, giữ danh sách phòng.

Thông tin khu vực trong trang tầng dùng thẻ nền tím nhạt, viền trái tím đậm, tên nổi bật, nhãn tầng và trạng thái tách riêng. Nút Chỉnh sửa có nền tím đậm/chữ trắng; thẻ xuống dòng trên màn hình nhỏ. Form chỉnh sửa vị trí không hiện Số tầng và giữ giá trị cũ khi lưu. Trước khi lưu, form kiểm tra tên vị trí hoặc mã/số phòng trùng trong cùng chi nhánh, không phân biệt hoa thường và bỏ khoảng trắng đầu/cuối; loại trừ chính bản ghi đang sửa.

Nút trong cây vị trí là **Xem phòng và khu vực**. Trang mở từ tầng hiển thị cả danh sách phòng và các khu vực có tầng cha tương ứng; trang tất cả hiển thị khu vực kèm tên tầng. Form thêm khu vực bắt buộc chọn một tầng đang hoạt động, không còn lựa chọn khu vực chung không thuộc tầng. Lưu chỉnh sửa khu vực cũng kiểm tra không bỏ trống tầng cha. Không tự gán lại tầng cho dữ liệu cũ.

Popup thêm vị trí cho chọn Thêm tầng hoặc Thêm khu vực trước khi hiện trường tương ứng. Chọn Thêm tầng hiện ngay hai dropdown vị trí, không có Loại tầng. Chỉ thêm trên tầng cao nhất hoặc dưới tầng thấp nhất; chọn một phía sẽ khóa phía còn lại. Phía trên tự tăng tên Tầng 9, Tầng 10…; dưới Tầng 1 là Tầng B1, B2, B3… (số thứ tự lưu tương ứng 0, -1, -2). Sau khi lưu, mở form mới tải lại các tầng để cập nhật mốc cao nhất/thấp nhất. Không thêm tầng xen kẽ 1A/1B, không đánh lại số tầng/phòng cũ. Khu vực nhập tên và chọn tầng bằng dropdown. Cây vị trí sắp tầng theo số từ thấp lên cao rồi đến khu vực chung.

Các nút **Quay lại** trong Compact dùng chung kiểu `back-navigation` với nền xanh lá nhạt, chữ xanh đậm và viền khi chọn bằng bàn phím. Khi rê chuột, nền và viền chuyển sang sắc xanh đậm hơn.

Cây chi nhánh/tầng: Xem phòng có nền xanh lá/chữ trắng; Thông tin & chỉnh sửa chi nhánh có nền xanh dương nhạt. Tên tầng và số phòng tách bằng khoảng cách, số phòng có nền dạng nhãn; hỗ trợ xuống dòng trên màn nhỏ.

Các nút tồn kho dùng màu phân biệt: Xác minh lô xanh lá, Lịch sử lô vàng nhạt, Lô và hạn sử dụng xanh dương nhạt, Vật tư tái sử dụng tím nhạt, Biến động xanh ngọc. Giữ nhãn chữ và vòng focus bàn phím.

Danh sách lô phân trang ưu tiên các lô cần xử lý trước, đưa lô có trạng thái Đã xác minh và chưa hết hạn xuống cuối toàn danh sách. Giữ thứ tự hạn dùng, ngày nhập và mã định danh trong mỗi nhóm. Khi lưu đổi trạng thái lô thành công, popup ghi tên vật tư, mã lô và trạng thái trước/sau; lưu lỗi hoặc chỉ sửa thông tin không đổi trạng thái không hiện popup thành công đổi trạng thái.

Tồn kho của thủ kho có popup nhắc xác minh khi vật tư dưới tối thiểu còn lô cách ly/chờ đối soát có số lượng và chưa hết hạn. Popup liệt kê vật tư/kho và mở màn Lô và hạn sử dụng; có thể đóng. Chỉ thiếu số lượng, đang giữ chỗ hoặc lô đã hết hạn không tự bị gắn nhãn cần xác minh. Quay lại tồn kho tải lại số liệu. Thông báo nói rõ hàng đã nhập kho, cần xác minh trước khi cấp phát.

Chi tiết sự cố hiển thị `actionBlockedReason` theo lý do nghiệp vụ: đang chờ bộ phận phụ trách, thiếu ca hoặc đang có người xử lý. Không chuyển lý do chưa được thao tác thành lỗi xung đột dữ liệu 409. Các lỗi HTTP thật và kiểm tra quyền, ca, version vẫn giữ nguyên; nút tiếp nhận chỉ mở khi API cho phép.

## Quyết định HK01/HK02/RM01 — 15/12/2026

Phần này cập nhật các luồng được owner phê duyệt; kết quả kiểm chứng nằm tại mục Y của `docs/HotelOps_V3_Post_Integration_Summary.md`. Không suy bản mô tả source thành nghiệm thu SQL/E2E.

- Bộ đầu ca gồm dụng cụ vệ sinh, vật tư tiêu hao phòng và đồ vải sạch (5 ga giường, 10 vỏ gối, 10 khăn tắm). Hệ thống chỉ đưa phần còn thiếu vào một phiếu, độc lập với số phòng và cấu hình A.
- Khi yêu cầu đồ vải giữa ca, nhân viên chọn thủ kho hợp lệ. Hệ thống chỉ tạo phiếu vật tư gắn với ca đang làm. Thông báo của thủ kho dẫn đến phiếu chờ duyệt. Nhân viên xác nhận số lượng thực nhận sau khi thủ kho cấp đồ.
- Thủ kho duyệt và xác nhận bàn giao sạch qua luồng cấp cá nhân hiện có. Không thêm bước HK nhận lần hai. Vật tư của tôi đọc nguồn bàn giao đúng ca từ ledger; số dư cũ không có nguồn xác minh được ghi rõ và không tính là đồ sạch. Combo bổ sung 1 ga/2 vỏ gối/2 khăn tắm chỉ là thao tác nhập nhanh, vẫn sửa được từng lượng.
- Khi dọn/làm lại đang thực hiện, nhân viên kiểm từng vật tư và nhập thực tế, cho phép 0. Combo tại checklist không tự tick đã kiểm tra. Draft lưu theo người/công việc/phân công/lần thực hiện; chưa ghi kho. Hoàn tất HK cần checklist và ảnh hợp lệ; quyết định này thay quy tắc ảnh-only của HK, không thay báo cáo Maintenance.
- Hoàn tất ghi USE tiêu hao và chuyển đồ vải sạch từ người giữ vào phòng cùng báo cáo trong transaction hiện có. Không trừ kho lần hai, không tự tạo thu hồi đồ bẩn. Sau lỗi mạng chưa rõ kết quả, giữ nguyên ảnh, payload và key để thử lại; lỗi nghiệp vụ hiển thị và yêu cầu xử lý rõ ràng.
- AB-D01 thay vai trò của yêu cầu này bằng OPERATION_MANAGER. OM có ROOM_VIEW hợp lệ mở Chi tiết phòng theo cả chi nhánh được phép, không giới hạn theo tầng phụ trách/bộ phận/phân công. Sáu phần: Tổng quan, Tài sản cố định, Đồ dùng bền, Đồ vải, Vật tư tiêu hao, Lịch sử. Số liệu kho còn kiểm INVENTORY_VIEW. Không suy tồn tiêu hao trong phòng từ định mức.
- HOUSEKEEPING_SUPERVISOR giữ drawer kiểm tra và báo cáo liên quan theo quyền cũ; không nhận workspace Room Detail của OM và không sửa lượng đã ghi. PASS/FAIL/REWORK không tự đảo USE. Capability đọc phòng không mở API tài sản/bảo trì tổng quát; OM vẫn giữ quyền tài sản được cấp độc lập.

Giới hạn hiện tại: nhánh đã cấu hình IR_TYPE chưa có lựa chọn loại LINEN tương ứng trong form này; hệ thống chặn rõ thay vì bỏ validation. Kiểm thử SQL vòng đời và race trên fixture cô lập đủ Dispatch/Cycle vẫn cần hoàn tất trước nghiệm thu.

Đối soát kết ca HK vẫn theo baseline 14/12: nhân viên chủ động xác nhận kết ca; CloseAllocation hoàn phần dư thực theo ledger/condition trong transaction kết ca, giữ các guards đối soát và các bản ghi USE đã có. Hết giờ theo đồng hồ không tự đóng ca HK. Không đổi thành luồng bắt buộc keeper xác nhận sau khi ca đã đóng.

## Round Z — LINEN có cấu hình và thu hồi thực tế (15/12/2026)

Ghi chú này cập nhật giới hạn của Round Y. Trong Cấu hình → Yêu cầu nội bộ, OM có thể đánh dấu loại đang quản lý là **Dùng cho yêu cầu cấp đồ vải**. Bộ chọn LINEN chỉ dùng loại có đánh dấu và người nhận được backend xác nhận theo cấu hình gốc. Một loại hợp lệ được chọn tự động; nhiều loại cần chọn rõ; không có loại phù hợp thì hiện lỗi cấu hình. Cấu hình này không cấp thêm quyền và không tự tạo loại trên database.

Trong phiếu hoàn thành, **Thay đủ 1 combo** điền 1 ga, 2 vỏ gối và 2 khăn tắm vào cột **Thay** để nhân viên kiểm lại. Khi phòng đã có đồ vải loại đó, số thay là tổng số món được thay. Ví dụ, thay 2 và thu hỏng 1 thì hệ thống ghi thu bẩn 1 và thu hỏng 1. Số thay phải nằm trong lượng sạch đang giữ và lượng có thể thu tại phòng. Nếu chỉ thu hỏng, nhập **Thay** bằng 0. Với loại chưa có trong phòng, hệ thống ghi đặt lần đầu và chỉ cho phép thu hỏng bằng 0. Báo cáo cũ chưa ghi thu hồi vẫn hiển thị đúng tình trạng đó.

Thủ kho xuất vật lý vẫn cập nhật holding trực tiếp theo quyết định 14/12; không thêm xác nhận nhận lần hai. Kết ca thủ công giữ condition của hàng trả. Các kiểm thử UI Round Z dùng API mock; chưa chứng nhận bố cục thu hồi trên thiết bị thực hoặc full-shell E2E. Bằng chứng và giới hạn ở mục Z của báo cáo post-integration.

## Quyết định AC-D01 — 16/12/2026: BF-04 Storekeeper / System

Yêu cầu bổ sung hàng cho kho dùng nguồn hàng bắt buộc (tối đa 200 ký tự), kho/items/lượng/lý do và mã nguồn MR đã duyệt nếu có. Hiện yêu cầu tương tự còn mở để chọn liên kết hoặc xác nhận nhu cầu độc lập; không tự gộp. Pending là **Chờ lập kế hoạch giao**; kế hoạch ghi ngày và lượng dự kiến, chuyển **Chờ giao hàng**. Không có OM intermediary hoặc tăng stock ở hai bước này.

Thủ kho kiểm hàng bằng mã chuyến nhà cung cấp, vật tư thực giao, lượng giao/chấp nhận/từ chối, tình trạng và lý do. Mặc định **Chưa xác minh**; chỉ **Đạt — đã kiểm** đúng item được nhận. Nhận dư cần checkbox và lý do. Hàng từ chối vẫn có lịch sử, không nhập kho. Hiện requested/received/remaining, nguồn/ngày dự kiến và lịch sử từng chuyến; đủ lượng hiện **Đã nhận đủ**, không ghi “Đã cấp phát”.

Network/5xx giữ payload/key và khóa sửa để retry; 4xx cho sửa rõ ràng. Key không bền qua reload; kiểm lịch sử và mã chuyến trước khi tạo mới. Generic close của workflow-linked replenishment bị ẩn; phần còn thiếu phải giữ mở. OM giữ đọc, không có action mới. Personal MR/direct issue/linen/checklist/shift-end không thay đổi bởi BF04.

## Cập nhật vận hành ngày 23/12/2026

- Nhân viên xác nhận số thực nhận và giải thích khi nhận thiếu. Thủ kho đếm lại khi nhận trả, có thể xác nhận nhiều dòng đã kiểm đếm. Duyệt phiếu cá nhân vẫn xuất đủ theo điều kiện kho. Phiếu chờ duyệt đủ bốn giờ hiện trên tổng quan quản lý vận hành. Tiến trình nền gửi nhắc theo chi nhánh khi bật `Compact:WorkerEnabled`.
- Nhập kho ghi hạn sử dụng theo từng dòng. Lô nhận vẫn chờ xác minh. Kiểm kê sắp theo nhóm, lưu số đếm hợp lệ khi rời ô và tóm tắt chênh lệch trước khi chốt.
- Quản lý đánh dấu tài sản trong phòng bị hỏng sẽ chuyển sự cố đến giám sát và chặn bán ngay khi lưu. Sự cố đang xử lý được dùng lại. Mọi mức sự cố đều chặn bán. Tài sản hỏng đang lắp cần khắc phục trước khi xác nhận kiểm tra đạt.
- Khi xác nhận lắp thiết bị mua mới tại chỗ, quản lý phải nhập nhà cung cấp, giá bằng đồng Việt Nam và mã chứng từ. Số máy và hạn bảo hành có lịch sử cập nhật.
- Phân ca nêu chi tiết giờ bận trong cùng chi nhánh. Ca đang hoạt động cần tên riêng trong chi nhánh. Nhân viên buồng phòng vẫn dành 15 phút cuối ca trả đồ và hoàn thành báo cáo qua ba bước.
