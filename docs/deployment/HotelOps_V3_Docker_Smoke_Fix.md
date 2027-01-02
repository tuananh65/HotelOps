# HotelOps V3 — missing deployment contract audit and fix

Ngày: 05/12/2026. HEAD giữ nguyên `f024cf69792e5b33c9367e104379fe239d13678a`, nhánh `main`. Đây là sửa tương thích deployment; không phải vòng phát triển nghiệp vụ mới. Không commit, stage, push, reset, xóa file, đổi nhánh hoặc ghi vào HotelOpsCompact.

Đã lấy full log [job docker-smoke bị lỗi](https://github.com/tuananh65/HotelOps/actions/runs/47504764338/job/145627179617) bằng GitHub API với credential GitHub đã có, chỉ dùng trong bộ nhớ. Log gốc lưu local, không đưa token hoặc toàn bộ log vào repository. Lần gọi không xác thực trả 403; lần có credential tải thành công.

## Exception và nguyên nhân đã kiểm chứng

Log dòng 730–736 (09:39:36 UTC):

```text
Unhandled exception. System.InvalidOperationException: Compact V3 manual receipt schema required; HTTP listener was not started. No schema changes were attempted.
at HotelOps.Api.Compact.Infrastructure.SchemaGate.Validate(...) :line 26
at HotelOps.Api.Compact.CompactHost.RunAsync(...) :line 80
at HotelOps.Api.Compact.CompactHost.RunAsync(...) :line 86
```

SQL Server đã Healthy (dòng 641, 695). Bootstrap báo APPLIED với **57 bảng / 116 checks / 38 triggers** (dòng 683) rồi báo Database ready dựa vào marker 3.0.0. API bị SchemaGate chặn; frontend trả 502 do upstream không mở listener. Curl SSL_ERROR_SYSCALL ở lần gọi đầu và cleanup không phải exception gốc của API. Không có bằng chứng cần sửa connection/password/readiness SQL hoặc nới health check.

Đường chạy thực: `.github/workflows/ci.yml` → `bash deployment/ci-smoke.sh` → `init-database.sh --schema-only` → `render-migration.mjs schema-only HotelOpsCompactCiTest` → base/P0/V2 scripts → API. Trước sửa, danh sách dừng tại `v2-reusable-shift-configuration.sql`; không đọc bất kỳ SQL nào trong `docs/verification/hotelops-v3`. Marker 3.0.0 cũng có ở V2, không chứng minh contract V3.

Đã tái hiện trên SQL Server 2022 local bằng **chính bundle render trước sửa**, trong database mới `HotelOpsCompactDockerSmokeTest20261205`. Metadata đúng 38/116, configuration_id NOT NULL, thiếu manual receipt trigger. API Release/Production ném cùng exception. Không dùng live hoặc private snapshot để bootstrap.

| Đối tượng | Bootstrap trước sửa | Contract sau sửa / accepted V3 |
|---|---|---|
| staff_supply_balances.configuration_id | bigint NOT NULL | bigint NULL |
| UX_supply_ledger_stock_once | document_line_id | document_line_id, operation_key; unique filtered |
| UX_supply_document_return | allocation_id, warehouse_id | allocation_id, warehouse_id, operation_key; unique filtered RETURN |
| CK_supply_balance_nonnegative | Bắt cấu hình/initial target dương | Cho holding nhận thực tế không có config; giữ cumulative/nonnegative/reclassification |
| CK_batchentry_source | WAREHOUSE / STAFF_USE | Thêm STAFF_RECEIPT có ledger, quantity dương |
| CK_supply_ledger_kind | USE cần reservation | USE theo work; giữ provenance các loại khác |
| TR_supply_balance_scope / TR_supply_stock_provenance | V2 | Đúng hai trigger đã duyệt cho nullable config, partial return và receipt reconciliation |
| TR_supply_manual_receipt | Không có | Đúng trigger V3 kiểm owner/branch/work/over-receipt/legacy credit |
| tr_warehouse_v2_authority / tr_warehouse_v2_movement | Thiếu cả hai | Khôi phục vào bootstrap đúng định nghĩa accepted V2; Storekeeper/approved source/no oversell |
| CK_warehouse_v2_approved_quantity | Thiếu | approved_qty không vượt requested_qty |
| Counts | 57 tables / 234 FK / 116 checks / 38 triggers | 57 / 234 / 117 / 41, trusted/enabled |

Hai warehouse triggers và check cuối **đã thuộc baseline được chấp thuận**, không phải logic mới. Lấy riêng metadata từ baseline test ...4102 và final V3 ...4103, đối chiếu source DDL; không xuất operational rows, credential/session hoặc private snapshot. Các định nghĩa được nhúng vào patch dưới dạng schema thuần.

OM write-off đã có trong source commit: `CanDecideWriteOff` kiểm OPERATION_MANAGER đang hiệu lực, branch/account/session/membership; quyết định không đòi ROOM_SUPPLY_CONFIG. Không thiếu permission migration, không thêm REUSABLE_WRITE_OFF_APPROVE hoặc grant. Storekeeper physical confirmation giữ nguyên.

## Sửa đổi bắt buộc và cách chạy

Tick **đúng bốn file sau** cho commit sửa Docker; đây là MUST_COMMIT:

1. `database/patches/20261205_compact_v3_manual_materials.sql` — **mới**. Bốn mutation batches giữ nguyên contract Round02, bổ sung prerequisite warehouse còn thiếu. Guard exact database qua tham số, SQL Server 2022+, kiểm actual column/index/filter/check/trigger definitions, từ chối partial/drift/untrusted state. TRY/CATCH, XACT_ABORT, transaction, app lock; post-check lại definitions; V3 đúng trả ALREADY_PRESENT, không replay DDL. Chỉ so định nghĩa object portable; không dựa vào server máy cá nhân, row IDs, hash dữ liệu hay fingerprint của database local.
2. `deployment/render-migration.mjs` — **sửa**. Schema-only nối patch sau toàn bộ V2 trước API startup. Thêm mode v3 chỉ render incremental patch; không replay foundation/seed. Đọc file chính thức trực tiếp, không cần docs/evidence trên checkout CI.
3. `deployment/migrate-database.sh` — **sửa**. Hỗ trợ --v3; giữ stop-writers, deployment lock, backup, review digest cho non-Test target và sqlcmd fail-fast. Không tự gọi migration từ deploy.sh hoặc tự nâng cấp live.
4. `deployment/tests/migration.test.mjs` — **sửa**. Regression thứ tự bootstrap, tham số target, transaction/drift/no-op protections, không replay seed; pin nội dung bốn mutation batches đã duyệt để phát hiện sửa contract ngoài ý muốn. Không phụ thuộc docs chưa commit.

Không thay source backend/frontend, SchemaGate, workflow, compose, Dockerfiles, healthcheck hoặc dependency. Không thêm business table/column, catalog item, user, grant hay demo assets. CI schema-only vẫn **không seed operational catalog/users**: 0 items ở database CI trống là chủ ý sẵn có, không thay requirement 5 nhóm/30 items của demo đã được chấp thuận. Patch đã kiểm trên baseline có dữ liệu và giữ nguyên 5/30, stock 9560, 6 assets.

Lệnh CI đầy đủ giữ nguyên:

```bash
bash deployment/ci-smoke.sh
```

Chỉ chạy trên ephemeral GitHub-hosted runner như guard hiện có. Máy local không có Docker CLI/daemon, WSL không có distro chạy được; gọi đúng lệnh trên bằng Git Bash bị guard từ chối. **Không giả GITHUB_ACTIONS/RUNNER_ENVIRONMENT để vượt guard**, không khẳng định full Docker/HTTPS/restore PASS local.

Lệnh render incremental cho môi trường đã có V2 (tên ví dụ là test; review trước khi thực thi):

```bash
node deployment/render-migration.mjs v3 HotelOpsCompactCiTest > /tmp/hotelops-v3.sql
# Khi ENV_FILE trỏ hạ tầng cô lập phù hợp, API đã dừng:
ENV_FILE=/path/to/private-test.env bash deployment/migrate-database.sh --v3
```

Với target non-Test, wrapper vẫn yêu cầu `--apply-reviewed <digest>` sau rehearsal/backup. Không chạy lệnh này vào HotelOpsCompact trong phiên sửa lỗi. Restore một backup V2 cũ vẫn cần migration có review trước khi mở API; restore backup do smoke mới tạo chứa sẵn V3. Không dùng Q2/Q3 có guard KienPC trong CI.

Commit message đề xuất:

```text
fix(deploy): align Docker smoke database initialization with V3 contract
```

## Kiểm chứng thực tế và giới hạn

| Kiểm tra | Kết quả |
|---|---|
| Full GitHub log | Đã lấy; exception SchemaGate và counts bootstrap như trên. Run cũ vẫn FAIL, chưa có run mới |
| Before-fix SQL/API reproduction | PASS tái hiện cùng exception; SQL instance có sẵn, không tuyên bố đã khởi động container SQL |
| Incremental trên clone CI ...1205 | APPLIED; lặp ALREADY_PRESENT |
| Full schema-only mới trên ...120502 | PASS; 57 tables / 234 FK / 117 checks / 41 triggers; không guard disabled/untrusted; không operational items/stock |
| Controlled failure ...120503 | PASS; lỗi 51999 sau DDL/post-check, rollback schema/data hash về trước |
| Drift / partial / wrong target ...120503 | PASS; lần lượt 51984 / 51982 / 51980; không partial mutation, transaction count 0 |
| Baseline V2 ...5110 có dữ liệu | PASS trong outer transaction: apply → repeat giữ mọi business-row hash, 5 groups/30 items/9560 stock/6 assets; rollback outer phục hồi schema V2 để giữ evidence cũ |
| API Production trên clone upgraded và fresh | PASS cả hai: SchemaGate + compile mappings, /health=200 schema 3.0.0 tables57; bearer token giả /auth/me=401; host test đã dừng |
| Trusted HTTPS frontend/container backup-restore | NOT_RUN local; Docker không có. Request API local chỉ mô phỏng header từ trusted loopback proxy, không phải test TLS |
| dotnet restore HotelOps.slnx | PASS |
| dotnet build HotelOps.slnx -c Release --no-restore | PASS, 0 warning / 0 error |
| dotnet test HotelOps.slnx -c Release --no-build --logger 'console;verbosity=normal' | PASS: 335 pass / 94 skip / 0 fail; không bật các biến SQL integration nên không gộp skip thành pass |
| npm run build (frontend) | PASS ngoài sandbox; giữ 2 cảnh báo annotation SignalR |
| npm run test:compact:ci (frontend) | PASS: 47 pass / 0 fail / 0 skip, đúng subset CI hiện tại |
| node --test deployment/tests/*.test.mjs | PASS: 9 pass / 0 fail |
| bash -n deployment/*.sh (vòng lặp như CI) | PASS; ShellCheck chưa cài local, không tuyên bố đã chạy |
| git diff --check | PASS |

Hai lượt frontend đầu bị sandbox Access denied/esbuild resolution, giữ log lỗi; chạy lại ngoài sandbox thành công, không sửa source/dependency để làm xanh. Các lần lỗi shell quoting khi tạo helper được sửa trong temp; không thay application logic. SQL test script local chỉ lấy metadata/hash hoặc thao tác các target test nêu trên. Không tạo thêm file full snapshot, không drop clone cũ.

Lệnh SQL tái hiện đã chạy bằng Windows Integrated Auth, target test cố định:

```powershell
node deployment/render-migration.mjs schema-only HotelOpsCompactDockerSmokeTest2026120502 |
  Set-Content "$env:TEMP\hotelops-docker-smoke-fix\fresh-v3.sql" -Encoding UTF8
# CREATE DATABASE chỉ khi tên test chưa tồn tại, đã thực hiện riêng với guard DB_ID.
sqlcmd -S '.\SQL2022' -E -C -b -f 65001 -d HotelOpsCompactDockerSmokeTest2026120502 `
  -i "$env:TEMP\hotelops-docker-smoke-fix\fresh-v3.sql"
node deployment/render-migration.mjs v3 HotelOpsCompactDockerSmokeTest20261205 |
  Set-Content "$env:TEMP\hotelops-docker-smoke-fix\v3-upgrade.sql" -Encoding UTF8
sqlcmd -S '.\SQL2022' -E -C -b -f 65001 -d HotelOpsCompactDockerSmokeTest20261205 `
  -i "$env:TEMP\hotelops-docker-smoke-fix\v3-upgrade.sql"
```

Evidence local: `%TEMP%\hotelops-docker-smoke-fix\`: failed-job.log, before-schema.sql/before-install.log, api-before.log, fresh-v3.log, v3-upgrade.log, v3-repeat.log, sql-validation.json, api-smoke.json, api-fresh-smoke.json, backend-test.log, frontend-build-verified.log, frontend-ci-verified.log, uncommitted-audit-final.json. Các fingerprint trong evidence chỉ phục vụ đối chiếu test trước–sau, **không nằm trong guard deployment**. Không commit cả thư mục temp.

`D:\FinalDbV3.sql` không tồn tại tại đường dẫn đọc được trong phiên này, kể cả ngoài sandbox; không sửa/tạo lại file và không khẳng định đã kiểm lại SHA-256 hiện tại. Accepted SHA-256 vẫn là giá trị lịch sử ghi trong HotelOps_V3_Summary.md. Không kết nối hay mutation database live; mọi source hash backend/frontend được kiểm giữ nguyên.

## Phân loại đủ 171 file ban đầu

Đã đọc nội dung text của 160 file SQL/JS/JSON/TRX, phân tích format/operations/dependencies; 11 file ảnh/binary kiểm chữ ký, kích thước và đường tham chiếu (không cần đánh giá hình ảnh để xác định dependency). Số lượng theo định dạng: .png=6, .trx=58, .json=72, .sql=10, .mjs=20, runtime-binary=5. Không file production .cs/.tsx/config/fixture CI nào nằm trong danh sách 171 này. Tìm tham chiếu actual path bằng git grep trên src/frontend/tests/deployment/scripts/.github trả **0**; các link trong summary là audit links, không phải bootstrap. Hai basename phổ biến preflight.sql/runtime.mjs xuất hiện ở module khác đã được đối chiếu đường dẫn, không coi đó là dependency vào Round03.

**Kết luận phân loại:** 1 MUST_COMMIT về **nội dung contract**, đã đưa sang patch chính thức; 7 OPTIONAL_COMMIT SQL audit; 163 DO_NOT_COMMIT artifact/fixture/runner local. Không cần tick bản docs của contract để CI chạy. Có thể giữ bản docs như tài liệu nguồn nếu muốn bảo toàn link lịch sử, nhưng không thay cho bốn file bắt buộc phía trên. Không xóa, stage hoặc chỉnh các file cũ; hash 171/171 giữ nguyên.

Báo cáo này `docs/deployment/HotelOps_V3_Docker_Smoke_Fix.md` là **OPTIONAL_COMMIT** để lưu diagnosis và checklist. Các JSON/TRX/screenshots sinh tự động vẫn để ngoài commit theo lựa chọn của người dùng. Không dùng nút select all.

Mã lý do: **C** = contract V3 bắt buộc được đưa vào patch chạy thật; **Q** = SQL audit/guard/read-only dùng tham chiếu, không được CI gọi; **D** = optional demo seed cô lập, không cần cho backend; **F** = fixture/clone script gắn target và IDs local, không thuộc bootstrap; **R** = local audit/report/browser runner, không phải test được CI gọi; **E** = generated result/history; **I** = screenshot hoặc runtime upload.

| File chưa commit ban đầu | Phân loại | Lý do |
|---|---|---|
| `.impeccable/review/cacao/home-1440.png` | DO_NOT_COMMIT | I |
| `.impeccable/review/cacao/home-390.png` | DO_NOT_COMMIT | I |
| `.impeccable/review/cacao/home-fixed-1440.png` | DO_NOT_COMMIT | I |
| `.impeccable/review/cacao/home-fixed-390.png` | DO_NOT_COMMIT | I |
| `.impeccable/review/cacao/room-directory-layout-1440.png` | DO_NOT_COMMIT | I |
| `.impeccable/review/cacao/room-directory-layout-390.png` | DO_NOT_COMMIT | I |
| `docs/verification/hotelops-v3/backend-final.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/baseline-audit.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/change-audit.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02-reusable-replacement.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02-start.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/acceptance-matrix-final.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/acceptance-matrix.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/audit-closure-second.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/backend-before-legacy-enablement.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/backend-completion-final.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/backend-final-solution.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/backend-holdings-final.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/change-audit-final.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/completion-report-validation.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/concurrency-clone.sql` | DO_NOT_COMMIT | F |
| `docs/verification/hotelops-v3/round02/concurrency-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/concurrency-http-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/concurrency-return-after-lock.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/concurrency-safety-final.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/contract-upgrade.sql` | MUST_COMMIT (nội dung → patch chính thức) | C |
| `docs/verification/hotelops-v3/round02/direct-bypass.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/execution-flow-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/execution-flow-second.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/execution-return-end-final.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/extra-concurrency.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/extra-expiry-integrity-final.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/extra-expiry-integrity-verified.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/extra-expiry-integrity.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/failed99-final-snapshot-generation.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/fill-summary.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round02/final-delivery-check.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/final-independent-audit-followup.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/final-independent-audit.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/final-snapshot-generation.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/final-snapshot-verification.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/frontend-regression-fix-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/frontend-regression-fix-syntax.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/generate-final-snapshot.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round02/http-isolated-smoke-result-after-audit.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/http-isolated-smoke-result-completion-final-current.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/http-isolated-smoke-result-completion-final.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/http-isolated-smoke-result-holdings-final.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/http-isolated-smoke-result-schema-fixed-real-browser-01.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/http-isolated-smoke-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/http-isolated-smoke.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round02/independent-final-review.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/independent-workuse-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/last-legacy-missing-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/last-legacy-missing-fourth.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/last-legacy-missing-second.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/last-legacy-missing-third.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/last-legacy-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/last-legacy-six-second.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/legacy-relevant-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/legacy31-final.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/maintenance-access-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/maintenance-access-second.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/maintenance-resumed-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/material-browser-before-refresh-fix-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/material-browser-first-actions-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/material-browser-fixture.sql` | DO_NOT_COMMIT | F |
| `docs/verification/hotelops-v3/round02/material-browser-inert-fill-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/material-browser-lifecycle-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/material-browser-lifecycle.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round02/material-browser-second-form-refresh-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/material-browser-setup-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-backend-full.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-backend-verified.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-delivery-check.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-focused.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-http-browser-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-http-browser-verified-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-http-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-http.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round02/om-writeoff-independent-review.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-reconciliation-browser-physical.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-reconciliation-browser-physical.sql` | OPTIONAL_COMMIT | Q |
| `docs/verification/hotelops-v3/round02/om-writeoff-reconciliation-browser-verified.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-reconciliation-browser.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-reconciliation.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-source-hashes.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-sql-results.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/om-writeoff-test-results.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/receipt-batch-integrity-final.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/receipt-batch-integrity.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/receipt-race-no-host.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/reconciliation-browser-final.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/reconciliation-browser-final.sql` | OPTIONAL_COMMIT | Q |
| `docs/verification/hotelops-v3/round02/reconciliation-final.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/reconciliation-final.sql` | OPTIONAL_COMMIT | Q |
| `docs/verification/hotelops-v3/round02/regression-auditor-frontend.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/regression-auditor-skipped31.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/remaining-regressions-evidence.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round02/remaining-regressions-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/remaining-regressions-fourth.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/remaining-regressions-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/remaining-regressions-second.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/remaining-regressions-third.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/reusable-holding-display.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/rework-material-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/rework-material-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/rework-material-retry.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/round02-generic-wrapper.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/round02-holdings-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/round02-holdings-second.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/round02-holdings-third.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/round02-integrated-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/round02-legacy-relevant-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/round02-writeoff-second.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/round02-writeoff-third.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/shift-filter-collision-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/snapshot-before-rework-generation.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/snapshot-before-rework-verification.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/source-audit.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round02/target-race-final.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/target-race-first.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round02/update-summary-om.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round02/verify-summary.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round02/writeoff-authority-result.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/backend-final-verified.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/backend-full.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/change-audit-final.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/closure-1796411613037.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/closure-http.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round03/consolidate.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round03/delivery-validation.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/demo-assets.sql` | OPTIONAL_COMMIT | D |
| `docs/verification/hotelops-v3/round03/final-integrity.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/final-integrity.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round03/final-results.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/finalize-report.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round03/historical-no-audit-approved.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/historical-no-audit-valid-unit.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/historical-no-audit.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/historical-original-v2.trx` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/lifecycle-1796410488253.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/lifecycle-1796410527579.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/lifecycle-1796410610898.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/lifecycle-1796410649817.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/lifecycle-1796410713064.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/lifecycle-checkpoint.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/lifecycle-http.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round03/maintenance-1796410875561.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/maintenance-1796410946338.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/maintenance-checkpoint.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/maintenance-http.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round03/materials.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round03/preflight.sql` | OPTIONAL_COMMIT | Q |
| `docs/verification/hotelops-v3/round03/reusable-auth-1796411350845.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/reusable-auth-1796411445717.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/reusable-auth-http.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round03/runtime-evidence/18509ae8b4c84f6f970edea62b45765e` | DO_NOT_COMMIT | I |
| `docs/verification/hotelops-v3/round03/runtime-evidence/9b823520b4d0436299bc6c1e11c47527` | DO_NOT_COMMIT | I |
| `docs/verification/hotelops-v3/round03/runtime-evidence/a4caf2a9f88645e1b67a29940afce6fb` | DO_NOT_COMMIT | I |
| `docs/verification/hotelops-v3/round03/runtime-evidence/dcad60645efd4b71ba8ee05604ff0747` | DO_NOT_COMMIT | I |
| `docs/verification/hotelops-v3/round03/runtime-evidence/efdc66535ff64611810e7416aa43f5b7` | DO_NOT_COMMIT | I |
| `docs/verification/hotelops-v3/round03/runtime.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round03/skip-review.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/snapshot-before-demo-guard.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/snapshot-compare.sql` | OPTIONAL_COMMIT | Q |
| `docs/verification/hotelops-v3/round03/snapshot-verification.json` | DO_NOT_COMMIT | E |
| `docs/verification/hotelops-v3/round03/source-audit.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/round03/upgrade-guard.sql` | OPTIONAL_COMMIT | Q |
| `docs/verification/hotelops-v3/round03/verify-delivery.mjs` | DO_NOT_COMMIT | R |
| `docs/verification/hotelops-v3/v3-sql.trx` | DO_NOT_COMMIT | E |

## Trạng thái bàn giao

```text
ROOT_EXCEPTION = InvalidOperationException: Compact V3 manual receipt schema required
ROOT_CAUSE = PUBLIC_BOOTSTRAP_STOPS_AT_OLD_V2_AND_OMITS_ACCEPTED_WAREHOUSE_GUARDS
MISSING_V3_DATABASE_CONTRACT = CONFIRMED_AND_INTEGRATED_IN_OFFICIAL_PATCH
MISSING_COMMITTED_SOURCE_FILES = NO_APPLICATION_SOURCE_MISSING; REQUIRED_SQL_LOGIC_WAS_NOT_EXECUTED
REQUIRED_NEW_FILES = database/patches/20261205_compact_v3_manual_materials.sql
REQUIRED_MODIFIED_FILES = deployment/render-migration.mjs; deployment/migrate-database.sh; deployment/tests/migration.test.mjs
DOCKER_SMOKE_LOCAL = BLOCKED_NO_DOCKER_AND_EPHEMERAL_RUNNER_GUARD; SQL_API_EQUIVALENTS_PASS
DATABASE_LIVE_CHANGED = NO
FINAL_DB_V3_CHANGED = NO; FILE_UNAVAILABLE_FOR_CURRENT_HASH_RECHECK
REMAINING_BLOCKERS = FULL_GITHUB_HOSTED_DOCKER_HTTPS_BACKUP_RESTORE_RERUN_AFTER_MANUAL_COMMIT_PUSH
```

Người dùng tick bốn file bắt buộc, tùy chọn thêm báo cáo này, tự commit/push rồi xem run mới. Chỉ khi docker-smoke mới thực sự PASS mới coi toàn bộ container/HTTPS/restore đã được xác nhận; không bật deploy bằng cách bỏ gate.
