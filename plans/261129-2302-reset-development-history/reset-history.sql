SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 15000;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
IF DB_NAME() <> N'HotelOpsCompactWorkdayTestLocalDev_20261126'
 OR CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')) <> N'meita'
 THROW 51990,'Wrong reset destination.',1;
IF @Apply IS NULL THROW 51990,'Explicit execution mode required.',1;

BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lockResult int;
 EXEC @lockResult=sys.sp_getapplock @Resource=N'Compact.OperationsWorker',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=15000;
 IF @lockResult<0 THROW 51990,'Could not serialize against operations worker.',1;

 CREATE TABLE #clear (sequence int PRIMARY KEY, table_name sysname UNIQUE, before_count bigint, deleted_count bigint, after_count bigint);
 INSERT #clear(sequence,table_name) VALUES
 (1,'notifications'),(2,'attachments'),(3,'asset_events'),(4,'room_events'),(5,'room_blocks'),
 (6,'work_links'),(7,'work_intervals'),(8,'work_events'),(9,'inspection_findings'),
 (10,'work_checklist_items'),(11,'work_assignments'),(12,'request_workflow_events'),
 (13,'request_workflow_lines'),(14,'request_workflows'),(15,'reusable_write_offs'),
 (16,'reusable_movements'),(17,'reusable_positions'),(18,'stock_batch_entries'),
 (19,'staff_supply_ledger'),(20,'supply_reservations'),(21,'staff_batch_balances'),
 (22,'supply_stock_documents'),(23,'staff_supply_balances'),(24,'staff_supply_allocations'),
 (25,'workday_events'),(26,'workday_assignments'),(27,'stock_batches'),
 (28,'document_events'),(29,'stock_movements'),(30,'inventory_document_lines'),
 (31,'inventory_documents'),(32,'work_items'),(33,'audit_logs');
 IF EXISTS(SELECT 1 FROM #clear WHERE OBJECT_ID('dbo.'+table_name,'U') IS NULL)
  THROW 51990,'Expected operational table missing.',1;

 -- Lock every table before snapshots/deletes. Existing writers must complete first.
 DECLARE @schema sysname,@table sysname,@sql nvarchar(max),@count bigint,@digest varbinary(32),@order nvarchar(max);
 DECLARE lock_tables CURSOR LOCAL FAST_FORWARD FOR
  SELECT SCHEMA_NAME(schema_id),name FROM sys.tables WHERE is_ms_shipped=0 ORDER BY object_id;
 OPEN lock_tables; FETCH NEXT FROM lock_tables INTO @schema,@table;
 WHILE @@FETCH_STATUS=0 BEGIN
  SET @sql=N'SELECT @n=COUNT_BIG(*) FROM '+QUOTENAME(@schema)+'.'+QUOTENAME(@table)+' WITH(TABLOCKX,HOLDLOCK);';
  EXEC sys.sp_executesql @sql,N'@n bigint OUTPUT',@n=@count OUTPUT;
  UPDATE #clear SET before_count=@count WHERE table_name=@table AND @schema='dbo';
  FETCH NEXT FROM lock_tables INTO @schema,@table;
 END;
 CLOSE lock_tables; DEALLOCATE lock_tables;
 IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
  OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
  THROW 51990,'Pre-existing disabled/untrusted constraints.',1;

 SELECT object_id,is_disabled INTO #trigger_states FROM sys.triggers;
 SELECT t.object_id,t.name,t.parent_id INTO #suspended FROM sys.triggers t
 JOIN #clear c ON t.parent_id=OBJECT_ID('dbo.'+c.table_name) WHERE t.is_disabled=0;

 CREATE TABLE #preserved(object_id int PRIMARY KEY,table_name nvarchar(260),order_columns nvarchar(max),before_hash varbinary(32));
 DECLARE preserved_tables CURSOR LOCAL FAST_FORWARD FOR
  SELECT t.object_id,QUOTENAME(SCHEMA_NAME(t.schema_id))+'.'+QUOTENAME(t.name)
  FROM sys.tables t WHERE t.is_ms_shipped=0 AND t.object_id<>OBJECT_ID('dbo.rooms')
  AND NOT EXISTS(SELECT 1 FROM #clear c WHERE t.object_id=OBJECT_ID('dbo.'+c.table_name));
 DECLARE @id int,@qualified nvarchar(260);
 OPEN preserved_tables; FETCH NEXT FROM preserved_tables INTO @id,@qualified;
 WHILE @@FETCH_STATUS=0 BEGIN
  SELECT @order=STRING_AGG(CONVERT(nvarchar(max),QUOTENAME(c.name)),',') WITHIN GROUP(ORDER BY ic.key_ordinal)
  FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id
  JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
  WHERE i.object_id=@id AND i.is_primary_key=1 AND ic.key_ordinal>0;
  IF @order IS NULL THROW 51990,'Cannot deterministically verify preserved table.',1;
  SET @sql=N'SELECT @h=HASHBYTES(''SHA2_256'',COALESCE((SELECT * FROM '+@qualified+' ORDER BY '+@order+' FOR JSON PATH,INCLUDE_NULL_VALUES),N''[]''));';
  EXEC sys.sp_executesql @sql,N'@h varbinary(32) OUTPUT',@h=@digest OUTPUT;
  INSERT #preserved VALUES(@id,@qualified,@order,@digest);
  FETCH NEXT FROM preserved_tables INTO @id,@qualified;
 END;
 CLOSE preserved_tables; DEALLOCATE preserved_tables;
 SELECT room_id,branch_id,location_id,room_type_id,department_id,code,is_active,created_at,turnover_no
 INTO #rooms_before FROM dbo.rooms;
 DECLARE @masterAttachments varbinary(32)=HASHBYTES('SHA2_256',COALESCE((SELECT * FROM dbo.attachments
  WHERE work_id IS NULL AND document_id IS NULL AND finding_id IS NULL ORDER BY attachment_id FOR JSON PATH,INCLUDE_NULL_VALUES),N'[]'));

 SET @sql=N'';
 SELECT @sql=@sql+N'DISABLE TRIGGER '+QUOTENAME(name)+' ON '+QUOTENAME(OBJECT_SCHEMA_NAME(parent_id))+'.'+QUOTENAME(OBJECT_NAME(parent_id))+';'
 FROM #suspended;
 EXEC sys.sp_executesql @sql;
 -- Normal room guards remain enabled: DIRTY with advanced turnover is a valid reset boundary.
 UPDATE dbo.rooms SET operational_status='DIRTY',turnover_no=turnover_no+1,current_cleaning_work_id=NULL;

 DECLARE deletes CURSOR LOCAL FAST_FORWARD FOR SELECT table_name FROM #clear ORDER BY sequence;
 OPEN deletes; FETCH NEXT FROM deletes INTO @table;
 WHILE @@FETCH_STATUS=0 BEGIN
  SET @sql=N'DELETE FROM dbo.'+QUOTENAME(@table)
    +CASE WHEN @table='attachments' THEN N' WHERE work_id IS NOT NULL OR document_id IS NOT NULL OR finding_id IS NOT NULL' ELSE N'' END
    +N'; SET @n=@@ROWCOUNT;';
  EXEC sys.sp_executesql @sql,N'@n bigint OUTPUT',@n=@count OUTPUT;
  UPDATE #clear SET deleted_count=@count WHERE table_name=@table;
  FETCH NEXT FROM deletes INTO @table;
 END;
 CLOSE deletes; DEALLOCATE deletes;

 SET @sql=N'';
 SELECT @sql=@sql+N'ENABLE TRIGGER '+QUOTENAME(name)+' ON '+QUOTENAME(OBJECT_SCHEMA_NAME(parent_id))+'.'+QUOTENAME(OBJECT_NAME(parent_id))+';' FROM #suspended;
 EXEC sys.sp_executesql @sql;
 IF EXISTS(SELECT object_id,is_disabled FROM #trigger_states EXCEPT SELECT object_id,is_disabled FROM sys.triggers)
  OR EXISTS(SELECT object_id,is_disabled FROM sys.triggers EXCEPT SELECT object_id,is_disabled FROM #trigger_states)
  THROW 51990,'Trigger state changed.',1;

 DECLARE verify_preserved CURSOR LOCAL FAST_FORWARD FOR SELECT table_name,order_columns,before_hash FROM #preserved;
 DECLARE @before varbinary(32);
 OPEN verify_preserved; FETCH NEXT FROM verify_preserved INTO @qualified,@order,@before;
 WHILE @@FETCH_STATUS=0 BEGIN
  SET @sql=N'SELECT @h=HASHBYTES(''SHA2_256'',COALESCE((SELECT * FROM '+@qualified+' ORDER BY '+@order+' FOR JSON PATH,INCLUDE_NULL_VALUES),N''[]''));';
  EXEC sys.sp_executesql @sql,N'@h varbinary(32) OUTPUT',@h=@digest OUTPUT;
  IF @digest<>@before OR @digest IS NULL BEGIN
   DECLARE @failure nvarchar(2048)=N'Preserved master/configuration table changed: '+@qualified;
   THROW 51990,@failure,1;
  END;
  FETCH NEXT FROM verify_preserved INTO @qualified,@order,@before;
 END;
 CLOSE verify_preserved; DEALLOCATE verify_preserved;
 IF @masterAttachments<>HASHBYTES('SHA2_256',COALESCE((SELECT * FROM dbo.attachments
  WHERE work_id IS NULL AND document_id IS NULL AND finding_id IS NULL ORDER BY attachment_id FOR JSON PATH,INCLUDE_NULL_VALUES),N'[]'))
  THROW 51990,'Master attachments changed.',1;
 IF EXISTS(SELECT room_id,branch_id,location_id,room_type_id,department_id,code,is_active,created_at FROM #rooms_before
  EXCEPT SELECT room_id,branch_id,location_id,room_type_id,department_id,code,is_active,created_at FROM dbo.rooms)
  OR (SELECT COUNT(*) FROM dbo.rooms)<>(SELECT COUNT(*) FROM #rooms_before)
  THROW 51990,'Room master data changed.',1;
 IF EXISTS(SELECT 1 FROM dbo.rooms r JOIN #rooms_before b ON b.room_id=r.room_id
  WHERE r.operational_status<>'DIRTY' OR r.current_cleaning_work_id IS NOT NULL OR r.turnover_no<>b.turnover_no+1)
  THROW 51990,'Room reset invariant failed.',1;
 IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
  OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
  THROW 51990,'Constraint state changed.',1;
 IF EXISTS(SELECT 1 FROM dbo.v_stock_balances WHERE base_qty<>0)
  THROW 51990,'Stock was not cleared.',1;

 DECLARE verify_clear CURSOR LOCAL FAST_FORWARD FOR SELECT table_name FROM #clear ORDER BY sequence;
 OPEN verify_clear; FETCH NEXT FROM verify_clear INTO @table;
 WHILE @@FETCH_STATUS=0 BEGIN
  SET @sql=N'SELECT @n=COUNT_BIG(*) FROM dbo.'+QUOTENAME(@table)
   +CASE WHEN @table='attachments' THEN N' WHERE work_id IS NOT NULL OR document_id IS NOT NULL OR finding_id IS NOT NULL' ELSE N'' END+';';
  EXEC sys.sp_executesql @sql,N'@n bigint OUTPUT',@n=@count OUTPUT;
  IF @count<>0 THROW 51990,'Operational rows remain.',1;
  UPDATE #clear SET after_count=@count WHERE table_name=@table;
  FETCH NEXT FROM verify_clear INTO @table;
 END;
 CLOSE verify_clear; DEALLOCATE verify_clear;

 DECLARE @result nvarchar(max)=(SELECT table_name,before_count,deleted_count,after_count FROM #clear ORDER BY sequence FOR JSON PATH);
 INSERT dbo.audit_logs(actor_user_id,entity_type,entity_key,action,operation_key,after_json,occurred_at)
 VALUES(NULL,'AdministrativeReset',DB_NAME(),'RESET_OPERATIONAL_DATA',NEWID(),@result,SYSUTCDATETIME());
 DECLARE @masterCount int=(SELECT COUNT(*) FROM #preserved),@roomCount int=(SELECT COUNT(*) FROM #rooms_before);
 IF @Apply=1 COMMIT TRANSACTION; ELSE ROLLBACK TRANSACTION;
 SELECT @Apply AS applied,@masterCount AS preserved_tables,@roomCount AS reset_rooms,@result AS deleted_rows;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
