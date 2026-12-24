# Kho và yêu cầu vật tư · 20/12

Đối chiếu nhóm 3, 7.2 và 8.2 với FE-08, FE-09, FE-10, SRS_CHANGE_NOTES và quyết định trong docs/ui/compact-ux.md ngày 27/11, 29/11, 14/12, 18/12. Phạm vi là Project 2. Các quyết định chờ khách sạn vẫn áp dụng quy trình đã duyệt.

| Mục | Thay đổi và giới hạn |
| --- | --- |
| 3.1 | Hộp duyệt hiển thị số xin và lượng khả dụng từ StockBatchAccounting theo kho và đơn vị từng dòng. Form xin cảnh báo thiếu khi có quyền INVENTORY_VIEW và có dữ liệu cho vật tư trong kho cấp cá nhân. HK thiếu quyền đó sẽ không thấy số kho. Quy tắc 18/12 giữ xuất đủ hoặc từ chối. Phần xác nhận thực nhận do phiên điều phối chỉnh đồng thời tại ValidatePersonalIssue và MaterialHandovers, cần kiểm tra tích hợp riêng. |
| 3.2 | Mở Tạo nhập kho để nhập nhà cung cấp, số phiếu giao tùy chọn và ghi chú. Chỉ POST khi Lưu bản nháp. Số giao lưu trong ghi chú. Thay mã GUID bằng số thứ tự hiển thị. Quyết định 29/11 đặt ghi sổ ở danh sách, giữ tự lưu thông tin sau khi tạo và không nhập giá. Lô nhập tiếp tục qua cách ly và xác minh hạn. Chưa có dữ liệu riêng cho số theo phiếu, bằng chứng chênh lệch, ảnh và lô/hạn trong bản nháp. Cần chốt biểu mẫu và phê duyệt trước khi thay quy trình. |
| 3.3 | Người nhận lấy đúng vai trò OM gắn quyền ROOM_SUPPLY_CONFIG cùng nhánh, còn hiệu lực, khác người lập. Có cảnh báo nếu thiếu người duyệt. Nhật ký dịch sự kiện chọn lô, gửi, hủy và từ chối. Nếu chưa có đúng tổ hợp quyền trong dữ liệu thật, đề nghị vẫn chờ. Cần khách sạn xác nhận thẩm quyền. |
| 3.4 | Nạp theo kho hoặc nhóm từ insights/stock lọc đúng kho, bỏ dòng đã có, chia từng đợt tối đa 100 theo phiên bản. Đợt trước được giữ nếu đợt sau lỗi. Dòng mới có countedQty null, hiển thị dấu gạch trước khi đếm. Lưu khi rời ô, giữ số 0 đã nhập, chặn chốt nếu thiếu số đếm. Dùng Chốt kiểm kê ở danh sách và chi tiết. Dữ liệu cũ ghi 0 không phân biệt được với số 0 đếm thật. |
| 3.5 | Nội dung kit mô tả đủ dụng cụ, tiêu hao, đồ vải. WorkingKit có sẵn định mức cố định, backend chỉ cho yêu cầu phần thiếu. Chọn thủ kho khi có đồ vải, yêu cầu thường theo hàng đợi. Định mức theo tầng và chỉ định riêng thủ kho cho hàng tiêu hao cần quyết định nghiệp vụ. |
| 3.6 | Khi từ chối MR giữ nguyên lý do xin, lưu lý do, người và thời điểm trong DocumentEvent REJECT. Tra CREATED cho phiếu cũ nếu còn sự kiện. Hủy hoặc từ chối mới đóng công việc phối hợp qua liên kết LinenSupplyRequest, kết thúc ghi giờ và phân công, ghi sự kiện CANCEL và audit trong giao dịch. Không sửa hồi tố các việc cũ. |
| 3.7 | Hộp thư gom phiếu theo liên kết PersonalMaterialSubmission và LinenSupplyRequest, giữ nút mở từng phần đang nhìn thấy. Hiện tên, ca, số phiếu gọn và nhãn tiếng Việt. Các chứng từ độc lập vẫn cần duyệt riêng. Bộ lọc chỉ gom được các phần có liên kết hiện diện trong kết quả. |
| 3.8 | Hiện thời lượng chờ đã có và cảnh báo thiếu như 3.1. Cần thời hạn và người nhận để gắn quá hạn và gửi nhắc. |
| 3.9 | Khi thiếu thủ kho nhận đồ vải, báo rõ chưa gửi và cho tải lại. Chờ quyết định hàng đợi ngoài ca hoặc người thay thế. |
| 7.2 | Thông báo từ chối có số phiếu, tên người xử lý, lý do một dòng theo giới hạn tiêu đề. Bỏ tự thông báo cập nhật khi người tạo gửi MR. Bổ sung số phiếu khi gửi và xuất. Phần chuông và đánh dấu đọc do nhóm giao diện chung kiểm tra. |
| 8.2 | Kiểm tra tổng lượng từng dòng trước khi gửi, báo tên vật tư, số thiếu và tổng đã nhập. Xử lý lỗi API riêng cho sai tổng, tồn lô thiếu và phiếu bị khóa. |

## Tệp

- Backend trong src/HotelOps.Api/Compact/Services gồm DocumentService.cs và các phần BatchAdjustment, Draft, Inventory, LinenSupply, MaterialHistory, PersonalFulfillment cùng RequestWorkflowService.RefillOptions.cs.
- Frontend trong frontend/src/compact gồm batch-adjustment.tsx, document-list-actions.tsx, documents.tsx, inventory-document-form.tsx, inventory-document-model.ts, inventory-documents.tsx, material-request-decision.tsx, material-request-history.tsx, material-request-inbox.ts, material-request-summary.tsx, personal-material-request.tsx, requests.tsx, stocktake-items.tsx và use-domain-requests.ts.
- Kiểm thử trong frontend/tests gồm compact-material-inbox.test.mjs và compact-hk15-materials.test.mjs.

## Kiểm chứng

- TypeScript và kiểm tra diff đã qua. Git cảnh báo tự đổi LF sang CRLF.
- Kiểm thử browser chạy với API chặn tại trình duyệt. compact-material-inbox.test.mjs qua 17/17 sau khi khôi phục tiêu đề dự phòng khi thiếu tên người gửi. Các ca của compact-hk15-materials.test.mjs đã qua gồm lưu nháp nhập, sai tổng lô, nạp nhóm kiểm kê và lưu số 0.
- compact-shift-material-lifecycle.test.mjs dòng 330 thất bại khi thành phần ca đang được thay đổi đồng thời truy vấn handovers. Các nhánh xác nhận xuất qua hai trang đều qua.
- Build và test toàn giải pháp do phiên điều phối chạy. Chưa gọi API thật hoặc ghi dữ liệu SQL trong phần kiểm tra này.
