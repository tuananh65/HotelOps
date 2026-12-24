# Sự cố, bảo trì và tài sản Compact

Đối chiếu quy tắc trong docs/ui/compact-ux.md, SRS_CHANGE_NOTES.md, phân quyền và các thực thể Compact. Phạm vi FE-06, FE-07.

| Mục | Thay đổi và giới hạn |
| --- | --- |
| 5.1 | Báo hỏng lấy mức độ SEVERITY đang hoạt động, tình trạng có khách từ phòng, cảnh báo chặn, lưu và trình bày mức độ khi xác nhận. Giữ cấu hình READINESS/SAFETY và chặn đến kiểm tra theo quyết định trước. Chưa chốt thời hạn, thẩm quyền thay đổi chặn. |
| 5.2 | Ưu tiên tab tài sản khi có dữ liệu, dự phòng vật tư hoặc sự cố chung, rút gọn mô tả vào tiêu đề kèm số phòng. Giữ giới hạn ngữ cảnh của giám sát. |
| 5.3 | Lấy ưu tiên đang hoạt động trùng mã mức độ, truyền ưu tiên và hạn có sẵn khi tạo việc, xếp hàng theo thứ tự cấu hình. Không tự đặt phút SLA. Hiện họ tên người xử lý, ẩn dòng phối hợp con khi người xem thấy sự cố gốc, giữ lịch sử. |
| 5.4 | Cần tích hợp trong work.tsx của nhóm dọn phòng. OM xem sự cố gốc qua #room-issues?id=..., quyết định qua #requests?domain=replacement&id=... với ID việc sửa. |
| 5.5 | Lấy lý do và ảnh gắn báo cáo thất bại, điền sẵn cho trưởng đội. Lịch sử tài sản hiển thị kết quả không sửa được. Giữ trạng thái kết thúc lần sửa theo quy tắc hiện hành và phân biệt bằng Result. |
| 5.6 | Mở kiểm tra lại với kết quả trống, bắt buộc chọn, trượt phải ghi chú. |
| 6.1 | Xác nhận duyệt, bước lắp cần ghi chú thực tế, ghi lịch sử theo hồ sơ cũ. Chưa có phê duyệt cho trạng thái mua/nhận riêng, chi phí, hạn mức. Ảnh kỹ thuật chỉ có khi được quyền xem việc, OM không tự nhận quyền này. |
| 6.2 | Nhãn đang hỏng, khóa chọn tài sản có báo hỏng mở và kiểm tra trùng trong giao dịch. Cảnh báo OM chuyển lễ tân báo phòng khi cần. OM hiện bị cấm tạo sự cố. |
| 6.3 | Kiểm tra trượt gọi SetMaintenanceAssetCondition về FAULTY, giữ chặn hiện hữu, mở lại việc và xóa kết quả cũ trên lần thực hiện đang mở. |
| 6.4 | Tên, vai trò, thời điểm, tình trạng trước/sau và hành động Việt hóa trong tài sản và sự cố. Vai trò tài sản theo phân quyền có hiệu lực tại thời điểm ghi. Phần phòng do nhóm phòng xử lý. |
| 8.2 | Lỗi xác nhận sớm nêu rõ cần chờ kết quả dọn, tránh hiển thị cùng lỗi ở nhiều tầng hộp thoại. |

Kiểm thử 15/15 đạt trong asset-replacement-flow, compact-maintenance-outcome, room-report-object-types, compact-v3-round02-room, compact-reusable-incidents và room-issue-action-status. Kiểm thử trình duyệt dùng fixture của repo. RoomIssueTitleTests đạt 2/2 sau sửa CS0117, build riêng .artifacts/repair20-bin vì .NET Host PID 43440 khóa DLL mặc định. Chưa gọi API ghi hay kiểm chứng trên SQL. Build và kiểm thử toàn giải pháp do tác nhân chính chạy.

Tích hợp 5.4 đã có roomIssueId trên các dòng work và liên kết từ lịch sử tài sản. Nút trong work.tsx do nhóm tích hợp xử lý. 5.2 chưa có tải ảnh ngay lúc tạo phiếu vì quyền tạo báo cáo IR_CREATE khác quyền ghi ảnh INCIDENT_CREATE. 6.1 biểu mẫu mới yêu cầu ghi chú, API giữ tương thích client cũ theo Note2511MaintenanceDatabaseTests.
