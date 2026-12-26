-- Apply after 20261219_housekeeping_eight_hour_shifts.sql on the selected, backed-up Compact database.
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;
    DECLARE @lock int;
    EXEC @lock = sys.sp_getapplock @Resource=N'HotelOps.Workday', @LockMode='Exclusive',
        @LockOwner='Transaction', @LockTimeout=15000;
    IF @lock < 0 THROW 51960, 'Workday lock unavailable.', 1;

    DECLARE @id int = OBJECT_ID(N'dbo.TR_workday_floor_scope', N'TR');
    DECLARE @definition nvarchar(max) = OBJECT_DEFINITION(@id);
    DECLARE @anchor nvarchar(200) = N'IF @lock<0 THROW 51962,''Workday overlap lock unavailable.'',1;';
    IF @definition IS NULL OR NOT EXISTS (
        SELECT 1 FROM sys.triggers WHERE object_id=@id AND parent_id=OBJECT_ID(N'dbo.workday_assignments')
            AND is_disabled=0 AND is_instead_of_trigger=0)
        OR CHARINDEX(@anchor, @definition)=0
        OR CHARINDEX(N'WHERE r.code=''HK_STAFF'' AND i.status<>''CANCELLED''', @definition)=0
        OR CHARINDEX(N'p.start_minute=0 AND p.end_minute=480)', @definition)=0
        OR CHARINDEX(N'p.start_minute=480 AND p.end_minute=960)', @definition)=0
        OR CHARINDEX(N'p.start_minute=960 AND p.end_minute=1440)', @definition)=0
        OR CHARINDEX(N'pair.rn%2=1', @definition)=0
        OR CHARINDEX(N'pair.next_id=i.second_floor_location_id', @definition)=0
        OR CHARINDEX(N'AT TIME ZONE zi.windows_name', @definition)=0
        THROW 51960, 'Unexpected workday floor trigger. Verify the eight-hour cycle patch.', 1;

    -- Only widen the new-row floor check. Keep the HK cycle, immutable history and CLDR rules intact.
    DECLARE @oldRequired nvarchar(200)=N'r.code=''HK_STAFF'' AND i.first_floor_location_id IS NULL';
    DECLARE @oldExcluded nvarchar(200)=N'r.code<>''HK_STAFF'' AND (i.first_floor_location_id IS NOT NULL';
    DECLARE @required nvarchar(200)=N'r.code IN (''HK_STAFF'',''MAINTENANCE_STAFF'') AND i.first_floor_location_id IS NULL';
    DECLARE @excluded nvarchar(200)=N'r.code NOT IN (''HK_STAFF'',''MAINTENANCE_STAFF'') AND (i.first_floor_location_id IS NOT NULL';
    DECLARE @guard nvarchar(max)=N'
 IF EXISTS (
     SELECT 1 FROM inserted i
     JOIN dbo.workday_shifts s ON s.shift_id=i.shift_id
     JOIN dbo.roles r ON r.role_id=s.role_id
     JOIN dbo.workday_assignments a WITH (UPDLOCK,HOLDLOCK)
       ON a.shift_id=i.shift_id AND a.work_date=i.work_date AND a.assignment_id<>i.assignment_id
       AND a.first_floor_location_id=i.first_floor_location_id
       AND (a.second_floor_location_id=i.second_floor_location_id
            OR (a.second_floor_location_id IS NULL AND i.second_floor_location_id IS NULL))
     WHERE r.code=''MAINTENANCE_STAFF'' AND i.status<>''CANCELLED'' AND a.status<>''CANCELLED''
       AND NOT EXISTS (SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id AND d.status<>''CANCELLED''))
 THROW 51962,''Maintenance floor pair already assigned on this shift and date.'',1;';

    IF CHARINDEX(N'MAINTENANCE_STAFF', @definition)=0
    BEGIN
        IF CHARINDEX(@oldRequired,@definition)=0 OR CHARINDEX(@oldExcluded,@definition)=0
            THROW 51960, 'Unexpected floor role checks.', 1;
        SET @definition=REPLACE(@definition,@oldRequired,@required);
        SET @definition=REPLACE(@definition,@oldExcluded,@excluded);
        SET @definition=REPLACE(@definition,N'New housekeeping duty requires its floor pair',N'New housekeeping or maintenance duty requires its floor pair');
        SET @definition=REPLACE(@definition,@anchor,@anchor+@guard);
        SET @definition=REPLACE(@definition,N'[dbo].[TR_workday_floor_scope]',N'dbo.TR_workday_floor_scope');
        SET @definition=REPLACE(@definition,N'[dbo].[workday_assignments]',N'dbo.workday_assignments');
        SET @definition=REPLACE(@definition,N'CREATE TRIGGER dbo.TR_workday_floor_scope',N'ALTER TRIGGER dbo.TR_workday_floor_scope');
        IF LTRIM(@definition) NOT LIKE N'ALTER TRIGGER dbo.TR_workday_floor_scope ON dbo.workday_assignments %'
            THROW 51960, 'Unexpected workday floor trigger header.', 1;
        EXEC sys.sp_executesql @definition;
    END;

    SET @definition=OBJECT_DEFINITION(@id);
    IF @definition IS NULL OR CHARINDEX(@required,@definition)=0 OR CHARINDEX(@excluded,@definition)=0
        OR CHARINDEX(REPLACE(@anchor+@guard,NCHAR(13),N''),REPLACE(@definition,NCHAR(13),N''))=0
        OR CHARINDEX(@oldRequired,@definition)>0 OR CHARINDEX(@oldExcluded,@definition)>0
        THROW 51960, 'Maintenance floor checks are incomplete.', 1;
    COMMIT;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK;
    THROW;
END CATCH;
