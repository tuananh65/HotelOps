# 5.3 Từ điển vật lý — access

[Mục lục SDS](../SDS_HotelOps.md) · [Phương pháp và chuỗi SQL](database.md).

Cột lấy từ CREATE và ADD có nguồn; constraint/index là **ledger DDL theo thứ tự file**, có thể gồm DROP/replace hoặc SQL động. Không coi ledger là catalog constraints cuối đã áp dụng. `Không khai báo` không đồng nghĩa DB live không có default. Không chạy SQL trong tác vụ tài liệu.

## 5.3.1 `users`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [User](../../src/HotelOps.Api/Compact/Entities/User.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `user_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_users PRIMARY KEY` | CREATE |
| `employee_code` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `username` | `nvarchar(100)` | Không | `Không khai báo` | CREATE |
| `email` | `nvarchar(254)` | Có | `Không khai báo` | CREATE |
| `full_name` | `nvarchar(200)` | Không | `Không khai báo` | CREATE |
| `phone` | `varchar(30)` | Có | `Không khai báo` | CREATE |
| `password_hash` | `nvarchar(500)` | Có | `Không khai báo` | CREATE |
| `security_stamp` | `uniqueidentifier` | Không | `DEFAULT NEWID()` | CREATE |
| `failed_login_count` | `int` | Không | `DEFAULT 0` | CREATE |
| `locked_until` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `temporary_password_expires_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `manager_user_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `employment_status` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `account_status` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `last_login_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `deleted_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.3.1.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.users ADD CONSTRAINT FK_users_manager_user_id FOREIGN KEY (manager_user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.users ADD CONSTRAINT CK_users_manager CHECK (manager_user_id IS NULL OR manager_user_id<>user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.users ADD CONSTRAINT CK_users_attempts CHECK (failed_login_count>=0);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_users_username ON dbo.users (username);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_users_employee_code ON dbo.users (employee_code);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_users_email ON dbo.users (email) WHERE email IS NOT NULL;` |

## 5.3.2 `memberships`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Membership](../../src/HotelOps.Api/Compact/Entities/Membership.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `membership_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_memberships PRIMARY KEY` | CREATE |
| `branch_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `department_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `kind` | `varchar(24)` | Không | `Không khai báo` | CREATE |
| `access_level` | `varchar(30)` | Có | `Không khai báo` | CREATE |
| `is_primary` | `bit` | Không | `DEFAULT 0` | CREATE |
| `valid_from` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `valid_to` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `recorded_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `provenance` | `nvarchar(500)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.3.2.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.memberships ADD CONSTRAINT FK_memberships_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.memberships ADD CONSTRAINT FK_memberships_user_id FOREIGN KEY (user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.memberships ADD CONSTRAINT FK_memberships_recorded_by FOREIGN KEY (recorded_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.memberships ADD CONSTRAINT FK_memberships_department_id FOREIGN KEY (department_id,branch_id) REFERENCES dbo.departments (department_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.memberships ADD CONSTRAINT CK_memberships_kind CHECK ((kind='BRANCH_ACCESS' AND department_id IS NULL) OR (kind IN ('EMPLOYMENT','DEPARTMENT_AUTHORITY') AND department_id IS NOT NULL));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.memberships ADD CONSTRAINT CK_memberships_primary CHECK (is_primary=0 OR kind='BRANCH_ACCESS');` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.memberships ADD CONSTRAINT CK_memberships_dates CHECK (valid_to IS NULL OR valid_to>=valid_from);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_memberships_membership_id_branch_id ON dbo.memberships (membership_id,branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_memberships_user_id_branch_id_kind_department_id ON dbo.memberships (user_id,branch_id,kind,department_id) WHERE valid_to IS NULL;` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_memberships_user_id ON dbo.memberships (user_id) WHERE is_primary=1 AND valid_to IS NULL;` |

## 5.3.3 `roles`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Role](../../src/HotelOps.Api/Compact/Entities/Role.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `role_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_roles PRIMARY KEY` | CREATE |
| `code` | `varchar(60)` | Không | `Không khai báo` | CREATE |
| `name` | `nvarchar(150)` | Không | `Không khai báo` | CREATE |
| `description` | `nvarchar(1000)` | Có | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.3.3.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_roles_code ON dbo.roles (code);` |

## 5.3.4 `permissions`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [Permission](../../src/HotelOps.Api/Compact/Entities/Permission.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `permission_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_permissions PRIMARY KEY` | CREATE |
| `code` | `varchar(100)` | Không | `Không khai báo` | CREATE |
| `module_code` | `varchar(30)` | Không | `Không khai báo` | CREATE |
| `description` | `nvarchar(1000)` | Có | `Không khai báo` | CREATE |
| `is_active` | `bit` | Không | `DEFAULT 1` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.3.4.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_permissions_code ON dbo.permissions (code);` |

## 5.3.5 `role_permissions`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [RolePermission](../../src/HotelOps.Api/Compact/Entities/RolePermission.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `grant_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_role_permissions PRIMARY KEY` | CREATE |
| `role_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `permission_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `data_scope` | `varchar(20)` | Không | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.3.5.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.role_permissions ADD CONSTRAINT FK_role_permissions_role_id FOREIGN KEY (role_id) REFERENCES dbo.roles (role_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.role_permissions ADD CONSTRAINT FK_role_permissions_permission_id FOREIGN KEY (permission_id) REFERENCES dbo.permissions (permission_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.role_permissions ADD CONSTRAINT CK_role_permissions_scope CHECK (data_scope IN ('OWN','DEPARTMENT','BRANCH','ALL'));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_role_permissions_role_id_permission_id ON dbo.role_permissions (role_id,permission_id);` |

## 5.3.6 `user_roles`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [UserRole](../../src/HotelOps.Api/Compact/Entities/UserRole.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `user_role_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_user_roles PRIMARY KEY` | CREATE |
| `user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `role_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `branch_id` | `bigint` | Có | `Không khai báo` | CREATE |
| `assigned_by` | `bigint` | Có | `Không khai báo` | CREATE |
| `assigned_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `expires_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `revoked_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.3.6.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.user_roles ADD CONSTRAINT FK_user_roles_user_id FOREIGN KEY (user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.user_roles ADD CONSTRAINT FK_user_roles_role_id FOREIGN KEY (role_id) REFERENCES dbo.roles (role_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.user_roles ADD CONSTRAINT FK_user_roles_branch_id FOREIGN KEY (branch_id) REFERENCES dbo.branches (branch_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.user_roles ADD CONSTRAINT FK_user_roles_assigned_by FOREIGN KEY (assigned_by) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.user_roles ADD CONSTRAINT CK_user_roles_dates CHECK ((expires_at IS NULL OR expires_at>assigned_at) AND (revoked_at IS NULL OR revoked_at>=assigned_at));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_user_roles_user_id_role_id_branch_id ON dbo.user_roles (user_id,role_id,branch_id) WHERE revoked_at IS NULL;` |

## 5.3.7 `user_sessions`

[SQL CREATE](../../scripts/database/compact-v2/01_Schema.sql) · [UserSession](../../src/HotelOps.Api/Compact/Entities/UserSession.cs) · [EF mapping](../../src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.cs)

| Cột | Kiểu SQL | Null | Default / khóa / identity / đặc tính khai báo | Nguồn bổ sung |
|---|---|---|---|---|
| `session_id` | `bigint` | Không | `IDENTITY(1,1) CONSTRAINT PK_user_sessions PRIMARY KEY` | CREATE |
| `user_id` | `bigint` | Không | `Không khai báo` | CREATE |
| `token_hash` | `binary(32)` | Không | `Không khai báo` | CREATE |
| `security_stamp` | `uniqueidentifier` | Không | `Không khai báo` | CREATE |
| `expires_at` | `datetime2(7)` | Không | `Không khai báo` | CREATE |
| `revoked_at` | `datetime2(7)` | Có | `Không khai báo` | CREATE |
| `created_at` | `datetime2(7)` | Không | `DEFAULT SYSUTCDATETIME()` | CREATE |
| `row_version` | `rowversion` | Không | `Không khai báo` | CREATE |

### 5.3.7.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.user_sessions ADD CONSTRAINT FK_user_sessions_user_id FOREIGN KEY (user_id) REFERENCES dbo.users (user_id);` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `ALTER TABLE dbo.user_sessions ADD CONSTRAINT CK_user_sessions_dates CHECK (expires_at>created_at AND (revoked_at IS NULL OR revoked_at>=created_at));` |
| [SQL](../../scripts/database/compact-v2/01_Schema.sql) | `CREATE UNIQUE INDEX UX_user_sessions_token_hash ON dbo.user_sessions (token_hash);` |

## 5.3.8 `account_invitations`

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

### 5.3.8.1 Khóa, FK, index và CHECK

| Nguồn | Khai báo |
|---|---|
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CONSTRAINT FK_invitation_user FOREIGN KEY(user_id) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CONSTRAINT FK_invitation_creator FOREIGN KEY(created_by) REFERENCES dbo.users(user_id)` |
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CONSTRAINT CK_invitation_delivery CHECK(delivery_status IN('PENDING','SENT','FAILED') AND attempts>=0)` |
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CONSTRAINT CK_invitation_token CHECK(expires_at>created_at AND DATALENGTH(token_hash)=32 AND DATALENGTH(password_fingerprint)=32)` |
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CONSTRAINT UQ_invitation_token UNIQUE(token_hash)` |
| [SQL](../../scripts/database/compact-v2/v2-invitations.sql) | `CREATE INDEX IX_invitation_delivery ON dbo.account_invitations(delivery_status,next_attempt_at) INCLUDE(user_id,expires_at,revoked_at,used_at,lease_until);` |

<!-- Record of Changes: 28/11/2026; DOCS-F01; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->
