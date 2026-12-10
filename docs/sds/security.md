# 8. Thiết kế bảo mật

[Mục lục SDS](../SDS_HotelOps.md) · [NFR](../SRS_HotelOps.md#6-yêu-cầu-phi-chức-năng).

## 8.1 Tài sản và trust boundary

Tài sản được bảo vệ gồm credential/session/invitation token; hồ sơ nhân viên, membership và grant; room/work/asset state; stock/custody ledger; ảnh chứng cứ; audit và backup. Boundary: browser → reverse proxy → API → SQL/files; hosted worker → SMTP/AI; operator → scripts/secret/CI. Browser, route ID, file upload và text báo cáo không phải nguồn quyền.

Đây là threat model cơ bản từ boundary và control trong source, không phải pentest hay chứng nhận an toàn. [src: host](../../src/HotelOps.Api/Compact/CompactHost.cs), [Access](../../src/HotelOps.Api/Compact/Security/Access.cs), [EvidenceService](../../src/HotelOps.Api/Compact/Services/EvidenceService.cs), [Compose](../../docker-compose.yml).

## 8.2 Mối đe dọa, control và phần chưa chứng minh

| Mối đe dọa | Control có trong source | Giới hạn / việc cần kiểm |
|---|---|---|
| Đoán mật khẩu/chiếm phiên | PasswordHasher, lockout, rate login, raw token đủ dài/hash, expiry/revoke/stamp | Chưa có load/security test runtime của snapshot; không có bằng chứng MFA/SSO |
| Truy cập chéo branch hoặc người khác | Access + membership + ALL/BRANCH/OWN + service ownership/role/shift; FK ghép branch | UI hiding không bảo vệ API; grants live chưa đo |
| Tự duyệt hoặc giả người xử lý | Independent approval/inspection, assignment/execution binding, handler authority | Không suy mọi supervisor được làm mọi action |
| Replay/double-post hoặc stale overwrite | Serializable, rowversion, OperationKey/payload hash, SQL constraints, locks | Semantics retry khác service; không tự resend mọi mutation |
| File giả/ảnh lịch sử dùng lại | Signature/MIME/size, actor+work+assignment+execution, file/hash/byte validation | Không có bằng chứng antivirus/DLP; generic PDF khác ảnh completion PNG/JPEG |
| Lộ field nhạy cảm qua response | Output.Record loại 6 secret fields; error boundary giấu SQL/stack | Reflection có thể mở field mới nếu entity đổi; cần contract regression |
| Giả forwarding header | Proxy ghi đè header và KnownProxies ở backend | Cần cấu hình đúng deployment, không tin mọi proxy |
| Cross-origin API | CORS allowlist cấu hình; Bearer explicit header | CORS không thay auth; browser token trong sessionStorage chịu rủi ro XSS |
| SMTP/reset token bị dùng lại | One-use/expiry/revoke, hash và protected delivery payload, lease; TLS/live-delivery gate | Key persistence/delivery provider/receipt chưa nghiệm thu |
| Text báo cáo điều khiển AI | Provider chỉ giải thích evidence, không tool/business mutation, fallback, output validation/timeout | Không có cam kết chống mọi prompt injection hoặc độ đúng lời khuyên |
| Mất DB/files/backup | Persistent volumes, checksum/verify backup, optional S3 SSE | Chưa chứng minh restore drill, retention, RPO/RTO hay mã hóa disk/DB |

Nguồn: [SessionAuthentication](../../src/HotelOps.Api/Compact/Security/SessionAuthentication.cs), [AuthService](../../src/HotelOps.Api/Compact/Services/AuthService.cs), [ApiSupport](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [PaperInspection](../../src/HotelOps.Api/Compact/Services/WorkService.PaperInspection.cs), [CleaningReports](../../src/HotelOps.Api/Compact/Services/WorkService.CleaningReports.cs), [InvitationEmail](../../src/HotelOps.Api/Compact/Services/InvitationEmail.cs), [AdvisoryProvider](../../src/HotelOps.Api/Compact/Services/AdvisoryProvider.cs).

## 8.3 Secrets và dữ liệu nhạy cảm

ConnectionStrings:HotelOpsDb dùng User Secrets/env khi local; Compose cấp private connection file qua Docker secret và entrypoint. Không lấy SQL connection legacy hoặc machine-specific string làm shared config. AI key, email password, bootstrap password và DB passwords không được ghi trong SDS, commit hoặc log.

Data Protection dùng application name HotelOps.Compact; key path có thể persist khi Email:DataProtectionKeysPath được đặt. Cấu hình runtime phải giữ đúng key lifecycle để delivery token đã bảo vệ còn đọc được. Compose hiện không tự chứng minh đã mount email key path hoặc SMTP enabled. [src: host](../../src/HotelOps.Api/Compact/CompactHost.cs), [entrypoint](../../deployment/api-entrypoint.sh), [env template](../../.env.example).

Browser giữ token theo tab sessionStorage, logout/session-expired xóa token. Đây không phải HttpOnly cookie; không suy một lớp chống XSS từ lựa chọn storage. Kiểm output/DOM và dependency theo thay đổi là khuyến nghị, không khẳng định đã phát hiện khai thác. [src: api.ts](../../frontend/src/compact/api.ts).

## 8.4 CORS, rate limit và giao tiếp

CORS lấy Compact:CorsOrigins, chỉ WithOrigins khi có danh sách; không tự dùng AllowAnyOrigin. Login 15/phút/IP, account-reset 5/phút/IP, advisory 10/phút/IP là fixed window, QueueLimit 0, rejection 429. Chỉ endpoint có policy tương ứng chịu giới hạn đó; không gọi đây là rate-limit toàn hệ thống. ForwardedHeaders đứng trước limiter nên trusted proxy có ý nghĩa với IP partition.

Nginx TLS1.2/1.3, API HTTPS redirect ngoài Development, OpenAPI chỉ Development. Không suy HSTS/WAF/antivirus/centralized SIEM nếu không có cấu hình. Hub LongPolling gửi auth header theo client và không dùng withCredentials. [src: CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs), [nginx](../../deployment/nginx.conf), [notification hook](../../frontend/src/compact/notification-realtime.tsx).

