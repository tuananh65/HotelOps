-- sqlcmd -d <database> -v ExpectedDatabase=<database> ApplyChanges=0 -i inventory-catalog-cleanup.sql -b -f 65001
-- ApplyChanges=0 rehearses and rolls back; 1 commits. Each run creates and verifies a full copy-only backup.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
IF DB_NAME() <> N'$(ExpectedDatabase)' OR DB_NAME() NOT LIKE N'HotelOpsCompact%'
 THROW 51000, 'Wrong database.', 1;
IF $(ApplyChanges) NOT IN (0,1) THROW 51000, 'Invalid apply mode.', 1;

DECLARE @backup nvarchar(4000)=CAST(SERVERPROPERTY('InstanceDefaultBackupPath') AS nvarchar(4000));
IF NULLIF(@backup,N'') IS NULL THROW 51000, 'SQL Server backup directory is unavailable.', 1;
IF RIGHT(@backup,1) NOT IN (N'/',N'\') SET @backup+=CASE WHEN LEFT(@backup,1)=N'/' THEN N'/' ELSE N'\' END;
SET @backup+=DB_NAME()+N'_before_inventory_cleanup_'+REPLACE(CONVERT(nvarchar(36),NEWID()),N'-',N'')+N'.bak';
BACKUP DATABASE [$(ExpectedDatabase)] TO DISK=@backup WITH COPY_ONLY,CHECKSUM;
RESTORE VERIFYONLY FROM DISK=@backup WITH CHECKSUM;
SELECT @backup AS verified_backup;

BEGIN TRY
 BEGIN TRANSACTION;
 CREATE TABLE #remove(item_id bigint PRIMARY KEY);
 CREATE TABLE #units(item_id bigint PRIMARY KEY,old_unit bigint,new_unit bigint);
 DECLARE @lock bigint;
 SELECT @lock=COUNT_BIG(*) FROM dbo.inventory_items WITH(TABLOCKX,HOLDLOCK);
 SELECT @lock=COUNT_BIG(*) FROM dbo.reference_values WITH(TABLOCKX,HOLDLOCK);
 INSERT #remove SELECT item_id FROM dbo.inventory_items WHERE
  (code='DEMO-ITEM-1' AND name=N'Xà phòng') OR
  (code='DEMO-ITEM-5' AND name=N'Găng tay') OR
  (code='DEMO-ITEM-6' AND name=N'Dung dịch vệ sinh');
 IF EXISTS(SELECT 1 FROM dbo.inventory_items WHERE name IN(N'Xà phòng',N'Găng tay',N'Dung dịch vệ sinh')
  AND item_id NOT IN(SELECT item_id FROM #remove)) THROW 51000,'Ambiguous deletion targets.',1;
 INSERT #units
 SELECT i.item_id,i.base_unit_id,u.reference_id
 FROM dbo.inventory_items i
 JOIN (VALUES('DEMO-ITEM-2',N'Dầu gội','P0-BOTTLE',N'Chai'),
             ('DEMO-ITEM-3',N'Khăn tắm','P0-EACH',N'Cái'),
             ('DEMO-ITEM-4',N'Nước uống','P0-BOTTLE',N'Chai')) target(code,name,uom_code,uom_name)
 ON i.code=target.code AND i.name=target.name
 JOIN dbo.reference_values u ON u.kind='UOM' AND u.code=target.uom_code AND u.name=target.uom_name
  AND u.is_active=1 AND u.base_unit_id IS NULL;
 IF (SELECT COUNT(*) FROM #units)<>3 THROW 51000,'Missing or ambiguous items/units.',1;
 IF EXISTS(SELECT 1 FROM #units m JOIN dbo.reference_values u ON u.reference_id=m.old_unit
  WHERE m.old_unit<>m.new_unit AND (u.kind<>'UOM' OR u.code<>'DEMO-EA' OR u.name<>N'Cái / chai' OR u.base_unit_id IS NOT NULL))
  THROW 51000,'Unexpected existing base unit.',1;

 -- Every item-bearing table must be clear for hard deletion, except the item's own configuration.
 DECLARE @table sysname,@sql nvarchar(max);
 DECLARE item_tables CURSOR LOCAL FAST_FORWARD FOR
 SELECT t.name FROM sys.tables t JOIN sys.columns c ON c.object_id=t.object_id
 WHERE SCHEMA_NAME(t.schema_id)='dbo' AND c.name='item_id';
 OPEN item_tables; FETCH NEXT FROM item_tables INTO @table;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @sql=N'DECLARE @n bigint; SELECT @n=COUNT_BIG(*) FROM dbo.'+QUOTENAME(@table)+N' WITH(TABLOCKX,HOLDLOCK);';
  IF @table NOT IN('inventory_items','inventory_policies','item_lifecycle_profiles')
   SET @sql+=N'IF EXISTS(SELECT 1 FROM dbo.'+QUOTENAME(@table)+N' t JOIN #remove r ON r.item_id=t.item_id) THROW 51000,''Deletion target has business history; review required.'',1;';
  EXEC sp_executesql @sql;
  FETCH NEXT FROM item_tables INTO @table;
 END;
 CLOSE item_tables; DEALLOCATE item_tables;
 IF EXISTS(SELECT 1 FROM dbo.inventory_document_lines l JOIN #units m ON m.item_id=l.item_id
  WHERE l.unit_id NOT IN(m.old_unit,m.new_unit) OR l.conversion_factor<>1)
  THROW 51000,'Non-unit conversion requires separate review.',1;
 IF EXISTS(SELECT 1 FROM dbo.supply_configurations l JOIN #units m ON m.item_id=l.item_id WHERE l.unit_id NOT IN(m.old_unit,m.new_unit))
 OR EXISTS(SELECT 1 FROM dbo.staff_supply_balances l JOIN #units m ON m.item_id=l.item_id WHERE l.unit_id NOT IN(m.old_unit,m.new_unit))
 OR EXISTS(SELECT 1 FROM dbo.request_workflow_lines l JOIN #units m ON m.item_id=l.item_id WHERE l.unit_id NOT IN(m.old_unit,m.new_unit))
  THROW 51000,'Unexpected snapshot unit.',1;

 -- Verify all non-unit fields in affected tables are preserved, including quantities and provenance.
 CREATE TABLE #invariants(table_name sysname PRIMARY KEY,columns_sql nvarchar(max),before_rows bigint,before_checksum int);
 INSERT #invariants(table_name,columns_sql)
 SELECT t.name,STRING_AGG(CAST(QUOTENAME(c.name) AS nvarchar(max)),N',') WITHIN GROUP(ORDER BY c.column_id)
 FROM sys.tables t JOIN sys.columns c ON c.object_id=t.object_id
 WHERE t.name IN('inventory_document_lines','supply_configurations','staff_supply_balances','request_workflow_lines',
  'stock_movements','stock_batches','reusable_positions','reusable_movements')
 AND c.name NOT IN('unit_id','row_version') GROUP BY t.name;
 DECLARE @columns nvarchar(max);
 DECLARE snapshots CURSOR LOCAL FAST_FORWARD FOR SELECT table_name,columns_sql FROM #invariants;
 OPEN snapshots; FETCH NEXT FROM snapshots INTO @table,@columns;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @sql=N'UPDATE #invariants SET before_rows=(SELECT COUNT_BIG(*) FROM dbo.'+QUOTENAME(@table)+N'),before_checksum=(SELECT CHECKSUM_AGG(BINARY_CHECKSUM('+@columns+N')) FROM dbo.'+QUOTENAME(@table)+N') WHERE table_name=@name;';
  EXEC sp_executesql @sql,N'@name sysname',@table;
  FETCH NEXT FROM snapshots INTO @table,@columns;
 END;
 CLOSE snapshots;

 CREATE TABLE #triggers(name sysname,table_name sysname);
 INSERT #triggers VALUES('TR_inventory_lines_posted','inventory_document_lines'),
 ('TR_material_approved_lines','inventory_document_lines'),('TR_supply_configuration_immutable','supply_configurations'),
 ('TR_supply_balance_scope','staff_supply_balances'),('TR_request_lines_provenance','request_workflow_lines');
 IF (SELECT COUNT(*) FROM sys.triggers t JOIN #triggers x ON x.name=t.name AND OBJECT_NAME(t.parent_id)=x.table_name WHERE t.is_disabled=0)<>5
  THROW 51000,'Expected enabled protection triggers are missing.',1;
 DECLARE @trigger sysname;
 DECLARE protections CURSOR LOCAL FAST_FORWARD FOR SELECT name,table_name FROM #triggers;
 OPEN protections; FETCH NEXT FROM protections INTO @trigger,@table;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @sql=N'DISABLE TRIGGER dbo.'+QUOTENAME(@trigger)+N' ON dbo.'+QUOTENAME(@table); EXEC sp_executesql @sql;
  FETCH NEXT FROM protections INTO @trigger,@table;
 END;
 CLOSE protections;

 DELETE p FROM dbo.inventory_policies p JOIN #remove r ON r.item_id=p.item_id;
 SELECT 'deleted_policies' action,@@ROWCOUNT affected;
 DELETE p FROM dbo.item_lifecycle_profiles p JOIN #remove r ON r.item_id=p.item_id;
 SELECT 'deleted_lifecycle_profiles' action,@@ROWCOUNT affected;
 DELETE i FROM dbo.inventory_items i JOIN #remove r ON r.item_id=i.item_id;
 SELECT 'deleted_items' action,@@ROWCOUNT affected;
 UPDATE i SET base_unit_id=m.new_unit FROM dbo.inventory_items i JOIN #units m ON m.item_id=i.item_id WHERE i.base_unit_id<>m.new_unit;
 SELECT 'updated_items' action,@@ROWCOUNT affected;
 UPDATE l SET unit_id=m.new_unit FROM dbo.inventory_document_lines l JOIN #units m ON m.item_id=l.item_id WHERE l.unit_id<>m.new_unit;
 SELECT 'updated_document_lines' action,@@ROWCOUNT affected;
 UPDATE l SET unit_id=m.new_unit FROM dbo.supply_configurations l JOIN #units m ON m.item_id=l.item_id WHERE l.unit_id<>m.new_unit;
 SELECT 'updated_supply_configurations' action,@@ROWCOUNT affected;
 UPDATE l SET unit_id=m.new_unit FROM dbo.staff_supply_balances l JOIN #units m ON m.item_id=l.item_id WHERE l.unit_id<>m.new_unit;
 SELECT 'updated_staff_balances' action,@@ROWCOUNT affected;
 UPDATE l SET unit_id=m.new_unit FROM dbo.request_workflow_lines l JOIN #units m ON m.item_id=l.item_id WHERE l.unit_id<>m.new_unit;
 SELECT 'updated_request_lines' action,@@ROWCOUNT affected;

 OPEN protections; FETCH NEXT FROM protections INTO @trigger,@table;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @sql=N'ENABLE TRIGGER dbo.'+QUOTENAME(@trigger)+N' ON dbo.'+QUOTENAME(@table); EXEC sp_executesql @sql;
  FETCH NEXT FROM protections INTO @trigger,@table;
 END;
 CLOSE protections; DEALLOCATE protections;
 OPEN snapshots; FETCH NEXT FROM snapshots INTO @table,@columns;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @sql=N'IF EXISTS(SELECT 1 FROM #invariants WHERE table_name=@name AND (before_rows<>(SELECT COUNT_BIG(*) FROM dbo.'+QUOTENAME(@table)+N') OR ISNULL(before_checksum,0)<>ISNULL((SELECT CHECKSUM_AGG(BINARY_CHECKSUM('+@columns+N')) FROM dbo.'+QUOTENAME(@table)+N'),0))) THROW 51000,''Non-unit data changed.'',1;';
  EXEC sp_executesql @sql,N'@name sysname',@table;
  FETCH NEXT FROM snapshots INTO @table,@columns;
 END;
 CLOSE snapshots; DEALLOCATE snapshots;
 CREATE TABLE #violations([Table] nvarchar(512),[Constraint] nvarchar(512),[Where] nvarchar(max));
 INSERT #violations EXEC('DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS, NO_INFOMSGS');
 IF EXISTS(SELECT 1 FROM #violations) THROW 51000,'Constraint verification failed.',1;
 IF EXISTS(SELECT 1 FROM sys.triggers t JOIN #triggers x ON t.name=x.name WHERE t.is_disabled=1)
  THROW 51000,'Protection trigger was not restored.',1;
 SELECT i.code,i.name,u.name unit FROM dbo.inventory_items i JOIN #units m ON m.item_id=i.item_id
 JOIN dbo.reference_values u ON u.reference_id=i.base_unit_id;
 IF $(ApplyChanges)=1 BEGIN COMMIT; PRINT 'COMMITTED'; END
 ELSE BEGIN ROLLBACK; PRINT 'REHEARSAL PASSED; ROLLED BACK'; END;
END TRY
BEGIN CATCH
 IF @@TRANCOUNT>0 ROLLBACK;
 THROW;
END CATCH;
