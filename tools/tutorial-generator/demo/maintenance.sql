-- Room inventory for the maintenance recordings. Reception reports the damage through the app.
INSERT reference_values(kind,code,name)
 VALUES ('ASSET_TYPE','DEMO-ELECTRIC',N'Thiết bị điện trong phòng');
DECLARE @electricType bigint=SCOPE_IDENTITY();
INSERT assets(branch_id,asset_code,name,asset_type_id,room_id,condition_code)
 SELECT @branch,e.asset_code,e.name,@electricType,r.room_id,'GOOD'
 FROM (VALUES
    ('301','AM-301',N'Ấm siêu tốc'),
    ('301','DEN-301',N'Đèn đầu giường'),
    ('302','DH-302',N'Điều hòa')
 ) e(room_code,asset_code,name)
 JOIN rooms r ON r.branch_id=@branch AND r.code=e.room_code;
