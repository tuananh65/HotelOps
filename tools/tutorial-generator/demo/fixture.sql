SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() <> N'HotelOpsCompactTutorial_' + @run
 OR NOT EXISTS (SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsTutorial' AND CONVERT(nvarchar(32),value)=@run)
 OR EXISTS (SELECT 1 FROM branches)
 THROW 51993,'Expected the new empty tutorial database.',1;

BEGIN TRANSACTION;
DECLARE @now datetime2 = SYSUTCDATETIME(), @local datetime2 = DATEADD(hour,7,SYSUTCDATETIME());
INSERT branches(code,name,timezone) VALUES ('DV-DEMO',N'Đức Vượng Demo','Asia/Ho_Chi_Minh');
DECLARE @branch bigint=SCOPE_IDENTITY();
INSERT departments(branch_id,code,name) VALUES
 (@branch,'HK',N'Buồng phòng'),(@branch,'STORE',N'Kho'),(@branch,'OPS',N'Vận hành'),
 (@branch,'FO',N'Lễ tân'),(@branch,'MAINT',N'Bảo trì');
DECLARE @hk bigint=(SELECT department_id FROM departments WHERE code='HK');
INSERT locations(branch_id,kind,code,name,floor_number) VALUES
 (@branch,'FLOOR','F03',N'Tầng 3',3),(@branch,'FLOOR','F04',N'Tầng 4',4);
DECLARE @floor bigint=(SELECT location_id FROM locations WHERE floor_number=3);
INSERT room_types(branch_id,code,name,capacity) VALUES (@branch,'DLX',N'Deluxe',2);
INSERT rooms(branch_id,location_id,room_type_id,department_id,code,operational_status)
 VALUES (@branch,@floor,SCOPE_IDENTITY(),@hk,'301','DIRTY');
DECLARE @room bigint=SCOPE_IDENTITY();
INSERT rooms(branch_id,location_id,room_type_id,department_id,code,operational_status)
 SELECT @branch,@floor,room_type_id,@hk,'302','DIRTY' FROM room_types;
IF @video='E'
 INSERT rooms(branch_id,location_id,room_type_id,department_id,code,operational_status)
 SELECT @branch,@floor,room_type_id,@hk,t.code,'DIRTY' FROM room_types CROSS JOIN (VALUES ('303'),('304')) t(code);
INSERT warehouses(branch_id,code,name,department_id)
 SELECT @branch,'WH',N'Kho trung tâm',department_id FROM departments WHERE code='STORE';
DECLARE @warehouse bigint=SCOPE_IDENTITY();

DECLARE @staff TABLE(role_code varchar(60),dept varchar(30),label nvarchar(100),fullname nvarchar(100),username nvarchar(100),hash nvarchar(500));
INSERT @staff VALUES
 ('HK_STAFF','HK',N'Nhân viên buồng phòng',N'Nguyễn Minh Anh',N'demo.buongphong',@staffHash),
 ('HOUSEKEEPING_SUPERVISOR','HK',N'Giám sát buồng phòng',N'Trần Thanh Hà',N'demo.giamsat',@supervisorHash),
 ('STOREKEEPER','STORE',N'Thủ kho',N'Lê Hải Nam',N'demo.thukho',@keeperHash),
 ('OPERATION_MANAGER','OPS',N'Quản lý vận hành',N'Phạm Hoàng An',N'demo.vanhanh',@managerHash),
 ('RECEPTION','FO',N'Lễ tân',N'Đỗ Ngọc Lan',N'demo.letan',@receptionHash),
 ('MAINTENANCE_SUPERVISOR','MAINT',N'Trưởng đội bảo trì',N'Ngô Thành Trung',N'demo.truongbaotri',@leaderHash),
 ('MAINTENANCE_STAFF','MAINT',N'Nhân viên bảo trì',N'Trịnh Hữu Minh',N'demo.baotri',@technicianHash),
 ('SYS_ADMIN','OPS',N'Quản trị hệ thống',N'Lương Hải Anh',N'demo.quantri',@adminHash),
 ('OWNER','OPS',N'Chủ khách sạn',N'Hồ Quốc Hưng',N'demo.chukhachsan',@ownerHash);

UPDATE r SET name=s.label FROM roles r JOIN @staff s ON s.role_code=r.code;
INSERT users(employee_code,username,full_name,password_hash,employment_status,account_status,created_at)
 SELECT role_code,username,fullname,hash,'ACTIVE','ACTIVE',DATEADD(day,-1,@now) FROM @staff;
DECLARE @manager bigint=(SELECT user_id FROM users WHERE employee_code='OPERATION_MANAGER');
INSERT room_events(room_id,branch_id,turnover_no,event_type,from_status,to_status,actor_user_id,operation_key,reason,occurred_at)
 SELECT room_id,branch_id,turnover_no,'ADMIN_BASELINE_RESET','DIRTY','READY',@manager,NEWID(),N'Khởi tạo phòng demo',@now FROM rooms;
UPDATE rooms SET operational_status='READY';
INSERT user_roles(user_id,role_id,branch_id,assigned_by,assigned_at)
 SELECT u.user_id,r.role_id,CASE WHEN r.code NOT IN ('SYS_ADMIN','OWNER') THEN @branch END,
 @manager,DATEADD(day,-1,@now) FROM users u JOIN roles r ON r.code=u.employee_code;
INSERT memberships(branch_id,user_id,kind,is_primary,valid_from,recorded_by)
 SELECT @branch,user_id,'BRANCH_ACCESS',1,DATEADD(day,-1,@now),@manager FROM users;
INSERT memberships(branch_id,user_id,department_id,kind,valid_from,recorded_by)
 SELECT @branch,u.user_id,d.department_id,'EMPLOYMENT',DATEADD(day,-1,@now),@manager
 FROM users u JOIN @staff s ON u.username=s.username JOIN departments d ON d.code=s.dept;

INSERT workday_shifts(branch_id,department_id,role_id,name,start_minute,end_minute,capacity)
 SELECT @branch,d.department_id,r.role_id,slot.label,slot.start_minute,slot.start_minute+480,2
 FROM @staff s JOIN roles r ON r.code=s.role_code JOIN departments d ON d.code=s.dept
 CROSS JOIN (VALUES(0,N'Ca đêm'),(480,N'Ca sáng'),(960,N'Ca chiều')) slot(start_minute,label)
 WHERE r.code NOT IN ('OPERATION_MANAGER','SYS_ADMIN','OWNER');
INSERT workday_assignments(shift_id,user_id,work_date,created_by,created_at,first_floor_location_id,second_floor_location_id)
 SELECT s.shift_id,u.user_id,CONVERT(date,@local),@manager,DATEADD(day,-1,@now),
 CASE WHEN r.code='HK_STAFF' THEN @floor END,
 CASE WHEN r.code='HK_STAFF' THEN (SELECT location_id FROM locations WHERE floor_number=4) END
 FROM workday_shifts s JOIN roles r ON r.role_id=s.role_id JOIN users u ON u.employee_code=r.code
 WHERE s.start_minute=DATEPART(hour,@local)/8*480;

INSERT reference_values(kind,code,name) VALUES
 ('WORK_CATEGORY',CONCAT('ROOM_ISSUE_',@branch,'_BROKEN'),N'Hư hỏng trong phòng'),
 ('WORK_CATEGORY',CONCAT('ROOM_ISSUE_',@branch,'_MISSING'),N'Thất lạc trong phòng'),
 ('UOM','P0-EACH',N'Cái'),('UOM','PAIR',N'Đôi'),('UOM','P0-BOTTLE',N'Chai'),
 ('UOM','P0-ROLL',N'Cuộn'),('UOM','P0-TUBE',N'Tuýp'),
 ('ITEM_CATEGORY','CLEANING',N'Vệ sinh'),('ITEM_CATEGORY','LINEN',N'Đồ vải'),('ITEM_CATEGORY','AMENITIES',N'Tiện nghi');
DECLARE @kit TABLE(code varchar(60),name nvarchar(200),category varchar(60),unit varchar(60),lifecycle varchar(20));
INSERT @kit VALUES
 ('CL-MOP',N'Cây lau sàn','CLEANING','P0-EACH','REUSABLE'),
 ('CL-CLOTH',N'Khăn lau','CLEANING','P0-EACH','REUSABLE'),
 ('DEMO-ITEM-5',N'Găng tay','CLEANING','PAIR','CONSUMABLE'),
 ('DEMO-ITEM-2',N'Dầu gội','AMENITIES','P0-BOTTLE','CONSUMABLE'),
 ('P0-FILL-BODYWASH',N'Sữa tắm','AMENITIES','P0-BOTTLE','CONSUMABLE'),
 ('P0-FILL-TOOTHBRUSH',N'Bàn chải đánh răng','AMENITIES','P0-EACH','CONSUMABLE'),
 ('P0-FILL-TOOTHPASTE',N'Kem đánh răng','AMENITIES','P0-TUBE','CONSUMABLE'),
 ('DEMO-ITEM-4',N'Nước suối','AMENITIES','P0-BOTTLE','CONSUMABLE'),
 ('P0-FILL-TOILETPAPER',N'Giấy vệ sinh','AMENITIES','P0-ROLL','CONSUMABLE'),
 ('LIN-SHEET',N'Ga giường','LINEN','P0-EACH','REUSABLE'),
 ('LIN-PILLOWCASE',N'Vỏ gối','LINEN','P0-EACH','REUSABLE'),
 ('DEMO-ITEM-3',N'Khăn tắm','LINEN','P0-EACH','REUSABLE');
INSERT inventory_items(code,name,category_id,base_unit_id)
 SELECT k.code,k.name,c.reference_id,u.reference_id FROM @kit k
 JOIN reference_values c ON c.kind='ITEM_CATEGORY' AND c.code=k.category
 JOIN reference_values u ON u.kind='UOM' AND u.code=k.unit;
INSERT inventory_policies(branch_id,warehouse_id,item_id,minimum_qty,target_qty)
 SELECT @branch,@warehouse,item_id,5,100 FROM inventory_items;
INSERT item_lifecycle_profiles(branch_id,item_id,classification,expiry_policy,updated_at,updated_by)
 SELECT @branch,i.item_id,k.lifecycle,IIF(k.lifecycle='REUSABLE','NONE','REQUIRED'),@now,@manager
 FROM @kit k JOIN inventory_items i ON i.code=k.code;
-- Additional data for the selected recording
COMMIT;
SELECT (SELECT @branch branch,@warehouse warehouse,@room roomId,'301' roomCode,
 (SELECT a.assignment_id FROM workday_assignments a JOIN users u ON u.user_id=a.user_id WHERE u.employee_code='HK_STAFF') dutyId,
 (SELECT user_id userId,employee_code role,username,full_name fullName FROM users WHERE employee_code IN (SELECT role_code FROM @staff) FOR JSON PATH) users,
 (SELECT item_id itemId,base_unit_id unitId FROM inventory_items FOR JSON PATH) items
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
