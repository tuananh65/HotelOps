# 3. Thiết kế backend

[Mục lục SDS](../SDS_HotelOps.md).

## 3.1 Cấu trúc, DI và thời gian sống

| Owner | Trách nhiệm / lifetime có nguồn |
|---|---|
| [Program](../../src/HotelOps.Api/Program.cs), [CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs) | Composition root, kiểm schema trước listen, optional bootstrap-admin |
| Compact/Controllers | HTTP binding, Authorize/AllowAnonymous, rate policy, gọi service |
| Compact/Contracts | Records request/response, DataAnnotations; xem [catalog](api-contracts-1.md) |
| Compact/Services | Business workflows, phân quyền theo ngữ cảnh, audit, transaction; scoped |
| Compact/Data + Entities | HotelOpsCompactDbContext scoped; model Table/View |
| Compact/Security | SessionAuthentication, Access, command/shift guard |
| Compact/Infrastructure | Actor, Atomic, Audit scoped; ErrorMiddleware, SchemaGate, Bootstrap |
| TimeProvider / NotificationRealtimeReader | Singleton; time abstraction / realtime reader |
| HostedService | InvitationDeliveryWorker, ShiftExpiryWorker, OperationsWorker; tạo scope cho công việc |
| HttpClient hotelops-advisory | Timeout 25 giây; ConfiguredAdvisoryProvider scoped |
| PasswordHasher&lt;User&gt; | Scoped, cấu hình 210000 iterations |
| Data Protection | ApplicationName HotelOps.Compact; persist key path khi được cấu hình |

Nguồn DI là [CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs). Không có repository layer riêng bắt buộc; service sử dụng DbContext. Không giả định query nào cũng AsNoTracking: read paths dùng nó tại nhiều query, mutation dùng tracked entities.

## 3.2 Startup và request pipeline

1. Đọc `ConnectionStrings:HotelOpsDb`; thiếu thì dừng.
2. Đăng ký EF SQL Server, services, authentication/authorization, MVC, CORS/rate limiter, hub/workers.
3. Build app; scope gọi `SchemaGate.Validate`. Tên DB/marker/object counts/guard trust/mapping phải đạt. `--bootstrap-admin` gọi Bootstrap rồi return, không chạy host.
4. Request: ForwardedHeaders → ErrorMiddleware → HTTPS redirect khi ngoài Development → CORS → RateLimiter → Authentication.
5. Middleware no-store và restricted-session allowlist → Authorization → static/frontend fallback nếu có → endpoint (health/OpenAPI/hub/controller).
6. MVC dùng ShiftCommandFilter; business service vẫn phải kiểm quyền và trạng thái, không dựa vào UI.

Nguồn: [CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs), [SchemaGate](../../src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs), [ShiftCommandFilter](../../src/HotelOps.Api/Compact/Security/ShiftCommandFilter.cs). Đây là thứ tự khai báo pipeline; routing do ASP.NET Core host phối hợp, không tự thêm middleware không có trong source.

## 3.3 Authentication và authorization

`CompactSession` đọc Authorization Bearer với raw token đúng 64 ký tự hex, hash SHA-256 rồi query session join user. Kiểm revoked/expiry/security stamp/account và employment ACTIVE/deleted. Claims gồm user ID/name/session ID, thêm restricted nếu có temporary-password marker. Không nhận token qua cookie/JWT/query của hub theo suy đoán. [src: SessionAuthentication](../../src/HotelOps.Api/Compact/Security/SessionAuthentication.cs).

Login dùng PasswordHasher, session 8 giờ, 5 lần sai khóa 15 phút; đổi/reset password có tác động security stamp/session theo AuthService và AccountManagementService. Restricted session chỉ được me/logout/password; `profile` không nằm trong allowlist. [src: AuthService](../../src/HotelOps.Api/Compact/Services/AuthService.cs), [src: AccountManagementService](../../src/HotelOps.Api/Compact/Services/AccountManagementService.cs), [src: host](../../src/HotelOps.Api/Compact/CompactHost.cs).

Access truy DB quyền đang hiệu lực, scope ALL/BRANCH/OWN và membership; DEPARTMENT không tự cho quyền. HasRole không thay RequireRolePermission. HKS bị loại riêng khỏi ROOM_VIEW; OM và OWNER chịu hard guard của WorkService. USER_VIEW với branch null không tự thỏa bằng grant BRANCH. Đọc [ma trận SRS](../srs/permissions.md) trước khi suy actor cho route động. [src: Access](../../src/HotelOps.Api/Compact/Security/Access.cs), [src: WorkService.Authorization](../../src/HotelOps.Api/Compact/Services/WorkService.Authorization.cs).

## 3.4 Error, logging và contract output

`ErrorMiddleware` nằm trong [ApiSupport.cs](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), không có một file ErrorMiddleware.cs độc lập. Payload exception: `{type:"urn:hotelops:error:CODE", title:CODE, status, traceId}`; không trả message SQL/stack trace. Chỉ lỗi 500 được logger.LogError tại boundary này. Cancellation do request abort được bỏ qua; response đã bắt đầu thì rethrow.

| Điều kiện | HTTP / code |
|---|---|
| ApiException | Status/code do service chỉ định |
| EF concurrency | 409 STALE_ROW_VERSION |
| SQL deadlock 1205, kể cả inner exception | 409 TRANSACTION_RETRY_REQUIRED |
| SQL unique 2601/2627 | 409 DUPLICATE_RECORD |
| SQL 2628/8152/515/8115 | 400 INVALID_FIELD_VALUE |
| SQL FK/CHECK 547 hoặc THROW 51000–51999 | 409 DATABASE_INVARIANT_VIOLATION |
| Khác | 500 INTERNAL_ERROR |

Model binding/DataAnnotations, authentication challenge, rate limiter và server request limit có thể trả format/status do framework; không khẳng định tất cả lỗi qua payload trên. AuditLogs khác ILogger: audit do business code thêm, gắn actor/entity/action/branch/before/after/operation key/time; không có bằng chứng mọi read đều ghi audit.

`Output.Record` tạo `ResourceDto(type, fields)` bằng reflection scalar, loại PasswordHash, SecurityStamp, TokenHash, StorageKey, ProtectedToken, PasswordFingerprint. Đây là projection có lọc, vẫn phụ thuộc entity shape; không phải DTO độc lập hoàn toàn. `Output.Version` nhận Base64 đúng 8 bytes; invalid 400, stale 409. `Output.Reason` là 10–2000 ký tự cho helper này, nhưng inspection có luật riêng 1–2000; không áp đặt một min-length toàn hệ thống.

## 3.5 Transaction, khóa và retry

`Atomic.Run` mở SQL transaction **Serializable**, chạy delegate, SaveChangesAsync rồi CommitAsync; nếu đã có transaction thì dùng transaction hiện tại. Nhiều service save trung gian để lấy ID nhưng vẫn trong transaction ngoài. EF rowversion bảo vệ cập nhật; OperationKey hỗ trợ nhận diện thao tác. Không có retry tự động ở ErrorMiddleware.

Các API không đồng nhất về idempotency: RoomService từ chối operation đã có; RequestWorkflowService so hash của payload/action và trả detail khi retry hợp lệ. Client phải giữ key khi retry cùng thao tác nếu workflow hỗ trợ; `action()` của web tạo UUID mới mỗi lần gọi helper, không bảo đảm retry mọi UI luôn giữ key. Không thể dùng một key mới để chứng minh thao tác trước chưa commit.

Request workflow, worker và accounting dùng application lock theo nguồn cụ thể; inventory constraints/posting bảo vệ sổ, chứng từ đã post bị khóa/reversal có điều kiện. File storage/email/AI không thuộc transaction SQL phân tán. Cần kiểm file tồn tại/hash trước nhận ảnh và giữ cơ chế delivery lease; rollback SQL không được mô tả là tự rollback mọi hiệu ứng bên ngoài.

[src: ApiSupport](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [RoomService](../../src/HotelOps.Api/Compact/Services/RoomService.cs), [RequestWorkflowService.Actions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs), [EvidenceService](../../src/HotelOps.Api/Compact/Services/EvidenceService.cs), [InvitationDeliveryWorker](../../src/HotelOps.Api/Compact/Services/InvitationDeliveryWorker.cs).

## 3.6 Workers

| Worker | Thiết kế / điều kiện | Không suy ra |
|---|---|---|
| [InvitationDeliveryWorker](../../src/HotelOps.Api/Compact/Services/InvitationDeliveryWorker.cs) | Claim delivery bằng lease, gửi qua IInvitationEmail, retry/status ở invitation | Không xác nhận SMTP đã gửi thành công |
| [ShiftExpiryWorker](../../src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs) | Gọi ShiftExpiryService; xử lý ca/allocation đến hạn theo luật role | HK WORKING không tự end; return sau manual close được schedule +5 phút, không hứa chính xác wall-clock |
| [OperationsWorker](../../src/HotelOps.Api/Compact/Services/OperationsWorker.cs) | Chu kỳ 30 giây/application lock; bảo trì định kỳ và xử lý tùy cờ cấu hình | Không sinh OPERATIONAL mới; WorkerEnabled khác CleaningOverdueEnabled |

Nguồn bổ sung: [ShiftExpiryService](../../src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs), [StaffSupplyService.Return](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs). Worker có đăng ký không đồng nghĩa cờ vận hành đang bật; xem Compose và local launcher.
