# Hiển thị yêu cầu vật tư trong Hộp yêu cầu

## Kết quả cần đạt

Phiếu MATERIAL_REQUEST mà người dùng có quyền xem phải xuất hiện trực tiếp trong Yêu cầu nội bộ → Hộp yêu cầu, không cần mở thông báo trước. Giữ thông báo và màn chi tiết/xử lý chứng từ hiện hành. Giữ phân quyền chi nhánh, quyền OWN, các yêu cầu refill và công việc khác. Không đổi backend, schema, quyền hay dữ liệu; không commit/push.

## Chẩn đoán

Hai subagent xác nhận: API requests lấy WorkItems/RequestWorkflows; useDomainRequests chỉ hợp nhất ghi giảm, thay thế và mua tài sản. Phiếu MATERIAL_REQUEST trong InventoryDocuments chưa được lấy vào inbox. Documents API đã lọc MR_VIEW/branch/OWN, tạo thông báo khi submit. Mở chi tiết không tạo workflow. Giao diện đã refresh khi notification-change, focus và mỗi 30 giây.

Database Development tại máy này chưa có phiếu MATERIAL_REQUEST để tái hiện dữ liệu trong ảnh. Kiểm chứng trình duyệt dùng API intercepted và phải ghi rõ giới hạn đó.

## Tiến độ

- [x] AgentKit và subagent frontend/backend khảo sát, xác định nguyên nhân.
- [x] Đối chiếu docs UI và API list/detail/permissions. Runtime API 29596/5081 và web 24688/5173 còn chạy, không tạo bản sao.
- [x] Worker bổ sung projection vật tư, hàng đợi và điều hướng chi tiết trong use-domain-requests.ts/requests.tsx cùng helper material-request-inbox.ts.
- [x] Worker kiểm thử trình duyệt với thành phần thật và API intercepted: 5 passed; đối chứng mã trước sửa thất bại đúng hai tình huống thiếu phiếu vật tư/phân trang. Bao phủ trước khi mở thông báo, cập nhật notification-change, 101 phiếu, trạng thái, quyền và chi nhánh.
- [x] Build frontend và regression Compact; review độc lập. Build đạt, 6/6 kiểm thử riêng và 64/64 Compact CI đạt; giữ hai cảnh báo SignalR hiện có.
- [x] Cập nhật docs owning surface, báo cáo và kiểm tra runtime. API health ok, web HTTP 200; giữ hai tiến trình Development hiện có.
- [x] Journal local: [Material requests in unified inbox](../journals/2026-12-14-material-requests-in-unified-inbox.md). AgentWiki publish skipped.

## Phân công

- material_inbox_implementation: hai file frontend nêu trên, helper nhỏ nếu cần; không sửa tests/docs.
- material_inbox_browser_tests: frontend/tests/compact-material-inbox.test.mjs và artifacts tạm; không sửa production.
- Controller: tích hợp, tài liệu, kiểm chứng build, review và bàn giao. Giữ nguyên thay đổi hoàn thành dọn phòng bằng ảnh của công việc trước.

## Review và tích hợp

Reviewer phát hiện loại trùng dựa trên workflow đã lọc queue/search có thể đưa phiếu của người khác đang xử lý trở lại Cần xử lý. Controller đã đổi sang tập workflow được phép xem chưa lọc khi cần; regression mới cho queue/search và build/test cuối đều đạt. Xem [báo cáo kiểm chứng](../reports/fix-261214-1541-material-request-inbox.md).
