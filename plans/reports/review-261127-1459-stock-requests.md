# Rà soát stock / yêu cầu — 27/11/2026

Status: DONE_WITH_CONCERNS

## Kết luận
Không xác nhận được lỗi bảo mật hoặc mất dòng dữ liệu trong phần mã đã đọc. Đây là rà soát nguồn hiện tại; không chứng nhận kết quả API/SQL thực tế.

## Đã đối chiếu
- `DocumentService.StaffIssues.cs:93-112`: gom nhóm trước tìm kiếm/phân trang; chi tiết truy vấn toàn bộ dòng của khóa nhóm. `Concat` giữ các sự kiện; dòng supply có HANDOVER cùng DocumentLineId được loại để tránh đếm hai lần. Cả danh sách và chi tiết kiểm tra INVENTORY_VIEW theo branch.
- `WorkService.InternalRequestConfig.cs:82-111`: API kiểm tra vai trò gửi, membership bộ phận được cấu hình, mô tả bắt buộc, vai trò/người nhận và CandidateRows. `WorkService.cs:238-242` kiểm lại membership bộ phận gửi.
- `app.tsx:433-451`: URL chỉ chọn trang trong nav hoặc extraPages; supplies/catalog không thuộc extraPages. Nhánh menu riêng thủ kho đã bỏ danh mục, nên URL trực tiếp không mở được trang này cho hồ sơ chỉ STOREKEEPER.
- `InsightService.Inventory.cs:21`: chỉ item đang active vào tồn/cảnh báo. Ledger vẫn có API riêng và không dùng điều kiện active; lịch sử cấp cũng không lọc active.

## Điểm cần xác nhận, không kết luận là lỗi
- Một lần bổ sung chứa cả consumable và reusable có thể tạo **hai nhóm** trên bảng: `StaffSupplyService.cs:162-169` ghi reusable không có DocumentLineId, consumable có chứng từ; `DocumentService.StaffIssues.cs:45,66,93` nhóm consumable theo DocumentId và reusable theo OperationKey. Không mất dòng/nhân đôi số lượng, nhưng cần xác nhận đây là cách trình bày được chấp nhận nếu mong muốn “một lần cấp = một hàng”.
- `work.tsx:916` chưa đặt required động trên textarea mô tả; cấu hình bắt buộc được giải thích trong `request-recipient-fields.tsx:17` và API từ chối thiếu mô tả. Không phải bypass bảo mật; cần kiểm thử thông báo lỗi/giữ biểu mẫu thực tế.
- Kiểm thử cũ `frontend/tests/compact-internal-settings.mjs` vẫn giả lập DEPT_MANAGER, cột và biểu mẫu cũ. Không thể dùng kiểm thử đó làm bằng chứng UX cấu hình mới đã chạy thành công.

## Kiểm chứng / giới hạn
- `node --check frontend/tests/compact-internal-settings.mjs`: Passed (chỉ cú pháp; không chạy browser).
- Build: Not Run. Test nghiệp vụ: Not Run. API/DB: Not Run; không ghi DB, restart, sửa source hoặc thao tác Git thay đổi trạng thái.
- Lệnh git diff không đọc được repository trong môi trường gọi tool, nên đối chiếu source hiện tại và phạm vi giao, không khẳng định từng dòng là thay đổi mới.
- Chưa xác minh backup hoặc trạng thái DB của item 211/215/216; phần đó thuộc controller chính. Request agent đang làm việc, nên cần kiểm tra lại revision cuối.

Câu hỏi còn lại: Có yêu cầu gộp consumable và reusable của cùng OperationKey thành một hàng dù chỉ phần consumable có chứng từ kho không?

