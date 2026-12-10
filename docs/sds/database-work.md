# 5.4 Từ điển vật lý — work

[Mục lục SDS](../SDS_HotelOps.md) · [Phương pháp và chuỗi SQL](database.md).

Cột lấy từ CREATE và ADD có nguồn; constraint/index là **ledger DDL theo thứ tự file**, có thể gồm DROP/replace hoặc SQL động. Không coi ledger là catalog constraints cuối đã áp dụng. `Không khai báo` không đồng nghĩa DB live không có default. Không chạy SQL trong tác vụ tài liệu.

## 5.4.1 `work_items`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [WorkItem](../../src/HotelOps.Api/Compact/Entities/WorkItem.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `work_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_work_items PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `work_no` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `kind` | `varchar(24)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `title` | `nvarchar(250)` | Không | `Không khai báo` | CREATE |
| `description` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `department_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `requester_department_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `room_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `location_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `asset_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `category_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `priority_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `severity_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `work_template_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `checklist_template_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `parent_work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `turnover_no` | `int` | Có | `Không khai báo` | CREATE |
| `occurrence_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `progress_percent` | `decimal(5,2)` | Không | `DEFAULT 0` | CREATE |
| `planned_start_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `due_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `response_deadline_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `actual_start_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `completed_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `closed_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `verified_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `verified_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `result` | `varchar(20)` | Có | `Không khai báo` | CREATE |
| `completion_note` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `created_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |
| `category_kind` | `varchar(40)` | Không | `DEFAULT 'WORK_CATEGORY'` | CREATE |
| `priority_kind` | `varchar(40)` | Không | `DEFAULT 'PRIORITY'` | CREATE |
| `severity_kind` | `varchar(40)` | Không | `DEFAULT 'SEVERITY'` | CREATE |

### 5.4.1.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_department_id FOREIGN KEY (department_id,branch_id) REFERENCES dbo.departments (department_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_requester_department_id FOREIGN KEY (requester_department_id,branch_id) REFERENCES dbo.departments (department_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_room_id FOREIGN KEY (room_id,branch_id) REFERENCES dbo.rooms (room_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_location_id FOREIGN KEY (location_id,branch_id) REFERENCES dbo.locations (location_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_asset_id FOREIGN KEY (asset_id,branch_id) REFERENCES dbo.assets (asset_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_work_template_id FOREIGN KEY (work_template_id,branch_id) REFERENCES dbo.work_templates (work_template_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_checklist_template_id FOREIGN KEY (checklist_template_id,branch_id) REFERENCES dbo.checklist_templates (checklist_template_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_parent_work_id FOREIGN KEY (parent_work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_created_by FOREIGN KEY (created_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_verified_by FOREIGN KEY (verified_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_category_id FOREIGN KEY (category_id,category_kind) REFERENCES dbo.reference_values (reference_id,kind);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_priority_id FOREIGN KEY (priority_id,priority_kind) REFERENCES dbo.reference_values (reference_id,kind);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT FK_work_items_severity_id FOREIGN KEY (severity_id,severity_kind) REFERENCES dbo.reference_values (reference_id,kind);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_verification_pair CHECK ((verified_by IS NULL AND verified_at IS NULL) OR (verified_by IS NOT NULL AND verified_at IS NOT NULL AND verified_at>=created_at));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_review_required CHECK (NOT ((kind='INSPECTION' AND status IN ('PASSED','FAILED')) OR (kind IN ('INCIDENT','MAINTENANCE','OPERATIONAL') AND status='CLOSED')) OR (verified_by IS NOT NULL AND verified_at IS NOT NULL));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_parent_kind CHECK (parent_work_id IS NULL OR kind IN ('INSPECTION','REWORK','MAINTENANCE'));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_category_kind CHECK (category_kind='WORK_CATEGORY');` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_priority_kind CHECK (priority_kind='PRIORITY');` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_severity_kind CHECK (severity_kind='SEVERITY');` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_progress CHECK (progress_percent BETWEEN 0 AND 100);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_parent CHECK (parent_work_id IS NULL OR parent_work_id<>work_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_room_cycle CHECK (kind NOT IN ('CLEANING','INSPECTION','REWORK') OR (room_id IS NOT NULL AND turnover_no IS NOT NULL AND turnover_no>=0));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_dates CHECK ((completed_at IS NULL OR actual_start_at IS NULL OR completed_at>=actual_start_at) AND (closed_at IS NULL OR closed_at>=created_at));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_kind_status CHECK ( (kind='CLEANING' AND status IN ('PENDING_ASSIGNMENT','ASSIGNED','IN_PROGRESS','ON_HOLD','PENDING_INSPECTION','REWORK_REQUIRED','COMPLETED','CANCELLED')) OR (kind='REWORK' AND status IN ('PENDING_ACCEPTANCE','ACCEPTED','IN_PROGRESS','ON_HOLD','PENDING_REINSPECTION','COMPLETED','FAILED','CANCELLED')) OR (kind='INSPECTION' AND status IN ('ASSIGNED','INSPECTING','PENDING_CONCLUSION','PASSED','FAILED','CANCELLED')) OR (kind='INCIDENT' AND status IN ('OPEN','IN_PROGRESS','RESOLVED','CLOSED','CANCELLED')) OR (kind='MAINTENANCE' AND status IN ('PENDING','IN_PROGRESS','ON_HOLD','COMPLETED','CLOSED','CANCELLED')) OR (kind='OPERATIONAL' AND status IN ('PENDING_ASSIGNMENT','ASSIGNED','ACCEPTED','IN_PROGRESS','PAUSED','PENDING_VERIFICATION','CLOSED','CANCELLED')) OR (kind='INTERNAL_REQUEST' AND status IN ('DRAFT','SUBMITTED','PENDING_ACCEPTANCE','ACCEPTED','IN_PROGRESS','COMPLETED','CLOSED','REJECTED','CANCELLED')));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_items ADD CONSTRAINT CK_work_items_inspection_result CHECK (kind<>'INSPECTION' OR (status='PASSED' AND result IS NOT NULL AND result='PASS') OR (status='FAILED' AND result IS NOT NULL AND result='FAIL') OR (status NOT IN ('PASSED','FAILED') AND result IS NULL));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_items_work_id_branch_id ON dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_items_branch_id_work_no ON dbo.work_items (branch_id,work_no);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_items_work_id_branch_id_room_id_turnover_no ON dbo.work_items (work_id,branch_id,room_id,turnover_no);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_items_work_id_checklist_template_id ON dbo.work_items (work_id,checklist_template_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_items_work_template_id_occurrence_at ON dbo.work_items (work_template_id,occurrence_at) WHERE work_template_id IS NOT NULL AND occurrence_at IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE INDEX IX_work_items_branch_id_kind_status_due_at ON dbo.work_items (branch_id,kind,status,due_at);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE INDEX IX_work_items_room_id_turnover_no_kind ON dbo.work_items (room_id,turnover_no,kind);` |

## 5.4.2 `work_assignments`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [WorkAssignment](../../src/HotelOps.Api/Compact/Entities/WorkAssignment.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `assignment_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_work_assignments PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `work_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `assignee_user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `assigned_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `assignment_status` | `varchar(20)` | Không | `DEFAULT 'ACTIVE'` | CREATE |
| `assigned_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `accepted_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `ended_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.4.2.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_assignments ADD CONSTRAINT FK_work_assignments_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_assignments ADD CONSTRAINT FK_work_assignments_work_id FOREIGN KEY (work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_assignments ADD CONSTRAINT FK_work_assignments_assignee_user_id FOREIGN KEY (assignee_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_assignments ADD CONSTRAINT FK_work_assignments_assigned_by FOREIGN KEY (assigned_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_assignments ADD CONSTRAINT CK_work_assignments_status CHECK ((assignment_status='ACTIVE' AND ended_at IS NULL) OR (assignment_status IN ('COMPLETED','REASSIGNED','CANCELLED') AND ended_at IS NOT NULL AND ended_at>=assigned_at));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_assignments_assignment_id_branch_id ON dbo.work_assignments (assignment_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_assignments_work_id ON dbo.work_assignments (work_id) WHERE assignment_status='ACTIVE';` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_assignments_assignment_id_work_id_branch_id_assignee_user_id ON dbo.work_assignments (assignment_id,work_id,branch_id,assignee_user_id);` |

## 5.4.3 `work_intervals`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [WorkInterval](../../src/HotelOps.Api/Compact/Entities/WorkInterval.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `interval_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_work_intervals PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `work_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `assignment_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `opened_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `opened_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `closed_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `closed_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `close_reason` | `varchar(20)` | Có | `Không khai báo` | CREATE |
| `effective_started_at` | `datetime2(7)` | Không | `Không khai báo` | CREATE |
| `effective_ended_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.4.3.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_intervals ADD CONSTRAINT FK_work_intervals_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_intervals ADD CONSTRAINT FK_work_intervals_assignment_identity FOREIGN KEY (assignment_id,work_id,branch_id,user_id) REFERENCES dbo.work_assignments (assignment_id,work_id,branch_id,assignee_user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_intervals ADD CONSTRAINT FK_work_intervals_work_id FOREIGN KEY (work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_intervals ADD CONSTRAINT FK_work_intervals_user_id FOREIGN KEY (user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_intervals ADD CONSTRAINT FK_work_intervals_opened_by FOREIGN KEY (opened_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_intervals ADD CONSTRAINT FK_work_intervals_closed_by FOREIGN KEY (closed_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_intervals ADD CONSTRAINT CK_work_intervals_dates CHECK ((closed_at IS NULL AND closed_by IS NULL AND effective_ended_at IS NULL AND close_reason IS NULL) OR (closed_at IS NOT NULL AND closed_by IS NOT NULL AND effective_ended_at IS NOT NULL AND close_reason IS NOT NULL AND closed_at>=opened_at AND effective_ended_at>=effective_started_at));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_intervals ADD CONSTRAINT CK_work_intervals_reason CHECK (close_reason IS NULL OR close_reason IN ('PAUSE','COMPLETE','REASSIGN','CANCEL'));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_intervals_interval_id_branch_id ON dbo.work_intervals (interval_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_intervals_user_id ON dbo.work_intervals (user_id) WHERE closed_at IS NULL;` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE INDEX IX_work_intervals_work_id_user_id_effective_started_at ON dbo.work_intervals (work_id,user_id,effective_started_at);` |

## 5.4.4 `work_events`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [WorkEvent](../../src/HotelOps.Api/Compact/Entities/WorkEvent.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `work_event_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_work_events PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `work_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `event_type` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `recipient_user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `related_event_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `actor_user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `from_status` | `varchar(30)` | Có | `Không khai báo` | CREATE |
| `to_status` | `varchar(30)` | Có | `Không khai báo` | CREATE |
| `progress_percent` | `decimal(5,2)` | Có | `Không khai báo` | CREATE |
| `reason` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `snapshot_json` | `nvarchar(max)` | Có | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |

### 5.4.4.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_events ADD CONSTRAINT FK_work_events_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_events ADD CONSTRAINT FK_work_events_work_id FOREIGN KEY (work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_events ADD CONSTRAINT FK_work_events_actor_user_id FOREIGN KEY (actor_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_events ADD CONSTRAINT FK_work_events_recipient_user_id FOREIGN KEY (recipient_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_events ADD CONSTRAINT FK_work_events_related_event FOREIGN KEY (related_event_id,work_id,branch_id) REFERENCES dbo.work_events (work_event_id,work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_events ADD CONSTRAINT CK_work_events_not_self CHECK (related_event_id IS NULL OR related_event_id<>work_event_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_events ADD CONSTRAINT CK_work_events_snapshot_json CHECK (snapshot_json IS NULL OR ISJSON(snapshot_json)=1);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_events ADD CONSTRAINT CK_work_events_progress CHECK (progress_percent IS NULL OR progress_percent BETWEEN 0 AND 100);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_events_work_event_id_branch_id ON dbo.work_events (work_event_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_events_work_id_actor_user_id_operation_key ON dbo.work_events (work_id,actor_user_id,operation_key);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE INDEX IX_work_events_work_id_occurred_at ON dbo.work_events (work_id,occurred_at);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_events_work_event_id_work_id_branch_id ON dbo.work_events (work_event_id,work_id,branch_id);` |

## 5.4.5 `work_links`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [WorkLink](../../src/HotelOps.Api/Compact/Entities/WorkLink.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `work_link_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_work_links PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `source_work_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `target_work_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `relation` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `created_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |

### 5.4.5.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_links ADD CONSTRAINT FK_work_links_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_links ADD CONSTRAINT FK_work_links_source_work_id FOREIGN KEY (source_work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_links ADD CONSTRAINT FK_work_links_target_work_id FOREIGN KEY (target_work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_links ADD CONSTRAINT FK_work_links_created_by FOREIGN KEY (created_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_links ADD CONSTRAINT CK_work_links_self CHECK (source_work_id<>target_work_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_links ADD CONSTRAINT CK_work_links_relation CHECK (relation IN ('SOURCE','DEPENDS_ON','REWORK_OF','REINSPECTION_OF','RELATED','BLOCKS'));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_links_work_link_id_branch_id ON dbo.work_links (work_link_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_links_source_work_id_target_work_id_relation ON dbo.work_links (source_work_id,target_work_id,relation);` |

## 5.4.6 `work_checklist_items`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [WorkChecklistItem](../../src/HotelOps.Api/Compact/Entities/WorkChecklistItem.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `work_checklist_item_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_work_checklist_items PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `work_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `checklist_template_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `checklist_item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `description_snapshot` | `nvarchar(2000)` | Không | `Không khai báo` | CREATE |
| `required_snapshot` | `bit` | Không | `Không khai báo` | CREATE |
| `weight_snapshot` | `decimal(9,3)` | Không | `Không khai báo` | CREATE |
| `outcome` | `varchar(10)` | Có | `Không khai báo` | CREATE |
| `note` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `checked_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `checked_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.4.6.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_checklist_items ADD CONSTRAINT FK_work_checklist_items_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_checklist_items ADD CONSTRAINT FK_work_checklist_items_work_id FOREIGN KEY (work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_checklist_items ADD CONSTRAINT FK_work_checklist_items_work_template FOREIGN KEY (work_id,checklist_template_id) REFERENCES dbo.work_items (work_id,checklist_template_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_checklist_items ADD CONSTRAINT FK_work_checklist_items_item_template FOREIGN KEY (checklist_item_id,checklist_template_id) REFERENCES dbo.checklist_items (checklist_item_id,checklist_template_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_checklist_items ADD CONSTRAINT FK_work_checklist_items_checked_by FOREIGN KEY (checked_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_checklist_items ADD CONSTRAINT CK_work_checklist_items_outcome CHECK ((outcome IS NULL AND checked_by IS NULL AND checked_at IS NULL) OR (outcome IS NOT NULL AND outcome IN ('PASS','FAIL','NA') AND checked_by IS NOT NULL AND checked_at IS NOT NULL));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.work_checklist_items ADD CONSTRAINT CK_work_checklist_items_weight CHECK (weight_snapshot>=0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_checklist_items_work_checklist_item_id_branch_id ON dbo.work_checklist_items (work_checklist_item_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_checklist_items_work_id_checklist_item_id ON dbo.work_checklist_items (work_id,checklist_item_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_work_checklist_items_work_checklist_item_id_work_id ON dbo.work_checklist_items (work_checklist_item_id,work_id);` |

## 5.4.7 `inspection_findings`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [InspectionFinding](../../src/HotelOps.Api/Compact/Entities/InspectionFinding.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `finding_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_inspection_findings PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `inspection_work_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `work_checklist_item_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `rework_work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `severity_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `description` | `nvarchar(2000)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(20)` | Không | `DEFAULT 'OPEN'` | CREATE |
| `assigned_to` | `bigint` | Có | `Không khai báo` | CREATE |
| `resolved_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `resolution_note` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |
| `severity_kind` | `varchar(40)` | Không | `DEFAULT 'SEVERITY'` | CREATE |

### 5.4.7.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inspection_findings ADD CONSTRAINT FK_inspection_findings_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inspection_findings ADD CONSTRAINT FK_inspection_findings_inspection_work_id FOREIGN KEY (inspection_work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inspection_findings ADD CONSTRAINT FK_inspection_findings_rework_work_id FOREIGN KEY (rework_work_id,branch_id) REFERENCES dbo.work_items (work_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inspection_findings ADD CONSTRAINT FK_inspection_findings_result FOREIGN KEY (work_checklist_item_id,inspection_work_id) REFERENCES dbo.work_checklist_items (work_checklist_item_id,work_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inspection_findings ADD CONSTRAINT FK_inspection_findings_severity_id FOREIGN KEY (severity_id,severity_kind) REFERENCES dbo.reference_values (reference_id,kind);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inspection_findings ADD CONSTRAINT FK_inspection_findings_assigned_to FOREIGN KEY (assigned_to) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inspection_findings ADD CONSTRAINT CK_inspection_findings_severity_kind CHECK (severity_kind='SEVERITY');` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inspection_findings ADD CONSTRAINT CK_inspection_findings_status CHECK (status IN ('OPEN','IN_PROGRESS','RESOLVED','CANCELLED'));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.inspection_findings ADD CONSTRAINT CK_inspection_findings_resolution CHECK (status<>'RESOLVED' OR (resolved_at IS NOT NULL AND resolution_note IS NOT NULL));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_inspection_findings_finding_id_branch_id ON dbo.inspection_findings (finding_id,branch_id);` |

<!-- Record of Changes: 28/11/2026; DOCS-F01; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->
