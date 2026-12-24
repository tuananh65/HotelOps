-- A vacant room on a floor pair without a dedicated cleaner needs cross-floor support.
INSERT locations(branch_id,kind,code,name,floor_number) VALUES
 (@branch,'FLOOR','F05',N'Tầng 5',5),(@branch,'FLOOR','F06',N'Tầng 6',6);
INSERT rooms(branch_id,location_id,room_type_id,department_id,code,operational_status)
 SELECT @branch,l.location_id,t.room_type_id,@hk,'501','DIRTY'
 FROM locations l JOIN room_types t ON t.branch_id=l.branch_id
 WHERE l.branch_id=@branch AND l.code='F05' AND t.code='DLX';
