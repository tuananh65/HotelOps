# 2. Kiến trúc tổng thể

[Mục lục SDS](../SDS_HotelOps.md).

## 2.1 Kiểu kiến trúc và ranh giới

Ứng dụng là **monolith triển khai một API process**, tổ chức controller/service/contracts/data/security theo thư mục trong `HotelOps.Api`. Controller chuyển request cho service; nhiều workflow dùng chung WorkItem và InventoryDocument, còn luật chuyên biệt nằm trong partial service. EF Core thao tác SQL Server; constraint và trigger tiếp tục kiểm invariant ở DB. Không có bằng chứng event bus, message broker, CQRS tách datastore hoặc microservice triển khai độc lập.

`HotelOps.slnx` gồm API và Compact.Tests; legacy source vẫn compile trong project nhưng host loại controller ngoài Compact. `WorkspaceService` hiện nằm cùng file controller, nên không mô tả ranh giới folder là tuyệt đối. [src: solution](../../HotelOps.slnx), [src: host](../../src/HotelOps.Api/Compact/CompactHost.cs), [src: workspace](../../src/HotelOps.Api/Compact/Controllers/WorkspaceController.cs).

## 2.2 Góc nhìn thành phần

```mermaid
flowchart TB
  UI["React Compact SPA<br/>hash navigation, Context, state"]
  API["Compact controllers<br/>/api/v2"]
  SEC["SessionAuthentication + Access<br/>ShiftCommandFilter"]
  SVC["Business services<br/>Work, Room, Document, Request, Workday"]
  CORE["Atomic + Audit + Output<br/>Serializable, rowversion"]
  EF["HotelOpsCompactDbContext"]
  SQL[("SQL Server<br/>tables, views, constraints, triggers")]
  JOB["Hosted workers<br/>Invitation, ShiftExpiry, Operations"]
  HUB["NotificationHub<br/>LongPolling"]
  FILES["Evidence storage"]
  EXT["SMTP / AI provider<br/>cấu hình có điều kiện"]
  UI --> API
  UI --> HUB
  API --> SEC
  API --> SVC
  SVC --> CORE
  SVC --> EF
  CORE --> EF
  EF --> SQL
  JOB --> SVC
  JOB --> EF
  HUB --> EF
  SVC --> FILES
  SVC --> EXT
```

Đường tới security là kiểm soát bắt buộc theo pipeline/service, không phải service bên ngoài. Hub có reader riêng; sơ đồ biểu diễn phụ thuộc dữ liệu, không khẳng định mỗi thông báo đều được push từ một business service. [src: CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs), [src: ApiSupport](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [src: NotificationHub](../../src/HotelOps.Api/Compact/Realtime/NotificationHub.cs).

## 2.3 Góc nhìn triển khai

```mermaid
flowchart LR
  B["Browser"]
  subgraph H["Host Docker Compose"]
    N["Nginx<br/>TLS + static SPA"]
    A["API container<br/>port 8080"]
    D[("SQL Server 2022<br/>internal DB network")]
    EV[("Evidence volume")]
    DV[("Database volume")]
    SC["Docker secret<br/>connection configuration"]
    N -->|"reverse proxy /api"| A
    A --> D
    A --> EV
    D --> DV
    SC --> A
  end
  B -->|"HTTPS"| N
  A -.->|"nếu cấu hình"| SMTP["SMTP"]
  A -.->|"nếu cấu hình"| AI["AI Responses endpoint"]
```

Sơ đồ phản ánh Compose mẫu, không xác nhận container đang chạy. SQL không publish port trực tiếp theo Compose; API có thể phục vụ SPA trong local Release khi wwwroot có index. Development có Vite/proxy riêng. CI/AWS và local launcher là các đường vận hành khác nhau, cần chốt ở OI-07. [src: Compose](../../docker-compose.yml), [src: nginx](../../deployment/nginx.conf), [src: entrypoint](../../deployment/api-entrypoint.sh), [src: local launcher](../../scripts/local/run-local.ps1).

## 2.4 Công nghệ và phiên bản khai báo

| Thành phần | Manifest | Phiên bản / ràng buộc |
|---|---|---|
| .NET SDK | [global.json](../../global.json) | 10.0.402; rollForward latestFeature |
| ASP.NET Core | [csproj](../../src/HotelOps.Api/HotelOps.Api.csproj) | net10.0, nullable enabled |
| EF Core SQL Server / Design; ASP.NET OpenAPI | csproj trên | 10.0.8 |
| Microsoft.OpenApi / PDFsharp / Cryptography.Pkcs | csproj trên | 2.7.5 / 6.2.4 / 9.0.21 |
| SQL Server image | [Compose](../../docker-compose.yml) | SQL Server 2022 tag trong Compose; không pin engine build bằng số trong SDS |
| React / React DOM | [package.json](../../frontend/package.json) | ^19.0.0 |
| TypeScript / Vite | manifest web | ~5.7.2 / ^6.4.6 |
| SignalR / Playwright test | manifest web | ^10.0.11 / ^1.63.0 |
| React Router / Three.js | manifest web | ^7.0.0 / 0.181.2; dependency không chứng minh Compact dùng router hay cảnh 3D |

Đây là constraints manifest, không phải versions thực tế đang cài. [Lockfile](../../frontend/package-lock.json) là owner các bản resolve; không suy version của môi trường đích từ manifest.

## 2.5 Quyết định quan sát được và lý do có bằng chứng

| Quyết định | Bằng chứng / ý nghĩa | Giới hạn lý do |
|---|---|---|
| Giữ một API project | Solution + quy tắc repo; services trong Compact | Không suy ADR chọn microservice hay hiệu năng so sánh |
| Một engine công việc, các service chuyên biệt | WorkService partials, WorkRules | Giảm lặp trạng thái là nhận xét thiết kế; luật nghiệp vụ vẫn khác theo kind |
| Guard ở app và SQL | Atomic, rowversion, CHECK/FK/trigger | Bảo vệ invariant nhiều bảng; chưa có benchmark chi phí Serializable |
| Controller cũ không được đăng ký | CompactControllersOnly | Chống nhầm surface hiện tại với lịch sử; chưa xóa legacy source |
| Database First và startup gate | DbContext + SchemaGate + renderer | Không có EF migrations tự chạy lúc startup |
| Browser token và API cùng version path | api.ts + host | Opaque session, không phải JWT; không suy thiết kế SSO |

