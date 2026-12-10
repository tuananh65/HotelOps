SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 15000;
IF DB_NAME()<>N'HotelOpsCompactWorkdayTestLocalDev_20261126'
 OR CONVERT(nvarchar(128),SERVERPROPERTY('ServerName'))<>N'meita'
 THROW 51990,'Wrong database for local readiness initialization.',1;
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @n bigint,@view nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID('dbo.v_room_readiness'));
 SELECT @n=COUNT_BIG(*) FROM dbo.rooms WITH(TABLOCKX,HOLDLOCK);
 IF @n<>96 OR EXISTS(SELECT 1 FROM dbo.rooms WHERE is_active=0 OR operational_status<>'DIRTY' OR current_cleaning_work_id IS NOT NULL)
  THROW 51990,'Expected exactly 96 reset active rooms.',1;
 SELECT @n=COUNT_BIG(*) FROM dbo.work_items WITH(TABLOCKX,HOLDLOCK);
 IF @n<>0 THROW 51990,'Operational work has appeared since reset.',1;
 SELECT @n=COUNT_BIG(*) FROM dbo.room_blocks WITH(TABLOCKX,HOLDLOCK);
 IF @n<>0 THROW 51990,'Room blocks have appeared since reset.',1;
 DECLARE @events bigint,@audits bigint;
 SELECT @events=COUNT_BIG(*) FROM dbo.room_events WITH(TABLOCKX,HOLDLOCK);
 SELECT @audits=COUNT_BIG(*) FROM dbo.audit_logs WITH(TABLOCKX,HOLDLOCK);
 IF @events<>0 THROW 51990,'Room events have appeared since reset.',1;
 IF COL_LENGTH('dbo.rooms','baseline_ready_turnover_no') IS NOT NULL
  THROW 51990,'Initialization already exists; do not reapply.',1;

 -- Preserve the existing baseline path, adding an explicit marker scoped to one turnover.
 DECLARE @start int=CHARINDEX('AND EXISTS(SELECT 1 FROM dbo.room_events baseline WHERE baseline.room_id=room.room_id',@view);
 DECLARE @finish int=CHARINDEX(' THEN ''READY''',@view,@start);
 IF @start=0 OR @finish=0 OR CHARINDEX('AND baseline.turnover_no=room.turnover_no AND baseline.event_type=''ADMIN_BASELINE_RESET'')',@view,@start)=0
  THROW 51990,'Readiness definition differs from reviewed baseline.',1;
 DECLARE @condition nvarchar(max)=SUBSTRING(@view,@start+4,@finish-@start-4);
 SET @view=STUFF(@view,@start,@finish-@start,N'AND (room.baseline_ready_turnover_no=room.turnover_no OR '+@condition+N')');
 SET @view=N'ALTER '+SUBSTRING(@view,CHARINDEX('VIEW',@view),LEN(@view));
 ALTER TABLE dbo.rooms ADD baseline_ready_turnover_no int NULL;
 EXEC sys.sp_executesql @view;
 EXEC sys.sp_executesql N'UPDATE dbo.rooms SET baseline_ready_turnover_no=turnover_no,operational_status=''READY'';';
 IF (SELECT COUNT(*) FROM dbo.v_room_readiness WHERE readiness='READY' AND operational_status='READY' AND is_occupied=0)<>96
  THROW 51990,'Not all 96 rooms are ready.',1;

 -- Exercise actual SQL guards without keeping reservation/occupancy or history records.
 SAVE TRANSACTION lifecycle_check;
 DECLARE @room bigint=(SELECT MIN(room_id) FROM dbo.rooms);
 UPDATE dbo.rooms SET operational_status='RESERVED' WHERE room_id=@room;
 IF NOT EXISTS(SELECT 1 FROM dbo.v_room_readiness WHERE room_id=@room AND readiness='READY')
  THROW 51990,'Reservation lost baseline readiness.',1;
 UPDATE dbo.rooms SET operational_status='OCCUPIED' WHERE room_id=@room;
 IF NOT EXISTS(SELECT 1 FROM dbo.v_room_readiness WHERE room_id=@room AND readiness='READY' AND is_occupied=1)
  THROW 51990,'Occupancy state is incorrect.',1;
 UPDATE dbo.rooms SET operational_status='DIRTY',turnover_no=turnover_no+1,current_cleaning_work_id=NULL WHERE room_id=@room;
 IF NOT EXISTS(SELECT 1 FROM dbo.v_room_readiness WHERE room_id=@room AND readiness='PENDING_CLEANING' AND is_occupied=0)
  THROW 51990,'Baseline did not expire after checkout.',1;
 ROLLBACK TRANSACTION lifecycle_check;

 IF @events<>(SELECT COUNT_BIG(*) FROM dbo.room_events) OR @audits<>(SELECT COUNT_BIG(*) FROM dbo.audit_logs)
  THROW 51990,'Initialization must not add history or audit rows.',1;
 IF EXISTS(SELECT 1 FROM sys.triggers WHERE is_disabled=1)
  OR EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
  OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
  THROW 51990,'Unexpected disabled or untrusted guards.',1;
 IF @Apply=1 COMMIT TRANSACTION; ELSE ROLLBACK TRANSACTION;
 SELECT @Apply applied,96 ready_rooms,@events room_events,@audits audit_logs,
  CAST(1 AS bit) lifecycle_verified,CAST(1 AS bit) no_logs_created;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
