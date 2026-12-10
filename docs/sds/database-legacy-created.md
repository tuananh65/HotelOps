# 5.10 Từ điển vật lý — legacy-created

[Mục lục SDS](../SDS_HotelOps.md) · [Phương pháp và chuỗi SQL](database.md).

Cột lấy từ CREATE và ADD có nguồn; constraint/index là **ledger DDL theo thứ tự file**, có thể gồm DROP/replace hoặc SQL động. Không coi ledger là catalog constraints cuối đã áp dụng. `Không khai báo` không đồng nghĩa DB live không có default. Không chạy SQL trong tác vụ tài liệu.

## 5.10.1 `stock_transfer_receipts`

[SQL CREATE](../../database/patches/20261019_inventory_contract.sql) — schema legacy, không phải Compact

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `transfer_receipt_id` | `bigint` | Không | `IDENTITY(1,1)` | CREATE |
| `transfer_document_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `received_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `received_at` | `datetime2(7)` | Không | `Không khai báo` | CREATE |
| `note` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |

### 5.10.1.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT PK_stock_transfer_receipts PRIMARY KEY (transfer_receipt_id)` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT FK_stock_transfer_receipts_document FOREIGN KEY (transfer_document_id) REFERENCES dbo.stock_documents(document_id)` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT FK_stock_transfer_receipts_user FOREIGN KEY (received_by) REFERENCES dbo.users(user_id)` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CREATE INDEX IX_stock_transfer_receipts_document ON dbo.stock_transfer_receipts(transfer_document_id, transfer_receipt_id);` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CREATE INDEX IX_stock_transfer_receipts_received_by ON dbo.stock_transfer_receipts(received_by);` |

## 5.10.2 `stock_transfer_receipt_lines`

[SQL CREATE](../../database/patches/20261019_inventory_contract.sql) — schema legacy, không phải Compact

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `transfer_receipt_line_id` | `bigint` | Không | `IDENTITY(1,1)` | CREATE |
| `transfer_receipt_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `transfer_line_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `received_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |
| `damaged_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |
| `missing_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |
| `note` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |

### 5.10.2.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT PK_stock_transfer_receipt_lines PRIMARY KEY (transfer_receipt_line_id)` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT FK_stock_transfer_receipt_lines_receipt FOREIGN KEY (transfer_receipt_id) REFERENCES dbo.stock_transfer_receipts(transfer_receipt_id)` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT FK_stock_transfer_receipt_lines_line FOREIGN KEY (transfer_line_id) REFERENCES dbo.stock_document_lines(line_id)` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CREATE INDEX IX_stock_transfer_receipt_lines_receipt ON dbo.stock_transfer_receipt_lines(transfer_receipt_id);` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CREATE INDEX IX_stock_transfer_receipt_lines_transfer_line ON dbo.stock_transfer_receipt_lines(transfer_line_id) INCLUDE (received_qty, damaged_qty, missing_qty);` |

## 5.10.3 `stock_receipt_line_details`

[SQL CREATE](../../database/patches/20261019_inventory_contract.sql) — schema legacy, không phải Compact

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `stock_document_line_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `rejected_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |
| `damaged_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |
| `discrepancy_reason` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |

### 5.10.3.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT PK_stock_receipt_line_details PRIMARY KEY (stock_document_line_id)` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT FK_stock_receipt_line_details_line FOREIGN KEY (stock_document_line_id) REFERENCES dbo.stock_document_lines(line_id)` |

## 5.10.4 `stock_return_line_details`

[SQL CREATE](../../database/patches/20261019_inventory_contract.sql) — schema legacy, không phải Compact

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `stock_document_line_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `original_issue_line_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `damaged_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |
| `note` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |

### 5.10.4.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT PK_stock_return_line_details PRIMARY KEY (stock_document_line_id)` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT FK_stock_return_line_details_line FOREIGN KEY (stock_document_line_id) REFERENCES dbo.stock_document_lines(line_id)` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CONSTRAINT FK_stock_return_line_details_original FOREIGN KEY (original_issue_line_id) REFERENCES dbo.stock_document_lines(line_id)` |
| [SQL](../../database/patches/20261019_inventory_contract.sql) | `CREATE INDEX IX_stock_return_line_details_original ON dbo.stock_return_line_details(original_issue_line_id);` |

## 5.10.5 `material_request_approval_cycles`

[SQL CREATE](../../database/patches/20261020_material_request_contract.sql) — schema legacy, không phải Compact

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `approval_cycle_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `request_id` | `bigint` | Không | `CONSTRAINT FK_mr_cycles_request REFERENCES dbo.material_requests(request_id)` | CREATE |
| `revision_no` | `int` | Không | `Không khai báo` | CREATE |
| `submitted_by` | `bigint` | Không | `CONSTRAINT FK_mr_cycles_submitter REFERENCES dbo.users(user_id)` | CREATE |
| `assigned_approver_id` | `bigint` | Không | `CONSTRAINT FK_mr_cycles_approver REFERENCES dbo.users(user_id)` | CREATE |
| `status` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `submitted_at` | `datetime2(7)` | Không | `Không khai báo` | CREATE |
| `resolved_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |

### 5.10.5.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../database/patches/20261020_material_request_contract.sql) | `CONSTRAINT UQ_mr_cycles_revision UNIQUE(request_id,revision_no)` |
| [SQL](../../database/patches/20261020_material_request_contract.sql) | `CONSTRAINT CK_mr_cycles_status CHECK(status IN('PENDING','NEEDS_INFORMATION','APPROVED','REJECTED','SUPERSEDED'))` |
| [SQL](../../database/patches/20261020_material_request_contract.sql) | `CONSTRAINT CK_mr_cycles_revision CHECK(revision_no>0)` |
| [SQL](../../database/patches/20261020_material_request_contract.sql) | `CONSTRAINT CK_mr_cycles_segregation CHECK(submitted_by<>assigned_approver_id)` |

## 5.10.6 `material_request_approval_line_snapshots`

[SQL CREATE](../../database/patches/20261020_material_request_contract.sql) — schema legacy, không phải Compact

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `snapshot_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `approval_cycle_id` | `bigint` | Không | `CONSTRAINT FK_mr_snapshots_cycle REFERENCES dbo.material_request_approval_cycles(approval_cycle_id)` | CREATE |
| `request_line_id` | `bigint` | Không | `CONSTRAINT FK_mr_snapshots_line REFERENCES dbo.material_request_lines(line_id)` | CREATE |
| `line_no` | `int` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `CONSTRAINT FK_mr_snapshots_item REFERENCES dbo.inventory_items(item_id)` | CREATE |
| `uom_id` | `bigint` | Không | `CONSTRAINT FK_mr_snapshots_uom REFERENCES dbo.units_of_measure(uom_id)` | CREATE |
| `requested_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |
| `approved_qty` | `decimal(18,3)` | Có | `Không khai báo` | CREATE |
| `note` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |

### 5.10.6.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../database/patches/20261020_material_request_contract.sql) | `CONSTRAINT UQ_mr_snapshots_line UNIQUE(approval_cycle_id,request_line_id)` |
| [SQL](../../database/patches/20261020_material_request_contract.sql) | `CONSTRAINT CK_mr_snapshots_qty CHECK(requested_qty>0 AND (approved_qty IS NULL OR (approved_qty>=0 AND approved_qty<=requested_qty)))` |

## 5.10.7 `material_replenishments`

[SQL CREATE](../../database/patches/20261021_replenishment_contract.sql) — schema legacy, không phải Compact

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `replenishment_id` | `bigint` | Không | `IDENTITY CONSTRAINT PK_material_replenishments PRIMARY KEY` | CREATE |
| `replenishment_no` | `varchar(50)` | Không | `CONSTRAINT UQ_replenishment_no UNIQUE` | CREATE |
| `warehouse_id` | `bigint` | Không | `CONSTRAINT FK_replenishments_warehouse REFERENCES dbo.warehouses(warehouse_id)` | CREATE |
| `requested_by` | `bigint` | Không | `CONSTRAINT FK_replenishments_requester REFERENCES dbo.users(user_id)` | CREATE |
| `supplier_name` | `nvarchar(200)` | Có | `Không khai báo` | CREATE |
| `expected_on` | `date` | Có | `Không khai báo` | CREATE |
| `status` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `closed_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `closed_by` | `bigint` | Có | `CONSTRAINT FK_replenishments_closer REFERENCES dbo.users(user_id)` | CREATE |
| `close_reason` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `created_at` | `datetime2(7)` | Không | `Không khai báo` | CREATE |
| `updated_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.10.7.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CONSTRAINT UQ_replenishments_warehouse UNIQUE(replenishment_id,warehouse_id)` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CONSTRAINT CK_replenishments_status CHECK(status IN('REQUESTED','PARTIALLY_RECEIVED','FULLY_RECEIVED','CLOSED'))` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CONSTRAINT CK_replenishments_closure CHECK( (status='CLOSED' AND closed_at IS NOT NULL AND closed_by IS NOT NULL AND LEN(LTRIM(RTRIM(close_reason)))>=10 AND close_reason IS NOT NULL) OR (status<>'CLOSED' AND closed_at IS NULL AND closed_by IS NULL AND close_reason IS NULL))` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE INDEX IX_replenishments_tracking ON dbo.material_replenishments(warehouse_id,status,expected_on,replenishment_id);` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE INDEX IX_material_replenishments_closed_by ON dbo.material_replenishments(closed_by);` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE INDEX IX_material_replenishments_requested_by ON dbo.material_replenishments(requested_by);` |

## 5.10.8 `material_replenishment_lines`

[SQL CREATE](../../database/patches/20261021_replenishment_contract.sql) — schema legacy, không phải Compact

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `replenishment_line_id` | `bigint` | Không | `IDENTITY CONSTRAINT PK_material_replenishment_lines PRIMARY KEY` | CREATE |
| `replenishment_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `line_no` | `int` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `CONSTRAINT FK_replenishment_lines_item REFERENCES dbo.inventory_items(item_id)` | CREATE |
| `base_uom_id` | `bigint` | Không | `CONSTRAINT FK_replenishment_lines_uom REFERENCES dbo.units_of_measure(uom_id)` | CREATE |
| `requested_base_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |
| `received_base_qty` | `decimal(18,3)` | Không | `CONSTRAINT DF_replenishment_lines_received DEFAULT(0)` | CREATE |
| `source_type` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `source_threshold_id` | `bigint` | Có | `CONSTRAINT FK_replenishment_lines_threshold REFERENCES dbo.stock_thresholds(threshold_id)` | CREATE |
| `source_material_request_line_id` | `bigint` | Có | `CONSTRAINT FK_replenishment_lines_request_line REFERENCES dbo.material_request_lines(line_id)` | CREATE |
| `is_open_coverage` | `bit` | Không | `Không khai báo` | CREATE |
| `note` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |

### 5.10.8.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CONSTRAINT FK_replenishment_lines_owner FOREIGN KEY(replenishment_id,warehouse_id) REFERENCES dbo.material_replenishments(replenishment_id,warehouse_id)` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CONSTRAINT UQ_replenishment_lines_number UNIQUE(replenishment_id,line_no)` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CONSTRAINT CK_replenishment_lines_quantities CHECK(line_no>0 AND requested_base_qty>0 AND received_base_qty>=0 AND received_base_qty<=requested_base_qty)` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CONSTRAINT CK_replenishment_lines_source CHECK( (source_type='LOW_STOCK' AND source_threshold_id IS NOT NULL AND source_material_request_line_id IS NULL) OR (source_type='MATERIAL_REQUEST_SHORTAGE' AND source_material_request_line_id IS NOT NULL AND source_threshold_id IS NULL))` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE UNIQUE INDEX UX_replenishment_active_coverage ON dbo.material_replenishment_lines(warehouse_id,item_id) WHERE is_open_coverage=1;` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE INDEX IX_replenishment_lines_threshold ON dbo.material_replenishment_lines(source_threshold_id);` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE INDEX IX_replenishment_lines_request_line ON dbo.material_replenishment_lines(source_material_request_line_id);` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE INDEX IX_material_replenishment_lines_base_uom_id ON dbo.material_replenishment_lines(base_uom_id);` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE INDEX IX_material_replenishment_lines_item_id ON dbo.material_replenishment_lines(item_id);` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE INDEX IX_material_replenishment_lines_replenishment_id_warehouse_id ON dbo.material_replenishment_lines(replenishment_id,warehouse_id);` |

## 5.10.9 `material_replenishment_receipt_lines`

[SQL CREATE](../../database/patches/20261021_replenishment_contract.sql) — schema legacy, không phải Compact

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `replenishment_receipt_line_id` | `bigint` | Không | `IDENTITY CONSTRAINT PK_material_replenishment_receipt_lines PRIMARY KEY` | CREATE |
| `replenishment_line_id` | `bigint` | Không | `CONSTRAINT FK_replenishment_receipts_owner REFERENCES dbo.material_replenishment_lines(replenishment_line_id)` | CREATE |
| `stock_document_line_id` | `bigint` | Không | `CONSTRAINT FK_replenishment_receipts_stock_line REFERENCES dbo.stock_document_lines(line_id)` | CREATE |
| `credited_base_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |
| `linked_at` | `datetime2(7)` | Không | `Không khai báo` | CREATE |
| `linked_by` | `bigint` | Không | `CONSTRAINT FK_replenishment_receipts_actor REFERENCES dbo.users(user_id)` | CREATE |

### 5.10.9.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CONSTRAINT UQ_replenishment_receipt_stock_line UNIQUE(stock_document_line_id)` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CONSTRAINT CK_replenishment_receipts_credit CHECK(credited_base_qty>0)` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE INDEX IX_replenishment_receipts_owner ON dbo.material_replenishment_receipt_lines(replenishment_line_id);` |
| [SQL](../../database/patches/20261021_replenishment_contract.sql) | `CREATE INDEX IX_material_replenishment_receipt_lines_linked_by ON dbo.material_replenishment_receipt_lines(linked_by);` |

## 5.10.10 `maintenance_material_usages`

[SQL CREATE](../../database/patches/20261022_maintenance_material_usage_contract.sql) — schema legacy, không phải Compact

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `usage_id` | `bigint` | Không | `IDENTITY CONSTRAINT PK_maintenance_material_usages PRIMARY KEY` | CREATE |
| `maintenance_work_id` | `bigint` | Không | `CONSTRAINT FK_material_usages_work REFERENCES dbo.maintenance_works(maintenance_work_id)` | CREATE |
| `maintenance_work_log_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `stock_document_line_id` | `bigint` | Không | `CONSTRAINT FK_material_usages_issue_line REFERENCES dbo.stock_document_lines(line_id)` | CREATE |
| `item_id` | `bigint` | Không | `CONSTRAINT FK_material_usages_item REFERENCES dbo.inventory_items(item_id)` | CREATE |
| `base_uom_id` | `bigint` | Không | `CONSTRAINT FK_material_usages_base_uom REFERENCES dbo.units_of_measure(uom_id)` | CREATE |
| `uom_id` | `bigint` | Không | `CONSTRAINT FK_material_usages_uom REFERENCES dbo.units_of_measure(uom_id)` | CREATE |
| `used_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |
| `conversion_factor` | `decimal(18,6)` | Không | `Không khai báo` | CREATE |
| `used_base_qty` | `decimal(18,3)` | Không | `Không khai báo` | CREATE |

### 5.10.10.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../database/patches/20261022_maintenance_material_usage_contract.sql) | `CONSTRAINT FK_material_usages_log_work FOREIGN KEY(maintenance_work_log_id,maintenance_work_id) REFERENCES dbo.maintenance_work_logs(log_id,maintenance_work_id)` |
| [SQL](../../database/patches/20261022_maintenance_material_usage_contract.sql) | `CONSTRAINT UQ_material_usages_log_issue UNIQUE(maintenance_work_log_id,stock_document_line_id)` |
| [SQL](../../database/patches/20261022_maintenance_material_usage_contract.sql) | `CONSTRAINT CK_material_usages_quantity CHECK(used_qty>0 AND conversion_factor>0 AND used_base_qty>0 AND used_base_qty=used_qty*conversion_factor)` |
| [SQL](../../database/patches/20261022_maintenance_material_usage_contract.sql) | `CONSTRAINT CK_material_usages_base_factor CHECK(uom_id<>base_uom_id OR conversion_factor=1)` |
| [SQL](../../database/patches/20261022_maintenance_material_usage_contract.sql) | `CREATE INDEX IX_material_usages_work_history ON dbo.maintenance_material_usages(maintenance_work_id,usage_id);` |
| [SQL](../../database/patches/20261022_maintenance_material_usage_contract.sql) | `CREATE INDEX IX_material_usages_issue_capacity ON dbo.maintenance_material_usages(stock_document_line_id,usage_id) INCLUDE(used_base_qty);` |
| [SQL](../../database/patches/20261022_maintenance_material_usage_contract.sql) | `CREATE INDEX IX_material_usages_log_work ON dbo.maintenance_material_usages(maintenance_work_log_id,maintenance_work_id);` |
| [SQL](../../database/patches/20261022_maintenance_material_usage_contract.sql) | `CREATE INDEX IX_material_usages_item ON dbo.maintenance_material_usages(item_id);` |
| [SQL](../../database/patches/20261022_maintenance_material_usage_contract.sql) | `CREATE INDEX IX_material_usages_base_uom ON dbo.maintenance_material_usages(base_uom_id);` |
| [SQL](../../database/patches/20261022_maintenance_material_usage_contract.sql) | `CREATE INDEX IX_material_usages_uom ON dbo.maintenance_material_usages(uom_id);` |

<!-- Record of Changes: 28/11/2026; DOCS-F01; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->
