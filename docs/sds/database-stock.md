# 5.6 Từ điển vật lý — stock

[Mục lục SDS](../SDS_HotelOps.md) · [Phương pháp và chuỗi SQL](database.md).

Cột lấy từ CREATE và ADD có nguồn; constraint/index là **ledger DDL theo thứ tự file**, có thể gồm DROP/replace hoặc SQL động. Không coi ledger là catalog constraints cuối đã áp dụng. `Không khai báo` không đồng nghĩa DB live không có default. Không chạy SQL trong tác vụ tài liệu.

## 5.6.1 `inventory_items`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [InventoryItem](../../src/HotelOps.Api/Compact/Entities/InventoryItem.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `item_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_inventory_items PRIMARY KEY` | CREATE |
| `code` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `name` | `nvarchar(200)` | Không | `Không khai báo` | CREATE |
| `category_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `base_unit_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `description` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |
| `category_kind` | `varchar(40)` | Không | `DEFAULT 'ITEM_CATEGORY'` | CREATE |
| `base_unit_kind` | `varchar(40)` | Không | `DEFAULT 'UOM'` | CREATE |

### 5.6.1.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_items ADD CONSTRAINT FK_inventory_items_category_id FOREIGN KEY (category_id,category_kind) REFERENCES dbo.reference_values (reference_id,kind);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_items ADD CONSTRAINT FK_inventory_items_base_unit_id FOREIGN KEY (base_unit_id,base_unit_kind) REFERENCES dbo.reference_values (reference_id,kind);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_items ADD CONSTRAINT CK_inventory_items_category_kind CHECK (category_kind='ITEM_CATEGORY');` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_items ADD CONSTRAINT CK_inventory_items_base_unit_kind CHECK (base_unit_kind='UOM');` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inventory_items_code ON dbo.inventory_items (code);` |

## 5.6.2 `warehouses`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Warehouse](../../src/HotelOps.Api/Compact/Entities/Warehouse.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `warehouse_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_warehouses PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `code` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `name` | `nvarchar(150)` | Không | `Không khai báo` | CREATE |
| `location_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `department_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.6.2.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.warehouses ADD CONSTRAINT FK_warehouses_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.warehouses ADD CONSTRAINT FK_warehouses_location_id FOREIGN KEY (location_id,branch_id) REFERENCES dbo.locations (location_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.warehouses ADD CONSTRAINT FK_warehouses_department_id FOREIGN KEY (department_id,branch_id) REFERENCES dbo.departments (department_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_warehouses_warehouse_id_branch_id ON dbo.warehouses (warehouse_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_warehouses_branch_id_code ON dbo.warehouses (branch_id,code);` |
| [SQL](../../scripts/database/compact-v2/p0-store-policy.sql) | `CREATE UNIQUE INDEX UX_warehouses_one_active_branch ON dbo.warehouses(branch_id) WHERE is_active=1;` |

## 5.6.3 `inventory_policies`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [InventoryPolicy](../../src/HotelOps.Api/Compact/Entities/InventoryPolicy.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `inventory_policy_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_inventory_policies PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `minimum_qty` | `decimal(19,6)` | Không | `DEFAULT 0` | CREATE |
| `target_qty` | `decimal(19,6)` | Không | `DEFAULT 0` | CREATE |
| `low_stock_episode` | `uniqueidentifier` | Có | `Không khai báo` | CREATE |
| `alerted_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.6.3.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_policies ADD CONSTRAINT FK_inventory_policies_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_policies ADD CONSTRAINT FK_inventory_policies_warehouse_id FOREIGN KEY (warehouse_id,branch_id) REFERENCES dbo.warehouses (warehouse_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_policies ADD CONSTRAINT FK_inventory_policies_item_id FOREIGN KEY (item_id) REFERENCES dbo.inventory_items (item_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_policies ADD CONSTRAINT CK_inventory_policies_quantities CHECK (minimum_qty>=0 AND target_qty>=minimum_qty);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inventory_policies_inventory_policy_id_branch_id ON dbo.inventory_policies (inventory_policy_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inventory_policies_warehouse_id_item_id ON dbo.inventory_policies (warehouse_id,item_id);` |

## 5.6.4 `inventory_documents`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [InventoryDocument](../../src/HotelOps.Api/Compact/Entities/InventoryDocument.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `document_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_inventory_documents PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `document_no` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `kind` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `department_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `source_warehouse_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `destination_warehouse_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `destination_branch_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `source_document_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `source_work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `receiving_room_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `supplier_name` | `nvarchar(200)` | Có | `Không khai báo` | CREATE |
| `expected_on` | `date` | Có | `Không khai báo` | CREATE |
| `reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `created_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `approved_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `approved_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `posted_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `posted_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `closed_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.6.4.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_department_id FOREIGN KEY (department_id,branch_id) REFERENCES dbo.departments (department_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_source_warehouse_id FOREIGN KEY (source_warehouse_id,branch_id) REFERENCES dbo.warehouses (warehouse_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_destination_warehouse_id FOREIGN KEY (destination_warehouse_id,destination_branch_id) REFERENCES dbo.warehouses (warehouse_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_destination_branch_id FOREIGN KEY (destination_branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_source_document_id FOREIGN KEY (source_document_id) REFERENCES dbo.inventory_documents (document_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_source_work_id FOREIGN KEY (source_work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_receiving_room_id FOREIGN KEY (receiving_room_id,branch_id) REFERENCES dbo.rooms (room_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_created_by FOREIGN KEY (created_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_approved_by FOREIGN KEY (approved_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT FK_inventory_documents_posted_by FOREIGN KEY (posted_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT CK_inventory_documents_destination CHECK ((destination_warehouse_id IS NULL AND destination_branch_id IS NULL) OR (destination_warehouse_id IS NOT NULL AND destination_branch_id IS NOT NULL));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT CK_inventory_documents_source CHECK (source_document_id IS NULL OR source_document_id<>document_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT CK_inventory_documents_kind CHECK (kind IN ('MATERIAL_REQUEST','REPLENISHMENT','RECEIPT','ISSUE','RETURN','TRANSFER','TRANSFER_RECEIPT','TRANSFER_REQUEST','STOCKTAKE','ADJUSTMENT','REVERSAL'));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT CK_inventory_documents_warehouses CHECK (source_warehouse_id IS NULL OR destination_warehouse_id IS NULL OR source_warehouse_id<>destination_warehouse_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT CK_inventory_documents_posting CHECK ((posted_at IS NULL AND posted_by IS NULL) OR (posted_at IS NOT NULL AND posted_by IS NOT NULL AND posted_at>=created_at));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT CK_inventory_documents_approval CHECK ((approved_at IS NULL AND approved_by IS NULL) OR (approved_at IS NOT NULL AND approved_by IS NOT NULL AND approved_by<>created_by));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inventory_documents_document_id_branch_id ON dbo.inventory_documents (document_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inventory_documents_branch_id_document_no ON dbo.inventory_documents (branch_id,document_no);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE INDEX IX_inventory_documents_branch_id_kind_status ON dbo.inventory_documents (branch_id,kind,status);` |
| [SQL](../../scripts/database/compact-v2/03_DocumentGuards.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT CK_inventory_documents_kind_status CHECK ( (kind='MATERIAL_REQUEST' AND status IN ('DRAFT','PENDING_APPROVAL','NEEDS_INFORMATION','APPROVED','PARTIALLY_ISSUED','FULLY_ISSUED','REMAINDER_CLOSED','REJECTED','CANCELLED','SUBMITTED','RETURNED','PARTIALLY_FULFILLED','COMPLETED')) OR (kind='REPLENISHMENT' AND status IN ('REQUESTED','PARTIALLY_RECEIVED','FULLY_RECEIVED','CLOSED')) OR (kind='TRANSFER_REQUEST' AND status IN ('DRAFT','PENDING_APPROVAL','APPROVED','REJECTED','CANCELLED')) OR (kind='STOCKTAKE' AND status IN ('IN_PROGRESS','COUNTED','PENDING_ADJUSTMENT','RECONCILED','CANCELLED')) OR (kind='TRANSFER' AND status IN ('DRAFT','IN_TRANSIT','PARTIALLY_RECEIVED','RECEIVED','CANCELLED')) OR (kind IN ('RECEIPT','ISSUE','RETURN','TRANSFER_RECEIPT','ADJUSTMENT','REVERSAL') AND status IN ('DRAFT','POSTED','REVERSED','CANCELLED')) );` |
| [SQL](../../scripts/database/compact-v2/03_DocumentGuards.sql) | `ALTER TABLE dbo.inventory_documents ADD CONSTRAINT CK_inventory_documents_posted_state CHECK ( (kind IN ('MATERIAL_REQUEST','REPLENISHMENT','TRANSFER_REQUEST','STOCKTAKE') AND posted_at IS NULL) OR (kind='TRANSFER' AND ((status IN ('DRAFT','CANCELLED') AND posted_at IS NULL) OR (status IN ('IN_TRANSIT','PARTIALLY_RECEIVED','RECEIVED') AND posted_at IS NOT NULL))) OR (kind IN ('RECEIPT','ISSUE','RETURN','TRANSFER_RECEIPT','ADJUSTMENT','REVERSAL') AND ((status IN ('POSTED','REVERSED') AND posted_at IS NOT NULL) OR (status IN ('DRAFT','CANCELLED') AND posted_at IS NULL))) );` |
| [SQL](../../scripts/database/compact-v2/enable-room-remediation.sql) | `ALTER TABLE dbo.inventory_documents DROP CONSTRAINT CK_inventory_documents_approval;` |
| [SQL](../../scripts/database/compact-v2/enable-room-remediation.sql) | `ALTER TABLE dbo.inventory_documents WITH CHECK ADD CONSTRAINT CK_inventory_documents_approval CHECK ( (approved_at IS NULL AND approved_by IS NULL) OR (approved_at IS NOT NULL AND approved_by IS NOT NULL AND (approved_by<>created_by OR (kind='MATERIAL_REQUEST' AND source_work_id IS NOT NULL AND receiving_room_id IS NOT NULL))));` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `ALTER TABLE dbo.inventory_documents DROP CONSTRAINT '+QUOTENAME(@constraint)+N';` |
| [SQL](../../scripts/database/compact-v2/p0-supplies.sql) | `ALTER TABLE dbo.inventory_documents WITH CHECK ADD CONSTRAINT '+QUOTENAME(@constraint)+N' CHECK(('+@definition+N') OR (kind IN(''SUPPLY_ISSUE'',''SUPPLY_RETURN'') AND ((status=''DRAFT'' AND posted_at IS NULL) OR (status=''POSTED'' AND posted_at IS NOT NULL))));` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `ALTER TABLE dbo.inventory_documents DROP CONSTRAINT '+QUOTENAME(@constraint)+N';` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `ALTER TABLE dbo.inventory_documents WITH CHECK ADD CONSTRAINT '+QUOTENAME(@constraint)+N' CHECK(('+@definition+N') OR (kind IN(''REUSABLE_ISSUE'',''REUSABLE_RETURN'') AND ((status=''DRAFT'' AND posted_at IS NULL) OR(status=''POSTED'' AND posted_at IS NOT NULL))));` |

## 5.6.5 `inventory_document_lines`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [InventoryDocumentLine](../../src/HotelOps.Api/Compact/Entities/InventoryDocumentLine.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `line_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_inventory_document_lines PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `document_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `line_no` | `int` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `unit_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `conversion_factor` | `decimal(19,8)` | Không | `Không khai báo` | CREATE |
| `requested_qty` | `decimal(19,6)` | Có | `Không khai báo` | CREATE |
| `approved_qty` | `decimal(19,6)` | Có | `Không khai báo` | CREATE |
| `actual_qty` | `decimal(19,6)` | Không | `DEFAULT 0` | CREATE |
| `base_qty` | `decimal(19,6)` | Không khai báo; kiểm catalog | `CONVERT(decimal(19,6),actual_qty*conversion_factor) PERSISTED` | CREATE |
| `counted_qty` | `decimal(19,6)` | Có | `Không khai báo` | CREATE |
| `expected_qty` | `decimal(19,6)` | Có | `Không khai báo` | CREATE |
| `damaged_qty` | `decimal(19,6)` | Không | `DEFAULT 0` | CREATE |
| `missing_qty` | `decimal(19,6)` | Không | `DEFAULT 0` | CREATE |
| `unit_cost` | `decimal(19,4)` | Có | `Không khai báo` | CREATE |
| `source_line_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `note` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |
| `unit_kind` | `varchar(40)` | Không | `DEFAULT 'UOM'` | CREATE |

### 5.6.5.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_document_lines ADD CONSTRAINT FK_inventory_document_lines_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_document_lines ADD CONSTRAINT FK_inventory_document_lines_document_id FOREIGN KEY (document_id,branch_id) REFERENCES dbo.inventory_documents (document_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_document_lines ADD CONSTRAINT FK_inventory_document_lines_item_id FOREIGN KEY (item_id) REFERENCES dbo.inventory_items (item_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_document_lines ADD CONSTRAINT FK_inventory_document_lines_unit_id FOREIGN KEY (unit_id,unit_kind) REFERENCES dbo.reference_values (reference_id,kind);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_document_lines ADD CONSTRAINT FK_inventory_document_lines_source_item FOREIGN KEY (source_line_id,item_id) REFERENCES dbo.inventory_document_lines (line_id,item_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_document_lines ADD CONSTRAINT CK_inventory_document_lines_unit_kind CHECK (unit_kind='UOM');` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_document_lines ADD CONSTRAINT CK_inventory_document_lines_source CHECK (source_line_id IS NULL OR source_line_id<>line_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inventory_document_lines ADD CONSTRAINT CK_inventory_document_lines_quantity CHECK (line_no>0 AND conversion_factor>0 AND actual_qty>=0 AND damaged_qty>=0 AND missing_qty>=0 AND (requested_qty IS NULL OR requested_qty>=0) AND (approved_qty IS NULL OR approved_qty>=0) AND (counted_qty IS NULL OR counted_qty>=0) AND (expected_qty IS NULL OR expected_qty>=0) AND (unit_cost IS NULL OR unit_cost>=0));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inventory_document_lines_line_id_branch_id ON dbo.inventory_document_lines (line_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inventory_document_lines_document_id_line_no ON dbo.inventory_document_lines (document_id,line_no);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inventory_document_lines_line_id_item_id ON dbo.inventory_document_lines (line_id,item_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inventory_document_lines_line_id_branch_id_item_id ON dbo.inventory_document_lines (line_id,branch_id,item_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inventory_document_lines_line_id_document_id ON dbo.inventory_document_lines (line_id,document_id);` |

## 5.6.6 `stock_movements`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [StockMovement](../../src/HotelOps.Api/Compact/Entities/StockMovement.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `movement_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_stock_movements PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `line_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `signed_base_qty` | `decimal(19,6)` | Không | `Không khai báo` | CREATE |
| `unit_cost` | `decimal(19,4)` | Có | `Không khai báo` | CREATE |
| `reversal_of_movement_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `created_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |

### 5.6.6.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.stock_movements ADD CONSTRAINT FK_stock_movements_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.stock_movements ADD CONSTRAINT FK_stock_movements_warehouse_id FOREIGN KEY (warehouse_id,branch_id) REFERENCES dbo.warehouses (warehouse_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.stock_movements ADD CONSTRAINT FK_stock_movements_line_item FOREIGN KEY (line_id,branch_id,item_id) REFERENCES dbo.inventory_document_lines (line_id,branch_id,item_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.stock_movements ADD CONSTRAINT FK_stock_movements_created_by FOREIGN KEY (created_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.stock_movements ADD CONSTRAINT FK_stock_movements_reversal_of_movement_id FOREIGN KEY (reversal_of_movement_id) REFERENCES dbo.stock_movements (movement_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.stock_movements ADD CONSTRAINT CK_stock_movements_quantity CHECK (signed_base_qty<>0 AND (unit_cost IS NULL OR unit_cost>=0));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.stock_movements ADD CONSTRAINT CK_stock_movements_self CHECK (reversal_of_movement_id IS NULL OR reversal_of_movement_id<>movement_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_stock_movements_movement_id_branch_id ON dbo.stock_movements (movement_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_stock_movements_line_id_warehouse_id ON dbo.stock_movements (line_id,warehouse_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_stock_movements_reversal_of_movement_id ON dbo.stock_movements (reversal_of_movement_id) WHERE reversal_of_movement_id IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE INDEX IX_stock_movements_warehouse_id_item_id_occurred_at ON dbo.stock_movements (warehouse_id,item_id,occurred_at);` |

## 5.6.7 `document_events`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [DocumentEvent](../../src/HotelOps.Api/Compact/Entities/DocumentEvent.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `document_event_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_document_events PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `document_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `line_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `event_type` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `revision_no` | `int` | Không | `DEFAULT 1` | CREATE |
| `actor_user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `quantity_snapshot` | `decimal(19,6)` | Có | `Không khai báo` | CREATE |
| `reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `snapshot_json` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |

### 5.6.7.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.document_events ADD CONSTRAINT FK_document_events_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.document_events ADD CONSTRAINT FK_document_events_document_id FOREIGN KEY (document_id,branch_id) REFERENCES dbo.inventory_documents (document_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.document_events ADD CONSTRAINT FK_document_events_line_document FOREIGN KEY (line_id,document_id) REFERENCES dbo.inventory_document_lines (line_id,document_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.document_events ADD CONSTRAINT FK_document_events_actor_user_id FOREIGN KEY (actor_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.document_events ADD CONSTRAINT CK_document_events_snapshot_json CHECK (snapshot_json IS NULL OR ISJSON(snapshot_json)=1);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.document_events ADD CONSTRAINT CK_document_events_revision CHECK (revision_no>0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_document_events_document_event_id_branch_id ON dbo.document_events (document_event_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_document_events_document_id_actor_user_id_operation_key_line_id ON dbo.document_events (document_id,actor_user_id,operation_key,line_id);` |

<!-- Record of Changes: 28/11/2026; DOCS-F01, DATA-D02; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->
