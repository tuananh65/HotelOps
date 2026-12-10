# 5.11.3 Bảng nền được patch legacy tham chiếu

[Mục lục SDS](../SDS_HotelOps.md) · [Database](database.md). Không có CREATE của các bảng này trong bốn patch; bảng dưới ghi **kiểu CLR + cấu hình EF chính xác**, không đoán kiểu SQL/nullable/default ở catalog. Đây là giới hạn OI-03. Cấu hình HasColumnType/HasMaxLength/HasDefaultValue nếu có được giữ nguyên; nullable `?` là ở model.

## 5.11.3.1 `stock_documents`

[StockDocument](../../src/HotelOps.Api/Entities/StockDocument.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261019_inventory_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `document_id` | `long` | `.HasColumnName("document_id")` |
| `document_no` | `string` | `.HasMaxLength(50) .IsUnicode(false) .HasColumnName("document_no")` |
| `document_type` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasColumnName("document_type")` |
| `source_warehouse_id` | `long?` | `.HasColumnName("source_warehouse_id")` |
| `destination_warehouse_id` | `long?` | `.HasColumnName("destination_warehouse_id")` |
| `status` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasDefaultValue("DRAFT") .HasColumnName("status")` |
| `reference_type` | `string?` | `.HasMaxLength(50) .IsUnicode(false) .HasColumnName("reference_type")` |
| `reference_id` | `long?` | `.HasColumnName("reference_id")` |
| `document_date` | `DateOnly` | `.HasColumnName("document_date")` |
| `reason` | `string?` | `.HasColumnName("reason")` |
| `note` | `string?` | `.HasColumnName("note")` |
| `created_by` | `long` | `.HasColumnName("created_by")` |
| `approved_by` | `long?` | `.HasColumnName("approved_by")` |
| `posted_by` | `long?` | `.HasColumnName("posted_by")` |
| `created_at` | `DateTime` | `.HasColumnName("created_at")` |
| `approved_at` | `DateTime?` | `.HasColumnName("approved_at")` |
| `posted_at` | `DateTime?` | `.HasColumnName("posted_at")` |
| `cancelled_at` | `DateTime?` | `.HasColumnName("cancelled_at")` |
| `reversal_of_document_id` | `long?` | `.HasColumnName("reversal_of_document_id")` |
| `row_version` | `byte[]` | `.IsRowVersion() .IsConcurrencyToken() .HasColumnName("row_version")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.DocumentId).HasName("PK__stock_do__9666E8AC2AC8BA18");`
- `entity.HasIndex(e => e.DocumentNo, "UQ__stock_do__967931BE36726CCA").IsUnique();`
- `entity.HasIndex(e => new { e.DocumentType, e.Status }, "stock_documents_index_22");`
- `entity.HasIndex(e => e.DocumentDate, "stock_documents_index_23");`
- `entity.HasOne(d => d.ApprovedByNavigation).WithMany(p => p.StockDocumentApprovedByNavigations) .HasForeignKey(d => d.ApprovedBy) .HasConstraintName("FK_stock_documents_approved_by");`
- `entity.HasOne(d => d.CreatedByNavigation).WithMany(p => p.StockDocumentCreatedByNavigations) .HasForeignKey(d => d.CreatedBy) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_stock_documents_created_by");`
- `entity.HasOne(d => d.DestinationWarehouse).WithMany(p => p.StockDocumentDestinationWarehouses) .HasForeignKey(d => d.DestinationWarehouseId) .HasConstraintName("FK_stock_documents_destination_warehouse_id");`
- `entity.HasOne(d => d.PostedByNavigation).WithMany(p => p.StockDocumentPostedByNavigations) .HasForeignKey(d => d.PostedBy) .HasConstraintName("FK_stock_documents_posted_by");`
- `entity.HasOne(d => d.ReversalOfDocument).WithMany(p => p.InverseReversalOfDocument) .HasForeignKey(d => d.ReversalOfDocumentId) .HasConstraintName("FK_stock_documents_reversal_of_document_id");`
- `entity.HasOne(d => d.SourceWarehouse).WithMany(p => p.StockDocumentSourceWarehouses) .HasForeignKey(d => d.SourceWarehouseId) .HasConstraintName("FK_stock_documents_source_warehouse_id");`

## 5.11.3.2 `stock_thresholds`

[StockThreshold](../../src/HotelOps.Api/Entities/StockThreshold.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261021_replenishment_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `threshold_id` | `long` | `.HasColumnName("threshold_id")` |
| `warehouse_id` | `long` | `.HasColumnName("warehouse_id")` |
| `item_id` | `long` | `.HasColumnName("item_id")` |
| `minimum_qty` | `decimal` | `.HasColumnType("decimal(18, 3)") .HasColumnName("minimum_qty")` |
| `maximum_qty` | `decimal?` | `.HasColumnType("decimal(18, 3)") .HasColumnName("maximum_qty")` |
| `reorder_qty` | `decimal?` | `.HasColumnType("decimal(18, 3)") .HasColumnName("reorder_qty")` |
| `alert_enabled` | `bool` | `.HasDefaultValue(true) .HasColumnName("alert_enabled")` |
| `updated_at` | `DateTime?` | `.HasColumnName("updated_at")` |
| `row_version` | `byte[]` | `.IsRowVersion() .IsConcurrencyToken() .HasColumnName("row_version")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.ThresholdId).HasName("PK__stock_th__A2E239DED8B42A00");`
- `entity.HasIndex(e => new { e.WarehouseId, e.ItemId }, "stock_thresholds_index_21").IsUnique();`
- `entity.HasOne(d => d.Item).WithMany(p => p.StockThresholds) .HasForeignKey(d => d.ItemId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_stock_thresholds_item_id");`
- `entity.HasOne(d => d.Warehouse).WithMany(p => p.StockThresholds) .HasForeignKey(d => d.WarehouseId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_stock_thresholds_warehouse_id");`

## 5.11.3.3 `units_of_measure`

[UnitsOfMeasure](../../src/HotelOps.Api/Entities/UnitsOfMeasure.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261020_material_request_contract.sql), [patch](../../database/patches/20261021_replenishment_contract.sql), [patch](../../database/patches/20261022_maintenance_material_usage_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `uom_id` | `long` | `.HasColumnName("uom_id")` |
| `uom_code` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasColumnName("uom_code")` |
| `uom_name` | `string` | `.HasMaxLength(100) .HasColumnName("uom_name")` |
| `description` | `string?` | `.HasColumnName("description")` |
| `is_active` | `bool` | `.HasDefaultValue(true) .HasColumnName("is_active")` |
| `row_version` | `byte[]` | `.IsRowVersion() .IsConcurrencyToken() .HasColumnName("row_version")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.UomId).HasName("PK__units_of__48EF04DF7562B367");`
- `entity.HasIndex(e => e.UomCode, "UQ__units_of__31E2176B7AC6F419").IsUnique();`

## 5.11.3.4 `users`

[User](../../src/HotelOps.Api/Entities/User.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261019_inventory_contract.sql), [patch](../../database/patches/20261020_material_request_contract.sql), [patch](../../database/patches/20261021_replenishment_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `user_id` | `long` | `.HasColumnName("user_id")` |
| `employee_code` | `string` | `.HasMaxLength(40) .IsUnicode(false) .HasColumnName("employee_code")` |
| `username` | `string` | `.HasMaxLength(100) .IsUnicode(false) .HasColumnName("username")` |
| `email` | `string` | `.HasMaxLength(150) .IsUnicode(false) .HasColumnName("email")` |
| `password_hash` | `string?` | `.HasMaxLength(255) .IsUnicode(false) .HasColumnName("password_hash")` |
| `failed_login_count` | `int` | `.HasColumnType("int") .HasDefaultValue(0, "DF_users_failed_login_count") .HasColumnName("failed_login_count")` |
| `locked_until` | `DateTime?` | `.HasColumnType("datetime2(7)") .HasColumnName("locked_until")` |
| `temporary_password_expires_at` | `DateTime?` | `.HasColumnType("datetime2(7)") .HasColumnName("temporary_password_expires_at")` |
| `full_name` | `string` | `.HasMaxLength(200) .HasColumnName("full_name")` |
| `phone` | `string?` | `.HasMaxLength(20) .IsUnicode(false) .HasColumnName("phone")` |
| `avatar_url` | `string?` | `.HasColumnName("avatar_url")` |
| `primary_branch_id` | `long?` | `.HasColumnName("primary_branch_id")` |
| `department_id` | `long?` | `.HasColumnName("department_id")` |
| `manager_user_id` | `long?` | `.HasColumnName("manager_user_id")` |
| `employment_status` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasDefaultValue("ACTIVE") .HasColumnName("employment_status")` |
| `account_status` | `string` | `.HasMaxLength(30) .IsUnicode(false) .HasDefaultValue("ACTIVE") .HasColumnName("account_status")` |
| `last_login_at` | `DateTime?` | `.HasColumnName("last_login_at")` |
| `created_at` | `DateTime` | `.HasColumnName("created_at")` |
| `updated_at` | `DateTime?` | `.HasColumnName("updated_at")` |
| `deleted_at` | `DateTime?` | `.HasColumnName("deleted_at")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.UserId).HasName("PK__users__B9BE370FD4563718");`
- `entity.HasIndex(e => e.Email, "UQ__users__AB6E61641B43B5D5").IsUnique();`
- `entity.HasIndex(e => e.EmployeeCode, "UQ__users__B0AA73458F47F1B4").IsUnique();`
- `entity.HasIndex(e => e.Username, "UQ__users__F3DBC57220477F7A").IsUnique();`
- `entity.HasIndex(e => new { e.PrimaryBranchId, e.DepartmentId }, "users_index_38");`
- `entity.HasOne(d => d.Department).WithMany(p => p.Users) .HasForeignKey(d => d.DepartmentId) .HasConstraintName("FK_users_department_id");`
- `entity.HasOne(d => d.ManagerUser).WithMany(p => p.InverseManagerUser) .HasForeignKey(d => d.ManagerUserId) .HasConstraintName("FK_users_manager_user_id");`
- `entity.HasOne(d => d.PrimaryBranch).WithMany(p => p.Users) .HasForeignKey(d => d.PrimaryBranchId) .HasConstraintName("FK_users_primary_branch_id");`

## 5.11.3.5 `warehouses`

[Warehouse](../../src/HotelOps.Api/Entities/Warehouse.cs) · [EF legacy](../../src/HotelOps.Api/Data/HotelOpsDbContext.cs) · [patch](../../database/patches/20261021_replenishment_contract.sql)

| Cột | CLR/nullability | Mapping EF / SQL nếu khai báo |
|---|---|---|
| `warehouse_id` | `long` | `.HasColumnName("warehouse_id")` |
| `branch_id` | `long` | `.HasColumnName("branch_id")` |
| `department_id` | `long?` | `.HasColumnName("department_id")` |
| `warehouse_code` | `string` | `.HasMaxLength(40) .IsUnicode(false) .HasColumnName("warehouse_code")` |
| `warehouse_name` | `string` | `.HasMaxLength(150) .HasColumnName("warehouse_name")` |
| `location_description` | `string?` | `.HasColumnName("location_description")` |
| `manager_user_id` | `long?` | `.HasColumnName("manager_user_id")` |
| `is_active` | `bool` | `.HasDefaultValue(true) .HasColumnName("is_active")` |
| `created_at` | `DateTime?` | `.HasColumnName("created_at")` |
| `row_version` | `byte[]` | `.IsRowVersion() .IsConcurrencyToken() .HasColumnName("row_version")` |

Khóa/index/FK theo mapping:

- `entity.HasKey(e => e.WarehouseId).HasName("PK__warehous__734FE6BF3D0071C3");`
- `entity.HasIndex(e => new { e.BranchId, e.WarehouseCode }, "warehouses_index_19").IsUnique();`
- `entity.HasOne(d => d.Branch).WithMany(p => p.Warehouses) .HasForeignKey(d => d.BranchId) .OnDelete(DeleteBehavior.ClientSetNull) .HasConstraintName("FK_warehouses_branch_id");`
- `entity.HasOne(d => d.Department).WithMany(p => p.Warehouses) .HasForeignKey(d => d.DepartmentId) .HasConstraintName("FK_warehouses_department_id");`
- `entity.HasOne(d => d.ManagerUser).WithMany(p => p.Warehouses) .HasForeignKey(d => d.ManagerUserId) .HasConstraintName("FK_warehouses_manager_user_id");`
