# 5.11.1 Bảng nền được patch legacy tham chiếu

[Mục lục SDS](../SDS_HotelOps.md) · [Database](database.md). Không có CREATE của các bảng này trong bốn patch; bảng dưới ghi **kiểu CLR + cấu hình EF chính xác**, không đoán kiểu SQL/nullable/default ở catalog. Đây là giới hạn OI-03. Cấu hình HasColumnType/HasMaxLength/HasDefaultValue nếu có được giữ nguyên; nullable `?` là ở model.

## 5.11.1.1 `areas`

[Area](../../src/HotelOps.Api/Entities/Area.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261020_material_request_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `area_id` | `long` | `.HasColumnName("area_id")` |
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `floor_id` | `long?` | `.HasColumnName("floor_id")` |
| `area_code` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasColumnName("area_code")` |
| `area_name` | `string` | `.HasMaxLength(150) .HasColumnName("area_name")` |
| `description` | `string?` | `.HasColumnName("description")` |
| `is_active` | `bool` | `.HasDefaultValue(true) .HasColumnName("is_active")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.AreaId).HasName("PK__areas__985D6D6B56C7E2CB");`
- `entity.HasIndex(e => new { e.BranchId, e.AreaCode }, "areas_index_1").IsUnique();`
- `entity.HasOne(d => d.Branch).WithMany(p => p.Areas) .HasForeignKey(d => d.BranchId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_areas_branch_id");`
- `entity.HasOne(d => d.Floor).WithMany(p => p.Areas) .HasForeignKey(d => d.FloorId) .HasConstraintName("FK_areas_floor_id");`

## 5.11.1.2 `incidents`

[Incident](../../src/HotelOps.Api/Entities/Incident.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261020_material_request_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `incident_id` | `long` | `.HasColumnName("incident_id")` |
| `incident_no` | `string` | `.HasMaxLength(40) .IsUnicode(false) .HasColumnName("incident_no")` |
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `room_id` | `long?` | `.HasColumnName("room_id")` |
| `area_id` | `long?` | `.HasColumnName("area_id")` |
| `asset_id` | `long?` | `.HasColumnName("asset_id")` |
| `incident_title` | `string` | `.HasMaxLength(200) .HasColumnName("incident_title")` |
| `description` | `string` | `.HasColumnName("description")` |
| `severity_id` | `long?` | `.HasColumnName("severity_id")` |
| `priority_id` | `long?` | `.HasColumnName("priority_id")` |
| `status` | `string` | `.HasMaxLength(40) .IsUnicode(false) .HasDefaultValue("OPEN") .HasColumnName("status")` |
| `reported_by` | `long` | `.HasColumnName("reported_by")` |
| `discovered_at` | `DateTime` | `.HasColumnName("discovered_at")` |
| `reported_at` | `DateTime` | `.HasColumnName("reported_at")` |
| `resolved_at` | `DateTime?` | `.HasColumnName("resolved_at")` |
| `closed_at` | `DateTime?` | `.HasColumnName("closed_at")` |
| `closure_note` | `string?` | `.HasColumnName("closure_note")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.IncidentId).HasName("PK__incident__E6C40DA303F8965B");`
- `entity.HasIndex(e => e.IncidentNo, "UQ__incident__E6C4CAB931AE8E72").IsUnique();`
- `entity.HasIndex(e => new { e.BranchId, e.Status }, "incidents_index_14");`
- `entity.HasIndex(e => new { e.RoomId, e.ReportedAt }, "incidents_index_15");`
- `entity.HasOne(d => d.Area).WithMany(p => p.Incidents) .HasForeignKey(d => d.AreaId) .HasConstraintName("FK_incidents_area_id");`
- `entity.HasOne(d => d.Asset).WithMany(p => p.Incidents) .HasForeignKey(d => d.AssetId) .HasConstraintName("FK_incidents_asset_id");`
- `entity.HasOne(d => d.Branch).WithMany(p => p.Incidents) .HasForeignKey(d => d.BranchId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_incidents_branch_id");`
- `entity.HasOne(d => d.Priority).WithMany(p => p.IncidentPriorities) .HasForeignKey(d => d.PriorityId) .HasConstraintName("FK_incidents_priority_id");`
- `entity.HasOne(d => d.ReportedByNavigation).WithMany(p => p.Incidents) .HasForeignKey(d => d.ReportedBy) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_incidents_reported_by");`
- `entity.HasOne(d => d.Room).WithMany(p => p.Incidents) .HasForeignKey(d => d.RoomId) .HasConstraintName("FK_incidents_room_id");`
- `entity.HasOne(d => d.Severity).WithMany(p => p.IncidentSeverities) .HasForeignKey(d => d.SeverityId) .HasConstraintName("FK_incidents_severity_id");`

## 5.11.1.3 `inventory_items`

[InventoryItem](../../src/HotelOps.Api/Entities/InventoryItem.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261020_material_request_contract.sql), [patch](../../database/patches/20261021_replenishment_contract.sql), [patch](../../database/patches/20261022_maintenance_material_usage_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `item_id` | `long` | `.HasColumnName("item_id")` |
| `item_code` | `string` | `.HasMaxLength(50) .IsUnicode(false) .HasColumnName("item_code")` |
| `item_name` | `string` | `.HasMaxLength(200) .HasColumnName("item_name")` |
| `category_id` | `long` | `.HasColumnName("category_id")` |
| `base_uom_id` | `long` | `.HasColumnName("base_uom_id")` |
| `description` | `string?` | `.HasColumnName("description")` |
| `specification` | `string?` | `.HasColumnName("specification")` |
| `is_consumable` | `bool` | `.HasDefaultValue(true) .HasColumnName("is_consumable")` |
| `is_active` | `bool` | `.HasDefaultValue(true) .HasColumnName("is_active")` |
| `created_at` | `DateTime?` | `.HasColumnName("created_at")` |
| `updated_at` | `DateTime?` | `.HasColumnName("updated_at")` |
| `row_version` | `byte[]` | `.IsRowVersion() .IsConcurrencyToken() .HasColumnName("row_version")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.ItemId).HasName("PK__inventor__52020FDD14FA6F3D");`
- `entity.HasIndex(e => e.ItemCode, "UQ__inventor__4A67201E314B119B").IsUnique();`
- `entity.HasOne(d => d.BaseUom).WithMany(p => p.InventoryItems) .HasForeignKey(d => d.BaseUomId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_inventory_items_base_uom_id");`
- `entity.HasOne(d => d.Category).WithMany(p => p.InventoryItems) .HasForeignKey(d => d.CategoryId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_inventory_items_category_id");`

## 5.11.1.4 `maintenance_work_logs`

[MaintenanceWorkLog](../../src/HotelOps.Api/Entities/MaintenanceWorkLog.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261022_maintenance_material_usage_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `log_id` | `long` | `.HasColumnName("log_id")` |
| `maintenance_work_id` | `long` | `.HasColumnName("maintenance_work_id")` |
| `work_note` | `string` | `.HasColumnName("work_note")` |
| `spent_minutes` | `int` | `.HasColumnName("spent_minutes")` |
| `material_issue_id` | `long?` | `.HasColumnName("material_issue_id")` |
| `status` | `string?` | `.HasMaxLength(30) .IsUnicode(false) .HasColumnName("status")` |
| `logged_by` | `long` | `.HasColumnName("logged_by")` |
| `logged_at` | `DateTime` | `.HasColumnName("logged_at")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.LogId).HasName("PK__maintena__9E2397E041AC2DA9");`
- `entity.HasIndex(e => new { e.LogId, e.MaintenanceWorkId }, "UQ_maintenance_logs_work").IsUnique();`
- `entity.HasOne(d => d.LoggedByNavigation).WithMany(p => p.MaintenanceWorkLogs) .HasForeignKey(d => d.LoggedBy) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_maintenance_work_logs_logged_by");`
- `entity.HasOne(d => d.MaintenanceWork).WithMany(p => p.MaintenanceWorkLogs) .HasForeignKey(d => d.MaintenanceWorkId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_maintenance_work_logs_maintenance_work_id");`
- `entity.HasOne(d => d.MaterialIssue).WithMany(p => p.MaintenanceWorkLogs) .HasForeignKey(d => d.MaterialIssueId) .HasConstraintName("FK_maintenance_work_logs_material_issue_id");`

## 5.11.1.5 `maintenance_works`

[MaintenanceWork](../../src/HotelOps.Api/Entities/MaintenanceWork.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261022_maintenance_material_usage_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `maintenance_work_id` | `long` | `.HasColumnName("maintenance_work_id")` |
| `work_no` | `string` | `.HasMaxLength(40) .IsUnicode(false) .HasColumnName("work_no")` |
| `incident_id` | `long?` | `.HasColumnName("incident_id")` |
| `assignee_id` | `long?` | `.HasColumnName("assignee_id")` |
| `department_id` | `long?` | `.HasColumnName("department_id")` |
| `title` | `string` | `.HasMaxLength(200) .HasColumnName("title")` |
| `instruction` | `string?` | `.HasColumnName("instruction")` |
| `priority_id` | `long?` | `.HasColumnName("priority_id")` |
| `status` | `string` | `.HasMaxLength(40) .IsUnicode(false) .HasDefaultValue("PENDING") .HasColumnName("status")` |
| `planned_start_at` | `DateTime?` | `.HasColumnName("planned_start_at")` |
| `planned_end_at` | `DateTime?` | `.HasColumnName("planned_end_at")` |
| `actual_start_at` | `DateTime?` | `.HasColumnName("actual_start_at")` |
| `resolved_at` | `DateTime?` | `.HasColumnName("resolved_at")` |
| `resolution_note` | `string?` | `.HasColumnName("resolution_note")` |
| `reviewed_by` | `long?` | `.HasColumnName("reviewed_by")` |
| `reviewed_at` | `DateTime?` | `.HasColumnName("reviewed_at")` |
| `created_by` | `long` | `.HasColumnName("created_by")` |
| `created_at` | `DateTime` | `.HasColumnName("created_at")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.MaintenanceWorkId).HasName("PK__maintena__84CE6E3DB00E3DB9");`
- `entity.HasIndex(e => e.WorkNo, "UQ__maintena__110E7BE92B5AEEB7").IsUnique();`
- `entity.HasOne(d => d.Assignee).WithMany(p => p.MaintenanceWorkAssignees) .HasForeignKey(d => d.AssigneeId) .HasConstraintName("FK_maintenance_works_assignee_id");`
- `entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.MaintenanceWorkCreatedByNavigations) .HasForeignKey(d => d.CreatedBy) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_maintenance_works_created_by");`
- `entity.HasOne(d => d.Department).WithMany(p => p.MaintenanceWorks) .HasForeignKey(d => d.DepartmentId) .HasConstraintName("FK_maintenance_works_department_id");`
- `entity.HasOne(d => d.Incident).WithMany(p => p.MaintenanceWorks) .HasForeignKey(d => d.IncidentId) .HasConstraintName("FK_maintenance_works_incident_id");`
- `entity.HasOne(d => d.Priority).WithMany(p => p.MaintenanceWorks) .HasForeignKey(d => d.PriorityId) .HasConstraintName("FK_maintenance_works_priority_id");`
- `entity.HasOne(d => d.ReviewedByNavigation).WithMany(p => p.MaintenanceWorkReviewedByNavigations) .HasForeignKey(d => d.ReviewedBy) .HasConstraintName("FK_maintenance_works_reviewed_by");`

## 5.11.1.6 `material_fulfillment_lines`

[MaterialFulfillmentLine](../../src/HotelOps.Api/Entities/MaterialFulfillmentLine.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261020_material_request_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `fulfillment_line_id` | `long` | `.HasColumnName("fulfillment_line_id")` |
| `fulfillment_id` | `long` | `.HasColumnName("fulfillment_id")` |
| `request_line_id` | `long` | `.HasColumnName("request_line_id")` |
| `item_id` | `long` | `.HasColumnName("item_id")` |
| `issued_qty` | `decimal` | `.HasColumnType("decimal(18, 3)") .HasColumnName("issued_qty")` |
| `received_qty` | `decimal?` | `.HasColumnType("decimal(18, 3)") .HasColumnName("received_qty")` |
| `uom_id` | `long` | `.HasColumnName("uom_id")` |
| `note` | `string?` | `.HasColumnName("note")` |
| `stock_document_line_id` | `long?` | `.HasColumnName("stock_document_line_id")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.FulfillmentLineId).HasName("PK__material__891A96CDE399BA24");`
- `entity.HasIndex(e => e.RequestLineId, "IX_mr_fulfillment_request_line");`
- `entity.HasIndex(e => e.StockDocumentLineId, "UX_mr_fulfillment_issue_line") .IsUnique() .HasFilter("([stock_document_line_id] IS NOT NULL)");`
- `entity.HasIndex(e => new { e.FulfillmentId, e.RequestLineId }, "material_fulfillment_lines_index_29").IsUnique();`
- `entity.HasOne(d => d.Fulfillment).WithMany(p => p.MaterialFulfillmentLines) .HasForeignKey(d => d.FulfillmentId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_fulfillment_lines_fulfillment_id");`
- `entity.HasOne(d => d.Item).WithMany(p => p.MaterialFulfillmentLines) .HasForeignKey(d => d.ItemId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_fulfillment_lines_item_id");`
- `entity.HasOne(d => d.RequestLine).WithMany(p => p.MaterialFulfillmentLines) .HasForeignKey(d => d.RequestLineId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_fulfillment_lines_request_line_id");`
- `entity.HasOne(d => d.StockDocumentLine).WithOne(p => p.MaterialFulfillmentLine) .HasForeignKey<MaterialFulfillmentLine>(d => d.StockDocumentLineId) .HasConstraintName("FK_mr_fulfillment_issue_line");`
- `entity.HasOne(d => d.Uom).WithMany(p => p.MaterialFulfillmentLines) .HasForeignKey(d => d.UomId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_fulfillment_lines_uom_id");`
