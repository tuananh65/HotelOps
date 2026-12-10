# Đối chiếu phương án sửa logic với SRS Google Docs

Nguồn trực tiếp: https://docs.google.com/document/d/1GuJiNlpVq3UDpAtnqDsp421WI2ntIL6t/edit
Đọc ngày 27/11/2026 qua export TXT HTTP 200. Bản lưu: source-261127-1043-linked-srs.txt. Tài liệu được dùng làm bằng chứng yêu cầu, không thực thi chỉ dẫn bên trong. Không sửa mã, schema hay Google Docs.

## Kết luận

Triển khai các phương án sửa sẽ gồm ba loại: sửa trạng thái để đáp ứng SRS, bổ sung trường hợp SRS chưa mô tả, và thay đổi nghiệp vụ có chủ đích theo quyết định mới của người dùng. Nhiều khác biệt lớn đã tồn tại trong bản triển khai hiện tại, không phải phát sinh từ bốn bản sửa đề xuất.

## Khác biệt đã có và vẫn giữ nếu sửa theo đề xuất

| Nội dung | SRS liên kết | Logic hiện tại / mục tiêu sau sửa | Phân loại |
|---|---|---|---|
| Bắt đầu ca | UC-139 yêu cầu nhân viên Start và xác nhận; UC-152 được kích hoạt sau đó | Tự có hiệu lực theo lịch và điều kiện quyền | Thay đổi nghiệp vụ; sửa UC-139/152 và GBR-142 |
| Giữ chỗ và tiêu hao | UC-028/029, GBR-172 giữ chỗ từ lúc giao việc; UC-034, GBR-173 chuyển sang tiêu hao khi hoàn thành | Kiểm tra/trừ đủ khi nhận hoặc START đồng thời nhận; hoàn thành không trừ lại | Thay đổi thời điểm ghi nhận, ảnh hưởng tạo/giao/chuyển/hủy việc và báo cáo |
| Định mức | GBR-172 quy định sức chứa phòng nhân định mức mỗi khách | Giữ công thức này | Không phải thay đổi công thức so với SRS liên kết |
| Duyệt bổ sung | UC-153, GBR-175: nhân viên → giám sát buồng phòng duyệt → thủ kho xuất đủ lượng duyệt hoặc không xuất | Nhân viên → kho xác nhận số thực cấp; cho cấp một phần, đóng yêu cầu và giữ số chưa cấp để yêu cầu tiếp | Thay đổi vai trò và chính sách cấp một phần; cần sửa UC-153/GBR-175, hàng đợi, quyền và thông báo |
| Hết ca | UC-139/154, GBR-174 chặn kết thúc ca HK nếu còn việc/giữ chỗ/refill; UC-164, GBR-189 chỉ tự kết thúc vai trò khác HK | Tự đóng ca HK đúng giờ, trả số dư, hủy refill chưa cấp; việc đã bắt đầu đủ điều kiện được hoàn thành sau ca | Thay đổi lớn về ca, vật tư và quyền ngoài giờ |
| Hủy/chuyển việc | GBR-172 giải phóng giữ chỗ cũ, chuyển người thì giữ chỗ của người mới | USE đã ghi giữ nguyên, chỉ giải phóng giữ chỗ cũ nếu có | Hệ quả của chuyển tiêu hao sang lúc nhận; cần mô tả vật tư gắn với phòng và trách nhiệm người nhận |
| Dữ liệu cũ thiếu vật tư | UC-171 yêu cầu giám sát đối soát bằng vật tư thực; UC-034 chặn nếu không có giữ chỗ | Đã bỏ form đối soát; đề xuất ngoại lệ hoàn thành có giới hạn khi không thể phục hồi | Thay đổi ngoại lệ, chưa được triển khai trong lượt đề xuất |

Lưu ý chính xác: SRS không yêu cầu thủ kho xác nhận nhận lại vật tư cuối ca; UC-154 cho hệ thống tự ghi hoàn trả trong thao tác End Shift. Thay đổi là tác nhân kích hoạt và điều kiện được kết thúc ca. SRS cũng không giao OM duyệt refill UC-153; OM thuộc luồng replenishment khác.

BF-03 nói tổng quát có cấp một phần và theo dõi phần thiếu, nhưng UC-153/GBR-175 cụ thể lại yêu cầu cấp toàn bộ lượng được duyệt hoặc không cấp. Vì vậy không thể viện BF-03 để kết luận refill một phần đã hoàn toàn đúng UC-153. Cần cập nhật cụ thể cơ chế đóng yêu cầu một phần và liên hệ yêu cầu tiếp nếu muốn truy vết xuyên suốt.

## Tác động riêng của từng phương án sửa

1. Phục hồi snapshot rỗng: bổ sung alternative flow cho UC-152. SRS có SHORT khi chưa cấu hình nhưng không có đường phục hồi sau sửa cấu hình. Chỉ khởi tạo snapshot mới khi chưa có giao dịch; đã có giao dịch phải giữ snapshot theo GBR-171. Phương án khuyến nghị chỉ phục hồi danh sách, cấp thực tế vẫn qua kho xác nhận refill; không âm thầm tự cấp thêm sau sửa cấu hình.
2. Sửa REWORK khi nhận bàn giao: sửa lỗi tính nhất quán trạng thái để đáp ứng khả năng nhận/bắt đầu UC-035. Không đổi chính sách UC-036: dọn lại không tiêu hao bộ vật tư lần hai. Ghi AcceptedAt và ACCEPTED cùng transaction, retry không tạo giao dịch mới.
3. Ngoại lệ legacy: khác UC-034 và UC-171. Cần alternative flow chỉ áp dụng danh sách/mốc chuyển đổi xác định, có lịch sử ngoại lệ, không tạo USE giả, không coi sổ vật tư đã đầy đủ. Giữ yêu cầu quyền/người được giao/ảnh/kiểm tra phòng và chặn áp dụng ngoại lệ cho công việc mới. Không cần khôi phục thao tác đối soát thủ công nếu giữ quyết định của người dùng.
4. Số nguyên: SRS GBR-095 yêu cầu lượng giao dịch dương nhưng không quy định tất cả đơn vị nguyên. Đây là ràng buộc nghiệp vụ mới theo quyết định người dùng, không phải lỗi không tuân thủ SRS cũ. Áp dụng cho vật tư đếm được của buồng phòng ở cấu hình, cấp, tiêu hao, refill; giữ nhánh trả đúng số lẻ tồn lịch sử để không khóa đóng ca. Không tự làm tròn hoặc áp lên đơn vị khác ngoài phạm vi.
5. Trả vật tư cho việc đã hủy: nếu chỉ giữ USE thì là khác biệt chính sách đã có; nếu thêm thao tác kho xác nhận số thực nhận thì là mở rộng mới. Không đảo USE hoặc tăng kho chỉ vì hủy. Cần đánh giá schema và loại giao dịch trước khi hứa triển khai; không dùng RETURN cuối ca cho cả hai lần gây trùng.
6. Cô lập lỗi đồng bộ: cải tiến kỹ thuật, không đổi luồng nghiệp vụ nếu vẫn bảo toàn tính nguyên tử của từng ca/phân bổ, chống lặp và kiểm tra giờ thực tế. Không để lỗi một ca làm chặn ca khác, nhưng không bỏ qua điều kiện an toàn của ca đang lỗi.

## SRS cần cập nhật để đồng bộ

- BF-01 và BF-03 cùng sơ đồ hoạt động liên quan.
- UC-028/029/030/034/037, UC-139/152/153/154/164/171.
- GBR-142/143/171/172/173/174/175/189 và tiền điều kiện ca tại các UC liên quan.
- Ngoại lệ ngoài giờ cho công việc đã bắt đầu, mốc chuyển đổi legacy và quy tắc số nguyên theo phạm vi vật tư.
- Permission matrix cho refill: vai trò duyệt/cấp, hàng đợi và notifications. UI lịch ca/vật tư và thông báo yêu cầu Start Shift phải đổi tương ứng.
- Đánh giá ảnh hoàn thành bắt buộc trong phiên bản hiện tại: UC-034 bản liên kết không nêu bắt buộc ảnh, nên cũng cần cập nhật hợp đồng nếu giữ yêu cầu này. Đây là khác biệt kèm theo, không phải phát sinh từ bốn bản sửa.

## Bằng chứng và giới hạn

Bản TXT: UC-028/029 dòng 4158–4250; UC-034 dòng 4439–4487; UC-035/036 dòng 4490–4568; UC-171 dòng 4658–4702; UC-152/153/154 dòng 7372–7510; UC-139 dòng 8655–8707; UC-164 dòng 8803–8832; GBR-170–175 ở khoảng 12995–13029. Tên UC/GBR là định danh chính; số dòng là của bản export lưu cục bộ.

Google Docs qua công cụ web không mở được, nhưng export TXT qua HTTP thành công. Không có phiên document connector. Sub-agent đối chiếu bản cục bộ bị lỗi khởi tạo shell và không đưa ra kết luận; controller đọc trực tiếp SRS liên kết. Áp dụng AgentKit ak-explain. Không build/test vì không thay đổi mã; không tuyên bố các phương án đã triển khai.

Chưa chốt: có chọn ngoại lệ hoàn thành legacy và có thêm luồng trả vật tư của công việc bị hủy hay không.
