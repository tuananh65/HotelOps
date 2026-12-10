# Rà soát data, Insight và deployment

Status: DONE_WITH_CONCERNS — audit tĩnh hoàn tất phần source được giao; đối chiếu output còn giới hạn ghi trong coverage. Không sửa source, schema, tài liệu gốc; không chạy SQL/deploy/commit/push.

## Phạm vi và bằng chứng

[data-coverage.csv](data-coverage.csv) có 181 đường dẫn và SHA256: 128 FULL_READ, 9 INHERITED_FULL_READ, 9 PARTIAL_READ, 2 METADATA_ONLY, 22 NOT_READ, 11 EXCLUDED_FIXTURE_EVIDENCE. FULL_READ nghĩa đã đọc source, không phải chứng minh mọi runtime path. Kế thừa file đã FULL_READ từ platform; main DbContext ghép phần đọc mới với đoạn auth 1179–1318 đã đọc trước. Đã đọc toàn bộ Compact/Data, Compact/Entities, 11 InsightService partials và schema/patch SQL được giao (trừ fixture/evidence), shell deployment và nginx. Không đọc backup/credential riêng tư.

## Findings

### DATA-S01 — Medium — BUG: số phòng cần dọn chứa phòng READY hợp lệ

`src/HotelOps.Api/Compact/Services/InsightService.Owner.cs:51–61`, OwnerOverview, tính ready từ readiness tại dòng 56 nhưng needCleaning tại dòng 59 nhận mọi `cleaning == null`. `scripts/database/compact-v2/p0-readiness.sql:19–24` cho phép baseline ADMIN_BASELINE_RESET không có cleaning/current pending work vẫn READY. Phòng trống, không reserved trong trường hợp này đồng thời tăng ready và needCleaning. Đây là phản ví dụ từ source, chưa khẳng định dữ liệu live đang gặp. Nên dùng readiness/current-work predicate thống nhất với Housekeeping để loại phòng baseline sẵn sàng khỏi needCleaning.

### DATA-S02 — Medium — BUG: báo cáo tồn kho phân loại khác dashboard

`InsightService.OwnerReports.cs:28–36`, OwnerReport nhánh stock, dòng 33 dùng BaseQty để chọn LOW/IN_STOCK. `InsightService.Owner.cs:85` và `InsightService.Inventory.cs:59,66` so sánh AvailableQty với MinimumQty. `InsightService.Inventory.cs:29–37` lấy Available qua `StockBatchAccounting.Available` (`StockBatchAccounting.cs:14–30`): loại lô không READY/hết hạn và trừ ReservedQuantity; reusable dùng vị trí READY. Với BaseQty=100, AvailableQty=0, MinimumQty=10, dashboard báo thiếu nhưng OwnerReport báo IN_STOCK. Tổng tồn BaseQty vẫn có giá trị kế toán; vấn đề là phân loại LOW không nhất quán. Nên thống nhất định nghĩa hoặc biểu thị rõ tổng tồn và tồn khả dụng. Chưa gọi API/live DB.

### DATA-S03 — Medium — OPERATIONAL_GAP: đường nâng cấp P0 chưa đủ cấu trúc V2

`deployment/migrate-database.sh:6–9` chỉ nhận --p0; `deployment/render-migration.mjs:14` với mode p0 chỉ chạy nhóm p0, không nhóm v2. `scripts/database/compact-v2/p0-finalize.sql:3–12` kiểm baseline 49 bảng/205 FK/97 CHECK/38 triggers rồi đặt version 3.0.0. `deployment/healthcheck.sh:8` yêu cầu 57 bảng. Version 3.0.0 riêng lẻ không chứng minh DB đủ V2; nâng cấp 2.1 bằng shell này chưa đưa DB tới cấu trúc host hiện tại. Không kết luận deployment đang hỏng: restore DB V2 sẵn có thể hợp lệ, và có installer PowerShell riêng chưa được semantic review trong phạm vi shell. Cần ghi rõ điều kiện restore/đường upgrade V2 đã được diễn tập; không tự thêm hoặc chạy migration. SDS database.md đã phân biệt hai mode, không gán đây là lỗi SDS.

### DATA-D01 — Low — DOCUMENT_MISMATCH: cardinality workflow/chứng từ

`docs/sds/database.md:159` vẽ `inventory_documents o|--o{ request_workflows : document_id`, cho phép nhiều workflow dùng một document. `scripts/database/compact-v2/p0-requests.sql:32` tạo UNIQUE filtered `UX_request_workflow_document` trên document_id khác NULL, nên một document gắn tối đa một workflow. Diagram cần thể hiện tối đa một ở phía workflow; nullable document vẫn giữ optional.

### DATA-D02 — Low — DOCUMENT_MISMATCH: keyword AS bị ghi thành kiểu dữ liệu

`docs/sds/database-stock.md:166` ghi SQL type base_qty là AS. `scripts/database/compact-v2/01_Schema.sql:453` khai báo computed `CONVERT(decimal(19,6),actual_qty*conversion_factor) PERSISTED`; `HotelOpsCompactDbContext.cs:606–609` ánh xạ computed column. Nên ghi decimal(19,6), computed persisted ở thuộc tính. Không suy ra nullable catalog live từ đây.

## Đối chiếu mô hình và phản chứng

Schema Compact tăng 37 bảng gốc + 3 workday + 6 supplies + 3 requests =49; invitation +1, batch/profile +4, reusable +3 =57. Report4 cleaned dòng 317/319 vẫn mô tả49 bảng/601 cột/205 FK/97 CHECK: tham chiếu PL-D01 trong platform-review, không đếm finding mới. ERD README và schema.json có40 bảng, là snapshot ghi ngày22/11; không coi một snapshot lịch sử được ghi nhãn rõ là dữ liệu giả. Chỉ không dùng nó như ERD hiện hành.

Đã xem kiểu long/bigint, DateOnly/date, nullable, rowversion và decimal; base inventory dùng19,6 (conversion19,8), các extension supply/lifecycle dùng18,4 theo DDL của chính chúng. View aggregate có precision38 tương ứng SUM. RequestWorkflow.work_id và SupplyStockDocument.document_id không identity, mapping ValueGeneratedNever; allocation.assignment_id UNIQUE. FK composite room/current work mang branch/room/turnover; không giả định mọi extension có FK composite. Trigger/service góp phần enforce scope và state.

Không ghi false positive RoomBlock unique: `HotelOpsCompactDbContext.Runtime.cs:15` override IsUnique(false). Không suy ra thiếu FK/CHECK ở DB từ việc EF metadata không khai báo. Không kết luận refill tạo status vi phạm: `RequestWorkflowService.Actions.cs:26–27` hiện tạo PENDING_STOREKEEPER/STOREKEEPER. Các script sửa dữ liệu one-off có target guard/transaction là ngoại lệ vận hành, không mặc nhiên là lỗi hard-code của runtime.

## Kiểm chứng và phần còn thiếu

Build C#: Not Run (audit không sửa C#). Test/API/live DB: Not Run. Không restore, apply SQL, shell deploy hay smoke có ghi dữ liệu. Node syntax của renderer được kiểm riêng và kết quả ghi bên dưới. Đối chiếu là static, chưa xác minh SQL catalog live/FK trusted state, race/transaction bằng workload thực hoặc kết quả API.

Coverage ghi chính xác tài liệu còn PARTIAL: database-access/index/stock/supplies/work/workday-requests; các ledger DDL lặp chưa đối chiếu từng dòng dù SQL gốc đã đọc. Bốn database-legacy chưa đọc. Report4 chỉ đối chiếu đoạn kiến trúc/schema 286–330. ERD JSON chỉ metadata, .mmd/.svg/.html chưa visual/semantic review; không lấy việc parse JSON thay cho xem sơ đồ. PS installer và generator/test/evidence không thuộc shell/schema được giao; chưa audit đầy đủ. Vì thế không tuyên bố audit mọi output đã đạt100%.
`node --check deployment/render-migration.mjs`: Passed (exit 0).
