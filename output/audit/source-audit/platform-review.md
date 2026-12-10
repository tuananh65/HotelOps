# Audit platform, authentication và database

Status: DONE_WITH_CONCERNS — hoàn thành báo cáo phần đã đọc; **không hoàn thành toàn bộ phạm vi platform**. Ledger ghi riêng FULL_READ, PARTIAL_READ, INDEX_ONLY và EXCLUDED_PRIVATE. Không diễn giải file được test đọc gián tiếp là đã semantic review.

## Phạm vi và kết luận

Runtime đi từ `src/HotelOps.Api/Program.cs:1` tới `CompactHost.RunAsync`. `CompactHost.cs:127` loại controller ngoài namespace Compact khỏi MVC discovery; controller/service legacy còn nằm trong repository không đồng nghĩa đang cung cấp endpoint. Auth hiện là token ngẫu nhiên 32 byte, client gửi hex Bearer, DB lưu SHA256; session 8 giờ, kiểm tra stamp, trạng thái tài khoản và employment. Đổi mật khẩu và thay quyền thu hồi session. Không thấy hardcode RoleId/BranchId trong các file đã đọc; role code và ngưỡng 5 lần/15 phút/8 giờ là hằng chính sách. Không suy ra cấu hình SQL/SMTP/AI production từ source.

Access kiểm tra role/permission active, thời gian assignment, membership và branch; ALL toàn cục chỉ khi assignment không gắn branch. DEPARTMENT không tự cấp quyền. Restricted session chỉ được me/logout/password. Invitation/setup/recovery dùng hash một lần, fingerprint mật khẩu, Data Protection, lease SQL, retry tối đa 5 lần. SignalR chỉ LongPolling; reader recheck session/stamp/recipient/quyền theo từng nhịp 2 giây. AI chỉ hỗ trợ DEMAND/TRANSFER, provider config bắt buộc, có fallback được gắn nhãn; không có tool ghi nghiệp vụ.

Database: đã đọc mapping user/user_roles/user_sessions, partial runtime/workday/invitation, ba entity auth và DDL invitation. UserId/SessionId/InvitationId là long/bigint; hash 32 byte; rowversion byte[]; account/employment/delivery status là string với DDL constraints. Invitation DDL có FK user/creator, UNIQUE token, CHECK delivery/attempt/time/hash. Mapping invitation không mô tả mọi FK/check nhưng đây là Database First, không coi việc thiếu metadata EF là bằng chứng thiếu constraint SQL. Runtime tắt OUTPUT INSERTED cho bảng có trigger. Chưa đối chiếu tất cả 57 bảng và 234 FK; chưa truy vấn live catalog.

## Lỗi trực tiếp trong source / implementation gap

| ID | Module | Output/File và vị trí | Nội dung hiện tại | Source thực tế / Evidence (symbol) | Classification | Severity | Đề xuất |
|---|---|---|---|---|---|---|---|
| PL-S01 | Worker / notifications | src/HotelOps.Api/Compact/Services/OperationsWorker.cs:43 | Cảnh báo quá hạn theo batch | Tick lấy OrderBy(DueAt).Take(500), sau đó mới kiểm tra EventKey tại dòng 45; mục đã thông báo vẫn thuộc 500 mục đầu ở lần chạy tiếp theo | PARTIALLY IMPLEMENTED | High | Lọc mục cần thông báo trước giới hạn hoặc phân trang ổn định; thêm ca >500 mục mà 500 mục đầu còn mở và đã được thông báo. Bằng chứng static xác định starvation; chưa tái hiện DB. |
| PL-S02 | Authentication audit | input-Report-3_Software Requirement Specification.docx.md:1420,1436; AuthService.cs:16,63 | UC-001 yêu cầu audit login và lock; UC-002 yêu cầu audit logout | Login cập nhật counter/session/LastLoginAt; Logout chỉ RevokedAt. Trong AuthService chỉ ChangePassword gọi audit.Add tại dòng 75. Atomic không tự sinh audit | PARTIALLY IMPLEMENTED | Medium | Giữ requirement audit; bổ sung event thành công/lock/logout với actor phù hợp, tránh secret. Chưa xác minh trigger live có bù audit; kết luận chắc chắn là thiếu ở service. |
| PL-S03 | Password reset | src/HotelOps.Api/Compact/Services/AccountManagementService.cs:117; Infrastructure/ApiSupport.cs:56 | SMTP gửi trước transaction SQL commit | ResetPassword SaveChanges rồi email.Send; Atomic.CommitAsync chạy sau action. SMTP thành công nhưng commit lỗi/cancel sẽ gửi mật khẩu không được lưu | PARTIALLY IMPLEMENTED | Medium | Ghi nhận failure mode đã được comment thừa nhận; thiết kế outbox/delivery state và hướng dẫn retry để không báo người dùng mật khẩu vô hiệu. Không coi SMTP có tính atomic với SQL; chưa fault-injection thực tế. |

Không gắn lỗi timezone cho AdvisoryService chỉ từ AddHours(7): cần xác nhận phạm vi timezone được hỗ trợ trước. SchemaGate chỉ đếm đối tượng và SELECT TOP(0), không xác nhận định nghĩa constraint, nullable hay kiểu/độ dài SQL; đây là giới hạn assurance, không bằng chứng DB hiện sai. Không kết luận thiếu quyền chỉ vì controller gọi service thay vì policy attribute.

## Sai lệch output, tách khỏi lỗi source

Các đường dẫn input dưới đây nằm trong `plans/261127-2210-source-output-audit/`.

| ID | Module | Output/File và vị trí | Nội dung hiện tại | Source thực tế / Evidence (symbol) | Classification | Severity | Đề xuất |
|---|---|---|---|---|---|---|---|
| PL-D01 | Schema | input-Report-4_Software Design Specification.docx.md:317,319 | 49 bảng, 205 FK, 97 CHECK, schema 3.0.0 | Infrastructure/SchemaGate.cs:14-18 yêu cầu 57/234/116/38; docs/restructure-v2/DATABASE_SCHEMA_DELTA.md:9-14 ghi hai baseline vẫn cùng version | OUTDATED | High | Tách baseline 49 bảng khỏi hợp đồng V2 57 bảng; liệt kê 8 bảng mới. Không dùng riêng 3.0.0 để nhận diện tương thích; số live DB vẫn UNVERIFIED. |
| PL-D02 | Architecture | input-Report-4_Software Design Specification.docx.md:334-350 | Package diagram mô tả legacy cookie/CSRF và HotelOps.Api.Controllers như runtime | Program.cs:1; CompactHost.cs:127 chỉ giữ Compact.Controllers; SessionAuthentication.cs:17 xác minh Bearer SQL | INCONSISTENT | High | Gắn nhãn các package legacy là không đăng ký ở host hiện tại; thay sơ đồ runtime bằng Compact.*. Cùng SDS phần Security dòng312 đã đúng nên không kết luận toàn bộ SDS mô tả JWT. |
| PL-D03 | Worker/email | input-Report-4_Software Design Specification.docx.md:297,314,322 | Hai hosted services; SMTP chỉ gửi mật khẩu tạm | CompactHost.cs:39,56,58 đăng ký ba worker; InvitationEmail.cs Send tạo setup link; AccountInvitationService.Queue/Forgot dùng outbox | OUTDATED | Medium | Thêm InvitationDeliveryWorker, token setup/recovery, retry/lease và mục cấu hình Email tách khỏi PasswordResetEmail. |
| PL-D04 | Login contract | input-Report-3_Software Requirement Specification.docx.md:1420-1422 | Login và forgot chấp nhận username hoặc email | AuthService.cs:20-22; AccountInvitationService.Forgot chỉ x.Username==identifier; SRS_CHANGE_NOTES.md phần approved25Nov xác nhận Username only | OUTDATED | Medium | Đổi UC-001 normal/alternative/exception flow sang Username only, giữ generic recovery response. Đây là quyết định mới đã phê duyệt, không phải implementation gap email-login. |

## Traceability và khoảng trống

Xem platform-traceability.csv. Mapping tới test case chi tiết chưa hoàn thành; Report5 đã đọc các đoạn scope/environment/test strategy, không kiểm hết workbook và ảnh. Không gắn PASS chức năng dựa trên tài liệu mô tả test. Đã xác minh sự tồn tại auth/invitation/SignalR/advisory trong source; cần bổ sung mapping sang UC/sequence/test có ID cụ thể.

## Validation thực thi

- `node --check deployment/database-package.mjs`: Passed.
- `node --check deployment/render-migration.mjs`: Passed.
- `node --test deployment/tests/database-package.test.mjs deployment/tests/migration.test.mjs`: **6 passed, 0 failed, 0 skipped**. Package test dùng dữ liệu synthetic riêng ở temp và tự dọn; không giải mã backup repository, không đọc private key người dùng. Migration test render SQL và kiểm text, không chạy SQL.
- C# build/test: Not Run bởi reviewer này; không sửa C#. Kết quả controller tổng hợp lấy từ log do agent chủ chạy, không suy diễn ở đây.
- API/live DB/SMTP/live AI/deployment: Not Run. Không sửa source, DB, docs gốc; không commit/push/deploy.
- Git diff thử với 3566a5ad thất bại (git chuyển sang no-index/usage); chưa có kết luận changed/deleted từ history bởi reviewer này. Controller cần dùng Git metadata đã xác minh của session gốc.

## Coverage chưa hoàn tất

Chưa đọc đầy đủ InsightService và các partial, toàn bộ entity/data mapping, shift/security helpers, legacy source, toàn bộ SQL/PowerShell và deployment shell. Không đủ để ký xác nhận audit platform 100%. Ledger index chỉ phản ánh file tồn tại; file INDEX_ONLY phải được tiếp tục đọc. Không xác minh schema encrypted backup, runtime infrastructure hay hình ảnh embedded SDS. Không dùng statement lịch sử ngày25Nov trong schema delta để khẳng định production ngày27Nov chưa đổi.

Ưu tiên: xác minh và sửa starvation worker; bổ sung audit auth và failure-mode reset; cập nhật schema/package/worker/login trong SDS/SRS; tiếp tục ledger INDEX_ONLY và khép kín test traceability.
