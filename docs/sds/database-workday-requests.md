# 5.9 Từ điển vật lý — workday-requests

[Mục lục SDS](../SDS_HotelOps.md) · [Phương pháp và chuỗi SQL](database.md).

Cột lấy từ CREATE và ADD có nguồn; constraint/index là **ledger DDL theo thứ tự file**, có thể gồm DROP/replace hoặc SQL động. Không coi ledger là catalog constraints cuối đã áp dụng. `Không khai báo` không đồng nghĩa DB live không có default. Không chạy SQL trong tác vụ tài liệu.

## 5.9.1 `workday_shifts`

[SQL CREATE](../../scripts/database/compact-v2/06_Workday.sql) · [WorkdayShift](../../src/HotelOps.Api/Compact/Entities/Workday.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Workday.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `shift_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `REFERENCES dbo.branches(branch_id)` | CREATE |
| `department_id` | `bigint` | Không | `REFERENCES dbo.departments(department_id)` | CREATE |
| `role_id` | `bigint` | Không | `REFERENCES dbo.roles(role_id)` | CREATE |
| `name` | `nvarchar(150)` | Không | `Không khai báo` | CREATE |
| `start_minute` | `int` | Không | `Không khai báo` | CREATE |
| `end_minute` | `int` | Không | `Không khai báo` | CREATE |
| `capacity` | `int` | Không | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.9.1.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/06_Workday.sql) | `CONSTRAINT CK_workday_shift_time CHECK(start_minute>=0 AND end_minute<=1440 AND start_minute<end_minute)` |
| [SQL](../../scripts/database/compact-v2/06_Workday.sql) | `CONSTRAINT CK_workday_shift_capacity CHECK(capacity BETWEEN 1 AND 100)` |
| [SQL](../../scripts/database/compact-v2/06_Workday.sql) | `CONSTRAINT UQ_workday_shift UNIQUE(branch_id,department_id,role_id,start_minute,end_minute)` |

## 5.9.2 `workday_assignments`

[SQL CREATE](../../scripts/database/compact-v2/06_Workday.sql) · [WorkdayAssignment](../../src/HotelOps.Api/Compact/Entities/Workday.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Workday.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `assignment_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `shift_id` | `bigint` | Không | `REFERENCES dbo.workday_shifts(shift_id)` | CREATE |
| `user_id` | `bigint` | Không | `REFERENCES dbo.users(user_id)` | CREATE |
| `work_date` | `date` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(20)` | Không | `DEFAULT 'PLANNED'` | CREATE |
| `started_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `ended_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `created_by` | `bigint` | Không | `REFERENCES dbo.users(user_id)` | CREATE |
| `created_at` | `datetime2` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.9.2.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/06_Workday.sql) | `CONSTRAINT CK_workday_status CHECK(status IN ('PLANNED','WORKING','ENDED','CANCELLED'))` |
| [SQL](../../scripts/database/compact-v2/06_Workday.sql) | `CONSTRAINT CK_workday_timestamps CHECK( (status IN ('PLANNED','CANCELLED') AND started_at IS NULL AND ended_at IS NULL) OR (status='WORKING' AND started_at IS NOT NULL AND ended_at IS NULL) OR (status='ENDED' AND started_at IS NOT NULL AND ended_at>=started_at))` |
| [SQL](../../scripts/database/compact-v2/06_Workday.sql) | `CREATE UNIQUE INDEX UX_workday_one_active ON dbo.workday_assignments(user_id) WHERE status='WORKING';` |
| [SQL](../../scripts/database/compact-v2/06_Workday.sql) | `CREATE UNIQUE INDEX UX_workday_assignment ON dbo.workday_assignments(shift_id,work_date,user_id) WHERE status<>'CANCELLED';` |
| [SQL](../../scripts/database/compact-v2/06_Workday.sql) | `CREATE INDEX IX_workday_week ON dbo.workday_assignments(work_date,shift_id) INCLUDE(user_id,status);` |

## 5.9.3 `workday_events`

[SQL CREATE](../../scripts/database/compact-v2/06_Workday.sql) · [WorkdayEvent](../../src/HotelOps.Api/Compact/Entities/Workday.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Workday.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `event_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `assignment_id` | `bigint` | Không | `REFERENCES dbo.workday_assignments(assignment_id)` | CREATE |
| `actor_user_id` | `bigint` | Không | `REFERENCES dbo.users(user_id)` | CREATE |
| `action` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `UNIQUE` | CREATE |
| `reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |

### 5.9.3.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/06_Workday.sql) | `CONSTRAINT CK_workday_event_action CHECK(action IN ('ASSIGN','START','END','CANCEL'))` |

## 5.9.4 `request_workflows`

[SQL CREATE](../../scripts/database/compact-v2/p0-requests.sql) · [RequestWorkflow](../../src/HotelOps.Api/Compact/Entities/RequestWorkflow.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Requests.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `work_id` | `bigint` | Không | `CONSTRAINT PK_request_workflows PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `request_type` | `varchar(50)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(40)` | Không | `Không khai báo` | CREATE |
| `queue_role_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `handler_user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `allocation_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `document_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `parent_request_work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `correlation_id` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `updated_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.9.4.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT UQ_request_workflow_branch UNIQUE(work_id,branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_workflow_work FOREIGN KEY(work_id,branch_id) REFERENCES dbo.work_items(work_id,branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_workflow_queue FOREIGN KEY(queue_role_id) REFERENCES dbo.roles(role_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_workflow_handler FOREIGN KEY(handler_user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_workflow_allocation FOREIGN KEY(allocation_id) REFERENCES dbo.staff_supply_allocations(allocation_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_workflow_warehouse FOREIGN KEY(warehouse_id,branch_id) REFERENCES dbo.warehouses(warehouse_id,branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_workflow_document FOREIGN KEY(document_id,branch_id) REFERENCES dbo.inventory_documents(document_id,branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_workflow_parent FOREIGN KEY(parent_request_work_id,branch_id) REFERENCES dbo.request_workflows(work_id,branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT CK_request_workflow_parent CHECK(parent_request_work_id IS NULL OR parent_request_work_id<>work_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT CK_request_workflow_type CHECK(request_type IN('GENERAL_INTERNAL_REQUEST','CONSUMABLE_REFILL_REQUEST','WAREHOUSE_REPLENISHMENT_REQUEST','ROOM_DURABLE_ITEM_MISSING','ROOM_EQUIPMENT_DAMAGE','DURABLE_ITEM_REMEDIATION','MAINTENANCE_REMEDIATION','ROOM_REINSPECTION'))` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT CK_request_workflow_status CHECK( (request_type='CONSUMABLE_REFILL_REQUEST' AND allocation_id IS NOT NULL AND warehouse_id IS NULL AND status IN('PENDING_SUPERVISOR','PENDING_STOREKEEPER','FULFILLED','REJECTED','CANCELLED')) OR (request_type='WAREHOUSE_REPLENISHMENT_REQUEST' AND allocation_id IS NULL AND warehouse_id IS NOT NULL AND status IN('PENDING_OPERATIONS_MANAGER','PENDING_RECEIPT','FULFILLED','REJECTED','CANCELLED')) OR (request_type NOT IN('CONSUMABLE_REFILL_REQUEST','WAREHOUSE_REPLENISHMENT_REQUEST') AND allocation_id IS NULL AND warehouse_id IS NULL AND status IN('PENDING_SUPERVISOR','PENDING_STOREKEEPER','PENDING_MAINTENANCE_SUPERVISOR','ACCEPTED','IN_PROGRESS','PENDING_REINSPECTION','REWORK_REQUIRED','FULFILLED','COMPLETED','REJECTED','CANCELLED')))` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT CK_request_workflow_terminal_queue CHECK((status IN('FULFILLED','COMPLETED','REJECTED','CANCELLED') AND queue_role_id IS NULL AND handler_user_id IS NULL) OR (status NOT IN('FULFILLED','COMPLETED','REJECTED','CANCELLED') AND queue_role_id IS NOT NULL))` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CREATE UNIQUE INDEX UX_request_workflow_document ON dbo.request_workflows(document_id) WHERE document_id IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CREATE UNIQUE INDEX UX_request_workflow_open_refill ON dbo.request_workflows(allocation_id) WHERE allocation_id IS NOT NULL AND status<>'FULFILLED' AND status<>'REJECTED' AND status<>'CANCELLED';` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CREATE INDEX IX_request_workflow_queue ON dbo.request_workflows(branch_id,queue_role_id,status,handler_user_id);` |

## 5.9.5 `request_workflow_lines`

[SQL CREATE](../../scripts/database/compact-v2/p0-requests.sql) · [RequestWorkflowLine](../../src/HotelOps.Api/Compact/Entities/RequestWorkflow.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Requests.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `request_line_id` | `bigint` | Không | `IDENTITY CONSTRAINT PK_request_workflow_lines PRIMARY KEY` | CREATE |
| `work_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `unit_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `requested_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `approved_quantity` | `decimal(18,4)` | Có | `Không khai báo` | CREATE |
| `stock_at_request` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `minimum_at_request` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `document_line_id` | `bigint` | Có | `Không khai báo` | CREATE |

### 5.9.5.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT UQ_request_workflow_item UNIQUE(work_id,item_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_line_workflow FOREIGN KEY(work_id) REFERENCES dbo.request_workflows(work_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_line_item FOREIGN KEY(item_id) REFERENCES dbo.inventory_items(item_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_line_unit FOREIGN KEY(unit_id) REFERENCES dbo.reference_values(reference_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_line_document FOREIGN KEY(document_line_id) REFERENCES dbo.inventory_document_lines(line_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT CK_request_line_quantities CHECK(requested_quantity>0 AND stock_at_request>=0 AND minimum_at_request>=0 AND (approved_quantity IS NULL OR (approved_quantity>0 AND approved_quantity<=requested_quantity)))` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CREATE UNIQUE INDEX UX_request_line_document ON dbo.request_workflow_lines(document_line_id) WHERE document_line_id IS NOT NULL;` |

## 5.9.6 `request_workflow_events`

[SQL CREATE](../../scripts/database/compact-v2/p0-requests.sql) · [RequestWorkflowEvent](../../src/HotelOps.Api/Compact/Entities/RequestWorkflow.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Requests.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `request_event_id` | `bigint` | Không | `IDENTITY CONSTRAINT PK_request_workflow_events PRIMARY KEY` | CREATE |
| `work_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `action` | `varchar(40)` | Không | `Không khai báo` | CREATE |
| `previous_status` | `varchar(40)` | Có | `Không khai báo` | CREATE |
| `new_status` | `varchar(40)` | Không | `Không khai báo` | CREATE |
| `previous_queue_role_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `new_queue_role_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `previous_handler_user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `new_handler_user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `actor_user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `actor_role_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `related_document_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `correlation_id` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `payload_hash` | `varchar(64)` | Không | `Không khai báo` | CREATE |
| `previous_version` | `binary(8)` | Có | `Không khai báo` | CREATE |

### 5.9.6.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT UQ_request_event_operation UNIQUE(actor_user_id,operation_key)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_event_workflow FOREIGN KEY(work_id,branch_id) REFERENCES dbo.request_workflows(work_id,branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_event_old_queue FOREIGN KEY(previous_queue_role_id) REFERENCES dbo.roles(role_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_event_new_queue FOREIGN KEY(new_queue_role_id) REFERENCES dbo.roles(role_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_event_old_handler FOREIGN KEY(previous_handler_user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_event_new_handler FOREIGN KEY(new_handler_user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_event_actor FOREIGN KEY(actor_user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_event_actor_role FOREIGN KEY(actor_role_id) REFERENCES dbo.roles(role_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT FK_request_event_document FOREIGN KEY(related_document_id,branch_id) REFERENCES dbo.inventory_documents(document_id,branch_id)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT CK_request_event_hash CHECK(LEN(payload_hash)=64)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CONSTRAINT CK_request_event_rejection_reason CHECK(action NOT IN('reject','rework','fail') OR LEN(LTRIM(RTRIM(ISNULL(reason,N''))))>=10)` |
| [SQL](../../scripts/database/compact-v2/p0-requests.sql) | `CREATE INDEX IX_request_event_timeline ON dbo.request_workflow_events(work_id,request_event_id);` |

## 5.9.7 `notifications`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Notification](../../src/HotelOps.Api/Compact/Entities/Notification.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `notification_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_notifications PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `recipient_user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `document_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `room_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `event_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `notification_type` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `title` | `nvarchar(250)` | Không | `Không khai báo` | CREATE |
| `message` | `nvarchar(max)` | Không | `Không khai báo` | CREATE |
| `requires_acknowledgment` | `bit` | Không | `DEFAULT 0` | CREATE |
| `available_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `lease_id` | `uniqueidentifier` | Có | `Không khai báo` | CREATE |
| `lease_until` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `attempt_count` | `int` | Không | `DEFAULT 0` | CREATE |
| `delivered_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `read_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `acknowledged_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `expires_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `last_error` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.9.7.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.notifications ADD CONSTRAINT FK_notifications_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.notifications ADD CONSTRAINT FK_notifications_recipient_user_id FOREIGN KEY (recipient_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.notifications ADD CONSTRAINT FK_notifications_work_id FOREIGN KEY (work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.notifications ADD CONSTRAINT FK_notifications_document_id FOREIGN KEY (document_id,branch_id) REFERENCES dbo.inventory_documents (document_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.notifications ADD CONSTRAINT FK_notifications_room_id FOREIGN KEY (room_id,branch_id) REFERENCES dbo.rooms (room_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.notifications ADD CONSTRAINT CK_notifications_attempts CHECK (attempt_count>=0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.notifications ADD CONSTRAINT CK_notifications_lease CHECK ((lease_id IS NULL AND lease_until IS NULL) OR (lease_id IS NOT NULL AND lease_until IS NOT NULL));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.notifications ADD CONSTRAINT CK_notifications_ack CHECK (acknowledged_at IS NULL OR (requires_acknowledgment=1 AND delivered_at IS NOT NULL AND acknowledged_at>=delivered_at));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_notifications_notification_id_branch_id ON dbo.notifications (notification_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_notifications_recipient_user_id_event_key ON dbo.notifications (recipient_user_id,event_key);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE INDEX IX_notifications_delivered_at_available_at ON dbo.notifications (delivered_at,available_at);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE INDEX IX_notifications_recipient_user_id_created_at ON dbo.notifications (recipient_user_id,created_at);` |

## 5.9.8 `attachments`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Attachment](../../src/HotelOps.Api/Compact/Entities/Attachment.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `attachment_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_attachments PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `finding_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `document_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `asset_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `storage_key` | `nvarchar(450)` | Không | `Không khai báo` | CREATE |
| `original_name` | `nvarchar(255)` | Không | `Không khai báo` | CREATE |
| `mime_type` | `varchar(150)` | Không | `Không khai báo` | CREATE |
| `byte_length` | `bigint` | Không | `Không khai báo` | CREATE |
| `sha256` | `binary(32)` | Không | `Không khai báo` | CREATE |
| `uploaded_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `invalidated_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `invalidation_reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.9.8.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.attachments ADD CONSTRAINT FK_attachments_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.attachments ADD CONSTRAINT FK_attachments_work_id FOREIGN KEY (work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.attachments ADD CONSTRAINT FK_attachments_finding_id FOREIGN KEY (finding_id,branch_id) REFERENCES dbo.inspection_findings (finding_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.attachments ADD CONSTRAINT FK_attachments_document_id FOREIGN KEY (document_id,branch_id) REFERENCES dbo.inventory_documents (document_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.attachments ADD CONSTRAINT FK_attachments_asset_id FOREIGN KEY (asset_id,branch_id) REFERENCES dbo.assets (asset_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.attachments ADD CONSTRAINT FK_attachments_uploaded_by FOREIGN KEY (uploaded_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.attachments ADD CONSTRAINT CK_attachments_owner CHECK ((CASE WHEN work_id IS NULL THEN 0 ELSE 1 END + CASE WHEN finding_id IS NULL THEN 0 ELSE 1 END + CASE WHEN document_id IS NULL THEN 0 ELSE 1 END + CASE WHEN asset_id IS NULL THEN 0 ELSE 1 END)=1);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.attachments ADD CONSTRAINT CK_attachments_size CHECK (byte_length>=0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.attachments ADD CONSTRAINT CK_attachments_invalidation CHECK ((invalidated_at IS NULL AND invalidation_reason IS NULL) OR (invalidated_at IS NOT NULL AND invalidation_reason IS NOT NULL));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_attachments_attachment_id_branch_id ON dbo.attachments (attachment_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_attachments_storage_key ON dbo.attachments (storage_key);` |

## 5.9.9 `audit_logs`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [AuditLog](../../src/HotelOps.Api/Compact/Entities/AuditLog.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `audit_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_audit_logs PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `actor_user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `entity_type` | `varchar(80)` | Không | `Không khai báo` | CREATE |
| `entity_key` | `nvarchar(150)` | Không | `Không khai báo` | CREATE |
| `action` | `varchar(80)` | Không | `Không khai báo` | CREATE |
| `before_json` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `after_json` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |

### 5.9.9.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.audit_logs ADD CONSTRAINT FK_audit_logs_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.audit_logs ADD CONSTRAINT FK_audit_logs_actor_user_id FOREIGN KEY (actor_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.audit_logs ADD CONSTRAINT CK_audit_logs_before_json CHECK (before_json IS NULL OR ISJSON(before_json)=1);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.audit_logs ADD CONSTRAINT CK_audit_logs_after_json CHECK (after_json IS NULL OR ISJSON(after_json)=1);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE INDEX IX_audit_logs_branch_id_occurred_at ON dbo.audit_logs (branch_id,occurred_at);` |

<!-- Record of Changes: 28/11/2026; DOCS-F01; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->
