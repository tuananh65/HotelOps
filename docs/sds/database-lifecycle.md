# 5.7 Từ điển vật lý — lifecycle

[Mục lục SDS](../SDS_HotelOps.md) · [Phương pháp và chuỗi SQL](database.md).

Cột lấy từ CREATE và ADD có nguồn; constraint/index là **ledger DDL theo thứ tự file**, có thể gồm DROP/replace hoặc SQL động. Không coi ledger là catalog constraints cuối đã áp dụng. `Không khai báo` không đồng nghĩa DB live không có default. Không chạy SQL trong tác vụ tài liệu.

## 5.7.1 `item_lifecycle_profiles`

[SQL CREATE](../../scripts/database/compact-v2/v2-inventory-batches.sql) · [ItemLifecycleProfile](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `classification` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `expiry_policy` | `varchar(10)` | Không | `Không khai báo` | CREATE |
| `updated_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `updated_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.7.1.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT PK_item_lifecycle PRIMARY KEY(branch_id,item_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_lifecycle_branch FOREIGN KEY(branch_id) REFERENCES dbo.branches(branch_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_lifecycle_item FOREIGN KEY(item_id) REFERENCES dbo.inventory_items(item_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_lifecycle_actor FOREIGN KEY(updated_by) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_lifecycle_class CHECK(classification IN('CONSUMABLE','REUSABLE','ASSET','UNCLASSIFIED'))` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_lifecycle_expiry CHECK(expiry_policy IN('REQUIRED','NONE','UNKNOWN'))` |

## 5.7.2 `stock_batches`

[SQL CREATE](../../scripts/database/compact-v2/v2-inventory-batches.sql) · [StockBatch](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `batch_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `lot_number` | `nvarchar(100)` | Không | `Không khai báo` | CREATE |
| `received_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `expires_on` | `date` | Có | `Không khai báo` | CREATE |
| `received_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `warehouse_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `reserved_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `receipt_line_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `origin_batch_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `is_legacy` | `bit` | Không | `Không khai báo` | CREATE |
| `created_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.7.2.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batch_profile FOREIGN KEY(branch_id,item_id) REFERENCES dbo.item_lifecycle_profiles(branch_id,item_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batch_warehouse FOREIGN KEY(warehouse_id) REFERENCES dbo.warehouses(warehouse_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batch_receipt FOREIGN KEY(receipt_line_id) REFERENCES dbo.inventory_document_lines(line_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batch_origin FOREIGN KEY(origin_batch_id) REFERENCES dbo.stock_batches(batch_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_batch_quantity CHECK(received_quantity>=0 AND warehouse_quantity>=0 AND reserved_quantity>=0 AND reserved_quantity<=warehouse_quantity)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_batch_status CHECK(status IN('LEGACY_REVIEW','READY','QUARANTINED','EXPIRED'))` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_batch_dates CHECK(status<>'READY' OR received_at IS NOT NULL)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CREATE INDEX IX_batch_allocate ON dbo.stock_batches(warehouse_id,item_id,status,expires_on,received_at,batch_id);` |

## 5.7.3 `stock_batch_entries`

[SQL CREATE](../../scripts/database/compact-v2/v2-inventory-batches.sql) · [StockBatchEntry](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `entry_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `batch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `movement_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `ledger_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `kind` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2` | Không | `Không khai báo` | CREATE |

### 5.7.3.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batchentry_batch FOREIGN KEY(batch_id) REFERENCES dbo.stock_batches(batch_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batchentry_movement FOREIGN KEY(movement_id) REFERENCES dbo.stock_movements(movement_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batchentry_ledger FOREIGN KEY(ledger_id) REFERENCES dbo.staff_supply_ledger(ledger_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_batchentry_source CHECK((kind='WAREHOUSE' AND movement_id IS NOT NULL AND ledger_id IS NULL) OR (kind='STAFF_USE' AND ledger_id IS NOT NULL AND movement_id IS NULL))` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_batchentry_qty CHECK(quantity<>0)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CREATE UNIQUE INDEX UX_batchentry_movement ON dbo.stock_batch_entries(movement_id,batch_id) WHERE movement_id IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CREATE UNIQUE INDEX UX_batchentry_ledger ON dbo.stock_batch_entries(ledger_id,batch_id) WHERE ledger_id IS NOT NULL;` |

## 5.7.4 `staff_batch_balances`

[SQL CREATE](../../scripts/database/compact-v2/v2-inventory-batches.sql) · [StaffBatchBalance](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `staff_batch_balance_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `balance_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `batch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.7.4.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_staffbatch_balance FOREIGN KEY(balance_id) REFERENCES dbo.staff_supply_balances(balance_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_staffbatch_batch FOREIGN KEY(batch_id) REFERENCES dbo.stock_batches(batch_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_staffbatch_qty CHECK(quantity>=0)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT UQ_staffbatch UNIQUE(balance_id,batch_id)` |

## 5.7.5 `reusable_positions`

[SQL CREATE](../../scripts/database/compact-v2/v2-reusable-inventory.sql) · [ReusablePosition](../../src/HotelOps.Api/Compact/Entities/ReusableInventory.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `position_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `room_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `location_key` | `varchar(40)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.7.5.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusable_profile FOREIGN KEY(branch_id,item_id) REFERENCES dbo.item_lifecycle_profiles(branch_id,item_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusable_warehouse FOREIGN KEY(warehouse_id) REFERENCES dbo.warehouses(warehouse_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusable_user FOREIGN KEY(user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusable_room FOREIGN KEY(room_id) REFERENCES dbo.rooms(room_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusable_quantity CHECK(quantity>=0)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusable_location CHECK((warehouse_id IS NOT NULL AND user_id IS NULL AND room_id IS NULL AND location_key=CONCAT('W:',warehouse_id)) OR (user_id IS NOT NULL AND warehouse_id IS NULL AND room_id IS NULL AND location_key=CONCAT('U:',user_id)) OR(room_id IS NOT NULL AND warehouse_id IS NULL AND user_id IS NULL AND location_key=CONCAT('R:',room_id)))` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusable_status CHECK(status IN('READY','STAFF_HOLDING','IN_USE','DIRTY','LAUNDRY','DAMAGED','IN_TRANSIT','WRITTEN_OFF','LEGACY_REVIEW'))` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT UQ_reusable_location UNIQUE(branch_id,item_id,location_key,status)` |

## 5.7.6 `reusable_movements`

[SQL CREATE](../../scripts/database/compact-v2/v2-reusable-inventory.sql) · [ReusableMovement](../../src/HotelOps.Api/Compact/Entities/ReusableInventory.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `reusable_movement_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `source_position_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `destination_position_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `kind` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `document_line_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `actor_user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `reason` | `nvarchar(2000)` | Không | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2` | Không | `Không khai báo` | CREATE |

### 5.7.6.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_profile FOREIGN KEY(branch_id,item_id) REFERENCES dbo.item_lifecycle_profiles(branch_id,item_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_source FOREIGN KEY(source_position_id) REFERENCES dbo.reusable_positions(position_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_destination FOREIGN KEY(destination_position_id) REFERENCES dbo.reusable_positions(position_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_line FOREIGN KEY(document_line_id) REFERENCES dbo.inventory_document_lines(line_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_work FOREIGN KEY(work_id) REFERENCES dbo.work_items(work_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_actor FOREIGN KEY(actor_user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusablemove_quantity CHECK(quantity>0)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusablemove_kind CHECK(kind IN('MOVE','RECEIPT','HANDOVER','REPLACEMENT','LAUNDRY','DAMAGE','RECOVERY','WRITE_OFF','LEGACY_OPENING'))` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusablemove_locations CHECK(source_position_id IS NOT NULL OR destination_position_id IS NOT NULL)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CREATE UNIQUE INDEX UX_reusablemove_operation ON dbo.reusable_movements(actor_user_id,operation_key,item_id,kind);` |

## 5.7.7 `reusable_write_offs`

[SQL CREATE](../../scripts/database/compact-v2/v2-reusable-inventory.sql) · [ReusableWriteOff](../../src/HotelOps.Api/Compact/Entities/ReusableInventory.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `write_off_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `position_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `reason` | `nvarchar(2000)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `created_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `created_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `decided_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `decided_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `decision_reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.7.7.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_writeoff_branch FOREIGN KEY(branch_id) REFERENCES dbo.branches(branch_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_writeoff_position FOREIGN KEY(position_id) REFERENCES dbo.reusable_positions(position_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_writeoff_creator FOREIGN KEY(created_by) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_writeoff_decider FOREIGN KEY(decided_by) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_writeoff_quantity CHECK(quantity>0)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_writeoff_decision CHECK((status='PENDING' AND decided_by IS NULL AND decided_at IS NULL) OR (status IN('APPROVED','REJECTED') AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND decided_by<>created_by))` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT UQ_writeoff_operation UNIQUE(created_by,operation_key)` |

<!-- Record of Changes: 28/11/2026; DOCS-F01; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->
