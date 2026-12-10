# 9. Triển khai và vận hành

[Mục lục SDS](../SDS_HotelOps.md). Tài liệu mô tả đường chạy có trong repo; các lệnh dưới chưa được thực thi trong tác vụ docs.

## 9.1 Docker và môi trường

API image build từ [Dockerfile API](../../src/HotelOps.Api/Dockerfile); frontend image build từ [Dockerfile frontend](../../frontend/Dockerfile), phục vụ static qua Nginx. Compose có db/api/frontend, SQL 2022-latest (edition mặc định Express), API8080, frontend80/443; chỉ proxy publish port. DB volume và evidence volume tồn tại độc lập container. API phụ thuộc DB healthy nhưng health không thay SchemaGate.

Environment mẫu Production bật AutoEndShiftsEnabled, tắt WorkerEnabled; tên cờ AutoEnd không cho phép kết luận HK WORKING tự kết ca. AllowedHosts/trusted proxy/IP mạng trong Compose là cấu hình mẫu tại snapshot, không phải thông tin xác minh hạ tầng hiện tại. [src: Compose](../../docker-compose.yml), [nginx](../../deployment/nginx.conf), [entrypoint](../../deployment/api-entrypoint.sh).

## 9.2 CI/CD và trạng thái thực

CI khai báo push trên feature/project2-role-alignment-20261123, develop, main; pull_request và workflow_dispatch; paths-ignore docs/plans. build-test restore/build/test .NET, npm ci/build/test:compact:ci, deployment Node tests, bash syntax/ShellCheck. docker-smoke phụ thuộc build-test, chạy isolated SQL/API/TLS frontend. Deploy phụ thuộc cả hai và gate DEPLOY_ENABLED + event push + đúng feature branch, **không phải mọi push main tự deploy**.

Workflow deploy riêng dùng OIDC/IAM, ECR immutable commit SHA, SSM/scripts và health verification; các giá trị env/secret/target thực tế chưa đọc. [src: ci.yml](../../.github/workflows/ci.yml), [deploy.yml](../../.github/workflows/deploy.yml), [ci-smoke.sh](../../deployment/ci-smoke.sh), [deploy.sh](../../deployment/deploy.sh), [aws-dispatch.sh](../../deployment/aws-dispatch.sh).

Ảnh người dùng cung cấp trong phiên cho commit `189630a` hiển thị build-test failing, deploy/docker-smoke skipped. Trong khi viết SDS, main tiến tới `ef653aa`: CI thêm `npx playwright install --with-deps chromium`, test compact-request-config chuyển từ đường dẫn Edge riêng Windows sang Playwright Chromium. Đã đọc diff hai file và xác nhận local/remote main cùng commit mới; chưa kiểm run CI mới nên không tuyên bố lỗi đã hết. Gh không có trong môi trường. Tác vụ SDS không sửa workflow hoặc push commit này.

## 9.3 Migration, backup, restore và rollback

| Thao tác | Đường thực thi / điều kiện |
|---|---|
| Render migration | [render-migration.mjs](../../deployment/render-migration.mjs): target Compact rõ, schema-only chỉ isolated TEST, mode p0 khác baseline |
| Apply schema | [migrate-database.sh](../../deployment/migrate-database.sh): target/baseline/lock, API stopped, backup, reviewed digest ngoài TEST |
| Init/package DB | [init-database.sh](../../deployment/init-database.sh), [database-package.mjs](../../deployment/database-package.mjs): kiểm package/target; không tự dùng backup đính kèm cho môi trường bất kỳ |
| Provision app login | [provision-app-login.sh](../../deployment/provision-app-login.sh): tách credential/runtime app theo script; không chép secret vào doc |
| Backup | [backup-database.sh](../../deployment/backup-database.sh): COPY_ONLY,CHECKSUM; RESTORE VERIFYONLY; copy private file + SHA256; S3 tùy chọn SSE AES256 |
| Rollback release | [rollback.sh](../../deployment/rollback.sh): previous verified root/SHA, marker 3.0.0 phải tương thích, gọi deploy release trước |
| Health | [healthcheck.sh](../../deployment/healthcheck.sh), [CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs): check HTTP/schema marker theo script, không đủ nghiệm thu nghiệp vụ |

Backup script không định nghĩa lịch, retention hoặc chứng minh đã phục hồi thành công. VERIFYONLY không phải restore drill. Rollback release không tự rollback mọi thay đổi dữ liệu hoặc restore DB. Trước khi đổi schema/data phải backup và có target/authorization cụ thể; tác vụ này không chạy các thao tác đó. Đồng bộ backup DB và evidence/Data Protection keys cần quyết định vận hành, chưa có bằng chứng snapshot nhất quán cả ba.

## 9.4 Chạy local theo đường có sẵn

Điều kiện: SDK phù hợp global.json, Node/npm theo manifest/CI, SQL Server có schema Compact đạt gate, cấu hình connection qua User Secrets hoặc env riêng. Không thể chỉ chạy dotnet với database legacy rồi mong Compact tự migrate.

Các lệnh kiểm/build tại repo root:

```powershell
dotnet restore HotelOps.slnx
dotnet build HotelOps.slnx
dotnet test HotelOps.slnx
```

Tại thư mục frontend:

```powershell
npm ci
npm run build
npm run test:compact:ci
```

Đường launcher hiện hữu quản lý PID/port và publish directory; tham số mặc định có tên database đích cụ thể, phải đọc cấu hình target trước khi Start:

```powershell
powershell -File scripts/local/run-local.ps1 -Action Status -Environment Development
powershell -File scripts/local/run-local.ps1 -Action Start -Environment Development
powershell -File scripts/local/run-local.ps1 -Action Stop -Environment Development
```

Development dùng API5081 + Vite5173 trong launcher; Production local HTTPS5080. Vite config riêng có proxy mặc định khác và launcher override theo env; không trộn hai đường cấu hình. Local Release có thể host SPA trong API. Không đổi port để né một process cũ mà chưa xác định chủ sở hữu. [src: launcher](../../scripts/local/run-local.ps1), [Vite](../../frontend/vite.config.ts), [hướng dẫn local](../deployment/local-development-production.md).

## 9.5 Quan sát và xử lý lỗi vận hành

ILogger/error traceId, worker log và audit/event là các nguồn khác nhau. Dùng traceId của response để đối chiếu log vận hành, dùng entity/operation key để điều tra workflow. SchemaGate fail cần đối chiếu đúng DB/chain/marker, không chỉnh hằng count để bỏ gate. 409 deadlock cần kiểm retry semantics của command; stale version phải tải dữ liệu mới và kiểm lại ý định thao tác.

Chưa có bằng chứng dashboard giám sát tập trung, alert SLA, log retention hay HA/failover. /health trả giá trị hằng sau startup gate, không định kỳ chứng thực mọi constraint/triggers còn enabled. [src: ErrorMiddleware](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [SchemaGate](../../src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs), [workers](backend.md#36-workers).

