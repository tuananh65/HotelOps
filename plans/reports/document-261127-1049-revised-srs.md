# SRS cập nhật ngày 27/11/2026

## Kết quả

- [Word chỉnh sửa được](../../docs/srs-revised/HotelOps-SRS-Revised-2026-11-27.docx)
- [PDF](../../docs/srs-revised/HotelOps-SRS-Revised-2026-11-27.pdf)
- [Bản Word gốc](../../docs/srs-revised/hotelops-srs-original.docx)
- Nguồn: Google Docs `1GuJiNlpVq3UDpAtnqDsp421WI2ntIL6t`, tải trực tiếp qua export DOCX/TXT. Không sửa tài liệu Google gốc.

Áp dụng AgentKit và skill tài liệu Word, kết hợp hai sub-agent rà soát/cập nhật use case và business rule/UI. Controller tích hợp, xử lý sơ đồ và kiểm chứng bản cuối. Đây là bản đặc tả theo quyết định và phương án sửa, không phải xác nhận ứng dụng đã triển khai toàn bộ.

## Phạm vi nội dung

237 đoạn được chỉnh sửa; 11 hình/sơ đồ liên quan được cập nhật tại vị trí cũ. Giữ nguyên tên chương, thứ tự và mã định danh UC/GBR, kể cả UC-171 để không phá liên kết tham chiếu.

- Ca tự hiệu lực theo lịch; ghi thời gian kích hoạt thực tế, không yêu cầu bấm bắt đầu ca.
- Cấp đủ bộ đầu ca hoặc không cấp và ghi thiếu. Snapshot rỗng chỉ được phục hồi khi chưa phát sinh giao dịch; việc cấp thêm vẫn cần kho xác nhận.
- Khi nhận/bắt đầu lần đầu, trừ nguyên bộ theo sức chứa tối đa phòng và định mức snapshot, một lần trong giao dịch nguyên tử. Thiếu thì chặn toàn bộ; giao việc không giữ chỗ mới.
- Hoàn thành, ảnh hoàn thành và dọn lại không trừ lần hai. Giữ yêu cầu ảnh và kiểm tra quyền, người nhận, trạng thái phòng.
- Bổ sung trực tiếp tới thủ kho: xác nhận lượng thực cấp, hỗ trợ cấp một phần, theo dõi phần thiếu, chỉ một yêu cầu mở cho mỗi phân bổ; không duyệt vòng qua giám sát/OM.
- Hết giờ ca tự trả phần còn giữ, hủy yêu cầu bổ sung chưa xử lý và đóng phân bổ một lần. USE đã ghi không được hoàn ngược.
- Chỉ cleaning/rework đã bắt đầu hợp lệ mới tiếp tục ngoài giờ; không nhận việc mới, bắt đầu lần đầu hoặc xin/cấp bổ sung sau ca. Kết thúc sớm tự nguyện có điều kiện riêng.
- Chuyển/hủy việc không tự hoàn USE. Không thêm luồng trả riêng cho công việc hủy khi chưa có quyết định chọn phương án đó.
- Ngoại lệ dữ liệu cũ giới hạn trong danh sách cutover hữu hạn, có audit, không tạo tiêu hao giả hoặc lấy vật tư ca sau, không bắt đối soát thủ công.
- Vật tư đếm được áp dụng số nguyên; số lẻ lịch sử được giữ và trả chính xác. Cô lập lỗi đóng ca nhưng bảo toàn nguyên tử/chống lặp từng ca.

Đồng bộ Business Flow, Use Case, Business Rules, permission matrix, mô tả giao diện, thông báo và sơ đồ. Không mở rộng thay đổi ngoài giờ cho mọi loại công việc.

## Kiểm chứng

- Kiểm tra OOXML trước bước Word: Passed. Skill validator ban đầu thiếu `wml-2012.xsd` cho metadata tự sinh; đã giữ metadata gốc và xác thực lại thành công, không sửa skill.
- Microsoft Word mở, cập nhật số trang mục lục, lưu DOCX và xuất PDF thành công; tiến trình Word của tác vụ đã đóng.
- PDF: 399 trang, so với bản gốc xuất cùng Word là 394 trang. Phân trang thay đổi tự nhiên do độ dài nội dung; không giữ số trang cũ sai với nội dung mới.
- Giữ 248 bảng, 3.419 hàng, 8.873 ô, 58 hình; khổ giấy, lề, độ rộng bảng và kích thước hiển thị hình giữ nguyên. Word chuẩn hóa cách biểu diễn XML và phần mục lục.
- Đối chiếu toàn bộ text: ngoài 237 đoạn dự kiến, chỉ nội dung cache mục lục thay đổi. Không có thay đổi text ngoài phạm vi ở thân tài liệu.
- Không tìm thấy lỗi “Reference source not found” hoặc “Bookmark not defined” trong toàn bộ PDF.
- Kiểm tra trực quan contact sheet và các trang trọng tâm: bìa, mục lục, BF-03, UC-029, UC-171, UC-153/154, UC-164, UI, GBR-174/175. Nội dung đọc được, bảng/sơ đồ không bị cắt trong các trang đã kiểm tra. Không tuyên bố đã nhìn thủ công cả 399 trang.
- Bằng chứng: `plans/261127-1049-srs-revision/validation.json`, `pdf-validation.json`, `rendered/`, bản đồ thay đổi `all-replacements.json` và `diagram-replacements.json`.

Build/test/API/database: Not Run — tác vụ chỉ tạo tài liệu; không sửa mã nguồn, cấu hình hay database, không commit/push/deploy.
