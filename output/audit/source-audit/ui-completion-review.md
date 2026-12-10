# Audit compact bổ sung — phạm vi chưa hoàn tất

Status: DONE_WITH_CONCERNS đối với báo cáo bàn giao; **chưa hoàn tất toàn bộ scope được giao**.

Đã đọc ngữ nghĩa trọn 86/126 file compact còn thiếu trong ledger đầu vào, tương ứng 5.203 dòng theo ledger. Còn 40 file chưa đọc ở lượt này; giữ chính xác trạng thái cũ trong `previous_status`, không nâng thành READ_FULL. Chi tiết từng file nằm tại [ui-completion-coverage.csv](ui-completion-coverage.csv). Không đọc lại các file vốn READ_FULL. Hai output này không thay thế frontend-review.md/frontend-coverage.csv.

Giới hạn thực tế: dung lượng đọc của lượt này chưa đủ để xử lý 40 file còn lại, đặc biệt work.tsx, rooms.tsx, catalog.tsx, documents.tsx, inventory-documents.tsx và hai CSS lớn. Đây là khoảng trống review, không phải xác nhận các file đó đúng hoặc không có lỗi. Controller cần tiếp tục từ các dòng NOT_READ_THIS_PASS trước khi đóng audit toàn compact. Không có câu hỏi nghiệp vụ buộc dừng read-only review.

## Lỗi source xác nhận

### UI-C01 — Medium — form xác minh lô làm mất độ chính xác thời điểm nhập

- Nguồn: `frontend/src/compact/inventory-lifecycle.tsx:52` nạp receivedAt qua `toISOString().slice(0,16)`; dòng 45 chuyển lại datetime-local sang ISO trước PUT.
- Hợp đồng: `src/HotelOps.Api/Compact/Services/InventoryLifecycleService.cs:67-70` yêu cầu ReceivedAt trùng tuyệt đối với giá trị lưu nếu lô đã có entry số lượng âm. Thay trạng thái vẫn đi qua kiểm tra này.
- Tái hiện thuần JavaScript đã chạy với TZ Asia/Bangkok: giá trị `2026-11-27T03:15:42.123Z` hiển thị `2026-11-27T10:15`, gửi lại `2026-11-27T03:15:00.000Z`. Không sửa ô thời gian vẫn mất 42.123 giây.
- Tác động: thủ kho chỉ muốn cách ly hoặc đổi trạng thái một lô đã xuất, có giây/phần giây khác 0, sẽ gặp ISSUED_BATCH_IDENTITY_IMMUTABLE. Với lô chưa xuất, lưu metadata có thể ghi lại thời điểm đã bị làm tròn.
- Đề xuất: giữ nguyên timestamp gốc khi không thay đổi ô; chuyển timezone nhất quán và hỗ trợ độ chính xác cần thiết. Không bỏ kiểm tra bất biến của backend.
- Quan sát phụ có điều kiện: nếu API trả UTC không offset, `new Date(edit.receivedAt)` hiểu giờ local. Probe cho input `2026-11-27T03:15:00` gửi `2026-11-26T20:15:00.000Z`. Chưa xác minh JSON từ endpoint/DB thật nên không khẳng định mọi response hiện bị lệch 7 giờ.

### UI-C02 — Medium — không thể gán Maintenance Staff qua quản lý tài khoản

- Nguồn: `frontend/src/compact/account-management.tsx:292-298`, đặc biệt whitelist ở dòng 293, chỉ giữ OWNER, OPERATION_MANAGER, HOUSEKEEPING_SUPERVISOR, HK_STAFF, MAINTENANCE_SUPERVISOR, RECEPTION, STOREKEEPER; bỏ MAINTENANCE_STAFF dù catalog trả vai trò active.
- API: `src/HotelOps.Api/Compact/Services/UserService.cs:143-150` cho gán role active sau kiểm ROLE_MANAGE và eligibility; không có whitelist bảy role tương ứng. SYS_ADMIN có điều kiện riêng, không đề xuất mở quyền đó tùy tiện.
- Quyết định hiện hành: `docs/ui/compact-ux.md:252` yêu cầu Maintenance Staff thực hiện; dòng 299-303 tiếp tục tách trưởng đội phân công và nhân viên báo kết quả. `frontend/src/compact/p0-error-messages.ts:50-51` cũng giải thích actor nhân viên bảo trì trong thông báo lỗi.
- Tác động: quản trị không chọn được vai trò cần cho nhân viên bảo trì mới trong UI mặc dù hệ thống còn luồng thực thi cho actor này. Không kết luận bản ghi role đang có/không có trong DB vì không truy vấn DB.
- Đề xuất: cập nhật tập role được gán theo hợp đồng backend và quyết định UX mới; giữ các ràng buộc scope/quyền. Không sửa role dữ liệu từ nội dung Report 3 cũ.

## Sai lệch output, tách khỏi bug source

| ID | Output và vị trí | Nội dung | Bằng chứng hiện tại | Phân loại / tác động |
|---|---|---|---|---|
| UI-D01 | input-Report-3_Software Requirement Specification.docx.md:6028, GBR-018; input-Report-4_Software Design Specification.docx.md:1707 | Tám role, Maintenance Staff được thay bằng Maintenance Supervisor | Compact UX:252,299-303 vẫn yêu cầu nhân viên bảo trì; bộ lỗi p0 phản ánh actor này; UI-C02 cho thấy một phần UI còn theo danh sách cũ | OUTDATED/INCONSISTENT, High: người đọc có thể gộp sai actor thực hiện và actor phân công, tạo test/thiết kế sai. Cập nhật Report3/4 theo quyết định mới, không xóa staff khỏi source để khớp bản cũ. |
| UI-D02 | input-Report-3_Software Requirement Specification.docx.md:6034, GBR-024 | Quên mật khẩu chỉ dẫn liên hệ quản trị; không có public reset token V1 | forgot-password.tsx:22 gọi POST invitations/forgot-password; setup-password.tsx:22 nhận token. InvitationsController.cs:12-15 AllowAnonymous. AccountInvitationService.cs:71-89 tạo token dùng một lần, hạn 30 phút ở dòng 82 | OUTDATED, Medium: mô tả thiếu luồng tự khôi phục đã triển khai, ảnh hưởng kiểm thử security/recovery. Bổ sung anonymous request, kết quả chung chống dò account, rate limit, expiry, một lần dùng và revoke session khi đổi mật khẩu. Không phải kết luận có lỗ hổng. |

Đã đọc toàn `docs/sds/frontend.md` và `docs/srs/interfaces.md`. S02/S03/S29 tương ứng setup/forgot/profile/account management đã đọc; S23 tương ứng document form và các helper kho, nhưng inventory-documents còn chưa đọc nên không đánh MATCHED toàn S23. Report4:1670-1709 đọc đoạn session/CORS/RBAC; Report3 chỉ đọc các đoạn liên quan actor, GBR và kết quả tìm theo từ khóa, không tuyên bố đọc toàn Report3/4. Compact UX đọc những đoạn quyết định liên quan, không toàn bộ lịch sử. Sai lệch stock advisory đã có FE-D02 ở báo cáo trước, không đếm lại thành phát hiện mới.

## Hành vi đã xem trong 86 file

- Account filters giữ quan hệ branch/department/role cùng scope, không trộn bộ phận của branch khác khi lọc. Admin lấy creation-options, kiểm trùng username/email phía UI và policy mật khẩu; backend vẫn là authority. Profile xử lý stale, bắt tải lại; reset form không lưu Gmail credential ra storage và account-management xóa input nhạy cảm sau lần gửi.
- RolePermissions bảo vệ SYS_ADMIN ở UI; phép PUT thay toàn bộ grants lấy từ danh sách catalog pageSize=100. Chưa có bằng chứng số permission vượt 100 nên không nâng nguy cơ phân trang thành lỗi mất quyền confirmed.
- Transfer form dùng capability transfer/inventory từ detail, key ổn định theo lần mở thao tác, giữ partial receipt và tiến độ đối soát; không xem phần chưa nhận là mất hàng. Batch adjustment chọn lô; stocktake giữ rowVersion. InventoryDocumentForm tách create/derive/line/action, giới hạn số lượng theo remaining; phép ghi sổ cuối cùng do backend kiểm tra.
- Reusable inventory tách role STOREKEEPER/OM và work context, giữ key cho lần xử lý, phân biệt legacy review; chưa kiểm xuyên backend cho toàn bộ transition nên không chứng nhận toàn luồng đúng.
- useCatalogRows đọc các trang rồi lọc, abort khi key đổi; branch tree chỉ tải cấu trúc khi mở. Hotel selector render hình học Three.js một lần rồi dùng poster, dispose geometry/material/renderer; không phải mô hình dữ liệu tầng thật. Không có kiểm hình ảnh/browser trong lượt này.
- ShiftClose có lock ref, dùng canEnd backend, poll khi dialog mở và refresh sau xử lý. Supply balance chỉ tổng hợp lịch sử/cấp/hoàn theo allocation. SchedulingStaff dùng personnel/workday, không gọi users. Không xác nhận giờ ca thực bằng DB.
- RoomIssueReportForm giới hạn Reception ở BROKEN, yêu cầu số nguyên dương/asset quantity=1 và maxReportableQuantity; chọn loại/nhóm khác reset selection. Giới hạn batch 50 vẫn dựa backend, không tự cho là lỗi bảo mật khi form cho chọn nhiều rồi server từ chối.
- AlertPopup giữ nội dung trong modal, dedup cùng lớp, tự đóng thông báo thụ động sau 5 giây; panel có control không tự hết hạn. Các CSS đã đọc có breakpoint, wrap, nhãn trạng thái và focus; đây là kiểm source, không phải kiểm pixel hay WCAG.
- Các module vốn ngoài import closure như branch-metrics, execution-checklist-picker, cleaning-supply-reconciliation, room-material-verification, weekly-calendar vẫn được đọc khi thuộc scope. Không gọi chúng là dead code chỉ dựa closure, không gán nội dung cũ ở đó thành hành vi production đã chứng minh.

## Kiểm chứng và thay đổi

- Tạo duy nhất `ui-completion-review.md` và `ui-completion-coverage.csv` trong thư mục audit được giao. Không sửa mã nguồn, DB, docs gốc hoặc các báo cáo của reviewer khác; không commit/push/deploy.
- `node --check` trên script probe qua stdin: Passed. Chạy probe với node qua stdin: Passed, xác nhận phép chuyển đổi timestamp mất giây và trường hợp offsetless nêu trên. Probe là phép toán thuần, không mock API và không ghi DB.
- Build: Not Run (không sửa source). Automated suite: Not Run. Browser/API thật/database/email: Not Run. Không có process nền.
- Shell sandbox lần đầu lỗi setup helper; các lượt đọc tiếp dùng escalation read-only được phép. Một số output đầu bị cắt; đã đọc bù account-management 101-175 và toàn reusable-inventory/stocktake-items trước khi đánh READ_FULL. Đọc nhầm tên InvitationController/StockBatch một lần báo missing path; đã tìm owner thực InvitationsController/InventoryLifecycle.cs. Chưa đọc entity InventoryLifecycle.cs nên không dùng nó làm bằng chứng timezone serialization.
- Lượt này có output tool nhiễu do chuỗi ghi log lặp ở một lần gọi; không dùng chuỗi đó làm bằng chứng đọc file hay kiểm chứng. Không ảnh hưởng source/artifact.

Không được dùng tên file “completion” để kết luận hoàn tất. Scope còn mở đúng 40 file trong CSV; cần đọc tiếp các file đó và kiểm các hợp đồng backend liên quan trước khi chốt toàn frontend.
