-- Isolated clone only: commit approved cleanup and administrative cancellation. Never run on Production.
-- Input backup already verified and restored as HotelOpsCatalogRehearsal_5E2D23BF.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
IF DB_NAME() <> N'HotelOpsCatalogRehearsal_5E2D23BF'
 THROW 51000,'Rehearsal database only. Production is prohibited.',1;
IF @@TRANCOUNT<>0 THROW 51000,'An existing transaction is not permitted.',1;
IF NOT EXISTS(SELECT 1 FROM sys.databases WHERE database_id=DB_ID() AND user_access_desc='RESTRICTED_USER')
 THROW 51000,'Rehearsal must remain restricted.',1;
RESTORE VERIFYONLY FROM DISK=N'/var/opt/mssql/data/HotelOpsCatalogRehearsal_5E2D23BF_before_apply_9C1A1134516C4DE58A974DD91EF23C2C.bak' WITH CHECKSUM,STOP_ON_ERROR;
DECLARE @operation uniqueidentifier=NEWID(),@now datetime2(7)=SYSUTCDATETIME(),@actor bigint,@branch bigint,@revision int;
DECLARE @reason nvarchar(4000)=N'Hủy phiếu kiểm kê rỗng sau khi xóa cứng vật tư thử nghiệm 211, 215, 216 theo yêu cầu của người dùng. Ngoại lệ bảo trì qua AWS SSM, do người dùng chỉ định tài khoản KhoiTM1; không phải thao tác hủy qua giao diện. Chỉ diễn tập trên bản sao Production.';
DECLARE @beforeJson nvarchar(max),@afterJson nvarchar(max),@snapshot nvarchar(max);
CREATE TABLE #new_event(id bigint PRIMARY KEY);
CREATE TABLE #new_audit(id bigint PRIMARY KEY);

CREATE TABLE #proof(object_id int PRIMARY KEY,table_name nvarchar(517),before_hash varbinary(32),expected_hash varbinary(32),after_hash varbinary(32));
CREATE TABLE #changes(action_name varchar(60),affected int);
CREATE TABLE #toggle(name sysname PRIMARY KEY,table_name sysname);
INSERT #toggle VALUES
 ('TR_stock_movements_immutable','stock_movements'),
 ('TR_inventory_lines_posted','inventory_document_lines'),
 ('TR_supply_configuration_immutable','supply_configurations'),
 ('TR_supply_balance_scope','staff_supply_balances'),
 ('TR_request_lines_provenance','request_workflow_lines');
SELECT object_id,is_disabled INTO #trigger_state FROM sys.triggers WHERE is_ms_shipped=0;
SELECT object_id,is_disabled,is_not_trusted INTO #fk_state FROM sys.foreign_keys;
SELECT object_id,is_disabled,is_not_trusted INTO #ck_state FROM sys.check_constraints;
DECLARE @obj int,@table nvarchar(517),@name sysname,@cols nvarchar(max),@expected nvarchar(max),@ordering nvarchar(max),@filter nvarchar(max),@sql nvarchar(max),@trigger sysname;

BEGIN TRY
 BEGIN TRANSACTION;
 -- Lock the isolated copy, including tables whose content must be preserved.
 DECLARE tables_cursor CURSOR LOCAL FAST_FORWARD FOR
 SELECT object_id,QUOTENAME(SCHEMA_NAME(schema_id))+N'.'+QUOTENAME(name),name
 FROM sys.tables WHERE is_ms_shipped=0 ORDER BY object_id;
 OPEN tables_cursor;
 FETCH NEXT FROM tables_cursor INTO @obj,@table,@name;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @sql=N'DECLARE @n bigint; SELECT @n=COUNT_BIG(*) FROM '+@table+N' WITH(TABLOCKX,HOLDLOCK);';
  EXEC sys.sp_executesql @sql;
  INSERT #proof(object_id,table_name) VALUES(@obj,@table);
  FETCH NEXT FROM tables_cursor INTO @obj,@table,@name;
 END;
 CLOSE tables_cursor;

 IF (SELECT COUNT(*) FROM #proof)<>57 THROW 51000,'Expected 57 user tables.',1;
 IF (SELECT COUNT(*) FROM dbo.users WHERE username=N'KhoiTM1' AND user_id=425 AND account_status='ACTIVE' AND employment_status='ACTIVE' AND deleted_at IS NULL)<>1
  THROW 51000,'Approved audit actor is unavailable.',1;
 SET @actor=425;
 SELECT @branch=branch_id FROM dbo.inventory_documents WHERE document_id=448 AND kind='STOCKTAKE' AND status='COUNTED' AND posted_at IS NULL AND closed_at IS NULL;
 IF @branch IS NULL THROW 51000,'Document448 is not at approved baseline.',1;
 IF EXISTS(SELECT 1 FROM dbo.inventory_documents WHERE source_document_id=448)
  THROW 51000,'Document448 has a dependent document.',1;
 IF (SELECT COUNT(*) FROM dbo.document_events)<>64 OR (SELECT COUNT(*) FROM dbo.audit_logs)<>1223 OR (SELECT COUNT(*) FROM dbo.notifications)<>297
  THROW 51000,'History baseline has changed.',1;
 SELECT @revision=MAX(revision_no)+1 FROM dbo.document_events WHERE document_id=448;
 IF @revision<>5 OR @revision IS NULL THROW 51000,'Unexpected document revision.',1;
 IF EXISTS(SELECT 1 FROM dbo.document_events WHERE operation_key=@operation) OR EXISTS(SELECT 1 FROM dbo.audit_logs WHERE operation_key=@operation)
  THROW 51000,'Operation key already used.',1;
 SET @beforeJson=(SELECT N'AWS SSM administrative exception; isolated rehearsal only' AS maintenanceContext,N'KhoiTM1' AS approvedAccount,d.document_id AS documentId,d.status,d.closed_at AS closedAt,d.reason AS originalReason FROM dbo.inventory_documents d WHERE document_id=448 FOR JSON PATH,INCLUDE_NULL_VALUES,WITHOUT_ARRAY_WRAPPER);

 IF (SELECT COUNT(*) FROM dbo.inventory_items WHERE (item_id=211 AND code='DEMO-ITEM-1') OR (item_id=215 AND code='DEMO-ITEM-5') OR (item_id=216 AND code='DEMO-ITEM-6'))<>3
  THROW 51000,'Deletion identities changed.',1;
 IF (SELECT COUNT(*) FROM dbo.inventory_items WHERE (item_id=212 AND code='DEMO-ITEM-2' AND base_unit_id=211) OR (item_id=213 AND code='DEMO-ITEM-3' AND base_unit_id=211) OR (item_id=214 AND code='DEMO-ITEM-4' AND base_unit_id=211))<>3
  THROW 51000,'Retained item identities or units changed.',1;
 IF (SELECT COUNT(*) FROM dbo.reference_values WHERE kind='UOM' AND is_active=1 AND base_unit_id IS NULL AND conversion_factor IS NULL AND ((reference_id=227 AND code='P0-BOTTLE') OR (reference_id=228 AND code='P0-EACH')))<>2
  THROW 51000,'Target units changed.',1;
 IF (SELECT COUNT(*) FROM dbo.inventory_document_lines WHERE item_id IN(211,215,216))<>10
 OR (SELECT COUNT(*) FROM dbo.inventory_document_lines WHERE (item_id=211 AND line_id IN(247,258,2631,2632)) OR (item_id=215 AND line_id IN(251,262,2687)) OR (item_id=216 AND line_id IN(252,263,2688)))<>10
  THROW 51000,'Target line identities changed.',1;
 IF (SELECT COUNT(*) FROM dbo.stock_movements WHERE item_id IN(211,215,216))<>6
 OR (SELECT COUNT(*) FROM dbo.stock_movements WHERE (item_id=211 AND movement_id IN(66,77)) OR (item_id=215 AND movement_id IN(70,81)) OR (item_id=216 AND movement_id IN(71,82)))<>6
  THROW 51000,'Target movement identities changed.',1;
 IF EXISTS(SELECT 1 FROM dbo.inventory_document_lines WHERE item_id IN(212,213,214) AND (unit_id<>211 OR conversion_factor<>1))
  THROW 51000,'Unexpected conversion; quantity conversion is prohibited.',1;
 IF (SELECT COUNT(*) FROM dbo.inventory_policies WHERE item_id IN(211,215,216))<>3
 OR (SELECT COUNT(*) FROM dbo.inventory_policies WHERE (item_id=211 AND inventory_policy_id=1) OR (item_id=215 AND inventory_policy_id=5) OR (item_id=216 AND inventory_policy_id=6))<>3
 OR (SELECT COUNT(*) FROM dbo.item_lifecycle_profiles WHERE item_id IN(211,215,216))<>6
 OR (SELECT COUNT(*) FROM dbo.inventory_document_lines WHERE item_id IN(212,213,214))<>40
 OR (SELECT COUNT(*) FROM dbo.supply_configurations WHERE item_id IN(212,213,214) AND unit_id=211)<>6
 OR (SELECT COUNT(*) FROM dbo.staff_supply_balances WHERE item_id IN(212,213,214) AND unit_id=211)<>15
 OR (SELECT COUNT(*) FROM dbo.request_workflow_lines WHERE item_id IN(212,213,214) AND unit_id=211)<>2
  THROW 51000,'Baseline row counts changed; stop and review.',1;
 IF (SELECT COUNT(*) FROM sys.triggers t JOIN #toggle x ON x.name=t.name AND OBJECT_NAME(t.parent_id)=x.table_name WHERE t.is_disabled=0)<>5
  THROW 51000,'Expected trigger definitions/state missing.',1;

 -- Expected complete table content: only approved deletes and unit links differ.
 -- Preserve every other value, including audit/events/notifications/document headers.
 OPEN tables_cursor;
 FETCH NEXT FROM tables_cursor INTO @obj,@table,@name;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SELECT @ordering=STRING_AGG(CAST(N't.'+QUOTENAME(c.name) AS nvarchar(max)),N',') WITHIN GROUP(ORDER BY ic.key_ordinal)
  FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id
  JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
  WHERE i.object_id=@obj AND i.is_primary_key=1 AND ic.key_ordinal>0;
  IF @ordering IS NULL THROW 51000,'A user table has no primary key; exact comparison requires review.',1;
  SELECT @cols=STRING_AGG(CAST(N't.'+QUOTENAME(c.name) AS nvarchar(max)),N',') WITHIN GROUP(ORDER BY c.column_id),
   @expected=STRING_AGG(CAST(CASE
    WHEN @name='inventory_documents' AND c.name='status'
      THEN N'CASE WHEN t.document_id=448 THEN CAST(''CANCELLED'' AS varchar(30)) ELSE t.status END AS [status]'
    WHEN @name='inventory_documents' AND c.name='closed_at'
      THEN N'CASE WHEN t.document_id=448 THEN @now ELSE t.closed_at END AS [closed_at]'
    WHEN @name='inventory_items' AND c.name='base_unit_id'
      THEN N'CASE t.item_id WHEN 212 THEN CAST(227 AS bigint) WHEN 213 THEN CAST(228 AS bigint) WHEN 214 THEN CAST(227 AS bigint) ELSE t.base_unit_id END AS [base_unit_id]'
    WHEN @name IN('inventory_document_lines','supply_configurations','staff_supply_balances','request_workflow_lines') AND c.name='unit_id'
      THEN N'CASE t.item_id WHEN 212 THEN CAST(227 AS bigint) WHEN 213 THEN CAST(228 AS bigint) WHEN 214 THEN CAST(227 AS bigint) ELSE t.unit_id END AS [unit_id]'
    ELSE N't.'+QUOTENAME(c.name) END AS nvarchar(max)),N',') WITHIN GROUP(ORDER BY c.column_id)
  FROM sys.columns c WHERE c.object_id=@obj
   AND NOT(c.system_type_id=189 AND @name IN('inventory_documents','inventory_items','inventory_document_lines','supply_configurations','staff_supply_balances','request_workflow_lines'));
  SET @filter=CASE WHEN @name IN('inventory_items','inventory_document_lines','stock_movements','inventory_policies','item_lifecycle_profiles') THEN N' WHERE t.item_id NOT IN(211,215,216)' ELSE N'' END;
  SET @sql=N'UPDATE #proof SET before_hash=HASHBYTES(''SHA2_256'',COALESCE((SELECT '+@cols+N' FROM '+@table+N' t ORDER BY '+@ordering+N' FOR JSON PATH,INCLUDE_NULL_VALUES),N''[]'')),expected_hash=HASHBYTES(''SHA2_256'',COALESCE((SELECT '+@expected+N' FROM '+@table+N' t'+@filter+N' ORDER BY '+@ordering+N' FOR JSON PATH,INCLUDE_NULL_VALUES),N''[]'')) WHERE object_id=@id;';
  EXEC sys.sp_executesql @sql,N'@id int,@now datetime2(7)',@obj,@now;
  FETCH NEXT FROM tables_cursor INTO @obj,@table,@name;
 END;
 CLOSE tables_cursor;

 DECLARE triggers_cursor CURSOR LOCAL FAST_FORWARD FOR SELECT name,table_name FROM #toggle;
 OPEN triggers_cursor;
 FETCH NEXT FROM triggers_cursor INTO @trigger,@name;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @sql=N'DISABLE TRIGGER dbo.'+QUOTENAME(@trigger)+N' ON dbo.'+QUOTENAME(@name);
  EXEC sys.sp_executesql @sql;
  FETCH NEXT FROM triggers_cursor INTO @trigger,@name;
 END;
 CLOSE triggers_cursor;

 DELETE FROM dbo.stock_movements WHERE item_id IN(211,215,216);
 INSERT #changes VALUES('delete stock_movements',@@ROWCOUNT);
 DELETE FROM dbo.inventory_document_lines WHERE item_id IN(211,215,216);
 INSERT #changes VALUES('delete inventory_document_lines',@@ROWCOUNT);
 DELETE FROM dbo.inventory_policies WHERE item_id IN(211,215,216);
 INSERT #changes VALUES('delete inventory_policies',@@ROWCOUNT);
 DELETE FROM dbo.item_lifecycle_profiles WHERE item_id IN(211,215,216);
 INSERT #changes VALUES('delete item_lifecycle_profiles',@@ROWCOUNT);
 DELETE FROM dbo.inventory_items WHERE item_id IN(211,215,216);
 INSERT #changes VALUES('delete inventory_items',@@ROWCOUNT);
 UPDATE dbo.inventory_items SET base_unit_id=CASE item_id WHEN 213 THEN 228 ELSE 227 END WHERE item_id IN(212,213,214);
 INSERT #changes VALUES('update inventory_items units',@@ROWCOUNT);
 UPDATE dbo.inventory_document_lines SET unit_id=CASE item_id WHEN 213 THEN 228 ELSE 227 END WHERE item_id IN(212,213,214);
 INSERT #changes VALUES('update inventory_document_lines units',@@ROWCOUNT);
 UPDATE dbo.supply_configurations SET unit_id=CASE item_id WHEN 213 THEN 228 ELSE 227 END WHERE item_id IN(212,213,214);
 INSERT #changes VALUES('update supply_configurations units',@@ROWCOUNT);
 UPDATE dbo.staff_supply_balances SET unit_id=CASE item_id WHEN 213 THEN 228 ELSE 227 END WHERE item_id IN(212,213,214);
 INSERT #changes VALUES('update staff_supply_balances units',@@ROWCOUNT);
 UPDATE dbo.request_workflow_lines SET unit_id=CASE item_id WHEN 213 THEN 228 ELSE 227 END WHERE item_id IN(212,213,214);
 INSERT #changes VALUES('update request_workflow_lines units',@@ROWCOUNT);

 OPEN triggers_cursor;
 FETCH NEXT FROM triggers_cursor INTO @trigger,@name;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @sql=N'ENABLE TRIGGER dbo.'+QUOTENAME(@trigger)+N' ON dbo.'+QUOTENAME(@name);
  EXEC sys.sp_executesql @sql;
  FETCH NEXT FROM triggers_cursor INTO @trigger,@name;
 END;
 CLOSE triggers_cursor; DEALLOCATE triggers_cursor;

 -- Keep all historical records and append the cancellation using one operation key.
 UPDATE dbo.inventory_documents SET status='CANCELLED',closed_at=@now WHERE document_id=448 AND status='COUNTED' AND posted_at IS NULL;
 IF @@ROWCOUNT<>1 THROW 51000,'Cancellation did not affect exactly one document.',1;
 INSERT #changes VALUES('cancel document448',1);
 SET @afterJson=(SELECT N'AWS SSM administrative exception; isolated rehearsal only' AS maintenanceContext,N'KhoiTM1' AS approvedAccount,@reason AS cancellationReason,d.document_id AS documentId,d.status,d.closed_at AS closedAt,d.reason AS originalReason FROM dbo.inventory_documents d WHERE document_id=448 FOR JSON PATH,INCLUDE_NULL_VALUES,WITHOUT_ARRAY_WRAPPER);
 SET @snapshot=(SELECT d.document_id AS documentId,d.branch_id AS branchId,d.document_no AS documentNo,d.kind,d.status,d.closed_at AS closedAt,@reason AS maintenanceReason FROM dbo.inventory_documents d WHERE document_id=448 FOR JSON PATH,INCLUDE_NULL_VALUES,WITHOUT_ARRAY_WRAPPER);
 INSERT dbo.document_events(branch_id,document_id,line_id,event_type,revision_no,actor_user_id,operation_key,quantity_snapshot,reason,snapshot_json,occurred_at)
 OUTPUT inserted.document_event_id INTO #new_event(id)
 VALUES(@branch,448,NULL,'CANCEL',@revision,@actor,@operation,NULL,@reason,@snapshot,@now);
 INSERT #changes VALUES('append document_event',@@ROWCOUNT);
 INSERT dbo.audit_logs(branch_id,actor_user_id,operation_key,entity_type,entity_key,action,before_json,after_json,occurred_at)
 OUTPUT inserted.audit_id INTO #new_audit(id)
 VALUES(@branch,@actor,@operation,'InventoryDocument',N'448','CANCEL',@beforeJson,@afterJson,@now);
 INSERT #changes VALUES('append audit_log',@@ROWCOUNT);
 IF (SELECT COUNT(*) FROM #new_event)<>1 OR (SELECT COUNT(*) FROM #new_audit)<>1
 OR (SELECT COUNT(*) FROM dbo.document_events)<>65 OR (SELECT COUNT(*) FROM dbo.audit_logs)<>1224 OR (SELECT COUNT(*) FROM dbo.notifications)<>297
  THROW 51000,'Unexpected appended history counts.',1;
 IF NOT EXISTS(SELECT 1 FROM dbo.document_events e JOIN #new_event n ON n.id=e.document_event_id WHERE e.branch_id=@branch AND e.document_id=448 AND e.line_id IS NULL AND e.event_type='CANCEL' AND e.revision_no=5 AND e.actor_user_id=@actor AND e.operation_key=@operation AND e.quantity_snapshot IS NULL AND e.reason=@reason AND e.snapshot_json=@snapshot AND e.occurred_at=@now)
 OR NOT EXISTS(SELECT 1 FROM dbo.audit_logs a JOIN #new_audit n ON n.id=a.audit_id WHERE a.branch_id=@branch AND a.actor_user_id=@actor AND a.operation_key=@operation AND a.entity_type='InventoryDocument' AND a.entity_key=N'448' AND a.action='CANCEL' AND a.before_json=@beforeJson AND a.after_json=@afterJson AND a.occurred_at=@now)
  THROW 51000,'Appended history content mismatch.',1;
 IF EXISTS(SELECT object_id,is_disabled FROM sys.triggers WHERE is_ms_shipped=0 EXCEPT SELECT * FROM #trigger_state)
 OR EXISTS(SELECT * FROM #trigger_state EXCEPT SELECT object_id,is_disabled FROM sys.triggers WHERE is_ms_shipped=0)
 OR EXISTS(SELECT object_id,is_disabled,is_not_trusted FROM sys.foreign_keys EXCEPT SELECT * FROM #fk_state)
 OR EXISTS(SELECT * FROM #fk_state EXCEPT SELECT object_id,is_disabled,is_not_trusted FROM sys.foreign_keys)
 OR EXISTS(SELECT object_id,is_disabled,is_not_trusted FROM sys.check_constraints EXCEPT SELECT * FROM #ck_state)
 OR EXISTS(SELECT * FROM #ck_state EXCEPT SELECT object_id,is_disabled,is_not_trusted FROM sys.check_constraints)
  THROW 51000,'Protection states differ.',1;

 OPEN tables_cursor;
 FETCH NEXT FROM tables_cursor INTO @obj,@table,@name;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SELECT @ordering=STRING_AGG(CAST(N't.'+QUOTENAME(c.name) AS nvarchar(max)),N',') WITHIN GROUP(ORDER BY ic.key_ordinal)
  FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
  WHERE i.object_id=@obj AND i.is_primary_key=1 AND ic.key_ordinal>0;
  SELECT @cols=STRING_AGG(CAST(N't.'+QUOTENAME(c.name) AS nvarchar(max)),N',') WITHIN GROUP(ORDER BY c.column_id)
  FROM sys.columns c WHERE c.object_id=@obj AND NOT(c.system_type_id=189 AND @name IN('inventory_documents','inventory_items','inventory_document_lines','supply_configurations','staff_supply_balances','request_workflow_lines'));
  SET @filter=CASE WHEN @name='document_events' THEN N' WHERE NOT EXISTS(SELECT 1 FROM #new_event n WHERE n.id=t.document_event_id)' WHEN @name='audit_logs' THEN N' WHERE NOT EXISTS(SELECT 1 FROM #new_audit n WHERE n.id=t.audit_id)' ELSE N'' END;
  SET @sql=N'UPDATE #proof SET after_hash=HASHBYTES(''SHA2_256'',COALESCE((SELECT '+@cols+N' FROM '+@table+N' t'+@filter+N' ORDER BY '+@ordering+N' FOR JSON PATH,INCLUDE_NULL_VALUES),N''[]'')) WHERE object_id=@id;';
  EXEC sys.sp_executesql @sql,N'@id int',@obj;
  FETCH NEXT FROM tables_cursor INTO @obj,@table,@name;
 END;
 CLOSE tables_cursor; DEALLOCATE tables_cursor;
 IF EXISTS(SELECT 1 FROM #proof WHERE after_hash IS NULL OR expected_hash IS NULL OR after_hash<>expected_hash)
 BEGIN
  SELECT table_name FROM #proof WHERE after_hash IS NULL OR expected_hash IS NULL OR after_hash<>expected_hash;
  THROW 51000,'Unexpected data changes detected.',1;
 END;
 CREATE TABLE #violations([Table] nvarchar(512),[Constraint] nvarchar(512),[Where] nvarchar(max));
 INSERT #violations EXEC(N'DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS, ALL_ERRORMSGS, NO_INFOMSGS');
 IF EXISTS(SELECT 1 FROM #violations)
 BEGIN SELECT * FROM #violations; THROW 51000,'Constraint violations detected.',1; END;
 SELECT * FROM #changes;
 IF EXISTS(SELECT 1 FROM #changes c JOIN (VALUES
  ('delete stock_movements',6),('delete inventory_document_lines',10),
  ('delete inventory_policies',3),('delete item_lifecycle_profiles',6),
  ('delete inventory_items',3),('update inventory_items units',3),
  ('update inventory_document_lines units',40),('update supply_configurations units',6),
  ('update staff_supply_balances units',15),('update request_workflow_lines units',2),
  ('cancel document448',1),('append document_event',1),('append audit_log',1)
 ) expected(action_name,affected) ON c.action_name=expected.action_name WHERE c.affected<>expected.affected)
  THROW 51000,'Unexpected affected row count.',1;
 SELECT COUNT(*) AS tables_matching_expected_content FROM #proof;
 SELECT warehouse_id,item_id,SUM(signed_base_qty) AS stock_after FROM dbo.stock_movements WHERE item_id IN(211,212,213,214,215,216) GROUP BY warehouse_id,item_id ORDER BY warehouse_id,item_id;
 SELECT i.item_id,i.code,u.name AS unit_after FROM dbo.inventory_items i JOIN dbo.reference_values u ON u.reference_id=i.base_unit_id WHERE i.item_id IN(212,213,214);
 SELECT d.document_id,d.kind,d.status,COUNT(l.line_id) AS lines_after FROM dbo.inventory_documents d LEFT JOIN dbo.inventory_document_lines l ON l.document_id=d.document_id WHERE d.document_id IN(243,244,447,448,465) GROUP BY d.document_id,d.kind,d.status ORDER BY d.document_id;
 SELECT @operation AS operation_key,@actor AS audit_actor,@revision AS revision;
 COMMIT TRANSACTION;
 PRINT 'CLONE COMMITTED. Production was not targeted. Post-commit integrity and application checks are still required.';
END TRY
BEGIN CATCH
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT 'inventory_items' AS table_name,COUNT_BIG(*) AS remaining_target_rows FROM dbo.inventory_items WHERE item_id IN(211,215,216)
UNION ALL SELECT 'inventory_document_lines',COUNT_BIG(*) FROM dbo.inventory_document_lines WHERE item_id IN(211,215,216)
UNION ALL SELECT 'stock_movements',COUNT_BIG(*) FROM dbo.stock_movements WHERE item_id IN(211,215,216);
SELECT name,is_disabled FROM sys.triggers WHERE is_ms_shipped=0 AND is_disabled=1;
PRINT '=== POST-COMMIT CHECKDB ON CLONE ===';
DBCC CHECKDB ([HotelOpsCatalogRehearsal_5E2D23BF]) WITH ALL_ERRORMSGS;
PRINT '=== POST-COMMIT CONSTRAINTS ON CLONE ===';
DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS,ALL_ERRORMSGS;
PRINT '=== HISTORY TOTALS ===';
SELECT (SELECT COUNT_BIG(*) FROM dbo.document_events) AS document_events_total,(SELECT COUNT_BIG(*) FROM dbo.audit_logs) AS audit_logs_total,(SELECT COUNT_BIG(*) FROM dbo.notifications) AS notifications_total;
SELECT document_event_id,event_type,revision_no,actor_user_id,reason,operation_key FROM dbo.document_events WHERE document_id=448 ORDER BY revision_no;
