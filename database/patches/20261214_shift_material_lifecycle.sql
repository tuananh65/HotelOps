-- REVIEW PROPOSAL ONLY. Application to Development requires explicit approval.
-- SQLCMD: -d <reviewed database> -v DatabaseName=<same database> ApplyChanges=0 RollbackChanges=0 -b -i <this file>
-- ApplyChanges=0: read-only preflight. ApplyChanges=1: apply after approval and verified full backup.
-- RollbackChanges=1 restores embedded preimages; refuses if work-free USE history exists.
-- Quiesce API/workers for approved apply/rollback. No data, schema columns or grants are changed.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
IF DB_NAME() COLLATE Latin1_General_100_BIN2<>N'$(DatabaseName)' OR DB_NAME() NOT LIKE N'HotelOpsCompact%'
 THROW 51990,'Exact reviewed Compact database required.',1;
DECLARE @apply bit=TRY_CONVERT(bit,N'$(ApplyChanges)'), @rollback bit=TRY_CONVERT(bit,N'$(RollbackChanges)');
IF @apply IS NULL OR @rollback IS NULL THROW 51990,'Explicit ApplyChanges and RollbackChanges flags required.',1;
DECLARE @contracts TABLE(name sysname PRIMARY KEY,parent_name sysname,is_check bit,before_definition nvarchar(max),after_definition nvarchar(max));
INSERT @contracts VALUES
(N'CK_supply_ledger_kind',N'staff_supply_ledger',1,N'([quantity]>(0) AND (([kind]=''INITIAL'' OR [kind]=''ADDITIONAL'' OR [kind]=''RETURN'') AND [document_line_id] IS NOT NULL OR ([kind]=''RELEASE'' OR [kind]=''RESERVE'') AND [reservation_id] IS NOT NULL AND [work_id] IS NOT NULL OR [kind]=''USE'' AND [work_id] IS NOT NULL))',N'([quantity]>(0) AND (([kind]=''INITIAL'' OR [kind]=''ADDITIONAL'' OR [kind]=''RETURN'') AND [document_line_id] IS NOT NULL OR ([kind]=''RELEASE'' OR [kind]=''RESERVE'') AND [reservation_id] IS NOT NULL AND [work_id] IS NOT NULL OR [kind]=''USE'' AND ([work_id] IS NOT NULL OR [reservation_id] IS NULL AND [document_line_id] IS NULL)))'),
(N'TR_supply_manual_receipt',N'staff_supply_ledger',0,N'CREATE   TRIGGER [dbo].[TR_supply_manual_receipt] ON [dbo].[staff_supply_ledger] AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.staff_supply_balances b ON b.balance_id=e.balance_id
 JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id LEFT JOIN dbo.work_items w ON w.work_id=e.work_id
 WHERE e.kind=''USE'' AND e.reservation_id IS NULL AND
 (w.work_id IS NULL OR w.kind NOT IN(''CLEANING'',''REWORK'',''MAINTENANCE'') OR w.branch_id<>a.branch_id OR a.user_id<>e.actor_user_id
 OR a.status=''CLOSED'' OR w.status NOT IN(''IN_PROGRESS'',''ON_HOLD'')
 OR NOT EXISTS(SELECT 1 FROM dbo.work_assignments wa WHERE wa.work_id=w.work_id AND wa.assignee_user_id=a.user_id AND wa.assignment_status=''ACTIVE'')))
 THROW 51508,''Actual material use requires the assigned employee and active work in the holding branch.'',1;
 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.staff_supply_balances b ON b.balance_id=e.balance_id
 JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id
 LEFT JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id
 LEFT JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 LEFT JOIN dbo.inventory_documents r ON r.document_id=d.source_document_id
 WHERE (b.configuration_id IS NULL OR d.kind=''ISSUE'') AND e.kind=''ADDITIONAL'' AND
 (d.kind IS NULL OR d.kind<>''ISSUE'' OR d.posted_at IS NULL OR d.receiving_room_id IS NOT NULL OR r.document_id IS NULL OR r.kind<>''MATERIAL_REQUEST''
 OR r.created_by<>a.user_id OR e.actor_user_id<>a.user_id OR a.branch_id<>d.branch_id OR b.warehouse_id<>d.source_warehouse_id
 OR b.item_id<>l.item_id OR a.status=''CLOSED''))
 THROW 51508,''Manual holding requires actual receipt by the approved request owner.'',1;
 IF EXISTS(SELECT l.line_id FROM dbo.staff_supply_ledger e WITH(UPDLOCK,HOLDLOCK)
 JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind=''ISSUE'' AND e.kind=''ADDITIONAL'' AND l.line_id IN(SELECT document_line_id FROM inserted)
 GROUP BY l.line_id,l.base_qty HAVING SUM(e.quantity)>l.base_qty)
 THROW 51508,''Employee receipts cannot exceed issued quantity.'',1;
 IF EXISTS(SELECT e.document_line_id FROM dbo.staff_supply_ledger e
 JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind IN(''SUPPLY_ISSUE'',''SUPPLY_RETURN'') AND e.document_line_id IN(SELECT document_line_id FROM inserted)
 GROUP BY e.document_line_id HAVING COUNT(*)>1)
 THROW 51508,''Legacy supply and physical return lines can be credited only once.'',1;
END;
',N'CREATE OR ALTER TRIGGER [dbo].[TR_supply_manual_receipt] ON [dbo].[staff_supply_ledger] AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 -- Personal usage requires the real working HK owner and has no work/reservation/document.
 -- Existing WORKING custody may finish a retired template; service ActiveShift enforces
 -- its scheduled-end rule using the branch IANA time zone. New issuance stays unchanged.
 IF EXISTS(SELECT 1 FROM inserted e
 LEFT JOIN dbo.staff_supply_balances b ON b.balance_id=e.balance_id
 LEFT JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id
 WHERE e.kind=''USE'' AND e.work_id IS NULL AND
 (e.reservation_id IS NOT NULL OR e.document_line_id IS NOT NULL OR e.quantity<=0
 OR b.balance_id IS NULL OR a.allocation_id IS NULL OR e.actor_user_id<>a.user_id
 OR a.status=''CLOSED'' OR a.closed_at IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM dbo.item_lifecycle_profiles p WHERE p.branch_id=a.branch_id AND p.item_id=b.item_id AND p.classification=''CONSUMABLE'')
 OR NOT EXISTS(SELECT 1 FROM dbo.workday_assignments wa
 JOIN dbo.workday_shifts s ON s.shift_id=wa.shift_id
 JOIN dbo.roles r ON r.role_id=s.role_id
 JOIN dbo.users u ON u.user_id=wa.user_id
 JOIN dbo.user_roles ur ON ur.user_id=u.user_id AND ur.role_id=r.role_id AND ur.branch_id=s.branch_id
 WHERE wa.assignment_id=a.assignment_id AND wa.user_id=a.user_id AND wa.status=''WORKING''
 AND wa.started_at IS NOT NULL AND wa.started_at<=SYSUTCDATETIME() AND wa.ended_at IS NULL AND s.branch_id=a.branch_id
 AND r.code=''HK_STAFF'' AND r.is_active=1 AND u.account_status=''ACTIVE'' AND u.employment_status=''ACTIVE'' AND u.deleted_at IS NULL
 AND ur.revoked_at IS NULL AND ur.assigned_at<=SYSUTCDATETIME() AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))))
 THROW 51508,''Personal material use requires the active working HK owner and a consumable holding.'',1;

 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.staff_supply_balances b ON b.balance_id=e.balance_id
 JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id LEFT JOIN dbo.work_items w ON w.work_id=e.work_id
 WHERE e.kind=''USE'' AND e.work_id IS NOT NULL AND e.reservation_id IS NULL AND
 (w.work_id IS NULL OR w.kind NOT IN(''CLEANING'',''REWORK'',''MAINTENANCE'') OR w.branch_id<>a.branch_id OR a.user_id<>e.actor_user_id
 OR a.status=''CLOSED'' OR w.status NOT IN(''IN_PROGRESS'',''ON_HOLD'')
 OR NOT EXISTS(SELECT 1 FROM dbo.work_assignments wa WHERE wa.work_id=w.work_id AND wa.assignee_user_id=a.user_id AND wa.assignment_status=''ACTIVE'')))
 THROW 51508,''Actual material use requires the assigned employee and active work in the holding branch.'',1;
 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.staff_supply_balances b ON b.balance_id=e.balance_id
 JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id
 LEFT JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id
 LEFT JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 LEFT JOIN dbo.inventory_documents r ON r.document_id=d.source_document_id
 WHERE (b.configuration_id IS NULL OR d.kind=''ISSUE'') AND e.kind=''ADDITIONAL'' AND
 (d.kind IS NULL OR d.kind<>''ISSUE'' OR d.posted_at IS NULL OR d.receiving_room_id IS NOT NULL OR r.document_id IS NULL OR r.kind<>''MATERIAL_REQUEST''
 OR r.created_by<>a.user_id OR (e.actor_user_id<>a.user_id AND NOT EXISTS(
 SELECT 1 FROM dbo.user_roles keeper_role
 JOIN dbo.roles keeper ON keeper.role_id=keeper_role.role_id
 JOIN dbo.users keeper_user ON keeper_user.user_id=keeper_role.user_id
 WHERE keeper_role.user_id=e.actor_user_id AND keeper_role.branch_id=a.branch_id
 AND keeper.code=''STOREKEEPER'' AND keeper.is_active=1
 AND keeper_role.revoked_at IS NULL AND keeper_role.assigned_at<=SYSUTCDATETIME()
 AND (keeper_role.expires_at IS NULL OR keeper_role.expires_at>SYSUTCDATETIME())
 AND keeper_user.account_status=''ACTIVE'' AND keeper_user.employment_status=''ACTIVE'' AND keeper_user.deleted_at IS NULL
 AND e.actor_user_id=d.posted_by AND d.status=''POSTED'' AND d.source_work_id IS NULL
 AND r.approved_by IS NOT NULL AND r.approved_at IS NOT NULL
 AND r.status IN(''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED'')
 AND r.branch_id=d.branch_id AND r.source_warehouse_id=d.source_warehouse_id
 AND r.receiving_room_id IS NULL AND r.source_work_id IS NULL AND a.closed_at IS NULL
 AND EXISTS(SELECT 1 FROM dbo.audit_logs provenance
 WHERE provenance.entity_type=''PersonalMaterialRequest'' AND provenance.action=''REQUESTED''
 AND provenance.entity_key=CONVERT(nvarchar(100),r.document_id)
 AND provenance.actor_user_id=r.created_by AND provenance.branch_id=r.branch_id
 AND TRY_CONVERT(bigint,JSON_VALUE(CASE WHEN ISJSON(provenance.after_json)=1 THEN provenance.after_json ELSE N''{}'' END,''$.AssignmentId''))=a.assignment_id)))
 OR a.branch_id<>d.branch_id OR b.warehouse_id<>d.source_warehouse_id
 OR b.item_id<>l.item_id OR a.status=''CLOSED''))
 THROW 51508,''Manual holding requires actual receipt by the approved request owner.'',1;
 IF EXISTS(SELECT l.line_id FROM dbo.staff_supply_ledger e WITH(UPDLOCK,HOLDLOCK)
 JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind=''ISSUE'' AND e.kind=''ADDITIONAL'' AND l.line_id IN(SELECT document_line_id FROM inserted)
 GROUP BY l.line_id,l.base_qty HAVING SUM(e.quantity)>l.base_qty)
 THROW 51508,''Employee receipts cannot exceed issued quantity.'',1;
 IF EXISTS(SELECT e.document_line_id FROM dbo.staff_supply_ledger e
 JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind IN(''SUPPLY_ISSUE'',''SUPPLY_RETURN'') AND e.document_line_id IN(SELECT document_line_id FROM inserted)
 GROUP BY e.document_line_id HAVING COUNT(*)>1)
 THROW 51508,''Legacy supply and physical return lines can be credited only once.'',1;
END;
'),
(N'tr_warehouse_v2_authority',N'inventory_documents',0,N'CREATE   TRIGGER [dbo].[tr_warehouse_v2_authority] ON [dbo].[inventory_documents] AFTER INSERT, UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.document_id=i.document_id
 WHERE i.posted_at IS NOT NULL AND (d.document_id IS NULL OR d.posted_at IS NULL OR d.posted_by<>i.posted_by)
 AND NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.posted_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51010,N''Only branch storekeeper can post stock documents.'',1;
 IF EXISTS(SELECT 1 FROM inserted i WHERE i.kind=''MATERIAL_REQUEST'' AND i.approved_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.approved_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51011,N''Material request approval requires storekeeper.'',1;
 IF EXISTS(SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.document_id=i.document_id WHERE i.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.status=''POSTED'' AND (d.document_id IS NULL OR d.status<>''POSTED'') AND NOT EXISTS(SELECT 1 FROM dbo.inventory_documents q WHERE q.document_id=i.source_document_id AND q.branch_id=i.branch_id AND q.kind=''MATERIAL_REQUEST'' AND q.approved_by IS NOT NULL AND q.approved_at IS NOT NULL AND q.source_warehouse_id=i.source_warehouse_id AND q.status IN (''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED''))) THROW 51012,N''Issue requires approved material request in same warehouse.'',1;
END
',N'CREATE OR ALTER TRIGGER [dbo].[tr_warehouse_v2_authority] ON [dbo].[inventory_documents] AFTER INSERT, UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.document_id=i.document_id
 WHERE i.posted_at IS NOT NULL AND (d.document_id IS NULL OR d.posted_at IS NULL OR d.posted_by<>i.posted_by)
 AND NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.posted_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))
 AND NOT EXISTS(SELECT 1 FROM dbo.supply_stock_documents sd
 JOIN dbo.staff_supply_allocations a ON a.allocation_id=sd.allocation_id
 WHERE sd.document_id=i.document_id AND i.kind IN(''SUPPLY_RETURN'',''REUSABLE_RETURN'') AND i.status=''POSTED'' AND i.posted_at IS NOT NULL
 AND i.source_warehouse_id IS NULL AND i.source_document_id IS NULL AND i.source_work_id IS NULL AND i.receiving_room_id IS NULL
 AND sd.purpose=''RETURN'' AND sd.request_work_id IS NULL AND sd.warehouse_id=i.destination_warehouse_id
 AND i.destination_branch_id=a.branch_id AND i.branch_id=a.branch_id
 AND a.status<>''CLOSED'' AND a.closed_at IS NULL AND i.created_by=a.user_id AND i.posted_by=a.user_id
 -- Reusable return is backed by the already persisted custody movement for every line.
 -- Source quantity may already be zero; persisted movement quantity is the evidence.
 AND (i.kind=''SUPPLY_RETURN'' OR (
 EXISTS(SELECT 1 FROM dbo.inventory_document_lines return_line WHERE return_line.document_id=i.document_id)
 AND NOT EXISTS(SELECT 1 FROM dbo.inventory_document_lines return_line WHERE return_line.document_id=i.document_id
 AND (return_line.branch_id<>a.branch_id OR NOT EXISTS(SELECT 1 FROM dbo.reusable_movements rm
 JOIN dbo.reusable_positions source ON source.position_id=rm.source_position_id
 JOIN dbo.reusable_positions destination ON destination.position_id=rm.destination_position_id
 WHERE rm.document_line_id=return_line.line_id AND rm.branch_id=a.branch_id AND rm.item_id=return_line.item_id
 AND rm.operation_key=sd.operation_key AND rm.actor_user_id=a.user_id AND rm.quantity=return_line.base_qty AND rm.quantity>0
 AND rm.kind=''HANDOVER'' AND rm.work_id IS NULL
 AND source.branch_id=a.branch_id AND source.item_id=rm.item_id AND source.user_id=a.user_id
 AND source.warehouse_id IS NULL AND source.room_id IS NULL AND source.status IN(''STAFF_HOLDING'',''DIRTY'',''DAMAGED'')
 AND destination.branch_id=a.branch_id AND destination.item_id=rm.item_id AND destination.warehouse_id=sd.warehouse_id
 AND destination.user_id IS NULL AND destination.room_id IS NULL AND destination.status IN(''READY'',''DIRTY'',''DAMAGED''))))))
 AND EXISTS(SELECT 1 FROM dbo.workday_assignments wa
 JOIN dbo.workday_shifts s ON s.shift_id=wa.shift_id
 JOIN dbo.roles r ON r.role_id=s.role_id
 JOIN dbo.users u ON u.user_id=wa.user_id
 JOIN dbo.user_roles ur ON ur.user_id=u.user_id AND ur.role_id=r.role_id AND ur.branch_id=s.branch_id
 WHERE wa.assignment_id=a.assignment_id AND wa.user_id=a.user_id AND wa.status=''WORKING''
 AND wa.started_at IS NOT NULL AND wa.started_at<=SYSUTCDATETIME() AND wa.ended_at IS NULL AND s.branch_id=a.branch_id
 AND r.code=''HK_STAFF'' AND r.is_active=1 AND u.account_status=''ACTIVE'' AND u.employment_status=''ACTIVE'' AND u.deleted_at IS NULL
 AND ur.revoked_at IS NULL AND ur.assigned_at<=SYSUTCDATETIME() AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))
 AND EXISTS(SELECT 1 FROM dbo.audit_logs intent WHERE intent.entity_type=''StaffSupplyAllocation''
 AND intent.entity_key=CONVERT(nvarchar(100),a.allocation_id) AND intent.action=''SHIFT_RETURN_REQUESTED''
 AND intent.branch_id=a.branch_id AND intent.actor_user_id=a.user_id AND intent.operation_key=sd.operation_key))) THROW 51010,N''Only branch storekeeper can post stock documents.'',1;
 IF EXISTS(SELECT 1 FROM inserted i WHERE i.kind=''MATERIAL_REQUEST'' AND i.approved_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.approved_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51011,N''Material request approval requires storekeeper.'',1;
 IF EXISTS(SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.document_id=i.document_id WHERE i.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.status=''POSTED'' AND (d.document_id IS NULL OR d.status<>''POSTED'') AND NOT EXISTS(SELECT 1 FROM dbo.inventory_documents q WHERE q.document_id=i.source_document_id AND q.branch_id=i.branch_id AND q.kind=''MATERIAL_REQUEST'' AND q.approved_by IS NOT NULL AND q.approved_at IS NOT NULL AND q.source_warehouse_id=i.source_warehouse_id AND q.status IN (''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED''))) THROW 51012,N''Issue requires approved material request in same warehouse.'',1;
END
'),
(N'tr_warehouse_v2_movement',N'stock_movements',0,N'CREATE   TRIGGER [dbo].[tr_warehouse_v2_movement] ON [dbo].[stock_movements] AFTER INSERT, UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i WHERE NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.created_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51013,N''Stock movement requires branch storekeeper.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_document_lines l ON l.line_id=i.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id LEFT JOIN dbo.inventory_document_lines ql ON ql.line_id=l.source_line_id LEFT JOIN dbo.inventory_documents q ON q.document_id=ql.document_id WHERE d.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.signed_base_qty<0 AND (q.document_id IS NULL OR d.source_document_id IS NULL OR q.document_id<>d.source_document_id OR q.kind<>''MATERIAL_REQUEST'' OR q.approved_by IS NULL OR q.approved_at IS NULL OR ql.approved_qty IS NULL OR ql.item_id<>i.item_id OR q.branch_id<>i.branch_id OR q.source_warehouse_id IS NULL OR q.source_warehouse_id<>i.warehouse_id OR q.status NOT IN (''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED''))) THROW 51014,N''Issue movement requires approved request line.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_document_lines l ON l.line_id=i.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id JOIN dbo.inventory_document_lines ql ON ql.line_id=l.source_line_id CROSS APPLY(SELECT SUM(-m.signed_base_qty) qty FROM dbo.stock_movements m JOIN dbo.inventory_document_lines il ON il.line_id=m.line_id JOIN dbo.inventory_documents idoc ON idoc.document_id=il.document_id WHERE il.source_line_id=ql.line_id AND idoc.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND m.signed_base_qty<0 AND NOT EXISTS(SELECT 1 FROM dbo.stock_movements rev WHERE rev.reversal_of_movement_id=m.movement_id)) t WHERE d.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.signed_base_qty<0 AND t.qty>ql.approved_qty*ql.conversion_factor) THROW 51015,N''Issue exceeds approved request quantity.'',1;
 IF EXISTS(SELECT 1 FROM inserted i CROSS APPLY(SELECT SUM(m.signed_base_qty) qty FROM dbo.stock_movements m WHERE m.branch_id=i.branch_id AND m.warehouse_id=i.warehouse_id AND m.item_id=i.item_id) t WHERE t.qty<0) THROW 51016,N''Negative warehouse stock is not allowed.'',1;
END
',N'CREATE OR ALTER TRIGGER [dbo].[tr_warehouse_v2_movement] ON [dbo].[stock_movements] AFTER INSERT, UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i WHERE NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.created_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))
 AND NOT EXISTS(SELECT 1 FROM dbo.inventory_document_lines line
 JOIN dbo.inventory_documents d ON d.document_id=line.document_id
 JOIN dbo.supply_stock_documents sd ON sd.document_id=d.document_id
 JOIN dbo.staff_supply_allocations a ON a.allocation_id=sd.allocation_id
 WHERE line.line_id=i.line_id AND i.created_by=a.user_id AND i.branch_id=a.branch_id
 AND i.warehouse_id=sd.warehouse_id AND i.item_id=line.item_id AND i.signed_base_qty>0
 AND i.signed_base_qty=line.base_qty AND i.reversal_of_movement_id IS NULL AND d.kind IN(''SUPPLY_RETURN'',''REUSABLE_RETURN'') AND d.status=''POSTED'' AND d.posted_at IS NOT NULL
 AND d.source_warehouse_id IS NULL AND d.source_document_id IS NULL AND d.source_work_id IS NULL AND d.receiving_room_id IS NULL
 AND sd.purpose=''RETURN'' AND sd.request_work_id IS NULL AND sd.warehouse_id=d.destination_warehouse_id
 AND d.destination_branch_id=a.branch_id AND d.branch_id=a.branch_id
 AND a.status<>''CLOSED'' AND a.closed_at IS NULL AND d.created_by=a.user_id AND d.posted_by=a.user_id
 AND line.branch_id=a.branch_id
 AND (d.kind=''SUPPLY_RETURN'' OR EXISTS(SELECT 1 FROM dbo.reusable_movements rm
 JOIN dbo.reusable_positions source ON source.position_id=rm.source_position_id
 JOIN dbo.reusable_positions destination ON destination.position_id=rm.destination_position_id
 WHERE rm.document_line_id=line.line_id AND rm.branch_id=a.branch_id AND rm.item_id=line.item_id
 AND rm.operation_key=sd.operation_key AND rm.actor_user_id=a.user_id AND rm.quantity=line.base_qty AND rm.quantity>0
 AND rm.kind=''HANDOVER'' AND rm.work_id IS NULL
 AND source.branch_id=a.branch_id AND source.item_id=rm.item_id AND source.user_id=a.user_id
 AND source.warehouse_id IS NULL AND source.room_id IS NULL AND source.status IN(''STAFF_HOLDING'',''DIRTY'',''DAMAGED'')
 AND destination.branch_id=a.branch_id AND destination.item_id=rm.item_id AND destination.warehouse_id=sd.warehouse_id
 AND destination.user_id IS NULL AND destination.room_id IS NULL AND destination.status IN(''READY'',''DIRTY'',''DAMAGED'')))
 AND EXISTS(SELECT 1 FROM dbo.workday_assignments wa
 JOIN dbo.workday_shifts s ON s.shift_id=wa.shift_id
 JOIN dbo.roles r ON r.role_id=s.role_id
 JOIN dbo.users u ON u.user_id=wa.user_id
 JOIN dbo.user_roles ur ON ur.user_id=u.user_id AND ur.role_id=r.role_id AND ur.branch_id=s.branch_id
 WHERE wa.assignment_id=a.assignment_id AND wa.user_id=a.user_id AND wa.status=''WORKING''
 AND wa.started_at IS NOT NULL AND wa.started_at<=SYSUTCDATETIME() AND wa.ended_at IS NULL AND s.branch_id=a.branch_id
 AND r.code=''HK_STAFF'' AND r.is_active=1 AND u.account_status=''ACTIVE'' AND u.employment_status=''ACTIVE'' AND u.deleted_at IS NULL
 AND ur.revoked_at IS NULL AND ur.assigned_at<=SYSUTCDATETIME() AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))
 AND EXISTS(SELECT 1 FROM dbo.audit_logs intent WHERE intent.entity_type=''StaffSupplyAllocation''
 AND intent.entity_key=CONVERT(nvarchar(100),a.allocation_id) AND intent.action=''SHIFT_RETURN_REQUESTED''
 AND intent.branch_id=a.branch_id AND intent.actor_user_id=a.user_id AND intent.operation_key=sd.operation_key))) THROW 51013,N''Stock movement requires branch storekeeper.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_document_lines l ON l.line_id=i.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id LEFT JOIN dbo.inventory_document_lines ql ON ql.line_id=l.source_line_id LEFT JOIN dbo.inventory_documents q ON q.document_id=ql.document_id WHERE d.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.signed_base_qty<0 AND (q.document_id IS NULL OR d.source_document_id IS NULL OR q.document_id<>d.source_document_id OR q.kind<>''MATERIAL_REQUEST'' OR q.approved_by IS NULL OR q.approved_at IS NULL OR ql.approved_qty IS NULL OR ql.item_id<>i.item_id OR q.branch_id<>i.branch_id OR q.source_warehouse_id IS NULL OR q.source_warehouse_id<>i.warehouse_id OR q.status NOT IN (''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED''))) THROW 51014,N''Issue movement requires approved request line.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_document_lines l ON l.line_id=i.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id JOIN dbo.inventory_document_lines ql ON ql.line_id=l.source_line_id CROSS APPLY(SELECT SUM(-m.signed_base_qty) qty FROM dbo.stock_movements m JOIN dbo.inventory_document_lines il ON il.line_id=m.line_id JOIN dbo.inventory_documents idoc ON idoc.document_id=il.document_id WHERE il.source_line_id=ql.line_id AND idoc.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND m.signed_base_qty<0 AND NOT EXISTS(SELECT 1 FROM dbo.stock_movements rev WHERE rev.reversal_of_movement_id=m.movement_id)) t WHERE d.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.signed_base_qty<0 AND t.qty>ql.approved_qty*ql.conversion_factor) THROW 51015,N''Issue exceeds approved request quantity.'',1;
 IF EXISTS(SELECT 1 FROM inserted i CROSS APPLY(SELECT SUM(m.signed_base_qty) qty FROM dbo.stock_movements m WHERE m.branch_id=i.branch_id AND m.warehouse_id=i.warehouse_id AND m.item_id=i.item_id) t WHERE t.qty<0) THROW 51016,N''Negative warehouse stock is not allowed.'',1;
END
');
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lockResult int;
 IF @apply=1
 BEGIN
  EXEC @lockResult=sys.sp_getapplock @Resource=N'HotelOpsShiftMaterialLifecycleSchema',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=0;
  IF @lockResult<0 THROW 51990,'Another lifecycle patch is running.',1;
 END;
 IF NOT EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsCompactSchema' AND CONVERT(nvarchar(20),value)=N'3.0.0')
  THROW 51990,'Compact V3 foundation required.',1;
 IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.triggers WHERE parent_class=1 AND is_disabled=1)
  THROW 51990,'Integrity guards must remain enabled and trusted.',1;
 IF EXISTS(SELECT 1 FROM (VALUES(N'TR_supply_stock_provenance'),(N'TR_supply_ledger_immutable'),(N'TR_supply_documents_immutable'),(N'TR_stock_movements_quantity'),(N'TR_stock_movements_immutable'),(N'TR_stock_movements_posted'),(N'TR_material_issue_approval')) x(name)
 WHERE NOT EXISTS(SELECT 1 FROM sys.triggers t WHERE t.object_id=OBJECT_ID(N'dbo.'+x.name) AND t.is_disabled=0))
  THROW 51990,'Required supply and stock guards are missing.',1;
 DECLARE @name sysname,@parent sysname,@isCheck bit,@before nvarchar(max),@after nvarchar(max),@actual nvarchar(max),@expected nvarchar(max),@desired nvarchar(max),@sql nvarchar(max),@actualNorm nvarchar(max),@expectedNorm nvarchar(max),@desiredNorm nvarchar(max),@changes int=0,@phase int=0,@expectedCount int=0,@desiredCount int=0;
 -- Validate every preimage before mutation and every postimage before commit.
 WHILE @phase<2
 BEGIN
  SET @expectedCount=0; SET @desiredCount=0;
  DECLARE contract_cursor CURSOR LOCAL FAST_FORWARD FOR SELECT name,parent_name,is_check,before_definition,after_definition FROM @contracts ORDER BY is_check,name;
  OPEN contract_cursor;
  FETCH NEXT FROM contract_cursor INTO @name,@parent,@isCheck,@before,@after;
  WHILE @@FETCH_STATUS=0
  BEGIN
   SET @actual=NULL;
   IF @isCheck=1 SELECT @actual=definition FROM sys.check_constraints WHERE name=@name AND parent_object_id=OBJECT_ID(N'dbo.'+@parent) AND is_disabled=0 AND is_not_trusted=0;
   ELSE SELECT @actual=m.definition FROM sys.triggers t JOIN sys.sql_modules m ON m.object_id=t.object_id
    WHERE t.name=@name AND t.parent_id=OBJECT_ID(N'dbo.'+@parent) AND t.is_disabled=0 AND m.uses_ansi_nulls=1 AND m.uses_quoted_identifier=1;
   SET @expected=CASE WHEN @rollback=1 THEN @after ELSE @before END;
   SET @desired=CASE WHEN @rollback=1 THEN @before ELSE @after END;
   -- Normalize line endings and CREATE/ALTER spelling only; predicate and literal content must match.
   SET @actualNorm=REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(@actual,NCHAR(13),N''),N'CREATE   TRIGGER',N'TRIGGER'),N'CREATE OR ALTER TRIGGER',N'TRIGGER'),N'CREATE TRIGGER',N'TRIGGER'),N'ALTER TRIGGER',N'TRIGGER');
   SET @expectedNorm=REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(@expected,NCHAR(13),N''),N'CREATE   TRIGGER',N'TRIGGER'),N'CREATE OR ALTER TRIGGER',N'TRIGGER'),N'CREATE TRIGGER',N'TRIGGER'),N'ALTER TRIGGER',N'TRIGGER');
   SET @desiredNorm=REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(@desired,NCHAR(13),N''),N'CREATE   TRIGGER',N'TRIGGER'),N'CREATE OR ALTER TRIGGER',N'TRIGGER'),N'CREATE TRIGGER',N'TRIGGER'),N'ALTER TRIGGER',N'TRIGGER');
   IF @isCheck=1
   BEGIN
    SET @actualNorm=REPLACE(REPLACE(REPLACE(REPLACE(@actualNorm,NCHAR(10),N''),N' ',N''),N'[',N''),N']',N'');
    SET @expectedNorm=REPLACE(REPLACE(REPLACE(REPLACE(@expectedNorm,NCHAR(10),N''),N' ',N''),N'[',N''),N']',N'');
    SET @desiredNorm=REPLACE(REPLACE(REPLACE(REPLACE(@desiredNorm,NCHAR(10),N''),N' ',N''),N'[',N''),N']',N'');
   END;
   IF @actual IS NULL OR (@actualNorm COLLATE Latin1_General_100_BIN2<>@expectedNorm COLLATE Latin1_General_100_BIN2 AND @actualNorm COLLATE Latin1_General_100_BIN2<>@desiredNorm COLLATE Latin1_General_100_BIN2)
    THROW 51991,'Unknown lifecycle guard definition; review before applying.',1;
   IF @actualNorm COLLATE Latin1_General_100_BIN2=@desiredNorm COLLATE Latin1_General_100_BIN2 SET @desiredCount=@desiredCount+1;
   ELSE SET @expectedCount=@expectedCount+1;
   IF @phase=1 AND @actualNorm COLLATE Latin1_General_100_BIN2<>@desiredNorm COLLATE Latin1_General_100_BIN2
    THROW 51991,'Lifecycle postimage verification failed.',1;
   FETCH NEXT FROM contract_cursor INTO @name,@parent,@isCheck,@before,@after;
  END;
  CLOSE contract_cursor; DEALLOCATE contract_cursor;
  IF @expectedCount>0 AND @desiredCount>0 THROW 51991,'Partial lifecycle guard contract; review before applying.',1;
  IF @phase=1 OR @apply=0 OR @desiredCount=4 BREAK;
  IF @rollback=1 AND EXISTS(SELECT 1 FROM dbo.staff_supply_ledger WHERE kind='USE' AND work_id IS NULL)
   THROW 51992,'Cannot restore old CHECK after personal usage; preserve history and roll forward.',1;
  DECLARE apply_cursor CURSOR LOCAL FAST_FORWARD FOR SELECT name,parent_name,is_check,CASE WHEN @rollback=1 THEN before_definition ELSE after_definition END FROM @contracts ORDER BY is_check,name;
  OPEN apply_cursor;
  FETCH NEXT FROM apply_cursor INTO @name,@parent,@isCheck,@desired;
  WHILE @@FETCH_STATUS=0
  BEGIN
   IF @isCheck=1 SET @sql=N'ALTER TABLE dbo.'+QUOTENAME(@parent)+N' DROP CONSTRAINT '+QUOTENAME(@name)+N'; ALTER TABLE dbo.'+QUOTENAME(@parent)+N' WITH CHECK ADD CONSTRAINT '+QUOTENAME(@name)+N' CHECK '+@desired+N';';
   ELSE SET @sql=REPLACE(REPLACE(@desired,N'CREATE   TRIGGER',N'CREATE OR ALTER TRIGGER'),N'CREATE TRIGGER',N'CREATE OR ALTER TRIGGER');
   EXEC sys.sp_executesql @sql;
   SET @changes=@changes+1;
   FETCH NEXT FROM apply_cursor INTO @name,@parent,@isCheck,@desired;
  END;
  CLOSE apply_cursor; DEALLOCATE apply_cursor;
  SET @phase=1;
 END;
 COMMIT TRANSACTION;
 SELECT CASE WHEN @apply=0 THEN 'PREFLIGHT_ONLY' WHEN @changes=0 THEN 'ALREADY_PRESENT' WHEN @rollback=1 THEN 'ROLLED_BACK' ELSE 'APPLIED' END result,@changes guards_written;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
