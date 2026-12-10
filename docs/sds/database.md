# 5. Thiết kế cơ sở dữ liệu vật lý

[Mục lục SDS](../SDS_HotelOps.md).

## 5.1 Phương pháp và giới hạn

Dictionary có **57 bảng Compact**, **6 view**, **10 bảng CREATE của legacy patches** và **17 bảng nền legacy được tham chiếu**. Bảng trùng tên giữa hai schema không được gộp. Cột Compact được đối chiếu CREATE + các ADD column trong chuỗi renderer với mọi scalar property của EF; không có property Compact thiếu bằng chứng cột ở phép đối chiếu này. Việc khớp tên cột không chứng minh type/default/guard live đã đúng.

Các bảng cột giữ SQL type, NULL, default/identity/inline key; FK/CHECK/unique/index có ledger DDL nguồn. Ledger giữ thứ tự định nghĩa/thay thế, **không phải catalog constraint cuối**. Đặc biệt các script mở rộng CHECK bằng SQL động nối lại definition cũ, guard COL_LENGTH/OBJECT_ID và mode migration có thể phụ thuộc baseline. Chưa replay SQL hoặc query sys catalog: **OI-02/OI-03 vẫn mở**.

Với 17 bảng nền legacy, bốn patch không chứa CREATE. Tài liệu ghi đầy đủ scalar property, nullability CLR, HasColumnType/HasMaxLength/default/index/FK nếu EF khai báo; không tự gọi convention CLR là type SQL đã đo. Các ADD/ALTER của patch vẫn phải đọc cùng mapping. [src: schema evidence](../analysis-notes/schema-evidence.json), [src: Compact context](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs), [src: legacy context](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs).

## 5.2–5.11 Từ điển bảng

[Chỉ mục đầy đủ từng table và đối chiếu bốn patch](database-index.md).

| Nhóm | Bảng / nguồn chi tiết |
|---|---|
| Cấu trúc/phòng | [branches, departments, locations, room_types, rooms, room_blocks, room_events](database-core.md) |
| Tài khoản/quyền | [users, memberships, roles, permissions, role_permissions, user_roles, user_sessions, account_invitations](database-access.md) |
| Công việc | [work_items, assignments, intervals, events, links, checklist, findings](database-work.md) |
| Template/tài sản/tham chiếu | [checklist_templates/items, work_templates, assets/events, reference_values](database-templates-assets.md) |
| Kho/chứng từ | [inventory_items, warehouses, policies, documents/lines/events, stock_movements](database-stock.md) |
| Lifecycle/lô/reusable | [profiles, batches, batch_entries, staff_batch_balances, reusable_positions/movements/write_offs](database-lifecycle.md) |
| Vật tư ca | [configurations, allocations, balances, reservations, ledger, stock_documents](database-supplies.md) |
| Ca/yêu cầu/hệ thống | [workday, request_workflows/lines/events, notifications, attachments, audit_logs](database-workday-requests.md) |
| Bảng mới trong 4 patch legacy | [10 bảng CREATE](database-legacy-created.md) |
| Bảng nền được patch legacy tham chiếu | [phần 1](database-legacy-referenced-1.md), [phần 2](database-legacy-referenced-2.md), [phần 3](database-legacy-referenced-3.md) |

## 5.12 View, trigger và stored routines

[Catalog objects](database-objects.md) liệt kê từng definition và nguồn; tên lặp là ALTER/redefine, không cộng vào count live. Sáu view keyless: v_backlog_handovers, v_inventory_document_totals, v_material_fulfillment, v_room_readiness, v_stock_balances, v_work_duration; từng field CLR/mapping có trong catalog.

Không phát hiện CREATE PROCEDURE/FUNCTION trong **chuỗi renderer đang xét + bốn patch**; repo vẫn có SQL routines ở script/artifact khác, không tự gán vào runtime này. Code/script dùng system sp_getapplock không đồng nghĩa sản phẩm tự tạo stored procedure nghiệp vụ. SQL OUTPUT bị tắt theo model/mapping có trigger. [src: mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs), [src: inventory SQL toàn repo](../analysis-notes/schema-evidence.json).

## 5.13 Chuỗi schema và seed

| Pha | Nguồn / ý nghĩa |
|---|---|
| Schema base | 01_Schema, 02_Integrity, 03_DocumentGuards, 04_Level2, 06_Workday |
| Delta room/department | enable-room-reservations, enable-paper-inspection, enable-room-remediation, add-department-description |
| P0 | role-migration, supplies, store-policy, readiness, workflow-guards, requests, room-request-backfill, finalize; p0-supply-defaults tùy mode |
| V2 structural | checklist-permissions, room-assessment, assessment-guards, invitations, inventory-batches, reusable-inventory, reusable-legacy-settlement, reusable-shift-configuration |
| Ngoài fresh chain | Patch refill muộn và các repair/data conversion đích cụ thể; không được tự replay để “đủ schema” |

Danh sách file/thứ tự chính xác ở [render-migration.mjs](../../deployment/render-migration.mjs) và [source-catalog.json](source-catalog.json). Mode `schema-only` chỉ chấp nhận isolated TEST, ghép base + P0 (bỏ supply defaults) + V2, seed permission từ PermissionCatalog và role nền; thêm MAINTENANCE_STAFF cùng grant trước V2. Nó cắt phần chuyển dữ liệu legacy của inventory-batches theo marker và kiểm không có users/inventory_items/stock_movements. Mode `p0` dùng P0 trên baseline, có snapshot kiểm bảo toàn users/stock/events/audit, không tương đương fresh install.

Không có seed tài khoản/mật khẩu được sao chép vào SDS. Bootstrap-admin là thao tác vận hành riêng sau SchemaGate. Quyền/grant seed phản ánh thiết kế ban đầu, không chứng minh assignment live. Marker 3.0.0 và gate 57 table / 234 FK / 116 CHECK / 38 trigger là **hợp đồng startup**, không phải count suy bằng regex đã chứng thực catalog. [src: SchemaGate](../../src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs), [src: Bootstrap](../../src/HotelOps.Api/Compact/Infrastructure/Bootstrap.cs).

## 5.14 ERD vật lý các quan hệ trọng yếu

Sơ đồ dưới chọn khóa và cột liên quan transaction để đọc được; toàn bộ cột/khóa ghép, delete behavior, index/filter và expression CHECK nằm trong dictionary, không giản lược branch isolation theo một đường nối. Xem thêm ba [ERD logic SRS](../srs/logical-data.md).

```mermaid
erDiagram
  rooms {
    bigint room_id PK
    bigint branch_id FK
    bigint room_type_id FK
    varchar operational_status
    int turnover_no
    bigint current_cleaning_work_id FK "nullable"
    rowversion row_version
  }
  work_items {
    bigint work_id PK
    bigint branch_id FK
    bigint room_id FK "nullable"
    bigint asset_id FK "nullable"
    bigint parent_work_id FK "nullable"
    varchar kind
    varchar status
    int turnover_no "nullable"
    rowversion row_version
  }
  work_assignments {
    bigint assignment_id PK
    bigint work_id FK
    bigint assignee_user_id FK
    varchar assignment_status
  }
  work_intervals {
    bigint interval_id PK
    bigint assignment_id FK
    bigint work_id FK
    datetime2 effective_started_at
    datetime2 effective_ended_at "nullable"
  }
  room_blocks {
    bigint block_id PK
    bigint room_id FK
    bigint source_work_id FK "nullable"
    datetime2 released_at "nullable"
  }
  rooms o|--o{ work_items : room_id
  work_items o|--o{ rooms : current_cleaning_work_id
  work_items ||--o{ work_assignments : work_id
  work_assignments ||--o{ work_intervals : assignment_id
  rooms ||--o{ room_blocks : room_id
  work_items o|--o{ room_blocks : source_work_id
```

```mermaid
erDiagram
  workday_assignments {
    bigint assignment_id PK
    bigint user_id FK
    date work_date
    varchar status
    rowversion row_version
  }
  staff_supply_allocations {
    bigint allocation_id PK
    bigint assignment_id FK,UK
    bigint user_id FK
    varchar status
    rowversion row_version
  }
  staff_supply_balances {
    bigint balance_id PK
    bigint allocation_id FK
    bigint item_id FK
    decimal initial_issued
    decimal used
    decimal returned
    decimal reclassified_quantity
  }
  request_workflows {
    bigint work_id PK,FK
    bigint allocation_id FK "nullable"
    bigint document_id FK "nullable"
    varchar request_type
    varchar status
    rowversion row_version
  }
  request_workflow_lines {
    bigint request_line_id PK
    bigint work_id FK
    bigint item_id FK
    decimal requested_quantity
    decimal approved_quantity "nullable"
  }
  inventory_documents {
    bigint document_id PK
    varchar kind
    varchar status
    rowversion row_version
  }
  inventory_document_lines {
    bigint line_id PK
    bigint document_id FK
    bigint item_id FK
    decimal actual_qty
  }
  workday_assignments ||--o| staff_supply_allocations : "assignment_id UNIQUE"
  staff_supply_allocations ||--o{ staff_supply_balances : allocation_id
  staff_supply_allocations o|--o{ request_workflows : allocation_id
  request_workflows ||--o{ request_workflow_lines : work_id
  inventory_documents o|--o| request_workflows : document_id
  inventory_documents ||--o{ inventory_document_lines : document_id
```

Nguồn vật lý: [01_Schema](../../scripts/database/compact-v2/01_Schema.sql), [06_Workday](../../scripts/database/compact-v2/06_Workday.sql), [P0 supplies](../../scripts/database/compact-v2/p0-supplies.sql), [P0 requests](../../scripts/database/compact-v2/p0-requests.sql), [reusable settlement](../../scripts/database/compact-v2/v2-reusable-legacy-settlement.sql). Cardinality allocation là zero-or-one theo assignment UNIQUE, không phải nhiều allocation cho cùng assignment.

<!-- Record of Changes: 28/11/2026; DATA-D01; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->
