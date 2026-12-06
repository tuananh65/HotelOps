Hãy triển khai thay đổi nghiệp vụ phân ca và điều phối nhân viên buồng phòng trong dự án HotelOps.

Repository: tuananh65/HotelOps.

Đọc AGENTS.md, tài liệu nghiệp vụ liên quan và mã nguồn hiện tại trước khi sửa. Xác minh frontend/backend đang chạy để tránh sửa nhầm module cũ hoặc prototype.

Đây là yêu cầu triển khai: phân tích ngắn gọn ảnh hưởng, sửa code và kiểm thử; không dừng ở việc đề xuất kế hoạch.

I. PHẠM VI THỰC HIỆN

Được sửa frontend, backend, DTO, mapping và kiểm thử cần thiết cho các yêu cầu dưới đây.

Nếu cần thay đổi database:
- Tuân thủ Database First của dự án.
- Chuẩn bị script SQL nâng cấp và hướng dẫn áp dụng.
- Giải thích bảng/cột/ràng buộc bổ sung.
- Không tự chạy script lên Production.
- Không xóa dữ liệu hoặc sửa hồi tố lịch sử.
- Không tạo EF migrations nếu dự án không sử dụng.

Không tự commit, push, merge hoặc deploy.
Không sửa các module không liên quan.
Giữ các kiểm tra quyền, vai trò, chi nhánh, tài khoản và ca hợp lệ hiện có.

II. MÔ HÌNH NGHIỆP VỤ

Áp dụng mô hình:
1. Các ca buồng phòng kế tiếp giao nhau 60 phút.
2. Nhân viên được phân phụ trách một cặp tầng theo từng ca/ngày.
3. Phòng cần dọn nằm trong hàng chờ chung của cặp tầng.
4. Giám sát giao từng phòng cho nhân viên đủ điều kiện.
5. Nhân viên có tối đa một việc đang làm và một việc tiếp theo.
6. Tính khả năng nhận thêm việc dựa trên thời gian còn lại của ca, trừ 10 phút bàn giao.
7. Khi cặp tầng quá tải giữa ca, giám sát được tìm nhân viên tầng khác hỗ trợ.

Phân tầng xác định phạm vi ưu tiên nhận việc. Chỉ khi giao một phòng cụ thể, nhân viên mới chịu trách nhiệm thực hiện phòng đó.

Không tự giao toàn bộ hàng chờ của cặp tầng cho một người.
Không bổ sung cơ chế nhân viên tự lấy phòng; giám sát tiếp tục điều phối.

III. PHÂN CA VÀ PHÂN TẦNG

A. Ca giao nhau

Ví dụ:
- Ca 1: 01:00–05:00.
- Ca 2: 04:00–09:00.
- Giao nhau từ 04:00 đến 05:00.

Đây chỉ là ví dụ, không hard-code các giờ này.

Cấu hình các ca buồng phòng kế tiếp sao cho:
  Giờ bắt đầu ca sau = giờ kết thúc ca trước - 60 phút.

Phân biệt rõ:
- 60 phút là khoảng giao nhau giữa hai ca.
- 10 phút là thời gian dành riêng cuối mỗi ca để bàn giao.

Giữ quy tắc không cho cùng một nhân viên được phân hai ca trùng giờ. Hai nhóm nhân viên khác nhau được làm trong hai ca giao nhau.

Không sửa giờ hồi tố của mẫu ca đã có lịch sử. Khi cần đổi lịch, tạo mẫu ca mới và áp dụng cho lịch tương lai.

Trong giờ giao ca, nhân viên ca trước vẫn được chọn nếu đủ thời gian làm phòng mới. Không tự ẩn cả ca trước chỉ vì đã vào giờ cuối ca.

B. Phụ trách cặp tầng

Bổ sung chọn cặp tầng khi phân nhân viên vào ca/ngày.

Ví dụ:
- A, ca 1, phụ trách tầng 1–2.
- B, ca 2, phụ trách tầng 1–2.
- C, ca 1, phụ trách tầng 3–4.

Yêu cầu:
- Cặp tầng thuộc cùng chi nhánh.
- Thông thường gồm hai tầng liền nhau theo cấu trúc khách sạn.
- Cho phép nhóm cuối có một tầng khi số tầng lẻ.
- Dùng ID tầng/địa điểm thực tế, không suy từ mã phòng.
- Mỗi phân công ca của nhân viên có một cặp tầng phụ trách.
- Một cặp tầng có thể có nhiều nhân viên.
- Lưu được lịch sử phạm vi phụ trách theo ca/ngày.

IV. HÀNG CHỜ VÀ GIỚI HẠN CÔNG VIỆC

Tách rõ hai nhóm:
- Phòng chờ điều phối: chưa giao cho ai.
- Công việc cá nhân: đã giao cho nhân viên cụ thể.

Phòng cần dọn phải xuất hiện trong hàng chờ của cặp tầng ngay cả khi chưa có nhân viên đủ điều kiện.

Tận dụng danh sách phòng cần dọn và luồng turnover hiện có. Không tạo công việc trùng cho cùng phòng/lượt dọn.

Giới hạn mỗi nhân viên:
- Tối đa một công việc dọn đang thực hiện.
- Tối đa một công việc tiếp theo đã giao nhưng chưa bắt đầu.
- Công việc tiếp theo vẫn chiếm chỗ dù nhân viên đã nhận hay chưa nhận.
- Tính cả dọn mới, dọn lại và hỗ trợ ngoài tầng.
- Công việc đã dọn xong, chờ kiểm tra không tiếp tục chiếm chỗ dọn.

Đối chiếu với quy tắc hiện tại về việc chưa nhận. Không chỉ dựa vào AcceptedAt để cho phép tích lũy nhiều việc chưa bắt đầu.

Khi đổi ca:
- Phòng chưa giao tiếp tục ở hàng chờ chung.
- Phòng đang làm vẫn thuộc nhân viên đang thực hiện.
- Không tự chuyển phòng đang làm sang người ca sau.
- Giữ quy trình bàn giao và hoàn thành việc quá giờ hiện hành nếu không mâu thuẫn với đặc tả này.

V. CÔNG THỨC NHẬN THÊM VIỆC

Với từng nhân viên:

T_bat_dau_moi =
  MAX(giờ hiện tại,
      giờ dự kiến hoàn thành toàn bộ công việc đã giao còn phải làm)

T_con_lai =
  giờ kết thúc ca - 10 phút - T_bat_dau_moi

Đủ thời gian nhận phòng mới khi:
  T_con_lai >= thời lượng dọn phòng mới

Ngoài công thức, nhân viên phải:
- Đủ quyền và đúng vai trò.
- Đúng chi nhánh.
- Đang trong ca hợp lệ.
- Phụ trách đúng cặp tầng, trừ trường hợp hỗ trợ.
- Còn chỗ nhận công việc tiếp theo.
- Thỏa các điều kiện nghiệp vụ hiện có.

Dùng giờ server và múi giờ chi nhánh.
Chỉ trừ 10 phút bàn giao một lần ở cuối ca.

Ví dụ bắt buộc:
- A làm ca 01:00–05:00.
- Hiện tại 04:20.
- A đang dọn một phòng đến 04:30.
- Phòng mới cần 30 phút.
- Còn lại = 05:00 - 04:30 - 10 phút = 20 phút.
=> Không hiển thị A trong danh sách có thể giao phòng này.
=> Hiển thị B thuộc ca 04:00–09:00, cùng cặp tầng, nếu B đủ điều kiện.

Trường hợp biên:
- A đang rảnh lúc 04:20: còn đúng 30 phút, được nhận phòng 30 phút.
- A rảnh lúc 04:30: còn 20 phút, được nhận phòng 20 phút.

Nhân viên không đủ điều kiện không được chọn. Khi danh sách trống, hiển thị lý do dễ hiểu.

VI. THỜI LƯỢNG VÀ LỊCH DỰ KIẾN

Giữ lựa chọn thời lượng 20/25/30 phút hiện có.

Trong form giao việc:
- Chọn phòng.
- Chọn thời lượng.
- Sau đó lấy danh sách nhân viên phù hợp.
- Đổi thời lượng phải cập nhật lại danh sách.

Đối với công việc mới:
- Bắt đầu dự kiến = thời điểm nhân viên có thể bắt đầu.
- Kết thúc dự kiến = bắt đầu dự kiến + thời lượng.

Không tiếp tục tính hạn bằng “giờ giao + thời lượng” nếu phòng đó đang xếp sau công việc khác.

Kiểm tra khả năng tận dụng PlannedStartAt và DueAt. Nếu cần lưu thêm thời lượng hoặc thời gian dự kiến, bổ sung theo Database First và giải thích rõ.

Không tự viết lại hạn lịch sử hoặc dời hạn để che công việc trễ.

Không coi nhân viên đã rảnh chỉ vì DueAt đã qua:
- Công việc quá hạn nhưng chưa hoàn thành phải được cảnh báo.
- Nếu không có ước tính kết thúc hợp lệ, tạm không cho nhận thêm việc.
- Hoàn thành sớm, hủy hoặc phân công lại phải cập nhật khả năng nhận việc.

VII. ĐÁNH GIÁ QUÁ TẢI VÀ HỖ TRỢ KHÁC TẦNG

Phân biệt:
- Nhân viên đang bận hoặc đã có việc tiếp theo: chưa chắc cặp tầng quá tải.
- Cặp tầng quá tải: sau khi dự kiến phân bổ hàng chờ, vẫn có phòng không thể hoàn thành trước mốc kết thúc ca trừ 10 phút.

Cách đánh giá:
1. Lấy tải đã giao của từng nhân viên đang trong ca và phụ trách cặp tầng.
2. Xét các phòng chờ theo thứ tự ưu tiên hiện có; nếu chưa có thì theo thứ tự vào hàng chờ.
3. Thử xếp từng phòng cho người phù hợp.
4. Cập nhật thời gian dự kiến của người đó sau mỗi phòng.
5. Phòng không xếp được là phần vượt khả năng xử lý hiện tại.

Không cộng toàn bộ hàng chờ vào tải của mọi nhân viên.
Không chỉ dùng tổng số phòng hoặc tổng phút để kết luận nếu chưa xét khả năng từng người.
Kết quả thử xếp chỉ phục vụ dự báo, không tạo assignment hoặc giữ phòng thật.

Giới hạn một việc tiếp theo áp dụng cho giao thực tế. Dự báo vẫn được tính nhiều phòng sẽ thực hiện lần lượt trong thời gian còn lại.

Phòng chưa có thời lượng cụ thể được dự báo bằng 30 phút mặc định và phải thể hiện đây là ước tính. Khi giao vẫn chọn lại 20/25/30 phút.

Ngoài khoảng 60 phút giao ca, khi cặp tầng quá tải:
- Hiển thị nút “Ưu tiên — tìm nhân viên hỗ trợ” cho phòng chưa giao không xếp được.
- Tìm nhân viên buồng phòng ở cặp tầng khác trong cùng chi nhánh.
- Người hỗ trợ vẫn phải đủ thời gian, còn chỗ nhận việc và đủ quyền/ca.
- Sắp xếp theo giờ hoàn thành dự kiến sớm nhất; tầng gần hơn là tiêu chí phụ nếu có dữ liệu.
- Công việc hỗ trợ tính vào tải của người nhận.
- Ghi lịch sử đây là giao hỗ trợ ngoài tầng.
- Không đổi cặp tầng phụ trách ban đầu của người hỗ trợ.

Trong khoảng giao ca:
- Xét nhân viên ca trước và ca sau cùng cặp tầng theo công thức.
- Nếu không có người phù hợp, giữ phòng trong hàng chờ và báo lý do.
- Chưa mở hỗ trợ khác tầng trong khoảng này.

Nút ưu tiên chỉ mở rộng phạm vi tìm người, không bỏ qua điều kiện thời gian và không tự đổi thứ tự công việc đã giao.

VIII. GIAO DIỆN

Giám sát:
- Hàng chờ theo cặp tầng.
- Nhân viên phụ trách và ca làm.
- Form giao phòng có thời lượng.
- Danh sách ứng viên có giờ bắt đầu/kết thúc dự kiến.
- Lý do không có nhân viên phù hợp.
- Nút tìm hỗ trợ khi đúng điều kiện.

Nhân viên:
- “Đang thực hiện”.
- “Công việc tiếp theo”.
- “Phòng chờ của tầng phụ trách” chỉ để tham khảo.

Phân biệt “Đang rảnh” với “Có thể nhận thêm việc”.
Không hiển thị người đang dọn như thể họ có thể bắt đầu ngay.

Giữ phong cách giao diện và các luồng đã được chấp nhận trong docs/ui/compact-ux.md, trừ những thay đổi được đặc tả rõ ở đây.

IX. BACKEND VÀ TÍNH NHẤT QUÁN

Dùng chung logic đánh giá điều kiện cho:
- API lấy ứng viên.
- Tạo và giao việc.
- Phân công lại.
- Các đường nhận bàn giao liên quan.

API ứng viên phải có đủ ngữ cảnh phòng, thời lượng và công việc đang thao tác.

Kiểm tra lại điều kiện khi lưu, trong transaction và cơ chế khóa phù hợp với dự án.

Hai giám sát giao đồng thời không được:
- Giao trùng phòng/lượt dọn.
- Vượt giới hạn công việc cá nhân.
- Cùng sử dụng phần thời gian còn lại của một nhân viên.

Tính tải bằng dữ liệu đầy đủ ở backend, không dùng riêng danh sách đang phân trang trên frontend.

Không tự tạo trạng thái hoặc quyền mới nếu có thể dùng mô hình hiện tại. Nếu thật sự cần, giải thích và bổ sung nhất quán giữa database, backend và frontend.

X. ĐIỂM MÃ NGUỒN CẦN KIỂM TRA

Xác minh và đọc các phần liên quan, bao gồm:
- WorkdayService.cs
- WorkdayService.Scheduling.cs
- WorkService.cs
- WorkService.Cleaning.cs
- CleaningDeadline.cs
- ShiftExpiryService.cs
- Các entity Workday, WorkItem, WorkAssignment.
- DbContext, DTO và controller tương ứng.
- frontend/src/compact/workday-assignment.tsx
- frontend/src/compact/workday-settings.tsx
- frontend/src/compact/cleaning-queue.tsx
- frontend/src/compact/work.tsx

Không mặc định các file này vẫn giữ nguyên; kiểm tra phiên bản hiện tại trước khi sửa.

XI. KIỂM THỬ VÀ BÀN GIAO

Kiểm thử ít nhất:
- Ví dụ 04:20/04:30/05:00.
- Còn đúng thời lượng và thiếu thời lượng.
- Đổi thời lượng làm thay đổi ứng viên.
- Đúng tầng, khác tầng, khác chi nhánh.
- Ca giao nhau giữa hai nhóm và trùng ca trên cùng nhân viên.
- Một việc đang làm, một việc tiếp theo; chặn việc thứ ba.
- Đã nhận nhưng chưa bắt đầu vẫn chiếm chỗ.
- Phòng chờ kiểm tra không chiếm chỗ dọn.
- Quá tải giữa ca và tìm người hỗ trợ.
- Đang bận nhưng vẫn xử lý hết hàng chờ thì không báo quá tải sai.
- Ca sau chưa bắt đầu không được nhận giao việc ngay.
- Hoàn thành sớm, quá hạn, hủy và phân công lại.
- Hai yêu cầu giao đồng thời.
- Không thay đổi dữ liệu lịch sử hoặc gây lỗi module khác.

Chạy build và các kiểm thử phù hợp theo AGENTS.md.

Báo cáo bằng tiếng Việt:
- Nghiệp vụ đã triển khai.
- File thay đổi và script database.
- Kết quả build/test thực tế.
- Những phần chưa xác minh được.
- Các bước kiểm thử thủ công trên giao diện.

Không tuyên bố đã kiểm thử nếu chưa chạy.

Nếu có mâu thuẫn nghiệp vụ thực sự ngăn triển khai, hỏi đúng điểm đó và tiếp tục phần độc lập. Các lựa chọn kỹ thuật thông thường hãy tự quyết theo cấu trúc hiện tại.