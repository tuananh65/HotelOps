-- Portable Compact V3 deployment delta; no business rows, users, grants or demo data.
-- Manual SQLCMD: -d <reviewed target> -v DatabaseName=<same target> -b -i <this file>.
-- Normally rendered by deployment/render-migration.mjs; never run a private snapshot in CI.
-- Four V3 batches are the accepted Round02 contract (SHA256 570960B5ED0E94E88E07F29FDF6DA438CF6085FB76E53C3D646019E108A337DA).
-- Warehouse prerequisite definitions are copied from the accepted V2 contract.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET ARITHABORT ON;
SET NUMERIC_ROUNDABORT OFF;
IF DB_NAME() COLLATE Latin1_General_100_BIN2<>N'$(DatabaseName)'
 OR DB_NAME() NOT LIKE N'HotelOpsCompact%'
 THROW 51980,'Exact reviewed Compact database required.',1;
IF CONVERT(int,SERVERPROPERTY('ProductMajorVersion'))<16
 THROW 51980,'SQL Server 2022 or newer required.',1;
-- Compare portable object definitions, not machine names, data hashes or schema markers alone.
DECLARE @checks TABLE(name sysname,parent_table sysname,v2 nvarchar(max),ci nvarchar(max),v3 nvarchar(max));
INSERT @checks VALUES
(N'CK_batchentry_source',N'stock_batch_entries',N'([kind]=''WAREHOUSE'' AND [movement_id] IS NOT NULL AND [ledger_id] IS NULL OR [kind]=''STAFF_USE'' AND [ledger_id] IS NOT NULL AND [movement_id] IS NULL)',N'([kind]=''WAREHOUSE'' AND [movement_id] IS NOT NULL AND [ledger_id] IS NULL OR [kind]=''STAFF_USE'' AND [ledger_id] IS NOT NULL AND [movement_id] IS NULL)',N'([kind]=''WAREHOUSE'' AND [movement_id] IS NOT NULL AND [ledger_id] IS NULL OR [kind]=''STAFF_USE'' AND [ledger_id] IS NOT NULL AND [movement_id] IS NULL OR [kind]=''STAFF_RECEIPT'' AND [quantity]>(0) AND [ledger_id] IS NOT NULL AND [movement_id] IS NULL)'),
(N'CK_supply_balance_nonnegative',N'staff_supply_balances',N'([initial_target]>(0) AND [per_guest_quantity]>(0) AND [initial_issued]>=(0) AND [initial_issued]<=[initial_target] AND [additional_issued]>=(0) AND [reserved]>=(0) AND [used]>=(0) AND [returned]>=(0) AND (((([initial_issued]+[additional_issued])-[used])-[returned])-[reserved])>=(0) AND [reclassified_quantity]>=(0) AND [reclassified_quantity]<=((([initial_issued]+[additional_issued])-[used])-[returned]))',N'([initial_target]>(0) AND [per_guest_quantity]>(0) AND [initial_issued]>=(0) AND [initial_issued]<=[initial_target] AND [additional_issued]>=(0) AND [reserved]>=(0) AND [used]>=(0) AND [returned]>=(0) AND (((([initial_issued]+[additional_issued])-[used])-[returned])-[reserved])>=(0) AND [reclassified_quantity]>=(0) AND [reclassified_quantity]<=((([initial_issued]+[additional_issued])-[used])-[returned]))',N'(([configuration_id] IS NOT NULL AND [initial_target]>(0) AND [per_guest_quantity]>(0) OR [configuration_id] IS NULL AND [initial_target]=(0) AND [per_guest_quantity]=(0) AND [initial_issued]=(0)) AND [initial_issued]>=(0) AND [initial_issued]<=[initial_target] AND [additional_issued]>=(0) AND [reserved]>=(0) AND [used]>=(0) AND [returned]>=(0) AND ((((([initial_issued]+[additional_issued])-[used])-[returned])-[reserved])-[reclassified_quantity])>=(0) AND [reclassified_quantity]>=(0))'),
(N'CK_supply_ledger_kind',N'staff_supply_ledger',N'([quantity]>(0) AND (([kind]=''RETURN'' OR [kind]=''ADDITIONAL'' OR [kind]=''INITIAL'') AND [document_line_id] IS NOT NULL OR ([kind]=''USE'' OR [kind]=''RELEASE'' OR [kind]=''RESERVE'') AND [reservation_id] IS NOT NULL AND [work_id] IS NOT NULL))',N'([quantity]>(0) AND (([kind]=''RETURN'' OR [kind]=''ADDITIONAL'' OR [kind]=''INITIAL'') AND [document_line_id] IS NOT NULL OR ([kind]=''USE'' OR [kind]=''RELEASE'' OR [kind]=''RESERVE'') AND [reservation_id] IS NOT NULL AND [work_id] IS NOT NULL))',N'([quantity]>(0) AND (([kind]=''INITIAL'' OR [kind]=''ADDITIONAL'' OR [kind]=''RETURN'') AND [document_line_id] IS NOT NULL OR ([kind]=''RELEASE'' OR [kind]=''RESERVE'') AND [reservation_id] IS NOT NULL AND [work_id] IS NOT NULL OR [kind]=''USE'' AND [work_id] IS NOT NULL))'),
(N'CK_warehouse_v2_approved_quantity',N'inventory_document_lines',N'([requested_qty] IS NULL OR [approved_qty] IS NULL OR [approved_qty]<=[requested_qty])',NULL,N'([requested_qty] IS NULL OR [approved_qty] IS NULL OR [approved_qty]<=[requested_qty])');
DECLARE @triggers TABLE(name sysname,parent_table sysname,v2 nvarchar(max),ci nvarchar(max),v3 nvarchar(max));
INSERT @triggers VALUES
(N'TR_supply_balance_scope',N'staff_supply_balances',N'CREATE TRIGGER [dbo].[TR_supply_balance_scope] ON [dbo].[staff_supply_balances] AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted b JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id JOIN dbo.supply_configurations c ON c.configuration_id=b.configuration_id
 JOIN dbo.inventory_items item ON item.item_id=b.item_id JOIN dbo.warehouses w ON w.warehouse_id=b.warehouse_id
 WHERE a.branch_id<>c.branch_id OR w.branch_id<>a.branch_id OR c.supply_group<>''A'' OR c.item_id<>b.item_id OR c.warehouse_id<>b.warehouse_id OR c.unit_id<>b.unit_id OR item.base_unit_id<>b.unit_id OR b.initial_target<>c.initial_quantity OR b.per_guest_quantity<>c.per_guest_quantity)
 THROW 51504,''Supply balance snapshot or branch mismatch.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.balance_id=d.balance_id WHERE i.allocation_id<>d.allocation_id OR i.configuration_id<>d.configuration_id OR i.item_id<>d.item_id OR i.warehouse_id<>d.warehouse_id OR i.unit_id<>d.unit_id OR i.initial_target<>d.initial_target OR i.per_guest_quantity<>d.per_guest_quantity OR i.initial_issued<d.initial_issued OR i.additional_issued<d.additional_issued OR i.used<d.used OR i.returned<d.returned OR i.reclassified_quantity<>d.reclassified_quantity)
 THROW 51504,''Supply snapshot and cumulative balances are immutable.'',1;
END;
',N'CREATE TRIGGER dbo.TR_supply_balance_scope ON dbo.staff_supply_balances AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted b JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id JOIN dbo.supply_configurations c ON c.configuration_id=b.configuration_id
 JOIN dbo.inventory_items item ON item.item_id=b.item_id JOIN dbo.warehouses w ON w.warehouse_id=b.warehouse_id
 WHERE a.branch_id<>c.branch_id OR w.branch_id<>a.branch_id OR c.supply_group<>''A'' OR c.item_id<>b.item_id OR c.warehouse_id<>b.warehouse_id OR c.unit_id<>b.unit_id OR item.base_unit_id<>b.unit_id OR b.initial_target<>c.initial_quantity OR b.per_guest_quantity<>c.per_guest_quantity)
 THROW 51504,''Supply balance snapshot or branch mismatch.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.balance_id=d.balance_id WHERE i.allocation_id<>d.allocation_id OR i.configuration_id<>d.configuration_id OR i.item_id<>d.item_id OR i.warehouse_id<>d.warehouse_id OR i.unit_id<>d.unit_id OR i.initial_target<>d.initial_target OR i.per_guest_quantity<>d.per_guest_quantity OR i.initial_issued<d.initial_issued OR i.additional_issued<d.additional_issued OR i.used<d.used OR i.returned<d.returned OR i.reclassified_quantity<>d.reclassified_quantity)
 THROW 51504,''Supply snapshot and cumulative balances are immutable.'',1;
END;',N'CREATE   TRIGGER dbo.TR_supply_balance_scope ON dbo.staff_supply_balances AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;

 IF EXISTS(SELECT 1 FROM inserted b JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id
 LEFT JOIN dbo.supply_configurations c ON c.configuration_id=b.configuration_id
 JOIN dbo.inventory_items item ON item.item_id=b.item_id JOIN dbo.warehouses w ON w.warehouse_id=b.warehouse_id
 WHERE w.branch_id<>a.branch_id OR item.base_unit_id<>b.unit_id
 OR (b.configuration_id IS NOT NULL AND (a.branch_id<>c.branch_id OR c.supply_group<>''A'' OR c.item_id<>b.item_id OR c.warehouse_id<>b.warehouse_id
 OR c.unit_id<>b.unit_id OR b.initial_target<>c.initial_quantity OR b.per_guest_quantity<>c.per_guest_quantity))
 OR (b.configuration_id IS NULL AND (b.initial_target<>0 OR b.per_guest_quantity<>0 OR b.initial_issued<>0)))
 THROW 51504,''Supply balance snapshot or branch mismatch.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.balance_id=d.balance_id WHERE i.allocation_id<>d.allocation_id
 OR ISNULL(i.configuration_id,-1)<>ISNULL(d.configuration_id,-1) OR i.item_id<>d.item_id OR i.warehouse_id<>d.warehouse_id OR i.unit_id<>d.unit_id
 OR i.initial_target<>d.initial_target OR i.per_guest_quantity<>d.per_guest_quantity OR i.initial_issued<d.initial_issued OR i.additional_issued<d.additional_issued
 OR i.used<d.used OR i.returned<d.returned OR i.reclassified_quantity<>d.reclassified_quantity)
 THROW 51504,''Supply snapshot and cumulative balances are immutable.'',1;
END;
'),
(N'TR_supply_manual_receipt',N'staff_supply_ledger',NULL,NULL,N'CREATE   TRIGGER dbo.TR_supply_manual_receipt ON dbo.staff_supply_ledger AFTER INSERT AS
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
'),
(N'TR_supply_stock_provenance',N'stock_movements',N'CREATE   TRIGGER [dbo].[TR_supply_stock_provenance] ON [dbo].[stock_movements] AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted m JOIN dbo.inventory_document_lines l ON l.line_id=m.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 LEFT JOIN dbo.supply_stock_documents sd ON sd.document_id=d.document_id LEFT JOIN dbo.staff_supply_allocations a ON a.allocation_id=sd.allocation_id
 LEFT JOIN dbo.staff_supply_balances b ON b.allocation_id=a.allocation_id AND b.item_id=m.item_id AND b.warehouse_id=m.warehouse_id
 WHERE d.kind IN(''SUPPLY_ISSUE'',''SUPPLY_RETURN'') AND (sd.document_id IS NULL OR b.balance_id IS NULL OR a.status=''CLOSED'' OR a.branch_id<>m.branch_id OR sd.warehouse_id<>m.warehouse_id OR l.unit_id<>b.unit_id OR l.conversion_factor<>1
 OR (d.kind=''SUPPLY_ISSUE'' AND (sd.purpose NOT IN(''INITIAL'',''ADDITIONAL'') OR NOT EXISTS(SELECT 1 FROM dbo.workday_assignments wa WHERE wa.assignment_id=a.assignment_id AND wa.status=''WORKING'') OR (sd.purpose=''INITIAL'' AND (l.actual_qty<>b.initial_target OR b.initial_issued<>0))))
 OR (d.kind=''SUPPLY_RETURN'' AND (sd.purpose<>''RETURN'' OR b.reserved<>0 OR l.actual_qty<>b.initial_issued+b.additional_issued-b.used-b.returned))))
 THROW 51506,''Stock supply movement lacks valid workday, allocation or balance provenance.'',1;
 -- Generic reversals would leave staff balances inconsistent. A verified supply workflow is required.
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.stock_movements original ON original.movement_id=i.reversal_of_movement_id JOIN dbo.inventory_document_lines l ON l.line_id=original.line_id JOIN dbo.supply_stock_documents sd ON sd.document_id=l.document_id)
 THROW 51506,''Supply documents cannot be reversed through a generic stock operation.'',1;
END;
',N'CREATE   TRIGGER dbo.TR_supply_stock_provenance ON dbo.stock_movements AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted m JOIN dbo.inventory_document_lines l ON l.line_id=m.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 LEFT JOIN dbo.supply_stock_documents sd ON sd.document_id=d.document_id LEFT JOIN dbo.staff_supply_allocations a ON a.allocation_id=sd.allocation_id
 LEFT JOIN dbo.staff_supply_balances b ON b.allocation_id=a.allocation_id AND b.item_id=m.item_id AND b.warehouse_id=m.warehouse_id
 WHERE d.kind IN(''SUPPLY_ISSUE'',''SUPPLY_RETURN'') AND (sd.document_id IS NULL OR b.balance_id IS NULL OR a.status=''CLOSED'' OR a.branch_id<>m.branch_id OR sd.warehouse_id<>m.warehouse_id OR l.unit_id<>b.unit_id OR l.conversion_factor<>1
 OR (d.kind=''SUPPLY_ISSUE'' AND (sd.purpose NOT IN(''INITIAL'',''ADDITIONAL'') OR NOT EXISTS(SELECT 1 FROM dbo.workday_assignments wa WHERE wa.assignment_id=a.assignment_id AND wa.status=''WORKING'') OR (sd.purpose=''INITIAL'' AND (l.actual_qty<>b.initial_target OR b.initial_issued<>0))))
 OR (d.kind=''SUPPLY_RETURN'' AND (sd.purpose<>''RETURN'' OR b.reserved<>0 OR l.actual_qty<>b.initial_issued+b.additional_issued-b.used-b.returned))))
 THROW 51506,''Stock supply movement lacks valid workday, allocation or balance provenance.'',1;
 -- Generic reversals would leave staff balances inconsistent. A verified supply workflow is required.
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.stock_movements original ON original.movement_id=i.reversal_of_movement_id JOIN dbo.inventory_document_lines l ON l.line_id=original.line_id JOIN dbo.supply_stock_documents sd ON sd.document_id=l.document_id)
 THROW 51506,''Supply documents cannot be reversed through a generic stock operation.'',1;
END;',N'CREATE   TRIGGER dbo.TR_supply_stock_provenance ON dbo.stock_movements AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted m JOIN dbo.inventory_document_lines l ON l.line_id=m.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 LEFT JOIN dbo.supply_stock_documents sd ON sd.document_id=d.document_id LEFT JOIN dbo.staff_supply_allocations a ON a.allocation_id=sd.allocation_id
 LEFT JOIN dbo.staff_supply_balances b ON b.allocation_id=a.allocation_id AND b.item_id=m.item_id AND b.warehouse_id=m.warehouse_id
 WHERE d.kind IN(''SUPPLY_ISSUE'',''SUPPLY_RETURN'') AND (sd.document_id IS NULL OR b.balance_id IS NULL OR a.status=''CLOSED'' OR a.branch_id<>m.branch_id OR sd.warehouse_id<>m.warehouse_id OR l.unit_id<>b.unit_id OR l.conversion_factor<>1
 OR (d.kind=''SUPPLY_ISSUE'' AND (sd.purpose NOT IN(''INITIAL'',''ADDITIONAL'') OR NOT EXISTS(SELECT 1 FROM dbo.workday_assignments wa WHERE wa.assignment_id=a.assignment_id AND wa.status=''WORKING'') OR (sd.purpose=''INITIAL'' AND (l.actual_qty<>b.initial_target OR b.initial_issued<>0))))
 OR (d.kind=''SUPPLY_RETURN'' AND (sd.purpose<>''RETURN'' OR l.actual_qty<=0 OR l.actual_qty>b.initial_issued+b.additional_issued-b.used-b.returned-b.reserved-b.reclassified_quantity))))
 THROW 51506,''Stock supply movement lacks valid workday, allocation or balance provenance.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.stock_movements original ON original.movement_id=i.reversal_of_movement_id JOIN dbo.inventory_document_lines l ON l.line_id=original.line_id JOIN dbo.supply_stock_documents sd ON sd.document_id=l.document_id)
 THROW 51506,''Supply documents cannot be reversed through a generic stock operation.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.stock_movements original ON original.movement_id=i.reversal_of_movement_id
 JOIN dbo.inventory_document_lines l ON l.line_id=original.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind=''ISSUE'' AND d.receiving_room_id IS NULL)
 THROW 51506,''Employee issuance requires physical receipt and return reconciliation.'',1;
END;
'),
(N'tr_warehouse_v2_authority',N'inventory_documents',N'CREATE   TRIGGER [dbo].[tr_warehouse_v2_authority] ON [dbo].[inventory_documents] AFTER INSERT, UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.document_id=i.document_id
 WHERE i.posted_at IS NOT NULL AND (d.document_id IS NULL OR d.posted_at IS NULL OR d.posted_by<>i.posted_by)
 AND NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.posted_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51010,N''Only branch storekeeper can post stock documents.'',1;
 IF EXISTS(SELECT 1 FROM inserted i WHERE i.kind=''MATERIAL_REQUEST'' AND i.approved_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.approved_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51011,N''Material request approval requires storekeeper.'',1;
 IF EXISTS(SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.document_id=i.document_id WHERE i.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.status=''POSTED'' AND (d.document_id IS NULL OR d.status<>''POSTED'') AND NOT EXISTS(SELECT 1 FROM dbo.inventory_documents q WHERE q.document_id=i.source_document_id AND q.branch_id=i.branch_id AND q.kind=''MATERIAL_REQUEST'' AND q.approved_by IS NOT NULL AND q.approved_at IS NOT NULL AND q.source_warehouse_id=i.source_warehouse_id AND q.status IN (''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED''))) THROW 51012,N''Issue requires approved material request in same warehouse.'',1;
END
',NULL,N'CREATE   TRIGGER [dbo].[tr_warehouse_v2_authority] ON [dbo].[inventory_documents] AFTER INSERT, UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.document_id=i.document_id
 WHERE i.posted_at IS NOT NULL AND (d.document_id IS NULL OR d.posted_at IS NULL OR d.posted_by<>i.posted_by)
 AND NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.posted_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51010,N''Only branch storekeeper can post stock documents.'',1;
 IF EXISTS(SELECT 1 FROM inserted i WHERE i.kind=''MATERIAL_REQUEST'' AND i.approved_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.approved_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51011,N''Material request approval requires storekeeper.'',1;
 IF EXISTS(SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.document_id=i.document_id WHERE i.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.status=''POSTED'' AND (d.document_id IS NULL OR d.status<>''POSTED'') AND NOT EXISTS(SELECT 1 FROM dbo.inventory_documents q WHERE q.document_id=i.source_document_id AND q.branch_id=i.branch_id AND q.kind=''MATERIAL_REQUEST'' AND q.approved_by IS NOT NULL AND q.approved_at IS NOT NULL AND q.source_warehouse_id=i.source_warehouse_id AND q.status IN (''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED''))) THROW 51012,N''Issue requires approved material request in same warehouse.'',1;
END
'),
(N'tr_warehouse_v2_movement',N'stock_movements',N'CREATE   TRIGGER [dbo].[tr_warehouse_v2_movement] ON [dbo].[stock_movements] AFTER INSERT, UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i WHERE NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.created_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51013,N''Stock movement requires branch storekeeper.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_document_lines l ON l.line_id=i.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id LEFT JOIN dbo.inventory_document_lines ql ON ql.line_id=l.source_line_id LEFT JOIN dbo.inventory_documents q ON q.document_id=ql.document_id WHERE d.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.signed_base_qty<0 AND (q.document_id IS NULL OR d.source_document_id IS NULL OR q.document_id<>d.source_document_id OR q.kind<>''MATERIAL_REQUEST'' OR q.approved_by IS NULL OR q.approved_at IS NULL OR ql.approved_qty IS NULL OR ql.item_id<>i.item_id OR q.branch_id<>i.branch_id OR q.source_warehouse_id IS NULL OR q.source_warehouse_id<>i.warehouse_id OR q.status NOT IN (''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED''))) THROW 51014,N''Issue movement requires approved request line.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_document_lines l ON l.line_id=i.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id JOIN dbo.inventory_document_lines ql ON ql.line_id=l.source_line_id CROSS APPLY(SELECT SUM(-m.signed_base_qty) qty FROM dbo.stock_movements m JOIN dbo.inventory_document_lines il ON il.line_id=m.line_id JOIN dbo.inventory_documents idoc ON idoc.document_id=il.document_id WHERE il.source_line_id=ql.line_id AND idoc.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND m.signed_base_qty<0 AND NOT EXISTS(SELECT 1 FROM dbo.stock_movements rev WHERE rev.reversal_of_movement_id=m.movement_id)) t WHERE d.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.signed_base_qty<0 AND t.qty>ql.approved_qty*ql.conversion_factor) THROW 51015,N''Issue exceeds approved request quantity.'',1;
 IF EXISTS(SELECT 1 FROM inserted i CROSS APPLY(SELECT SUM(m.signed_base_qty) qty FROM dbo.stock_movements m WHERE m.branch_id=i.branch_id AND m.warehouse_id=i.warehouse_id AND m.item_id=i.item_id) t WHERE t.qty<0) THROW 51016,N''Negative warehouse stock is not allowed.'',1;
END
',NULL,N'CREATE   TRIGGER [dbo].[tr_warehouse_v2_movement] ON [dbo].[stock_movements] AFTER INSERT, UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i WHERE NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.created_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51013,N''Stock movement requires branch storekeeper.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_document_lines l ON l.line_id=i.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id LEFT JOIN dbo.inventory_document_lines ql ON ql.line_id=l.source_line_id LEFT JOIN dbo.inventory_documents q ON q.document_id=ql.document_id WHERE d.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.signed_base_qty<0 AND (q.document_id IS NULL OR d.source_document_id IS NULL OR q.document_id<>d.source_document_id OR q.kind<>''MATERIAL_REQUEST'' OR q.approved_by IS NULL OR q.approved_at IS NULL OR ql.approved_qty IS NULL OR ql.item_id<>i.item_id OR q.branch_id<>i.branch_id OR q.source_warehouse_id IS NULL OR q.source_warehouse_id<>i.warehouse_id OR q.status NOT IN (''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED''))) THROW 51014,N''Issue movement requires approved request line.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_document_lines l ON l.line_id=i.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id JOIN dbo.inventory_document_lines ql ON ql.line_id=l.source_line_id CROSS APPLY(SELECT SUM(-m.signed_base_qty) qty FROM dbo.stock_movements m JOIN dbo.inventory_document_lines il ON il.line_id=m.line_id JOIN dbo.inventory_documents idoc ON idoc.document_id=il.document_id WHERE il.source_line_id=ql.line_id AND idoc.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND m.signed_base_qty<0 AND NOT EXISTS(SELECT 1 FROM dbo.stock_movements rev WHERE rev.reversal_of_movement_id=m.movement_id)) t WHERE d.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.signed_base_qty<0 AND t.qty>ql.approved_qty*ql.conversion_factor) THROW 51015,N''Issue exceeds approved request quantity.'',1;
 IF EXISTS(SELECT 1 FROM inserted i CROSS APPLY(SELECT SUM(m.signed_base_qty) qty FROM dbo.stock_movements m WHERE m.branch_id=i.branch_id AND m.warehouse_id=i.warehouse_id AND m.item_id=i.item_id) t WHERE t.qty<0) THROW 51016,N''Negative warehouse stock is not allowed.'',1;
END
');
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lock int;
 EXEC @lock=sys.sp_getapplock @Resource=N'HotelOps.CompactV3.Contract',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=15000;
 IF @lock<0 THROW 51981,'V3 deployment lock unavailable.',1;
 DECLARE @nullable bit=(SELECT is_nullable FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.staff_supply_balances') AND name=N'configuration_id' AND system_type_id=127);
 DECLARE @isV3 bit=CASE WHEN @nullable=1 AND OBJECT_ID(N'dbo.TR_supply_manual_receipt',N'TR') IS NOT NULL THEN 1 ELSE 0 END;
 IF @nullable IS NULL OR (@isV3=0 AND (@nullable<>0 OR OBJECT_ID(N'dbo.TR_supply_manual_receipt') IS NOT NULL))
  THROW 51982,'Unknown or partial manual receipt contract; review before deployment.',1;
 DECLARE @applied bit=0,@phase int=0;
 WHILE @phase<2
 BEGIN
  IF (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0 AND object_id<>COALESCE(OBJECT_ID(N'dbo.sysdiagrams'),-1))<>57
   OR (SELECT COUNT(*) FROM sys.foreign_keys)<>234
   OR NOT EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsCompactSchema' AND CONVERT(nvarchar(20),value)=N'3.0.0')
   THROW 51982,'Expected Compact foundation missing.',1;
  DECLARE @ciBaseline bit=CASE WHEN @isV3=0 AND (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1)=38 AND (SELECT COUNT(*) FROM sys.check_constraints)=116 THEN 1 ELSE 0 END;
  IF @ciBaseline=0 AND ((SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1)<>40+CONVERT(int,@isV3) OR (SELECT COUNT(*) FROM sys.check_constraints)<>117)
   THROW 51982,'Unexpected trigger/check contract; stop rather than force upgrade.',1;
  IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
   OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
   OR EXISTS(SELECT 1 FROM sys.triggers WHERE is_disabled=1)
   THROW 51983,'Integrity protections must be enabled and trusted.',1;
  IF EXISTS(SELECT 1 FROM @checks e LEFT JOIN sys.check_constraints a ON a.name=e.name AND a.parent_object_id=OBJECT_ID(N'dbo.'+e.parent_table)
   CROSS APPLY(SELECT CASE WHEN @isV3=1 THEN e.v3 WHEN @ciBaseline=1 THEN e.ci ELSE e.v2 END expected) x
   WHERE (x.expected IS NULL AND a.object_id IS NOT NULL) OR (x.expected IS NOT NULL AND (a.object_id IS NULL OR REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(a.definition,NCHAR(13),N''),NCHAR(10),N''),NCHAR(9),N''),N' ',N''),N'[',N''),N']',N'') COLLATE Latin1_General_100_BIN2<>REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(x.expected,NCHAR(13),N''),NCHAR(10),N''),NCHAR(9),N''),N' ',N''),N'[',N''),N']',N'') COLLATE Latin1_General_100_BIN2)))
   THROW 51984,'Check definitions differ from the reviewed contract.',1;
  IF EXISTS(SELECT 1 FROM @triggers e LEFT JOIN sys.triggers a ON a.name=e.name AND a.parent_id=OBJECT_ID(N'dbo.'+e.parent_table)
   LEFT JOIN sys.sql_modules m ON m.object_id=a.object_id
   CROSS APPLY(SELECT CASE WHEN @isV3=1 THEN e.v3 WHEN @ciBaseline=1 THEN e.ci ELSE e.v2 END expected) x
   WHERE (x.expected IS NULL AND a.object_id IS NOT NULL) OR (x.expected IS NOT NULL AND (a.object_id IS NULL OR m.definition IS NULL OR m.uses_ansi_nulls<>1 OR m.uses_quoted_identifier<>1 OR REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(m.definition,NCHAR(13),N''),NCHAR(10),N''),NCHAR(9),N''),N' ',N''),N'[',N''),N']',N''),N'CREATEORALTERTRIGGER',N'TRIGGER'),N'CREATETRIGGER',N'TRIGGER'),N'ALTERTRIGGER',N'TRIGGER') COLLATE Latin1_General_100_BIN2<>REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(x.expected,NCHAR(13),N''),NCHAR(10),N''),NCHAR(9),N''),N' ',N''),N'[',N''),N']',N''),N'CREATEORALTERTRIGGER',N'TRIGGER'),N'CREATETRIGGER',N'TRIGGER'),N'ALTERTRIGGER',N'TRIGGER') COLLATE Latin1_General_100_BIN2)))
   THROW 51985,'Trigger definitions differ from the reviewed contract.',1;
  IF NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.staff_supply_balances') AND name=N'configuration_id' AND system_type_id=127 AND is_nullable=@isV3)
   THROW 51986,'Unexpected configuration_id contract.',1;
  IF EXISTS(SELECT 1 FROM (VALUES
   (N'staff_supply_ledger',N'UX_supply_ledger_stock_once',CASE WHEN @isV3=1 THEN N'document_line_id,operation_key' ELSE N'document_line_id' END,N'(document_line_idISNOTNULL)'),
   (N'supply_stock_documents',N'UX_supply_document_return',CASE WHEN @isV3=1 THEN N'allocation_id,warehouse_id,operation_key' ELSE N'allocation_id,warehouse_id' END,N'(purpose=''RETURN'')')) e(parent_table,name,keys,filter)
   LEFT JOIN sys.indexes i ON i.object_id=OBJECT_ID(N'dbo.'+e.parent_table) AND i.name=e.name
   OUTER APPLY(SELECT STRING_AGG(CONVERT(nvarchar(max),c.name),N',') WITHIN GROUP(ORDER BY ic.key_ordinal) keys FROM sys.index_columns ic JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id WHERE ic.object_id=i.object_id AND ic.index_id=i.index_id AND ic.key_ordinal>0) k
   WHERE i.index_id IS NULL OR i.type<>2 OR i.is_unique<>1 OR i.is_disabled=1 OR i.has_filter<>1 OR k.keys<>e.keys OR REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(i.filter_definition,NCHAR(13),N''),NCHAR(10),N''),NCHAR(9),N''),N' ',N''),N'[',N''),N']',N'')<>e.filter
    OR EXISTS(SELECT 1 FROM sys.index_columns ic WHERE ic.object_id=i.object_id AND ic.index_id=i.index_id AND (ic.is_included_column=1 OR ic.is_descending_key=1)))
   THROW 51986,'Unexpected receipt/return index contract.',1;
  IF @isV3=1 BREAK;
  -- The older public CI bootstrap omitted these already-approved warehouse guards.
  IF @ciBaseline=1
  BEGIN
   ALTER TABLE dbo.inventory_document_lines WITH CHECK ADD CONSTRAINT CK_warehouse_v2_approved_quantity CHECK ([requested_qty] IS NULL OR [approved_qty] IS NULL OR [approved_qty]<=[requested_qty]);
   EXEC sys.sp_executesql N'CREATE OR ALTER TRIGGER [dbo].[tr_warehouse_v2_authority] ON [dbo].[inventory_documents] AFTER INSERT, UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.document_id=i.document_id
 WHERE i.posted_at IS NOT NULL AND (d.document_id IS NULL OR d.posted_at IS NULL OR d.posted_by<>i.posted_by)
 AND NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.posted_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51010,N''Only branch storekeeper can post stock documents.'',1;
 IF EXISTS(SELECT 1 FROM inserted i WHERE i.kind=''MATERIAL_REQUEST'' AND i.approved_by IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.approved_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51011,N''Material request approval requires storekeeper.'',1;
 IF EXISTS(SELECT 1 FROM inserted i LEFT JOIN deleted d ON d.document_id=i.document_id WHERE i.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.status=''POSTED'' AND (d.document_id IS NULL OR d.status<>''POSTED'') AND NOT EXISTS(SELECT 1 FROM dbo.inventory_documents q WHERE q.document_id=i.source_document_id AND q.branch_id=i.branch_id AND q.kind=''MATERIAL_REQUEST'' AND q.approved_by IS NOT NULL AND q.approved_at IS NOT NULL AND q.source_warehouse_id=i.source_warehouse_id AND q.status IN (''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED''))) THROW 51012,N''Issue requires approved material request in same warehouse.'',1;
END
';
   EXEC sys.sp_executesql N'CREATE OR ALTER TRIGGER [dbo].[tr_warehouse_v2_movement] ON [dbo].[stock_movements] AFTER INSERT, UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i WHERE NOT EXISTS(SELECT 1 FROM dbo.user_roles ur JOIN dbo.roles r ON r.role_id=ur.role_id WHERE ur.user_id=i.created_by AND ur.branch_id=i.branch_id AND r.code=''STOREKEEPER'' AND r.is_active=1 AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()))) THROW 51013,N''Stock movement requires branch storekeeper.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_document_lines l ON l.line_id=i.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id LEFT JOIN dbo.inventory_document_lines ql ON ql.line_id=l.source_line_id LEFT JOIN dbo.inventory_documents q ON q.document_id=ql.document_id WHERE d.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.signed_base_qty<0 AND (q.document_id IS NULL OR d.source_document_id IS NULL OR q.document_id<>d.source_document_id OR q.kind<>''MATERIAL_REQUEST'' OR q.approved_by IS NULL OR q.approved_at IS NULL OR ql.approved_qty IS NULL OR ql.item_id<>i.item_id OR q.branch_id<>i.branch_id OR q.source_warehouse_id IS NULL OR q.source_warehouse_id<>i.warehouse_id OR q.status NOT IN (''APPROVED'',''PARTIALLY_ISSUED'',''FULLY_ISSUED'',''PARTIALLY_FULFILLED''))) THROW 51014,N''Issue movement requires approved request line.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_document_lines l ON l.line_id=i.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id JOIN dbo.inventory_document_lines ql ON ql.line_id=l.source_line_id CROSS APPLY(SELECT SUM(-m.signed_base_qty) qty FROM dbo.stock_movements m JOIN dbo.inventory_document_lines il ON il.line_id=m.line_id JOIN dbo.inventory_documents idoc ON idoc.document_id=il.document_id WHERE il.source_line_id=ql.line_id AND idoc.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND m.signed_base_qty<0 AND NOT EXISTS(SELECT 1 FROM dbo.stock_movements rev WHERE rev.reversal_of_movement_id=m.movement_id)) t WHERE d.kind IN (''ISSUE'',''SUPPLY_ISSUE'',''REUSABLE_ISSUE'') AND i.signed_base_qty<0 AND t.qty>ql.approved_qty*ql.conversion_factor) THROW 51015,N''Issue exceeds approved request quantity.'',1;
 IF EXISTS(SELECT 1 FROM inserted i CROSS APPLY(SELECT SUM(m.signed_base_qty) qty FROM dbo.stock_movements m WHERE m.branch_id=i.branch_id AND m.warehouse_id=i.warehouse_id AND m.item_id=i.item_id) t WHERE t.qty<0) THROW 51016,N''Negative warehouse stock is not allowed.'',1;
END
';
  END;
  EXEC sys.sp_executesql N'ALTER TABLE dbo.staff_supply_balances ALTER COLUMN configuration_id bigint NULL;
DROP INDEX UX_supply_ledger_stock_once ON dbo.staff_supply_ledger;
CREATE UNIQUE INDEX UX_supply_ledger_stock_once ON dbo.staff_supply_ledger(document_line_id,operation_key) WHERE document_line_id IS NOT NULL;
DROP INDEX UX_supply_document_return ON dbo.supply_stock_documents;
CREATE UNIQUE INDEX UX_supply_document_return ON dbo.supply_stock_documents(allocation_id,warehouse_id,operation_key) WHERE purpose=''RETURN'';
ALTER TABLE dbo.staff_supply_balances DROP CONSTRAINT CK_supply_balance_nonnegative;
ALTER TABLE dbo.staff_supply_balances WITH CHECK ADD CONSTRAINT CK_supply_balance_nonnegative CHECK (
 ((configuration_id IS NOT NULL AND initial_target>0 AND per_guest_quantity>0)
 OR (configuration_id IS NULL AND initial_target=0 AND per_guest_quantity=0 AND initial_issued=0))
 AND initial_issued>=0 AND initial_issued<=initial_target AND additional_issued>=0 AND reserved>=0 AND used>=0 AND returned>=0
 AND initial_issued+additional_issued-used-returned-reserved-reclassified_quantity>=0 AND reclassified_quantity>=0);
ALTER TABLE dbo.stock_batch_entries DROP CONSTRAINT CK_batchentry_source;
ALTER TABLE dbo.stock_batch_entries WITH CHECK ADD CONSTRAINT CK_batchentry_source CHECK (
 (kind=''WAREHOUSE'' AND movement_id IS NOT NULL AND ledger_id IS NULL)
 OR (kind=''STAFF_USE'' AND ledger_id IS NOT NULL AND movement_id IS NULL)
 OR (kind=''STAFF_RECEIPT'' AND quantity>0 AND ledger_id IS NOT NULL AND movement_id IS NULL));
ALTER TABLE dbo.staff_supply_ledger DROP CONSTRAINT CK_supply_ledger_kind;
ALTER TABLE dbo.staff_supply_ledger WITH CHECK ADD CONSTRAINT CK_supply_ledger_kind CHECK (
 quantity>0 AND ((kind IN(''RETURN'',''ADDITIONAL'',''INITIAL'') AND document_line_id IS NOT NULL)
 OR (kind IN(''RESERVE'',''RELEASE'') AND reservation_id IS NOT NULL AND work_id IS NOT NULL)
 OR (kind=''USE'' AND work_id IS NOT NULL)));';
  EXEC sys.sp_executesql N'CREATE OR ALTER TRIGGER dbo.TR_supply_balance_scope ON dbo.staff_supply_balances AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;

 IF EXISTS(SELECT 1 FROM inserted b JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id
 LEFT JOIN dbo.supply_configurations c ON c.configuration_id=b.configuration_id
 JOIN dbo.inventory_items item ON item.item_id=b.item_id JOIN dbo.warehouses w ON w.warehouse_id=b.warehouse_id
 WHERE w.branch_id<>a.branch_id OR item.base_unit_id<>b.unit_id
 OR (b.configuration_id IS NOT NULL AND (a.branch_id<>c.branch_id OR c.supply_group<>''A'' OR c.item_id<>b.item_id OR c.warehouse_id<>b.warehouse_id
 OR c.unit_id<>b.unit_id OR b.initial_target<>c.initial_quantity OR b.per_guest_quantity<>c.per_guest_quantity))
 OR (b.configuration_id IS NULL AND (b.initial_target<>0 OR b.per_guest_quantity<>0 OR b.initial_issued<>0)))
 THROW 51504,''Supply balance snapshot or branch mismatch.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.balance_id=d.balance_id WHERE i.allocation_id<>d.allocation_id
 OR ISNULL(i.configuration_id,-1)<>ISNULL(d.configuration_id,-1) OR i.item_id<>d.item_id OR i.warehouse_id<>d.warehouse_id OR i.unit_id<>d.unit_id
 OR i.initial_target<>d.initial_target OR i.per_guest_quantity<>d.per_guest_quantity OR i.initial_issued<d.initial_issued OR i.additional_issued<d.additional_issued
 OR i.used<d.used OR i.returned<d.returned OR i.reclassified_quantity<>d.reclassified_quantity)
 THROW 51504,''Supply snapshot and cumulative balances are immutable.'',1;
END;';
  EXEC sys.sp_executesql N'CREATE OR ALTER TRIGGER dbo.TR_supply_stock_provenance ON dbo.stock_movements AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted m JOIN dbo.inventory_document_lines l ON l.line_id=m.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 LEFT JOIN dbo.supply_stock_documents sd ON sd.document_id=d.document_id LEFT JOIN dbo.staff_supply_allocations a ON a.allocation_id=sd.allocation_id
 LEFT JOIN dbo.staff_supply_balances b ON b.allocation_id=a.allocation_id AND b.item_id=m.item_id AND b.warehouse_id=m.warehouse_id
 WHERE d.kind IN(''SUPPLY_ISSUE'',''SUPPLY_RETURN'') AND (sd.document_id IS NULL OR b.balance_id IS NULL OR a.status=''CLOSED'' OR a.branch_id<>m.branch_id OR sd.warehouse_id<>m.warehouse_id OR l.unit_id<>b.unit_id OR l.conversion_factor<>1
 OR (d.kind=''SUPPLY_ISSUE'' AND (sd.purpose NOT IN(''INITIAL'',''ADDITIONAL'') OR NOT EXISTS(SELECT 1 FROM dbo.workday_assignments wa WHERE wa.assignment_id=a.assignment_id AND wa.status=''WORKING'') OR (sd.purpose=''INITIAL'' AND (l.actual_qty<>b.initial_target OR b.initial_issued<>0))))
 OR (d.kind=''SUPPLY_RETURN'' AND (sd.purpose<>''RETURN'' OR l.actual_qty<=0 OR l.actual_qty>b.initial_issued+b.additional_issued-b.used-b.returned-b.reserved-b.reclassified_quantity))))
 THROW 51506,''Stock supply movement lacks valid workday, allocation or balance provenance.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.stock_movements original ON original.movement_id=i.reversal_of_movement_id JOIN dbo.inventory_document_lines l ON l.line_id=original.line_id JOIN dbo.supply_stock_documents sd ON sd.document_id=l.document_id)
 THROW 51506,''Supply documents cannot be reversed through a generic stock operation.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.stock_movements original ON original.movement_id=i.reversal_of_movement_id
 JOIN dbo.inventory_document_lines l ON l.line_id=original.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind=''ISSUE'' AND d.receiving_room_id IS NULL)
 THROW 51506,''Employee issuance requires physical receipt and return reconciliation.'',1;
END;';
  EXEC sys.sp_executesql N'CREATE OR ALTER TRIGGER dbo.TR_supply_manual_receipt ON dbo.staff_supply_ledger AFTER INSERT AS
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
END;';
  SET @isV3=1; SET @applied=1; SET @phase=@phase+1;
 END;
 COMMIT TRANSACTION;
 SELECT CASE WHEN @applied=1 THEN 'V3_CONTRACT_APPLIED' ELSE 'V3_CONTRACT_ALREADY_PRESENT' END result;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
