-- Additive Database First delta. SQLCMD: -d <reviewed target> -v DatabaseName=<same target> -b -i <this file>.
-- No business-row updates/backfill, new roles, grants, statuses, tables or EF migrations.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
IF DB_NAME() COLLATE Latin1_General_100_BIN2<>N'$(DatabaseName)' OR DB_NAME() NOT LIKE N'HotelOpsCompact%'
 THROW 51960,'Exact reviewed Compact database required.',1;
IF NOT EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsCompactSchema' AND CONVERT(nvarchar(20),value)=N'3.0.0')
 OR OBJECT_ID(N'dbo.TR_supply_manual_receipt',N'TR') IS NULL
 OR NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.staff_supply_balances') AND name=N'configuration_id' AND is_nullable=1)
 THROW 51960,'Reviewed V3 manual receipt foundation required.',1;

DECLARE @dispatchTriggers TABLE(name sysname PRIMARY KEY, parent_table sysname, definition nvarchar(max));
INSERT @dispatchTriggers VALUES
(N'TR_workday_shift_definition',N'workday_shifts',N'CREATE TRIGGER dbo.TR_workday_shift_definition ON dbo.workday_shifts AFTER INSERT,UPDATE,DELETE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM deleted d LEFT JOIN inserted i ON i.shift_id=d.shift_id
 WHERE EXISTS(SELECT 1 FROM dbo.workday_assignments a WHERE a.shift_id=d.shift_id)
 AND (i.shift_id IS NULL OR i.branch_id<>d.branch_id OR i.department_id<>d.department_id OR i.role_id<>d.role_id
 OR i.start_minute<>d.start_minute OR i.end_minute<>d.end_minute))
 THROW 51961,''Used shift definitions are immutable. Create a new future template.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.roles r ON r.role_id=i.role_id
 WHERE r.code=''HK_STAFF'' AND i.is_active=1
 AND NOT EXISTS(SELECT 1 FROM dbo.workday_assignments a WHERE a.shift_id=i.shift_id)
 AND EXISTS(SELECT 1 FROM dbo.workday_shifts p WHERE p.shift_id<>i.shift_id AND p.branch_id=i.branch_id
 AND p.department_id=i.department_id AND p.role_id=i.role_id AND p.is_active=1 AND p.start_minute<i.start_minute)
 AND NOT EXISTS(SELECT 1 FROM dbo.workday_shifts p WHERE p.shift_id<>i.shift_id AND p.branch_id=i.branch_id
 AND p.department_id=i.department_id AND p.role_id=i.role_id AND p.is_active=1 AND p.start_minute<i.start_minute
 AND i.start_minute=p.end_minute-60 AND i.end_minute>p.end_minute))
 THROW 51961,''Successive housekeeping shifts must overlap exactly 60 minutes.'',1;
END;'),
(N'TR_workday_floor_scope',N'workday_assignments',N'CREATE TRIGGER dbo.TR_workday_floor_scope ON dbo.workday_assignments AFTER INSERT,UPDATE,DELETE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT assignment_id,shift_id,user_id,work_date,first_floor_location_id,second_floor_location_id FROM deleted
 EXCEPT SELECT assignment_id,shift_id,user_id,work_date,first_floor_location_id,second_floor_location_id FROM inserted)
 THROW 51962,''Recorded shift and floor duty are immutable. Cancel and recreate future duty.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.workday_shifts s ON s.shift_id=i.shift_id JOIN dbo.roles r ON r.role_id=s.role_id
 WHERE NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id)
 AND ((r.code=''HK_STAFF'' AND i.first_floor_location_id IS NULL)
 OR (r.code<>''HK_STAFF'' AND (i.first_floor_location_id IS NOT NULL OR i.second_floor_location_id IS NOT NULL))))
 THROW 51962,''New housekeeping duty requires its floor pair; other roles cannot receive floor duty.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.workday_shifts s ON s.shift_id=i.shift_id JOIN dbo.roles r ON r.role_id=s.role_id
 WHERE r.code=''HK_STAFF'' AND NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id)
 AND EXISTS(SELECT 1 FROM dbo.workday_shifts p WHERE p.branch_id=s.branch_id AND p.department_id=s.department_id AND p.role_id=s.role_id
 AND p.is_active=1 AND p.start_minute<s.start_minute)
 AND NOT EXISTS(SELECT 1 FROM dbo.workday_shifts p WHERE p.branch_id=s.branch_id AND p.department_id=s.department_id AND p.role_id=s.role_id
 AND p.is_active=1 AND p.start_minute<s.start_minute AND s.start_minute=p.end_minute-60 AND s.end_minute>p.end_minute))
 THROW 51962,''New housekeeping duty requires a successive template with exactly 60 minutes overlap.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.workday_shifts s ON s.shift_id=i.shift_id
 WHERE NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id) AND i.first_floor_location_id IS NOT NULL
 AND EXISTS(SELECT 1 FROM dbo.locations f WHERE f.branch_id=s.branch_id AND f.kind=''FLOOR'' AND f.is_active=1
 GROUP BY f.floor_number HAVING f.floor_number IS NULL OR COUNT(*)>1))
 THROW 51962,''Active floors require unique non-null floor numbers.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.workday_shifts s ON s.shift_id=i.shift_id
 WHERE NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id) AND i.first_floor_location_id IS NOT NULL
 AND NOT EXISTS(SELECT 1 FROM
 (SELECT f.location_id,f.branch_id,ROW_NUMBER() OVER(PARTITION BY f.branch_id ORDER BY f.floor_number) rn,
 LEAD(f.location_id) OVER(PARTITION BY f.branch_id ORDER BY f.floor_number) next_id
 FROM dbo.locations f WHERE f.kind=''FLOOR'' AND f.is_active=1) pair
 WHERE pair.branch_id=s.branch_id AND pair.location_id=i.first_floor_location_id AND pair.rn%2=1
 AND ((pair.next_id IS NULL AND i.second_floor_location_id IS NULL) OR pair.next_id=i.second_floor_location_id)))
 THROW 51962,''Floor duty must match an active canonical adjacent pair in this branch.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.workday_shifts si ON si.shift_id=i.shift_id
 JOIN dbo.workday_assignments a ON a.user_id=i.user_id AND a.work_date=i.work_date AND a.assignment_id<>i.assignment_id
 JOIN dbo.workday_shifts sa ON sa.shift_id=a.shift_id
 WHERE i.status<>''CANCELLED'' AND a.status<>''CANCELLED'' AND si.start_minute<sa.end_minute AND sa.start_minute<si.end_minute
 AND NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id))
 THROW 51962,''An employee cannot be assigned overlapping shifts.'',1;
END;'),
(N'TR_work_assignment_dispatch_scope',N'work_assignments',N'CREATE TRIGGER dbo.TR_work_assignment_dispatch_scope ON dbo.work_assignments AFTER INSERT,UPDATE,DELETE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM deleted d LEFT JOIN inserted i ON i.assignment_id=d.assignment_id
 WHERE (i.assignment_id IS NULL AND d.workday_assignment_id IS NOT NULL)
 OR (i.assignment_id IS NOT NULL AND (ISNULL(i.workday_assignment_id,-1)<>ISNULL(d.workday_assignment_id,-1)
 OR ISNULL(CONVERT(int,i.is_cross_floor_support),-1)<>ISNULL(CONVERT(int,d.is_cross_floor_support),-1)
 OR (d.workday_assignment_id IS NOT NULL AND (i.assignee_user_id<>d.assignee_user_id OR i.branch_id<>d.branch_id OR i.work_id<>d.work_id)))))
 THROW 51963,''Dispatch provenance is immutable.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.work_items w ON w.work_id=i.work_id
 WHERE NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id)
 AND ((w.kind IN(''CLEANING'',''REWORK'') AND i.workday_assignment_id IS NULL)
 OR (w.kind NOT IN(''CLEANING'',''REWORK'') AND i.workday_assignment_id IS NOT NULL)))
 THROW 51963,''New cleaning assignments require shift provenance.'',1;
 IF EXISTS(SELECT 1 FROM inserted i
 LEFT JOIN dbo.workday_assignments a ON a.assignment_id=i.workday_assignment_id
 LEFT JOIN dbo.workday_shifts s ON s.shift_id=a.shift_id LEFT JOIN dbo.roles r ON r.role_id=s.role_id
 WHERE i.workday_assignment_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id)
 AND (a.assignment_id IS NULL OR a.user_id<>i.assignee_user_id OR s.branch_id<>i.branch_id OR s.is_active<>1
 OR a.status<>''WORKING'' OR a.first_floor_location_id IS NULL OR r.code<>''HK_STAFF'' OR r.is_active<>1))
 THROW 51963,''Dispatch shift must belong to the active housekeeping assignee in this branch.'',1;
 DECLARE @roomFloors TABLE(assignment_id bigint,location_id bigint,kind varchar(20));
 ;WITH ancestry AS
 (SELECT i.assignment_id,l.location_id,l.parent_location_id,l.kind,l.branch_id,0 depth
 FROM inserted i JOIN dbo.work_items w ON w.work_id=i.work_id JOIN dbo.rooms room ON room.room_id=w.room_id AND room.branch_id=i.branch_id
 JOIN dbo.locations l ON l.location_id=room.location_id AND l.branch_id=i.branch_id AND l.is_active=1
 WHERE i.workday_assignment_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id)
 UNION ALL
 SELECT a.assignment_id,l.location_id,l.parent_location_id,l.kind,l.branch_id,a.depth+1
 FROM ancestry a JOIN dbo.locations l ON l.location_id=a.parent_location_id AND l.branch_id=a.branch_id AND l.is_active=1
 WHERE a.kind=''AREA'' AND a.depth<64)
 INSERT @roomFloors SELECT assignment_id,location_id,kind FROM ancestry WHERE kind=''FLOOR'' OPTION(MAXRECURSION 65);
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.workday_assignments a ON a.assignment_id=i.workday_assignment_id
 LEFT JOIN @roomFloors f ON f.assignment_id=i.assignment_id
 WHERE NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id)
 AND (f.location_id IS NULL OR (i.is_cross_floor_support=0 AND f.location_id<>a.first_floor_location_id AND (a.second_floor_location_id IS NULL OR f.location_id<>a.second_floor_location_id))
 OR (i.is_cross_floor_support=1 AND (f.location_id=a.first_floor_location_id OR f.location_id=a.second_floor_location_id))))
 THROW 51963,''Room floor and dispatch support provenance disagree.'',1;
END;');

BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @dispatchLock int;
 EXEC @dispatchLock=sys.sp_getapplock @Resource=N'HotelOps.Workday',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=15000;
 IF @dispatchLock<0 THROW 51964,'Workday upgrade lock unavailable.',1;
 DECLARE @dispatchApplied bit=CASE WHEN EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsHousekeepingDispatch' AND CONVERT(nvarchar(20),value)=N'1.0.0') THEN 1 ELSE 0 END;
 IF (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0 AND object_id<>COALESCE(OBJECT_ID(N'dbo.sysdiagrams'),-1))<>57
 OR (SELECT COUNT(*) FROM sys.foreign_keys)<>234+3*CONVERT(int,@dispatchApplied)
 OR (SELECT COUNT(*) FROM sys.check_constraints)<>117+2*CONVERT(int,@dispatchApplied)
 OR (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1)<>41+3*CONVERT(int,@dispatchApplied)
 THROW 51964,'Unexpected or partial housekeeping schema; review rather than force upgrade.',1;
 IF @dispatchApplied=0
 BEGIN
  IF COL_LENGTH(N'dbo.workday_assignments',N'first_floor_location_id') IS NOT NULL
   OR COL_LENGTH(N'dbo.workday_assignments',N'second_floor_location_id') IS NOT NULL
   OR COL_LENGTH(N'dbo.work_assignments',N'workday_assignment_id') IS NOT NULL
   OR COL_LENGTH(N'dbo.work_assignments',N'is_cross_floor_support') IS NOT NULL
   OR EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsHousekeepingDispatch')
   THROW 51964,'Partial or unknown housekeeping delta refused.',1;
  EXEC sys.sp_executesql N'ALTER TABLE dbo.workday_assignments ADD first_floor_location_id bigint NULL,second_floor_location_id bigint NULL;
ALTER TABLE dbo.work_assignments ADD workday_assignment_id bigint NULL,is_cross_floor_support bit NULL;';
  -- Compile constraints after SQL Server has materialized the new columns.
  EXEC sys.sp_executesql N'ALTER TABLE dbo.workday_assignments WITH CHECK ADD CONSTRAINT FK_workday_first_floor FOREIGN KEY(first_floor_location_id) REFERENCES dbo.locations(location_id);
ALTER TABLE dbo.workday_assignments WITH CHECK ADD CONSTRAINT FK_workday_second_floor FOREIGN KEY(second_floor_location_id) REFERENCES dbo.locations(location_id);
ALTER TABLE dbo.work_assignments WITH CHECK ADD CONSTRAINT FK_work_assignment_workday FOREIGN KEY(workday_assignment_id) REFERENCES dbo.workday_assignments(assignment_id);
ALTER TABLE dbo.workday_assignments WITH CHECK ADD CONSTRAINT CK_workday_floor_pair CHECK(second_floor_location_id IS NULL OR (first_floor_location_id IS NOT NULL AND first_floor_location_id<>second_floor_location_id));
ALTER TABLE dbo.work_assignments WITH CHECK ADD CONSTRAINT CK_work_assignment_dispatch CHECK((workday_assignment_id IS NULL AND is_cross_floor_support IS NULL) OR (workday_assignment_id IS NOT NULL AND is_cross_floor_support IS NOT NULL));';
  DECLARE @dispatchDefinition nvarchar(max);
  DECLARE dispatchCursor CURSOR LOCAL FAST_FORWARD FOR SELECT definition FROM @dispatchTriggers ORDER BY name;
  OPEN dispatchCursor;
  FETCH NEXT FROM dispatchCursor INTO @dispatchDefinition;
  WHILE @@FETCH_STATUS=0
  BEGIN
   EXEC sys.sp_executesql @dispatchDefinition;
   FETCH NEXT FROM dispatchCursor INTO @dispatchDefinition;
  END;
  CLOSE dispatchCursor;
  DEALLOCATE dispatchCursor;
  EXEC sys.sp_addextendedproperty @name=N'HotelOpsHousekeepingDispatch',@value=N'1.0.0';
 END;
 -- Validate actual structure and definitions on both first apply and every repeat.
 IF EXISTS(SELECT 1 FROM (VALUES (N'workday_assignments',N'first_floor_location_id',127),(N'workday_assignments',N'second_floor_location_id',127),
 (N'work_assignments',N'workday_assignment_id',127),(N'work_assignments',N'is_cross_floor_support',104)) e(table_name,column_name,type_id)
 LEFT JOIN sys.columns c ON c.object_id=OBJECT_ID(N'dbo.'+e.table_name) AND c.name=e.column_name
 WHERE c.column_id IS NULL OR c.system_type_id<>e.type_id OR c.is_nullable<>1 OR c.default_object_id<>0)
 THROW 51964,'Housekeeping column contract differs.',1;
 IF EXISTS(SELECT 1 FROM @dispatchTriggers e LEFT JOIN sys.triggers t ON t.name=e.name AND t.parent_id=OBJECT_ID(N'dbo.'+e.parent_table)
 LEFT JOIN sys.sql_modules m ON m.object_id=t.object_id
 WHERE t.object_id IS NULL OR m.definition IS NULL OR m.uses_ansi_nulls<>1 OR m.uses_quoted_identifier<>1
 OR REPLACE(m.definition,NCHAR(13),N'') COLLATE Latin1_General_100_BIN2<>REPLACE(e.definition,NCHAR(13),N'') COLLATE Latin1_General_100_BIN2)
 THROW 51964,'Housekeeping trigger definitions differ from reviewed contract.',1;
 IF EXISTS(SELECT 1 FROM (VALUES (N'FK_workday_first_floor',N'workday_assignments',N'first_floor_location_id',N'locations',N'location_id'),
 (N'FK_workday_second_floor',N'workday_assignments',N'second_floor_location_id',N'locations',N'location_id'),
 (N'FK_work_assignment_workday',N'work_assignments',N'workday_assignment_id',N'workday_assignments',N'assignment_id')) e(name,parent_table,parent_column,target_table,target_column)
 LEFT JOIN sys.foreign_keys fk ON fk.name=e.name AND fk.parent_object_id=OBJECT_ID(N'dbo.'+e.parent_table)
 LEFT JOIN sys.foreign_key_columns fc ON fc.constraint_object_id=fk.object_id
 WHERE fk.object_id IS NULL OR fc.parent_column_id<>COLUMNPROPERTY(OBJECT_ID(N'dbo.'+e.parent_table),e.parent_column,'ColumnId')
 OR fc.referenced_object_id<>OBJECT_ID(N'dbo.'+e.target_table)
 OR fc.referenced_column_id<>COLUMNPROPERTY(OBJECT_ID(N'dbo.'+e.target_table),e.target_column,'ColumnId')
 OR fk.delete_referential_action<>0 OR fk.update_referential_action<>0)
 THROW 51964,'Housekeeping foreign key contract differs.',1;
 IF EXISTS(SELECT 1 FROM (VALUES
 (N'CK_workday_floor_pair',N'workday_assignments',N'second_floor_location_id IS NULL OR (first_floor_location_id IS NOT NULL AND first_floor_location_id<>second_floor_location_id)'),
 (N'CK_work_assignment_dispatch',N'work_assignments',N'(workday_assignment_id IS NULL AND is_cross_floor_support IS NULL) OR (workday_assignment_id IS NOT NULL AND is_cross_floor_support IS NOT NULL)')) e(name,parent_table,definition)
 LEFT JOIN sys.check_constraints c ON c.name=e.name AND c.parent_object_id=OBJECT_ID(N'dbo.'+e.parent_table)
 WHERE c.object_id IS NULL OR
 REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(c.definition,N' ',N''),N'[',N''),N']',N''),N'(',N''),N')',N''),NCHAR(13),N''),NCHAR(10),N'') COLLATE Latin1_General_100_BIN2
 <>REPLACE(REPLACE(REPLACE(e.definition,N' ',N''),N'(',N''),N')',N'') COLLATE Latin1_General_100_BIN2)
 THROW 51964,'Housekeeping check definitions differ from reviewed contract.',1;
 IF OBJECT_ID(N'dbo.CK_workday_floor_pair',N'C') IS NULL OR OBJECT_ID(N'dbo.CK_work_assignment_dispatch',N'C') IS NULL
 OR (SELECT COUNT(*) FROM sys.foreign_keys)<>237 OR (SELECT COUNT(*) FROM sys.check_constraints)<>119
 OR (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1)<>44
 OR EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.triggers WHERE parent_class=1 AND is_disabled=1)
 THROW 51964,'Housekeeping integrity guard contract differs.',1;
 COMMIT TRANSACTION;
 SELECT N'HOUSEKEEPING_DISPATCH_CONTRACT_PRESENT' result;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
