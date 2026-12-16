# HotelOps — Software Requirements Specification (SRS)

| Phiên bản | Ngày | Tác giả | Mã nguồn đối chiếu |
|---|---|---|---|
| v1.0 | 27/11/2026 — Asia/Bangkok | Codex – sinh tự động từ mã nguồn | `main` — `ef653aae11d6ece87f7cf7a197d972babb8c97a7` |

**Loại tài liệu:** đặc tả hiện trạng suy ra từ source, phục vụ BA, phát triển, kiểm thử và rà soát nghiệp vụ. Đây là Bước 2; chưa phải đặc tả nghiệp vụ đã được khách hàng phê duyệt, báo cáo nghiệm thu runtime hoặc chứng nhận tuân thủ ISO/IEC/IEEE 29148. Cấu trúc theo yêu cầu của người dùng; không bổ sung chức năng chỉ để đủ một mẫu SRS.

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Mô tả tổng quan](#2-mô-tả-tổng-quan)
3. [Ngữ cảnh và use case](#3-ngữ-cảnh-và-use-case)
4. [Yêu cầu chức năng](#4-yêu-cầu-chức-năng)
5. [Yêu cầu giao diện](srs/interfaces.md)
6. [Yêu cầu phi chức năng](#6-yêu-cầu-phi-chức-năng)
7. [Mô hình dữ liệu logic](srs/logical-data.md)
8. [Ma trận truy vết](srs/traceability.md)
9. [Ma trận phân quyền](srs/permissions.md)
10. [Thuật ngữ, Open Issues và giới hạn kiểm thử](srs/appendices.md)

## 1. Giới thiệu

**Đối chiếu bổ sung ở Bước 4:** khảo sát ban đầu tại `189630a`; HEAD tiến tới `ef653aa` trong lúc viết SDS. Delta chỉ sửa CI cài Chromium và test `compact-request-config` dùng Chromium đa nền tảng; không đổi mã nghiệp vụ/API/schema. Đã đọc diff hai file, giữ nguyên 49 FR/18 NFR và cập nhật baseline. [Báo cáo kiểm tra chung SRS/SDS](sds/quality-review.md).

### 1.1 Mục đích và phạm vi

Đặc tả hành vi quan sát được trong commit trên của HotelOps, hệ thống vận hành nội bộ khách sạn Đức Vượng theo bối cảnh đầu bài. Không khẳng định dữ liệu tên khách sạn, chi nhánh, tài khoản hoặc cấu hình triển khai thực tế đã được xác minh. Phạm vi hoạt động lấy từ `Program.cs → CompactHost` và `frontend/src/main.tsx → compact/app.tsx`.

Các năng lực có nguồn: tài khoản/phân quyền; cấu trúc khách sạn; trạng thái sử dụng và sẵn sàng của phòng; dọn phòng/kiểm tra/làm lại; báo hỏng/thiếu đồ; bảo trì/thay tài sản; kho/chứng từ/lô hàng/đồ tái sử dụng; cấp vật tư theo ca; yêu cầu nội bộ; lịch/ca; thông báo/dashboard/báo cáo/audit và tư vấn có điều kiện.

**Ngoài năng lực đã chứng minh:** đặt phòng theo ngày có hồ sơ khách, giá phòng, thanh toán, thu chi, hóa đơn, OTA/channel manager, payroll và kế toán tổng hợp. `reserve` trong RoomService là giữ trạng thái phòng; `inventory_documents` là chứng từ kho, không phải hóa đơn lưu trú. Dependency PDF hoặc mã legacy không đủ chứng minh tính năng xuất PDF/XLSX đang hoạt động.

[src: src/HotelOps.Api/Program.cs](../src/HotelOps.Api/Program.cs), [src: src/HotelOps.Api/Compact/CompactHost.cs](../src/HotelOps.Api/Compact/CompactHost.cs), [src: frontend/src/main.tsx](../frontend/src/main.tsx), [src: src/HotelOps.Api/Compact/Services/RoomService.cs](../src/HotelOps.Api/Compact/Services/RoomService.cs).

### 1.2 Cách đọc trạng thái và bằng chứng

| Nhãn | Ý nghĩa trong SRS |
|---|---|
| **Đầy đủ (source)** | Có đường xử lý nối vào runtime cho phạm vi hẹp được mô tả trong FR. Không hàm ý đủ toàn bộ nhu cầu kinh doanh, đủ test hoặc đã triển khai thành công. |
| **Một phần** | Có implementation nhưng bị giới hạn bởi role, UI không nối, đường tương thích cũ, hoặc cấu hình ngoài chưa kiểm chứng. Giới hạn ghi ngay trong FR. |
| **Chưa** | Chỉ có ý tưởng/tài liệu; không đưa vào cam kết chức năng hiện hành. Các trường hợp này nằm ở phụ lục, không giả lập FR đã có code. |
| **Test liên quan** | Có test source chạm một phần hành vi; không đồng nghĩa test toàn bộ FR hoặc test đã PASS. |

`[src: đường/dẫn]` dẫn tới executable owner. Liên kết tương đối mở file trong repo; để tái lập kết luận cần checkout đúng commit, vì link trên nhánh có thể thay đổi. Các bảng kiểm kê của Bước 1 giữ snapshot riêng. Không dùng tài liệu untracked của tác vụ khác làm bằng chứng cho `main`.

Mọi FR chịu điều kiện chung: xác thực trừ endpoint được nêu anonymous; quyền và scope phía server; tài nguyên đúng chi nhánh; kiểm trạng thái hiện hành; version/operation key tại các command có contract tương ứng. Không giả định mọi API đều phân trang, có cùng DTO hoặc cùng cách xử lý retry.

### 1.3 Tham chiếu

| Tài liệu/nguồn | Giá trị sử dụng |
|---|---|
| [Khảo sát Bước 1](_analysis-notes.md) và [inventory](analysis-notes/survey-summary.json) | Phạm vi source, phân biệt Compact/legacy và giới hạn khảo sát. |
| [PRODUCT](../PRODUCT.md), [DESIGN](../DESIGN.md), [Compact UX](ui/compact-ux.md) | Bối cảnh, định hướng giao diện; đối chiếu mã đang render. |
| [SRS draft](requirements/HotelOps_SRS_DRAFT.md), [Change Notes](requirements/SRS_CHANGE_NOTES.md) | Lịch sử yêu cầu; không thay thế code hiện hành trong SRS hiện trạng này. |
| [Solution](../HotelOps.slnx), [API project](../src/HotelOps.Api/HotelOps.Api.csproj), [frontend manifest](../frontend/package.json) | Thành phần và môi trường build. |
| [Compact context](../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs), [schema evidence](analysis-notes/schema-evidence.json) | Entity/mapping và nguồn SQL; chưa phải catalog DB live sau tất cả ALTER. |
| [Access](../src/HotelOps.Api/Compact/Security/Access.cs), [PermissionCatalog](../src/HotelOps.Api/Compact/Security/PermissionCatalog.cs) | Quyền thực thi và danh mục mã quyền; không chứng minh grant đang lưu ở target. |

## 2. Mô tả tổng quan

### 2.1 Bối cảnh và ranh giới sản phẩm

Nhân viên làm việc trong chi nhánh, nhận ca và công việc, ghi kết quả kèm chứng cứ; giám sát phân công/kiểm tra; thủ kho quản lý dòng vật tư; quản lý vận hành điều phối nguồn lực, lịch và các quyết định được giao; chủ sở hữu theo dõi tổng hợp. API và web dùng cùng dữ liệu nghiệp vụ Compact. SQL Server bảo vệ quan hệ/trạng thái bằng constraint và trigger ngoài kiểm tra ở service.

Entry point hiện tại chỉ đăng ký controller thuộc `HotelOps.Api.Compact.Controllers`. Kiểm kê có **164 cặp method + route template**; 512 khai báo HTTP legacy còn trong repo nhưng bị host loại. Có **57 bảng + 6 view** được map; đây là mô hình code và hợp đồng startup, chưa phải số đo live DB. Health, SignalR negotiation/transport và OpenAPI development nằm ngoài 164 route controller. [src: CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs), [src: SchemaGate](../src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs), [đối chiếu endpoint](srs/endpoints.md).

### 2.2 Actor và trách nhiệm

| Actor / mã role | Trách nhiệm có bằng chứng; giới hạn |
|---|---|
| Quản trị hệ thống — `SYS_ADMIN` | Tài khoản, role/grant, danh mục và audit theo quyền; không suy ra toàn quyền nghiệp vụ. |
| Chủ sở hữu — `OWNER` | Tổng hợp nhiều chi nhánh, drill-down và báo cáo; WorkService chặn sửa công việc. |
| Quản lý vận hành — `OPERATION_MANAGER` | Lịch/nhân sự chi nhánh, cấu hình vật tư, tài sản, xem bổ sung kho BF-04, phê duyệt điều chuyển/thay tài sản; approval bổ sung kho chỉ còn cho hồ sơ lịch sử có authority hợp lệ; bị chặn sửa INCIDENT/INTERNAL_REQUEST/OPERATIONAL thông thường. |
| Giám sát buồng phòng — `HOUSEKEEPING_SUPERVISOR` | Phân công, kiểm tra dọn phòng, xác nhận và kiểm tra khắc phục. `ROOM_VIEW` bị Access loại riêng cho role này; hàng đợi buồng phòng là đường truy cập khác. |
| Nhân viên buồng phòng — `HK_STAFF` | Công việc được giao, báo cáo ảnh, vật tư theo ca, báo thiếu/hỏng đúng ngữ cảnh thực hiện. |
| Trưởng đội bảo trì — `MAINTENANCE_SUPERVISOR` | Nhận yêu cầu, giao nhân viên bảo trì, xử lý kết quả/thay tài sản; một số đường tương thích xử lý bên ngoài còn lưu trong code. |
| Nhân viên bảo trì — `MAINTENANCE_STAFF` | Nhận, thực hiện, báo sửa được/không sửa được với ảnh; kiểm tra độc lập sau sửa do luồng khác đảm nhiệm. |
| Lễ tân — `RECEPTION` | Giữ/hủy giữ, nhận/trả/chuyển phòng trong ca hợp lệ; báo vấn đề phòng. Không kế thừa toàn bộ quyền OM. |
| Thủ kho — `STOREKEEPER` | Danh mục hàng, nhập/xuất/kiểm kê, bổ sung kho, cấp lại vật tư, lô và custody theo quyền/ca. |
| Worker của hệ thống | Đồng bộ ca/hoàn vật tư, gửi invitation, sinh bảo trì định kỳ; hoạt động phụ thuộc cấu hình và dữ liệu hợp lệ. |

Đây là chín role xuất hiện trong code/seed hiện tại, không phải danh sách tài khoản đang được gán role. Không tạo thêm actor Department Head từ SRS cũ. Xem [ma trận và các ngoại lệ](srs/permissions.md). [src: Access](../src/HotelOps.Api/Compact/Security/Access.cs), [src: WorkService.Authorization](../src/HotelOps.Api/Compact/Services/WorkService.Authorization.cs), [src: renderer](../deployment/render-migration.mjs).

### 2.3 Môi trường và phụ thuộc

- Backend C#, ASP.NET Core/EF Core net10.0, một API project; database SQL Server. SDK pin trong `global.json`, không tạo dự án Domain/Application riêng.
- Web React/TypeScript/Vite; Compact dùng hash navigation và React Context/state; responsive CSS cho desktop/mobile. Chưa có ma trận browser/version đã nghiệm thu.
- Deployment mẫu: Nginx/TLS → API:8080 → SQL Server 2022; volume riêng cho DB/chứng cứ. Cấu hình local và Compose khác nhau ở worker; không khẳng định môi trường nào đang phục vụ người dùng.
- Cần DB đúng marker, quyền và membership hợp lệ, storage evidence ghi/đọc được. SMTP và provider tư vấn là phụ thuộc tùy cấu hình. Không cần AI để thực hiện giao dịch nghiệp vụ.

[src: global.json](../global.json), [src: csproj](../src/HotelOps.Api/HotelOps.Api.csproj), [src: package.json](../frontend/package.json), [src: app.tsx](../frontend/src/compact/app.tsx), [src: Compose](../docker-compose.yml), [src: run-local](../scripts/local/run-local.ps1).

### 2.4 Ràng buộc và giả định

SRS không tự phê duyệt SRS draft/Permission Matrix cũ. Dữ liệu phân quyền có thể cấu hình; mọi ma trận tĩnh phải đọc cùng service guard. Một người nhiều role có thể bị guard chặn dù có grant từ role khác. Mô hình Database First không cho phép suy cột/FK từ tên nghiệp vụ. Chỉ ghi nhận schema hiện có; không tạo migration hoặc thay dữ liệu.

Giả định để mô tả luồng thành công: triển khai đúng snapshot, DB qua SchemaGate, cấu hình cần thiết được cung cấp, caller có quyền/membership/ca phù hợp. Các giả định này chưa được xác nhận live trong lượt viết SRS. [src: SchemaGate](../src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs), [src: Access](../src/HotelOps.Api/Compact/Security/Access.cs), [src: ShiftCommandAccess](../src/HotelOps.Api/Compact/Security/ShiftCommandAccess.cs).

## 3. Ngữ cảnh và use case

### 3.1 Sơ đồ ngữ cảnh

```mermaid
flowchart LR
    staff["Nhân viên và giám sát"] -->|"Thao tác, báo cáo, chứng cứ"| system["HotelOps Compact: Web và API"]
    management["Quản trị, quản lý, chủ sở hữu"] -->|"Cấu hình, quyết định, tra cứu"| system
    system -->|"Kết quả, cảnh báo, báo cáo"| staff
    system -->|"Tổng hợp theo quyền"| management
    system <-->|"Dữ liệu nghiệp vụ"| sql[("SQL Server: dữ liệu Compact")]
    system <-->|"Ảnh và tệp chứng cứ"| files[("Evidence storage")]
    system -->|"Invitation, reset khi cấu hình"| mail["Dịch vụ email"]
    system <-->|"Tư vấn tùy cấu hình"| ai["OpenAI Responses API"]
```

SQL/storage là phụ thuộc vận hành; email/AI là tích hợp có điều kiện. Không biểu diễn khách lưu trú là người đăng nhập. [src: CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs), [src: EvidenceService](../src/HotelOps.Api/Compact/Services/EvidenceService.cs), [src: InvitationEmail](../src/HotelOps.Api/Compact/Services/InvitationEmail.cs), [src: AdvisoryProvider](../src/HotelOps.Api/Compact/Services/AdvisoryProvider.cs).

### 3.2 Use case tổng thể

Mermaid flowchart biểu diễn quan hệ actor–use case, không dùng cú pháp UML use-case không được Mermaid hỗ trợ. Liên kết chỉ xác định nhóm tương tác; quyền chi tiết theo mục 9.

```mermaid
flowchart LR
    admin["SYS_ADMIN"] --> identity(["Tài khoản, grant, cấu trúc"])
    reception["RECEPTION"] --> room(["Giữ, nhận, trả, chuyển phòng"])
    reception --> issue(["Báo hỏng hoặc thiếu đồ"])
    hk["HK_STAFF"] --> clean(["Nhận và dọn phòng, báo cáo ảnh"])
    hk --> issue
    hk --> refill(["Vật tư theo ca và cấp bổ sung"])
    hks["HOUSEKEEPING_SUPERVISOR"] --> assign(["Phân công và kiểm tra độc lập"])
    hks --> issue
    lead["MAINTENANCE_SUPERVISOR"] --> maintenance(["Điều phối và xử lý bảo trì"])
    tech["MAINTENANCE_STAFF"] --> maintenance
    store["STOREKEEPER"] --> inventory(["Nhập, xuất, kiểm kê, lô, reusable"])
    store --> refill
    store --> replenish(["Bổ sung kho, điều chuyển"])
    om["OPERATION_MANAGER"] --> replenish
    om --> replacement(["Quyết định và ghi nhận thay tài sản"])
    lead --> replacement
    om --> schedule(["Lịch ca, định mức, cấu hình"])
    owner["OWNER"] --> monitor(["Dashboard, báo cáo, truy vết"])
    om --> monitor
    staff["Người dùng được cấp quyền"] --> personal(["Hồ sơ, ca cá nhân, yêu cầu, thông báo"])
```

[src: OperationsControllers](../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs), [src: WorkdayController](../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs), [src: UsersController](../src/HotelOps.Api/Compact/Controllers/UsersController.cs), [src: app.tsx](../frontend/src/compact/app.tsx).

## 4. Yêu cầu chức năng

Mỗi FR có tên, mô tả/actor, tiền điều kiện, luồng chính, ngoại lệ, quy tắc/validation, dữ liệu vào/ra, quyền, trạng thái và nguồn. Các bước trong luồng là mô tả nghiệp vụ từ code, không phải kịch bản kiểm thử đã chạy.

| Phần | Nội dung |
|---|---|
| [4.1 Tài khoản và danh mục](srs/accounts-and-catalog.md) | AUTH, CAT |
| [4.2 Phòng, buồng phòng và công việc](srs/rooms-and-housekeeping.md) | ROOM, HK, WORK |
| [4.3 Sự cố, bảo trì và tài sản](srs/maintenance-and-assets.md) | INC, MT, AST, TPL |
| [4.4 Kho, vật tư và yêu cầu](srs/inventory-and-requests.md) | INV, SUP, REQ |
| [4.5 Ca làm, tổng hợp và thông báo](srs/workday-and-insights.md) | WD, INS, NOT, ADV |

## 5. Yêu cầu giao diện

Xem [đặc tả UI, điều hướng và tích hợp](srs/interfaces.md), [kiểm kê UI theo nguồn](srs/screen-inventory.md). UI ẩn/hiện nút là hỗ trợ thao tác; server mới là điểm quyết định quyền.

## 6. Yêu cầu phi chức năng

Các NFR dưới đây là ràng buộc source hiện có. Không đặt SLA, tải đồng thời, thời gian phản hồi, RPO/RTO hoặc mức tuân thủ chưa có chứng cứ.

| ID | Yêu cầu quan sát được và tiêu chí đối chiếu | Nguồn |
|---|---|---|
| NFR-001 | Dùng opaque Bearer session; lưu/tra token bằng SHA-256; kiểm hết hạn, thu hồi, security stamp và trạng thái tài khoản. Session login 8 giờ. Không mô tả là JWT. | [AuthService](../src/HotelOps.Api/Compact/Services/AuthService.cs), [security](../src/HotelOps.Api/Compact/Security) |
| NFR-002 | Sai mật khẩu 5 lần khóa 15 phút; PasswordHasher có 210.000 iterations; thay/reset mật khẩu cập nhật hiệu lực phiên theo code. Không ghi mật khẩu/token vào SRS. | [AuthService](../src/HotelOps.Api/Compact/Services/AuthService.cs), [CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs), [AccountManagementService](../src/HotelOps.Api/Compact/Services/AccountManagementService.cs) |
| NFR-003 | Kiểm quyền, scope ALL/BRANCH/OWN, role còn hiệu lực và membership; DEPARTMENT không tự cấp quyền. Command còn chịu role-path và ca. | [Access](../src/HotelOps.Api/Compact/Security/Access.cs), [ShiftCommandAccess](../src/HotelOps.Api/Compact/Security/ShiftCommandAccess.cs) |
| NFR-004 | Login giới hạn 15/phút/IP, reset 5/phút/IP, advisory 10/phút/IP; CORS lấy origin cấu hình. Không suy ra rate limit toàn API. | [CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs) |
| NFR-005 | Triển khai mẫu dùng TLS 1.2/1.3, ghi đè forwarding headers tại proxy; cấu hình trusted proxy; connection secret cấp tại runtime. Không khẳng định mã hóa toàn bộ DB/volume. | [nginx.conf](../deployment/nginx.conf), [entrypoint](../deployment/api-entrypoint.sh), [Compose](../docker-compose.yml) |
| NFR-006 | Giao dịch nghiệp vụ qua Atomic dùng Serializable; kiểm rowversion/operation key tại command được thiết kế. Deadlock trả 409 `TRANSACTION_RETRY_REQUIRED`; caller xử lý retry, không giả định business retry tự động. | [ApiSupport](../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [ErrorMiddleware](../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs) |
| NFR-007 | Lưu audit và event cho thay đổi quan trọng, actor/thời điểm/trước-sau/operation key tùy luồng. ILogger có log vận hành; không có bằng chứng retention hoặc chống sửa audit ở mọi tầng. | [ApiSupport](../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [WorkService](../src/HotelOps.Api/Compact/Services/WorkService.cs), [DocumentService](../src/HotelOps.Api/Compact/Services/DocumentService.cs) |
| NFR-008 | Lỗi HTTP qua middleware có type/title/status/traceId; validation nghiệp vụ dùng mã lỗi. API được bảo vệ bằng no-store và gate mật khẩu tạm theo host. | [ErrorMiddleware](../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs) |
| NFR-009 | Upload tối đa 10 MiB, nhận dạng PNG/JPEG/PDF bằng signature; ảnh hoàn tất còn kiểm binding lần thực hiện, byte length/hash và file thật. Có storage failure thì không giả thành công. | [EvidenceService](../src/HotelOps.Api/Compact/Services/EvidenceService.cs), [CleaningReports](../src/HotelOps.Api/Compact/Services/WorkService.CleaningReports.cs) |
| NFR-010 | Nhiều truy vấn read-only dùng AsNoTracking, pagination/giới hạn theo endpoint; catalog size 1–100, lịch sử phòng tối đa 200 event. Đây là chặn kích thước, không phải SLA hiệu năng. | [CatalogService](../src/HotelOps.Api/Compact/Services/CatalogService.cs), [RoomService](../src/HotelOps.Api/Compact/Services/RoomService.cs) |
| NFR-011 | Startup phải qua schema gate: tên Compact, marker 3.0.0, 57 bảng/234 FK/116 CHECK/38 trigger, constraint trusted và compile mapping. `/health` sau gate không phải kiểm toàn vẹn DB live mỗi lần gọi. | [SchemaGate](../src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs), [CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs) |
| NFR-012 | Script backup dùng COPY_ONLY/CHECKSUM, VERIFYONLY và SHA-256; có tùy chọn upload S3 mã hóa. Chưa có bằng chứng lịch tự chạy, thời gian lưu, RPO/RTO hoặc restore thành công của target. | [backup-database.sh](../deployment/backup-database.sh) |
| NFR-013 | Có health check, persistent volumes và điều kiện khởi động trong Compose. Chưa chứng minh HA/failover, không đưa uptime cam kết. Rollback release phụ thuộc tương thích schema. | [Compose](../docker-compose.yml), [rollback](../deployment/rollback.sh) |
| NFR-014 | Bảo trì qua một API project và module Compact; CI khai báo build/test backend, frontend và deployment checks. Test SQL có fixture/env gate; chỉ có source không đồng nghĩa test đã chạy. | [solution](../HotelOps.slnx), [CI](../.github/workflows/ci.yml), [test project](../tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj) |
| NFR-015 | UI tiếng Việt, định dạng vi-VN, responsive CSS; không có chứng cứ locale switch, native mobile hoặc chứng nhận accessibility/browser. | [api.ts](../frontend/src/compact/api.ts), [compact.css](../frontend/src/compact/compact.css), [task-ux.css](../frontend/src/compact/task-ux.css) |
| NFR-016 | Event dùng UTC trong service; ca chuyển theo timezone chi nhánh; browser hiển thị giờ địa phương; expiry lô có UTC+7 cố định. Không coi đó là hỗ trợ đa timezone nhất quán. | [WorkdayService](../src/HotelOps.Api/Compact/Services/WorkdayService.cs), [InventoryLifecycleService](../src/HotelOps.Api/Compact/Services/InventoryLifecycleService.cs), [api.ts](../frontend/src/compact/api.ts) |
| NFR-017 | Realtime notification qua SignalR LongPolling/reconnect và REST polling unread mỗi 30 giây. Không cam kết độ trễ tối đa hoặc exactly-once delivery. | [CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs), [notification-realtime.tsx](../frontend/src/compact/notification-realtime.tsx) |
| NFR-018 | Tư vấn không tự ghi giao dịch; thiếu provider có kết quả thống kê/rule fallback. Email worker có cấu hình/lease/retry; phải báo trạng thái delivery riêng với tạo tài khoản. | [AdvisoryService](../src/HotelOps.Api/Compact/Services/AdvisoryService.cs), [InvitationDeliveryWorker](../src/HotelOps.Api/Compact/Services/InvitationDeliveryWorker.cs) |

## 7. Mô hình dữ liệu logic

[ERD, từ điển 57 bảng/6 view, 10 bảng legacy do patch tạo và quy tắc toàn vẹn](srs/logical-data.md). Không xem định nghĩa CREATE ban đầu là schema vật lý cuối sau mọi ALTER; việc dựng catalog vật lý hoàn chỉnh thuộc phạm vi SDS và cần kiểm chứng riêng.

## 8. Ma trận truy vết

[FR ↔ endpoint ↔ UI ↔ DB ↔ test](srs/traceability.md) và [164 route cụ thể](srs/endpoints.md). Test chỉ là bằng chứng source liên quan; cột không có test được đánh dấu rõ.

## 9. Ma trận phân quyền

[Role × chức năng và ngoại lệ](srs/permissions.md), có phân biệt grant seed, guard hiện tại và dữ liệu live chưa xác minh.

## 10. Phụ lục và kiểm chứng

[Thuật ngữ, Open Issues, chức năng thiếu bằng chứng test](srs/appendices.md); [kết quả kiểm tra tài liệu](srs/validation.json). Lượt này chỉ ghi tài liệu; build/test ứng dụng, API, SQL và tích hợp ngoài **Not Run**. Kiểm tra tĩnh tài liệu không thay cho nghiệm thu chức năng. Không viết SDS trong Bước 2.


## Record of Changes — 28/11/2026

Đối chiếu bổ sung với source baseline `5495c8503497d70d4d0e9b7282581468d783dbea`: sửa output theo finding đã xác minh, giữ các snapshot và kết quả kiểm tra lịch sử đúng ngữ cảnh. [Requirement/lỗi implementation còn mở](testing/implementation-gaps.md) là giới hạn áp dụng cho các nhãn đầy đủ source, không phải xác nhận chức năng không có lỗi. [Change log và verification](../plans/261128-0007-output-reconciliation/07_CHANGE_LOG.md). Không thay đổi source hoặc cấp quyền mới.

## Bổ sung được owner phê duyệt — HK01/HK02/RM01, 15/12/2026

Các quy tắc dưới đây ưu tiên hơn mô tả ảnh-only/bộ chín món khi áp dụng riêng HK. Đây là yêu cầu và mô tả implementation đang kiểm chứng, chưa phải chứng nhận full integration.

1. Giữ chín mục tiêu đầu ca, thêm LIN-SHEET=5, LIN-PILLOWCASE=10, DEMO-ITEM-3=10; trừ holding sạch có nguồn theo ca và pipeline phù hợp. Không phụ thuộc assignment/phòng/capacity/A. Không tự phát hàng khi vào ca.
2. LINEN dùng INTERNAL_REQUEST liên kết MATERIAL_REQUEST và ledger kho hiện có; thủ kho duyệt/xác nhận bàn giao vật lý. Không lấy completion IR làm chứng cứ đã bàn giao; không tạo sổ số dư riêng. Bàn giao hiện tại theo quy tắc full approved remainder của baseline 14/12, không thêm partial route trái contract.
3. CLEANING/REWORK đang thực hiện theo assignment hợp lệ phải nộp checklist thực tế và ảnh; số lượng 0 hợp lệ khi đã kiểm. Draft/checkbox không ghi ledger. Completion, USE, placement và snapshot nguyên tử; retry không ghi lặp. Hóa chất và Maintenance giữ luồng hiện có. Không hồi tố USE cũ thành lượng cấp vào phòng.
4. Đồ vải được chuyển STAFF_HOLDING sang vị trí phòng IN_USE, không consumable USE và không tự giả lập thu hồi đồ cũ/giặt. Kết ca giữ quy trình trả/đối soát thủ công có chứng cứ thực.
5. Theo quyết định AB-D01 ngày 15/12/2026, OPERATION_MANAGER + ROOM_VIEW trong branch đọc composite Room Detail (gồm tài sản/bảo trì gắn đúng phòng), không lọc theo tầng, bộ phận hay phân công cá nhân. DEPT_MANAGER đã ngừng dùng; mã và dữ liệu lịch sử được bảo tồn. Capability đọc phòng không thêm quyền ghi; OM giữ các quyền tài sản/vận hành được cấp riêng. HOUSEKEEPING_SUPERVISOR chỉ mở báo cáo trong inspection đã được phép, không nhận capability Room Detail.

Nguồn: [checklist service](../src/HotelOps.Api/Compact/Services/WorkService.MaterialChecklist.cs), [LINEN link](../src/HotelOps.Api/Compact/Services/DocumentService.LinenSupply.cs), [room read capability](../src/HotelOps.Api/Compact/Services/RoomService.OperationalDetail.cs). Phạm vi test, thiếu cấu hình IR và blockers: mục Y của [báo cáo](HotelOps_V3_Post_Integration_Summary.md).

## Phụ lục Round Z — cập nhật LINEN đã được phê duyệt (15/12/2026)

Round Z giữ bộ đầu ca 9 vật tư + ga5/vỏ gối10/khăn tắm10 và accounting duy nhất của Warehouse V3. Loại IR dùng cho LINEN phải được OM xác định rõ trong cấu hình hiện có; cùng các quy tắc gửi, mô tả, vai trò/bộ phận/người nhận của yêu cầu thông thường. Không suy loại LINEN từ tên, không tự thêm reference hoặc grants. IR liên kết MR không phải chứng cứ bàn giao; chỉ physical issue tăng holding.

Khi hoàn thành CLEANING/REWORK, đặt sạch và thu hồi cũ là các lượng khai báo độc lập. Đặt lần đầu chỉ khi không có lượng ghi tại phòng; thay thế cần lượng cũ thực sự thu hồi; bổ sung hoặc thay chênh lệch có lý do 1–2000 ký tự. Thu hồi không vượt lượng phòng sau giữ chỗ; bẩn/hỏng giữ condition riêng. Đồ legacy chưa được ghi và thiếu/mất theo quy trình đối soát/sự cố, không tự mở tồn hoặc tự bù số. Không tạo laundry hoặc ledger riêng.

Capability Room Detail hiện tại là OPERATION_MANAGER + ROOM_VIEW theo AB-D01; capability inspection của supervisor giữ riêng. Không mở quyền ghi hoặc API tài sản/bảo trì tổng quát qua endpoint composite. Bằng chứng Z16–Z18 là lịch sử; xem mục AB của báo cáo cho kiểm chứng hiện tại.
