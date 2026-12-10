# 5.11.2 Bảng nền được patch legacy tham chiếu

[Mục lục SDS](../SDS_HotelOps.md) · [Database](database.md). Không có CREATE của các bảng này trong bốn patch; bảng dưới ghi **kiểu CLR + cấu hình EF chính xác**, không đoán kiểu SQL/nullable/default ở catalog. Đây là giới hạn OI-03. Cấu hình HasColumnType/HasMaxLength/HasDefaultValue nếu có được giữ nguyên; nullable `?` là ở model.

## 5.11.2.1 `material_fulfillments`

[MaterialFulfillment](../../src/HotelOps.Api/Entities/MaterialFulfillment.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261020_material_request_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `fulfillment_id` | `long` | `.HasColumnName("fulfillment_id")` |
| `fulfillment_no` | `string` | `.HasMaxLength(50) .IsUnicode(false) .HasColumnName("fulfillment_no")` |
| `request_id` | `long` | `.HasColumnName("request_id")` |
| `stock_document_id` | `long?` | `.HasColumnName("stock_document_id")` |
| `warehouse_id` | `long` | `.HasColumnName("warehouse_id")` |
| `fulfilled_by` | `long` | `.HasColumnName("fulfilled_by")` |
| `received_by` | `long?` | `.HasColumnName("received_by")` |
| `status` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasDefaultValue("PREPARING") .HasColumnName("status")` |
| `fulfilled_at` | `DateTime?` | `.HasColumnName("fulfilled_at")` |
| `received_at` | `DateTime?` | `.HasColumnName("received_at")` |
| `note` | `string?` | `.HasColumnName("note")` |
| `created_at` | `DateTime` | `.HasColumnName("created_at")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.FulfillmentId).HasName("PK__material__34E680DBD40CE9AA");`
- `entity.HasIndex(e => new { e.RequestId, e.FulfillmentId }, "IX_mr_fulfillments_request");`
- `entity.HasIndex(e => e.FulfillmentNo, "UQ__material__34E7AD3928AC09D5").IsUnique();`
- `entity.HasIndex(e => e.StockDocumentId, "UX_mr_fulfillment_document") .IsUnique() .HasFilter("([stock_document_id] IS NOT NULL)");`
- `entity.HasOne(d => d.FulfilledByNavigation).WithMany(p => p.MaterialFulfillmentFulfilledByNavigations) .HasForeignKey(d => d.FulfilledBy) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_fulfillments_fulfilled_by");`
- `entity.HasOne(d => d.ReceivedByNavigation).WithMany(p => p.MaterialFulfillmentReceivedByNavigations) .HasForeignKey(d => d.ReceivedBy) .HasConstraintName("FK_material_fulfillments_received_by");`
- `entity.HasOne(d => d.Request).WithMany(p => p.MaterialFulfillments) .HasForeignKey(d => d.RequestId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_fulfillments_request_id");`
- `entity.HasOne(d => d.StockDocument).WithOne(p => p.MaterialFulfillment) .HasForeignKey<MaterialFulfillment>(d => d.StockDocumentId) .HasConstraintName("FK_material_fulfillments_stock_document_id");`
- `entity.HasOne(d => d.Warehouse).WithMany(p => p.MaterialFulfillments) .HasForeignKey(d => d.WarehouseId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_fulfillments_warehouse_id");`

## 5.11.2.2 `material_request_approvals`

[MaterialRequestApproval](../../src/HotelOps.Api/Entities/MaterialRequestApproval.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261020_material_request_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `approval_id` | `long` | `.HasColumnName("approval_id")` |
| `request_id` | `long` | `.HasColumnName("request_id")` |
| `approval_level` | `int` | `.HasDefaultValue(1) .HasColumnName("approval_level")` |
| `approver_id` | `long` | `.HasColumnName("approver_id")` |
| `decision` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasColumnName("decision")` |
| `decision_note` | `string?` | `.HasColumnName("decision_note")` |
| `decided_at` | `DateTime` | `.HasColumnName("decided_at")` |
| `approval_cycle_id` | `long?` | `.HasColumnName("approval_cycle_id")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.ApprovalId).HasName("PK__material__C94AE61AFF645BA6");`
- `entity.HasIndex(e => new { e.RequestId, e.DecidedAt, e.ApprovalId }, "IX_mr_approval_timeline");`
- `entity.HasIndex(e => e.ApprovalCycleId, "UX_mr_decision_cycle") .IsUnique() .HasFilter("([approval_cycle_id] IS NOT NULL)");`
- `entity.HasOne(d => d.ApprovalCycle).WithOne(p => p.MaterialRequestApproval) .HasForeignKey<MaterialRequestApproval>(d => d.ApprovalCycleId) .HasConstraintName("FK_mr_approvals_cycle");`
- `entity.HasOne(d => d.Approver).WithMany(p => p.MaterialRequestApprovals) .HasForeignKey(d => d.ApproverId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_request_approvals_approver_id");`
- `entity.HasOne(d => d.Request).WithMany(p => p.MaterialRequestApprovals) .HasForeignKey(d => d.RequestId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_request_approvals_request_id");`

## 5.11.2.3 `material_request_lines`

[MaterialRequestLine](../../src/HotelOps.Api/Entities/MaterialRequestLine.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261020_material_request_contract.sql), [patch](../../database/patches/20261021_replenishment_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `line_id` | `long` | `.HasColumnName("line_id")` |
| `request_id` | `long` | `.HasColumnName("request_id")` |
| `line_no` | `int` | `.HasColumnName("line_no")` |
| `item_id` | `long` | `.HasColumnName("item_id")` |
| `uom_id` | `long` | `.HasColumnName("uom_id")` |
| `requested_qty` | `decimal` | `.HasColumnType("decimal(18, 3)") .HasColumnName("requested_qty")` |
| `approved_qty` | `decimal?` | `.HasColumnType("decimal(18, 3)") .HasColumnName("approved_qty")` |
| `fulfilled_qty` | `decimal` | `.HasColumnType("decimal(18, 3)") .HasColumnName("fulfilled_qty")` |
| `note` | `string?` | `.HasColumnName("note")` |
| `is_active` | `bool` | `.HasDefaultValue(true, "DF_material_request_lines_active") .HasColumnName("is_active")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.LineId).HasName("PK__material__F5AE5F62052870C2");`
- `entity.HasIndex(e => new { e.RequestId, e.LineNo }, "material_request_lines_index_28").IsUnique();`
- `entity.HasOne(d => d.Item).WithMany(p => p.MaterialRequestLines) .HasForeignKey(d => d.ItemId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_request_lines_item_id");`
- `entity.HasOne(d => d.Request).WithMany(p => p.MaterialRequestLines) .HasForeignKey(d => d.RequestId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_request_lines_request_id");`
- `entity.HasOne(d => d.Uom).WithMany(p => p.MaterialRequestLines) .HasForeignKey(d => d.UomId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_request_lines_uom_id");`

## 5.11.2.4 `material_requests`

[MaterialRequest](../../src/HotelOps.Api/Entities/MaterialRequest.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261020_material_request_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `request_id` | `long` | `.HasColumnName("request_id")` |
| `request_no` | `string` | `.HasMaxLength(50) .IsUnicode(false) .HasColumnName("request_no")` |
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `department_id` | `long` | `.HasColumnName("department_id")` |
| `requester_id` | `long` | `.HasColumnName("requester_id")` |
| `source_warehouse_id` | `long?` | `.HasColumnName("source_warehouse_id")` |
| `purpose` | `string` | `.HasColumnName("purpose")` |
| `needed_at` | `DateTime?` | `.HasColumnName("needed_at")` |
| `priority_id` | `long?` | `.HasColumnName("priority_id")` |
| `status` | `string` | `.HasMaxLength(40) .IsUnicode(false) .HasDefaultValue("DRAFT") .HasColumnName("status")` |
| `submitted_at` | `DateTime?` | `.HasColumnName("submitted_at")` |
| `completed_at` | `DateTime?` | `.HasColumnName("completed_at")` |
| `cancellation_reason` | `string?` | `.HasColumnName("cancellation_reason")` |
| `created_at` | `DateTime` | `.HasColumnName("created_at")` |
| `updated_at` | `DateTime?` | `.HasColumnName("updated_at")` |
| `row_version` | `byte[]` | `.IsRowVersion() .IsConcurrencyToken() .HasColumnName("row_version")` |
| `receiving_room_id` | `long?` | `.HasColumnName("receiving_room_id")` |
| `receiving_area_id` | `long?` | `.HasColumnName("receiving_area_id")` |
| `incident_id` | `long?` | `.HasColumnName("incident_id")` |
| `remainder_closed_at` | `DateTime?` | `.HasColumnName("remainder_closed_at")` |
| `remainder_closed_by` | `long?` | `.HasColumnName("remainder_closed_by")` |
| `remainder_close_reason` | `string?` | `.HasColumnName("remainder_close_reason")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.RequestId).HasName("PK__material__18D3B90F59856EC9");`
- `entity.HasIndex(e => e.RequestNo, "UQ__material__18D3F2FDBAF5D1E8").IsUnique();`
- `entity.HasIndex(e => new { e.BranchId, e.DepartmentId, e.Status }, "material_requests_index_27");`
- `entity.HasOne(d => d.Branch).WithMany(p => p.MaterialRequests) .HasForeignKey(d => d.BranchId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_requests_branch_id");`
- `entity.HasOne(d => d.Department).WithMany(p => p.MaterialRequests) .HasForeignKey(d => d.DepartmentId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_requests_department_id");`
- `entity.HasOne(d => d.Incident).WithMany(p => p.MaterialRequests) .HasForeignKey(d => d.IncidentId) .HasConstraintName("FK_material_requests_incident");`
- `entity.HasOne(d => d.Priority).WithMany(p => p.MaterialRequests) .HasForeignKey(d => d.PriorityId) .HasConstraintName("FK_material_requests_priority_id");`
- `entity.HasOne(d => d.ReceivingArea).WithMany(p => p.MaterialRequests) .HasForeignKey(d => d.ReceivingAreaId) .HasConstraintName("FK_material_requests_receiving_area");`
- `entity.HasOne(d => d.ReceivingRoom).WithMany(p => p.MaterialRequests) .HasForeignKey(d => d.ReceivingRoomId) .HasConstraintName("FK_material_requests_receiving_room");`
- `entity.HasOne(d => d.RemainderClosedByNavigation).WithMany(p => p.MaterialRequestRemainderClosedByNavigations) .HasForeignKey(d => d.RemainderClosedBy) .HasConstraintName("FK_material_requests_remainder_closed_by");`
- `entity.HasOne(d => d.Requester).WithMany(p => p.MaterialRequests) .HasForeignKey(d => d.RequesterId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_material_requests_requester_id");`
- `entity.HasOne(d => d.SourceWarehouse).WithMany(p => p.MaterialRequests) .HasForeignKey(d => d.SourceWarehouseId) .HasConstraintName("FK_material_requests_source_warehouse_id");`

## 5.11.2.5 `rooms`

[Room](../../src/HotelOps.Api/Entities/Room.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261020_material_request_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `room_id` | `long` | `.HasColumnName("room_id")` |
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `floor_id` | `long` | `.HasColumnName("floor_id")` |
| `area_id` | `long?` | `.HasColumnName("area_id")` |
| `room_type_id` | `long` | `.HasColumnName("room_type_id")` |
| `room_number` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasColumnName("room_number")` |
| `operational_status` | `string` | `.HasMaxLength(40) .IsUnicode(false) .HasDefaultValue("AVAILABLE") .HasColumnName("operational_status")` |
| `description` | `string?` | `.HasColumnName("description")` |
| `is_active` | `bool` | `.HasDefaultValue(true) .HasColumnName("is_active")` |
| `created_at` | `DateTime?` | `.HasColumnName("created_at")` |
| `updated_at` | `DateTime?` | `.HasColumnName("updated_at")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.RoomId).HasName("PK__rooms__19675A8A2A0F0C24");`
- `entity.HasIndex(e => new { e.BranchId, e.RoomNumber }, "rooms_index_2").IsUnique();`
- `entity.HasIndex(e => new { e.BranchId, e.OperationalStatus }, "rooms_index_3");`
- `entity.HasOne(d => d.Area).WithMany(p => p.Rooms) .HasForeignKey(d => d.AreaId) .HasConstraintName("FK_rooms_area_id");`
- `entity.HasOne(d => d.Branch).WithMany(p => p.Rooms) .HasForeignKey(d => d.BranchId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_rooms_branch_id");`
- `entity.HasOne(d => d.Floor).WithMany(p => p.Rooms) .HasForeignKey(d => d.FloorId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_rooms_floor_id");`
- `entity.HasOne(d => d.RoomType).WithMany(p => p.Rooms) .HasForeignKey(d => d.RoomTypeId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_rooms_room_type_id");`

## 5.11.2.6 `stock_document_lines`

[StockDocumentLine](../../src/HotelOps.Api/Entities/StockDocumentLine.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261019_inventory_contract.sql), [patch](../../database/patches/20261020_material_request_contract.sql), [patch](../../database/patches/20261021_replenishment_contract.sql), [patch](../../database/patches/20261022_maintenance_material_usage_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `line_id` | `long` | `.HasColumnName("line_id")` |
| `document_id` | `long` | `.HasColumnName("document_id")` |
| `line_no` | `int` | `.HasColumnName("line_no")` |
| `item_id` | `long` | `.HasColumnName("item_id")` |
| `uom_id` | `long` | `.HasColumnName("uom_id")` |
| `conversion_factor` | `decimal` | `.HasDefaultValue(1m) .HasColumnType("decimal(18, 6)") .HasColumnName("conversion_factor")` |
| `requested_qty` | `decimal?` | `.HasColumnType("decimal(18, 3)") .HasColumnName("requested_qty")` |
| `actual_qty` | `decimal` | `.HasColumnType("decimal(18, 3)") .HasColumnName("actual_qty")` |
| `base_qty` | `decimal` | `.HasColumnType("decimal(18, 3)") .HasColumnName("base_qty")` |
| `unit_cost` | `decimal?` | `.HasColumnType("decimal(18, 2)") .HasColumnName("unit_cost")` |
| `note` | `string?` | `.HasColumnName("note")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.LineId).HasName("PK__stock_do__F5AE5F62162FCEDA");`
- `entity.HasIndex(e => new { e.DocumentId, e.LineNo }, "stock_document_lines_index_24").IsUnique();`
- `entity.HasOne(d => d.Document).WithMany(p => p.StockDocumentLines) .HasForeignKey(d => d.DocumentId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_stock_document_lines_document_id");`
- `entity.HasOne(d => d.Item).WithMany(p => p.StockDocumentLines) .HasForeignKey(d => d.ItemId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_stock_document_lines_item_id");`
- `entity.HasOne(d => d.Uom).WithMany(p => p.StockDocumentLines) .HasForeignKey(d => d.UomId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_stock_document_lines_uom_id");`
