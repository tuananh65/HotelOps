# 13. Phụ lục

[Mục lục SDS](../SDS_HotelOps.md).

## 13.1 Cấu hình runtime

Chỉ ghi **tên khóa và ý nghĩa**; không chép secret, credential hay giá trị môi trường của người dùng. ASP.NET Core env dùng `__` tương ứng `:`.

| Khóa / nhóm | Owner / ý nghĩa |
|---|---|
| ConnectionStrings:HotelOpsDb | [CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs); SQL connection bắt buộc, User Secrets/env hoặc Docker secret |
| ASPNETCORE_ENVIRONMENT, ASPNETCORE_HTTP_PORTS, AllowedHosts | [Compose](../../docker-compose.yml), host; mode và binding/host allowlist |
| Compact:CorsOrigins | Host; origin allowlist |
| Compact:KnownProxies | [ProxyConfiguration](../../src/HotelOps.Api/Compact/Infrastructure/ProxyConfiguration.cs), Compose; trusted forwarding boundary |
| Compact:EvidenceDirectory | [EvidenceService](../../src/HotelOps.Api/Compact/Services/EvidenceService.cs); file store, phải bền vững/quyền filesystem phù hợp |
| Compact:WorkerEnabled, Compact:CleaningOverdueEnabled | [OperationsWorker](../../src/HotelOps.Api/Compact/Services/OperationsWorker.cs); các nhánh worker riêng |
| Compact:AutoEndShiftsEnabled | [ShiftExpiryWorker trong ShiftExpiryService](../../src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs); bật đồng bộ, không tự override luật HK manual end |
| Compact:Bootstrap:Username, Compact:Bootstrap:Password | [Bootstrap](../../src/HotelOps.Api/Compact/Infrastructure/Bootstrap.cs); chỉ đường bootstrap có chủ đích |
| Email:Enabled, Email:SmtpHost, Email:SmtpPort, Email:FromAddress | [InvitationEmail](../../src/HotelOps.Api/Compact/Services/InvitationEmail.cs); kiểm cấu hình gửi |
| Email:PublicBaseUrl, Email:AllowLiveDelivery, Email:UseTls | InvitationEmail; URL HTTPS hoặc HTTP loopback, gate live/TLS |
| Email:Username, Email:Password | SMTP auth nếu cấu hình; secret không ghi trong tài liệu |
| Email:DataProtectionKeysPath | Host; persistence key bảo vệ delivery token |
| AI:Enabled, AI:Provider, AI:Model, AI:ApiKey | [AdvisoryProvider](../../src/HotelOps.Api/Compact/Services/AdvisoryProvider.cs); không có default model/key; provider hỗ trợ theo code |
| Logging | [appsettings](../../src/HotelOps.Api/appsettings.json); log level, không phải retention policy |

Các key bổ sung của account reset/proxy phải đọc source owner tương ứng; không giả định mọi cấu hình đã được expose trong .env.example.

## 13.2 Cấu hình triển khai

| Nhóm tên biến trong .env.example | Chức năng |
|---|---|
| IMAGE_REGISTRY, IMAGE_TAG | Image/release revision |
| MSSQL_PID, MSSQL_SA_PASSWORD, DB_APP_PASSWORD, DATABASE_NAME | Edition, admin/app credential và target SQL |
| DB_CONNECTION_FILE | Private connection file vào Docker secret |
| TLS_DIRECTORY, ACME_DIRECTORY | Certificate/webroot mounts |
| BACKUP_DIRECTORY, BACKUP_S3_URI | Backup local/optional upload |
| STATE_DIRECTORY | Deployment state/previous release |
| PUBLIC_URL, HEALTHCHECK_CA, HEALTHCHECK_RESOLVE | Health target, CA và DNS override được operator cấu hình |

[src: .env.example](../../.env.example), [common.sh](../../deployment/common.sh), [Compose](../../docker-compose.yml). Các biến CI/IAM nằm ở [deploy workflow](../../.github/workflows/deploy.yml); không suy chúng trùng env local hoặc đang được cấp giá trị.

## 13.3 Thuật ngữ thiết kế

| Thuật ngữ | Ý nghĩa |
|---|---|
| Composition root | CompactHost nối service, middleware và endpoint khi khởi động |
| Opaque session | Token tra session phía server, không tự mang quyền như payload JWT |
| Serializable | Isolation level Atomic.Run đang dùng; không tự chứng minh không deadlock |
| Rowversion | SQL token 8 bytes dùng concurrency, không phải thời gian hay số phiên bản tài liệu |
| OperationKey | GUID định danh thao tác; replay/duplicate do workflow quyết định |
| Projection / ResourceDto | JSON lấy từ scalar/entity hoặc query; không phải contract domain độc lập hoàn toàn |
| Schema gate | Kiểm điều kiện startup với database hiện có, không phải migration engine |
| DDL ledger | Danh sách definition/delta có nguồn; chưa phải catalog live sau apply |
| Lease | Quyền xử lý tạm có hạn của worker, cần recovery/retry |
| Readiness | Kết quả điều kiện phục vụ phòng; khác operational status |
| State snapshot | Dữ liệu lưu tại thời điểm nghiệp vụ để giữ nghĩa lịch sử khi cấu hình thay đổi |
| Source verification | Đối chiếu file/contract/diagram; khác integration test và acceptance runtime |

[Thuật ngữ nghiệp vụ đầy đủ](../srs/appendices.md#101-thuật-ngữ).

## 13.4 Open Issues

Giữ 13 ID đồng nhất với SRS; thêm bằng chứng thiết kế, không tự coi issue đã được người dùng phê duyệt/đóng.

| ID | Cần xác nhận / hạn chế sau SDS |
|---|---|
| OI-01 | Baseline có yêu cầu phục vụ legacy không? Đủ 512 route được kiểm kê, 510 có đối chiếu năng lực; Health/WeatherForecast cũ ngoài FR nghiệp vụ. Chưa thể nói mọi controller toàn repo có FR thực thi. |
| OI-02 | Target DB/revision nghiệm thu; gate 57/234/116/38 và marker3.0.0 chưa đo live. |
| OI-03 | Chain/mode/delta/seed chính thức và catalog sau apply; SQL động/conditional và 17 bảng nền legacy chưa đủ nguồn để khẳng định physical catalog cuối. |
| OI-04 | Role/grant live; chín role source và hard guards không thay matrix được phê duyệt. |
| OI-05 | Công bố OPERATIONAL/FE-11 retired ở mức nào khi engine/history còn nhưng OM mutations/worker bị chặn? |
| OI-06 | Chốt nghiệp vụ manual HK end, tiêu hao acceptance, +5 phút return, refill thẳng thủ kho và replacement mới. |
| OI-07 | Đường vận hành chính local/AWS, worker flags, deployment gate; CI failing trên ảnh cần log/nguyên nhân. |
| OI-08 | SMTP/AI live, delivery, key persistence và dữ liệu được gửi provider chưa nghiệm thu. |
| OI-09 | Tập test bắt buộc/fixture SQL; skip/intercept/legacy test ngoài solution và CI chưa xanh. |
| OI-10 | Artifact/report local nào được đưa vào hồ sơ phát hành; không dùng report tên PASS làm bằng chứng chạy hiện tại. |
| OI-11 | Timezone/currency baseline; branch time/browser local/UTC+7 batch chưa đồng nhất; không tự có kế toán đa tiền tệ. |
| OI-12 | Có giữ ResourceDto/dynamic endpoint làm public contract phát hành không? SDS ghi hiện trạng, không đổi DTO/API. |
| OI-13 | Binary source và runtime acceptance trước ban hành; DOCX/ảnh/backup cũ chưa trích xuất, chưa chạy API/DB/application browser. |

Nguồn và ảnh hưởng gốc ở [SRS Open Issues](../srs/appendices.md#102-điểm-cần-xác-nhận); đối chiếu thêm [database](database.md), [security](security.md), [operations](operations.md), [testing](testing.md). Các issue là việc cần xác nhận khi chốt baseline, không ngăn bàn giao tài liệu hiện trạng có giới hạn rõ.
