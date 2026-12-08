-- Database First schema delta for FinalDB + housekeeping dispatch 1.0.0.
-- No operational rows are rewritten. Configure the complete cycle through the API after applying.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
IF DB_NAME() COLLATE Latin1_General_100_BIN2<>N'$(DatabaseName)' OR DB_NAME() NOT LIKE N'HotelOpsCompact%'
 THROW 51965,'Exact reviewed Compact database required.',1;
IF NOT EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsCompactSchema' AND CONVERT(nvarchar(20),value)=N'3.0.0')
 OR NOT EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsHousekeepingDispatch' AND CONVERT(nvarchar(20),value)=N'1.0.0')
 THROW 51965,'FinalDB V3 and reviewed housekeeping dispatch foundation required.',1;
DECLARE @prior TABLE(name sysname PRIMARY KEY,parent_table sysname,definition nvarchar(max));
INSERT @prior VALUES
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
DECLARE @cycle TABLE(name sysname PRIMARY KEY,parent_table sysname,definition nvarchar(max));
INSERT @cycle VALUES
(N'TR_workday_shift_definition',N'workday_shifts',N'CREATE TRIGGER dbo.TR_workday_shift_definition ON dbo.workday_shifts AFTER INSERT,UPDATE,DELETE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM deleted d LEFT JOIN inserted i ON i.shift_id=d.shift_id
 WHERE EXISTS(SELECT 1 FROM dbo.workday_assignments a WHERE a.shift_id=d.shift_id)
 AND (i.shift_id IS NULL OR i.branch_id<>d.branch_id OR i.department_id<>d.department_id OR i.role_id<>d.role_id
 OR i.start_minute<>d.start_minute OR i.end_minute<>d.end_minute))
 THROW 51961,''Used shift definitions are immutable. Create a new future template.'',1;
 -- Allow retirement and metadata changes on historical templates, never new legacy hours.
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.roles r ON r.role_id=i.role_id
 LEFT JOIN deleted d ON d.shift_id=i.shift_id
 WHERE r.code=''HK_STAFF'' AND i.is_active=1
 AND (d.shift_id IS NULL OR d.is_active=0 OR i.branch_id<>d.branch_id OR i.department_id<>d.department_id
 OR i.role_id<>d.role_id OR i.start_minute<>d.start_minute OR i.end_minute<>d.end_minute)
 AND NOT ((i.start_minute=0 AND i.end_minute=540) OR (i.start_minute=480 AND i.end_minute=1020)
 OR (i.start_minute=960 AND i.end_minute=1500)))
 THROW 51961,''Active housekeeping templates require the three-shift 60-minute handover cycle.'',1;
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
 WHERE r.code=''HK_STAFF'' AND i.status<>''CANCELLED''
 AND NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id AND d.status<>''CANCELLED'')
 AND (s.is_active<>1 OR (SELECT COUNT(*) FROM dbo.workday_shifts p WHERE p.branch_id=s.branch_id
 AND p.department_id=s.department_id AND p.role_id=s.role_id AND p.is_active=1)<>3
 OR EXISTS(SELECT 1 FROM dbo.workday_shifts p WHERE p.branch_id=s.branch_id AND p.department_id=s.department_id
 AND p.role_id=s.role_id AND p.is_active=1 AND NOT ((p.start_minute=0 AND p.end_minute=540)
 OR (p.start_minute=480 AND p.end_minute=1020) OR (p.start_minute=960 AND p.end_minute=1500)))))
 THROW 51962,''New housekeeping duty requires the complete three-shift handover cycle.'',1;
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
 -- Serialize direct SQL writers as well as the API. Conflicts roll back the whole statement.
 DECLARE @lock int;
 EXEC @lock=sys.sp_getapplock @Resource=N''HotelOps.Workday'',@LockMode=''Exclusive'',@LockOwner=''Transaction'',@LockTimeout=15000;
 IF @lock<0 THROW 51962,''Workday overlap lock unavailable.'',1;
 -- Status-only updates do not introduce schedule conflicts.
 IF NOT EXISTS(SELECT 1 FROM inserted i WHERE i.status<>''CANCELLED''
 AND NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id AND d.status<>''CANCELLED'')) RETURN;
 -- BEGIN GENERATED CLDR TIME ZONES
 -- Unicode CLDR release-48 windowsZones + BCP47 aliases; no UTC fallback.
 -- Regenerate/check: node deployment/generate-cycle-timezones.mjs [--check]
 DECLARE @ianaWindows TABLE(iana nvarchar(128) COLLATE Latin1_General_100_CI_AS PRIMARY KEY,windows_name sysname);
 INSERT @ianaWindows(iana,windows_name) VALUES
 (N''Africa/Abidjan'',N''Greenwich Standard Time''),
 (N''Africa/Accra'',N''Greenwich Standard Time''),
 (N''Africa/Addis_Ababa'',N''E. Africa Standard Time''),
 (N''Africa/Algiers'',N''W. Central Africa Standard Time''),
 (N''Africa/Asmara'',N''E. Africa Standard Time''),
 (N''Africa/Asmera'',N''E. Africa Standard Time''),
 (N''Africa/Bamako'',N''Greenwich Standard Time''),
 (N''Africa/Bangui'',N''W. Central Africa Standard Time''),
 (N''Africa/Banjul'',N''Greenwich Standard Time''),
 (N''Africa/Bissau'',N''Greenwich Standard Time''),
 (N''Africa/Blantyre'',N''South Africa Standard Time''),
 (N''Africa/Brazzaville'',N''W. Central Africa Standard Time''),
 (N''Africa/Bujumbura'',N''South Africa Standard Time''),
 (N''Africa/Cairo'',N''Egypt Standard Time''),
 (N''Africa/Casablanca'',N''Morocco Standard Time''),
 (N''Africa/Ceuta'',N''Romance Standard Time''),
 (N''Africa/Conakry'',N''Greenwich Standard Time''),
 (N''Africa/Dakar'',N''Greenwich Standard Time''),
 (N''Africa/Dar_es_Salaam'',N''E. Africa Standard Time''),
 (N''Africa/Djibouti'',N''E. Africa Standard Time''),
 (N''Africa/Douala'',N''W. Central Africa Standard Time''),
 (N''Africa/El_Aaiun'',N''Morocco Standard Time''),
 (N''Africa/Freetown'',N''Greenwich Standard Time''),
 (N''Africa/Gaborone'',N''South Africa Standard Time''),
 (N''Africa/Harare'',N''South Africa Standard Time''),
 (N''Africa/Johannesburg'',N''South Africa Standard Time''),
 (N''Africa/Juba'',N''South Sudan Standard Time''),
 (N''Africa/Kampala'',N''E. Africa Standard Time''),
 (N''Africa/Khartoum'',N''Sudan Standard Time''),
 (N''Africa/Kigali'',N''South Africa Standard Time''),
 (N''Africa/Kinshasa'',N''W. Central Africa Standard Time''),
 (N''Africa/Lagos'',N''W. Central Africa Standard Time''),
 (N''Africa/Libreville'',N''W. Central Africa Standard Time''),
 (N''Africa/Lome'',N''Greenwich Standard Time''),
 (N''Africa/Luanda'',N''W. Central Africa Standard Time''),
 (N''Africa/Lubumbashi'',N''South Africa Standard Time''),
 (N''Africa/Lusaka'',N''South Africa Standard Time''),
 (N''Africa/Malabo'',N''W. Central Africa Standard Time''),
 (N''Africa/Maputo'',N''South Africa Standard Time''),
 (N''Africa/Maseru'',N''South Africa Standard Time''),
 (N''Africa/Mbabane'',N''South Africa Standard Time''),
 (N''Africa/Mogadishu'',N''E. Africa Standard Time''),
 (N''Africa/Monrovia'',N''Greenwich Standard Time''),
 (N''Africa/Nairobi'',N''E. Africa Standard Time''),
 (N''Africa/Ndjamena'',N''W. Central Africa Standard Time''),
 (N''Africa/Niamey'',N''W. Central Africa Standard Time''),
 (N''Africa/Nouakchott'',N''Greenwich Standard Time''),
 (N''Africa/Ouagadougou'',N''Greenwich Standard Time''),
 (N''Africa/Porto-Novo'',N''W. Central Africa Standard Time''),
 (N''Africa/Sao_Tome'',N''Sao Tome Standard Time''),
 (N''Africa/Timbuktu'',N''Greenwich Standard Time''),
 (N''Africa/Tripoli'',N''Libya Standard Time''),
 (N''Africa/Tunis'',N''W. Central Africa Standard Time''),
 (N''Africa/Windhoek'',N''Namibia Standard Time''),
 (N''America/Adak'',N''Aleutian Standard Time''),
 (N''America/Anchorage'',N''Alaskan Standard Time''),
 (N''America/Anguilla'',N''SA Western Standard Time''),
 (N''America/Antigua'',N''SA Western Standard Time''),
 (N''America/Araguaina'',N''Tocantins Standard Time''),
 (N''America/Argentina/Buenos_Aires'',N''Argentina Standard Time''),
 (N''America/Argentina/Catamarca'',N''Argentina Standard Time''),
 (N''America/Argentina/ComodRivadavia'',N''Argentina Standard Time''),
 (N''America/Argentina/Cordoba'',N''Argentina Standard Time''),
 (N''America/Argentina/Jujuy'',N''Argentina Standard Time''),
 (N''America/Argentina/La_Rioja'',N''Argentina Standard Time''),
 (N''America/Argentina/Mendoza'',N''Argentina Standard Time''),
 (N''America/Argentina/Rio_Gallegos'',N''Argentina Standard Time''),
 (N''America/Argentina/Salta'',N''Argentina Standard Time''),
 (N''America/Argentina/San_Juan'',N''Argentina Standard Time''),
 (N''America/Argentina/San_Luis'',N''Argentina Standard Time''),
 (N''America/Argentina/Tucuman'',N''Argentina Standard Time''),
 (N''America/Argentina/Ushuaia'',N''Argentina Standard Time''),
 (N''America/Aruba'',N''SA Western Standard Time''),
 (N''America/Asuncion'',N''Paraguay Standard Time''),
 (N''America/Atikokan'',N''SA Pacific Standard Time''),
 (N''America/Atka'',N''Aleutian Standard Time''),
 (N''America/Bahia'',N''Bahia Standard Time''),
 (N''America/Bahia_Banderas'',N''Central Standard Time (Mexico)''),
 (N''America/Barbados'',N''SA Western Standard Time''),
 (N''America/Belem'',N''SA Eastern Standard Time''),
 (N''America/Belize'',N''Central America Standard Time''),
 (N''America/Blanc-Sablon'',N''SA Western Standard Time''),
 (N''America/Boa_Vista'',N''SA Western Standard Time''),
 (N''America/Bogota'',N''SA Pacific Standard Time''),
 (N''America/Boise'',N''Mountain Standard Time''),
 (N''America/Buenos_Aires'',N''Argentina Standard Time''),
 (N''America/Cambridge_Bay'',N''Mountain Standard Time''),
 (N''America/Campo_Grande'',N''Central Brazilian Standard Time''),
 (N''America/Cancun'',N''Eastern Standard Time (Mexico)''),
 (N''America/Caracas'',N''Venezuela Standard Time''),
 (N''America/Catamarca'',N''Argentina Standard Time''),
 (N''America/Cayenne'',N''SA Eastern Standard Time''),
 (N''America/Cayman'',N''SA Pacific Standard Time''),
 (N''America/Chicago'',N''Central Standard Time''),
 (N''America/Chihuahua'',N''Central Standard Time (Mexico)''),
 (N''America/Ciudad_Juarez'',N''Mountain Standard Time''),
 (N''America/Coral_Harbour'',N''SA Pacific Standard Time''),
 (N''America/Cordoba'',N''Argentina Standard Time''),
 (N''America/Costa_Rica'',N''Central America Standard Time''),
 (N''America/Coyhaique'',N''Magallanes Standard Time''),
 (N''America/Creston'',N''US Mountain Standard Time''),
 (N''America/Cuiaba'',N''Central Brazilian Standard Time''),
 (N''America/Curacao'',N''SA Western Standard Time''),
 (N''America/Danmarkshavn'',N''Greenwich Standard Time''),
 (N''America/Dawson'',N''Yukon Standard Time''),
 (N''America/Dawson_Creek'',N''US Mountain Standard Time''),
 (N''America/Denver'',N''Mountain Standard Time''),
 (N''America/Detroit'',N''Eastern Standard Time''),
 (N''America/Dominica'',N''SA Western Standard Time''),
 (N''America/Edmonton'',N''Mountain Standard Time''),
 (N''America/Eirunepe'',N''SA Pacific Standard Time''),
 (N''America/El_Salvador'',N''Central America Standard Time''),
 (N''America/Ensenada'',N''Pacific Standard Time (Mexico)''),
 (N''America/Fort_Nelson'',N''US Mountain Standard Time''),
 (N''America/Fort_Wayne'',N''US Eastern Standard Time''),
 (N''America/Fortaleza'',N''SA Eastern Standard Time''),
 (N''America/Glace_Bay'',N''Atlantic Standard Time''),
 (N''America/Godthab'',N''Greenland Standard Time''),
 (N''America/Goose_Bay'',N''Atlantic Standard Time''),
 (N''America/Grand_Turk'',N''Turks And Caicos Standard Time''),
 (N''America/Grenada'',N''SA Western Standard Time''),
 (N''America/Guadeloupe'',N''SA Western Standard Time''),
 (N''America/Guatemala'',N''Central America Standard Time''),
 (N''America/Guayaquil'',N''SA Pacific Standard Time''),
 (N''America/Guyana'',N''SA Western Standard Time''),
 (N''America/Halifax'',N''Atlantic Standard Time''),
 (N''America/Havana'',N''Cuba Standard Time''),
 (N''America/Hermosillo'',N''US Mountain Standard Time''),
 (N''America/Indiana/Indianapolis'',N''US Eastern Standard Time''),
 (N''America/Indiana/Knox'',N''Central Standard Time''),
 (N''America/Indiana/Marengo'',N''US Eastern Standard Time''),
 (N''America/Indiana/Petersburg'',N''Eastern Standard Time''),
 (N''America/Indiana/Tell_City'',N''Central Standard Time''),
 (N''America/Indiana/Vevay'',N''US Eastern Standard Time''),
 (N''America/Indiana/Vincennes'',N''Eastern Standard Time''),
 (N''America/Indiana/Winamac'',N''Eastern Standard Time''),
 (N''America/Indianapolis'',N''US Eastern Standard Time''),
 (N''America/Inuvik'',N''Mountain Standard Time''),
 (N''America/Iqaluit'',N''Eastern Standard Time''),
 (N''America/Jamaica'',N''SA Pacific Standard Time''),
 (N''America/Jujuy'',N''Argentina Standard Time''),
 (N''America/Juneau'',N''Alaskan Standard Time''),
 (N''America/Kentucky/Louisville'',N''Eastern Standard Time''),
 (N''America/Kentucky/Monticello'',N''Eastern Standard Time''),
 (N''America/Knox_IN'',N''Central Standard Time''),
 (N''America/Kralendijk'',N''SA Western Standard Time''),
 (N''America/La_Paz'',N''SA Western Standard Time''),
 (N''America/Lima'',N''SA Pacific Standard Time''),
 (N''America/Los_Angeles'',N''Pacific Standard Time''),
 (N''America/Louisville'',N''Eastern Standard Time''),
 (N''America/Lower_Princes'',N''SA Western Standard Time''),
 (N''America/Maceio'',N''SA Eastern Standard Time''),
 (N''America/Managua'',N''Central America Standard Time''),
 (N''America/Manaus'',N''SA Western Standard Time''),
 (N''America/Marigot'',N''SA Western Standard Time''),
 (N''America/Martinique'',N''SA Western Standard Time''),
 (N''America/Matamoros'',N''Central Standard Time''),
 (N''America/Mazatlan'',N''Mountain Standard Time (Mexico)''),
 (N''America/Mendoza'',N''Argentina Standard Time''),
 (N''America/Menominee'',N''Central Standard Time''),
 (N''America/Merida'',N''Central Standard Time (Mexico)''),
 (N''America/Metlakatla'',N''Alaskan Standard Time''),
 (N''America/Mexico_City'',N''Central Standard Time (Mexico)''),
 (N''America/Miquelon'',N''Saint Pierre Standard Time''),
 (N''America/Moncton'',N''Atlantic Standard Time''),
 (N''America/Monterrey'',N''Central Standard Time (Mexico)''),
 (N''America/Montevideo'',N''Montevideo Standard Time''),
 (N''America/Montreal'',N''Eastern Standard Time''),
 (N''America/Montserrat'',N''SA Western Standard Time''),
 (N''America/Nassau'',N''Eastern Standard Time''),
 (N''America/New_York'',N''Eastern Standard Time''),
 (N''America/Nipigon'',N''Eastern Standard Time''),
 (N''America/Nome'',N''Alaskan Standard Time''),
 (N''America/Noronha'',N''UTC-02''),
 (N''America/North_Dakota/Beulah'',N''Central Standard Time''),
 (N''America/North_Dakota/Center'',N''Central Standard Time''),
 (N''America/North_Dakota/New_Salem'',N''Central Standard Time''),
 (N''America/Nuuk'',N''Greenland Standard Time''),
 (N''America/Ojinaga'',N''Central Standard Time''),
 (N''America/Panama'',N''SA Pacific Standard Time''),
 (N''America/Pangnirtung'',N''Eastern Standard Time''),
 (N''America/Paramaribo'',N''SA Eastern Standard Time''),
 (N''America/Phoenix'',N''US Mountain Standard Time''),
 (N''America/Port-au-Prince'',N''Haiti Standard Time''),
 (N''America/Port_of_Spain'',N''SA Western Standard Time''),
 (N''America/Porto_Acre'',N''SA Pacific Standard Time''),
 (N''America/Porto_Velho'',N''SA Western Standard Time''),
 (N''America/Puerto_Rico'',N''SA Western Standard Time''),
 (N''America/Punta_Arenas'',N''Magallanes Standard Time''),
 (N''America/Rainy_River'',N''Central Standard Time''),
 (N''America/Rankin_Inlet'',N''Central Standard Time''),
 (N''America/Recife'',N''SA Eastern Standard Time''),
 (N''America/Regina'',N''Canada Central Standard Time''),
 (N''America/Resolute'',N''Central Standard Time''),
 (N''America/Rio_Branco'',N''SA Pacific Standard Time''),
 (N''America/Rosario'',N''Argentina Standard Time''),
 (N''America/Santa_Isabel'',N''Pacific Standard Time (Mexico)''),
 (N''America/Santarem'',N''SA Eastern Standard Time''),
 (N''America/Santiago'',N''Pacific SA Standard Time''),
 (N''America/Santo_Domingo'',N''SA Western Standard Time''),
 (N''America/Sao_Paulo'',N''E. South America Standard Time''),
 (N''America/Scoresbysund'',N''Azores Standard Time''),
 (N''America/Shiprock'',N''Mountain Standard Time''),
 (N''America/Sitka'',N''Alaskan Standard Time''),
 (N''America/St_Barthelemy'',N''SA Western Standard Time''),
 (N''America/St_Johns'',N''Newfoundland Standard Time''),
 (N''America/St_Kitts'',N''SA Western Standard Time''),
 (N''America/St_Lucia'',N''SA Western Standard Time''),
 (N''America/St_Thomas'',N''SA Western Standard Time''),
 (N''America/St_Vincent'',N''SA Western Standard Time''),
 (N''America/Swift_Current'',N''Canada Central Standard Time''),
 (N''America/Tegucigalpa'',N''Central America Standard Time''),
 (N''America/Thule'',N''Atlantic Standard Time''),
 (N''America/Thunder_Bay'',N''Eastern Standard Time''),
 (N''America/Tijuana'',N''Pacific Standard Time (Mexico)''),
 (N''America/Toronto'',N''Eastern Standard Time''),
 (N''America/Tortola'',N''SA Western Standard Time''),
 (N''America/Vancouver'',N''Pacific Standard Time''),
 (N''America/Virgin'',N''SA Western Standard Time''),
 (N''America/Whitehorse'',N''Yukon Standard Time''),
 (N''America/Winnipeg'',N''Central Standard Time''),
 (N''America/Yakutat'',N''Alaskan Standard Time''),
 (N''America/Yellowknife'',N''Mountain Standard Time''),
 (N''Antarctica/Casey'',N''Central Pacific Standard Time''),
 (N''Antarctica/Davis'',N''SE Asia Standard Time''),
 (N''Antarctica/DumontDUrville'',N''West Pacific Standard Time''),
 (N''Antarctica/Macquarie'',N''Tasmania Standard Time''),
 (N''Antarctica/Mawson'',N''West Asia Standard Time''),
 (N''Antarctica/McMurdo'',N''New Zealand Standard Time''),
 (N''Antarctica/Palmer'',N''SA Eastern Standard Time''),
 (N''Antarctica/Rothera'',N''SA Eastern Standard Time''),
 (N''Antarctica/South_Pole'',N''New Zealand Standard Time''),
 (N''Antarctica/Syowa'',N''E. Africa Standard Time''),
 (N''Antarctica/Vostok'',N''Central Asia Standard Time''),
 (N''Arctic/Longyearbyen'',N''W. Europe Standard Time''),
 (N''Asia/Aden'',N''Arab Standard Time''),
 (N''Asia/Almaty'',N''West Asia Standard Time''),
 (N''Asia/Amman'',N''Jordan Standard Time''),
 (N''Asia/Anadyr'',N''Russia Time Zone 11''),
 (N''Asia/Aqtau'',N''West Asia Standard Time''),
 (N''Asia/Aqtobe'',N''West Asia Standard Time''),
 (N''Asia/Ashgabat'',N''West Asia Standard Time''),
 (N''Asia/Ashkhabad'',N''West Asia Standard Time''),
 (N''Asia/Atyrau'',N''West Asia Standard Time''),
 (N''Asia/Baghdad'',N''Arabic Standard Time''),
 (N''Asia/Bahrain'',N''Arab Standard Time''),
 (N''Asia/Baku'',N''Azerbaijan Standard Time''),
 (N''Asia/Bangkok'',N''SE Asia Standard Time''),
 (N''Asia/Barnaul'',N''Altai Standard Time''),
 (N''Asia/Beirut'',N''Middle East Standard Time''),
 (N''Asia/Bishkek'',N''Central Asia Standard Time''),
 (N''Asia/Brunei'',N''Singapore Standard Time''),
 (N''Asia/Calcutta'',N''India Standard Time''),
 (N''Asia/Chita'',N''Transbaikal Standard Time''),
 (N''Asia/Choibalsan'',N''Ulaanbaatar Standard Time''),
 (N''Asia/Chongqing'',N''China Standard Time''),
 (N''Asia/Chungking'',N''China Standard Time''),
 (N''Asia/Colombo'',N''Sri Lanka Standard Time''),
 (N''Asia/Dacca'',N''Bangladesh Standard Time''),
 (N''Asia/Damascus'',N''Syria Standard Time''),
 (N''Asia/Dhaka'',N''Bangladesh Standard Time''),
 (N''Asia/Dili'',N''Tokyo Standard Time''),
 (N''Asia/Dubai'',N''Arabian Standard Time''),
 (N''Asia/Dushanbe'',N''West Asia Standard Time''),
 (N''Asia/Famagusta'',N''GTB Standard Time''),
 (N''Asia/Gaza'',N''West Bank Standard Time''),
 (N''Asia/Harbin'',N''China Standard Time''),
 (N''Asia/Hebron'',N''West Bank Standard Time''),
 (N''Asia/Ho_Chi_Minh'',N''SE Asia Standard Time''),
 (N''Asia/Hong_Kong'',N''China Standard Time''),
 (N''Asia/Hovd'',N''W. Mongolia Standard Time''),
 (N''Asia/Irkutsk'',N''North Asia East Standard Time''),
 (N''Asia/Istanbul'',N''Turkey Standard Time''),
 (N''Asia/Jakarta'',N''SE Asia Standard Time''),
 (N''Asia/Jayapura'',N''Tokyo Standard Time''),
 (N''Asia/Jerusalem'',N''Israel Standard Time''),
 (N''Asia/Kabul'',N''Afghanistan Standard Time''),
 (N''Asia/Kamchatka'',N''Russia Time Zone 11''),
 (N''Asia/Karachi'',N''Pakistan Standard Time''),
 (N''Asia/Kashgar'',N''Central Asia Standard Time''),
 (N''Asia/Kathmandu'',N''Nepal Standard Time''),
 (N''Asia/Katmandu'',N''Nepal Standard Time''),
 (N''Asia/Khandyga'',N''Yakutsk Standard Time''),
 (N''Asia/Kolkata'',N''India Standard Time''),
 (N''Asia/Krasnoyarsk'',N''North Asia Standard Time''),
 (N''Asia/Kuala_Lumpur'',N''Singapore Standard Time''),
 (N''Asia/Kuching'',N''Singapore Standard Time''),
 (N''Asia/Kuwait'',N''Arab Standard Time''),
 (N''Asia/Macao'',N''China Standard Time''),
 (N''Asia/Macau'',N''China Standard Time''),
 (N''Asia/Magadan'',N''Magadan Standard Time''),
 (N''Asia/Makassar'',N''Singapore Standard Time''),
 (N''Asia/Manila'',N''Singapore Standard Time''),
 (N''Asia/Muscat'',N''Arabian Standard Time''),
 (N''Asia/Nicosia'',N''GTB Standard Time''),
 (N''Asia/Novokuznetsk'',N''North Asia Standard Time''),
 (N''Asia/Novosibirsk'',N''N. Central Asia Standard Time''),
 (N''Asia/Omsk'',N''Omsk Standard Time''),
 (N''Asia/Oral'',N''West Asia Standard Time''),
 (N''Asia/Phnom_Penh'',N''SE Asia Standard Time''),
 (N''Asia/Pontianak'',N''SE Asia Standard Time''),
 (N''Asia/Pyongyang'',N''North Korea Standard Time''),
 (N''Asia/Qatar'',N''Arab Standard Time''),
 (N''Asia/Qostanay'',N''West Asia Standard Time''),
 (N''Asia/Qyzylorda'',N''Qyzylorda Standard Time''),
 (N''Asia/Rangoon'',N''Myanmar Standard Time''),
 (N''Asia/Riyadh'',N''Arab Standard Time''),
 (N''Asia/Saigon'',N''SE Asia Standard Time''),
 (N''Asia/Sakhalin'',N''Sakhalin Standard Time''),
 (N''Asia/Samarkand'',N''West Asia Standard Time''),
 (N''Asia/Seoul'',N''Korea Standard Time''),
 (N''Asia/Shanghai'',N''China Standard Time''),
 (N''Asia/Singapore'',N''Singapore Standard Time''),
 (N''Asia/Srednekolymsk'',N''Russia Time Zone 10''),
 (N''Asia/Taipei'',N''Taipei Standard Time''),
 (N''Asia/Tashkent'',N''West Asia Standard Time''),
 (N''Asia/Tbilisi'',N''Georgian Standard Time''),
 (N''Asia/Tehran'',N''Iran Standard Time''),
 (N''Asia/Tel_Aviv'',N''Israel Standard Time''),
 (N''Asia/Thimbu'',N''Bangladesh Standard Time''),
 (N''Asia/Thimphu'',N''Bangladesh Standard Time''),
 (N''Asia/Tokyo'',N''Tokyo Standard Time''),
 (N''Asia/Tomsk'',N''Tomsk Standard Time''),
 (N''Asia/Ujung_Pandang'',N''Singapore Standard Time''),
 (N''Asia/Ulaanbaatar'',N''Ulaanbaatar Standard Time''),
 (N''Asia/Ulan_Bator'',N''Ulaanbaatar Standard Time''),
 (N''Asia/Urumqi'',N''Central Asia Standard Time''),
 (N''Asia/Ust-Nera'',N''Vladivostok Standard Time''),
 (N''Asia/Vientiane'',N''SE Asia Standard Time''),
 (N''Asia/Vladivostok'',N''Vladivostok Standard Time''),
 (N''Asia/Yakutsk'',N''Yakutsk Standard Time''),
 (N''Asia/Yangon'',N''Myanmar Standard Time''),
 (N''Asia/Yekaterinburg'',N''Ekaterinburg Standard Time''),
 (N''Asia/Yerevan'',N''Caucasus Standard Time''),
 (N''Atlantic/Azores'',N''Azores Standard Time''),
 (N''Atlantic/Bermuda'',N''Atlantic Standard Time''),
 (N''Atlantic/Canary'',N''GMT Standard Time''),
 (N''Atlantic/Cape_Verde'',N''Cape Verde Standard Time''),
 (N''Atlantic/Faeroe'',N''GMT Standard Time''),
 (N''Atlantic/Faroe'',N''GMT Standard Time''),
 (N''Atlantic/Jan_Mayen'',N''W. Europe Standard Time''),
 (N''Atlantic/Madeira'',N''GMT Standard Time''),
 (N''Atlantic/Reykjavik'',N''Greenwich Standard Time''),
 (N''Atlantic/South_Georgia'',N''UTC-02''),
 (N''Atlantic/St_Helena'',N''Greenwich Standard Time''),
 (N''Atlantic/Stanley'',N''SA Eastern Standard Time''),
 (N''Australia/ACT'',N''AUS Eastern Standard Time''),
 (N''Australia/Adelaide'',N''Cen. Australia Standard Time''),
 (N''Australia/Brisbane'',N''E. Australia Standard Time''),
 (N''Australia/Broken_Hill'',N''Cen. Australia Standard Time''),
 (N''Australia/Canberra'',N''AUS Eastern Standard Time''),
 (N''Australia/Currie'',N''Tasmania Standard Time''),
 (N''Australia/Darwin'',N''AUS Central Standard Time''),
 (N''Australia/Eucla'',N''Aus Central W. Standard Time''),
 (N''Australia/Hobart'',N''Tasmania Standard Time''),
 (N''Australia/LHI'',N''Lord Howe Standard Time''),
 (N''Australia/Lindeman'',N''E. Australia Standard Time''),
 (N''Australia/Lord_Howe'',N''Lord Howe Standard Time''),
 (N''Australia/Melbourne'',N''AUS Eastern Standard Time''),
 (N''Australia/NSW'',N''AUS Eastern Standard Time''),
 (N''Australia/North'',N''AUS Central Standard Time''),
 (N''Australia/Perth'',N''W. Australia Standard Time''),
 (N''Australia/Queensland'',N''E. Australia Standard Time''),
 (N''Australia/South'',N''Cen. Australia Standard Time''),
 (N''Australia/Sydney'',N''AUS Eastern Standard Time''),
 (N''Australia/Tasmania'',N''Tasmania Standard Time''),
 (N''Australia/Victoria'',N''AUS Eastern Standard Time''),
 (N''Australia/West'',N''W. Australia Standard Time''),
 (N''Australia/Yancowinna'',N''Cen. Australia Standard Time''),
 (N''Brazil/Acre'',N''SA Pacific Standard Time''),
 (N''Brazil/DeNoronha'',N''UTC-02''),
 (N''Brazil/East'',N''E. South America Standard Time''),
 (N''Brazil/West'',N''SA Western Standard Time''),
 (N''CET'',N''Romance Standard Time''),
 (N''CST6CDT'',N''Central Standard Time''),
 (N''Canada/Atlantic'',N''Atlantic Standard Time''),
 (N''Canada/Central'',N''Central Standard Time''),
 (N''Canada/East-Saskatchewan'',N''Canada Central Standard Time''),
 (N''Canada/Eastern'',N''Eastern Standard Time''),
 (N''Canada/Mountain'',N''Mountain Standard Time''),
 (N''Canada/Newfoundland'',N''Newfoundland Standard Time''),
 (N''Canada/Pacific'',N''Pacific Standard Time''),
 (N''Canada/Saskatchewan'',N''Canada Central Standard Time''),
 (N''Canada/Yukon'',N''Yukon Standard Time''),
 (N''Chile/Continental'',N''Pacific SA Standard Time''),
 (N''Chile/EasterIsland'',N''Easter Island Standard Time''),
 (N''Cuba'',N''Cuba Standard Time''),
 (N''EET'',N''GTB Standard Time''),
 (N''EST'',N''SA Pacific Standard Time''),
 (N''EST5EDT'',N''Eastern Standard Time''),
 (N''Egypt'',N''Egypt Standard Time''),
 (N''Eire'',N''GMT Standard Time''),
 (N''Etc/GMT'',N''UTC''),
 (N''Etc/GMT+0'',N''UTC''),
 (N''Etc/GMT+1'',N''Cape Verde Standard Time''),
 (N''Etc/GMT+10'',N''Hawaiian Standard Time''),
 (N''Etc/GMT+11'',N''UTC-11''),
 (N''Etc/GMT+12'',N''Dateline Standard Time''),
 (N''Etc/GMT+2'',N''UTC-02''),
 (N''Etc/GMT+3'',N''SA Eastern Standard Time''),
 (N''Etc/GMT+4'',N''SA Western Standard Time''),
 (N''Etc/GMT+5'',N''SA Pacific Standard Time''),
 (N''Etc/GMT+6'',N''Central America Standard Time''),
 (N''Etc/GMT+7'',N''US Mountain Standard Time''),
 (N''Etc/GMT+8'',N''UTC-08''),
 (N''Etc/GMT+9'',N''UTC-09''),
 (N''Etc/GMT-0'',N''UTC''),
 (N''Etc/GMT-1'',N''W. Central Africa Standard Time''),
 (N''Etc/GMT-10'',N''West Pacific Standard Time''),
 (N''Etc/GMT-11'',N''Central Pacific Standard Time''),
 (N''Etc/GMT-12'',N''UTC+12''),
 (N''Etc/GMT-13'',N''UTC+13''),
 (N''Etc/GMT-14'',N''Line Islands Standard Time''),
 (N''Etc/GMT-2'',N''South Africa Standard Time''),
 (N''Etc/GMT-3'',N''E. Africa Standard Time''),
 (N''Etc/GMT-4'',N''Arabian Standard Time''),
 (N''Etc/GMT-5'',N''West Asia Standard Time''),
 (N''Etc/GMT-6'',N''Central Asia Standard Time''),
 (N''Etc/GMT-7'',N''SE Asia Standard Time''),
 (N''Etc/GMT-8'',N''Singapore Standard Time''),
 (N''Etc/GMT-9'',N''Tokyo Standard Time''),
 (N''Etc/GMT0'',N''UTC''),
 (N''Etc/Greenwich'',N''UTC''),
 (N''Etc/UCT'',N''UTC''),
 (N''Etc/UTC'',N''UTC''),
 (N''Etc/Universal'',N''UTC''),
 (N''Etc/Zulu'',N''UTC''),
 (N''Europe/Amsterdam'',N''W. Europe Standard Time''),
 (N''Europe/Andorra'',N''W. Europe Standard Time''),
 (N''Europe/Astrakhan'',N''Astrakhan Standard Time''),
 (N''Europe/Athens'',N''GTB Standard Time''),
 (N''Europe/Belfast'',N''GMT Standard Time''),
 (N''Europe/Belgrade'',N''Central Europe Standard Time''),
 (N''Europe/Berlin'',N''W. Europe Standard Time''),
 (N''Europe/Bratislava'',N''Central Europe Standard Time''),
 (N''Europe/Brussels'',N''Romance Standard Time''),
 (N''Europe/Bucharest'',N''GTB Standard Time''),
 (N''Europe/Budapest'',N''Central Europe Standard Time''),
 (N''Europe/Busingen'',N''W. Europe Standard Time''),
 (N''Europe/Chisinau'',N''E. Europe Standard Time''),
 (N''Europe/Copenhagen'',N''Romance Standard Time''),
 (N''Europe/Dublin'',N''GMT Standard Time''),
 (N''Europe/Gibraltar'',N''W. Europe Standard Time''),
 (N''Europe/Guernsey'',N''GMT Standard Time''),
 (N''Europe/Helsinki'',N''FLE Standard Time''),
 (N''Europe/Isle_of_Man'',N''GMT Standard Time''),
 (N''Europe/Istanbul'',N''Turkey Standard Time''),
 (N''Europe/Jersey'',N''GMT Standard Time''),
 (N''Europe/Kaliningrad'',N''Kaliningrad Standard Time''),
 (N''Europe/Kiev'',N''FLE Standard Time''),
 (N''Europe/Kirov'',N''Russian Standard Time''),
 (N''Europe/Kyiv'',N''FLE Standard Time''),
 (N''Europe/Lisbon'',N''GMT Standard Time''),
 (N''Europe/Ljubljana'',N''Central Europe Standard Time''),
 (N''Europe/London'',N''GMT Standard Time''),
 (N''Europe/Luxembourg'',N''W. Europe Standard Time''),
 (N''Europe/Madrid'',N''Romance Standard Time''),
 (N''Europe/Malta'',N''W. Europe Standard Time''),
 (N''Europe/Mariehamn'',N''FLE Standard Time''),
 (N''Europe/Minsk'',N''Belarus Standard Time''),
 (N''Europe/Monaco'',N''W. Europe Standard Time''),
 (N''Europe/Moscow'',N''Russian Standard Time''),
 (N''Europe/Nicosia'',N''GTB Standard Time''),
 (N''Europe/Oslo'',N''W. Europe Standard Time''),
 (N''Europe/Paris'',N''Romance Standard Time''),
 (N''Europe/Podgorica'',N''Central Europe Standard Time''),
 (N''Europe/Prague'',N''Central Europe Standard Time''),
 (N''Europe/Riga'',N''FLE Standard Time''),
 (N''Europe/Rome'',N''W. Europe Standard Time''),
 (N''Europe/Samara'',N''Russia Time Zone 3''),
 (N''Europe/San_Marino'',N''W. Europe Standard Time''),
 (N''Europe/Sarajevo'',N''Central European Standard Time''),
 (N''Europe/Saratov'',N''Saratov Standard Time''),
 (N''Europe/Simferopol'',N''Russian Standard Time''),
 (N''Europe/Skopje'',N''Central European Standard Time''),
 (N''Europe/Sofia'',N''FLE Standard Time''),
 (N''Europe/Stockholm'',N''W. Europe Standard Time''),
 (N''Europe/Tallinn'',N''FLE Standard Time''),
 (N''Europe/Tirane'',N''Central Europe Standard Time''),
 (N''Europe/Tiraspol'',N''E. Europe Standard Time''),
 (N''Europe/Ulyanovsk'',N''Astrakhan Standard Time''),
 (N''Europe/Uzhgorod'',N''FLE Standard Time''),
 (N''Europe/Vaduz'',N''W. Europe Standard Time''),
 (N''Europe/Vatican'',N''W. Europe Standard Time''),
 (N''Europe/Vienna'',N''W. Europe Standard Time''),
 (N''Europe/Vilnius'',N''FLE Standard Time''),
 (N''Europe/Volgograd'',N''Volgograd Standard Time''),
 (N''Europe/Warsaw'',N''Central European Standard Time''),
 (N''Europe/Zagreb'',N''Central European Standard Time''),
 (N''Europe/Zaporozhye'',N''FLE Standard Time''),
 (N''Europe/Zurich'',N''W. Europe Standard Time''),
 (N''GB'',N''GMT Standard Time''),
 (N''GB-Eire'',N''GMT Standard Time''),
 (N''GMT'',N''UTC''),
 (N''GMT+0'',N''UTC''),
 (N''GMT-0'',N''UTC''),
 (N''GMT0'',N''UTC''),
 (N''Greenwich'',N''UTC''),
 (N''HST'',N''Hawaiian Standard Time''),
 (N''Hongkong'',N''China Standard Time''),
 (N''Iceland'',N''Greenwich Standard Time''),
 (N''Indian/Antananarivo'',N''E. Africa Standard Time''),
 (N''Indian/Chagos'',N''Central Asia Standard Time''),
 (N''Indian/Christmas'',N''SE Asia Standard Time''),
 (N''Indian/Cocos'',N''Myanmar Standard Time''),
 (N''Indian/Comoro'',N''E. Africa Standard Time''),
 (N''Indian/Kerguelen'',N''West Asia Standard Time''),
 (N''Indian/Mahe'',N''Mauritius Standard Time''),
 (N''Indian/Maldives'',N''West Asia Standard Time''),
 (N''Indian/Mauritius'',N''Mauritius Standard Time''),
 (N''Indian/Mayotte'',N''E. Africa Standard Time''),
 (N''Indian/Reunion'',N''Mauritius Standard Time''),
 (N''Iran'',N''Iran Standard Time''),
 (N''Israel'',N''Israel Standard Time''),
 (N''Jamaica'',N''SA Pacific Standard Time''),
 (N''Japan'',N''Tokyo Standard Time''),
 (N''Kwajalein'',N''UTC+12''),
 (N''Libya'',N''Libya Standard Time''),
 (N''MET'',N''Romance Standard Time''),
 (N''MST'',N''US Mountain Standard Time''),
 (N''MST7MDT'',N''Mountain Standard Time''),
 (N''Mexico/BajaNorte'',N''Pacific Standard Time (Mexico)''),
 (N''Mexico/BajaSur'',N''Mountain Standard Time (Mexico)''),
 (N''Mexico/General'',N''Central Standard Time (Mexico)''),
 (N''NZ'',N''New Zealand Standard Time''),
 (N''NZ-CHAT'',N''Chatham Islands Standard Time''),
 (N''Navajo'',N''Mountain Standard Time''),
 (N''PRC'',N''China Standard Time''),
 (N''PST8PDT'',N''Pacific Standard Time''),
 (N''Pacific/Apia'',N''Samoa Standard Time''),
 (N''Pacific/Auckland'',N''New Zealand Standard Time''),
 (N''Pacific/Bougainville'',N''Bougainville Standard Time''),
 (N''Pacific/Chatham'',N''Chatham Islands Standard Time''),
 (N''Pacific/Chuuk'',N''West Pacific Standard Time''),
 (N''Pacific/Easter'',N''Easter Island Standard Time''),
 (N''Pacific/Efate'',N''Central Pacific Standard Time''),
 (N''Pacific/Enderbury'',N''UTC+13''),
 (N''Pacific/Fakaofo'',N''UTC+13''),
 (N''Pacific/Fiji'',N''Fiji Standard Time''),
 (N''Pacific/Funafuti'',N''UTC+12''),
 (N''Pacific/Galapagos'',N''Central America Standard Time''),
 (N''Pacific/Gambier'',N''UTC-09''),
 (N''Pacific/Guadalcanal'',N''Central Pacific Standard Time''),
 (N''Pacific/Guam'',N''West Pacific Standard Time''),
 (N''Pacific/Honolulu'',N''Hawaiian Standard Time''),
 (N''Pacific/Johnston'',N''Hawaiian Standard Time''),
 (N''Pacific/Kanton'',N''UTC+13''),
 (N''Pacific/Kiritimati'',N''Line Islands Standard Time''),
 (N''Pacific/Kosrae'',N''Central Pacific Standard Time''),
 (N''Pacific/Kwajalein'',N''UTC+12''),
 (N''Pacific/Majuro'',N''UTC+12''),
 (N''Pacific/Marquesas'',N''Marquesas Standard Time''),
 (N''Pacific/Midway'',N''UTC-11''),
 (N''Pacific/Nauru'',N''UTC+12''),
 (N''Pacific/Niue'',N''UTC-11''),
 (N''Pacific/Norfolk'',N''Norfolk Standard Time''),
 (N''Pacific/Noumea'',N''Central Pacific Standard Time''),
 (N''Pacific/Pago_Pago'',N''UTC-11''),
 (N''Pacific/Palau'',N''Tokyo Standard Time''),
 (N''Pacific/Pitcairn'',N''UTC-08''),
 (N''Pacific/Pohnpei'',N''Central Pacific Standard Time''),
 (N''Pacific/Ponape'',N''Central Pacific Standard Time''),
 (N''Pacific/Port_Moresby'',N''West Pacific Standard Time''),
 (N''Pacific/Rarotonga'',N''Hawaiian Standard Time''),
 (N''Pacific/Saipan'',N''West Pacific Standard Time''),
 (N''Pacific/Samoa'',N''UTC-11''),
 (N''Pacific/Tahiti'',N''Hawaiian Standard Time''),
 (N''Pacific/Tarawa'',N''UTC+12''),
 (N''Pacific/Tongatapu'',N''Tonga Standard Time''),
 (N''Pacific/Truk'',N''West Pacific Standard Time''),
 (N''Pacific/Wake'',N''UTC+12''),
 (N''Pacific/Wallis'',N''UTC+12''),
 (N''Pacific/Yap'',N''West Pacific Standard Time''),
 (N''Poland'',N''Central European Standard Time''),
 (N''Portugal'',N''GMT Standard Time''),
 (N''ROC'',N''Taipei Standard Time''),
 (N''ROK'',N''Korea Standard Time''),
 (N''Singapore'',N''Singapore Standard Time''),
 (N''Turkey'',N''Turkey Standard Time''),
 (N''UCT'',N''UTC''),
 (N''US/Alaska'',N''Alaskan Standard Time''),
 (N''US/Aleutian'',N''Aleutian Standard Time''),
 (N''US/Arizona'',N''US Mountain Standard Time''),
 (N''US/Central'',N''Central Standard Time''),
 (N''US/East-Indiana'',N''US Eastern Standard Time''),
 (N''US/Eastern'',N''Eastern Standard Time''),
 (N''US/Hawaii'',N''Hawaiian Standard Time''),
 (N''US/Indiana-Starke'',N''Central Standard Time''),
 (N''US/Michigan'',N''Eastern Standard Time''),
 (N''US/Mountain'',N''Mountain Standard Time''),
 (N''US/Pacific'',N''Pacific Standard Time''),
 (N''US/Pacific-New'',N''Pacific Standard Time''),
 (N''US/Samoa'',N''UTC-11''),
 (N''UTC'',N''UTC''),
 (N''Universal'',N''UTC''),
 (N''W-SU'',N''Russian Standard Time''),
 (N''WET'',N''GMT Standard Time''),
 (N''Zulu'',N''UTC'');
 -- END GENERATED CLDR TIME ZONES
 -- Resolve only branches in the affected employees schedules. Validate before
 -- AT TIME ZONE so an unknown name cannot bypass overlap checks or imply UTC.
 DECLARE @branchZones TABLE(branch_id bigint PRIMARY KEY,windows_name sysname NULL);
 INSERT @branchZones(branch_id,windows_name)
 SELECT DISTINCT s.branch_id,COALESCE(native.name,mapped.name)
 FROM inserted i JOIN dbo.workday_assignments a ON a.user_id=i.user_id
 JOIN dbo.workday_shifts s ON s.shift_id=a.shift_id JOIN dbo.branches b ON b.branch_id=s.branch_id
 LEFT JOIN @ianaWindows map ON map.iana=b.timezone COLLATE Latin1_General_100_CI_AS
 LEFT JOIN sys.time_zone_info native ON native.name=b.timezone COLLATE Latin1_General_100_CI_AS
 LEFT JOIN sys.time_zone_info mapped ON mapped.name=map.windows_name COLLATE Latin1_General_100_CI_AS
 WHERE i.status<>''CANCELLED'' AND a.status<>''CANCELLED''
 AND NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id AND d.status<>''CANCELLED'');
 IF EXISTS(SELECT 1 FROM @branchZones WHERE windows_name IS NULL)
 THROW 51962,''Branch timezone is unsupported by the reviewed SQL timezone mapping or this SQL Server.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.workday_shifts si ON si.shift_id=i.shift_id
 JOIN @branchZones zi ON zi.branch_id=si.branch_id
 JOIN dbo.workday_assignments a ON a.user_id=i.user_id AND a.assignment_id<>i.assignment_id
 JOIN dbo.workday_shifts sa ON sa.shift_id=a.shift_id JOIN @branchZones za ON za.branch_id=sa.branch_id
 WHERE i.status<>''CANCELLED'' AND a.status<>''CANCELLED''
 AND NOT EXISTS(SELECT 1 FROM deleted d WHERE d.assignment_id=i.assignment_id AND d.status<>''CANCELLED'')
 AND (DATEADD(minute,si.start_minute,CONVERT(datetime2,i.work_date)) AT TIME ZONE zi.windows_name)
   <(DATEADD(minute,sa.end_minute,CONVERT(datetime2,a.work_date)) AT TIME ZONE za.windows_name)
 AND (DATEADD(minute,sa.start_minute,CONVERT(datetime2,a.work_date)) AT TIME ZONE za.windows_name)
   <(DATEADD(minute,si.end_minute,CONVERT(datetime2,i.work_date)) AT TIME ZONE zi.windows_name))
 THROW 51962,''An employee cannot be assigned overlapping shifts across calendar dates or branches.'',1;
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
 DECLARE @cycleLock int;
 EXEC @cycleLock=sys.sp_getapplock @Resource=N'HotelOps.Workday',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=15000;
 IF @cycleLock<0 THROW 51965,'Workday cycle upgrade lock unavailable.',1;
 DECLARE @applied bit=CASE WHEN EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsHousekeepingCycle' AND CONVERT(nvarchar(20),value)=N'1.0.0') THEN 1 ELSE 0 END;
 IF @applied=0 AND EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsHousekeepingCycle')
 THROW 51965,'Unknown cycle schema version.',1;
 IF (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0 AND object_id<>COALESCE(OBJECT_ID(N'dbo.sysdiagrams'),-1))<>57
 OR (SELECT COUNT(*) FROM sys.foreign_keys)<>237 OR (SELECT COUNT(*) FROM sys.check_constraints)<>119
 OR (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1)<>44
 THROW 51965,'Unexpected or partial cycle foundation.',1;
 DECLARE @expected TABLE(name sysname,parent_table sysname,definition nvarchar(max));
 IF @applied=0 INSERT @expected SELECT * FROM @prior;
 ELSE INSERT @expected SELECT * FROM @cycle;
 IF EXISTS(SELECT 1 FROM @expected e LEFT JOIN sys.triggers t ON t.name=e.name AND t.parent_id=OBJECT_ID(N'dbo.'+e.parent_table)
 LEFT JOIN sys.sql_modules m ON m.object_id=t.object_id
 WHERE t.object_id IS NULL OR m.definition IS NULL OR m.uses_ansi_nulls<>1 OR m.uses_quoted_identifier<>1
 OR REPLACE(m.definition,NCHAR(13),N'') COLLATE Latin1_General_100_BIN2<>REPLACE(e.definition,NCHAR(13),N'') COLLATE Latin1_General_100_BIN2)
 THROW 51965,'Cycle trigger definitions differ from reviewed contract.',1;
 DECLARE @check nvarchar(max)=(SELECT definition FROM sys.check_constraints WHERE name=N'CK_workday_shift_time' AND parent_object_id=OBJECT_ID(N'dbo.workday_shifts'));
 SET @check=REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(@check,N' ',N''),N'[',N''),N']',N''),N'(',N''),N')',N''),NCHAR(13),N''),NCHAR(10),N'');
 IF @check IS NULL OR (@applied=0 AND @check COLLATE Latin1_General_100_BIN2<>N'start_minute>=0ANDend_minute<=1440ANDstart_minute<end_minute')
 OR (@applied=1 AND @check COLLATE Latin1_General_100_BIN2<>N'start_minute>=0ANDstart_minute<1440ANDend_minute>start_minuteANDend_minute<=start_minute+1440')
 THROW 51965,'Shift time CHECK differs from reviewed contract.',1;
 IF @applied=0
 BEGIN
  ALTER TABLE dbo.workday_shifts DROP CONSTRAINT CK_workday_shift_time;
  ALTER TABLE dbo.workday_shifts WITH CHECK ADD CONSTRAINT CK_workday_shift_time CHECK(start_minute>=0 AND start_minute<1440 AND end_minute>start_minute AND end_minute<=start_minute+1440);
  DECLARE @definition nvarchar(max);
  DECLARE cycleCursor CURSOR LOCAL FAST_FORWARD FOR SELECT definition FROM @cycle WHERE name<>N'TR_work_assignment_dispatch_scope' ORDER BY name;
  OPEN cycleCursor; FETCH NEXT FROM cycleCursor INTO @definition;
  WHILE @@FETCH_STATUS=0
  BEGIN
   SET @definition=STUFF(@definition,1,6,N'ALTER');
   EXEC sys.sp_executesql @definition;
   FETCH NEXT FROM cycleCursor INTO @definition;
  END;
  CLOSE cycleCursor; DEALLOCATE cycleCursor;
  EXEC sys.sp_addextendedproperty @name=N'HotelOpsHousekeepingCycle',@value=N'1.0.0';
 END;
 IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.triggers WHERE parent_class=1 AND is_disabled=1)
 THROW 51965,'Untrusted cycle integrity guards.',1;
 COMMIT TRANSACTION;
 SELECT N'HOUSEKEEPING_CYCLE_CONTRACT_PRESENT' result;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
