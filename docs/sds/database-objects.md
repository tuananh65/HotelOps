# 5.12 Views, triggers, procedures và functions

[Mục lục SDS](../SDS_HotelOps.md) · [Database](database.md). Các dòng lặp tên là định nghĩa lại qua delta, không cộng thành nhiều object live. Chỉ chuỗi renderer và bốn patch; SQL khác trong repo đã kiểm kê ở Bước 1 nhưng không tự thuộc deployment hiện hành.

| Loại | Tên | Target trigger | Nguồn | Nhánh |
|---|---|---|---|---|
| TRIGGER | `TR_locations_hierarchy` | `dbo.locations` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_rooms_cycle` | `dbo.rooms` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_work_items_relations` | `dbo.work_items` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_findings_kind` | `dbo.inspection_findings` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_checklist_template_immutable` | `dbo.checklist_templates` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_checklist_items_immutable` | `dbo.checklist_items` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_stock_movements_immutable` | `dbo.stock_movements` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_stock_movements_posted` | `dbo.stock_movements` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_inventory_documents_posted` | `dbo.inventory_documents` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_inventory_lines_posted` | `dbo.inventory_document_lines` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_work_events_immutable` | `dbo.work_events` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_room_events_immutable` | `dbo.room_events` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_document_events_immutable` | `dbo.document_events` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_asset_events_immutable` | `dbo.asset_events` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_audit_logs_immutable` | `dbo.audit_logs` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| VIEW | `v_stock_balances` | `` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| VIEW | `v_inventory_document_totals` | `` | [scripts/database/compact-v2/02_Integrity.sql](../../scripts/database/compact-v2/02_Integrity.sql) | Compact |
| TRIGGER | `TR_stock_movements_quantity` | `dbo.stock_movements` | [scripts/database/compact-v2/03_DocumentGuards.sql](../../scripts/database/compact-v2/03_DocumentGuards.sql) | Compact |
| TRIGGER | `TR_work_intervals_assignment` | `dbo.work_intervals` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| TRIGGER | `TR_work_assignments_open_time` | `dbo.work_assignments` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| TRIGGER | `TR_work_intervals_no_delete` | `dbo.work_intervals` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| TRIGGER | `TR_work_items_review` | `dbo.work_items` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| TRIGGER | `TR_inspection_results_final` | `dbo.work_checklist_items` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| TRIGGER | `TR_work_events_handover` | `dbo.work_events` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| VIEW | `v_work_duration` | `` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| VIEW | `v_backlog_handovers` | `` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| VIEW | `v_room_readiness` | `` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| TRIGGER | `TR_rooms_ready_admission` | `dbo.rooms` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| VIEW | `v_material_fulfillment` | `` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| TRIGGER | `TR_material_issue_approval` | `dbo.stock_movements` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| TRIGGER | `TR_material_approved_lines` | `dbo.inventory_document_lines` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| TRIGGER | `TR_findings_passed` | `dbo.inspection_findings` | [scripts/database/compact-v2/04_Level2.sql](../../scripts/database/compact-v2/04_Level2.sql) | Compact |
| TRIGGER | `TR_workday_events_immutable` | `dbo.workday_events` | [scripts/database/compact-v2/06_Workday.sql](../../scripts/database/compact-v2/06_Workday.sql) | Compact |
| TRIGGER | `TR_inventory_documents_posted` | `dbo.inventory_documents` | [scripts/database/compact-v2/enable-room-remediation.sql](../../scripts/database/compact-v2/enable-room-remediation.sql) | Compact |
| TRIGGER | `TR_supply_configuration_immutable` | `dbo.supply_configurations` | [scripts/database/compact-v2/p0-supplies.sql](../../scripts/database/compact-v2/p0-supplies.sql) | Compact |
| TRIGGER | `TR_supply_allocation_scope` | `dbo.staff_supply_allocations` | [scripts/database/compact-v2/p0-supplies.sql](../../scripts/database/compact-v2/p0-supplies.sql) | Compact |
| TRIGGER | `TR_supply_balance_scope` | `dbo.staff_supply_balances` | [scripts/database/compact-v2/p0-supplies.sql](../../scripts/database/compact-v2/p0-supplies.sql) | Compact |
| TRIGGER | `TR_supply_reservation_scope` | `dbo.supply_reservations` | [scripts/database/compact-v2/p0-supplies.sql](../../scripts/database/compact-v2/p0-supplies.sql) | Compact |
| TRIGGER | `TR_supply_stock_provenance` | `dbo.stock_movements` | [scripts/database/compact-v2/p0-supplies.sql](../../scripts/database/compact-v2/p0-supplies.sql) | Compact |
| TRIGGER | `TR_supply_ledger_immutable` | `dbo.staff_supply_ledger` | [scripts/database/compact-v2/p0-supplies.sql](../../scripts/database/compact-v2/p0-supplies.sql) | Compact |
| TRIGGER | `TR_supply_documents_immutable` | `dbo.supply_stock_documents` | [scripts/database/compact-v2/p0-supplies.sql](../../scripts/database/compact-v2/p0-supplies.sql) | Compact |
| VIEW | `v_room_readiness` | `` | [scripts/database/compact-v2/p0-readiness.sql](../../scripts/database/compact-v2/p0-readiness.sql) | Compact |
| TRIGGER | `TR_request_workflow_provenance` | `dbo.request_workflows` | [scripts/database/compact-v2/p0-requests.sql](../../scripts/database/compact-v2/p0-requests.sql) | Compact |
| TRIGGER | `TR_request_lines_provenance` | `dbo.request_workflow_lines` | [scripts/database/compact-v2/p0-requests.sql](../../scripts/database/compact-v2/p0-requests.sql) | Compact |
| TRIGGER | `TR_request_events_immutable` | `dbo.request_workflow_events` | [scripts/database/compact-v2/p0-requests.sql](../../scripts/database/compact-v2/p0-requests.sql) | Compact |
| TRIGGER | `TR_request_receipt_approved` | `dbo.inventory_documents` | [scripts/database/compact-v2/p0-requests.sql](../../scripts/database/compact-v2/p0-requests.sql) | Compact |
| TRIGGER | `TR_supply_reservation_scope` | `dbo.supply_reservations` | [scripts/database/compact-v2/v2-assessment-guards.sql](../../scripts/database/compact-v2/v2-assessment-guards.sql) | Compact |
| TRIGGER | `TR_supply_configuration_immutable` | `dbo.supply_configurations` | [scripts/database/compact-v2/v2-reusable-shift-configuration.sql](../../scripts/database/compact-v2/v2-reusable-shift-configuration.sql) | Compact |

## 5.12.1 `v_backlog_handovers`

[Read model](../../src/HotelOps.Api/Compact/Entities/VBacklogHandover.cs) · [Keyless mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | CLR | Cấu hình |
|---|---|---|
| `work_event_id` | `long` | `.HasColumnName("work_event_id")` |
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `work_id` | `long` | `.HasColumnName("work_id")` |
| `sender_user_id` | `long` | `.HasColumnName("sender_user_id")` |
| `recipient_user_id` | `long?` | `.HasColumnName("recipient_user_id")` |
| `reason` | `string?` | `.HasColumnName("reason")` |
| `occurred_at` | `DateTime` | `.HasColumnName("occurred_at")` |
| `decision` | `string?` | `.HasMaxLength(60) .IsUnicode(false) .HasColumnName("decision")` |
| `decided_at` | `DateTime?` | `.HasColumnName("decided_at")` |

## 5.12.2 `v_inventory_document_totals`

[Read model](../../src/HotelOps.Api/Compact/Entities/VInventoryDocumentTotal.cs) · [Keyless mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | CLR | Cấu hình |
|---|---|---|
| `document_id` | `long` | `.HasColumnName("document_id")` |
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `kind` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasColumnName("kind")` |
| `status` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasColumnName("status")` |
| `line_count` | `long?` | `.HasColumnName("line_count")` |
| `base_qty` | `decimal?` | `.HasColumnType("decimal(38, 6)") .HasColumnName("base_qty")` |
| `total_cost` | `decimal?` | `.HasColumnType("decimal(38, 9)") .HasColumnName("total_cost")` |

## 5.12.3 `v_material_fulfillment`

[Read model](../../src/HotelOps.Api/Compact/Entities/VMaterialFulfillment.cs) · [Keyless mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | CLR | Cấu hình |
|---|---|---|
| `document_id` | `long` | `.HasColumnName("document_id")` |
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `line_id` | `long` | `.HasColumnName("line_id")` |
| `item_id` | `long` | `.HasColumnName("item_id")` |
| `requested_qty` | `decimal?` | `.HasColumnType("decimal(19, 6)") .HasColumnName("requested_qty")` |
| `approved_qty` | `decimal?` | `.HasColumnType("decimal(19, 6)") .HasColumnName("approved_qty")` |
| `conversion_factor` | `decimal` | `.HasColumnType("decimal(19, 8)") .HasColumnName("conversion_factor")` |
| `issued_base_qty` | `decimal?` | `.HasColumnType("decimal(38, 6)") .HasColumnName("issued_base_qty")` |
| `missing_base_qty` | `decimal?` | `.HasColumnType("decimal(38, 6)") .HasColumnName("missing_base_qty")` |

## 5.12.4 `v_room_readiness`

[Read model](../../src/HotelOps.Api/Compact/Entities/VRoomReadiness.cs) · [Keyless mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | CLR | Cấu hình |
|---|---|---|
| `room_id` | `long` | `.HasColumnName("room_id")` |
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `operational_status` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasColumnName("operational_status")` |
| `turnover_no` | `int` | `.HasColumnName("turnover_no")` |
| `is_occupied` | `bool?` | `.HasColumnName("is_occupied")` |
| `readiness` | `string` | `.HasMaxLength(20) .IsUnicode(false) .HasColumnName("readiness")` |

## 5.12.5 `v_stock_balances`

[Read model](../../src/HotelOps.Api/Compact/Entities/VStockBalance.cs) · [Keyless mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | CLR | Cấu hình |
|---|---|---|
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `warehouse_id` | `long` | `.HasColumnName("warehouse_id")` |
| `item_id` | `long` | `.HasColumnName("item_id")` |
| `base_qty` | `decimal?` | `.HasColumnType("decimal(38, 6)") .HasColumnName("base_qty")` |

## 5.12.6 `v_work_duration`

[Read model](../../src/HotelOps.Api/Compact/Entities/VWorkDuration.cs) · [Keyless mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | CLR | Cấu hình |
|---|---|---|
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `work_id` | `long` | `.HasColumnName("work_id")` |
| `user_id` | `long` | `.HasColumnName("user_id")` |
| `completed_seconds` | `long?` | `.HasColumnName("completed_seconds")` |
| `open_intervals` | `int?` | `.HasColumnName("open_intervals")` |
