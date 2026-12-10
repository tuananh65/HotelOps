# 5.2 Từ điển vật lý — core

[Mục lục SDS](../SDS_HotelOps.md) · [Phương pháp và chuỗi SQL](database.md).

Cột lấy từ CREATE và ADD có nguồn; constraint/index là **ledger DDL theo thứ tự file**, có thể gồm DROP/replace hoặc SQL động. Không coi ledger là catalog constraints cuối đã áp dụng. `Không khai báo` không đồng nghĩa DB live không có default. Không chạy SQL trong tác vụ tài liệu.

## 5.2.1 `branches`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Branch](../../src/HotelOps.Api/Compact/Entities/Branch.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `branch_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_branches PRIMARY KEY` | CREATE |
| `code` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `name` | `nvarchar(150)` | Không | `Không khai báo` | CREATE |
| `address` | `nvarchar(500)` | Có | `Không khai báo` | CREATE |
| `phone` | `varchar(30)` | Có | `Không khai báo` | CREATE |
| `timezone` | `varchar(80)` | Không | `DEFAULT 'Asia/Ho_Chi_Minh'` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.2.1.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_branches_code ON dbo.branches (code);` |

## 5.2.2 `departments`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Department](../../src/HotelOps.Api/Compact/Entities/Department.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `department_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_departments PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `code` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `name` | `nvarchar(150)` | Không | `Không khai báo` | CREATE |
| `manager_user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `description` | `nvarchar(2000)` | Có | `Không khai báo` | [ADD/guard](../../scripts/database/compact-v2/add-department-description.sql) |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.2.2.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.departments ADD CONSTRAINT FK_departments_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.departments ADD CONSTRAINT FK_departments_manager_user_id FOREIGN KEY (manager_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_departments_department_id_branch_id ON dbo.departments (department_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_departments_branch_id_code ON dbo.departments (branch_id,code);` |
| [SQL](../../scripts/database/compact-v2/add-department-description.sql) | `ALTER TABLE dbo.departments ADD description nvarchar(2000) NULL;` |

## 5.2.3 `locations`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Location](../../src/HotelOps.Api/Compact/Entities/Location.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `location_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_locations PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `parent_location_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `kind` | `varchar(10)` | Không | `Không khai báo` | CREATE |
| `code` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `name` | `nvarchar(150)` | Không | `Không khai báo` | CREATE |
| `floor_number` | `int` | Có | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.2.3.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.locations ADD CONSTRAINT FK_locations_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.locations ADD CONSTRAINT FK_locations_parent_location_id FOREIGN KEY (parent_location_id,branch_id) REFERENCES dbo.locations (location_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.locations ADD CONSTRAINT CK_locations_kind CHECK (kind IN ('FLOOR','AREA'));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.locations ADD CONSTRAINT CK_locations_parent CHECK (parent_location_id IS NULL OR parent_location_id<>location_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_locations_location_id_branch_id ON dbo.locations (location_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_locations_branch_id_code ON dbo.locations (branch_id,code);` |

## 5.2.4 `room_types`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [RoomType](../../src/HotelOps.Api/Compact/Entities/RoomType.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `room_type_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_room_types PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `code` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `name` | `nvarchar(150)` | Không | `Không khai báo` | CREATE |
| `capacity` | `int` | Không | `Không khai báo` | CREATE |
| `description` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.2.4.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_types ADD CONSTRAINT FK_room_types_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_types ADD CONSTRAINT CK_room_types_capacity CHECK (capacity>0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_room_types_room_type_id_branch_id ON dbo.room_types (room_type_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_room_types_branch_id_code ON dbo.room_types (branch_id,code);` |

## 5.2.5 `rooms`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Room](../../src/HotelOps.Api/Compact/Entities/Room.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `room_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_rooms PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `location_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `room_type_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `department_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `code` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `operational_status` | `varchar(30)` | Không | `DEFAULT 'DIRTY'` | CREATE |
| `turnover_no` | `int` | Không | `DEFAULT 0` | CREATE |
| `current_cleaning_work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.2.5.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.rooms ADD CONSTRAINT FK_rooms_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.rooms ADD CONSTRAINT FK_rooms_location_id FOREIGN KEY (location_id,branch_id) REFERENCES dbo.locations (location_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.rooms ADD CONSTRAINT FK_rooms_room_type_id FOREIGN KEY (room_type_id,branch_id) REFERENCES dbo.room_types (room_type_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.rooms ADD CONSTRAINT FK_rooms_department_id FOREIGN KEY (department_id,branch_id) REFERENCES dbo.departments (department_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.rooms ADD CONSTRAINT FK_rooms_current_cleaning_work_id FOREIGN KEY (current_cleaning_work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.rooms ADD CONSTRAINT FK_rooms_current_cycle FOREIGN KEY (current_cleaning_work_id,branch_id,room_id,turnover_no) REFERENCES dbo.work_items (work_id,branch_id,room_id,turnover_no);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.rooms ADD CONSTRAINT CK_rooms_status CHECK (operational_status IN ('AVAILABLE','OCCUPIED','DIRTY','CLEANING','INSPECTION','READY','OUT_OF_SERVICE'));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.rooms ADD CONSTRAINT CK_rooms_turnover CHECK (turnover_no>=0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_rooms_room_id_branch_id ON dbo.rooms (room_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_rooms_branch_id_code ON dbo.rooms (branch_id,code);` |
| [SQL](../../scripts/database/compact-v2/enable-room-reservations.sql) | `ALTER TABLE dbo.rooms DROP CONSTRAINT CK_rooms_status;` |
| [SQL](../../scripts/database/compact-v2/enable-room-reservations.sql) | `ALTER TABLE dbo.rooms WITH CHECK ADD CONSTRAINT CK_rooms_status CHECK (operational_status IN ('AVAILABLE','OCCUPIED','DIRTY','CLEANING','INSPECTION','READY','OUT_OF_SERVICE','RESERVED'));` |

## 5.2.6 `room_blocks`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [RoomBlock](../../src/HotelOps.Api/Compact/Entities/RoomBlock.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `block_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_room_blocks PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `room_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `source_work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `reason` | `nvarchar(2000)` | Không | `Không khai báo` | CREATE |
| `blocked_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `blocked_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `expected_release_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `released_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `released_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.2.6.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_blocks ADD CONSTRAINT FK_room_blocks_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_blocks ADD CONSTRAINT FK_room_blocks_room_id FOREIGN KEY (room_id,branch_id) REFERENCES dbo.rooms (room_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_blocks ADD CONSTRAINT FK_room_blocks_source_work_id FOREIGN KEY (source_work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_blocks ADD CONSTRAINT FK_room_blocks_blocked_by FOREIGN KEY (blocked_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_blocks ADD CONSTRAINT FK_room_blocks_released_by FOREIGN KEY (released_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_blocks ADD CONSTRAINT CK_room_blocks_release CHECK ((released_at IS NULL AND released_by IS NULL) OR (released_at IS NOT NULL AND released_by IS NOT NULL AND released_at>=blocked_at));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_room_blocks_block_id_branch_id ON dbo.room_blocks (block_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_room_blocks_room_id ON dbo.room_blocks (room_id) WHERE released_at IS NULL;` |
| [SQL](../../scripts/database/compact-v2/p0-readiness.sql) | `CREATE INDEX IX_room_blocks_open ON dbo.room_blocks(room_id,source_work_id) WHERE released_at IS NULL;` |

## 5.2.7 `room_events`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [RoomEvent](../../src/HotelOps.Api/Compact/Entities/RoomEvent.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `room_event_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_room_events PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `room_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `source_work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `turnover_no` | `int` | Không | `Không khai báo` | CREATE |
| `event_type` | `varchar(40)` | Không | `Không khai báo` | CREATE |
| `from_status` | `varchar(30)` | Có | `Không khai báo` | CREATE |
| `to_status` | `varchar(30)` | Có | `Không khai báo` | CREATE |
| `actor_user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |

### 5.2.7.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_events ADD CONSTRAINT FK_room_events_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_events ADD CONSTRAINT FK_room_events_room_id FOREIGN KEY (room_id,branch_id) REFERENCES dbo.rooms (room_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_events ADD CONSTRAINT FK_room_events_source_work_id FOREIGN KEY (source_work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_events ADD CONSTRAINT FK_room_events_actor_user_id FOREIGN KEY (actor_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.room_events ADD CONSTRAINT CK_room_events_cycle CHECK (turnover_no>=0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_room_events_room_event_id_branch_id ON dbo.room_events (room_event_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_room_events_room_id_actor_user_id_operation_key ON dbo.room_events (room_id,actor_user_id,operation_key);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE INDEX IX_room_events_room_id_occurred_at ON dbo.room_events (room_id,occurred_at);` |

<!-- Record of Changes: 28/11/2026; DOCS-F01; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->
