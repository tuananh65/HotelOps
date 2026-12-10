# 5.15 Chỉ mục table và coverage của patches

[Mục lục SDS](../SDS_HotelOps.md) · [Database](database.md). Namespace Compact/legacy được phân biệt để tránh gộp schema cùng tên.

## 5.15.1 57 bảng Compact

| Table | Từ điển |
|---|---|
| `account_invitations` | [cột và ràng buộc](database-access.md) |
| `asset_events` | [cột và ràng buộc](database-templates-assets.md) |
| `assets` | [cột và ràng buộc](database-templates-assets.md) |
| `attachments` | [cột và ràng buộc](database-workday-requests.md) |
| `audit_logs` | [cột và ràng buộc](database-workday-requests.md) |
| `branches` | [cột và ràng buộc](database-core.md) |
| `checklist_items` | [cột và ràng buộc](database-templates-assets.md) |
| `checklist_templates` | [cột và ràng buộc](database-templates-assets.md) |
| `departments` | [cột và ràng buộc](database-core.md) |
| `document_events` | [cột và ràng buộc](database-stock.md) |
| `inspection_findings` | [cột và ràng buộc](database-work.md) |
| `inventory_document_lines` | [cột và ràng buộc](database-stock.md) |
| `inventory_documents` | [cột và ràng buộc](database-stock.md) |
| `inventory_items` | [cột và ràng buộc](database-stock.md) |
| `inventory_policies` | [cột và ràng buộc](database-stock.md) |
| `item_lifecycle_profiles` | [cột và ràng buộc](database-lifecycle.md) |
| `locations` | [cột và ràng buộc](database-core.md) |
| `memberships` | [cột và ràng buộc](database-access.md) |
| `notifications` | [cột và ràng buộc](database-workday-requests.md) |
| `permissions` | [cột và ràng buộc](database-access.md) |
| `reference_values` | [cột và ràng buộc](database-templates-assets.md) |
| `request_workflow_events` | [cột và ràng buộc](database-workday-requests.md) |
| `request_workflow_lines` | [cột và ràng buộc](database-workday-requests.md) |
| `request_workflows` | [cột và ràng buộc](database-workday-requests.md) |
| `reusable_movements` | [cột và ràng buộc](database-lifecycle.md) |
| `reusable_positions` | [cột và ràng buộc](database-lifecycle.md) |
| `reusable_write_offs` | [cột và ràng buộc](database-lifecycle.md) |
| `role_permissions` | [cột và ràng buộc](database-access.md) |
| `roles` | [cột và ràng buộc](database-access.md) |
| `room_blocks` | [cột và ràng buộc](database-core.md) |
| `room_events` | [cột và ràng buộc](database-core.md) |
| `room_types` | [cột và ràng buộc](database-core.md) |
| `rooms` | [cột và ràng buộc](database-core.md) |
| `staff_batch_balances` | [cột và ràng buộc](database-lifecycle.md) |
| `staff_supply_allocations` | [cột và ràng buộc](database-supplies.md) |
| `staff_supply_balances` | [cột và ràng buộc](database-supplies.md) |
| `staff_supply_ledger` | [cột và ràng buộc](database-supplies.md) |
| `stock_batch_entries` | [cột và ràng buộc](database-lifecycle.md) |
| `stock_batches` | [cột và ràng buộc](database-lifecycle.md) |
| `stock_movements` | [cột và ràng buộc](database-stock.md) |
| `supply_configurations` | [cột và ràng buộc](database-supplies.md) |
| `supply_reservations` | [cột và ràng buộc](database-supplies.md) |
| `supply_stock_documents` | [cột và ràng buộc](database-supplies.md) |
| `user_roles` | [cột và ràng buộc](database-access.md) |
| `user_sessions` | [cột và ràng buộc](database-access.md) |
| `users` | [cột và ràng buộc](database-access.md) |
| `warehouses` | [cột và ràng buộc](database-stock.md) |
| `work_assignments` | [cột và ràng buộc](database-work.md) |
| `work_checklist_items` | [cột và ràng buộc](database-work.md) |
| `work_events` | [cột và ràng buộc](database-work.md) |
| `work_intervals` | [cột và ràng buộc](database-work.md) |
| `work_items` | [cột và ràng buộc](database-work.md) |
| `work_links` | [cột và ràng buộc](database-work.md) |
| `work_templates` | [cột và ràng buộc](database-templates-assets.md) |
| `workday_assignments` | [cột và ràng buộc](database-workday-requests.md) |
| `workday_events` | [cột và ràng buộc](database-workday-requests.md) |
| `workday_shifts` | [cột và ràng buộc](database-workday-requests.md) |

## 5.15.2 27 bảng tạo/tham chiếu trong database/patches

| Table legacy | Phạm vi bằng chứng | Dictionary | Patch |
|---|---|---|---|
| `areas` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-1.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| `incidents` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-1.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| `inventory_items` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-1.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql), [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql), [20261022_maintenance_material_usage_contract.sql](../../database/patches/20261022_maintenance_material_usage_contract.sql) |
| `maintenance_material_usages` | CREATE + DDL ledger | [dictionary](database-legacy-created.md) | [20261022_maintenance_material_usage_contract.sql](../../database/patches/20261022_maintenance_material_usage_contract.sql) |
| `maintenance_work_logs` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-1.md) | [20261022_maintenance_material_usage_contract.sql](../../database/patches/20261022_maintenance_material_usage_contract.sql) |
| `maintenance_works` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-1.md) | [20261022_maintenance_material_usage_contract.sql](../../database/patches/20261022_maintenance_material_usage_contract.sql) |
| `material_fulfillment_lines` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-1.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| `material_fulfillments` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-2.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| `material_replenishment_lines` | CREATE + DDL ledger | [dictionary](database-legacy-created.md) | [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql) |
| `material_replenishment_receipt_lines` | CREATE + DDL ledger | [dictionary](database-legacy-created.md) | [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql) |
| `material_replenishments` | CREATE + DDL ledger | [dictionary](database-legacy-created.md) | [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql) |
| `material_request_approval_cycles` | CREATE + DDL ledger | [dictionary](database-legacy-created.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| `material_request_approval_line_snapshots` | CREATE + DDL ledger | [dictionary](database-legacy-created.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| `material_request_approvals` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-2.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| `material_request_lines` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-2.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql), [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql) |
| `material_requests` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-2.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| `rooms` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-2.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| `stock_document_lines` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-2.md) | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql), [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql), [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql), [20261022_maintenance_material_usage_contract.sql](../../database/patches/20261022_maintenance_material_usage_contract.sql) |
| `stock_documents` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-3.md) | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql) |
| `stock_receipt_line_details` | CREATE + DDL ledger | [dictionary](database-legacy-created.md) | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql) |
| `stock_return_line_details` | CREATE + DDL ledger | [dictionary](database-legacy-created.md) | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql) |
| `stock_thresholds` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-3.md) | [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql) |
| `stock_transfer_receipt_lines` | CREATE + DDL ledger | [dictionary](database-legacy-created.md) | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql) |
| `stock_transfer_receipts` | CREATE + DDL ledger | [dictionary](database-legacy-created.md) | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql) |
| `units_of_measure` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-3.md) | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql), [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql), [20261022_maintenance_material_usage_contract.sql](../../database/patches/20261022_maintenance_material_usage_contract.sql) |
| `users` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-3.md) | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql), [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql), [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql) |
| `warehouses` | Bảng nền: EF mapping; không có CREATE gốc trong patch | [dictionary](database-legacy-referenced-3.md) | [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql) |
