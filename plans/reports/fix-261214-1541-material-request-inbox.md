# Hộp yêu cầu hiển thị phiếu vật tư

Ngày: 14/12/2026. Nhánh: `feature/BE2-room-material-request`. Không commit/push.

## Kết quả

Phiếu MATERIAL_REQUEST được lấy trực tiếp từ API documents và xuất hiện trong Yêu cầu nội bộ → Hộp yêu cầu, không cần mở thông báo. Giữ tab Yêu cầu vật tư, thông báo và luồng chi tiết duyệt/cấp phát. Tải mọi trang, tự cập nhật qua notification-change, focus và timer hiện có; giữ quyền MR_VIEW/OWN/chi nhánh của API. Tài khoản chỉ có MR_VIEW vẫn có thể dùng hộp yêu cầu vật tư mà không cần IR_VIEW.

Hàng đợi Cần xử lý phân biệt người tạo bổ sung thông tin, thủ kho duyệt độc lập và cấp phát. Đã cấp đủ/đóng phần còn lại vào Hoàn thành; từ chối/hủy vào Từ chối. Khóa hàng có namespace để tránh trùng ID với công việc. Chứng từ thuộc workflow được đại diện bởi workflow và không xuất hiện lại thành việc cần xử lý khi workflow đã do người khác nhận; chứng từ nguồn bảo trì thông thường vẫn hiện.

## Nguyên nhân và review

API requests chỉ trả WorkItems/RequestWorkflows, còn useDomainRequests trước đây chỉ ghép ghi giảm/thay thế/mua tài sản. InventoryDocuments loại MATERIAL_REQUEST bị thiếu, dù DocumentService đã gửi thông báo khi submit và cho phép đọc chi tiết. Không có lazy creation lúc mở thông báo.

Hai subagent scout xác nhận độc lập frontend/backend. Worker triển khai và worker kiểm thử sở hữu các file riêng. Reviewer phát hiện loại trùng dùng danh sách workflow đã lọc có thể đưa phiếu APPROVED của thủ kho khác trở lại Cần xử lý. Đã sửa bằng tập workflow được phép xem chưa lọc khi queue/search cần và thêm regression riêng cho cả queue lẫn tìm kiếm. Không thay đổi quyền backend hay schema.

## File của tác vụ này

- `frontend/src/compact/requests.tsx`: hợp nhất danh sách, mở chi tiết, bộ lọc loại tiếng Việt và kiểm tra workflow đại diện.
- `frontend/src/compact/use-domain-requests.ts`: tải các trang chứng từ theo quyền/chi nhánh, ánh xạ hàng đợi.
- `frontend/src/compact/material-request-inbox.ts`: projection chứng từ, trạng thái, điều kiện cần xử lý và nhận diện workflow đại diện.
- `frontend/tests/compact-material-inbox.test.mjs`: regression trình duyệt thành phần thật, API intercepted.
- `docs/ui/compact-ux.md`: cập nhật quyết định hiển thị phiếu vật tư trong inbox.
- `plans/261214-1541-material-request-inbox/plan.md`, báo cáo này và journal local: hồ sơ thực hiện.

Giữ nguyên các thay đổi hoàn thành dọn phòng bằng ảnh từ tác vụ trước và các file khác đã có sẵn. Không sửa C# trong tác vụ inbox này.

## Kiểm chứng

- `npm.cmd run build`: Passed, TypeScript và Vite. Hai cảnh báo PURE annotation từ `@microsoft/signalr` vẫn còn như trước.
- `node --test tests/compact-material-inbox.test.mjs`: 6 passed, 0 failed, 0 skipped (5 tình huống con và nhóm tổng).
- `npm.cmd run test:compact:ci`: 64 passed, 0 failed, 0 skipped.
- Prettier bốn file code/test: Passed. `git diff --check`: Passed; Git nhắc chuyển LF/CRLF trên các file frontend, không có lỗi whitespace.
- Đối chứng snapshot mã trước sửa: test thất bại đúng tại phiếu không xuất hiện và danh sách 101 phiếu; trường hợp thiếu MR_VIEW vẫn đạt.
- Bao phủ: hộp thư mở mới; sourceWorkId bảo trì; notification-change trước đọc chi tiết; ID trùng giữa công việc/chứng từ; trạng thái và người tạo; mở chi tiết của thủ kho/người tạo; 101 phiếu; đổi chi nhánh khi response chưa về; thiếu MR_VIEW; MR_VIEW không IR_VIEW; workflow do người khác xử lý không trở lại qua lọc queue/search.
- Test bổ sung lần đầu sai locator do dùng ba dấu chấm ASCII thay dấu `…` của UI; đã sửa locator đúng, toàn bộ test chạy lại đạt. Lần chạy Prettier trong sandbox bị EPERM; chạy đúng file với quyền công cụ được duyệt đã đạt.
- Runtime giữ API PID 29596/5081 và Vite PID 24688/5173. API `/health` trả ok, schema 3.0.0, 57 bảng; frontend HTTP 200. Không thêm dev server.

## Giới hạn

Database Development tại máy này không có phiếu MATERIAL_REQUEST như ảnh. Test dùng thành phần React/Auth/chi tiết chứng từ thật trong Edge với API intercepted, không phải E2E SQL/SignalR thật. Không ghi database hoặc gọi API mutation. Backend tạo thông báo và giới hạn quyền được đối chiếu mã nguồn, giữ nguyên. Không chạy lại build/test .NET cho thay đổi frontend này; kết quả backend của tác vụ hoàn thành bằng ảnh được ghi ở báo cáo riêng.

Danh sách chứng từ chưa có updatedAt: sắp xếp dùng closedAt, postedAt, approvedAt, createdAt theo dữ liệu hiện có, không thêm trường giả. AgentWiki publish skipped; chỉ ghi journal local.
