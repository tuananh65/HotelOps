# HotelOps — Ghi chú khảo sát bước 1

| Phiên bản | Ngày | Tác giả | Snapshot |
|---|---|---|---|
| 1.0 | 27/11/2026, Asia/Bangkok | Codex – sinh tự động từ mã nguồn | main: 189630a48290dfac867e80fb39e5b119577b0686 |

Hồ sơ lịch sử của Bước 1 tại snapshot trên. Các bước tiếp theo được thực hiện riêng ở [SRS](SRS_HotelOps.md), [SDS](SDS_HotelOps.md) và [kiểm tra Bước 4](sds/quality-review.md); không sửa lại inventory lịch sử để giả như đã khảo sát HEAD mới ngay từ đầu.

## Mục lục

1. [Phạm vi và bằng chứng](#1-phạm-vi-và-bằng-chứng)
2. [Gốc repo và tài liệu](#2-gốc-repo-và-tài-liệu)
3. [Kiến trúc runtime](#3-kiến-trúc-runtime)
4. [Module và actor](#4-module-và-actor)
5. [Endpoint](#5-endpoint)
6. [Database và entity](#6-database-và-entity)
7. [Frontend và màn hình](#7-frontend-và-màn-hình)
8. [Tests](#8-tests)
9. [Triển khai và vận hành](#9-triển-khai-và-vận-hành)
10. [Điểm cần xác nhận](#10-điểm-cần-xác-nhận)
11. [Kiểm chứng và giới hạn](#11-kiểm-chứng-và-giới-hạn)

## 1. Phạm vi và bằng chứng

Khảo sát Git object của commit trên, không trộn file untracked hoặc thay đổi chưa commit vào kết luận về main. Không fetch/pull, đổi nhánh, sửa code/SQL/config, chạy migration/seed, deploy, commit hoặc push.

Repository có **6.563 file tracked**: nạp và quét nội dung **6.373 file text UTF-8**, kiểm kê metadata/hash của **190 file binary/không giải mã UTF-8**. Không trích xuất DOCX, giải mã backup hoặc đọc ảnh bằng mắt. Quét toàn bộ text để lập chỉ mục; đọc sâu host, controller Compact, security, mapping, workflow chính, worker và deployment. Quét chỉ mục không tương đương review ngữ nghĩa từng dòng của toàn bộ legacy.

Phân biệt: **đã có implementation nối runtime**; **implementation bị giới hạn/ẩn/phụ thuộc cấu hình**; **đề xuất hoặc bằng chứng lịch sử**. Có implementation không chứng minh hoàn thành mọi UC hoặc đã chạy thành công.

| Phụ lục | Nội dung |
|---|---|
| [source-inventory.csv](analysis-notes/source-inventory.csv) | Mọi file tracked: đường dẫn, SHA-256, kích thước, số dòng, mức quét text/binary. |
| [endpoints.md](analysis-notes/endpoints.md) | 164 endpoint Compact: method, route, action, xác thực, nguồn. |
| [endpoint-inventory.csv](analysis-notes/endpoint-inventory.csv) | 676 khai báo HTTP, tách 164 Compact và 512 legacy bị host loại. |
| [entity-inventory.csv](analysis-notes/entity-inventory.csv) | 63 entity Compact và 94 class entity legacy, đường dẫn entity/mapping. |
| [schema-evidence.json](analysis-notes/schema-evidence.json) | Scalar property/column/EF configuration; CREATE TABLE, chuỗi structural SQL và chỉ mục 300 file SQL. |
| [frontend-inventory.json](analysis-notes/frontend-inventory.json) | Component/export/import, biểu thức API, permission và import closure từ main.tsx. |
| [test-inventory.json](analysis-notes/test-inventory.json) | Test/harness/project, method, environment gate/skip; execution NOT_RUN_THIS_SURVEY. |
| [code-index.json](analysis-notes/code-index.json) | Class/method/permission/guard/config key; không phải call graph hoàn chỉnh. |
| [document-index.csv](analysis-notes/document-index.csv) | Heading và dấu hiệu pending trong docs/plans/artifacts text. |
| [survey-summary.json](analysis-notes/survey-summary.json) | Số liệu kiểm kê gắn commit. |

## 2. Gốc repo và tài liệu

| Nguồn | Kết quả đối chiếu |
|---|---|
| README gốc | Không có trong snapshot. |
| AGENTS.md | Single-project, Database First, giới hạn scope và validation. Mô tả context legacy cần đối chiếu Program.cs hiện tại. |
| PRODUCT.md | Web nội bộ đa chi nhánh, desktop/mobile; capability không đồng nghĩa hoàn tất. |
| DESIGN.md | Design System Cacao, system-ui/Segoe UI, palette/spacing/component; Compact có CSS/UX riêng. |
| HOTELOPS_SYSTEM_SIMPLIFICATION_REPORT.md | Tài liệu lịch sử có PROPOSE_REMOVE/NEEDS_APPROVAL; đề xuất bỏ workday không mô tả runtime hiện nay. |
| global.json | SDK 10.0.402, rollForward latestFeature. |
| HotelOps.slnx | Một API project và HotelOps.Compact.Tests; không chứa mọi legacy test project. |
| .env.example | Mẫu cấu hình deployment, không chứng minh giá trị runtime đã được cấp. Không sao chép secret. |
| docker-compose.yml | SQL Server 2022, API, frontend/Nginx, volumes và network riêng. |
| .github/workflows | ci.yml/deploy.yml; deploy bị gate theo variable và feature branch. |

Nguồn: [AGENTS](../AGENTS.md), [PRODUCT](../PRODUCT.md), [DESIGN](../DESIGN.md), [simplification report](../HOTELOPS_SYSTEM_SIMPLIFICATION_REPORT.md), [global.json](../global.json), [solution](../HotelOps.slnx), [.env.example](../.env.example), [Compose](../docker-compose.yml), [CI](../.github/workflows/ci.yml).

Đã kiểm kê docs 2.008 file, plans 254, artifacts 20, src 1.298, database 4, frontend 924, tests 239, deployment 18 và scripts 1.785. Đây là số file, không phải module.

Tuyến tài liệu quan trọng: [SRS draft](requirements/HotelOps_SRS_DRAFT.md), [Change Notes](requirements/SRS_CHANGE_NOTES.md), [database legacy](database/README.md), [Compact v2](database/compact-v2/README.md), [Compact UX](ui/compact-ux.md), [Note 25_11](changes/note-25-11/02_BUSINESS_LOGIC_CHANGES.md), [restructure status](restructure-v2/STATUS_20261125.md). Các mốc 37/40/49 bảng, tám actor, tự kết ca HK hoặc hoàn vật tư ngay là lịch sử cần đối chiếu code và quyết định 27/11.

plans/artifacts chứa bằng chứng theo thời điểm. Tên “final/PASS/verified” không tự chứng minh commit khảo sát. Nhiều liên kết trỏ artifact/report không tracked; không dùng file untracked để hợp thức hóa bằng chứng main.

## 3. Kiến trúc runtime

### 3.1 Điểm vào và công nghệ

Program.cs chỉ gọi CompactHost.RunAsync. Host đăng ký HotelOpsCompactDbContext, loại controller ngoài namespace HotelOps.Api.Compact.Controllers. Frontend main.tsx import compact/app. Legacy vẫn nằm trong repo nhưng không phải API/UI được entry point hiện hành khởi động.

Nguồn: [Program](../src/HotelOps.Api/Program.cs), [CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs), [frontend main](../frontend/src/main.tsx), [legacy context](../src/HotelOps.Api/Data/HotelOpsDbContext.cs).

Backend là ASP.NET Core Web API monolith, controller → service/helper → EF/SQL; không có project Application/Domain/Infrastructure riêng. 14 file controller Compact chứa 21 controller class. WorkspaceService nằm cùng WorkspaceController.cs, không ở Services/.

Manifest: net10.0; EF Core SqlServer/Design và ASP.NET OpenAPI 10.0.8; Microsoft.OpenApi 2.7.5; PDFsharp 6.2.4. Frontend khai báo React ^19, TypeScript ~5.7.2, Vite ^6.4.6, SignalR ^10.0.11, react-router-dom ^7 và Three.js 0.181.2. Npm range không phải version runtime đã kiểm; package-lock là nguồn resolve. Dependency không chứng minh capability đang được sử dụng.

Nguồn: [csproj](../src/HotelOps.Api/HotelOps.Api.csproj), [package.json](../frontend/package.json), [lockfile](../frontend/package-lock.json).

### 3.2 Pipeline và bảo vệ nghiệp vụ

- Startup đọc ConnectionStrings:HotelOpsDb và chạy SchemaGate trước HTTP listener; bootstrap-admin có đường riêng.
- Pipeline: forwarded headers → ErrorMiddleware → HTTPS ngoài Development → CORS/rate limit/authentication → no-store/restricted-password gate → authorization → static SPA tùy index.html → health/hub/controllers. OpenAPI chỉ Development.
- Bearer là opaque token 64 ký tự hex, không phải JWT. Server tra SHA-256 token cùng expiry/revoked/security stamp/account/employment status. Login có session 8 giờ, khóa 15 phút sau 5 lần sai; PasswordHasher iteration count 210.000.
- Access kiểm role/grant active và thời hạn, branch/membership, scope ALL/BRANCH/OWN; DEPARTMENT legacy không tự cấp quyền. Một số lệnh cần đúng role-permission path. ShiftCommandFilter/service kiểm ca tác nghiệp, UI can() không thay kiểm quyền server.
- Contracts có DTO rõ kiểu và ResourceDto(Type, Fields). Output.Record phản chiếu scalar nhưng loại các trường secret; vì vậy fields vẫn phụ thuộc entity, không hoàn toàn độc lập mapping.
- DataAnnotations, Output.Require, trạng thái/ownership/scope và SQL guard cùng tham gia validation. Action thường mang rowVersion/operationKey, nhưng không suy mọi action có cùng tính idempotency.
- Atomic dùng Serializable transaction. ErrorMiddleware phân loại rowversion/duplicate/invariant/deadlock, trả type/title/status/traceId; lỗi bất ngờ 500 được log. Deadlock trả TRANSACTION_RETRY_REQUIRED, không tự retry business command. Audit/event được ghi theo service.

Nguồn: [CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs), [SessionAuthentication](../src/HotelOps.Api/Compact/Security/SessionAuthentication.cs), [AuthService](../src/HotelOps.Api/Compact/Services/AuthService.cs), [Access](../src/HotelOps.Api/Compact/Security/Access.cs), [ShiftCommandAccess](../src/HotelOps.Api/Compact/Security/ShiftCommandAccess.cs), [ApiSupport](../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [Contracts](../src/HotelOps.Api/Compact/Contracts/Common.cs).

### 3.3 Worker/integration

| Thành phần | Implementation và giới hạn |
|---|---|
| ShiftExpiryWorker | Chu kỳ 30 giây, đồng bộ tự bắt đầu/xử lý hết ca. HK_STAFF WORKING không tự kết như role khác. Hoàn vật tư có mốc RETURN_SCHEDULED + 5 phút. |
| OperationsWorker | Chu kỳ 30 giây, SQL application lock; sinh MAINTENANCE, không sinh OPERATIONAL mới. WorkerEnabled và CleaningOverdueEnabled điều khiển hai phần khác nhau. |
| InvitationDeliveryWorker | Giao email invitation; SMTP thật phụ thuộc config và AllowLiveDelivery. |
| SignalR | Notification hub dùng LongPolling, reconnect và REST unread fallback 30 giây; không phải WebSocket. |
| Advisory | DEMAND/TRANSFER có thống kê; OpenAI Responses API chỉ giải thích khi đủ config. Fallback STATISTICAL_RULES, không tự phê duyệt/ghi nghiệp vụ. |

Nguồn: [ShiftExpiryService](../src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs), [Supply Return](../src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs), [OperationsWorker](../src/HotelOps.Api/Compact/Services/OperationsWorker.cs), [InvitationDeliveryWorker](../src/HotelOps.Api/Compact/Services/InvitationDeliveryWorker.cs), [SMTP](../src/HotelOps.Api/Compact/Services/InvitationEmail.cs), [NotificationHub](../src/HotelOps.Api/Compact/Realtime/NotificationHub.cs), [realtime client](../frontend/src/compact/notification-realtime.tsx), [AdvisoryService](../src/HotelOps.Api/Compact/Services/AdvisoryService.cs), [AdvisoryProvider](../src/HotelOps.Api/Compact/Services/AdvisoryProvider.cs).

## 4. Module và actor

FE dùng để liên hệ tài liệu cũ, không xác nhận hoàn tất mọi UC. Các service trong bảng thuộc src/HotelOps.Api/Compact/Services, hậu tố partial tương ứng file .cs; đường dẫn/method/guard đầy đủ ở [code-index](analysis-notes/code-index.json).

| Module | Hành vi quan sát trong code | Nguồn service |
|---|---|---|
| FE-01 Accounts/RBAC | Login/logout/password/profile, tài khoản, membership, role/grant, invitation/recovery; email external có điều kiện. | AuthService, UserService, AccountManagementService, AccountInvitationService |
| FE-02 Hotel structure | Catalog branch/department/location/room type/room/reference, dependency khi deactivation. | CatalogService, DependencyGuard |
| FE-03 Room operations | Board/readiness/history; reserve/cancel/check-in/check-out/move/block. Không có booking theo ngày, hồ sơ khách hoặc thu tiền trong route này. | RoomService, RoomReadinessService |
| FE-04 Housekeeping | Tạo/giao/nhận/bắt đầu/hoàn tất dọn, rework, bàn giao trước nhận, ảnh, vật tư, báo thiếu/hỏng. | WorkService.Cleaning, WorkService.SupervisorHandover, WorkService.CleaningReports |
| FE-05 Inspection | Kiểm tra giấy pass/fail, independence, version, turnover, lỗi/rework và kiểm tra sau khắc phục. | WorkService.PaperInspection, WorkService.RemediationInspection |
| FE-06 Incident/maintenance | Báo sự cố, phân tuyến, sửa nội bộ/ngoài, kết quả sửa được/không sửa được, thay tài sản, kiểm tra lại. | WorkService.RoomIssues, WorkService.RoomIssueActions, WorkService.MaintenanceOutcome, WorkService.Replacement |
| FE-07 Assets | Vị trí/tình trạng/custody/handover/retire, lịch sử, thay thế. | AssetService, WorkService.ReplacementInstallation |
| FE-08 Inventory | Receipt/issue/return/transfer/stocktake/adjustment/reversal; ledger, FIFO/FEFO, reusable/write-off. | DocumentService, StockBatchAccounting, InventoryLifecycleService, ReusableInventoryService |
| FE-09 Materials | Định mức, allocation theo ca, reservation/tiêu hao, refill, hoàn tự động, chứng từ cấp nhân viên. | SupplyConfigurationService, StaffSupplyService, DocumentService.StaffIssues |
| FE-10 Replenishment | Tạo/duyệt/nhận hàng từng phần, liên kết chứng từ; transfer workflow riêng. | RequestWorkflowService.Actions, DocumentService.ReplenishmentWorkflow, DocumentService.Transfers |
| FE-11 Operational tasks | Engine/lịch sử còn tồn tại; OM bị chặn mutation, scheduler không sinh mới. Trạng thái giới hạn, không gọi đầy đủ/đang bật. | WorkRules, WorkService.Authorization, OperationsWorker |
| FE-12 Workday | Cấu hình/phân ca đơn-batch, candidates, tuần/năm, history/summary, tự bắt đầu và kết theo policy. | WorkdayService và partial, ShiftExpiryService |
| FE-13 Internal requests | Loại/sender/recipient, claim/route/actions theo loại; refill và sự cố liên kết. OM không toàn quyền chung. | WorkService.InternalRequestConfig, RequestWorkflowService, RequestWorkflowVisibility |
| FE-14 Dashboard/notifications | Dashboard theo role, action center, inbox/unread/read/ack, source scope, realtime. | InsightService và partial, NotificationService |
| FE-15 Reporting/audit | Báo cáo vận hành/kho/tài sản/Owner, audit/time; frontend CSV. Không suy PDF/XLSX legacy là API Compact. | InsightService.OwnerReports, InsightService.ResourceReports; frontend report-csv.ts |

Các điểm quan trọng: Reception cần đúng role/permission/ca; move cùng branch kiểm version cả hai phòng, checkout/move người đang ở tăng turnover và làm phòng nguồn DIRTY. Readiness không tự ép occupied/reserved thành READY. Vật tư tiêu hao có audit SUPPLIES_CONSUMED_AT_ACCEPTANCE; hoàn sau ca là lịch xử lý, không đồng nghĩa hoàn ngay khi bấm End. Specialized workflow có guard bổ sung ngoài WorkRules.

Nguồn: [RoomService](../src/HotelOps.Api/Compact/Services/RoomService.cs), [Readiness](../src/HotelOps.Api/Compact/Services/RoomReadinessService.cs), [Supply Completion](../src/HotelOps.Api/Compact/Services/StaffSupplyService.Completion.cs), [Supply Return](../src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs), [WorkRules](../src/HotelOps.Api/Compact/Services/WorkRules.cs).

| Role code | Vai trò quan sát |
|---|---|
| SYS_ADMIN | Quản trị tài khoản/cơ cấu/quyền; không mặc định mọi actor nghiệp vụ. |
| OWNER | Tổng quan/báo cáo theo grant; work mutation bị chặn. |
| OPERATION_MANAGER | Vận hành/cấu hình/nguồn lực/phê duyệt chuyên biệt; ordinary requests/incidents và operational task có read-only guard. |
| HOUSEKEEPING_SUPERVISOR | Giám sát dọn/kiểm tra/khắc phục; ROOM_VIEW bị lọc riêng tại backend. |
| HK_STAFF | Dọn/rework được giao, vật tư theo ca, báo sự cố trong ngữ cảnh thực hiện. |
| MAINTENANCE_SUPERVISOR | Trưởng đội bảo trì, phân công/review kỹ thuật/thay thế. |
| MAINTENANCE_STAFF | Nhân viên sửa chữa được giao, có ca và quyền; đã được đưa lại vào runtime/seed mới. |
| RECEPTION | Room lifecycle và báo hỏng theo quyền/ca. |
| STOREKEEPER | Kho/cấp-nhận/reusable/chứng từ và request được phân tuyến. |

Có **9 code** trong phạm vi runtime/seed trên, không phải SELECT roles trên DB thật; không loại trừ role tùy chỉnh/lịch sử. Department Head/DEPT_MANAGER trong tài liệu cũ không tự trở thành actor hiện hành. Worker, SMTP và AI provider là actor kỹ thuật/integration.

Nguồn: [app role profiles](../frontend/src/compact/app.tsx), [Access](../src/HotelOps.Api/Compact/Security/Access.cs), [work guard](../src/HotelOps.Api/Compact/Services/WorkService.Authorization.cs), [maintenance handover](../src/HotelOps.Api/Compact/Services/WorkService.MaintenanceHandover.cs), [renderer seed](../deployment/render-migration.mjs).

## 5. Endpoint

**164 method/route template thuộc 21 controller Compact**: [danh sách từng endpoint](analysis-notes/endpoints.md). **512 khai báo legacy** giữ ở [CSV](analysis-notes/endpoint-inventory.csv), bị CompactHost loại, có route trùng giữa candidate/implementation. Không coi 512 declaration là 512 API unique hoạt động.

Ngoài controller: GET /health; hub /api/v2/realtime/notifications cùng transport routes do framework sinh; OpenAPI chỉ Development. Không cộng hub vào REST action count.

Dynamic routes work/{id}/actions/{command}, documents/{id}/actions/{command}, catalog/{resource}, reports/{report} cần phân rã theo service khi viết FR; một template không chứng minh mọi command string được nhận. Nguồn: [CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs), [controllers](../src/HotelOps.Api/Compact/Controllers), [WorkRules](../src/HotelOps.Api/Compact/Services/WorkRules.cs).

## 6. Database và entity

### 6.1 Legacy patches

Đã đọc đủ bốn patch database/patches, đều hướng tới HotelOpsDB legacy; đây là delta, không dựng toàn bộ schema Compact.

| Patch | Bảng tạo thêm/thay đổi |
|---|---|
| 20261019_inventory_contract.sql | stock_transfer_receipts, stock_transfer_receipt_lines, stock_receipt_line_details, stock_return_line_details; rowversion/indexes aggregate kho. |
| 20261020_material_request_contract.sql | material_request_approval_cycles, material_request_approval_line_snapshots; receiving/remainder/status/quantity/unique guards. |
| 20261021_replenishment_contract.sql | material_replenishments, material_replenishment_lines, material_replenishment_receipt_lines; coverage/source/quantity/status. |
| 20261022_maintenance_material_usage_contract.sql | maintenance_material_usages; conversion/quantity, composite log-work FK, indexes. |

Tổng **10 CREATE TABLE**. Một số patch từ chối nếu bảng tồn tại; không mô tả tất cả là idempotent. Không có seed người dùng/role Compact trong bốn patch. Nguồn: [patches](../database/patches), [baseline legacy](../scripts/database/release/01_HotelOps_Full_Schema.sql), [legacy context](../src/HotelOps.Api/Data/HotelOpsDbContext.cs).

### 6.2 Compact mappings và SQL

Context và partial có **57 table + 6 view = 63 entity mappings**. SchemaGate yêu cầu tên HotelOpsCompact*, marker 3.0.0, 57 tables, 234 FK, 116 CHECK, 38 table triggers; FK/CHECK enabled/trusted, trigger enabled; compile SELECT TOP(0) cho mọi scalar mapping. Đây là điều kiện code yêu cầu, chưa phải số đo DB thật.

Nguồn: [context](../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs), [runtime mapping](../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Runtime.cs), [SchemaGate](../src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs).

Danh sách đầy đủ entity → table/view → file: [entity-inventory.csv](analysis-notes/entity-inventory.csv). Dictionary property/column/CLR type/nullability/EF config và CREATE TABLE giữ SQL type/default/PK/FK/CHECK/UNIQUE ở [schema-evidence.json](analysis-notes/schema-evidence.json). CREATE ban đầu chưa phải projection cuối sau mọi ALTER; đọc cùng chain, mapping và patch muộn. Không suy thiếu FK từ việc EF không có navigation.

Chuỗi structural schema đọc từ renderer: baseline 01–04, Workday/reservation/paper inspection/remediation/department description; P0 role/supply/store/readiness/guard/request; V2 checklist/assessment/invitation/batch/reusable. Trường chain giữ đúng thứ tự. Mode schema-only chỉ TEST; p0 là lộ trình khác. Patch muộn note-25-11-refill-om nằm ngoài chuỗi fresh và cần đối chiếu riêng.

Nguồn: [renderer](../deployment/render-migration.mjs), [migration](../deployment/migrate-database.sh), [Note patch](../scripts/database/compact-v2/note-25-11-refill-om.sql).

Seed: PermissionCatalog là catalog code, không phải toàn bộ grant thật. Renderer seed tám role cơ sở rồi thêm MAINTENANCE_STAFF/grants; schema-only không seed users/inventory_items/stock_movements và kiểm chúng rỗng. Bootstrap, fixture/normalization và P0 defaults là đường khác. Không sao chép tài khoản, hash, email, số điện thoại hoặc tồn kho mẫu thành yêu cầu sản phẩm.

Nguồn: [PermissionCatalog](../src/HotelOps.Api/Compact/Security/PermissionCatalog.cs), [renderer](../deployment/render-migration.mjs), [role migration](../scripts/database/compact-v2/p0-role-migration.sql), [Bootstrap](../src/HotelOps.Api/Compact/Infrastructure/Bootstrap.cs).

## 7. Frontend và màn hình

Compact dùng location.hash/hashchange, React state/Auth Context, lazy/Suspense; không dùng React Router cho shell dù package có dependency. Token ở sessionStorage; fetch /api/v2/... gửi Bearer, xử lý 401 bằng xóa phiên/event, dịch lỗi tiếng Việt. Navigation theo role+grant, có alias/fallback/hidden routes. Import closure có 130 file gồm CSS/helper trên 558 file frontend/src, không phải 130 màn hình.

Nguồn: [main](../frontend/src/main.tsx), [app](../frontend/src/compact/app.tsx), [auth](../frontend/src/compact/auth.tsx), [api](../frontend/src/compact/api.ts), [frontend inventory](analysis-notes/frontend-inventory.json).

Các file dưới đây thuộc frontend/src/compact; một route có workspace khác nhau theo role, dialog/tab không phải route độc lập. Họ API ở cấp workspace, không khẳng định mỗi file gọi trực tiếp toàn bộ API trong hàng.

| Route/ngữ cảnh | Màn hình và nguồn | Họ API |
|---|---|---|
| Login/forced password change | auth.tsx | auth |
| Forgot/#setup-password | forgot-password.tsx, setup-password.tsx | invitations |
| Hồ sơ dialog | personal-profile.tsx | auth/profile/password |
| Dashboard admin | management.tsx, management-details.tsx | insights/administration, users/catalog |
| Dashboard OM | operations-workspace.tsx, operations-action-center.tsx | insights/dashboard, work/documents |
| Dashboard HK staff | housekeeping-personal.tsx, shift-supply-balances.tsx | insights/personal, workday/supplies |
| Dashboard HK supervisor | housekeeping-workspace.tsx, housekeeping-overview.tsx | insights/housekeeping, work |
| Dashboard maintenance lead | maintenance-overview.tsx | insights/maintenance |
| Dashboard storekeeper | inventory-dashboard.tsx | insights/inventory |
| Dashboard Reception/cá nhân | attendance-summary.tsx, personal-overview.tsx | workday/personal-summary, insights/personal |
| Owner dashboard/branches/rooms/work/technical/resources/reports/audit | owner-workspace.tsx, owner-overview.tsx, owner-reports.tsx | insights/owner/reports |
| #rooms | rooms.tsx, lifecycle/history dialogs | rooms/actions/history |
| #workday | workday.tsx, workday-assignment.tsx, workday-settings.tsx | workday |
| #cleaning/lịch sử cá nhân | cleaning-personal.tsx, cleaning-completion-report.tsx | work/evidence/supplies |
| #work HK supervisor | housekeeping-workspace.tsx, cleaning-queue.tsx, cleaning-rooms.tsx, housekeeping-history.tsx | work queues/history |
| Kiểm tra công việc dialog | paper-inspection.tsx | work/inspection-result |
| #work maintenance/lịch sử | maintenance-workspace.tsx, work.tsx, maintenance-result-report.tsx | work/maintenance-inbox/actions, evidence |
| #work/#staff OM | operations-workspace.tsx, scheduling-staff.tsx | workday/personnel |
| #work generic | work.tsx, workflow.ts | work |
| #requests | requests.tsx, use-domain-requests.ts | requests, work/internal-request-types |
| #room-issues | room-issues.tsx, room-issue-report-form.tsx | work/room-issues/types/objects |
| #assets | assets.tsx, asset-tree.tsx, asset-replacement.tsx | assets, work/replacements |
| #stock | stock.tsx, inventory-lifecycle.tsx, reusable-inventory.tsx, cross-branch-stock.tsx | insights/stock, inventory-lifecycle, reusable-inventory, documents/transfer-catalog |
| #transactions/#stocktaking/chứng từ | inventory-documents.tsx, inventory-document-form.tsx, stocktake-items.tsx, batch-adjustment.tsx, transfers.tsx | documents, inventory-lifecycle |
| #documents | documents.tsx | documents/staff-issues, supplies/documents |
| #catalog | hotel-workspace.tsx, structure-tree.tsx, branch-tree.tsx | catalog |
| #settings/#supplies | catalog.tsx, catalog-specs.ts | catalog |
| #configuration/#internal-settings | operations-configuration.tsx, internal-settings.tsx, templates.tsx, housekeeping-checklists.tsx | templates, work type configuration |
| #supply-config | supply-configuration.tsx | supplies/configuration/minimum, inventory-lifecycle |
| #users | admin.tsx, account-management.tsx, account-invitations.tsx, role-permissions.tsx, reset-password-form.tsx | users/invitations |
| #reports/#audit | insights.tsx, report-csv.ts | insights/reports/audit |
| Bell/notification | insights.tsx, notification-realtime.tsx, alert-popup.tsx | notifications, realtime |
| Kết thúc ca | shift-close.tsx, shift-command-guard.tsx | workday/end/command-access |

Toàn bộ component/export và API expression: [frontend inventory](analysis-notes/frontend-inventory.json). Điều kiện render/menu chuẩn: [app.tsx](../frontend/src/compact/app.tsx). Có 10 file Compact không nằm trong literal import closure, gồm room-material-verification, cleaning-supply-reconciliation, execution-checklist-picker, maintenance-plans; không gọi chúng là màn hình đang mở được. Legacy Page/Route/Panel cũng được giữ trong inventory.

UI tiếng Việt, status/permission giữ code tiếng Anh. Timestamp không offset được client hiểu là UTC rồi hiển thị vi-VN theo browser. Ca dùng branch timezone, batch expiry có UTC+7 cố định; chưa chứng minh i18n/mọi timezone. CSS Compact/module và [Compact UX](ui/compact-ux.md) sở hữu UX hiện tại; DESIGN là nguồn định hướng.

Nguồn: [compact.css](../frontend/src/compact/compact.css), [task-ux.css](../frontend/src/compact/task-ux.css), [api](../frontend/src/compact/api.ts), [StockBatchAccounting](../src/HotelOps.Api/Compact/Services/StockBatchAccounting.cs).

## 8. Tests

Solution chỉ nối Compact.Tests: .NET 10, Test.Sdk 17.14.1, xUnit 2.9.3, runner 3.1.1. Legacy có project/harness riêng, nhiều console executable; dotnet test solution không chạy mọi tests/. Test source không chứng nhận test đã pass.

| Hành vi | Test source tiêu biểu trong tests/HotelOps.Compact.Tests |
|---|---|
| Ca/quyền/lịch | AutomaticShiftDatabaseTests, ShiftCommandPolicyTests, OperationsWindowTests, WorkdayTests, WorkdayHoursTests |
| Hoàn vật tư/closure | HousekeepingShiftClosureTests, AutomaticReturnDatabaseTests, AutomaticReusableReturnDatabaseTests, SupplyMathTests, SupplyLifecycleGuardTests |
| Dọn/ảnh/snapshot | CleaningContinuationPolicyTests, CleaningDeadlineTests, CleaningPhotoValidationTests, HistoricalRoomAssessmentDatabaseTests |
| Thiếu đồ/reusable | MissingItemsDatabaseTests, MissingItemsWorkflowDatabaseTests, MissingAssetClosureTests, ReusableIncidentTests |
| Bảo trì | MaintenanceWorkflowPolicyTests, MaintenanceExecutionDatabaseTests, MaintenanceChecklistConfigurationTests |
| Accounts/error/proxy | AccountManagementTests, AccountRefinementTests, ErrorMiddlewareTests, ProxyConfigurationTests |
| Kho/request/notification | ReplenishmentReceiptDatabaseTests, StaffIssueDocumentQueryTests, InternalRequestConfigurationDatabaseTests, TransferNotificationVisibilityTests |
| Advisory | AdvisoryTests |

AutomaticReturnDatabaseTests kiểm mốc 5 phút và retry không ghi sổ trùng; SQL tests có custom Fact/environment gate và đúng database fixture. Không tự cấp biến để chạy trên DB đang phục vụ. Frontend có Node/Playwright/harness, CI chạy test:compact:ci, không mọi browser case; nhiều test là policy/source guard, không phải E2E. Deployment có migration/database package unit tests và shell syntax/ShellCheck.

Nguồn: [solution](../HotelOps.slnx), [test project](../tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj), [AutomaticReturnDatabaseTests](../tests/HotelOps.Compact.Tests/AutomaticReturnDatabaseTests.cs), [frontend scripts](../frontend/package.json), [CI](../.github/workflows/ci.yml), [test inventory](analysis-notes/test-inventory.json).

**Lượt này: build NOT RUN; application tests NOT RUN; API/SQL/browser NOT RUN.** Có automated tests sẵn; chưa tính coverage hoặc kết luận module nào được test đầy đủ.

## 9. Triển khai và vận hành

- Docker: Nginx/TLS/frontend → API:8080 → SQL Server 2022, mạng DB internal, không publish SQL port; volume SQL/evidence, connection qua Docker secret/entrypoint.
- Nginx có TLS 1.2/1.3, ghi đè forwarding headers; backend trusted proxy. Không suy WAF/HSTS/HA nếu không có config.
- Local launcher quản lý Development/Production local và PID/port; Vite mặc định 5173 strictPort, API proxy mặc định localhost:7443, launcher có thể override. Không khởi động server trong khảo sát.
- CI build/test backend/frontend, compact/deployment checks, docker smoke riêng. AWS ECR images tag commit, OIDC/IAM/SSM, gate DEPLOY_ENABLED và feature branch; không phải push main tự deploy.
- Backup: COPY_ONLY/CHECKSUM, RESTORE VERIFYONLY, SHA-256, optional S3 SSE AES256; chưa chứng minh schedule/retention/RPO/RTO/restore hiện tại.
- Migration kiểm target/baseline, stopped API, lock, backup và reviewed digest ngoài TEST. Rollback đổi release tương thích marker, không tự restore mọi version DB.
- ILogger/LogLevel và health có trong source. Health trả schema/count hằng sau startup gate, không query catalog mỗi request. SMTP/AI external còn phụ thuộc config; local docs là trạng thái theo checkpoint.

Nguồn: [Compose](../docker-compose.yml), [Nginx](../deployment/nginx.conf), [API Dockerfile](../src/HotelOps.Api/Dockerfile), [frontend Dockerfile](../frontend/Dockerfile), [entrypoint](../deployment/api-entrypoint.sh), [local launcher](../scripts/local/run-local.ps1), [Vite](../frontend/vite.config.ts), [local guide](deployment/local-development-production.md), [CI](../.github/workflows/ci.yml), [deploy](../.github/workflows/deploy.yml), [backup](../deployment/backup-database.sh), [migration](../deployment/migrate-database.sh), [rollback](../deployment/rollback.sh).

## 10. Điểm cần xác nhận

Các mục này không cho phép tự sửa code/schema hoặc tiếp tục bước 2.

| ID | Điểm cần xác nhận | Bằng chứng/ảnh hưởng |
|---|---|---|
| OI-01 | Spec sau này lấy Compact làm chính và legacy làm phụ lục? | Program/CompactHost loại legacy; khảo sát tách rõ, chưa tự xóa legacy khỏi phạm vi tài liệu. |
| OI-02 | Target DB/revision bàn giao nào? | Gate yêu cầu 57/234/116/38, marker 3.0.0; tài liệu có 37/40/49/57, chưa kiểm DB thật. |
| OI-03 | Chuỗi schema delta chính thức của target? | database/patches là legacy; renderer có nhiều mode, patch muộn ngoài fresh chain; chưa có projection/catalog cuối. |
| OI-04 | Ma trận role/grant target nào? | P0 tám actor, runtime/seed sau thêm MAINTENANCE_STAFF; không suy assignment thật từ tên role. |
| OI-05 | FE-11 được gọi retired/giới hạn ở mức nào? | Engine còn OPERATIONAL, OM read-only, scheduler không sinh mới. |
| OI-06 | Mốc quyết định ca/vật tư thay thế tài liệu cũ? | Compact UX 27/11, ShiftExpiry/Supply Return khác các mô tả tự kết HK/hoàn ngay/refill cũ. |
| OI-07 | Production local hay AWS, workflow nào còn hiệu lực? | Local guide có lịch sử/cập nhật; CI gate feature branch; Compose/launcher khác worker config. |
| OI-08 | SMTP/AI external đã được nghiệm thu ở target chưa? | Có config gate/fallback, chưa gửi thư/gọi provider. |
| OI-09 | Bộ test bắt buộc và fixture SQL? | Solution chỉ Compact.Tests, nhiều skip/environment gate; historical PASS không chứng nhận snapshot. |
| OI-10 | Bổ sung artifact/report không tracked để truy chứng? | Main có 20 artifacts, nhiều link chỉ tới local/untracked evidence. |
| OI-11 | Timezone chỉ Việt Nam hay đa timezone? | Ca branch timezone, batch UTC+7, frontend browser local. |
| OI-12 | Contract ResourceDto/dynamic route khi viết FR? | Scalar reflection và command/resource template cần phân rã theo service. |
| OI-13 | Có cần đọc binary và kiểm runtime trước phát hành spec? | DOCX/ảnh/backup chỉ kiểm kê; chưa đọc nội dung, chưa chạy hệ thống. |

## 11. Kiểm chứng và giới hạn

Kiểm chứng tài liệu gồm snapshot/đường dẫn, HTTP declarations so với inventory, mapping 57 table/6 view, JSON/CSV và Markdown. Kết quả cuối ở [validation.json](analysis-notes/validation.json).

Không sửa C# nên chưa chạy build/test ứng dụng. Chưa kiểm live API/SQL/browser, SMTP/AI, hiệu năng, availability hoặc backup restore. Binary chưa trích xuất; review ngữ nghĩa từng dòng toàn bộ legacy chưa thực hiện; schema vật lý cuối cần catalog DB hoặc replay trên môi trường được phép.

Đây là ghi chú khảo sát source có truy vết, không phải chứng nhận tuân thủ ISO/IEEE hay nghiệm thu sản phẩm. Dừng tại bước 1; không tạo SRS_HotelOps.md hoặc SDS_HotelOps.md.
