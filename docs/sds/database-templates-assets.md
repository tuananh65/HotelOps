# 5.5 Từ điển vật lý — templates-assets

[Mục lục SDS](../SDS_HotelOps.md) · [Phương pháp và chuỗi SQL](database.md).

Cột lấy từ CREATE và ADD có nguồn; constraint/index là **ledger DDL theo thứ tự file**, có thể gồm DROP/replace hoặc SQL động. Không coi ledger là catalog constraints cuối đã áp dụng. `Không khai báo` không đồng nghĩa DB live không có default. Không chạy SQL trong tác vụ tài liệu.

## 5.5.1 `checklist_templates`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [ChecklistTemplate](../../src/HotelOps.Api/Compact/Entities/ChecklistTemplate.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `checklist_template_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_checklist_templates PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `code` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `version_no` | `int` | Không | `Không khai báo` | CREATE |
| `name` | `nvarchar(200)` | Không | `Không khai báo` | CREATE |
| `kind` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `published_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `created_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.5.1.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.checklist_templates ADD CONSTRAINT FK_checklist_templates_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.checklist_templates ADD CONSTRAINT FK_checklist_templates_created_by FOREIGN KEY (created_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.checklist_templates ADD CONSTRAINT CK_checklist_templates_version CHECK (version_no>0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.checklist_templates ADD CONSTRAINT CK_checklist_templates_kind CHECK (kind IN ('CLEANING','INSPECTION','MAINTENANCE','OPERATIONAL'));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_checklist_templates_checklist_template_id_branch_id ON dbo.checklist_templates (checklist_template_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_checklist_templates_branch_id_code_version_no ON dbo.checklist_templates (branch_id,code,version_no);` |

## 5.5.2 `checklist_items`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [ChecklistItem](../../src/HotelOps.Api/Compact/Entities/ChecklistItem.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `checklist_item_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_checklist_items PRIMARY KEY` | CREATE |
| `checklist_template_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `line_no` | `int` | Không | `Không khai báo` | CREATE |
| `description` | `nvarchar(2000)` | Không | `Không khai báo` | CREATE |
| `is_required` | `bit` | Không | `DEFAULT 1` | CREATE |
| `weight` | `decimal(9,3)` | Không | `DEFAULT 1` | CREATE |

### 5.5.2.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.checklist_items ADD CONSTRAINT FK_checklist_items_checklist_template_id FOREIGN KEY (checklist_template_id) REFERENCES dbo.checklist_templates (checklist_template_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.checklist_items ADD CONSTRAINT CK_checklist_items_values CHECK (line_no>0 AND weight>=0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_checklist_items_checklist_template_id_line_no ON dbo.checklist_items (checklist_template_id,line_no);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_checklist_items_checklist_item_id_checklist_template_id ON dbo.checklist_items (checklist_item_id,checklist_template_id);` |

## 5.5.3 `work_templates`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [WorkTemplate](../../src/HotelOps.Api/Compact/Entities/WorkTemplate.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `work_template_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_work_templates PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `code` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `kind` | `varchar(24)` | Không | `Không khai báo` | CREATE |
| `title` | `nvarchar(200)` | Không | `Không khai báo` | CREATE |
| `instruction` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `department_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `asset_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `room_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `location_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `room_type_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `checklist_template_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `frequency` | `varchar(30)` | Có | `Không khai báo` | CREATE |
| `frequency_interval` | `int` | Có | `Không khai báo` | CREATE |
| `schedule_json` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `next_due_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `created_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.5.3.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT FK_work_templates_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT FK_work_templates_department_id FOREIGN KEY (department_id,branch_id) REFERENCES dbo.departments (department_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT FK_work_templates_asset_id FOREIGN KEY (asset_id,branch_id) REFERENCES dbo.assets (asset_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT FK_work_templates_room_id FOREIGN KEY (room_id,branch_id) REFERENCES dbo.rooms (room_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT FK_work_templates_location_id FOREIGN KEY (location_id,branch_id) REFERENCES dbo.locations (location_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT FK_work_templates_room_type_id FOREIGN KEY (room_type_id,branch_id) REFERENCES dbo.room_types (room_type_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT FK_work_templates_checklist_template_id FOREIGN KEY (checklist_template_id,branch_id) REFERENCES dbo.checklist_templates (checklist_template_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT FK_work_templates_created_by FOREIGN KEY (created_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT CK_work_templates_kind CHECK (kind IN ('CLEANING','REWORK','INSPECTION','MAINTENANCE','OPERATIONAL','INTERNAL_REQUEST'));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT CK_work_templates_interval CHECK (frequency_interval IS NULL OR frequency_interval>0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_templates ADD CONSTRAINT CK_work_templates_schedule_json CHECK (schedule_json IS NULL OR ISJSON(schedule_json)=1);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_templates_work_template_id_branch_id ON dbo.work_templates (work_template_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_templates_branch_id_code ON dbo.work_templates (branch_id,code);` |

## 5.5.4 `assets`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Asset](../../src/HotelOps.Api/Compact/Entities/Asset.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `asset_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_assets PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `asset_code` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `name` | `nvarchar(200)` | Không | `Không khai báo` | CREATE |
| `asset_type_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `location_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `room_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `department_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `custodian_user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `serial_number` | `nvarchar(100)` | Có | `Không khai báo` | CREATE |
| `condition_code` | `varchar(40)` | Không | `Không khai báo` | CREATE |
| `purchased_on` | `date` | Có | `Không khai báo` | CREATE |
| `warranty_until` | `date` | Có | `Không khai báo` | CREATE |
| `retired_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `retirement_reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |
| `asset_type_kind` | `varchar(40)` | Không | `DEFAULT 'ASSET_TYPE'` | CREATE |

### 5.5.4.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.assets ADD CONSTRAINT FK_assets_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.assets ADD CONSTRAINT FK_assets_asset_type_id FOREIGN KEY (asset_type_id,asset_type_kind) REFERENCES dbo.reference_values (reference_id,kind);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.assets ADD CONSTRAINT FK_assets_location_id FOREIGN KEY (location_id,branch_id) REFERENCES dbo.locations (location_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.assets ADD CONSTRAINT FK_assets_room_id FOREIGN KEY (room_id,branch_id) REFERENCES dbo.rooms (room_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.assets ADD CONSTRAINT FK_assets_department_id FOREIGN KEY (department_id,branch_id) REFERENCES dbo.departments (department_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.assets ADD CONSTRAINT FK_assets_custodian_user_id FOREIGN KEY (custodian_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.assets ADD CONSTRAINT CK_assets_asset_type_kind CHECK (asset_type_kind='ASSET_TYPE');` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.assets ADD CONSTRAINT CK_assets_location CHECK (location_id IS NULL OR room_id IS NULL);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.assets ADD CONSTRAINT CK_assets_retired CHECK (retired_at IS NULL OR (is_active=0 AND retirement_reason IS NOT NULL));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_assets_asset_id_branch_id ON dbo.assets (asset_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_assets_asset_code ON dbo.assets (asset_code);` |

## 5.5.5 `asset_events`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [AssetEvent](../../src/HotelOps.Api/Compact/Entities/AssetEvent.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `asset_event_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_asset_events PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `asset_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `event_type` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `source_work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `from_branch_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `from_location_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `to_location_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `from_room_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `to_room_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `from_user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `to_user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `old_condition` | `varchar(40)` | Có | `Không khai báo` | CREATE |
| `new_condition` | `varchar(40)` | Có | `Không khai báo` | CREATE |
| `handover_status` | `varchar(30)` | Có | `Không khai báo` | CREATE |
| `accepted_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `actor_user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `note` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |

### 5.5.5.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_asset_id FOREIGN KEY (asset_id) REFERENCES dbo.assets (asset_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_from_branch_id FOREIGN KEY (from_branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_source_work_id FOREIGN KEY (source_work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_from_location_id FOREIGN KEY (from_location_id,from_branch_id) REFERENCES dbo.locations (location_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_to_location_id FOREIGN KEY (to_location_id,branch_id) REFERENCES dbo.locations (location_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_from_room_id FOREIGN KEY (from_room_id,from_branch_id) REFERENCES dbo.rooms (room_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_to_room_id FOREIGN KEY (to_room_id,branch_id) REFERENCES dbo.rooms (room_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_from_user_id FOREIGN KEY (from_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_to_user_id FOREIGN KEY (to_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.asset_events ADD CONSTRAINT FK_asset_events_actor_user_id FOREIGN KEY (actor_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_asset_events_asset_event_id_branch_id ON dbo.asset_events (asset_event_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_asset_events_asset_id_actor_user_id_operation_key ON dbo.asset_events (asset_id,actor_user_id,operation_key);` |

## 5.5.6 `reference_values`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [ReferenceValue](../../src/HotelOps.Api/Compact/Entities/ReferenceValue.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `reference_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_reference_values PRIMARY KEY` | CREATE |
| `kind` | `varchar(40)` | Không | `Không khai báo` | CREATE |
| `code` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `name` | `nvarchar(150)` | Không | `Không khai báo` | CREATE |
| `parent_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `base_unit_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `conversion_factor` | `decimal(19,8)` | Có | `Không khai báo` | CREATE |
| `settings_json` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `sort_order` | `int` | Không | `DEFAULT 0` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.5.6.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.reference_values ADD CONSTRAINT FK_reference_values_parent_id FOREIGN KEY (parent_id) REFERENCES dbo.reference_values (reference_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.reference_values ADD CONSTRAINT FK_reference_values_base_unit_id FOREIGN KEY (base_unit_id) REFERENCES dbo.reference_values (reference_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.reference_values ADD CONSTRAINT CK_reference_values_conversion CHECK ((base_unit_id IS NULL AND conversion_factor IS NULL) OR (base_unit_id IS NOT NULL AND conversion_factor IS NOT NULL AND conversion_factor>0 AND base_unit_id<>reference_id));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.reference_values ADD CONSTRAINT CK_reference_values_settings_json CHECK (settings_json IS NULL OR ISJSON(settings_json)=1);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_reference_values_kind_code ON dbo.reference_values (kind,code);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_reference_values_reference_id_kind ON dbo.reference_values (reference_id,kind);` |

<!-- Record of Changes: 28/11/2026; DOCS-F01; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->
