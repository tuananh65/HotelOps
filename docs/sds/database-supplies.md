# 5.8 Từ điển vật lý — supplies

[Mục lục SDS](../SDS_HotelOps.md) · [Phương pháp và chuỗi SQL](database.md).

Cột lấy từ CREATE và ADD có nguồn; constraint/index là **ledger DDL theo thứ tự file**, có thể gồm DROP/replace hoặc SQL động. Không coi ledger là catalog constraints cuối đã áp dụng. `Không khai báo` không đồng nghĩa DB live không có default. Không chạy SQL trong tác vụ tài liệu.

## 5.8.1 `supply_configurations`

[SQL CREATE](../../scripts/database/compact-v2/p0-supplies.sql) · [SupplyConfiguration](../../src/HotelOps.Api/Compact/Entities/Supply.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `configuration_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `asset_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `supply_group` | `varchar(1)` | Không | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `unit_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `initial_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `minimum_stock` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `per_guest_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `Không khai báo` | CREATE |
| `revision` | `int` | Không | `Không khai báo` | CREATE |
| `is_current` | `bit` | Không | `Không khai báo` | CREATE |
| `updated_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `updated_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.8.1.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_config_branch FOREIGN KEY(branch_id) REFERENCES dbo.branches(branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_config_item FOREIGN KEY(item_id) REFERENCES dbo.inventory_items(item_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_config_asset FOREIGN KEY(asset_id,branch_id) REFERENCES dbo.assets(asset_id,branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_config_warehouse FOREIGN KEY(warehouse_id,branch_id) REFERENCES dbo.warehouses(warehouse_id,branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_config_unit FOREIGN KEY(unit_id) REFERENCES dbo.reference_values(reference_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_config_actor FOREIGN KEY(updated_by) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT CK_supply_config_subject CHECK((item_id IS NOT NULL AND asset_id IS NULL AND unit_id IS NOT NULL) OR (item_id IS NULL AND asset_id IS NOT NULL AND unit_id IS NULL AND warehouse_id IS NULL AND supply_group='C' AND minimum_stock=0))` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT CK_supply_config_group CHECK(supply_group IN('A','B','C') AND initial_quantity>=0 AND minimum_stock>=0 AND per_guest_quantity>=0 AND revision>0 AND (supply_group='A' OR (initial_quantity=0 AND per_guest_quantity=0)) AND (supply_group<>'A' OR is_active=0 OR (warehouse_id IS NOT NULL AND initial_quantity>0 AND per_guest_quantity>0)))` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_config_current_item ON dbo.supply_configurations(branch_id,item_id) WHERE is_current=1 AND item_id IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_config_current_asset ON dbo.supply_configurations(branch_id,asset_id) WHERE is_current=1 AND asset_id IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_config_item_revision ON dbo.supply_configurations(branch_id,item_id,revision) WHERE item_id IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_config_asset_revision ON dbo.supply_configurations(branch_id,asset_id,revision) WHERE asset_id IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-shift-configuration.sql) | `ALTER TABLE dbo.supply_configurations DROP CONSTRAINT CK_supply_config_group;` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-shift-configuration.sql) | `ALTER TABLE dbo.supply_configurations WITH CHECK ADD CONSTRAINT CK_supply_config_group CHECK( supply_group IN('A','B','C') AND initial_quantity>=0 AND minimum_stock>=0 AND per_guest_quantity>=0 AND revision>0 AND (supply_group='A' OR per_guest_quantity=0) AND (supply_group<>'C' OR initial_quantity=0) AND (supply_group<>'A' OR is_active=0 OR (warehouse_id IS NOT NULL AND initial_quantity>0 AND per_guest_quantity>0)));` |

## 5.8.2 `staff_supply_allocations`

[SQL CREATE](../../scripts/database/compact-v2/p0-supplies.sql) · [StaffSupplyAllocation](../../src/HotelOps.Api/Compact/Entities/Supply.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `allocation_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `assignment_id` | `bigint` | Không | `UNIQUE` | CREATE |
| `status` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `shortage_reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `created_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `closed_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.8.2.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_allocation_branch FOREIGN KEY(branch_id) REFERENCES dbo.branches(branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_allocation_user FOREIGN KEY(user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_allocation_assignment FOREIGN KEY(assignment_id) REFERENCES dbo.workday_assignments(assignment_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT CK_supply_allocation_status CHECK((status IN('OPEN','SHORT') AND closed_at IS NULL) OR (status='CLOSED' AND closed_at>=created_at))` |

## 5.8.3 `staff_supply_balances`

[SQL CREATE](../../scripts/database/compact-v2/p0-supplies.sql) · [StaffSupplyBalance](../../src/HotelOps.Api/Compact/Entities/Supply.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `balance_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `allocation_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `configuration_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `unit_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `initial_target` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `per_guest_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `initial_issued` | `decimal(18,4)` | Không | `DEFAULT 0` | CREATE |
| `additional_issued` | `decimal(18,4)` | Không | `DEFAULT 0` | CREATE |
| `reserved` | `decimal(18,4)` | Không | `DEFAULT 0` | CREATE |
| `used` | `decimal(18,4)` | Không | `DEFAULT 0` | CREATE |
| `returned` | `decimal(18,4)` | Không | `DEFAULT 0` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |
| `reclassified_quantity` | `decimal(18,4)` | Không | `CONSTRAINT DF_supply_balance_reclassified DEFAULT 0` | [ADD/guard](../../scripts/database/compact-v2/v2-reusable-legacy-settlement.sql) |

### 5.8.3.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT UQ_supply_balance_item UNIQUE(allocation_id,item_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_balance_allocation FOREIGN KEY(allocation_id) REFERENCES dbo.staff_supply_allocations(allocation_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_balance_config FOREIGN KEY(configuration_id) REFERENCES dbo.supply_configurations(configuration_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_balance_item FOREIGN KEY(item_id) REFERENCES dbo.inventory_items(item_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_balance_warehouse FOREIGN KEY(warehouse_id) REFERENCES dbo.warehouses(warehouse_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_balance_unit FOREIGN KEY(unit_id) REFERENCES dbo.reference_values(reference_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT CK_supply_balance_nonnegative CHECK(initial_target>0 AND per_guest_quantity>0 AND initial_issued>=0 AND initial_issued<=initial_target AND additional_issued>=0 AND reserved>=0 AND used>=0 AND returned>=0 AND initial_issued+additional_issued-used-returned-reserved>=0)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-legacy-settlement.sql) | `ALTER TABLE dbo.staff_supply_balances ADD reclassified_quantity decimal(18,4) NOT NULL CONSTRAINT DF_supply_balance_reclassified DEFAULT 0;` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-legacy-settlement.sql) | `ALTER TABLE dbo.staff_supply_balances DROP CONSTRAINT CK_supply_balance_nonnegative;` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-legacy-settlement.sql) | `ALTER TABLE dbo.staff_supply_balances WITH CHECK ADD CONSTRAINT CK_supply_balance_nonnegative CHECK(('+@definition+N') AND reclassified_quantity>=0 AND reclassified_quantity<=initial_issued+additional_issued-used-returned);` |

## 5.8.4 `supply_reservations`

[SQL CREATE](../../scripts/database/compact-v2/p0-supplies.sql) · [SupplyReservation](../../src/HotelOps.Api/Compact/Entities/Supply.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `reservation_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `balance_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `work_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `room_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `capacity` | `int` | Không | `Không khai báo` | CREATE |
| `per_guest_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `created_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `resolved_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |
| `usable_quantity` | `decimal(18,4)` | Có | `Không khai báo` | [ADD/guard](../../scripts/database/compact-v2/v2-room-assessment.sql) |
| `assessed_at` | `datetime2` | Có | `Không khai báo` | [ADD/guard](../../scripts/database/compact-v2/v2-room-assessment.sql) |
| `assessed_by` | `bigint` | Có | `Không khai báo` | [ADD/guard](../../scripts/database/compact-v2/v2-room-assessment.sql) |

### 5.8.4.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_reservation_balance FOREIGN KEY(balance_id) REFERENCES dbo.staff_supply_balances(balance_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_reservation_work FOREIGN KEY(work_id) REFERENCES dbo.work_items(work_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_reservation_room FOREIGN KEY(room_id) REFERENCES dbo.rooms(room_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT CK_supply_reservation_qty CHECK(capacity>0 AND per_guest_quantity>0 AND quantity=capacity*per_guest_quantity)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT CK_supply_reservation_status CHECK((status='RESERVED' AND resolved_at IS NULL) OR (status IN('CONSUMED','RELEASED') AND resolved_at>=created_at))` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_reservation_active ON dbo.supply_reservations(work_id,balance_id) WHERE status='RESERVED';` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_reservation_used ON dbo.supply_reservations(work_id,balance_id) WHERE status='CONSUMED';` |
| [SQL](../../scripts/database/compact-v2/v2-room-assessment.sql) | `ALTER TABLE dbo.supply_reservations ADD usable_quantity decimal(18,4) NULL,assessed_at datetime2 NULL,assessed_by bigint NULL;` |
| [SQL](../../scripts/database/compact-v2/v2-room-assessment.sql) | `ALTER TABLE dbo.supply_reservations ADD CONSTRAINT FK_supply_assessment_user FOREIGN KEY(assessed_by) REFERENCES dbo.users(user_id);` |
| [SQL](../../scripts/database/compact-v2/v2-room-assessment.sql) | `ALTER TABLE dbo.supply_reservations DROP CONSTRAINT CK_supply_reservation_qty;` |
| [SQL](../../scripts/database/compact-v2/v2-room-assessment.sql) | `ALTER TABLE dbo.supply_reservations WITH CHECK ADD CONSTRAINT CK_supply_reservation_qty CHECK(capacity>0 AND per_guest_quantity>0 AND quantity>=0 AND quantity<=capacity*per_guest_quantity);` |
| [SQL](../../scripts/database/compact-v2/v2-room-assessment.sql) | `ALTER TABLE dbo.supply_reservations WITH CHECK ADD CONSTRAINT CK_supply_reservation_assessment CHECK( (usable_quantity IS NULL AND assessed_at IS NULL AND assessed_by IS NULL AND quantity=capacity*per_guest_quantity) OR (usable_quantity IS NOT NULL AND usable_quantity>=0 AND assessed_at IS NOT NULL AND assessed_at>=created_at AND assessed_by IS NOT NULL AND quantity=CASE WHEN usable_quantity>=capacity*per_guest_quantity THEN 0 ELSE capacity*per_guest_quantity-usable_quantity END));` |

## 5.8.5 `staff_supply_ledger`

[SQL CREATE](../../scripts/database/compact-v2/p0-supplies.sql) · [StaffSupplyLedger](../../src/HotelOps.Api/Compact/Entities/Supply.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `ledger_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `balance_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `kind` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `reservation_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `document_line_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `actor_user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2` | Không | `Không khai báo` | CREATE |

### 5.8.5.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_ledger_balance FOREIGN KEY(balance_id) REFERENCES dbo.staff_supply_balances(balance_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_ledger_work FOREIGN KEY(work_id) REFERENCES dbo.work_items(work_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_ledger_reservation FOREIGN KEY(reservation_id) REFERENCES dbo.supply_reservations(reservation_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_ledger_document FOREIGN KEY(document_line_id) REFERENCES dbo.inventory_document_lines(line_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_ledger_actor FOREIGN KEY(actor_user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT UQ_supply_ledger_operation UNIQUE(balance_id,kind,operation_key)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT CK_supply_ledger_kind CHECK(quantity>0 AND ((kind IN('INITIAL','ADDITIONAL','RETURN') AND document_line_id IS NOT NULL) OR (kind IN('RESERVE','RELEASE','USE') AND reservation_id IS NOT NULL AND work_id IS NOT NULL)))` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_ledger_reservation_once ON dbo.staff_supply_ledger(reservation_id,kind) WHERE reservation_id IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_ledger_stock_once ON dbo.staff_supply_ledger(document_line_id) WHERE document_line_id IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CREATE UNIQUE INDEX UX_supply_ledger_use_once ON dbo.staff_supply_ledger(reservation_id,kind) WHERE reservation_id IS NOT NULL AND kind='USE';` |

## 5.8.6 `supply_stock_documents`

[SQL CREATE](../../scripts/database/compact-v2/p0-supplies.sql) · [SupplyStockDocument](../../src/HotelOps.Api/Compact/Entities/Supply.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `document_id` | `bigint` | Không | `PRIMARY KEY` | CREATE |
| `allocation_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `purpose` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `request_work_id` | `bigint` | Có | `Không khai báo` | CREATE |

### 5.8.6.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_document_stock FOREIGN KEY(document_id) REFERENCES dbo.inventory_documents(document_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_document_allocation FOREIGN KEY(allocation_id) REFERENCES dbo.staff_supply_allocations(allocation_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_document_warehouse FOREIGN KEY(warehouse_id) REFERENCES dbo.warehouses(warehouse_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT FK_supply_document_request FOREIGN KEY(request_work_id) REFERENCES dbo.work_items(work_id)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT UQ_supply_document_operation UNIQUE(allocation_id,warehouse_id,purpose,operation_key)` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CONSTRAINT CK_supply_document_purpose CHECK((purpose IN('INITIAL','RETURN') AND request_work_id IS NULL) OR (purpose='ADDITIONAL' AND request_work_id IS NOT NULL))` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_document_initial ON dbo.supply_stock_documents(allocation_id,warehouse_id) WHERE purpose='INITIAL';` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_document_return ON dbo.supply_stock_documents(allocation_id,warehouse_id) WHERE purpose='RETURN';` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `CREATE UNIQUE INDEX UX_supply_document_refill ON dbo.supply_stock_documents(allocation_id,warehouse_id,request_work_id) WHERE purpose='ADDITIONAL';` |

<!-- Record of Changes: 28/11/2026; DOCS-F01; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->
