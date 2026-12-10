-- Explicit maintenance operation, never part of automatic deployment.
-- Required SQLCMD variables: DatabaseName, ExpectedAssignments, ExpectedMaxId, ApplyChanges (0=rehearsal, 1=commit).
:ON ERROR EXIT
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
IF DB_NAME() COLLATE Latin1_General_100_BIN2 <> N'$(DatabaseName)' OR DB_NAME() NOT LIKE N'HotelOpsCompact%'
 THROW 51967,'Exact reviewed Compact database required.',1;
IF NOT EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsHousekeepingCycle' AND CONVERT(nvarchar(20),value)=N'1.0.0')
 THROW 51967,'Verified housekeeping cycle schema required.',1;
IF $(ApplyChanges) NOT IN(0,1) THROW 51967,'ApplyChanges must be 0 or 1.',1;
DECLARE @backup nvarchar(4000);
SELECT TOP(1) @backup=m.physical_device_name
FROM msdb.dbo.backupset b JOIN msdb.dbo.backupmediafamily m ON m.media_set_id=b.media_set_id
WHERE b.database_name=DB_NAME() AND b.type='D' AND b.is_copy_only=1 AND b.has_backup_checksums=1
 AND b.backup_finish_date>=DATEADD(hour,-1,GETDATE()) AND b.position=1
ORDER BY b.backup_finish_date DESC;
IF @backup IS NULL THROW 51967,'Create a fresh COPY_ONLY CHECKSUM full backup first.',1;
RESTORE VERIFYONLY FROM DISK=@backup WITH CHECKSUM;
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lock int,@assignments bigint,@events bigint;
 EXEC @lock=sys.sp_getapplock @Resource=N'HotelOps.Workday',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=15000;
 IF @lock<0 THROW 51967,'Workday lock unavailable.',1;
 SELECT @assignments=COUNT_BIG(*) FROM dbo.workday_assignments WITH(TABLOCKX,HOLDLOCK);
 IF @assignments<>$(ExpectedAssignments) OR COALESCE((SELECT MAX(assignment_id) FROM dbo.workday_assignments),0)<>$(ExpectedMaxId)
  THROW 51967,'Assignment snapshot changed; review counts before retrying.',1;
 SELECT @events=COUNT_BIG(*) FROM dbo.workday_events WITH(TABLOCKX,HOLDLOCK);
 IF EXISTS(SELECT 1 FROM dbo.work_assignments WITH(TABLOCKX,HOLDLOCK) WHERE workday_assignment_id IS NOT NULL)
  OR EXISTS(SELECT 1 FROM dbo.staff_supply_allocations WITH(TABLOCKX,HOLDLOCK))
  THROW 51967,'Linked work or supplies exist; no business records may be deleted by this reset.',1;
 IF (SELECT COUNT(*) FROM sys.triggers WHERE name IN(N'TR_workday_floor_scope',N'TR_workday_events_immutable') AND is_disabled=0)<>2
  THROW 51967,'Expected active workday guards required.',1;
 DECLARE @snapshot nvarchar(max)=(SELECT assignment_id,shift_id,work_date,status FROM dbo.workday_assignments ORDER BY assignment_id FOR JSON PATH);
 DISABLE TRIGGER dbo.TR_workday_events_immutable ON dbo.workday_events;
 DISABLE TRIGGER dbo.TR_workday_floor_scope ON dbo.workday_assignments;
 DELETE FROM dbo.workday_events;
 DELETE FROM dbo.workday_assignments;
 ENABLE TRIGGER dbo.TR_workday_floor_scope ON dbo.workday_assignments;
 ENABLE TRIGGER dbo.TR_workday_events_immutable ON dbo.workday_events;
 IF EXISTS(SELECT 1 FROM dbo.workday_assignments) OR EXISTS(SELECT 1 FROM dbo.workday_events)
  THROW 51967,'Reset did not empty the reviewed schedule.',1;
 IF EXISTS(SELECT 1 FROM sys.triggers WHERE is_disabled=1 AND name IN(N'TR_workday_floor_scope',N'TR_workday_events_immutable'))
  THROW 51967,'Workday guards must be enabled before commit.',1;
 INSERT dbo.audit_logs(branch_id,actor_user_id,entity_type,entity_key,action,operation_key,before_json,after_json,occurred_at)
 VALUES(NULL,NULL,'WorkdayTestReset',DB_NAME(),'RESET',NEWID(),@snapshot,
  (SELECT @assignments deleted_assignments,@events deleted_events FOR JSON PATH,WITHOUT_ARRAY_WRAPPER),SYSUTCDATETIME());
 IF $(ApplyChanges)=1 COMMIT TRANSACTION; ELSE ROLLBACK TRANSACTION;
 SELECT @assignments affected_assignments,@events affected_events,$(ApplyChanges) committed;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
