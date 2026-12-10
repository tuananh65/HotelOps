-- Production-derived rehearsal ONLY. Always rolls back; no apply switch.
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
    WHEN @name='inventory_items' AND c.name='base_unit_id'
      THEN N'CASE t.item_id WHEN 212 THEN CAST(227 AS bigint) WHEN 213 THEN CAST(228 AS bigint) WHEN 214 THEN CAST(227 AS bigint) ELSE t.base_unit_id END AS [base_unit_id]'
    WHEN @name IN('inventory_document_lines','supply_configurations','staff_supply_balances','request_workflow_lines') AND c.name='unit_id'
      THEN N'CASE t.item_id WHEN 212 THEN CAST(227 AS bigint) WHEN 213 THEN CAST(228 AS bigint) WHEN 214 THEN CAST(227 AS bigint) ELSE t.unit_id END AS [unit_id]'
    ELSE N't.'+QUOTENAME(c.name) END AS nvarchar(max)),N',') WITHIN GROUP(ORDER BY c.column_id)
  FROM sys.columns c WHERE c.object_id=@obj
   AND NOT(c.system_type_id=189 AND @name IN('inventory_items','inventory_document_lines','supply_configurations','staff_supply_balances','request_workflow_lines'));
  SET @filter=CASE WHEN @name IN('inventory_items','inventory_document_lines','stock_movements','inventory_policies','item_lifecycle_profiles') THEN N' WHERE t.item_id NOT IN(211,215,216)' ELSE N'' END;
  SET @sql=N'UPDATE #proof SET before_hash=HASHBYTES(''SHA2_256'',COALESCE((SELECT '+@cols+N' FROM '+@table+N' t ORDER BY '+@ordering+N' FOR JSON PATH,INCLUDE_NULL_VALUES),N''[]'')),expected_hash=HASHBYTES(''SHA2_256'',COALESCE((SELECT '+@expected+N' FROM '+@table+N' t'+@filter+N' ORDER BY '+@ordering+N' FOR JSON PATH,INCLUDE_NULL_VALUES),N''[]'')) WHERE object_id=@id;';
  EXEC sys.sp_executesql @sql,N'@id int',@obj;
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
  FROM sys.columns c WHERE c.object_id=@obj AND NOT(c.system_type_id=189 AND @name IN('inventory_items','inventory_document_lines','supply_configurations','staff_supply_balances','request_workflow_lines'));
  SET @sql=N'UPDATE #proof SET after_hash=HASHBYTES(''SHA2_256'',COALESCE((SELECT '+@cols+N' FROM '+@table+N' t ORDER BY '+@ordering+N' FOR JSON PATH,INCLUDE_NULL_VALUES),N''[]'')) WHERE object_id=@id;';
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
  ('update staff_supply_balances units',15),('update request_workflow_lines units',2)
 ) expected(action_name,affected) ON c.action_name=expected.action_name WHERE c.affected<>expected.affected)
  THROW 51000,'Unexpected affected row count.',1;
 SELECT COUNT(*) AS tables_matching_expected_content FROM #proof;
 SELECT warehouse_id,item_id,SUM(signed_base_qty) AS stock_after FROM dbo.stock_movements WHERE item_id IN(211,212,213,214,215,216) GROUP BY warehouse_id,item_id ORDER BY warehouse_id,item_id;
 SELECT i.item_id,i.code,u.name AS unit_after FROM dbo.inventory_items i JOIN dbo.reference_values u ON u.reference_id=i.base_unit_id WHERE i.item_id IN(212,213,214);
 SELECT d.document_id,d.kind,d.status,COUNT(l.line_id) AS lines_after FROM dbo.inventory_documents d LEFT JOIN dbo.inventory_document_lines l ON l.document_id=d.document_id WHERE d.document_id IN(243,244,447,448,465) GROUP BY d.document_id,d.kind,d.status ORDER BY d.document_id;
 PRINT 'Structural checks passed. Document 448 remains COUNTED and empty inside rehearsal; business decision pending.';
 ROLLBACK TRANSACTION;
 PRINT 'ROLLED BACK. No cleanup committed, including on the rehearsal copy.';
END TRY
BEGIN CATCH
 IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT 'inventory_items' AS table_name,COUNT_BIG(*) AS restored_target_rows FROM dbo.inventory_items WHERE item_id IN(211,215,216)
UNION ALL SELECT 'inventory_document_lines',COUNT_BIG(*) FROM dbo.inventory_document_lines WHERE item_id IN(211,215,216)
UNION ALL SELECT 'stock_movements',COUNT_BIG(*) FROM dbo.stock_movements WHERE item_id IN(211,215,216);
SELECT name,is_disabled FROM sys.triggers WHERE is_ms_shipped=0 AND is_disabled=1;
