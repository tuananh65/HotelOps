# Tiến độ HotelOps UI/UX 2 · 21/12/2026

Đối chiếu HotelOps_UI_UX_2.docx ngày 20/12. Trạng thái phản ánh phạm vi triển khai trong mã nguồn. Kiểm thử và giới hạn tích hợp ghi tại [Summary](summary-261220-2256-ui-ux-2.md).


## Nhóm 1. Buồng phòng và phân công dọn phòng

| Mục | Vấn đề | Trạng thái | Thay đổi và phần còn lại |
|---|---|---|---|
| 1.1 | Việc tồn cũ không có đường hủy; cảnh báo "nguy cơ quá giờ" dùng giờ ước tính | Đã sửa | Đóng việc đủ điều kiện bằng quyền phân công hiện có, bắt buộc lý do và lưu lịch sử. Cảnh báo hạn phòng dùng hạn thật. Dự báo quá giờ trả đồ vẫn dùng ước lượng. |
| 1.2 | Danh sách việc của nhân viên xếp theo số phòng, không theo hạn | Đã sửa | Ghim việc đang làm, xếp theo hạn trước khi chia trang. Có thể đổi sang số phòng. |
| 1.3 | Hỗ trợ dọn khác tầng: số phút chừa cuối ca không thống nhất (10 hay 15 phút) | Đã sửa | Dùng chung đệm 15 phút cho điều phối và giao diện. Đổi giá trị cần build lại. |

## Nhóm 2. Kiểm tra chất lượng phòng

| Mục | Vấn đề | Trạng thái | Thay đổi và phần còn lại |
|---|---|---|---|
| 2.1 | Làm lại phòng: bước thừa, hai dòng cho một phòng, mở nhầm việc | Đã sửa | Khi trượt, ưu tiên người vừa dọn rồi người đúng tầng đủ điều kiện. Thiếu người thì giám sát điều phối. Ẩn việc gốc trùng. Vẫn cần ảnh và đối soát vật tư. |
| 2.2 | Màn hình kiểm tra phòng của giám sát: nhãn nút sai, dòng vật tư bằng 0, nút Hủy màu đỏ | Đã sửa | Đổi nhãn kiểm tra, ẩn dòng tiêu hao đã kiểm bằng 0. Đạt một chạm, trượt phải ghi lý do, Hủy màu trung tính. Kiểm tra 100% phòng. |

## Nhóm 3. Vật tư và kho

| Mục | Vấn đề | Trạng thái | Thay đổi và phần còn lại |
|---|---|---|---|
| 3.1 | Duyệt phiếu là xuất đủ ngay: không thấy tồn kho, không ghi số thực giao, nhân viên không xác nhận nhận | Một phần | Hiện tồn khả dụng theo quyền. Duyệt xuất đủ trừ kho, nhân viên xác nhận lượng thực nhận, ghi lý do thiếu. Chưa tách phiếu xuất thành nhiều đợt giao. |
| 3.2 | Nhập kho từ nhà cung cấp: thiếu số phiếu giao, hạn dùng; nút Ghi sổ nằm ngoài màn hình nhập | Một phần | Lưu nháp khi bấm lưu, thêm nhà cung cấp và số giao trong ghi chú. Ghi sổ tại danh sách, hạn dùng theo bước xác minh lô. Chưa có cột đối chiếu, ảnh và hạn ngay trên bản nháp. |
| 3.3 | Điều chỉnh sau kiểm kê bị kẹt: không ai duyệt được, thông báo gửi nhầm cho người tạo | Một phần | Gửi đúng quản lý vận hành đủ quyền cùng chi nhánh, loại người lập. Báo thiếu người duyệt và sai tổng lô. Vẫn kẹt nếu chi nhánh thiếu người có quyền. |
| 3.4 | Kiểm kê không nạp được cả kho; hiện chênh lệch -499 trước khi đếm | Đã sửa | Nạp cả kho hoặc nhóm theo đợt, tránh trùng. Chưa đếm hiển thị gạch ngang, lưu số 0 thật khi rời ô. Chặn chốt thiếu dòng. Số 0 cũ chưa thể phân biệt. |
| 3.5 | Kit đầu ca thiếu vật tư tiêu hao; yêu cầu giữa ca không chọn được thủ kho | Một phần | Nêu rõ thành phần bộ đầu ca và lượng còn thiếu. Chọn thủ kho cho đồ vải. Vật tư thường theo hàng đợi, chưa có định mức riêng từng tầng. |
| 3.6 | Từ chối phiếu vật tư: ghi đè lý do xin, không biết ai từ chối, việc phối hợp vẫn mở | Đã sửa | Giữ lý do xin, ghi người, giờ và lý do từ chối riêng. Hủy hoặc từ chối đóng việc phối hợp liên kết. Chưa sửa hồi tố hồ sơ cũ. |
| 3.7 | Hộp thư thủ kho: một lần gửi thành nhiều dòng, hiện mã dài và tên trạng thái tiếng Anh | Một phần | Gom theo lần gửi có liên kết, Việt hóa trạng thái, hiện tên và ca. Chứng từ độc lập vẫn duyệt riêng. |
| 3.8 | Phiếu vật tư tồn đọng nhiều ngày, không có hạn, không có cảnh báo | Một phần | Hiện thời gian chờ và cảnh báo thiếu theo quyền. Cần ngưỡng quá hạn để tự gửi nhắc quản lý. |
| 3.9 | Chỉ có một thủ kho: ca đêm và ngoài ca không xin được vật tư | Một phần | Thiếu thủ kho nhận đồ vải thì báo chưa gửi và cho tải lại. Cần chốt người thay hoặc hàng chờ đêm. |

## Nhóm 4. Ca làm việc và bàn giao

| Mục | Vấn đề | Trạng thái | Thay đổi và phần còn lại |
|---|---|---|---|
| 4.1 | Bàn giao ca: giám sát tiếp nhận xong nhưng việc không giao lại được cho ai | Theo quyết định | Hiện lý do từng ứng viên, số phút trễ và gợi ý hỗ trợ khác tầng. Giữ quyền bàn giao hiện tại. |
| 4.2 | Thiếu người trong ca: nhân viên không có lối ra khi phải rời ca; lịch của quản lý không có "Vắng" | Theo quyết định | Hộp kết ca liệt kê và mở đúng việc dở, hướng dẫn bàn giao hoặc báo giám sát. Giữ quy trình thiếu người hiện hành. |
| 4.3 | Kết thúc ca: hai hộp xác nhận chồng nhau, vật tư dư tự trả mà không ai đếm | Đã sửa | Một hộp xác nhận, tạo yêu cầu kiểm đếm cả ca chỉ thu đồ vải. Thủ kho nhập số và tình trạng từng lần. Chỉ ghi hoàn phần đã nhận, đóng khi đủ. |
| 4.4 | Thẻ nhắc đầu ca che đầu trang trên điện thoại, không có nút đóng; chạm menu mở nhầm form | Đã sửa | Đưa nhắc đầu ca xuống dưới thanh đầu trang, có Xem và Đóng, ẩn khi kết ca. |
| 4.5 | Phân ca bị từ chối vì cấu hình ca chồng nhau: thông báo chung chung, không chỉ cách sửa | Đã sửa | Nêu tên và giờ ca trùng, liên kết sang cấu hình, cảnh báo tại cấu hình. |

## Nhóm 5. Sự cố và bảo trì

| Mục | Vấn đề | Trạng thái | Thay đổi và phần còn lại |
|---|---|---|---|
| 5.1 | Sự cố nhỏ và sự cố nặng bị xử lý như nhau: chặn bán phòng ngay, không biết có khách đang ở | Một phần | Hiển thị khách đang ở, mức độ và cảnh báo chặn. Áp dụng quy tắc chặn đã có. Chưa chốt hạn và thẩm quyền theo từng mức. |
| 5.2 | Form báo sự cố của nhân viên: tab mặc định rỗng, không có ảnh, tiêu đề sự cố chung chung | Một phần | Mở tab có dữ liệu, ưu tiên tài sản, tạo tiêu đề từ mô tả và phòng. Chưa mở rộng quyền báo ngoài việc hoặc bổ sung ảnh cho mọi ngữ cảnh. |
| 5.3 | Việc bảo trì không có ưu tiên và hạn; "Người đang xử lý: Bạn" sai; một sự cố thành ba dòng | Một phần | Dùng ưu tiên và hạn sẵn có, tên thật và lọc dòng con khi thấy việc gốc. Cần thời hạn từng mức. |
| 5.4 | Quản lý vận hành bấm "Xử lý" ở tab Bảo trì thì báo không có quyền; một sự cố có ba nhãn khác nhau | Một phần | Quản lý có quyền đi thẳng đến Duyệt thay mới theo việc sửa hoặc việc gốc. Trường hợp khác mở sự cố liên kết hoặc chi tiết. Chưa đối chiếu hết nhãn ở mọi màn hình. |
| 5.5 | "Không thể sửa chữa": trưởng bảo trì phải gõ lại lý do, không thấy ảnh; việc bị tính là "Hoàn thành" | Một phần | Điền lý do và ảnh theo quyền, hiện kết quả không sửa được trong lịch sử. Trạng thái kỹ thuật vẫn kết thúc với kết quả thất bại. |
| 5.6 | Kiểm tra lại sau sửa chữa mặc định chọn "Đạt", khác quy tắc kiểm tra dọn phòng | Đã sửa | Kết quả kiểm tra lại ban đầu trống. Bắt buộc chọn và ghi chú nếu trượt. |

## Nhóm 6. Quản lý tài sản

| Mục | Vấn đề | Trạng thái | Thay đổi và phần còn lại |
|---|---|---|---|
| 6.1 | Thay mới tài sản chỉ cần hai cú bấm: không có chi phí, mua hàng, bằng chứng | Một phần | Xác nhận duyệt, xem bằng chứng theo quyền, yêu cầu ghi chú lắp và ghi lịch sử. Chưa thêm bước mua, nhận, hạn mức hay ảnh lắp bắt buộc. |
| 6.2 | Đặt tài sản "Hỏng" không tạo việc và không chặn bán phòng | Một phần | Đánh dấu hỏng, chặn báo trùng và hướng dẫn qua lễ tân. Chưa tự tạo sự cố hoặc chặn bán với mọi tài sản hỏng. |
| 6.3 | Kiểm tra lại không đạt: việc được mở lại nhưng tài sản vẫn "Tốt" và phòng vẫn bán được | Đã sửa | Kiểm tra trượt mở lại việc, xóa kết quả cũ của lần đang mở, trả tài sản về hỏng và giữ chặn hiện có. |
| 6.4 | Lịch sử tài sản, phòng và sự cố hiện mã nhân viên và tên trạng thái tiếng Anh, không có giá trị cũ → mới | Một phần | Bổ sung tên, vai trò, hành động và trước/sau cho tài sản, sự cố khi có dữ liệu. Chưa xác minh đủ lịch sử phòng. |

## Nhóm 7. Dashboard, thông báo và báo cáo

| Mục | Vấn đề | Trạng thái | Thay đổi và phần còn lại |
|---|---|---|---|
| 7.1 | Số liệu trên trang Tổng quan mâu thuẫn với danh sách | Một phần | Phân biệt phiếu làm lại và chỉ số vệ sinh. Hàng chờ bảo trì dùng cùng bộ lọc với danh sách. Cần chốt định nghĩa phòng sẵn bán và chờ kiểm tra để đối chiếu mọi thẻ. |
| 7.2 | Thông báo không có nội dung; chuông thông báo nhiều nhiễu | Một phần | Gộp cập nhật cùng chứng từ, có người và lý do từ chối, mở từ chuông đánh dấu đã đọc. Mở qua lối khác chưa bao phủ hết. |

## Nhóm 8. Những vấn đề giao diện chung

| Mục | Vấn đề | Trạng thái | Thay đổi và phần còn lại |
|---|---|---|---|
| 8.1 | Điện thoại: bảng bị cắt mất cột thao tác, mục bấm nhỏ, nút biểu tượng không có nhãn | Đã sửa | Chuyển các bảng liên quan thành thẻ trên màn hẹp, thêm nhãn và tăng vùng chạm. Đã đo đại diện trên bảng kiểm kê và thanh đầu trang. |
| 8.2 | Thông báo lỗi khi có xung đột dữ liệu: chung chung, lặp hai lần, nút "Thử lại" gây hiểu nhầm | Đã sửa | Tải lại phòng khi xung đột, giảm lỗi lặp, báo rõ kết quả dọn còn thiếu, lô thiếu và sai tổng. |
| 8.3 | Đăng nhập để trống chỉ hiện bong bóng của trình duyệt, không có thông báo trong ứng dụng | Đã có | Compact có noValidate, thông báo tiếng Việt dưới từng ô và đưa con trỏ tới ô thiếu. Đối chiếu mã nguồn. |
| 8.4 | Ngày giờ hiển thị không nhất quán: chỗ có giây, chỗ không | Một phần | Dùng định dạng chung bỏ giây ở lịch sử công việc. Nhật ký kiểm toán giữ giây. Chưa rà hết toàn bộ ngày giờ. |
| 8.5 | Tải lại trang giữa chừng làm mất nội dung form đang nhập, không cảnh báo | Đã sửa | Cảnh báo trình duyệt khi tải lại hoặc rời trang với biểu mẫu và hộp thoại đang nhập. Phụ thuộc trình duyệt, chưa tự lưu nháp. |
