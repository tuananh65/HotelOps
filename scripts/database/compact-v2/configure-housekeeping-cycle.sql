-- Explicit maintenance after verified backup; never automatic startup/deployment.
:ON ERROR EXIT
USE [$(DatabaseName)];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_WARNINGS ON;
SET ANSI_PADDING ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
IF DB_NAME() COLLATE Latin1_General_100_BIN2<>N'$(DatabaseName)'
 OR DB_NAME() NOT LIKE N'HotelOpsCompact%'
 THROW 51966,'Exact reviewed FinalDB-derived database required.',1;
IF NOT EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsHousekeepingCycle' AND CONVERT(nvarchar(20),value)=N'1.0.0')
 THROW 51966,'Apply and verify the cycle schema first.',1;
DECLARE @backup nvarchar(4000);
SELECT TOP(1) @backup=m.physical_device_name
FROM msdb.dbo.backupset b JOIN msdb.dbo.backupmediafamily m ON m.media_set_id=b.media_set_id
WHERE b.database_name=DB_NAME() AND b.type='D' AND b.is_copy_only=1 AND b.has_backup_checksums=1
 AND b.backup_finish_date>=DATEADD(hour,-1,GETDATE()) AND b.position=1
ORDER BY b.backup_finish_date DESC;
IF @backup IS NULL THROW 51966,'Fresh COPY_ONLY CHECKSUM backup required.',1;
RESTORE VERIFYONLY FROM DISK=@backup WITH CHECKSUM;
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lock int;
 EXEC @lock=sys.sp_getapplock @Resource=N'HotelOps.Workday',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=15000;
 IF @lock<0 THROW 51966,'Workday lock unavailable.',1;
 SELECT * INTO #assignments_before FROM dbo.workday_assignments;
 SELECT * INTO #events_before FROM dbo.workday_events;
 SELECT s.* INTO #shifts_before FROM dbo.workday_shifts s;
 SELECT DISTINCT s.branch_id,s.department_id,s.role_id INTO #scopes
 FROM dbo.workday_shifts s JOIN dbo.roles r ON r.role_id=s.role_id
 WHERE s.is_active=1 AND r.code='HK_STAFF';
 DELETE q FROM #scopes q WHERE
 (SELECT COUNT(*) FROM dbo.workday_shifts s WHERE s.branch_id=q.branch_id AND s.department_id=q.department_id AND s.role_id=q.role_id AND s.is_active=1)=3
 AND NOT EXISTS(SELECT 1 FROM dbo.workday_shifts s WHERE s.branch_id=q.branch_id AND s.department_id=q.department_id AND s.role_id=q.role_id AND s.is_active=1
 AND NOT ((s.start_minute=0 AND s.end_minute=540) OR (s.start_minute=480 AND s.end_minute=1020) OR (s.start_minute=960 AND s.end_minute=1500)));
 IF EXISTS(SELECT 1 FROM #scopes q CROSS JOIN (VALUES(0),(480),(960)) t(start_minute)
 WHERE (SELECT COUNT(*) FROM dbo.workday_shifts s WHERE s.branch_id=q.branch_id AND s.department_id=q.department_id AND s.role_id=q.role_id
 AND s.is_active=1 AND s.start_minute=t.start_minute AND s.end_minute=t.start_minute+480)<>1)
 THROW 51966,'Legacy baseline differs; capacities must be reviewed rather than guessed.',1;
 IF EXISTS(SELECT 1 FROM dbo.workday_assignments a JOIN dbo.workday_shifts s ON s.shift_id=a.shift_id
 JOIN #scopes q ON q.branch_id=s.branch_id AND q.department_id=s.department_id AND q.role_id=s.role_id
 JOIN dbo.branches b ON b.branch_id=s.branch_id
 WHERE s.is_active=1 AND a.status IN('PLANNED','WORKING')
 AND (DATEADD(minute,s.end_minute,CONVERT(datetime2,a.work_date)) AT TIME ZONE
 (CASE b.timezone WHEN 'Asia/Ho_Chi_Minh' THEN 'SE Asia Standard Time' WHEN 'Asia/Bangkok' THEN 'SE Asia Standard Time' ELSE b.timezone END)) >= (SYSUTCDATETIME() AT TIME ZONE 'UTC'))
 THROW 51966,'Current or future duty blocks cycle replacement. History must not be rewritten.',1;
 SELECT s.branch_id,s.department_id,s.role_id,s.name,s.start_minute,s.start_minute+540 end_minute,s.capacity INTO #desired
 FROM dbo.workday_shifts s JOIN #scopes q ON q.branch_id=s.branch_id AND q.department_id=s.department_id AND q.role_id=s.role_id
 WHERE s.is_active=1 AND s.start_minute IN(0,480,960) AND s.end_minute=s.start_minute+480;
 UPDATE s SET is_active=0 FROM dbo.workday_shifts s JOIN #scopes q
 ON q.branch_id=s.branch_id AND q.department_id=s.department_id AND q.role_id=s.role_id WHERE s.is_active=1;
 INSERT dbo.workday_shifts(branch_id,department_id,role_id,name,start_minute,end_minute,capacity,is_active)
 SELECT d.branch_id,d.department_id,d.role_id,d.name,d.start_minute,d.end_minute,d.capacity,1 FROM #desired d
 WHERE NOT EXISTS(SELECT 1 FROM dbo.workday_shifts s WHERE s.branch_id=d.branch_id AND s.department_id=d.department_id AND s.role_id=d.role_id AND s.start_minute=d.start_minute AND s.end_minute=d.end_minute);
 UPDATE s SET is_active=1 FROM dbo.workday_shifts s JOIN #desired d
 ON s.branch_id=d.branch_id AND s.department_id=d.department_id AND s.role_id=d.role_id AND s.start_minute=d.start_minute AND s.end_minute=d.end_minute WHERE s.is_active=0;
 IF EXISTS(SELECT 1 FROM #scopes q WHERE (SELECT COUNT(*) FROM dbo.workday_shifts s WHERE s.branch_id=q.branch_id AND s.department_id=q.department_id AND s.role_id=q.role_id AND s.is_active=1)<>3)
 THROW 51966,'Cycle must have exactly three active templates.',1;
 IF EXISTS(SELECT * FROM #assignments_before EXCEPT SELECT * FROM dbo.workday_assignments)
 OR EXISTS(SELECT * FROM dbo.workday_assignments EXCEPT SELECT * FROM #assignments_before)
 OR EXISTS(SELECT * FROM #events_before EXCEPT SELECT * FROM dbo.workday_events)
 OR EXISTS(SELECT * FROM dbo.workday_events EXCEPT SELECT * FROM #events_before)
 THROW 51966,'Historical duty changed; configuration rolled back.',1;
 IF EXISTS(SELECT shift_id,branch_id,department_id,role_id,name,start_minute,end_minute,capacity FROM #shifts_before
 EXCEPT SELECT shift_id,branch_id,department_id,role_id,name,start_minute,end_minute,capacity FROM dbo.workday_shifts)
 THROW 51966,'Existing template definition changed.',1;
 INSERT dbo.audit_logs(branch_id,actor_user_id,entity_type,entity_key,action,operation_key,before_json,after_json,occurred_at)
 SELECT q.branch_id,NULL,'HousekeepingCycle',CONVERT(nvarchar(100),q.department_id),'CONFIGURE',NEWID(),
 (SELECT shift_id,name,start_minute,end_minute,capacity,is_active FROM #shifts_before s WHERE s.branch_id=q.branch_id AND s.department_id=q.department_id AND s.role_id=q.role_id FOR JSON PATH),
 (SELECT shift_id,name,start_minute,end_minute,capacity,is_active FROM dbo.workday_shifts s WHERE s.branch_id=q.branch_id AND s.department_id=q.department_id AND s.role_id=q.role_id FOR JSON PATH),SYSUTCDATETIME() FROM #scopes q;
 SELECT COUNT(*) configured_scopes FROM #scopes;
 COMMIT;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK;
 THROW;
END CATCH;
SELECT s.branch_id,s.department_id,s.start_minute,s.end_minute,s.capacity FROM dbo.workday_shifts s JOIN dbo.roles r ON r.role_id=s.role_id WHERE r.code='HK_STAFF' AND s.is_active=1 ORDER BY s.branch_id,s.start_minute;
