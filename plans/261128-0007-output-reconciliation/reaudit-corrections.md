# Re-audit corrections - SRS / SDS

Status: DONE_WITH_CONCERNS

Baseline: `5495c8503497d70d4d0e9b7282581468d783dbea`. All five concrete reviewer findings corrected, plus PL-D01 field coverage. Documentation only; no application/database mutation.

## Exact changes and source evidence

### REVIEW-02a

File: `docs/reconciled-output/Report-3_Software Requirement Specification.docx.md`

**Before**

```text
Secure first login without email integration
```

**After**

```text
Secure initial access through expiring temporary credentials or a single-use emailed invitation
```

Evidence: `src/HotelOps.Api/Compact/Services/AccountInvitationService.cs`

### REVIEW-02b

File: `docs/reconciled-output/Report-3_Software Requirement Specification.docx.md`

**Before**

```text
No public reset token in V1
```

**After**

```text
Prevent account enumeration and token replay while enabling time-limited email recovery
```

Evidence: `src/HotelOps.Api/Compact/Services/AccountInvitationService.cs`

### REVIEW-03a

File: `docs/reconciled-output/Report-3_Software Requirement Specification.docx.md`

**Before**

```text
| UC ID and Name | UC-139 Record Workday Start and End |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Maintenance Staff, Reception, Storekeeper |  |  |
| Trigger | The scheduled shift window becomes eligible for synchronization, or an employee selects End Shift. |  |  |
| Description | Records automatic shift activation and manual or scheduled end; shift time remains separate from work-item time in UC-111. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Workday start/end are recorded; task time remains separate (GBR-140). |  |  |
| Normal Flow | ***Record Workday Start and End*** 1. System synchronizes eligible planned assignments in the branch time zone. 2. System checks the active account, role, branch, schedule and overlapping working shift. 3. System activates the assignment automatically and records AUTO_START; staff do not press Start and there is no public assignment start endpoint. 4. Housekeeping supplies are allocated from the applicable snapshot (UC-152); a stock shortage is reported without inventing stock. 5. User views the current shift. 6. At manual end, System rechecks ownership and work blockers, records Ended and schedules the Housekeeping return (UC-154). 7. Return posting occurs at or after its separate five-minute due time. 8. Automatic expiry follows UC-164 and its role-specific rules. |  |  |
| Alternative Flows | ***Step 8.1\_Shift Ends Automatically*** User is not Housekeeping Staff and the scheduled end time has passed. System ends the shift at the scheduled time (UC-164). The flow ends. |  |  |
| Exceptions | An assignment outside its window or without a valid account, role or branch scope must not be activated. An overlapping Working assignment must not create duplicate attendance. Manual end with blocking work is rejected. Supply return pending is displayed separately from Ended. |  |  |
| Priority | High |  |  |
| Frequency of Use | Automatic synchronization during the schedule; manual or scheduled end as applicable. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-006, GBR-007, GBR-008, GBR-014, GBR-142, GBR-143, GBR-174, GBR-189 |  |  |

```

**After**

```text
| UC ID and Name | UC-139 Record Workday Start and End |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Maintenance Staff, Reception, Storekeeper |  |  |
| Trigger | The scheduled shift window becomes eligible for synchronization, or an employee selects End Shift. |  |  |
| Description | Records automatic shift activation and manual or scheduled end; shift time remains separate from work-item time in UC-111. |  |  |
| Preconditions | **PRE-01 (system activation):** An eligible PLANNED assignment is within its branch-local start/end window; account, branch, department, shift and role are active; current branch access, employment and role membership grant ATTENDANCE_RECORD. No other WORKING assignment, open supply allocation or pending missing custody may exist. No employee login session is required for worker synchronization. **PRE-02 (user interactions):** Viewing or manually ending a shift requires an authenticated user with applicable permission and own-shift scope (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Workday start/end are recorded; task time remains separate (GBR-140). |  |  |
| Normal Flow | ***Record Workday Start and End*** 1. System synchronizes eligible planned assignments in the branch time zone. 2. System checks the active account, role, branch, schedule and overlapping working shift. 3. System activates the assignment automatically and records AUTO_START; staff do not press Start and there is no public assignment start endpoint. 4. Housekeeping supplies are allocated from the applicable snapshot (UC-152); a stock shortage is reported without inventing stock. 5. User views the current shift. 6. At manual end, System rechecks ownership and work blockers, records Ended and schedules the Housekeeping return (UC-154). 7. Return posting occurs at or after its separate five-minute due time. 8. Automatic expiry follows UC-164 and its role-specific rules. |  |  |
| Alternative Flows | ***Step 8.1\_Shift Ends Automatically*** User is not Housekeeping Staff and the scheduled end time has passed. System ends the shift at the scheduled time (UC-164). The flow ends. |  |  |
| Exceptions | An assignment outside its window or without a valid account, role or branch scope must not be activated. An overlapping Working assignment must not create duplicate attendance. Manual end with blocking work is rejected. Supply return pending is displayed separately from Ended. |  |  |
| Priority | High |  |  |
| Frequency of Use | Automatic synchronization during the schedule; manual or scheduled end as applicable. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-006, GBR-007, GBR-008, GBR-014, GBR-142, GBR-143, GBR-174, GBR-189 |  |  |

```

Evidence: `src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs`; `src/HotelOps.Api/Compact/Services/WorkdayService.cs`

### REVIEW-03b

File: `docs/reconciled-output/Report-3_Software Requirement Specification.docx.md`

**Before**

```text
| UC ID and Name | UC-152 Allocate Supplies at Shift Start |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | System |
| Trigger | System automatically activates an eligible Housekeeping Staff shift (UC-139). |  |  |
| Description | Issues the configured group A amenities from the branch warehouse to the housekeeper when the shift starts, based on a snapshot of the configuration. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The shift has just been started. |  |  |
| Postconditions | POST-01: The allocation is Open with all items issued, or Short with the reason when stock is insufficient. |  |  |
| Normal Flow | ***Allocate Supplies at Shift Start*** 1\.	System takes a snapshot of the active group A configuration of the branch. 2\.	System checks that the warehouse holds the shift quantity of every item (GBR-171). 3\.	System posts a supply issue and increases the housekeeper's balances. 4\.	System sets the allocation to Open. 5\.	System saves the allocation, issue and ledger and records the audit log in the same transaction as the shift start (GBR-007, GBR-008). 6\.	System sends an in-app notification to the Storekeeper of the branch (GBR-010). |  |  |
| Alternative Flows | ***Step 2.1\_Stock Insufficient or Not Configured*** At least one item is missing, or no configuration exists. System issues nothing, sets the allocation to Short with the reason and notifies the housekeeper, the Storekeeper and the Housekeeping Supervisor; the shift is still started (GBR-171). The flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Once per housekeeper per shift. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-170, GBR-171 |  |  |

```

**After**

```text
| UC ID and Name | UC-152 Allocate Supplies at Shift Start |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | System |
| Trigger | System automatically activates an eligible Housekeeping Staff shift (UC-139). |  |  |
| Description | Issues the configured group A amenities from the branch warehouse to the housekeeper when the shift starts, based on a snapshot of the configuration. |  |  |
| Preconditions | PRE-01: System has automatically activated an eligible HK_STAFF assignment under UC-139; the allocation runs within the same transaction using persisted assignment authorization. PRE-02: No allocation for this assignment, other open allocation or pending missing custody exists. An employee login session is not required; login and permissions apply to subsequent user interactions (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: The allocation is Open with all items issued, or Short with the reason when stock is insufficient. |  |  |
| Normal Flow | ***Allocate Supplies at Shift Start*** 1\.	System takes a snapshot of the active group A configuration of the branch. 2\.	System checks that the warehouse holds the shift quantity of every item (GBR-171). 3\.	System posts a supply issue and increases the housekeeper's balances. 4\.	System sets the allocation to Open. 5\.	System saves the allocation, issue and ledger and records the audit log in the same transaction as the shift start (GBR-007, GBR-008). 6\.	System sends an in-app notification to the Storekeeper of the branch (GBR-010). |  |  |
| Alternative Flows | ***Step 2.1\_Stock Insufficient or Not Configured*** At least one item is missing, or no configuration exists. System issues nothing, sets the allocation to Short with the reason and notifies the housekeeper, the Storekeeper and the Housekeeping Supervisor; the shift is still started (GBR-171). The flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Once per housekeeper per shift. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-170, GBR-171 |  |  |

```

Evidence: `src/HotelOps.Api/Compact/Services/StaffSupplyService.cs`; `src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs`

### REVIEW-05

File: `docs/reconciled-output/Report-3_Software Requirement Specification.docx.md`

**Before**

```text
| UC ID and Name | UC-165 View Personal Attendance Summary |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Reception, Storekeeper | Secondary Actors | N/A |
| Trigger | An employee needs to check their own attendance. |  |  |
| Description | Allows an employee to view their completed shifts and worked hours for the current periods. The figures are operational and are not used for payroll (GBR-017). |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: No personal data is changed. |  |  |
| Normal Flow | ***View Personal Attendance Summary*** 1\.	User opens Work Schedule. 2\.	System displays, per period, the number of completed shifts, worked hours and the shift in progress, calculated from the recorded start and end times (GBR-140). 3\.	User changes the branch or refreshes. 4\.	System updates the figures. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | N/A |  |  |
| Priority | Low |  |  |
| Frequency of Use | Daily. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-014, GBR-017, GBR-140 |  |  |

## **13\. Internal Request Management (FE-13)** {#13.-internal-request-management-(fe-13)}

```

**After**

```text
| UC ID and Name | UC-165 View Personal Attendance Summary |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Maintenance Staff, Reception, Storekeeper | Secondary Actors | N/A |
| Trigger | An employee needs to check their own attendance. |  |  |
| Description | Allows an employee to view their completed shifts and worked hours for the current periods. The figures are operational and are not used for payroll (GBR-017). |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: No personal data is changed. |  |  |
| Normal Flow | ***View Personal Attendance Summary*** 1\.	User opens Work Schedule. 2\.	System displays, per period, the number of completed shifts, worked hours and the shift in progress, calculated from the recorded start and end times (GBR-140). 3\.	User changes the branch or refreshes. 4\.	System updates the figures. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | N/A |  |  |
| Priority | Low |  |  |
| Frequency of Use | Daily. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-014, GBR-017, GBR-140 |  |  |

## **13\. Internal Request Management (FE-13)** {#13.-internal-request-management-(fe-13)}

```

Evidence: `src/HotelOps.Api/Compact/Services/WorkdayService.Summary.cs`; `scripts/database/compact-v2/v2-recover-maintenance.sql`

### REVIEW-01

File: `docs/reconciled-output/Report-3_Software Requirement Specification.docx.md`

**Before**

```text
{
  "image": 14,
  "sha256": "cdb6193b2c99dc410f948fa95f2fd1592f2b84a39f1c69cbbb5744c8e78d7982",
  "meaning": "Supervisor execution/resolution edges"
}
```

**After**

```text
{
  "image": 14,
  "asset": "docs/reconciled-output/srs-diagrams/srs-image14.png",
  "sha256": "abc4482ec28a57ece73a3f13639d81980029220ec760dbc1ad41c7a866ce25a7",
  "meaning": "Separate supervisory and assigned staff responsibilities"
}
```

Evidence: `src/HotelOps.Api/Compact/Services/WorkService.MaintenanceOutcome.cs`; `src/HotelOps.Api/Compact/Services/WorkService.RoomIssueActions.cs`

### REVIEW-04

File: `docs/reconciled-output/Report-4_Software Design Specification.docx.md`

**Before**

```text
{
  "image": 68,
  "sha256": "d52f6d21d39e278080466854f160f8a47ecbd8e93276ec288462ce9aa387d186",
  "meaning": "Small historical end sequence; timing not certified"
}
```

**After**

```text
{
  "image": 68,
  "asset": "docs/reconciled-output/sds-diagrams/sds-image68.png",
  "sha256": "ca0b7c40fea1cb096203175eb86ca7f8a4ab006b1ce5f4743c3d278aad7e6cf3",
  "meaning": "Explicit scheduling, five-minute deferral, worker return and atomic closure"
}
```

Evidence: `src/HotelOps.Api/Compact/Services/WorkdayService.cs`; `src/HotelOps.Api/Compact/Services/StaffSupplyService.cs`; `src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs`; `src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs`

### REVIEW-04-prose

File: `docs/reconciled-output/Report-4_Software Design Specification.docx.md`

**Before**

```text
***Figure 68\. Sequence diagram \- WorkdayController.Action() \- end : POST /api/v2/workday/assignments/{id}/end***
```

**After**

```text
***Figure 68\. Sequence diagram \- WorkdayController.Action() \- end : POST /api/v2/workday/assignments/{id}/end***

Manual end validates the own WORKING assignment and blockers, schedules RETURN_SCHEDULED when an allocation exists, then records ENDED attendance and END audit in one transaction. No warehouse return posts at that point. A later synchronization closes the allocation only at or after RETURN_SCHEDULED.OccurredAt plus five minutes; an unscheduled ended allocation is first scheduled and deferred. It releases residual holds without inventing consumption, posts the remaining consumables, applies reusable-custody rules and records RETURNED_CLOSED. Failure rolls back that transaction. Figure 69 covers automatic attendance expiry; HK_STAFF requires explicit end.
```

Evidence: `src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs`; `src/HotelOps.Api/Compact/Services/WorkdayService.cs`

### PL-D01-fields

File: `docs/reconciled-output/Report-4_Software Design Specification.docx.md`

**Before**

```text
***Inter-module foreign keys (historical 49-table snapshot; not the V2 count)***
```

**After**

```text
### Current V2 field and constraint supplement

The following eight table dictionaries extend the existing database section without renumbering its historical entries. Fields, SQL types, nullability, declared keys/defaults, foreign keys, indexes and CHECK declarations are reproduced from the source-backed [access dictionary](../sds/database-access.md) and [lifecycle dictionary](../sds/database-lifecycle.md). The [complete database dictionary and method](../sds/database.md) and [table index](../sds/database-index.md) cover the remaining current tables and their additions. DDL constraints are an ordered declaration ledger, not a verified final live catalog; DROP/replacement and conditional SQL must be interpreted in script order. No live database or complete current V2 ERD is certified here.

#### V2 supplement: `account_invitations`

[SQL CREATE](../../scripts/database/compact-v2/v2-invitations.sql) · [AccountInvitation](../../src/HotelOps.Api/Compact/Entities/AccountInvitation.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Invitations.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `invitation_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `created_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `recipient` | `nvarchar(254)` | Không | `Không khai báo` | CREATE |
| `token_hash` | `varbinary(32)` | Không | `Không khai báo` | CREATE |
| `password_fingerprint` | `varbinary(32)` | Không | `Không khai báo` | CREATE |
| `protected_token` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `created_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `expires_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `used_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `revoked_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `delivery_status` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `attempts` | `int` | Không | `Không khai báo` | CREATE |
| `next_attempt_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `lease_until` | `datetime2` | Có | `Không khai báo` | CREATE |
| `lease_id` | `uniqueidentifier` | Có | `Không khai báo` | CREATE |
| `sent_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `last_error` | `varchar(100)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

##### Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CONSTRAINT FK_invitation_user FOREIGN KEY(user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CONSTRAINT FK_invitation_creator FOREIGN KEY(created_by) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CONSTRAINT CK_invitation_delivery CHECK(delivery_status IN('PENDING','SENT','FAILED') AND attempts>=0)` |
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CONSTRAINT CK_invitation_token CHECK(expires_at>created_at AND DATALENGTH(token_hash)=32 AND DATALENGTH(password_fingerprint)=32)` |
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CONSTRAINT UQ_invitation_token UNIQUE(token_hash)` |
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CREATE INDEX IX_invitation_delivery ON dbo.account_invitations(delivery_status,next_attempt_at) INCLUDE(user_id,expires_at,revoked_at,used_at,lease_until);` |

#### V2 supplement: `item_lifecycle_profiles`

[SQL CREATE](../../scripts/database/compact-v2/v2-inventory-batches.sql) · [ItemLifecycleProfile](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `classification` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `expiry_policy` | `varchar(10)` | Không | `Không khai báo` | CREATE |
| `updated_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `updated_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

##### Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT PK_item_lifecycle PRIMARY KEY(branch_id,item_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_lifecycle_branch FOREIGN KEY(branch_id) REFERENCES dbo.branches(branch_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_lifecycle_item FOREIGN KEY(item_id) REFERENCES dbo.inventory_items(item_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_lifecycle_actor FOREIGN KEY(updated_by) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_lifecycle_class CHECK(classification IN('CONSUMABLE','REUSABLE','ASSET','UNCLASSIFIED'))` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_lifecycle_expiry CHECK(expiry_policy IN('REQUIRED','NONE','UNKNOWN'))` |

#### V2 supplement: `stock_batches`

[SQL CREATE](../../scripts/database/compact-v2/v2-inventory-batches.sql) · [StockBatch](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `batch_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `lot_number` | `nvarchar(100)` | Không | `Không khai báo` | CREATE |
| `received_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `expires_on` | `date` | Có | `Không khai báo` | CREATE |
| `received_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `warehouse_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `reserved_quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `receipt_line_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `origin_batch_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `is_legacy` | `bit` | Không | `Không khai báo` | CREATE |
| `created_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

##### Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batch_profile FOREIGN KEY(branch_id,item_id) REFERENCES dbo.item_lifecycle_profiles(branch_id,item_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batch_warehouse FOREIGN KEY(warehouse_id) REFERENCES dbo.warehouses(warehouse_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batch_receipt FOREIGN KEY(receipt_line_id) REFERENCES dbo.inventory_document_lines(line_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batch_origin FOREIGN KEY(origin_batch_id) REFERENCES dbo.stock_batches(batch_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_batch_quantity CHECK(received_quantity>=0 AND warehouse_quantity>=0 AND reserved_quantity>=0 AND reserved_quantity<=warehouse_quantity)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_batch_status CHECK(status IN('LEGACY_REVIEW','READY','QUARANTINED','EXPIRED'))` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_batch_dates CHECK(status<>'READY' OR received_at IS NOT NULL)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CREATE INDEX IX_batch_allocate ON dbo.stock_batches(warehouse_id,item_id,status,expires_on,received_at,batch_id);` |

#### V2 supplement: `stock_batch_entries`

[SQL CREATE](../../scripts/database/compact-v2/v2-inventory-batches.sql) · [StockBatchEntry](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `entry_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `batch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `movement_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `ledger_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `kind` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2` | Không | `Không khai báo` | CREATE |

##### Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batchentry_batch FOREIGN KEY(batch_id) REFERENCES dbo.stock_batches(batch_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batchentry_movement FOREIGN KEY(movement_id) REFERENCES dbo.stock_movements(movement_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_batchentry_ledger FOREIGN KEY(ledger_id) REFERENCES dbo.staff_supply_ledger(ledger_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_batchentry_source CHECK((kind='WAREHOUSE' AND movement_id IS NOT NULL AND ledger_id IS NULL) OR (kind='STAFF_USE' AND ledger_id IS NOT NULL AND movement_id IS NULL))` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_batchentry_qty CHECK(quantity<>0)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CREATE UNIQUE INDEX UX_batchentry_movement ON dbo.stock_batch_entries(movement_id,batch_id) WHERE movement_id IS NOT NULL;` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CREATE UNIQUE INDEX UX_batchentry_ledger ON dbo.stock_batch_entries(ledger_id,batch_id) WHERE ledger_id IS NOT NULL;` |

#### V2 supplement: `staff_batch_balances`

[SQL CREATE](../../scripts/database/compact-v2/v2-inventory-batches.sql) · [StaffBatchBalance](../../src/HotelOps.Api/Compact/Entities/InventoryLifecycle.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `staff_batch_balance_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `balance_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `batch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

##### Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_staffbatch_balance FOREIGN KEY(balance_id) REFERENCES dbo.staff_supply_balances(balance_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT FK_staffbatch_batch FOREIGN KEY(batch_id) REFERENCES dbo.stock_batches(batch_id)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT CK_staffbatch_qty CHECK(quantity>=0)` |
| [SQL](../../scripts/database/compact-v2/v2-inventory-batches.sql) | `CONSTRAINT UQ_staffbatch UNIQUE(balance_id,batch_id)` |

#### V2 supplement: `reusable_positions`

[SQL CREATE](../../scripts/database/compact-v2/v2-reusable-inventory.sql) · [ReusablePosition](../../src/HotelOps.Api/Compact/Entities/ReusableInventory.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `position_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `warehouse_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `room_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `location_key` | `varchar(40)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

##### Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusable_profile FOREIGN KEY(branch_id,item_id) REFERENCES dbo.item_lifecycle_profiles(branch_id,item_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusable_warehouse FOREIGN KEY(warehouse_id) REFERENCES dbo.warehouses(warehouse_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusable_user FOREIGN KEY(user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusable_room FOREIGN KEY(room_id) REFERENCES dbo.rooms(room_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusable_quantity CHECK(quantity>=0)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusable_location CHECK((warehouse_id IS NOT NULL AND user_id IS NULL AND room_id IS NULL AND location_key=CONCAT('W:',warehouse_id)) OR (user_id IS NOT NULL AND warehouse_id IS NULL AND room_id IS NULL AND location_key=CONCAT('U:',user_id)) OR(room_id IS NOT NULL AND warehouse_id IS NULL AND user_id IS NULL AND location_key=CONCAT('R:',room_id)))` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusable_status CHECK(status IN('READY','STAFF_HOLDING','IN_USE','DIRTY','LAUNDRY','DAMAGED','IN_TRANSIT','WRITTEN_OFF','LEGACY_REVIEW'))` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT UQ_reusable_location UNIQUE(branch_id,item_id,location_key,status)` |

#### V2 supplement: `reusable_movements`

[SQL CREATE](../../scripts/database/compact-v2/v2-reusable-inventory.sql) · [ReusableMovement](../../src/HotelOps.Api/Compact/Entities/ReusableInventory.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `reusable_movement_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `item_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `source_position_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `destination_position_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `kind` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `document_line_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `work_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `actor_user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `reason` | `nvarchar(2000)` | Không | `Không khai báo` | CREATE |
| `occurred_at` | `datetime2` | Không | `Không khai báo` | CREATE |

##### Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_profile FOREIGN KEY(branch_id,item_id) REFERENCES dbo.item_lifecycle_profiles(branch_id,item_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_source FOREIGN KEY(source_position_id) REFERENCES dbo.reusable_positions(position_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_destination FOREIGN KEY(destination_position_id) REFERENCES dbo.reusable_positions(position_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_line FOREIGN KEY(document_line_id) REFERENCES dbo.inventory_document_lines(line_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_work FOREIGN KEY(work_id) REFERENCES dbo.work_items(work_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_reusablemove_actor FOREIGN KEY(actor_user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusablemove_quantity CHECK(quantity>0)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusablemove_kind CHECK(kind IN('MOVE','RECEIPT','HANDOVER','REPLACEMENT','LAUNDRY','DAMAGE','RECOVERY','WRITE_OFF','LEGACY_OPENING'))` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_reusablemove_locations CHECK(source_position_id IS NOT NULL OR destination_position_id IS NOT NULL)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CREATE UNIQUE INDEX UX_reusablemove_operation ON dbo.reusable_movements(actor_user_id,operation_key,item_id,kind);` |

#### V2 supplement: `reusable_write_offs`

[SQL CREATE](../../scripts/database/compact-v2/v2-reusable-inventory.sql) · [ReusableWriteOff](../../src/HotelOps.Api/Compact/Entities/ReusableInventory.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `write_off_id` | `bigint` | Không | `IDENTITY PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `position_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `quantity` | `decimal(18,4)` | Không | `Không khai báo` | CREATE |
| `reason` | `nvarchar(2000)` | Không | `Không khai báo` | CREATE |
| `status` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `created_by` | `bigint` | Không | `Không khai báo` | CREATE |
| `created_at` | `datetime2` | Không | `Không khai báo` | CREATE |
| `decided_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `decided_at` | `datetime2` | Có | `Không khai báo` | CREATE |
| `decision_reason` | `nvarchar(2000)` | Có | `Không khai báo` | CREATE |
| `operation_key` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

##### Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_writeoff_branch FOREIGN KEY(branch_id) REFERENCES dbo.branches(branch_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_writeoff_position FOREIGN KEY(position_id) REFERENCES dbo.reusable_positions(position_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_writeoff_creator FOREIGN KEY(created_by) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT FK_writeoff_decider FOREIGN KEY(decided_by) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_writeoff_quantity CHECK(quantity>0)` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT CK_writeoff_decision CHECK((status='PENDING' AND decided_by IS NULL AND decided_at IS NULL) OR (status IN('APPROVED','REJECTED') AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND decided_by<>created_by))` |
| [SQL](../../scripts/database/compact-v2/v2-reusable-inventory.sql) | `CONSTRAINT UQ_writeoff_operation UNIQUE(created_by,operation_key)` |

***Inter-module foreign keys (historical 49-table snapshot; not the V2 count)***
```

Evidence: `docs/sds/database-access.md`; `docs/sds/database-lifecycle.md`; `docs/sds/database.md`; `scripts/database/compact-v2/v2-invitations.sql`; `scripts/database/compact-v2/v2-inventory-batches.sql`; `scripts/database/compact-v2/v2-reusable-inventory.sql`; `src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Invitations.cs`; `src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs`; `src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs`

## Verification

```json
{
  "anchors_ids_figures_preserved": true,
  "ddl_field_names_verified": true,
  "svg_xml_parse": true,
  "documents": [
    {
      "report": 3,
      "anchors": 268,
      "imageDefinitions": 58,
      "replacedImages": [
        4,
        5,
        14
      ],
      "unchangedImages": 55
    },
    {
      "report": 4,
      "anchors": 128,
      "imageDefinitions": 71,
      "replacedImages": [
        2,
        3,
        55,
        65,
        67,
        68,
        69
      ],
      "unchangedImages": 64
    }
  ],
  "source_paths_exist": true,
  "local_sds_links_exist": true,
  "embedded_images_equal_assets": true,
  "source_gaps_retained": true,
  "visual_review": "Both replacement PNGs inspected independently; actor labels repaired and re-inspected; no clipped labels or wrong responsibility edges.",
  "node_check": "PASS",
  "application_build": "NOT_RUN (docs only)",
  "application_tests": "NOT_RUN (docs only)",
  "live_api_database_smtp": "NOT_RUN",
  "png_rendering": "Pillow matched primitives; rsvg-convert unavailable",
  "all_eight_create_column_lists_exact": true,
  "supplement_total_columns": 90
}
```

## Remaining limits

- Live SQL/API/SMTP not executed
- Historical ERD not a full V2 ERD
- Word export and pagination not checked
- PL-S02 and BUS-I02 remain OPEN_SOURCE; BUS-I01 remains UNVERIFIED

Earlier independent review remains a historical record. Re-audit corrections do not certify the untouched historical visual corpus.

Tool recovery: initial sandbox helper failed; authorized local documentation commands ran with escalation. Corrected a mistaken EF mapping filename and original SRS asset names; final node syntax and both document validators PASS. No unresolved approval question.
