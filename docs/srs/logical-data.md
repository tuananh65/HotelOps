# 7. Mô hình dữ liệu mức logic

[Mục lục SRS](../SRS_HotelOps.md).

## 7.1 Phạm vi và nguồn

Mô hình gồm **57 table và 6 view** được Compact DbContext map tại snapshot. ERD chọn quan hệ cốt lõi, không phải toàn bộ 234 FK mà SchemaGate kỳ vọng. FK composite theo branch, actor/source và unique/filter index không thể suy đầy đủ từ sơ đồ logic.

[src: context](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs), [src: partial mappings](../../src/HotelOps.Api/Compact/Data), [src: SchemaGate](../../src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs), [schema evidence](../analysis-notes/schema-evidence.json).

## 7.2 ERD truy cập và tổ chức

```mermaid
erDiagram
    USERS ||--o{ USER_SESSIONS : sessions
    USERS ||--o{ ACCOUNT_INVITATIONS : invitations
    USERS ||--o{ USER_ROLES : assignments
    ROLES ||--o{ USER_ROLES : assigned_role
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : permission
    USERS ||--o{ MEMBERSHIPS : memberships
    BRANCHES ||--o{ MEMBERSHIPS : scope
    BRANCHES ||--o{ DEPARTMENTS : departments
    BRANCHES ||--o{ LOCATIONS : locations
    LOCATIONS o|--o{ LOCATIONS : parent
```

## 7.3 ERD phòng, công việc và ca

```mermaid
erDiagram
    BRANCHES ||--o{ ROOMS : rooms
    ROOM_TYPES ||--o{ ROOMS : type
    ROOMS ||--o{ ROOM_BLOCKS : blocks
    ROOMS ||--o{ ROOM_EVENTS : history
    ROOMS o|--o{ WORK_ITEMS : context
    ASSETS o|--o{ WORK_ITEMS : equipment
    WORK_ITEMS ||--o{ WORK_ASSIGNMENTS : assignments
    WORK_ASSIGNMENTS ||--o{ WORK_INTERVALS : intervals
    WORK_ITEMS ||--o{ WORK_EVENTS : history
    WORK_ITEMS ||--o{ WORK_CHECKLIST_ITEMS : snapshot
    WORK_ITEMS ||--o| REQUEST_WORKFLOWS : domain_workflow
    REQUEST_WORKFLOWS ||--o{ REQUEST_WORKFLOW_LINES : lines
    REQUEST_WORKFLOWS ||--o{ REQUEST_WORKFLOW_EVENTS : transitions
    WORKDAY_SHIFTS ||--o{ WORKDAY_ASSIGNMENTS : dates
    USERS ||--o{ WORKDAY_ASSIGNMENTS : scheduled_user
    WORKDAY_ASSIGNMENTS ||--o{ WORKDAY_EVENTS : history
```

Parent/source/link giữ quan hệ cleaning–inspection–rework–incident–repair. Không phải mọi work đều có room/asset hoặc request workflow; kiểm optionality bằng mapping và SQL.

## 7.4 ERD kho và vật tư theo ca

```mermaid
erDiagram
    INVENTORY_DOCUMENTS ||--o{ INVENTORY_DOCUMENT_LINES : lines
    INVENTORY_ITEMS ||--o{ INVENTORY_DOCUMENT_LINES : item
    INVENTORY_DOCUMENT_LINES ||--o{ STOCK_MOVEMENTS : postings
    WAREHOUSES ||--o{ STOCK_MOVEMENTS : stock
    INVENTORY_ITEMS ||--o{ ITEM_LIFECYCLE_PROFILES : classification
    INVENTORY_ITEMS ||--o{ STOCK_BATCHES : batches
    STOCK_BATCHES ||--o{ STOCK_BATCH_ENTRIES : batch_history
    WORKDAY_ASSIGNMENTS ||--o| STAFF_SUPPLY_ALLOCATIONS : shift_supply
    STAFF_SUPPLY_ALLOCATIONS ||--o{ STAFF_SUPPLY_BALANCES : balances
    STAFF_SUPPLY_BALANCES ||--o{ SUPPLY_RESERVATIONS : work_supply
    STAFF_SUPPLY_BALANCES ||--o{ STAFF_SUPPLY_LEDGER : history
    STOCK_BATCHES ||--o{ STAFF_BATCH_BALANCES : held_batches
    INVENTORY_ITEMS ||--o{ REUSABLE_POSITIONS : custody
    REUSABLE_POSITIONS ||--o{ REUSABLE_WRITE_OFFS : proposals
```

Một workday assignment có tối đa một allocation theo UNIQUE(assignment_id) trong p0-supplies.sql. Các unique/filter index khác cần đọc SQL. Reusable movement có nguồn/đích custody nên không vẽ như một FK đơn vào một position.

## 7.5 Từ điển thực thể Compact

Thuộc tính là **CLR property tiêu biểu**, không phải danh sách column vật lý đầy đủ. Type/null/default/constraint cần đọc [schema-evidence.json](../analysis-notes/schema-evidence.json) cùng chuỗi ALTER và mapping. Không chứa giá trị credential hoặc dữ liệu cá nhân.

| Table/view — entity | Ý nghĩa và thuộc tính tiêu biểu | Entity / mapping |
|---|---|---|
| `account_invitations` (table) — AccountInvitation | Lời mời/khôi phục mật khẩu: hiệu lực token, trạng thái delivery và lease; không đưa token thực vào tài liệu. Thuộc tính: `InvitationId`, `UserId`, `CreatedBy`, `Recipient`, `DeliveryStatus`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/AccountInvitation.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Invitations.cs) |
| `assets` (table) — Asset | Tài sản có định danh, loại, vị trí/người giữ, condition và thông tin vòng đời. Thuộc tính: `AssetId`, `BranchId`, `AssetCode`, `Name`, `AssetTypeId`, `LocationId`, `RoomId`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Asset.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `asset_events` (table) — AssetEvent | Lịch sử thay đổi vị trí, condition, bàn giao và nguồn công việc của tài sản. Thuộc tính: `AssetEventId`, `BranchId`, `AssetId`, `EventType`, `SourceWorkId`, `FromBranchId`, `FromLocationId`, `HandoverStatus`. | [entity](../../src/HotelOps.Api/Compact/Entities/AssetEvent.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `attachments` (table) — Attachment | Metadata tệp chứng cứ, owner công việc/chứng từ/tài sản, byte length/hash, vô hiệu. Thuộc tính: `AttachmentId`, `BranchId`, `WorkId`, `FindingId`, `DocumentId`, `AssetId`, `StorageKey`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Attachment.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `audit_logs` (table) — AuditLog | Nhật ký actor/action/entity, before/after, correlation bằng operation key và thời điểm. Thuộc tính: `AuditId`, `BranchId`, `ActorUserId`, `OperationKey`, `EntityType`, `EntityKey`, `Action`. | [entity](../../src/HotelOps.Api/Compact/Entities/AuditLog.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `branches` (table) — Branch | Chi nhánh, mã/tên, timezone và trạng thái hoạt động. Thuộc tính: `BranchId`, `Code`, `Name`, `Address`, `Phone`, `Timezone`, `IsActive`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Branch.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `checklist_items` (table) — ChecklistItem | Các mục của một phiên bản checklist, mô tả, trọng số và tính bắt buộc. Thuộc tính: `ChecklistItemId`, `ChecklistTemplateId`, `LineNo`, `Description`, `IsRequired`, `Weight`. | [entity](../../src/HotelOps.Api/Compact/Entities/ChecklistItem.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `checklist_templates` (table) — ChecklistTemplate | Mẫu checklist theo kind/branch/code/version. Thuộc tính: `ChecklistTemplateId`, `BranchId`, `Code`, `VersionNo`, `Name`, `Kind`, `PublishedAt`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/ChecklistTemplate.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `departments` (table) — Department | Bộ phận thuộc branch; không suy scope quyền trực tiếp từ department. Thuộc tính: `DepartmentId`, `BranchId`, `Code`, `Name`, `Description`, `ManagerUserId`, `IsActive`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Department.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `document_events` (table) — DocumentEvent | Lịch sử command/chuyển trạng thái của chứng từ kho. Thuộc tính: `DocumentEventId`, `BranchId`, `DocumentId`, `LineId`, `EventType`, `RevisionNo`, `ActorUserId`, `QuantitySnapshot`. | [entity](../../src/HotelOps.Api/Compact/Entities/DocumentEvent.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `inspection_findings` (table) — InspectionFinding | Phát hiện kiểm tra và thông tin xử lý/giải quyết. Thuộc tính: `FindingId`, `BranchId`, `InspectionWorkId`, `WorkChecklistItemId`, `ReworkWorkId`, `SeverityId`, `Description`, `Status`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/InspectionFinding.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `inventory_documents` (table) — InventoryDocument | Header chứng từ kho đa loại, nguồn, kho/branch, approval/posting và trạng thái. Thuộc tính: `DocumentId`, `BranchId`, `DocumentNo`, `Kind`, `Status`, `DepartmentId`, `SourceWarehouseId`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/InventoryDocument.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `inventory_document_lines` (table) — InventoryDocumentLine | Dòng item/unit/quantity với conversion snapshot, lượng requested/approved/actual/count và nguồn dòng. Thuộc tính: `LineId`, `BranchId`, `DocumentId`, `LineNo`, `ItemId`, `UnitId`, `ConversionFactor`, `RequestedQty`, `ApprovedQty`, `ActualQty`, `BaseQty`, `CountedQty`, `ExpectedQty`, `DamagedQty`, `MissingQty`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/InventoryDocumentLine.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `inventory_items` (table) — InventoryItem | Danh mục hàng dùng base unit và reference category; không phải từng tài sản định danh. Thuộc tính: `ItemId`, `Code`, `Name`, `CategoryId`, `BaseUnitId`, `Description`, `IsActive`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/InventoryItem.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `item_lifecycle_profiles` (table) — ItemLifecycleProfile | Cách quản lý CONSUMABLE/REUSABLE/ASSET và chính sách vòng đời theo branch/item. Thuộc tính: `BranchId`, `ItemId`, `Classification`, `ExpiryPolicy`, `UpdatedAt`, `UpdatedBy`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs) |
| `stock_batches` (table) — StockBatch | Lô hàng, provenance nguồn, metadata ngày/hạn, trạng thái kiểm chứng. Thuộc tính: `BatchId`, `BranchId`, `WarehouseId`, `ItemId`, `LotNumber`, `ReceivedAt`, `ExpiresOn`, `ReceivedQuantity`, `WarehouseQuantity`, `ReservedQuantity`, `Status`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs) |
| `stock_batch_entries` (table) — StockBatchEntry | Bút toán số lượng theo lô; không thay stock_movements tổng. Thuộc tính: `EntryId`, `BatchId`, `MovementId`, `LedgerId`, `Kind`, `Quantity`, `OccurredAt`. | [entity](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs) |
| `staff_batch_balances` (table) — StaffBatchBalance | Phần số dư nhân viên phân bổ theo lô. Thuộc tính: `StaffBatchBalanceId`, `BalanceId`, `BatchId`, `Quantity`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs) |
| `inventory_policies` (table) — InventoryPolicy | Ngưỡng minimum/target theo kho/item. Thuộc tính: `InventoryPolicyId`, `BranchId`, `WarehouseId`, `ItemId`, `MinimumQty`, `TargetQty`, `LowStockEpisode`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/InventoryPolicy.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `locations` (table) — Location | Cây vị trí trong branch qua parent location, loại/tầng. Thuộc tính: `LocationId`, `BranchId`, `ParentLocationId`, `Kind`, `Code`, `Name`, `FloorNumber`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Location.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `memberships` (table) — Membership | Quan hệ user–branch/department theo kind và khoảng hiệu lực. Thuộc tính: `MembershipId`, `BranchId`, `UserId`, `DepartmentId`, `Kind`, `AccessLevel`, `IsPrimary`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Membership.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `notifications` (table) — Notification | Thông báo theo người nhận/branch/nguồn, trạng thái delivered/read/ack. Thuộc tính: `NotificationId`, `BranchId`, `RecipientUserId`, `WorkId`, `DocumentId`, `RoomId`, `EventKey`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Notification.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `permissions` (table) — Permission | Danh mục permission code/module và active. Thuộc tính: `PermissionId`, `Code`, `ModuleCode`, `Description`, `IsActive`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Permission.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `reference_values` (table) — ReferenceValue | Danh mục tham chiếu có kind/code, hierarchy, UOM conversion và settings JSON. Thuộc tính: `ReferenceId`, `Kind`, `Code`, `Name`, `ParentId`, `BaseUnitId`, `ConversionFactor`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/ReferenceValue.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `request_workflows` (table) — RequestWorkflow | Trạng thái domain request gắn WorkId, queue role/handler/correlation và document/allocation. Thuộc tính: `WorkId`, `BranchId`, `RequestType`, `Status`, `QueueRoleId`, `HandlerUserId`, `AllocationId`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/RequestWorkflow.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Requests.cs) |
| `request_workflow_lines` (table) — RequestWorkflowLine | Nhu cầu item, requested/approved quantity, snapshot tồn/minimum và dòng chứng từ. Thuộc tính: `RequestLineId`, `WorkId`, `ItemId`, `UnitId`, `RequestedQuantity`, `ApprovedQuantity`, `StockAtRequest`. | [entity](../../src/HotelOps.Api/Compact/Entities/RequestWorkflow.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Requests.cs) |
| `request_workflow_events` (table) — RequestWorkflowEvent | Bằng chứng action, role, queue, handler, payload hash/operation key và phiên bản. Thuộc tính: `RequestEventId`, `WorkId`, `BranchId`, `Action`, `PreviousStatus`, `NewStatus`, `PreviousQueueRoleId`. | [entity](../../src/HotelOps.Api/Compact/Entities/RequestWorkflow.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Requests.cs) |
| `reusable_positions` (table) — ReusablePosition | Custody/địa điểm/trạng thái và số lượng reusable theo item/branch. Thuộc tính: `PositionId`, `BranchId`, `ItemId`, `WarehouseId`, `UserId`, `RoomId`, `LocationKey`, `Status`, `Quantity`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/ReusableInventory.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs) |
| `reusable_movements` (table) — ReusableMovement | Lịch sử chuyển custody/số lượng reusable và nguồn nghiệp vụ. Thuộc tính: `ReusableMovementId`, `BranchId`, `ItemId`, `SourcePositionId`, `DestinationPositionId`, `Quantity`, `Kind`. | [entity](../../src/HotelOps.Api/Compact/Entities/ReusableInventory.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs) |
| `reusable_write_offs` (table) — ReusableWriteOff | Đề xuất loại bỏ reusable, lý do, người quyết định và trạng thái. Thuộc tính: `WriteOffId`, `BranchId`, `PositionId`, `Quantity`, `Reason`, `Status`, `CreatedBy`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/ReusableInventory.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs) |
| `roles` (table) — Role | Role code/name/description/active; không chứa quyền ngầm từ tên. Thuộc tính: `RoleId`, `Code`, `Name`, `Description`, `IsActive`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Role.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `role_permissions` (table) — RolePermission | Liên kết role–permission và data scope. Thuộc tính: `GrantId`, `RoleId`, `PermissionId`, `DataScope`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/RolePermission.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `rooms` (table) — Room | Phòng theo branch/type/location, operational status, turnover và current cleaning. Thuộc tính: `RoomId`, `BranchId`, `LocationId`, `RoomTypeId`, `DepartmentId`, `Code`, `OperationalStatus`, `TurnoverNo`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Room.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `room_blocks` (table) — RoomBlock | Nguyên nhân chặn phòng và công việc nguồn, thời điểm/người mở chặn. Thuộc tính: `BlockId`, `BranchId`, `RoomId`, `SourceWorkId`, `Reason`, `BlockedBy`, `BlockedAt`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/RoomBlock.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `room_events` (table) — RoomEvent | Lịch sử lifecycle phòng theo turnover và operation key. Thuộc tính: `RoomEventId`, `BranchId`, `RoomId`, `SourceWorkId`, `TurnoverNo`, `EventType`, `FromStatus`, `ToStatus`. | [entity](../../src/HotelOps.Api/Compact/Entities/RoomEvent.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `room_types` (table) — RoomType | Loại phòng/capacity theo branch, làm cơ sở định mức. Thuộc tính: `RoomTypeId`, `BranchId`, `Code`, `Name`, `Capacity`, `Description`, `IsActive`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/RoomType.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `stock_movements` (table) — StockMovement | Sổ kho signed base quantity theo dòng chứng từ; nguồn đảo bút toán khi có. Thuộc tính: `MovementId`, `BranchId`, `LineId`, `WarehouseId`, `ItemId`, `SignedBaseQty`, `UnitCost`. | [entity](../../src/HotelOps.Api/Compact/Entities/StockMovement.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `supply_configurations` (table) — SupplyConfiguration | Nhóm A/B/C, item hoặc asset, cấp đầu ca, định mức/cấu hình kho theo branch. Thuộc tính: `ConfigurationId`, `BranchId`, `ItemId`, `AssetId`, `SupplyGroup`, `WarehouseId`, `UnitId`, `InitialQuantity`, `PerGuestQuantity`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Supply.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs) |
| `staff_supply_allocations` (table) — StaffSupplyAllocation | Đợt cấp vật tư gắn nhân viên và workday assignment, trạng thái đóng/thiếu. Thuộc tính: `AllocationId`, `BranchId`, `UserId`, `AssignmentId`, `Status`, `ShortageReason`, `CreatedAt`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Supply.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs) |
| `staff_supply_balances` (table) — StaffSupplyBalance | Số dư/snapshot định mức cấp–giữ–tiêu hao–hoàn của allocation/item. Thuộc tính: `BalanceId`, `AllocationId`, `ConfigurationId`, `ItemId`, `WarehouseId`, `UnitId`, `InitialTarget`, `PerGuestQuantity`, `ReclassifiedQuantity`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Supply.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs) |
| `supply_reservations` (table) — SupplyReservation | Liên kết lượng vật tư với work/assignment và trạng thái giải quyết. Thuộc tính: `ReservationId`, `BalanceId`, `WorkId`, `RoomId`, `Capacity`, `PerGuestQuantity`, `Quantity`, `UsableQuantity`, `Status`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Supply.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs) |
| `staff_supply_ledger` (table) — StaffSupplyLedger | Nhật ký biến động vật tư nhân viên và nguồn nghiệp vụ. Thuộc tính: `LedgerId`, `BalanceId`, `Kind`, `Quantity`, `WorkId`, `ReservationId`, `DocumentLineId`. | [entity](../../src/HotelOps.Api/Compact/Entities/Supply.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs) |
| `supply_stock_documents` (table) — SupplyStockDocument | Liên kết evidence cấp vật tư với chứng từ/ledger theo model. Thuộc tính: `DocumentId`, `AllocationId`, `WarehouseId`, `Purpose`, `OperationKey`, `RequestWorkId`. | [entity](../../src/HotelOps.Api/Compact/Entities/Supply.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Supplies.cs) |
| `users` (table) — User | Tài khoản, trạng thái account/employment và hồ sơ; hash/stamp là dữ liệu bảo mật, không trả như hồ sơ công khai. Thuộc tính: `UserId`, `EmployeeCode`, `Username`, `Email`, `FullName`, `Phone`, `EmploymentStatus`, `AccountStatus`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/User.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `user_roles` (table) — UserRole | Role assignment theo user/branch, thời điểm gán/hết hạn/thu hồi. Thuộc tính: `UserRoleId`, `UserId`, `RoleId`, `BranchId`, `AssignedBy`, `AssignedAt`, `ExpiresAt`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/UserRole.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `user_sessions` (table) — UserSession | Hash phiên và hiệu lực/hủy/security stamp; không lưu token thô trong tài liệu. Thuộc tính: `SessionId`, `UserId`, `ExpiresAt`, `RevokedAt`, `CreatedAt`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/UserSession.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `v_backlog_handovers` (view) — VBacklogHandover | Projection bàn giao công việc tồn. Thuộc tính: `WorkEventId`, `BranchId`, `WorkId`, `SenderUserId`, `RecipientUserId`, `Reason`, `OccurredAt`. | [entity](../../src/HotelOps.Api/Compact/Entities/VBacklogHandover.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `v_inventory_document_totals` (view) — VInventoryDocumentTotal | Projection tổng số lượng/giá trị của chứng từ; không phải hóa đơn khách. Thuộc tính: `DocumentId`, `BranchId`, `Kind`, `Status`, `LineCount`, `BaseQty`, `TotalCost`. | [entity](../../src/HotelOps.Api/Compact/Entities/VInventoryDocumentTotal.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `v_material_fulfillment` (view) — VMaterialFulfillment | Projection lượng yêu cầu/được đáp ứng/còn lại. Thuộc tính: `DocumentId`, `BranchId`, `LineId`, `ItemId`, `RequestedQty`, `ApprovedQty`, `ConversionFactor`, `IssuedBaseQty`, `MissingBaseQty`. | [entity](../../src/HotelOps.Api/Compact/Entities/VMaterialFulfillment.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `v_room_readiness` (view) — VRoomReadiness | Projection readiness và occupancy theo phòng. Thuộc tính: `RoomId`, `BranchId`, `OperationalStatus`, `TurnoverNo`, `IsOccupied`, `Readiness`. | [entity](../../src/HotelOps.Api/Compact/Entities/VRoomReadiness.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `v_stock_balances` (view) — VStockBalance | Projection tồn kho theo branch/warehouse/item từ sổ. Thuộc tính: `BranchId`, `WarehouseId`, `ItemId`, `BaseQty`. | [entity](../../src/HotelOps.Api/Compact/Entities/VStockBalance.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `v_work_duration` (view) — VWorkDuration | Projection thời lượng công việc từ intervals. Thuộc tính: `BranchId`, `WorkId`, `UserId`, `CompletedSeconds`, `OpenIntervals`. | [entity](../../src/HotelOps.Api/Compact/Entities/VWorkDuration.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `warehouses` (table) — Warehouse | Kho hoạt động theo branch/location/department. Thuộc tính: `WarehouseId`, `BranchId`, `Code`, `Name`, `LocationId`, `DepartmentId`, `IsActive`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Warehouse.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `work_assignments` (table) — WorkAssignment | Lịch sử người được giao, nhận, kết thúc và trạng thái trách nhiệm của work. Thuộc tính: `AssignmentId`, `BranchId`, `WorkId`, `AssigneeUserId`, `AssignedBy`, `AssignmentStatus`, `AssignedAt`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/WorkAssignment.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `work_checklist_items` (table) — WorkChecklistItem | Checklist snapshot và outcome/note/người kiểm tại công việc. Thuộc tính: `WorkChecklistItemId`, `BranchId`, `WorkId`, `ChecklistTemplateId`, `ChecklistItemId`, `DescriptionSnapshot`, `RequiredSnapshot`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/WorkChecklistItem.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `work_events` (table) — WorkEvent | Lịch sử work, from/to status, actor, key và snapshot bằng chứng. Thuộc tính: `WorkEventId`, `BranchId`, `WorkId`, `EventType`, `RecipientUserId`, `RelatedEventId`, `ActorUserId`, `FromStatus`, `ToStatus`. | [entity](../../src/HotelOps.Api/Compact/Entities/WorkEvent.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `work_intervals` (table) — WorkInterval | Khoảng thời gian thực hiện work/assignment/user, đóng/mở và lý do. Thuộc tính: `IntervalId`, `BranchId`, `WorkId`, `AssignmentId`, `UserId`, `OpenedBy`, `OpenedAt`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/WorkInterval.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `work_items` (table) — WorkItem | Aggregate công việc đa kind, branch, phòng/tài sản, parent, deadline/trạng thái/kết quả. Thuộc tính: `WorkId`, `BranchId`, `WorkNo`, `Kind`, `Status`, `Title`, `Description`, `TurnoverNo`, `Result`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/WorkItem.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `work_links` (table) — WorkLink | Liên kết SOURCE và các relation hợp lệ giữa work items trong branch. Thuộc tính: `WorkLinkId`, `BranchId`, `SourceWorkId`, `TargetWorkId`, `Relation`, `CreatedBy`, `CreatedAt`. | [entity](../../src/HotelOps.Api/Compact/Entities/WorkLink.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `work_templates` (table) — WorkTemplate | Cấu hình lịch sinh công việc/kind và đối tượng liên quan. Thuộc tính: `WorkTemplateId`, `BranchId`, `Code`, `Kind`, `Title`, `Instruction`, `DepartmentId`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/WorkTemplate.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs) |
| `workday_shifts` (table) — WorkdayShift | Mẫu ca theo branch/department/role, start/end minute và capacity. Thuộc tính: `ShiftId`, `BranchId`, `DepartmentId`, `RoleId`, `Name`, `StartMinute`, `EndMinute`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Workday.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Workday.cs) |
| `workday_assignments` (table) — WorkdayAssignment | Ca theo ngày được giao cho user, trạng thái PLANNED/WORKING/ENDED/CANCELLED. Thuộc tính: `AssignmentId`, `ShiftId`, `UserId`, `WorkDate`, `Status`, `StartedAt`, `EndedAt`, `RowVersion`. | [entity](../../src/HotelOps.Api/Compact/Entities/Workday.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Workday.cs) |
| `workday_events` (table) — WorkdayEvent | Audit nghiệp vụ phân ca/bắt đầu/kết thúc/hủy và key. Thuộc tính: `EventId`, `AssignmentId`, `ActorUserId`, `Action`, `OperationKey`, `Reason`, `OccurredAt`. | [entity](../../src/HotelOps.Api/Compact/Entities/Workday.cs), [mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Workday.cs) |

## 7.6 Bảng legacy do database/patches tạo

Bốn patch hướng tới HotelOpsDB legacy, không phải migration đầy đủ của Compact runtime. Mười bảng CREATE được ghi đủ dưới đây để giữ phạm vi đầu bài; không nhập chúng vào ERD Compact.

| Bảng legacy | Ý nghĩa logic | Patch nguồn |
|---|---|---|
| stock_transfer_receipts | Header ghi nhận nhận điều chuyển. | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql) |
| stock_transfer_receipt_lines | Chi tiết lượng nhận theo dòng điều chuyển. | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql) |
| stock_receipt_line_details | Chi tiết bổ sung cho dòng phiếu nhập. | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql) |
| stock_return_line_details | Nguồn/chi tiết của dòng phiếu hoàn. | [20261019_inventory_contract.sql](../../database/patches/20261019_inventory_contract.sql) |
| material_request_approval_cycles | Vòng phê duyệt yêu cầu vật tư. | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| material_request_approval_line_snapshots | Snapshot dòng tại vòng duyệt. | [20261020_material_request_contract.sql](../../database/patches/20261020_material_request_contract.sql) |
| material_replenishments | Header yêu cầu bổ sung kho legacy. | [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql) |
| material_replenishment_lines | Chi tiết hàng/lượng bổ sung. | [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql) |
| material_replenishment_receipt_lines | Liên kết lượng nhận với dòng bổ sung. | [20261021_replenishment_contract.sql](../../database/patches/20261021_replenishment_contract.sql) |
| maintenance_material_usages | Vật tư sử dụng trong maintenance và conversion snapshot. | [20261022_maintenance_material_usage_contract.sql](../../database/patches/20261022_maintenance_material_usage_contract.sql) |

Các bảng legacy có sẵn được patch ALTER/add index/FK được giữ trong [schema evidence](../analysis-notes/schema-evidence.json) và [entity inventory](../analysis-notes/entity-inventory.csv); không suy tất cả legacy schema chỉ từ mười CREATE. Một số patch từ chối bảng đã có; không gọi mọi patch là idempotent.

## 7.7 Quy tắc toàn vẹn

| Quy tắc | Ý nghĩa / nguồn |
|---|---|
| Branch consistency | Work/room/asset/warehouse/department và nguồn chứng từ phải cùng scope hoặc đi đúng luồng liên branch. [Context](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs), [SQL integrity](../../scripts/database/compact-v2/02_Integrity.sql). |
| Version và concurrency | Nhiều aggregate có rowversion; command kiểm version trước đổi. Không overwrite âm thầm. [ApiSupport](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs). |
| Operation key | Chống xử lý lặp; tùy service trả lỗi duplicate hoặc trả kết quả cũ khi payload hash khớp. Không khẳng định mọi command retry đều có cùng semantics. [Request actions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs), [RoomService](../../src/HotelOps.Api/Compact/Services/RoomService.cs). |
| Transaction/ledger | Ghi đa bảng trong Atomic; chứng từ/số dư không được tách thành thao tác nửa chừng. Tồn không âm; lượng xuất/nhận không vượt nguồn/phê duyệt. [DocumentService](../../src/HotelOps.Api/Compact/Services/DocumentService.cs), [StockBatchAccounting](../../src/HotelOps.Api/Compact/Services/StockBatchAccounting.cs). |
| Lịch sử và snapshot | Event, assignment, checklist, unit conversion, vật tư/assessment giữ ngữ cảnh tại thời điểm nghiệp vụ. Không tính lại báo cáo cũ bằng định mức hiện tại. [StaffSupplyService.Assessment](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Assessment.cs), [WorkService](../../src/HotelOps.Api/Compact/Services/WorkService.cs). |
| Lifecycle/independence | Status/value theo whitelist/check/trigger; pass/verify cần bằng chứng và người độc lập ở luồng tương ứng. [WorkRules](../../src/HotelOps.Api/Compact/Services/WorkRules.cs), [PaperInspection](../../src/HotelOps.Api/Compact/Services/WorkService.PaperInspection.cs). |
| Soft deactivation | Danh mục/tài khoản/tài sản giữ lịch sử; dependency có thể ngăn deactivate. [DependencyGuard](../../src/HotelOps.Api/Compact/Services/DependencyGuard.cs), [UserService](../../src/HotelOps.Api/Compact/Services/UserService.cs). |
| Startup integrity | SchemaGate kỳ vọng 57 bảng, 234 FK, 116 CHECK, 38 trigger enabled/trusted; compile query mapping. Chưa truy DB để đo các giá trị này. [SchemaGate](../../src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs). |

## 7.8 Giới hạn dựng schema

Chuỗi Compact thực tế nằm ở [render-migration.mjs](../../deployment/render-migration.mjs): baseline, workday/reservation/inspection/remediation, P0 và các delta v2; khác bốn patch legacy. Mode schema-only TEST và mode p0 không tương đương. [Patch refill muộn](../../scripts/database/compact-v2/note-25-11-refill-om.sql) nằm ngoài chuỗi fresh được renderer liệt kê. Từ điển này không thay catalog vật lý cuối sau mọi ALTER; OI-02/03 giữ mở, không chạy migration/seed để tự hợp thức hóa đặc tả.
