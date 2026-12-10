# Development và Production chạy local

> Nâng cấp phân ca/điều phối 06/12/2026: Development đã áp dụng [delta housekeeping](../database/housekeeping-dispatch.md) trên chính nguồn FinalDB sau backup và kiểm thử clone. Schema vẫn V3/57 bảng, có thêm marker `HotelOpsHousekeepingDispatch=1.0.0`; catalog hiện tại là 237 FK,119 CHECK,44 trigger. Đối chiếu trước/sau giữ nguyên số dòng và giá trị các cột gốc của cả 57 bảng. Lịch cũ thiếu tầng giữ NULL; cần lập lịch mới có cặp tầng để giao phòng mới. Xem [summary và kiểm chứng](../../plans/reports/summary-261206-housekeeping-dispatch.md). Production không thay đổi và không được chạy binary mới này trước khi nâng cấp được phê duyệt. Dùng lệnh Debug Development bên dưới; các số đếm 41 trigger/117 check/234 FK ở ghi chú restore là trạng thái trước delta.

> Cập nhật 06/12/2026: Code local đã fast-forward tới `origin/main` (`ca94944d`). Database Development `localhost / HotelOpsCompactWorkdayTestLocalDev_20261126` đã được thay toàn bộ bằng file người dùng cung cấp `FinalDB.sql`, sau backup COPY_ONLY/CHECKSUM và VERIFYONLY. DBCC và SchemaGate V3 đạt: 57 bảng, 7 view, 41 trigger, 117 check, 234 FK; 15 tài sản, 30 vật tư active, tổng tồn 9560. Tài khoản và dữ liệu hiện tại lấy từ file mới; dữ liệu Development cũ nằm trong backup. User Secrets không đổi. `HotelOpsCompactDB` và runtime Production local không được thay trong lượt này. Các số liệu và lệnh dùng binary Release cũ bên dưới là lịch sử; không dùng binary V2 với database Development V3.

Lượt này đã build bản Debug mới và kiểm tra API rồi dừng. Để chạy Development bằng đúng code vừa cập nhật (frontend Vite tại 5173, API tại 5081), dùng:

```powershell
dotnet build HotelOps.slnx
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local/run-local.ps1 -Action Start -Environment Development -DevelopmentPublishDirectory src/HotelOps.Api/bin/Debug/net10.0
```

Xem [báo cáo thay database V3 và vị trí backup](../../plans/reports/database-261206-1950-main-db-refresh.md). Snapshot chứa dữ liệu được giữ ngoài Git; không đưa `FinalDB.sql`, backup hoặc credential vào repository.


> Cập nhật ngày 30/11/2026: Người dùng đã chọn tạo lại `HotelOpsCompactDB` từ toàn bộ `HotelOpsCompactWorkdayTestLocalDev_20261126`. Backup/restore, DBCC CHECKDB, đối chiếu dữ liệu và ảnh minh chứng đạt. Development và Production local đều đang chạy, health và browser smoke đạt. Xem [báo cáo khôi phục Production](../../plans/reports/deployment-261130-0916-local-production-restore.md). Các mô tả dữ liệu và số liệu kiểm thử ngày 25–26/11 bên dưới là lịch sử.

Lượt khôi phục ban đầu dùng launcher cục bộ `artifacts/local-runtime/run-verified-local.ps1`. Launcher chung `scripts/local/run-local.ps1` đã được sửa ngày 30/11: mặc định Development là `HotelOpsCompactWorkdayTestLocalDev_20261126`, bỏ bảng SSMS `dbo.sysdiagrams` khỏi bộ đếm 57 bảng nghiệp vụ, đồng nhất với SchemaGate. Dùng các lệnh Start/Stop/Status bên dưới; có thể truyền `-DevelopmentDatabase` để chọn DB local khác phù hợp với guard của script. Connection string vẫn lấy từ .NET User Secrets, không ghi credential vào repo.

> Cập nhật26/11/2026: Đã được Owner cho phép và đã áp dụng Note25_11 vào HotelOpsCompactDB cùng Production local https://localhost:5080. Backup CHECKSUM/VERIFYONLY, healthcheck và browser smoke đã đạt. Chi tiết: docs/changes/note-25-11/05_PRODUCTION_DEPLOYMENT.md. Các dòng chưa triển khai bên dưới là trạng thái lịch sử trước cập nhật này.


Ngày 25/11/2026, Owner xác nhận cả hai môi trường chạy trên máy local. Giữ nhánh `feature/project2-role-alignment-20261123`; tên môi trường không phải yêu cầu đổi Git branch. Không triển khai EC2.

| Môi trường | Web | API | Database riêng |
|---|---|---|---|
| Development | http://127.0.0.1:5173 | http://127.0.0.1:5081 | HotelOpsCompactWorkdayTestLocalDev_20261126 |
| Production local | https://localhost:5080 | Cùng origin | HotelOpsCompactDB |

Development dùng Vite cho frontend và API có `ASPNETCORE_ENVIRONMENT=Development`. Production chạy binary Release, `ASPNETCORE_ENVIRONMENT=Production`, phục vụ frontend đã build từ `wwwroot` bằng Kestrel HTTPS. Không dùng Vite preview làm Production. Cả hai API đang dùng cùng bản Release đã kiểm thử; môi trường Development vẫn cung cấp OpenAPI và frontend hot reload. Sửa C# cần build/publish và khởi động lại.

## Dữ liệu và worker

Development giữ database thử nghiệm riêng, được restore từ `HotelOpsCompactWorkdayTestV22611250010`; dữ liệu của Development không đồng bộ sang Production. Production dùng `HotelOpsCompactDB` theo quyết định Owner ngày25/11. Trước chuyển đổi, đã backup COPY_ONLY/CHECKSUM và VERIFYONLY, diễn tập cleanup/nâng cấp trên clone mới; không restore ghi đè database chính.

Database chính được nâng cấp49 lên57 bảng và khôi phục10 Maintenance Staff bằng provenance. Chỉ xóa196 chứng từ được xác nhận test (194 fixture và MR440/ISSUE441), giữ57 tài khoản,15 danh mục vật tư,5 chứng từ còn lại và32 công việc. Bản ghi bị xóa có archive trong audit; không tạo200 tài sản ấm từ tồn test đã xóa. Username/password hash được giữ; session của vai trò phục hồi có thể bị thu hồi theo migration. Không tự nhận các chứng từ còn lại là hàng đã kiểm kê thực tế.

Worker vận hành, cảnh báo/quá hạn và tự kết ca đều bật trên database tương ứng của từng môi trường. Email thật và external AI vẫn tắt theo quyết định Owner; fallback thống kê vẫn có. Không coi chức năng gửi email/AI provider bên ngoài đã hoạt động. Hai thư mục Data Protection keys nằm trong `artifacts/local-runtime`; hiện runtime có cảnh báo chưa cấu hình XML key encryption. Không đưa key/log/private settings lên Git hoặc dùng cấu hình local này thay cấu hình bảo mật phát hành công khai.

## Khởi động, xem trạng thái và dừng

Chạy tại gốc repository, bằng tài khoản Windows đã cấu hình .NET User Secrets và có quyền SQL Server:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local/run-local.ps1 -Action Status
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local/run-local.ps1 -Action Start
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local/run-local.ps1 -Action Stop
```

Thêm `-Environment Development` hoặc `-Environment Production` để chọn riêng. Không chạy Start khi môi trường đã chạy: script từ chối cổng đang được dùng. Stop chỉ dừng PID có thời gian tạo khớp metadata của launcher, không dừng server khác. Tiến trình chạy nền, log và metadata ở `artifacts/local-runtime/`; connection string chỉ được truyền qua environment của process, không ghi vào metadata.

## Build lại sau khi sửa source

Từ Note 25_11, Development dùng `.artifacts/runtime-development/api`, tách khỏi `.artifacts/runtime-production/api`. Có thể publish và khởi động lại riêng Development mà không ghi đè DLL của Production đang chạy:

```powershell
dotnet publish src/HotelOps.Api/HotelOps.Api.csproj -c Release -o .artifacts/runtime-development/api
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local/run-local.ps1 -Action Stop -Environment Development
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local/run-local.ps1 -Action Start -Environment Development
```

Database Development đã áp dụng `note-25-11-refill-om.sql` sau backup CHECKSUM/VERIFYONLY. Production `HotelOpsCompactDB` chưa áp dụng patch này; không chạy release mới lên Production trước khi backup và áp dụng patch tương ứng.

Dừng hai môi trường trước khi ghi đè thư mục publish. Không chạy lại bước restore/khởi tạo session khi chỉ cập nhật code.

```powershell
dotnet build HotelOps.slnx -c Release
dotnet test HotelOps.slnx -c Release --no-build --no-restore
dotnet publish src/HotelOps.Api/HotelOps.Api.csproj -c Release --no-build --no-restore -o .artifacts/runtime-production/api
npm --prefix frontend run build
Push-Location frontend
npm exec -- vite build --outDir ../.artifacts/runtime-production/api/wwwroot
Pop-Location
dotnet dev-certs https --check --trust
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local/run-local.ps1 -Action Start
```

Nếu chưa có certificate đáng tin cậy, chạy `dotnet dev-certs https --trust` bằng cùng tài khoản chạy ứng dụng. Dùng `https://localhost:5080`, không thay localhost bằng IP khi kiểm TLS. Không tắt kiểm tra certificate để che lỗi.

## Kiểm chứng đã chạy

- Release build:0 warning,0 error. Một lần publish trước đó retry file font bị khóa đã hoàn thành; lần publish cuối không còn warning đó.
- Automated tests của bản Release hiện tại:158 PASS,0 FAIL,3 SKIP. Không tính các test tích hợp bị bỏ qua là đạt; lượt chuyển database không sửa C# và không chạy lại suite.
- Frontend:build PASS; hai cảnh báo PURE annotation từ SignalR. Vite báo output nằm ngoài frontend và không tự xóa thư mục; đây là đích publish đã chỉ định.
- Hai `/health` trả200, schema3.0.0/57 bảng sau khi SchemaGate kiểm database thực.
- Edge kiểm cả hai URL với `ignoreHTTPSErrors=false`:login/Username/toggle, popup recovery mobile, không tràn ngang; API chưa đăng nhập401, API không tồn tại404, realtime chưa đăng nhập401.
- Production kiểm thêm asset JS200 đúng MIME, HEAD login, missing file404, POST không phải API404 và OpenAPI404. Không trả SPA HTML thay lỗi API.
- Không đăng nhập bằng mật khẩu người dùng thật hoặc gửi yêu cầu reset trong smoke này. Password-preservation được kiểm bằng SQL, không xuất hash.

Bằng chứng: [browser smoke](../../artifacts/local-runtime/browser-smoke.json), [official database verification](../../artifacts/official-v2-upgrade/HotelOpsCompactDB-verification.json), [ảnh Production](../../artifacts/local-runtime/production-login.png). Chạy lại smoke bằng `node scripts/local/verify-local-runtime.mjs`; kiểm tra database chính bằng `powershell -File scripts/local/verify-official-database.ps1`. Script `verify-runtime-databases.ps1` cũ chỉ kiểm hai clone ban đầu; không dùng `-InitializeSessions` trên môi trường đang phục vụ người dùng.

Files mới: `scripts/local/run-local.ps1`, `scripts/local/verify-runtime-databases.ps1`, `scripts/local/verify-local-runtime.mjs`. File sản phẩm sửa: `src/HotelOps.Api/Compact/CompactHost.cs` thêm static files/SPA fallback khi có frontend; giữ nguyên chế độ API-only khi không có index.html.

## Khởi tạo lại Development ngày 29/11/2026

Runtime Development thực tế dùng `HotelOpsCompactWorkdayTestLocalDev_20261126`. Theo yêu cầu người dùng, đã reset nghiệp vụ và tồn kho, giữ tài khoản/danh mục/cấu hình. Sau đó khởi tạo 96 phòng READY không thêm log nghiệp vụ bằng cột nullable `rooms.baseline_ready_turnover_no` và điều kiện tương ứng trong `v_room_readiness`. Dấu khởi tạo chỉ có hiệu lực cho turnover hiện tại; trả phòng vẫn làm phòng cần vệ sinh. Đây là thay đổi database local, không phải migration đã triển khai Production; mã ứng dụng và EF entities không đổi.

Bằng chứng, backup và kiểm chứng: [reset nghiệp vụ](../../plans/reports/database-261129-2302-reset-development-history.md), [khởi tạo phòng không ghi log](../../plans/reports/database-261129-2311-ready-rooms-no-log.md). Không chạy lại script khởi tạo sau khi đã có nghiệp vụ mới.
