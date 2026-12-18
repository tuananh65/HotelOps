-- Run after 20261207_housekeeping_cycle.sql against an explicitly selected, backed-up database.
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;
    DECLARE @lock int;
    EXEC @lock = sys.sp_getapplock @Resource=N'HotelOps.Workday', @LockMode='Exclusive',
        @LockOwner='Transaction', @LockTimeout=15000;
    IF @lock < 0 THROW 51960, 'Workday lock unavailable.', 1;

    -- Keep the installed floor and timezone guards, including the CLDR mapping.
    DECLARE @trigger sysname, @alias nchar(1), @definition nvarchar(max);
    DECLARE @guards TABLE (trigger_name sysname, alias_name nchar(1));
    INSERT @guards VALUES ('TR_workday_shift_definition','i'), ('TR_workday_floor_scope','p');
    WHILE EXISTS (SELECT 1 FROM @guards)
    BEGIN
        SELECT TOP (1) @trigger=trigger_name, @alias=alias_name FROM @guards ORDER BY trigger_name;
        SELECT @definition=OBJECT_DEFINITION(OBJECT_ID(N'dbo.'+@trigger,N'TR'));
        IF @definition IS NULL OR NOT EXISTS (
            SELECT 1 FROM sys.triggers WHERE object_id=OBJECT_ID(N'dbo.'+@trigger) AND is_disabled=0
        ) THROW 51960, 'Expected enabled housekeeping cycle triggers.', 1;

        IF CHARINDEX(@alias+'.end_minute=540)',@definition)>0
        BEGIN
            SET @definition=REPLACE(@definition,@alias+'.end_minute=540)',@alias+'.end_minute=480)');
            SET @definition=REPLACE(@definition,@alias+'.end_minute=1020)',@alias+'.end_minute=960)');
            SET @definition=REPLACE(@definition,@alias+'.end_minute=1500)',@alias+'.end_minute=1440)');
            SET @definition=REPLACE(@definition,'three-shift 60-minute handover cycle','three consecutive eight-hour shifts');
            SET @definition=REPLACE(@definition,'complete three-shift handover cycle','complete eight-hour shift cycle');
            SET @definition=REPLACE(@definition,'CREATE TRIGGER','ALTER TRIGGER');
            IF @definition NOT LIKE '%ALTER TRIGGER%' THROW 51960, 'Unexpected trigger header.', 1;
            EXEC sys.sp_executesql @definition;
        END;
        SET @definition=OBJECT_DEFINITION(OBJECT_ID(N'dbo.'+@trigger,N'TR'));
        IF CHARINDEX(@alias+'.start_minute=0 AND '+@alias+'.end_minute=480)',@definition)=0
            OR CHARINDEX(@alias+'.start_minute=480 AND '+@alias+'.end_minute=960)',@definition)=0
            OR CHARINDEX(@alias+'.start_minute=960 AND '+@alias+'.end_minute=1440)',@definition)=0
            THROW 51960, 'Unexpected housekeeping cycle definition. Review before applying.', 1;
        DELETE FROM @guards WHERE trigger_name=@trigger;
    END;

    DECLARE @scopes TABLE (branch_id bigint, department_id bigint, role_id bigint, PRIMARY KEY(branch_id,department_id,role_id));
    INSERT @scopes
    SELECT DISTINCT s.branch_id,s.department_id,s.role_id
    FROM dbo.workday_shifts s WITH (UPDLOCK,HOLDLOCK)
    JOIN dbo.roles r ON r.role_id=s.role_id
    WHERE r.code='HK_STAFF' AND s.is_active=1;

    -- Retire obsolete templates only after their planned windows have elapsed.
    -- A two-day guard covers overnight shifts and branch time zones conservatively.
    IF EXISTS (
        SELECT 1 FROM dbo.workday_shifts s
        JOIN @scopes g ON g.branch_id=s.branch_id AND g.department_id=s.department_id AND g.role_id=s.role_id
        JOIN dbo.workday_assignments a ON a.shift_id=s.shift_id
        WHERE s.is_active=1 AND (s.start_minute NOT IN (0,480,960) OR s.end_minute<>s.start_minute+480)
        AND a.status IN ('WORKING','PLANNED') AND a.work_date>=DATEADD(day,-2,CONVERT(date,SYSUTCDATETIME()))
    ) THROW 51960, 'Review recent or future housekeeping duties before retiring these templates.', 1;

    DECLARE @changes TABLE (branch_id bigint, shift_id bigint, was_active bit, active bit);
    UPDATE s SET is_active=target.active
    OUTPUT inserted.branch_id,inserted.shift_id,deleted.is_active,inserted.is_active INTO @changes
    FROM dbo.workday_shifts s
    JOIN @scopes g ON g.branch_id=s.branch_id AND g.department_id=s.department_id AND g.role_id=s.role_id
    CROSS APPLY (VALUES (CASE WHEN s.start_minute IN (0,480,960) AND s.end_minute=s.start_minute+480 THEN 1 ELSE 0 END)) target(active)
    WHERE s.is_active<>target.active;

    -- Use the previous full-length template's name and capacity if a slot is missing.
    INSERT dbo.workday_shifts(branch_id,department_id,role_id,name,start_minute,end_minute,capacity,is_active)
    OUTPUT inserted.branch_id,inserted.shift_id,NULL,inserted.is_active INTO @changes
    SELECT s.branch_id,s.department_id,s.role_id,s.name,s.start_minute,s.start_minute+480,s.capacity,1
    FROM dbo.workday_shifts s
    JOIN @changes c ON c.shift_id=s.shift_id AND c.active=0
    WHERE s.start_minute IN (0,480,960) AND s.end_minute=s.start_minute+540
        AND NOT EXISTS (SELECT 1 FROM dbo.workday_shifts t WHERE t.branch_id=s.branch_id AND t.department_id=s.department_id
            AND t.role_id=s.role_id AND t.start_minute=s.start_minute AND t.end_minute=s.start_minute+480);
    IF EXISTS (SELECT 1 FROM @scopes g WHERE 3<>(SELECT COUNT(*) FROM dbo.workday_shifts s
        WHERE s.branch_id=g.branch_id AND s.department_id=g.department_id AND s.role_id=g.role_id AND s.is_active=1
        AND s.start_minute IN (0,480,960) AND s.end_minute=s.start_minute+480))
        THROW 51960, 'Incomplete eight-hour cycle. Review missing shift templates.', 1;

    INSERT dbo.audit_logs(branch_id,operation_key,entity_type,entity_key,action,before_json,after_json,occurred_at)
    SELECT branch_id,NEWID(),'WorkdayShift',CONVERT(varchar(40),shift_id),'CONFIGURE',
        (SELECT was_active AS isActive FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES),
        (SELECT active AS isActive FOR JSON PATH,WITHOUT_ARRAY_WRAPPER),SYSUTCDATETIME()
    FROM @changes;
    COMMIT TRANSACTION;
    SELECT COUNT(*) AS changed_templates FROM @changes;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
