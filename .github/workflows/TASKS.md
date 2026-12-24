# DANH SÁCH NHIỆM VỤ

## NGUYÊN TẮC THỰC HIỆN

- Thực hiện lần lượt từng nhiệm vụ từ trên xuống dưới.
- Không thực hiện song song.
- Không làm ảnh hưởng đến chức năng ngoài phạm vi yêu cầu.
- Build và test sau mỗi nhiệm vụ.
- Tự sửa lỗi phát sinh do thay đổi vừa thực hiện.
- Chỉ đánh dấu hoàn thành khi đã kiểm tra thành công.
- Không tự ý push GitHub, merge main hoặc deploy AWS.
- Không thay đổi dữ liệu production.
- Nếu gặp nhiệm vụ bị chặn, ghi rõ nguyên nhân và tiếp tục các nhiệm vụ độc lập.

## TASK 01
- Yêu cầu bàn giao khó được phát hiện


### Yêu cầu
- ở role Nhân viên buồng phòng , khi đề nghị bàn giao thì giám sát buồng phòng khó nhận biết phòng nào, ai yêu cầu và cần xử lý gì. Nhân viên không kết thúc ca được trong lúc việc còn chờ bàn giao. Luồng tiếp nhận chính thức đã chạy được, nhưng khó tìm. nên hãy sửa : Đưa yêu cầu bàn giao vào danh sách việc cần xử lý trên tổng quan giám sát: phòng, người gửi, thời điểm, quá hạn và nút Xem / Tiếp nhận.
Nhân viên thấy trạng thái Đang chờ bàn giao và việc đang chặn kết thúc ca; cập nhật ngay sau khi giám sát tiếp nhận.



## TASK 02
- Kết quả kiểm tra phòng mặc định là Đạt

### Yêu cầu
- ở role giám sát buồng phòng, sau khi kiểm tra phòng và mở màn kiểm tra, hệ thống đã chọn “Đạt”. Chỉ một lần bấm xác nhận có thể lưu kết quả, kể cả chưa chủ động chọn. Đợt test từng lưu nhầm Đạt; nhánh Không đạt → Làm lại cũng đã chạy thật. và hãy sửa :  Ban đầu để trống kết quả. Buộc chọn rõ Đạt hoặc Không đạt rồi mới cho lưu.
Giữ yêu cầu ghi chú/lý do khi Không đạt theo nghiệp vụ; hiển thị phòng và kết quả đã chọn rõ trước khi lưu.



## TASK 03
- Thiếu thông tin khi chọn nhân viên hỗ trợ



### Yêu cầu
- ở role giám sát buồng phòng, khi tạo dọn phòng và chọn hỗ trợ dọn phòng, Danh sách chỉ hiện tên, mã, ca, trạng thái rảnh, thời gian dự kiến; không có tầng phụ trách hay số việc chưa hoàn thành. Giám sát khó chọn người dù hệ thống lọc đúng điều kiện. nên hãy sửa : Chỉ mở danh sách khi tích Hỗ trợ dọn phòng. Ví dụ: Bùi Khánh Lộc · Tầng 5–6 · 0 việc chưa xong · Ca 2. Hiển thị thời gian còn lại nếu có.
Giữ quy tắc đủ điều kiện hiện tại và lý do không đủ điều kiện; không cho chọn người bị loại.



## TASK 04
-  Form phân công cũ báo lỗi nhưng cập nhật chưa đầy đủ

### Yêu cầu
- ở role giám sát buồng phòng, khi giao dọn phòng hoặc phân công lại ở hai phiên khác nhau, Khi dữ liệu đã thay đổi ở phiên khác, backend từ chối đúng và không sinh việc trùng. Tuy nhiên có lúc thông báo lặp, ngăn chi tiết phía nền vẫn hiển thị người nhận cũ; người dùng khó biết dữ liệu nào mới nhất. nên hãy sửa : Chỉ hiện một thông báo dễ hiểu: dữ liệu vừa thay đổi, vui lòng chọn lại.
Tự tải lại danh sách phòng, ứng viên và người đang được giao; xóa lựa chọn không còn hợp lệ, giữ form để người dùng chọn lại.



## TASK 05
- Trang giám sát dài và lặp thông tin phòng


### Yêu cầu
- ở role giám sát buồng phòng, ở trang Công việc dọn phòng / danh sách phòng thì Trang có nhiều khối tầng trống và phòng lặp ở các khu vực. Giám sát phải cuộn xa mới đến bảng công việc; khó tìm phòng nào đang chờ, đang dọn hoặc quá hạn. nên sửa : Thu gọn tầng trống; có lọc theo tầng, trạng thái và tìm phòng.
Nhóm theo phòng, làm nổi bật việc hiện tại và quá hạn. Lịch sử vẫn truy cập được nhưng không lặp như một việc đang hoạt động.



## TASK 06
- Form giao việc chưa phân biệt rõ người chính và hỗ trợ

### Yêu cầu
- ở role giám sát buồng phòng khi tạo dọn phòng, Form có nhiều cách giao phòng nhưng chưa rõ đang chọn chế độ nào. Ô tích hỗ trợ hiển thị quá lớn, một số nhãn trạng thái ứng viên dễ gây hiểu nhầm. nên sửa : Mặc định giao cho nhân viên phụ trách tầng; chỉ khi đánh dấu Hỗ trợ dọn phòng mới hiển thị nhân viên ngoài tầng.
Dùng checkbox kích thước chuẩn với nhãn rõ, phân biệt người phụ trách và người hỗ trợ. Hiển thị lý do đủ/không đủ điều kiện cạnh ứng viên.



## TASK 07
- Nút phân công bị khóa nhưng thiếu lý do tại chỗ


### Yêu cầu
- ở role giám sát buồng phòng khi tạo dọn phòng hoặc phân công lại,Nút xác nhận bị vô hiệu hóa nhưng không luôn cho biết điều kiện nào chưa đạt. Hộp Phân công lại cũng thiếu thông tin phòng và người đang nhận việc ở vị trí dễ thấy. nên hãy sửa : Ghi lý do khóa ngay cạnh nút xác nhận (ngoài giờ ca, không có người đủ điều kiện, quá hạn, v.v.).
Khi phân công lại, ghi rõ phòng, người hiện tại và người mới, cập nhật sau xác nhận.



## TASK 08
- Công việc hỗ trợ khác tầng không nổi bật trong danh sách

### Yêu cầu
- ở role giám sát buồng phòng và nhân viên buồng phòng, ở danh sách công việc, Công việc hỗ trợ khác tầng trông gần giống công việc chính. Phải mở chi tiết mới biết nguồn giao; khó điều phối để nhân viên quay về tầng phụ trách. nên hãy sửa : Thêm nhãn Hỗ trợ khác tầng tại dòng/thẻ việc; nêu tầng chính và tầng/phòng cần hỗ trợ.
Trong chi tiết, cho biết ai giao, người nhận và trạng thái hỗ trợ; không thay đổi quyền hay điều kiện nhận việc.



## TASK 09
- Luồng làm lại sau kiểm tra không đạt khó theo dõi


### Yêu cầu
- ở role giám sát buồng phòng và nhân viên buồng phòng, khi kiểm tra kh đạt và yêu cầu làm lại, Sau khi không đạt, người dùng thấy cả việc cũ “Cần làm lại” và việc mới; nhãn có chỗ bị cắt. Form làm lại tự chọn cùng nhân viên mà không giải thích rõ. nên hãy sửa : Phân biệt việc cũ đã kết thúc và việc làm lại đang xử lý; liên kết hai việc trong lịch sử.
Hiển thị rõ lý do không đạt, trạng thái đầy đủ, người dự kiến làm lại. Nếu được phép đổi người, làm rõ cách chọn.



## TASK 10
- Kết thúc ca chưa nêu công việc đang chặn


### Yêu cầu
- ở role nhân viên buồng phòng khi kết thúc ca, Các hộp xác nhận kết thúc ca chưa nhất quán về nhãn, màu nút và thời gian. Khi bị chặn chỉ báo “Còn công việc chưa hoàn tất”, không chỉ rõ phòng hay việc cần xử lý. nên hãy sửa : Dùng một mẫu xác nhận nhất quán, nêu ca và thời điểm kết thúc.
Liệt kê việc/phòng đang chặn, trạng thái và đường dẫn xử lý phù hợp (ví dụ chờ bàn giao). Không cho bỏ qua điều kiện nghiệp vụ.


## TASK 11
-  Gửi yêu cầu vật tư xong nhưng form vẫn giống chưa gửi


### Yêu cầu
- ở role nhân viên buồng phòng khi Vật tư đầu ca / Yêu cầu vật tư, Sau lần gửi thành công, biểu mẫu vẫn mở và nút gửi còn hiện, khiến nhân viên khó biết có cần bấm lại hay không. Khi chưa chọn thủ kho trong ca, nút bị khóa nhưng thiếu chỉ dẫn.  nên hãy sửa : Sau gửi thành công, làm nổi bật số phiếu, trạng thái Chờ duyệt, đường dẫn xem phiếu; đóng form hoặc chuyển sang trạng thái đã gửi.
Chỉ rõ trường cần chọn nếu chưa đủ điều kiện gửi và ngăn bấm lặp trong lúc đang gửi.



## TASK 12
- Giao diện hiển thị mã kỹ thuật thay vì tên dễ hiểu


### Yêu cầu
- ở role Thủ kho / OM / giám sát → Yêu cầu, kho, lịch sử công việc, Một số màn hình hiện mã như DEMO-ITEM-3, ACTIVE, SUPERVISOR_HANDOVER_REQUESTED hoặc tên thay thế “Nhân viên #427”. Người dùng khó hiểu trạng thái hay nhận ra đúng đối tượng. nên hãy sửa : Ánh xạ trạng thái và hành động sang tiếng Việt dễ hiểu; hiển thị tên người/vật tư khi có dữ liệu.
Giữ mã nghiệp vụ cần tra cứu bên cạnh tên; có nhãn dự phòng rõ khi không lấy được tên, không che lỗi dữ liệu.




## TASK 13
- Danh sách yêu cầu vật tư khó phân biệt từng phiếu


### Yêu cầu
- ở role Thủ kho / OM → Yêu cầu nội bộ, Nhiều phiếu có tên chung giống nhau. Danh sách chưa nêu nổi bật người yêu cầu, thời gian chờ và ngữ cảnh ca/phòng; thủ kho khó ưu tiên. nên hãy sửa : Mỗi dòng hiện số phiếu, người yêu cầu, loại/ca, thời điểm gửi, trạng thái; thêm tầng/phòng khi phù hợp.
Cho lọc và sắp xếp theo trạng thái, thời gian chờ hoặc mức ưu tiên đã có.



## TASK 14
- Chỉ số vật tư trên dashboard chưa giải thích phạm vi


### Yêu cầu
- ở role Thủ kho / OM → Tổng quan, kho, yêu cầu nội bộ, KPI “Chờ xuất” có thể bằng 0 trong khi có 4 yêu cầu chờ duyệt. Hai chỉ số có thể đếm các tập dữ liệu khác nhau, nhưng giao diện không giải thích nên dễ bị hiểu là số liệu sai. nên hãy sửa : Đặt tên theo đúng trạng thái được đếm: Chờ duyệt, Đã duyệt – chờ xuất, v.v. Ghi phạm vi chi nhánh/thời điểm nếu cần.
Cho bấm vào KPI để xem danh sách tương ứng; đối chiếu số đếm với danh sách theo cùng bộ lọc.




## TASK 15
- Form đăng nhập trống thiếu lỗi hiển thị trong trang


### Yêu cầu
- Đăng nhập HotelOps → Bấm Đăng nhập khi bỏ trống, Khi gửi form trống, không có thông báo lỗi cố định cạnh trường nhập; trình duyệt có thể hiển thị tooltip xác thực sẵn. Người dùng dễ bỏ lỡ khi dùng điện thoại hoặc điều hướng bàn phím. nên hãy sửa : Giữ xác thực bắt buộc; thêm lỗi tiếng Việt dưới trường trống, đưa focus đến trường đầu tiên cần sửa.
Xóa lỗi đúng lúc khi người dùng nhập hợp lệ; giữ thông báo sai thông tin đăng nhập chung, không lộ tài khoản tồn tại.

## TASK 16
- Ngày giờ và nhãn chưa nhất quán


### Yêu cầu
- Vị trí:  Nhiều màn hình: công việc, lịch, yêu cầu, lịch sử, Ngày hiển thị lúc 17-12, lúc 17/12; trạng thái và hộp thoại có cách viết khác nhau. Người dùng phải làm quen lại khi chuyển màn. nên hãy sửa : Dùng chung định dạng ngày giờ tiếng Việt; ví dụ dd/MM/yyyy, HH:mm tùy ngữ cảnh. Giữ độ chính xác cần thiết trong nhật ký.
Chuẩn hóa từ ngữ, nhãn nút và kiểu xác nhận dùng chung giữa màn.

## TASK 17
- Tên chi nhánh biến mất khi menu thu gọn



### Yêu cầu
- Vị trí:  Nhiều vai trò → Header / chế độ điện thoại, Tên chi nhánh chủ yếu ở menu trái. Khi thu gọn menu hoặc dùng điện thoại, người dùng khó biết mình đang làm việc ở chi nhánh nào. nên hãy sửa : Hiện tên/mã chi nhánh hiện tại ở header hoặc vùng tài khoản, kể cả khi đóng menu.
Nếu vai trò được phép chuyển chi nhánh, phân biệt rõ ngữ cảnh hiện tại và bộ chọn; không thêm quyền chuyển cho vai trò khác.











## KIỂM TRA CUỐI CÙNG
- [ ] Build toàn bộ dự án.
- [ ] Chạy các bài kiểm thử.
- [ ] Kiểm tra các thay đổi code.
- [ ] Tạo TASK_REPORT.md báo cáo kết quả.

## CƠ CHẾ TỰ CHỦ VÀ RA QUYẾT ĐỊNH

- Khi có nhiều phương án triển khai, hãy chủ động phân tích, so sánh và tự lựa chọn phương án phù hợp nhất, không dừng lại chờ tôi lựa chọn.
- Ưu tiên phương án phù hợp với kiến trúc hiện tại, đúng nghiệp vụ, an toàn, dễ bảo trì và ít ảnh hưởng đến các chức năng khác.
- Khi yêu cầu chưa mô tả đầy đủ chi tiết kỹ thuật, hãy dựa trên code hiện tại, tài liệu và các quy tắc nghiệp vụ có sẵn để đưa ra quyết định hợp lý.
- Không tự suy diễn hoặc thay đổi nghiệp vụ cốt lõi khi chưa có đủ căn cứ.
- Ghi lại các quyết định quan trọng vào file TASK_DECISIONS.md, bao gồm:
  - Nhiệm vụ liên quan.
  - Vấn đề cần lựa chọn.
  - Các phương án khả thi.
  - Phương án đã chọn.
  - Lý do lựa chọn.
  - Rủi ro và phạm vi ảnh hưởng.
  - Kết quả kiểm thử.
- Nếu phương án đã chọn không hiệu quả, chủ động đánh giá lại và thử phương án khác trong phạm vi an toàn.
- Không yêu cầu tôi xác nhận các quyết định kỹ thuật thông thường.
- Chỉ yêu cầu xác nhận khi quyết định liên quan đến thay đổi nghiệp vụ cốt lõi, cấu trúc database có nguy cơ mất dữ liệu, bảo mật, phân quyền quan trọng, chi phí AWS hoặc môi trường production.
- Nếu gặp vấn đề bắt buộc phải có ý kiến của tôi, đánh dấu nhiệm vụ là BLOCKED, ghi rõ câu hỏi cần giải quyết và tiếp tục các nhiệm vụ độc lập còn lại.
- Không tự ý vượt qua cơ chế cấp quyền hoặc phê duyệt của hệ thống.
- Không kết thúc toàn bộ quá trình chỉ vì một nhiệm vụ bị chặn.
