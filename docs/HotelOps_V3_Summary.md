# HotelOps V3 — báo cáo triển khai và audit Round03

Ngày kiểm chứng cuối: 05/12/2026. **Trạng thái: READY trong phạm vi V3 đã được chấp thuận trên baseline FinalDbV2.md.** T01–T42: **42 PASS / 0 PARTIAL** theo phương pháp và giới hạn ghi tại mục J/P. Chưa deploy live. Các test legacy bị skip được phân loại riêng; không tính thành pass.

## A. Executive Summary

Triển khai trực tiếp trên main theo ngoại lệ được người dùng chấp thuận. HEAD gốc: d8fe4867eebfc05033d27c26c7a6bac7ed6d503c. Không tạo/chuyển nhánh, commit, push, merge, rebase, reset hoặc sửa AGENTS.md. Giữ nguyên thay đổi Round01 và thư mục .impeccable không thuộc V3. Bằng chứng đầu Round02: [round02-start.json](verification/hotelops-v3/round02-start.json).

Baseline chính thức D:\FinalDbV2.md được giữ nguyên. Không thực thi mutation vào database live HotelOpsCompact, không đổi shared appsettings/User Secrets. Các thao tác SQL chỉ dùng database có tiền tố HotelOpsCompactV3Test và kiểm tra đích trước khi chạy.

Đã triển khai:
- Nhận vật tư cá nhân từ ISSUE đã post: nhận một phần, ghi chênh lệch, giữ phần chưa bàn giao, retry theo actor/key/payload; chỉ lượng đã nhận được dùng.
- Số dư consumable không cần snapshot cấu hình A/INITIAL; giữ lịch sử có configuration_id. Reusable bàn giao vào vị trí nhân viên từ lượng đang chờ; số dư hiện tại chỉ hiển thị một lần ở allocation chưa đóng mới nhất, không lặp giữa các ca.
- Dùng thực tế cho CLEANING/REWORK/MAINTENANCE; ghi ledger/batch một lần, không trừ kho lần hai. REWORK ghi trên công việc con, không ghi lại tiêu hao cha. Ghi bổ sung có lý do và operation key riêng. Nhận thêm sau xác nhận dùng cũ buộc xác nhận lại trước hoàn tất maintenance.
- Trả consumable/reusable một phần; chỉ Storekeeper xác nhận thực nhận mới tăng vị trí kho. Dirty/damaged/expired/quarantined không thành ready stock.
- Dọn phòng nhận việc không tạo bộ ca; giữ ảnh, inspection, assignment và readiness. Test service SQL đi qua nhận việc → dùng thực tế → ảnh → hoàn tất → kiểm tra độc lập → trả một phần → kết thúc ca giữ phần còn lại.
- Maintenance có/không vật tư; kỹ thuật viên tạo yêu cầu gắn đúng việc được giao, xem số dư của mình, nhận/dùng/trả qua UI hiện có.
- Báo sự cố phòng không gắn item/asset; replacement reusable chuyển qua MATERIAL_REQUEST được duyệt và ISSUE physical post.
- Bulk chọn theo tầng/loại phòng, mã/serial tài sản, add/target, tiến độ từng phòng; kiểm thử cạnh tranh mục tiêu và giao từng phần.
- Tách quyết định hủy reusable khỏi Storekeeper physical confirmation; giữ reserved quantity. OM có vai trò đang hiệu lực trong branch được xem và duyệt/từ chối đề nghị hủy, không cần hoặc được cấp ROOM_SUPPLY_CONFIG. Đã chạy luồng duyệt thật → Storekeeper xác nhận vật lý và nhánh từ chối bằng service SQL/HTTP.

Đã tạo đúng một full snapshot D:\FinalDbV3.sql; không đưa snapshot chứa dữ liệu vào repository. Không cài AgentKit. Round02 có sub-agent audit với evidence riêng; Round03 không gọi thêm agent. Không coi nhận xét source là SQL/HTTP pass.

Round03 kế thừa toàn bộ implementation; không sửa production source hoặc tạo permission mới cho IR-04. Bổ sung một test lịch sử trong file test hiện có, kiểm thử vòng đời qua HTTP thật/browser/SQL và 9 tài sản demo. Đã đóng T28/T36/T37/T38/T39 bằng evidence tại mục P. Full backend 413 pass/16 skip; frontend 3848 pass/1 skip, không fail. Giới hạn còn lại là password login, thao tác mọi vai trò hoàn toàn bằng browser và các fixture legacy riêng ngoài phạm vi; không còn blocker nghiệp vụ V3 đã xác định. **Không thực hiện deploy live.**

## B. Database changes

Baseline SHA-256: C8A284FC75A1AF0A97B54DE949B1EEC7B44A53CE5F6A243F110B46E58F3DA3AD.

Final D:\FinalDbV3.sql SHA-256: B1CA067E1F4A04C3661092FCE3F1582EE19F62D0AEDAE59F13E58ECDC099E1F6.

Incremental SQL SHA-256: 570960B5ED0E94E88E07F29FDF6DA438CF6085FB76E53C3D646019E108A337DA.

Riêng quyết định quyền OM ngày 05/12 chỉ thay source kiểm tra vai trò/branch và UI; không thay schema, permission/grant hoặc dữ liệu snapshot. Round03 giữ nguyên incremental contract, thêm tối đa 9 demo assets vào cùng FinalDbV3.sql. Không thêm REUSABLE_WRITE_OFF_APPROVE hoặc grant trùng lặp vì quyết định mới nhất yêu cầu kế thừa IR-04 đã hoàn tất.

| Đối tượng | V2 | V3 | Thay đổi |
|---|---:|---:|---|
| Tables / views | 57 / 7 | 57 / 7 | Không thêm |
| Triggers | 40 | 41 | Sửa 2, thêm 1 bảo vệ manual receipt/use |
| Columns | Giữ nguyên số lượng | Giữ nguyên | staff_supply_balances.configuration_id cho phép NULL |
| Indexes | Giữ nguyên số lượng | Giữ nguyên | 2 unique indexes hỗ trợ nhận/trả từng phần theo operation |
| Check constraints | 117 | 117 | Sửa 3, WITH CHECK; không bỏ bảo vệ |
| Foreign keys | 234 | 234 | Không đổi |
| Active categories / items | 5 / 30 | 5 / 30 | Giữ nguyên mã, lượng, dữ liệu |
| Assets baseline + demo | 6 | 15 | Giữ 6 cũ; thêm 9 demo, 3 ASSET_TYPE, 9 REGISTER events và 1 audit; không vào kho |

Tổng vật lý vẫn 7 nhóm/31 vật tư gồm các bản ghi inactive lịch sử. Không xóa lịch sử để ép tổng thành 5/30. Không thêm role grants, trạng thái work/document hoặc warehouse catalog; chỉ thêm 3 reference ASSET_TYPE cho demo. STAFF_RECEIPT là loại entry batch tối thiểu được constraint V3 cho phép, không phải workflow status mới. Không tạo bảng, ledger, hệ thống request hay holdings song song.

Giữ TR_supply_configuration_immutable, TR_supply_ledger_immutable, TR_material_issue_approval và các bảo vệ warehouse. TR_supply_balance_scope giữ bất biến snapshot/cumulative quantities; TR_supply_stock_provenance cho phép trả một phần có nguồn và chặn reversal generic của employee issue; TR_supply_manual_receipt chặn nhận quá lượng issue, sai owner/branch, dùng sai người/việc và credit lặp các dòng legacy.

Compact entity StaffSupplyBalance.ConfigurationId đổi nullable tương ứng hợp đồng đã được phê duyệt; không sửa Data/HotelOpsDbContext hoặc generated entities của backend V1, không tạo EF migration. SchemaGate cập nhật nhận diện contract mới.

Database kiểm thử:
- HotelOpsCompactV3Test20261204: service SQL rollback.
- HotelOpsCompactV3Test2026120402: các session cạnh tranh và HTTP có dữ liệu test commit; không coi đây là nguồn snapshot.
- HotelOpsCompactV3Test20261204102: baseline đối chứng cuối.
- HotelOpsCompactV3Test20261204103: standalone Round02 trước demo, gồm REWORK manual USE.
- HotelOpsCompactV3Test20261204105: browser vật tư thật, dữ liệu fixture/transaction commit để audit; không dùng xuất snapshot. Clone ...4104 import lỗi encoding, được giữ nguyên để audit; ...4105 import lại từ snapshot với UTF-8 tường minh, không sửa snapshot.
- HotelOpsCompactV3Test20261204106: lần browser cuối sau sửa giữ draft; payload thực và SQL đối chiếu 4 nhận / 2 dùng / 1 trả / 1 giữ, có dữ liệu lần test thất bại được giữ để audit.
- HotelOpsCompactV3Test20261205108: standalone Round03 cuối, 15 assets. ...5107 là bản trước khi siết guard demo; giữ [snapshot-before-demo-guard.json](verification/hotelops-v3/round03/snapshot-before-demo-guard.json). Clone mới ...5108 cần để kiểm chứng đúng file cuối; không overwrite/drop clone cũ.
- ...4100/...4101 là lần standalone trước khi bổ sung REWORK, giữ lại cùng snapshot-before-rework-verification.json để audit.
- Các clone chẩn đoán ...0498/...0499 được giữ, không drop tự động.

Round02: [final-snapshot-verification.json](verification/hotelops-v3/round02/final-snapshot-verification.json) giữ bằng chứng trước demo. Round03: [snapshot-verification.json](verification/hotelops-v3/round03/snapshot-verification.json) so sánh toàn bộ 57 bảng, giữ mọi giá trị baseline ngoại trừ rowversion sinh lại. Chỉ assets/reference_values/asset_events/audit_logs có dòng demo thêm; role_permissions/permissions giữ nguyên. Stock sum 9560 không đổi, 0 trigger disabled, 0 constraint/FK untrusted. Snapshot lấy V2 bất biến + contract đã kiểm chứng + demo, không chứa transaction/user test. Seed lặp thêm 0 asset; chạy lại full snapshot bị từ chối trước khi sửa database.

SQL bắt buộc bên dưới gồm guard rồi nguyên văn [contract-upgrade.sql](verification/hotelops-v3/round02/contract-upgrade.sql). **SQLCMD mode; chưa áp dụng live.** Guard chỉ chấp nhận database review cô lập, original V2, 57 bảng và protections trusted/enabled; dừng trước DDL nếu đã nâng cấp. Chạy preflight mục P trước. Round02 V3 không chạy lại contract; chỉ chạy optional demo nếu cần. Không thêm SQL permission vì IR-04 không cần permission/grant mới.

~~~sql
:ON ERROR EXIT
-- SQLCMD :ON ERROR EXIT must precede this guard and the exact Round02 upgrade.
-- The V2 schema marker also says 3.0.0: do not use that marker alone.
SET NOCOUNT ON;
IF DB_NAME() NOT LIKE 'HotelOpsCompactV3Test%' THROW 51990,'Only isolated review targets are authorized in this delivery.',1;
IF (SELECT COUNT(*) FROM sys.tables)<>57
 OR NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID('dbo.staff_supply_balances') AND name='configuration_id' AND is_nullable=0)
 OR OBJECT_ID('dbo.TR_supply_manual_receipt') IS NOT NULL
 OR NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.staff_supply_ledger') AND name='UX_supply_ledger_stock_once')
 OR NOT EXISTS(SELECT 1 FROM sys.triggers WHERE name='TR_supply_stock_provenance' AND is_disabled=0)
 THROW 51997,'Not original V2 or already upgraded: stop before applying contract.',1;
IF EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.triggers WHERE is_disabled=1)
 THROW 51998,'Integrity protections must be enabled and trusted.',1;
PRINT 'ORIGINAL_V2_PREFLIGHT_PASS';
GO
-- Incremental V3 contract. No data resets, reference inserts, or trigger disabling.
-- Execute only in a verified isolated database during development.
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET ARITHABORT ON;
SET NUMERIC_ROUNDABORT OFF;
BEGIN TRANSACTION;
GO
ALTER TABLE dbo.staff_supply_balances ALTER COLUMN configuration_id bigint NULL;
DROP INDEX UX_supply_ledger_stock_once ON dbo.staff_supply_ledger;
CREATE UNIQUE INDEX UX_supply_ledger_stock_once ON dbo.staff_supply_ledger(document_line_id,operation_key) WHERE document_line_id IS NOT NULL;
DROP INDEX UX_supply_document_return ON dbo.supply_stock_documents;
CREATE UNIQUE INDEX UX_supply_document_return ON dbo.supply_stock_documents(allocation_id,warehouse_id,operation_key) WHERE purpose='RETURN';
ALTER TABLE dbo.staff_supply_balances DROP CONSTRAINT CK_supply_balance_nonnegative;
ALTER TABLE dbo.staff_supply_balances WITH CHECK ADD CONSTRAINT CK_supply_balance_nonnegative CHECK (
 ((configuration_id IS NOT NULL AND initial_target>0 AND per_guest_quantity>0)
 OR (configuration_id IS NULL AND initial_target=0 AND per_guest_quantity=0 AND initial_issued=0))
 AND initial_issued>=0 AND initial_issued<=initial_target AND additional_issued>=0 AND reserved>=0 AND used>=0 AND returned>=0
 AND initial_issued+additional_issued-used-returned-reserved-reclassified_quantity>=0 AND reclassified_quantity>=0);
ALTER TABLE dbo.stock_batch_entries DROP CONSTRAINT CK_batchentry_source;
ALTER TABLE dbo.stock_batch_entries WITH CHECK ADD CONSTRAINT CK_batchentry_source CHECK (
 (kind='WAREHOUSE' AND movement_id IS NOT NULL AND ledger_id IS NULL)
 OR (kind='STAFF_USE' AND ledger_id IS NOT NULL AND movement_id IS NULL)
 OR (kind='STAFF_RECEIPT' AND quantity>0 AND ledger_id IS NOT NULL AND movement_id IS NULL));
ALTER TABLE dbo.staff_supply_ledger DROP CONSTRAINT CK_supply_ledger_kind;
ALTER TABLE dbo.staff_supply_ledger WITH CHECK ADD CONSTRAINT CK_supply_ledger_kind CHECK (
 quantity>0 AND ((kind IN('RETURN','ADDITIONAL','INITIAL') AND document_line_id IS NOT NULL)
 OR (kind IN('RESERVE','RELEASE') AND reservation_id IS NOT NULL AND work_id IS NOT NULL)
 OR (kind='USE' AND work_id IS NOT NULL)));
GO
CREATE OR ALTER TRIGGER dbo.TR_supply_balance_scope ON dbo.staff_supply_balances AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;

 IF EXISTS(SELECT 1 FROM inserted b JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id
 LEFT JOIN dbo.supply_configurations c ON c.configuration_id=b.configuration_id
 JOIN dbo.inventory_items item ON item.item_id=b.item_id JOIN dbo.warehouses w ON w.warehouse_id=b.warehouse_id
 WHERE w.branch_id<>a.branch_id OR item.base_unit_id<>b.unit_id
 OR (b.configuration_id IS NOT NULL AND (a.branch_id<>c.branch_id OR c.supply_group<>'A' OR c.item_id<>b.item_id OR c.warehouse_id<>b.warehouse_id
 OR c.unit_id<>b.unit_id OR b.initial_target<>c.initial_quantity OR b.per_guest_quantity<>c.per_guest_quantity))
 OR (b.configuration_id IS NULL AND (b.initial_target<>0 OR b.per_guest_quantity<>0 OR b.initial_issued<>0)))
 THROW 51504,'Supply balance snapshot or branch mismatch.',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.balance_id=d.balance_id WHERE i.allocation_id<>d.allocation_id
 OR ISNULL(i.configuration_id,-1)<>ISNULL(d.configuration_id,-1) OR i.item_id<>d.item_id OR i.warehouse_id<>d.warehouse_id OR i.unit_id<>d.unit_id
 OR i.initial_target<>d.initial_target OR i.per_guest_quantity<>d.per_guest_quantity OR i.initial_issued<d.initial_issued OR i.additional_issued<d.additional_issued
 OR i.used<d.used OR i.returned<d.returned OR i.reclassified_quantity<>d.reclassified_quantity)
 THROW 51504,'Supply snapshot and cumulative balances are immutable.',1;
END;
GO
CREATE OR ALTER TRIGGER dbo.TR_supply_stock_provenance ON dbo.stock_movements AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted m JOIN dbo.inventory_document_lines l ON l.line_id=m.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 LEFT JOIN dbo.supply_stock_documents sd ON sd.document_id=d.document_id LEFT JOIN dbo.staff_supply_allocations a ON a.allocation_id=sd.allocation_id
 LEFT JOIN dbo.staff_supply_balances b ON b.allocation_id=a.allocation_id AND b.item_id=m.item_id AND b.warehouse_id=m.warehouse_id
 WHERE d.kind IN('SUPPLY_ISSUE','SUPPLY_RETURN') AND (sd.document_id IS NULL OR b.balance_id IS NULL OR a.status='CLOSED' OR a.branch_id<>m.branch_id OR sd.warehouse_id<>m.warehouse_id OR l.unit_id<>b.unit_id OR l.conversion_factor<>1
 OR (d.kind='SUPPLY_ISSUE' AND (sd.purpose NOT IN('INITIAL','ADDITIONAL') OR NOT EXISTS(SELECT 1 FROM dbo.workday_assignments wa WHERE wa.assignment_id=a.assignment_id AND wa.status='WORKING') OR (sd.purpose='INITIAL' AND (l.actual_qty<>b.initial_target OR b.initial_issued<>0))))
 OR (d.kind='SUPPLY_RETURN' AND (sd.purpose<>'RETURN' OR l.actual_qty<=0 OR l.actual_qty>b.initial_issued+b.additional_issued-b.used-b.returned-b.reserved-b.reclassified_quantity))))
 THROW 51506,'Stock supply movement lacks valid workday, allocation or balance provenance.',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.stock_movements original ON original.movement_id=i.reversal_of_movement_id JOIN dbo.inventory_document_lines l ON l.line_id=original.line_id JOIN dbo.supply_stock_documents sd ON sd.document_id=l.document_id)
 THROW 51506,'Supply documents cannot be reversed through a generic stock operation.',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.stock_movements original ON original.movement_id=i.reversal_of_movement_id
 JOIN dbo.inventory_document_lines l ON l.line_id=original.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind='ISSUE' AND d.receiving_room_id IS NULL)
 THROW 51506,'Employee issuance requires physical receipt and return reconciliation.',1;
END;
GO
CREATE OR ALTER TRIGGER dbo.TR_supply_manual_receipt ON dbo.staff_supply_ledger AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.staff_supply_balances b ON b.balance_id=e.balance_id
 JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id LEFT JOIN dbo.work_items w ON w.work_id=e.work_id
 WHERE e.kind='USE' AND e.reservation_id IS NULL AND
 (w.work_id IS NULL OR w.kind NOT IN('CLEANING','REWORK','MAINTENANCE') OR w.branch_id<>a.branch_id OR a.user_id<>e.actor_user_id
 OR a.status='CLOSED' OR w.status NOT IN('IN_PROGRESS','ON_HOLD')
 OR NOT EXISTS(SELECT 1 FROM dbo.work_assignments wa WHERE wa.work_id=w.work_id AND wa.assignee_user_id=a.user_id AND wa.assignment_status='ACTIVE')))
 THROW 51508,'Actual material use requires the assigned employee and active work in the holding branch.',1;
 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.staff_supply_balances b ON b.balance_id=e.balance_id
 JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id
 LEFT JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id
 LEFT JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 LEFT JOIN dbo.inventory_documents r ON r.document_id=d.source_document_id
 WHERE (b.configuration_id IS NULL OR d.kind='ISSUE') AND e.kind='ADDITIONAL' AND
 (d.kind IS NULL OR d.kind<>'ISSUE' OR d.posted_at IS NULL OR d.receiving_room_id IS NOT NULL OR r.document_id IS NULL OR r.kind<>'MATERIAL_REQUEST'
 OR r.created_by<>a.user_id OR e.actor_user_id<>a.user_id OR a.branch_id<>d.branch_id OR b.warehouse_id<>d.source_warehouse_id
 OR b.item_id<>l.item_id OR a.status='CLOSED'))
 THROW 51508,'Manual holding requires actual receipt by the approved request owner.',1;
 IF EXISTS(SELECT l.line_id FROM dbo.staff_supply_ledger e WITH(UPDLOCK,HOLDLOCK)
 JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind='ISSUE' AND e.kind='ADDITIONAL' AND l.line_id IN(SELECT document_line_id FROM inserted)
 GROUP BY l.line_id,l.base_qty HAVING SUM(e.quantity)>l.base_qty)
 THROW 51508,'Employee receipts cannot exceed issued quantity.',1;
 IF EXISTS(SELECT e.document_line_id FROM dbo.staff_supply_ledger e
 JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind IN('SUPPLY_ISSUE','SUPPLY_RETURN') AND e.document_line_id IN(SELECT document_line_id FROM inserted)
 GROUP BY e.document_line_id HAVING COUNT(*)>1)
 THROW 51508,'Legacy supply and physical return lines can be credited only once.',1;
END;
GO
COMMIT;
GO
~~~

SQL demo **tùy chọn**, tách khỏi contract bắt buộc. Cùng nội dung đã nhúng trong full snapshot; chỉ chèn khi chưa có, từ chối xung đột danh tính và schema V2. Không dùng version marker đơn lẻ vì baseline V2 cũng ghi 3.0.0.

~~~sql
:ON ERROR EXIT
-- OPTIONAL Round03 demo assets. Execute only on a reviewed isolated V3 database.
-- Existing warehouse catalog, stock and all six baseline assets remain unchanged.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() NOT LIKE 'HotelOpsCompactV3Test%' THROW 51990,'Isolated V3 review database required.',1;
IF (SELECT CONVERT(nvarchar(100),value) FROM sys.extended_properties WHERE class=0 AND name='HotelOpsCompactSchema')<>'3.0.0'
 OR NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID('dbo.staff_supply_balances') AND name='configuration_id' AND is_nullable=1)
 OR OBJECT_ID('dbo.TR_supply_manual_receipt') IS NULL
 THROW 51991,'Verified V3 contract required before optional demo.',1;
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock=sys.sp_getapplock @Resource=N'HotelOps.Round03.DemoAssets',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000;
IF @lock<0 THROW 51992,'Demo seed lock unavailable.',1;
DECLARE @branch bigint,@department bigint,@actor bigint;
SELECT TOP(1) @branch=b.branch_id FROM branches b WHERE b.is_active=1
 AND (SELECT COUNT(*) FROM rooms r WHERE r.branch_id=b.branch_id AND r.is_active=1 AND r.code IN ('101','102','103'))=3 ORDER BY b.branch_id;
SELECT @department=department_id FROM departments WHERE branch_id=@branch AND code='ENG' AND is_active=1;
SELECT TOP(1) @actor=ur.user_id FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id JOIN users u ON u.user_id=ur.user_id
 WHERE ur.branch_id=@branch AND r.code='OPERATION_MANAGER' AND r.is_active=1 AND ur.revoked_at IS NULL
 AND ur.assigned_at<=SYSUTCDATETIME() AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME())
 AND u.account_status='ACTIVE' AND u.employment_status='ACTIVE' AND u.deleted_at IS NULL ORDER BY ur.user_id;
IF @branch IS NULL OR @department IS NULL OR @actor IS NULL THROW 51993,'Existing demo room/department/actor references missing.',1;
DECLARE @types TABLE(code varchar(60),name nvarchar(150));
INSERT @types VALUES('DEMO-REFRIGERATOR',N'Tủ lạnh'),('DEMO-FAN',N'Quạt'),('DEMO-TV',N'Tivi');
IF EXISTS(SELECT 1 FROM @types t JOIN reference_values v ON v.kind='ASSET_TYPE' AND v.code=t.code WHERE v.name<>t.name OR v.is_active<>1)
 THROW 51994,'Existing demo type conflicts; review without overwriting.',1;
INSERT reference_values(kind,code,name,sort_order,is_active)
 SELECT 'ASSET_TYPE',t.code,t.name,0,1 FROM @types t WHERE NOT EXISTS(SELECT 1 FROM reference_values v WHERE v.kind='ASSET_TYPE' AND v.code=t.code);
DECLARE @desired TABLE(code varchar(60),name nvarchar(200),serial nvarchar(100),room_id bigint,type_id bigint);
INSERT @desired SELECT CONCAT('DEMO-V3-',b.code,'-',r.code,'-',t.code),CONCAT(N'[DEMO V3] ',t.name,N' phòng ',r.code),
 CONCAT('DEMO-SN-',b.code,'-',r.code,'-',t.code),r.room_id,v.reference_id
 FROM rooms r JOIN branches b ON b.branch_id=r.branch_id CROSS JOIN @types t JOIN reference_values v ON v.kind='ASSET_TYPE' AND v.code=t.code
 WHERE r.branch_id=@branch AND r.is_active=1 AND r.code IN ('101','102','103');
IF EXISTS(SELECT 1 FROM @desired d JOIN assets a ON a.asset_code=d.code WHERE a.branch_id<>@branch OR a.room_id<>d.room_id OR a.asset_type_id<>d.type_id OR a.serial_number<>d.serial)
 THROW 51995,'Existing demo asset identity conflicts; review without overwriting.',1;
DECLARE @created TABLE(asset_id bigint,room_id bigint);
INSERT assets(branch_id,asset_code,name,asset_type_id,room_id,department_id,serial_number,condition_code,is_active,created_at,asset_type_kind)
 OUTPUT inserted.asset_id,inserted.room_id INTO @created
 SELECT @branch,d.code,d.name,d.type_id,d.room_id,@department,d.serial,'GOOD',1,SYSUTCDATETIME(),'ASSET_TYPE'
 FROM @desired d WHERE NOT EXISTS(SELECT 1 FROM assets a WHERE a.asset_code=d.code);
INSERT asset_events(branch_id,asset_id,event_type,to_room_id,new_condition,actor_user_id,operation_key,note,occurred_at)
 SELECT @branch,asset_id,'REGISTER',room_id,'GOOD',@actor,NEWID(),N'Optional Round03 DEMO seed; no warehouse receipt or issue',SYSUTCDATETIME() FROM @created;
IF EXISTS(SELECT 1 FROM @created)
 INSERT audit_logs(branch_id,actor_user_id,operation_key,entity_type,entity_key,action,after_json,occurred_at)
 VALUES(@branch,@actor,NEWID(),'DemoAssetSeed','Round03','REGISTER_DEMO_ASSETS',(SELECT asset_id,room_id FROM @created FOR JSON PATH),SYSUTCDATETIME());
SELECT (SELECT COUNT(*) FROM @created) inserted_assets,(SELECT COUNT(*) FROM @desired) expected_demo_assets;
COMMIT;
~~~

## C. Backend file and method changes

Các đường dẫn Services/Contracts/Security/Controllers/Entities/Infrastructure trong bảng thuộc src/HotelOps.Api/Compact. Danh sách đầy đủ cùng số dòng trong [change-audit-final.json](verification/hotelops-v3/round02/change-audit-final.json).

| File/nhóm | Hành vi cuối |
|---|---|
| Services/StaffSupplyService.Receipt.cs; Contracts/SupplyContracts.cs | Handovers/Receive: outstanding, partial receipt/discrepancy, owner, source, idempotency; consumable vào balance và batch, reusable từ transit vào staff |
| Services/StaffSupplyService.ManualReturn.cs; StaffSupplyService.ReusableReturn.cs | RequestReturn/ConfirmReturn: request không stock; xác nhận partial, kiểm tra còn khả dụng/đã xác nhận/condition, provenance, ledger |
| Services/StaffSupplyService.WorkUse.cs | MaterialWork, WorkMaterials, RequestWorkMaterials, RecordUse, ValidateMaintenanceMaterials; own holdings, request theo work, operational norms, explicit actual/additional use |
| Services/StaffSupplyService.cs; .Assessment.cs; .Completion.cs | Bỏ automatic allocation; own-maintenance access; manual acceptance/completion không cần INITIAL; không auto-return khi End; reusable positions hiển thị một lần qua nhiều allocation |
| Services/StockBatchAccounting.cs | Manual receipt credit, FEFO origin, partial return qua batch; usable loại expired/quarantined/damaged |
| Services/DocumentService.cs; .Supplies.cs; .Inventory.cs | Storekeeper physical authority, maintenance own-work request fallback có scope, return condition/provenance |
| Services/DocumentService.RoomAllocation.cs; .ReplenishmentWorkflow.cs; .RoomRemediation.cs | Batch request/idempotency/target; giám sát chuyển chờ kho duyệt; kiểm tra lại khi post |
| Services/WorkService.ReusableIncidents.cs; .MaterialFulfillment.cs | Replacement dùng MR → approve → issue → recovery → independent inspection, không direct warehouse Move |
| Services/ReusableInventoryService.cs; ReusableAccounting.cs | Chặn cấp kho trực tiếp; CanDecideWriteOff kiểm tra OM/branch/session/account/membership; WriteOffs/Decide không đòi ROOM_SUPPLY_CONFIG; decision không movement; Storekeeper confirm; reserved pending/approved quantities; chống disposal lặp |
| Services/WorkService.RoomIssues.cs; .RoomIssueConfig.cs; Contracts/RoomIssueRequests.cs | GENERAL không cần object; asset/reusable phải thực ở phòng; batch atomic, không tạo stock |
| Services/WorkService.MaintenanceReports.cs; WorkService.cs; .MissingItems.cs | Giữ completion/photo/report guards, nối actual usage và actual custody |
| Services/AssetService.Registration.cs; AssetService.cs; CatalogService.cs; RoomService.cs | Mã/serial riêng, target, retry; room thực tế/tổng condition; không stock |
| Security/ShiftCommandAccess.cs; CleaningContinuationAccess.cs; ShiftCommandFilter.cs | Gate các mutations supplies; continuation hẹp cho cleaning đã bắt đầu; tra branch theo đúng loại resource |
| Services/ShiftExpiryService.cs; WorkdayService.cs; .CommandAccess.cs | Start/End không auto-stock, giữ lịch, assignment/handover và missing custody guards |
| Entities/Supply.cs; Infrastructure/SchemaGate.cs | Nullable configuration đúng SQL; schema contract V3 |
| Controllers/SuppliesController.cs; OperationsControllers.cs; ReusableInventoryController.cs; WorkspaceController.cs | Action mỏng gọi service; tái sử dụng controller/DI hiện có |

Không thêm service DI, controller class hay backend project. Các file partial mở rộng service cũ. Helper legacy auto-return còn phục vụ lịch sử/test nhưng không có scheduler production gọi tự động. Không xem việc giữ helper là luồng manual return.

Test mới mở rộng V3IntegrationTests thành các partial files cho holdings/use/execution/expiry/replacement/write-off và filter; concurrency dùng nhiều connection/transaction thực. Các test legacy được port chọn lọc, giữ independent inspection, ảnh, branch/assignment và immutable history.

Ngày 05/12: V3WriteOffTests thay các fixture APPROVED/REJECTED bằng lời gọi Decide thật, thêm từ chối sai role/branch, session hết hạn/thu hồi, membership/role thu hồi, account/branch inactive và tự duyệt. Chỉ bài lịch sử movement còn seed legacy proposal. V3ReusableReplacementTests sửa phép tính ngày fixture theo Asia/Ho_Chi_Minh để ca tiếp theo luôn ở tương lai, không đổi production workflow hoặc constraint.

## D. Frontend screen and component changes

Không thêm route/page hay dependency.

| frontend/src/compact/ | Thay đổi |
|---|---|
| material-handovers.tsx; shift-supply-balances.tsx; supply-api.ts | Xem chờ bàn giao, nhận từng phần/chênh lệch, yêu cầu trả và xác nhận thực nhận; giữ key/payload khi kết quả chưa chắc chắn |
| work-material-use.tsx; work.tsx; workday.tsx | Request gắn công việc, own holdings, ghi dùng/zero use, dùng phát sinh, nhận/trả của kỹ thuật viên kể cả sau hoàn tất việc |
| room-material-verification.tsx | Bỏ mô tả auto-consumption; xác nhận vật tư thực tế |
| room-issue-report-form.tsx; room-issues.tsx | GENERAL/asset/reusable, object thật, replacement request và trạng thái |
| asset-bulk-registration.tsx; assets.tsx | Mã/serial từng thiết bị, lọc phòng/tầng/loại phòng, add/target; tab tài sản/reusable |
| room-allocation.tsx; documents.tsx; rooms.tsx | Chọn phòng từ dữ liệu thực, add/target, tiến độ từng phòng, room assets và positions |
| reusable-inventory.tsx; use-domain-requests.ts; requests.tsx | OM mở đúng tab ghi giảm, duyệt/từ chối không cần cấu hình kho; APPROVED chưa physical confirm vẫn đang xử lý, chuyển hàng đợi Storekeeper; chỉ hoàn thành sau xử lý thực tế. Giữ quyền lịch sử/config cũ |
| shift-access-notice.ts; shift-close.tsx; p0-error-messages.ts | Không hứa cấp bộ ca/tự trả; lỗi nghiệp vụ và hướng xử lý |

Retry sử dụng giữ payload/key trên network/5xx hoặc timeout; business 4xx xác định cho phép sửa input. Dùng phát sinh là thao tác mới với key/lý do riêng. Draft thuộc work drawer, giữ lượng/ghi chú và payload khi chi tiết tải lại; kiểm tra số dư mới trước gửi. Browser component tests xác nhận các hành vi này với API mock; không gọi đó là E2E.

Các test frontend cũ bị lỗi đã sửa fixture chờ đúng phản hồi/version/session, không sửa production auth/maintenance chỉ để làm xanh suite. compact-request-config dùng browser đã có, không cài AgentKit hay đổi machine execution policy.

## E. API contract changes

| Endpoint | Contract / scope |
|---|---|
| GET /api/v2/supplies/handovers?branchId=… | Chờ bàn giao của actor; kho/issue thực, phân biệt issued/received/outstanding |
| POST /api/v2/supplies/handovers/{id}/receive | ConfirmMaterialReceiptRequest; quantity thực, operation key, discrepancy; id là document |
| POST /api/v2/supplies/returns | RequestMaterialReturnRequest; balance hoặc reusable position, quantity/condition/reason; chưa stock |
| GET /api/v2/supplies/returns?branchId=… | Actor xem của mình; Storekeeper có quyền xem để xác nhận |
| POST /api/v2/supplies/returns/{id}/confirm | ConfirmMaterialReturnRequest; id là audit request; Storekeeper + STOCK_RETURN_POST |
| GET /api/v2/supplies/work/{id}/materials | Actual holdings/norms/request/options theo actor và assignment |
| POST /api/v2/supplies/work/{id}/requests | WorkMaterialRequest; reusable MR service; maintenance fallback chỉ own assigned work |
| POST /api/v2/supplies/work/{id}/use | RecordMaterialUseRequest; Additional optional false; own received available quantities, note/room assessment |
| GET /api/v2/reusable-inventory/write-offs | Storekeeper theo quyền cũ hoặc OM active đúng branch, session/account/membership còn hiệu lực |
| POST /api/v2/reusable-inventory/write-offs/{id}/decision | DecideWriteOffRequest; OM active trong branch của đề nghị, người duyệt khác người tạo, version/key/reason; không stock, không cấp ROOM_SUPPLY_CONFIG |
| POST /api/v2/reusable-inventory/write-offs/{id}/confirm | Storekeeper + STOCK_ADJUST_POST, independent approved proposal; idempotent physical post |
| POST /api/v2/assets/register-bulk | Giữ BulkAssetRegistrationRequest, ASSET_MANAGE + ROOM_VIEW, branch/code/serial/target |
| POST /api/v2/documents/room-allocation | Giữ RoomAllocationRequest, MR_CREATE/department ownership + ROOM_VIEW, không auto issue |
| Existing room issue APIs | GENERAL với object optional; BROKEN vẫn phải có asset/reusable thực |
| Existing documents/room history APIs | ReceivingRoomId, target check, authorized post; asset/reusable display và progress additive |

Không nhận actor từ client. Validation 400, thiếu quyền/shift 403, không có tài nguyên 404, xung đột state/key/quantity 409 theo ApiException hiện có. MAINTENANCE_EXECUTE không được dùng để tạo MR tùy ý: phải đúng việc MAINTENANCE đang được giao, own request; không tự duyệt hoặc xuất.

[http-isolated-smoke-result-holdings-final.json](verification/hotelops-v3/round02/http-isolated-smoke-result-holdings-final.json): lượt cuối sau sửa reusable qua hai ca, 16 HTTP checks pass, gồm anonymous/invalid token, own/other holdings, contracts, room/options, register asset/retry. Dùng SessionAuthentication thật với session test tạo trên SQL; **không phải kiểm thử password login**. Có browser Edge → Vite → API → SQL đọc room/history thật, không mock. Chưa chạy toàn bộ mutation/role/branch matrix.

[material-browser-lifecycle-result.json](verification/hotelops-v3/round02/material-browser-lifecycle-result.json): PASS trên clone ...4106, không mock API. Browser nhân viên tạo request 5 → nhận thực tế 4 → dùng 2 → yêu cầu trả 1; HTTP thủ kho duyệt 5 → physical issue 5 → xác nhận trả 1. SQL xác nhận staff held 1, outstanding receipt 1, warehouse giảm ròng 4 và staff batches còn 1. Runner cuối không reload/ngủ cố định sau nhận; chờ input hết inert, assert đã nhập 2 và lưu payload thực. Work/assignment/ca là fixture SQL; không tính fixture thành UI tạo/phân công công việc. Không kiểm thử password login hoặc hoàn tất/inspection công việc trong bài browser này. Các session test được thu hồi và host được dừng sau chạy.

## F. Actual normal and exception business flows

| Luồng | Kết quả triển khai/kiểm chứng |
|---|---|
| Start workday | WORKING không allocation/movement; repeated synchronize không stock |
| Request → approval | Tạo/submission/approve full/partial/reject không movement; employee không approve |
| Physical issue | Storekeeper post theo nguồn đã duyệt; stock/approved/target recheck; employee stock còn transit/outstanding |
| Employee receipt | Nhận bao nhiêu credit bấy nhiêu; outstanding giữ lại; discrepancy audit; retry không warehouse deduction/credit lặp |
| Actual use | Trừ usable staff batch/holding, giữ USE ledger và work audit; kho không đổi; expired/quarantine/sai owner bị chặn |
| Additional use | Chủ động khai báo Additional, reason, key mới; retry cùng key trả kết quả cũ; nhận thêm làm cũ confirmation của maintenance |
| Partial return | Request không tăng kho; Storekeeper confirm lượng thực; giữ remainder, provenance, condition; allocation không đóng khi còn số dư |
| Housekeeping | Round03: ca/tạo/phân công CLEANING và REWORK bằng API thật; employee browser USE 2 trên cha, HTTP USE 1 trên con; ảnh, fail/pass inspection độc lập, return race và end ca. SQL regression tiếp tục kiểm việc sau giờ ca; không tự cấp/trả kho |
| Maintenance không vật tư | Round03 HTTP report → approve → create/assign repair → accept/photo/complete → independent pass; asset GOOD, readiness READY; stock trước/sau 9543 |
| Maintenance có vật tư | Round03 HTTP toàn chuỗi, browser USE 2; fail verification, phân công/nhận lại, Additional USE 1 retry, bắt ảnh mới, independent pass, trả 1/giữ 1 trên 5 đã nhận. Kho chỉ giảm 5 khi issue và tăng 1 khi return |
| Reusable replacement | Approved MR + physical issue trước recovery; giữ incident linkage/inspection độc lập |
| Generic issue | GENERAL không object, batch atomic; không stock |
| Bulk | Requests atomic, key durable, availability không reserve; target recheck, competing requests/issues, partial room progress/retry |
| Write-off | Kế thừa IR-04; Round03 HTTP đề nghị/approve/reject/confirm thật, race confirm-vs-recovery, retry; approval không movement, rejection giải phóng reserved. OM config/physical confirm và branch khác bị chặn; SQL self-approval/session/role expiry regression pass |

Không khẳng định request đã reserve stock; đối chiếu lại tại post bảo vệ số dư. Không coi grant Storekeeper là đủ để bỏ approval/provenance.

## G. Minimal Change Assessment

| Phạm vi | Files | Mới | Sửa | Dòng thêm | Dòng xóa |
|---|---:|---:|---:|---:|---:|
| Cumulative V3 so HEAD gốc | 110 | 32 | 78 | 5700 | 894 |
| Round02 so snapshot đầu vòng (lịch sử) | 86 | 24 | 62 | 3900 | 297 |
| Round03 so snapshot đầu vòng | 1 | 0 | 1 | 101 | 0 |

Đếm source/test/config, gồm untracked; loại docs/evidence và .impeccable. Chuẩn hóa CRLF khi so sánh. git diff HEAD --stat/--numstat nguyên văn và danh sách từng file lưu trong change-audit-final.json. HEAD/branch cuối: d8fe4867eebfc05033d27c26c7a6bac7ed6d503c / main. Danh sách 110 file, 32 file mới và delta mỗi file: [audit Round03](verification/hotelops-v3/round03/change-audit-final.json). Round03 chỉ thêm test vào HistoricalRoomAssessmentDatabaseTests.cs (101 dòng), 0 production source thay đổi; scripts/evidence/report/SQL demo được đếm riêng, không giấu trong số source.

0 bảng/cột mới; 1 cột nullable, 2 index sửa, 3 check sửa, 2 trigger sửa + 1 trigger mới. 0 backend project, service DI, controller class, frontend page/route hoặc package dependency mới. Có thay đổi shared Compact accounting/security/schema gate phục vụ hợp đồng đã được phê duyệt; V1 mappings không đổi.

Tăng source chủ yếu do receipt/return/use và UI tương ứng, SQL concurrency/regression fixtures; các file mới partial tái sử dụng Atomic, Lock, Access, Audit, Notification, Documents, batch/reusable accounting. Asset UI diff Round01 có indentation/formatting; tracked git diff không bao gồm untracked nên report cộng riêng. Xóa implementation automatic allocation và bỏ các caller auto-return/auto-recover; không xóa helper lịch sử tùy tiện.

## H. Authorization verification

Giữ actor/session/assignment/branch/department hiện có, không thêm grants hoặc hard-code role/branch IDs. Storekeeper + permission tương ứng mới physical post/return/disposal; approve và movement là hai bước. Maintenance fallback giới hạn own assigned work và own holdings; SQL test sai owner và HTTP other-user holdings 403.

Gate shift bao gồm handovers/returns/work mutations; cleaning continuation chỉ việc đã accept/start trong ca gốc, không cho tạo yêu cầu mới ngoài ca. Independent audit IR-01/02/03/05 đã có correction và evidence; IR-06 filter branch collision được xử lý riêng. Không coi source review là toàn bộ HTTP authorization.

**IR-04 đã đóng theo quyết định ngày 05/12/2026:** người dùng cho phép OM duyệt riêng đề nghị hủy trong branch, không cấp quyền cấu hình kho. CanDecideWriteOff giới hạn vào WriteOffs/Decide, kiểm tra vai trò OM đúng branch và thời hạn, branch/account active, session còn hạn/chưa thu hồi, BRANCH_ACCESS còn hiệu lực. Giữ người duyệt khác người tạo, version, transaction, audit và retry. Không dùng quyền VIEW làm quyền duyệt. Storekeeper vẫn cần STOCK_ADJUST_POST để xác nhận vật lý, người xác nhận khác người duyệt. PUT supplies/configuration của OM baseline vẫn bị 403 trong HTTP test; role_permissions không đổi.

Evidence: [final-independent-audit.json](verification/hotelops-v3/round02/final-independent-audit.json), [follow-up](verification/hotelops-v3/round02/final-independent-audit-followup.json), [writeoff-authority-result.json](verification/hotelops-v3/round02/writeoff-authority-result.json). Mỗi audit ghi rõ phạm vi source/test.

Các audit trên là lịch sử trước quyết định quyền ngày 05/12. Bằng chứng đóng IR-04: [om-writeoff-http-result.json](verification/hotelops-v3/round02/om-writeoff-http-result.json), V3WriteOffTests trong TRX cuối và [6 browser component tests](verification/hotelops-v3/round02/om-writeoff-browser-final.log). Browser component dùng mock API; HTTP riêng chạy authentication middleware/service/SQL thật trên clone 4106.

Kiểm chứng bổ sung [browser OM → API → SQL thật](verification/hotelops-v3/round02/om-writeoff-http-browser-verified-result.json) pass: OM mở Requests/write-offs, duyệt và từ chối qua form thật, hiển thị trạng thái chờ thủ kho/đã từ chối, không có nút physical confirm cho OM. Storekeeper xác nhận qua HTTP; warehouse giảm đúng 2 và không lặp khi retry. Không mock route. Session và ca Storekeeper là fixture SQL; chưa kiểm thử password login hoặc thao tác Storekeeper bằng browser trong bài này. Host đã dừng, sessions đã thu hồi.

[Review độc lập quyền OM](verification/hotelops-v3/round02/om-writeoff-independent-review.json) không phát hiện lỗi actionable trong phạm vi source đã đọc; reviewer chỉ chạy syntax check, không nhận đó là SQL/browser verification độc lập.

Round03 bổ sung HTTP mutation phủ vai trò/branch/owner, anonymous/revoked/expired session; chi tiết theo từng route và trạng thái tại mục P. Không yêu cầu ma trận tổ hợp vô hạn. Không kiểm thử password login; session tạm vẫn đi qua middleware xác thực thật.

## I. Build results

| Lệnh cuối | Kết quả | Evidence |
|---|---|---|
| dotnet build HotelOps.slnx | PASS; 0 warning/0 error | [backend-build-final-verified.log](verification/hotelops-v3/round03/backend-build-final-verified.log) |
| npm.cmd run build | PASS; 2 SignalR annotation warnings | [frontend-build.log](verification/hotelops-v3/round03/frontend-build.log) |
| dotnet test HotelOps.slnx --no-build, hai biến SQL cô lập | **413 pass / 0 fail / 16 skip**, tổng 429 | [backend-final-verified.trx](verification/hotelops-v3/round03/backend-final-verified.trx) |
| npm.cmd test | **3848 pass / 0 fail / 1 skip**, tổng 3849 | [frontend-full.log](verification/hotelops-v3/round03/frontend-full.log) |
| Historical no-audit trên V2 nguyên bản, filtered --no-build | 1 pass / 0 fail | [historical-original-v2.trx](verification/hotelops-v3/round03/historical-original-v2.trx) |

Full backend cuối bao gồm test mới no-audit chạy trên V3 upgraded. Frontend không đổi trong Round03; full suite chạy đúng source cuối. Chỉ test đã thực thi mới tính pass. 16 skip đọc từ từng UnitTestResult, không dựa vào Counters.notExecuted vốn báo 0; xem toàn bộ phân loại mục P.

Giữ 2 cảnh báo Rollup annotation /*#__PURE__*/ của @microsoft/signalr; không đổi dependency. SQL Windows auth và Edge/esbuild được chạy ngoài sandbox; không đổi policy toàn máy. Round02 cuối 412/16 và frontend 3848/1 vẫn giữ artifacts gốc. Tổng hợp [final-results.json](verification/hotelops-v3/round03/final-results.json).

## J. Full T01–T42 acceptance matrix

PASS chỉ chứng minh phương pháp/biến thể liệt kê, không có nghĩa mọi đường HTTP/browser đã được kiểm thử. SQL là gọi service thật trên database cô lập; concurrency dùng nhiều session. Tên method trong bảng được tra trong final TRX; evidence theo file chứa method. ROUND03_SQL bên dưới là final backend TRX nêu tại mục I.

| ID | Kỳ vọng | Thực tế | Phương pháp / method | Evidence | Kết quả | Giới hạn |
|---|---|---|---|---|---|---|
| T01 | Start day không auto-allocation | WORKING, không INITIAL/allocation | SQL service: WorkdayStartsWithoutAllocationAndRepeatedSynchronizationNeverMovesStock | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Service SQL; không phải browser startup |
| T02 | Start day không stock movement | Hai lần Synchronize giữ stock/reusable movement | SQL service: WorkdayStartsWithoutAllocationAndRepeatedSynchronizationNeverMovesStock | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Như T01 |
| T03 | Nhân viên gửi request | MR/line/submit của HK; request technician theo assigned work | SQL service: RequestPartialApprovalAndPhysicalRoomIssueAreSeparateAndIdempotent; ExecutionMaintenanceReceivedMaterialsUsedOnceAndRemainderReturned | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Round03 có HTTP HK và technician request; xem P |
| T04 | Storekeeper duyệt đủ | Duyệt 3/3; tách physical post | SQL service: FullApprovalRejectsOverIssueAndEmployeeCannotPost | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Service SQL |
| T05 | Duyệt một phần | Yêu cầu 3 duyệt 2, issue riêng | SQL service: RequestPartialApprovalAndPhysicalRoomIssueAreSeparateAndIdempotent | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Service SQL |
| T06 | Reject request | Reject không stock | SQL service: EmployeeCannotApproveAndStorekeeperCanRejectWithoutStockMovement | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Service SQL |
| T07 | Không quyền không approve | Employee 403, không movement | SQL service: EmployeeCannotApproveAndStorekeeperCanRejectWithoutStockMovement | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Role test nêu trên |
| T08 | Không quyền không post | Employee bị chặn receipt/issue | SQL service: ReceiptDraftDoesNotMoveStockUntilStorekeeperPosts; FullApprovalRejectsOverIssueAndEmployeeCannotPost | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Không phải toàn bộ role matrix |
| T09 | Approval không stock | Movement giữ nguyên trước physical post | SQL service: RequestPartialApprovalAndPhysicalRoomIssueAreSeparateAndIdempotent | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Service SQL |
| T10 | Receipt tăng đúng | Post reusable +2; hai receipt consumable nguồn batch thật | SQL service: ReceiptDraftDoesNotMoveStockUntilStorekeeperPosts; PartialReturnAcrossTwoActualReceiptBatchesPreservesOriginAndLedger | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Các variants đã nêu |
| T11 | Issue đúng | Warehouse giảm, room/staff transit đúng; chỉ receive mới usable | SQL service: RequestPartialApprovalAndPhysicalRoomIssueAreSeparateAndIdempotent; ManualPartialReceiptCreditsOnlyAcceptedBatchesAndRetryDoesNotMoveStock | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Service SQL |
| T12 | Không approval không xuất | Derive/direct path guards và replacement yêu cầu approval | SQL service: FullApprovalRejectsOverIssueAndEmployeeCannotPost; ReusableReplacementRequiresApprovalAndPhysicalIssueBeforeRecoveryAndInspection; DirectIssueWithoutSourceCannotPostOrMoveStock; DirectIssueAgainstPendingRequestCannotPostOrMoveStock | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Direct service SQL guards verified; HTTP bypass matrix không exhaustive |
| T13 | Không vượt approved | Derive quá lượng bị chặn; hai writer cạnh tranh cùng approval | SQL service: FullApprovalRejectsOverIssueAndEmployeeCannotPost; ConcurrentDistinctIssuesCannotSpendSameApprovedQuantityTwice; DirectIssueOverApprovedQuantityIsRejectedByDatabaseWithoutStockDelta; DirectIssueSplitLinesCannotExceedApprovalInAggregate | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Multi-session SQL; lock failures được ghi riêng |
| T14 | Không vượt stock | STOCK_INSUFFICIENT không movement | SQL service: IssueCannotExceedWarehouseStock | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Sequential service SQL |
| T15 | Concurrent không oversell | Hai connection/writer, chỉ lượng hợp lệ được post | SQL service: ConcurrentApprovedIssuesCannotOversellWarehouse | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Safety; abort/lock contention chưa chứng minh liveness tốt |
| T16 | Không dùng expired/unusable | Reject expired warehouse, expired/quarantine staff; return expired giữ condition | SQL service: ExpiredWarehouseBatchesCannotBeIssuedDespitePositivePhysicalStock; ExpiredHeldBatchCannotBeConsumedAndPartialReturnRemainsExpired; QuarantinedHeldBatchCannotBeUsedForCleaning | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Không bao phủ mọi timezone/expiry boundary |
| T17 | Duplicate receipt/issue an toàn | Concurrent stock post/receipt và employee same-key không nhân đôi | SQL service: ConcurrentDuplicateReceiptPostsCreditWarehouseExactlyOnce; ConcurrentDuplicateIssuePostsCannotExceedApprovedQuantity; ConcurrentEmployeeReceiptWithSameKeyCreditsHoldingExactlyOnce | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Có lịch sử lock-timeout; xem K |
| T18 | Nhân viên nhận đúng | Partial/discrepancy/outstanding; no extra deduction; owner và same-key race | SQL service: ManualPartialReceiptCreditsOnlyAcceptedBatchesAndRetryDoesNotMoveStock; ManualReusableReceiptKeepsOutstandingInTransit; ConcurrentEmployeeReceiptWithSameKeyCreditsHoldingExactlyOnce; ReusableCustodyAppearsOnceAcrossTwoManuallyReceivedShiftAllocations | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx); [Material UI/HTTP/SQL](verification/hotelops-v3/round02/material-browser-lifecycle-result.json) | PASS | Service SQL + employee browser/keeper HTTP; work/assignment/shift fixture, không kiểm thử password login |
| T19 | Use không trừ kho lần hai | Holding/batch USE giảm, warehouse không đổi; retry giữ lượng | SQL service: ActualReceivedUseDeductsHoldingOnceWithoutWarehouseMovement | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx); [Material UI/HTTP/SQL](verification/hotelops-v3/round02/material-browser-lifecycle-result.json) | PASS | CLEANING/MAINTENANCE cơ bản |
| T20 | Room có asset thật | History đối chiếu assets; real browser room read | SQL service: RoomHistoryReadsActualFixedAssetsAndReusablePositions | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Round03 HTTP lifecycle + browser demo room details; xem P |
| T21 | Room reusable qty/condition | Positions thật và totals; HTTP/browser room read | SQL service: RoomHistoryReadsActualFixedAssetsAndReusablePositions | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Display cases giới hạn fixture |
| T22 | Register asset không stock | Mã thực, event/audit; warehouse không đổi | SQL service: BulkAssetRegistrationPreservesIdentitiesAndCreatesNoStock | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Bulk service + HTTP register/retry |
| T23 | Bulk asset không trùng | Key/code/payload retry guards, serial input | SQL service: BulkAssetRegistrationPreservesIdentitiesAndCreatesNoStock | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Chưa actual concurrent asset identity race |
| T24 | Cấp room qua issue hợp lệ | Approved physical issue + replacement MR; chặn direct Move | SQL service: RequestPartialApprovalAndPhysicalRoomIssueAreSeparateAndIdempotent; ReusableReplacementRequiresApprovalAndPhysicalIssueBeforeRecoveryAndInspection; DirectWarehouseToRoomReusableMoveRequiresApprovedRequest | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | SQL direct move/issue/replacement; không phải mọi HTTP role matrix |
| T25 | Bulk tính lượng đúng | Theory target, multi-room partial fulfillment đúng tổng | SQL service: TargetQuantityOnlyRequestsMissingUnits; BulkMultipleRoomsPartialDeliveryRetryAndRemainingIssuePreserveExactQuantities | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | SQL + mocked dialog; không UI multi-room E2E |
| T26 | Target không cấp vượt | Recheck tại post, competing requests/issues | SQL service: TargetQuantityRecheckedAtPostingAfterAnotherRoomDelivery; ConcurrentRoomTargetRequestsCreateOnlyOnePendingAllocation; ConcurrentRoomTargetPhysicalIssuesCannotExceedTarget | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Multi-session SQL |
| T27 | Retry bulk không trùng | Retry sau một phòng nhận partial giữ đúng requests/remaining quantities | SQL service: BulkMultipleRoomsPartialDeliveryRetryAndRemainingIssuePreserveExactQuantities | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Service SQL |
| T28 | Room asset/reusable lifecycle | Asset register/edit/condition/room transfer/handover/accept/retire không stock; reusable recover DIRTY/DAMAGED, laundry, approved reissue, write-off | HTTP thật + SQL delta | [Asset chain](verification/hotelops-v3/round03/lifecycle-1796410649817.json); [recovery/write-off](verification/hotelops-v3/round03/final-integrity.json); [redistribution](verification/hotelops-v3/round03/closure-1796411613037.json) | PASS | Asset chain hoàn tất trước lỗi chọn ca của runner; không tính toàn artifact lỗi là pass |
| T29 | Báo hỏng asset | Chỉ asset thực, không phụ thuộc config C | SQL service: RoomReportsUseActualAssetsWithoutSupplyConfigurationAndReusableRoomPositions | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | SQL + browser thật demo asset lựa chọn; xem P |
| T30 | Báo hỏng reusable | Object phòng thật; không movement khi báo | SQL service: RoomReportsUseActualAssetsWithoutSupplyConfigurationAndReusableRoomPositions | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | SQL + mock browser |
| T31 | Issue khác không item | GENERAL trên workflow có sẵn; batch atomic, no stock | SQL service: GeneralRoomIssueBatchUsesExistingIncidentWorkflowWithoutObjectOrStock | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Service SQL |
| T32 | Maintenance không vật tư | Report/repair/photo/completion, stock giữ nguyên | SQL service: ExecutionMaintenanceWithoutMaterialsRequiresPhotoAndMovesNoStock | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Service SQL lifecycle |
| T33 | Maintenance dùng issued stock | Assigned MR→approve→post→receive→use→partial return; stale confirmation chặn | SQL service: ExecutionMaintenanceReceivedMaterialsUsedOnceAndRemainderReturned; MaintenanceFailedIndependentInspectionReopensActualRepairAndAcceptsAdditionalUse | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx); [Material UI/HTTP/SQL](verification/hotelops-v3/round02/material-browser-lifecycle-result.json) | PASS | Service SQL gồm failed inspection/resumed repair; full UI lifecycle xem evidence riêng |
| T34 | Partial return | Hai batch 2+3, trả4 đúng origins, remainder1; conditions/retry | SQL service: PartialReturnAcrossTwoActualReceiptBatchesPreservesOriginAndLedger; ManualPartialReturnRequiresStorekeeperAndPreservesRemainingHoldings; PartialReusableReturnRequiresPhysicalStorekeeperConfirmationAndKeepsDirtySeparate | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx); [Material UI/HTTP/SQL](verification/hotelops-v3/round02/material-browser-lifecycle-result.json) | PASS | Round03 hai HTTP confirm đồng thời + retry, kho tăng đúng một lần |
| T35 | Chỉ Storekeeper confirm return | Request không stock, employee/out-of-shift deny, keeper valid post | SQL service: ManualPartialReturnRequiresStorekeeperAndPreservesRemainingHoldings; OutOfShiftStorekeeperCannotConfirmManualReturn | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | SQL ID collision + Round03 HTTP role/branch/owner denials |
| T36 | Authorization/scope | Đúng role/branch/owner được làm; sai role/branch/owner, anonymous/revoked/expired session bị chặn | Middleware HTTP thật + SQL session/role/account guards | [HTTP matrix](verification/hotelops-v3/round03/final-results.json); [SQL TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Representative mutations theo yêu cầu; không exhaustive mọi tổ hợp/password login |
| T37 | Ledger/batch/staff/reusable integrity | Reconcile 0 mismatch; return race, recovery-vs-disposal; historical no-audit positive/zero/corrupt; baseline 57 bảng được giữ | SQL multi-session + HTTP race + V2/V3 rollback | [Reconcile](verification/hotelops-v3/round03/closure-1796411613037.json); [V2 history](verification/hotelops-v3/round03/historical-original-v2.trx); [V3/full](verification/hotelops-v3/round03/backend-final-verified.trx); [snapshot](verification/hotelops-v3/round03/snapshot-verification.json) | PASS | Original NormSql fixture vẫn skip; equivalent không giả định lịch sử không có trong baseline |
| T38 | Housekeeping/inspection/rework | HTTP tạo/phân công cha và con; browser USE cha 2, HTTP USE con 1; independent fail/pass, return race, end ca | API/browser/SQL thật; after-shift service SQL regression | [Lifecycle](verification/hotelops-v3/round03/lifecycle-1796410713064.json); [checkpoint](verification/hotelops-v3/round03/lifecycle-checkpoint.json); [full TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Không phải mọi bước bằng browser; after-shift dùng clock trong SQL test |
| T39 | Maintenance regression | Hai scenario không/có vật tư; report/assign/repair/evidence/verify, failed verification/resume, Additional USE, return; asset/readiness | HTTP/browser/SQL thật | [Phase 1](verification/hotelops-v3/round03/maintenance-1796410875561.json); [completion](verification/hotelops-v3/round03/maintenance-1796410946338.json) | PASS | Phase 1 runner kỳ vọng 409 thay 400 ở missing-photo; sửa expectation, tiếp tục từ trạng thái đã ghi |
| T40 | Giữ 5/30 active | Baseline/snapshot và hậu kiểm | SQL service: BaselinePreservesFiveActiveCategoriesThirtyItemsAndSeparateAssets | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Tổng vật lý 7/31 gồm inactive |
| T41 | Fixed assets không vào kho | Register không stock, catalog active không đổi | SQL service: BulkAssetRegistrationPreservesIdentitiesAndCreatesNoStock; BaselinePreservesFiveActiveCategoriesThirtyItemsAndSeparateAssets | [Final TRX](verification/hotelops-v3/round03/backend-final-verified.trx) | PASS | Không thêm HVAC/TV/fridge/fan vào inventory |
| T42 | Build hai ứng dụng | Backend và frontend final build | Build CLI | [Backend build](verification/hotelops-v3/round03/backend-build-final-verified.log); [Frontend build](verification/hotelops-v3/round03/frontend-build.log) | PASS | 2 warning SignalR; xem I |

Tổng Round03: **42 PASS, 0 PARTIAL, 0 FAIL/NOT_RUN trong T01–T42**. PASS có phạm vi nêu từng dòng; 16+1 original tests skipped không đổi thành pass.

## K. SQL data integrity and regression verification

Round03 standalone đã đối chiếu toàn bộ 57 bảng; các dòng demo thêm đã được giải trình ở B/P. Runtime reconcile cuối tại [closure-1796411613037.json](verification/hotelops-v3/round03/closure-1796411613037.json): tất cả negative/mismatch/over-receipt/disabled/untrusted bằng 0. Bảng JSON bên dưới là lịch sử Round02, không phải số lượng runtime cuối. Snapshot standalone đã đối chiếu baseline và kiểm tra constraints/triggers/FK. Tests kiểm tra issued/received/outstanding, actual-use, partial return, ledger, batches và reusable deltas; race clone giữ dữ liệu test đã commit và không được dùng xuất snapshot.

[reconciliation-final.json](verification/hotelops-v3/round02/reconciliation-final.json) lưu truy vấn chỉ đọc sau test trên cả hai database, gồm nonnegative, staff ledger↔balance↔batches, stock consumable↔warehouse batches, reusable stock↔positions và over-receipt.

~~~json
[
  {
    "database_name": "HotelOpsCompactV3Test20261204",
    "tables": 57,
    "views": 7,
    "triggers": 41,
    "active_categories": 5,
    "active_items": 30,
    "assets": 6,
    "disabled_triggers": 0,
    "untrusted_checks": 0,
    "untrusted_foreign_keys": 0,
    "negative_reusable": 0,
    "invalid_batches": 0,
    "negative_staff_batches": 0,
    "negative_available_holdings": 0,
    "negative_warehouse_totals": 0,
    "staff_batch_balance_mismatches": 0,
    "staff_ledger_mismatches": 0,
    "warehouse_batch_entry_mismatches": 0,
    "consumable_stock_batch_mismatches": 0,
    "reusable_stock_position_mismatches": 0,
    "over_received_issue_lines": 0,
    "stock_movement_sum": 9560,
    "warehouse_batch_sum": 7200,
    "reusable_position_sum": 2360,
    "staff_balance_count": 0
  },
  {
    "database_name": "HotelOpsCompactV3Test2026120402",
    "tables": 57,
    "views": 7,
    "triggers": 41,
    "active_categories": 5,
    "active_items": 30,
    "assets": 11,
    "disabled_triggers": 0,
    "untrusted_checks": 0,
    "untrusted_foreign_keys": 0,
    "negative_reusable": 0,
    "invalid_batches": 0,
    "negative_staff_batches": 0,
    "negative_available_holdings": 0,
    "negative_warehouse_totals": 0,
    "staff_batch_balance_mismatches": 0,
    "staff_ledger_mismatches": 0,
    "warehouse_batch_entry_mismatches": 0,
    "consumable_stock_batch_mismatches": 0,
    "reusable_stock_position_mismatches": 0,
    "over_received_issue_lines": 0,
    "stock_movement_sum": 9180,
    "warehouse_batch_sum": 7192,
    "reusable_position_sum": 2372,
    "staff_balance_count": 4
  }
]
~~~

Các số 0 trên database không có staff balances không tự chứng minh workflow: bằng chứng nhận/dùng/trả lấy từ SQL tests rollback và race clone có holdings thực. Đối soát aggregate không thay thế toàn bộ lịch sử/reversal/corruption matrix.

Clone browser cuối có hai số dư đã commit; [reconciliation-browser-final.json](verification/hotelops-v3/round02/reconciliation-browser-final.json) xác nhận không lệch staff ledger/batch, warehouse batch/entries, stock consumable/reusable và không over-receipt/âm số dư. Dữ liệu lần thử thất bại vẫn giữ lại. Đây là đối soát riêng sau browser, bổ sung hai database service/race ở trên.

Sau kiểm thử OM ngày 05/12, [đối soát service/race](verification/hotelops-v3/round02/om-writeoff-reconciliation.json) và [đối soát clone browser theo tồn vật lý](verification/hotelops-v3/round02/om-writeoff-reconciliation-browser-physical.json) không có số dư âm/lệch ledger, batch, stock hoặc over-receipt. Truy vấn tổng positions cũ báo 1 cặp reusable lệch tại [kết quả nguyên bản](verification/hotelops-v3/round02/om-writeoff-reconciliation-browser.json), vì cộng cả 2 đơn vị WRITTEN_OFF đã hủy vào tồn kho. [SQL đối soát sửa](verification/hotelops-v3/round02/om-writeoff-reconciliation-browser-physical.sql) loại WRITTEN_OFF/LEGACY_REVIEW/IN_TRANSIT khỏi tồn vật lý, giữ nguyên bản ghi lịch sử. Clone có READY 2356 + DAMAGED 2 + WRITTEN_OFF 2; stock reusable thực là 2358. Đây là sửa truy vấn audit, không sửa số dư để khớp. HTTP kiểm tra role_permissions giữ nguyên 157 rows/checksum, stock chỉ giảm 2 sau keeper confirm.

Các số lượng trên là sau lượt HTTP đầu. [Đối soát sau browser OM cuối](verification/hotelops-v3/round02/om-writeoff-reconciliation-browser-verified.json) ghi tiếp lần hủy thật 2 đơn vị trong bài browser; không xóa giao dịch test để khôi phục tổng giả tạo. Snapshot bàn giao vẫn lấy baseline bất biến, không lấy clone có các giao dịch này.

Phân loại đủ 31 test skip Round01: [regression-auditor-skipped31.json](verification/hotelops-v3/round02/regression-auditor-skipped31.json), ban đầu 18 relevant / 9 obsolete / 4 fixture/environment-blocked. Đây là phân loại thời điểm audit, không phải kết quả cuối. Mapping trạng thái cuối: [legacy31-final.json](verification/hotelops-v3/round02/legacy31-final.json).

Đã port/chạy regression transfer, receipt, purchase, internal request configuration, missing items/assets, maintenance, supervisor handover, workday candidates; thêm V3 equivalents cho 4 legacy flows. Evidence: legacy-relevant-result.json, remaining-regressions-result.json, last-legacy-result.json. V3 equivalent không được ghi thành original test đã pass. Tại Round02, HistoricalConsumptionWithoutAuditUsesOriginalNormAfterLiveConfigurationChanges thiếu fixture V2 no-audit/reservation. Round03 bổ sung equivalent có provenance V2 hợp lệ, chạy trên V2 và V3; test gốc vẫn skip, xem P.

Lịch sử lỗi được giữ:

- Ngày 05/12: om-writeoff-focused.trx có 6 pass/1 fail do fixture đặt expires_at trước created_at, vi phạm CK_user_sessions_dates; sửa fixture thời gian hợp lệ, giữ constraint. om-writeoff-backend-full.trx có 411 pass/1 fail/16 skip: fixture replacement chọn ngày UTC khiến ca địa phương lùi thời gian sau nửa đêm, vi phạm CK_inventory_documents_posting. Sửa phép tính ngày Asia/Ho_Chi_Minh và assert active > now; om-writeoff-backend-verified.trx chạy lại 412 pass/0 fail/16 skip. Không bỏ test hoặc nới constraint.
- Backend 409 pass/16 skip và frontend 3842 pass/1 skip là kết quả trước thay đổi quyền OM; vẫn giữ artifacts backend-holdings-final.trx và frontend-refresh-final-full.log để đối chiếu lịch sử.
- om-writeoff-http-browser-result.json: lượt browser đầu duyệt thành công nhưng timeout locator exact text của ô trạng thái có kèm reason/decisionReason. Giữ proposal đã duyệt và artifact lỗi. Runner sửa assertion kiểm tra text trong cả row; lượt om-writeoff-http-browser-verified-result.json pass cả duyệt/từ chối và physical HTTP, không thay source hoặc che lỗi backend. Đề nghị từ lần lỗi vẫn được giữ trên clone để audit.
- Round01 backend 343 pass/31 skip; frontend 3823 pass/6 fail/1 skip.
- Round02 frontend-full.log: 3830 pass/4 fail/1 skip trước khi sửa fixture; frontend-final-full.log bị ngắt để cập nhật audit, không phải full pass.
- backend-final-solution.trx: 391 pass/1 fail/19 skip; race duplicate receipt gặp SQL51500 app-lock timeout khi HTTP host cùng chạy. receipt-race-no-host.trx chạy lại 1/1 pass; chỉ xác nhận focused retry pass, không kết luận chắc nguyên nhân duy nhất là host.
- frontend-after-audit-full.log: 3836 pass/2 fail/1 skip. Hai lỗi browser đồng bộ tại maintenance-verify và hotel-router được sửa fixture và focused 3/3 pass trước lượt full cuối; không sửa production các màn hình này.
- backend-completion-build-file-contention.log: 10 warning/2 error MSB3026/MSB3027/MSB3021 do agent chính chạy build và test trùng thời điểm, DLL test bị khóa. Đã dừng chồng lệnh và build lại tuần tự; không che lỗi bằng thay source. backend-before-legacy-enablement.trx có 405 pass/19 skip; ba maintenance legacy sau đó chuyển sang biến V3 để được chạy trong lượt cuối.
- backend-completion-final.trx: 408 pass / 0 fail / 16 skip trước sửa hiển thị reusable qua hai ca. reusable-holding-display.trx xác nhận regression mới 1/1 pass; lượt full cuối sau sửa được ghi riêng tại backend-holdings-final.trx.
- Các fixture clock/context/rowversion/tracker, initial write-off missing permission, audit-closure và test compilation failures có log/TRX gốc. Không xóa hoặc sửa evidence lịch sử.
- Browser vật tư: material-browser-first-actions-result.json lỗi truy vấn đối soát dùng cột received không tồn tại; runner sửa thành initial_issued + additional_issued. material-browser-second-form-refresh-result.json ghi dùng 0 thay vì 2 trong lần có tải lại form. Chưa đủ request-body/DOM evidence để xác định duy nhất nguyên nhân lần đó. Lần pass tiếp theo đợi tải lại trước nhập; bản thân lượt pass đó chưa chứng minh đã sửa tận gốc race. Bằng chứng setup và cleanup nằm trong material-browser-setup-result.json.
- material-browser-inert-fill-result.json: lần không reload đầu tiên gửi USE 0 và timeout phần trả; không tính pass. Tên artifact ghi giả thuyết runner, không khẳng định nguyên nhân đã chứng minh. Runner cuối chờ input hết inert, kiểm tra inputValue, mở details có điều kiện và lưu request payload; kiểm chứng SQL đúng USE 2. Bản sửa UI giữ draft qua remount có hai regression riêng, gồm trường hợp số dư mới giảm. Sub-agent kiểm tra SQL độc lập thấy balance1 vẫn USE 0, balance2 USE 2/RETURN 1, nhưng không xác định được duy nhất nguyên nhân lần đầu. Không kết luận mọi lần nhập 0 trước đó đều là thao tác người dùng thật trên form đang tương tác được.
- frontend-completion-final.log: 3840 pass / 0 fail / 1 skip, hoàn tất trong lúc bản sửa form được bổ sung. Để tránh coi một lượt bắt đầu trước thay đổi là bằng chứng source cuối, đã chạy lại toàn bộ tại frontend-refresh-final-full.log; kết quả cuối dùng mục I.

## L. Remaining blockers and risks

**Không còn blocker trong phạm vi V3 đã được chấp thuận và baseline được cung cấp.** Các giới hạn sau không được che thành coverage đã pass:

| Giới hạn | Tác động / bằng chứng |
|---|---|
| Original legacy fixtures | 16 backend tests vẫn skip; 12 kỳ vọng automatic/warehouse-ASSET cũ có equivalent V3, 1 no-audit có equivalent mới, 3 worker/account fixtures riêng chưa có. Phân loại chính xác từng test tại P; không tuyên bố toàn hệ thống ngoài V3 đã regression đầy đủ |
| Historical data ngoài baseline | Baseline không có staff balances/reservations/ledger. Equivalent dựng snapshot inactive hợp lệ, approved document + batch provenance và rollback; không suy diễn/khôi phục lịch sử bị mất hoặc sửa unit cũ để nhập được |
| Browser | Critical actual-use và room demo display/select chạy browser thật; nghiệp vụ còn lại qua HTTP thật. Không phải mọi vai trò/bước bằng browser; password login không chạy |
| Legacy frontend SSR | 1 dev2 positive admission skip do cần mounted effects; không phải Compact V3 hoặc thiếu quyền chạy browser trong phiên này |
| Concurrency | Đã kiểm an toàn số lượng bằng race thực; không coi đó là chứng minh throughput/liveness ở mọi tải |
| Deployment | Snapshot/upgrade giới hạn review cô lập; live chưa được áp dụng. Giữ clones/logs cho audit, không tự drop; .log bị Git ignore |

Không có auto-review rejection chưa xử lý; không chờ xác nhận quyền OM hoặc nhánh. Không bật cấu hình A, auto-allocation/auto-return hay nới trigger để lấy kết quả pass.

## M. Deployment and demo instructions

**Chỉ review trên database cô lập, chưa deploy live.** D:\FinalDbV3.sql là full snapshot với đích standalone test và từ chối database đã tồn tại. Không chạy nó lên V2 đang sử dụng. Incremental SQL mục B chưa áp dụng live. Preflight/guard mục B/P phân biệt original V2 và V3; không chạy lại contract trên Round02 V3. Mọi lệnh bàn giao hiện chỉ dành cho review cô lập.

Kiểm tra:
~~~powershell
git branch --show-current
git rev-parse HEAD
Get-FileHash D:\FinalDbV2.md -Algorithm SHA256
Get-FileHash D:\FinalDbV3.sql -Algorithm SHA256
dotnet build HotelOps.slnx
$env:HOTELOPS_V3_TEST = 'Server=.\SQL2022;Database=HotelOpsCompactV3Test20261204;Integrated Security=True;TrustServerCertificate=True'
$env:HOTELOPS_V3_CONCURRENCY_TEST = 'Server=.\SQL2022;Database=HotelOpsCompactV3Test2026120402;Integrated Security=True;TrustServerCertificate=True'
dotnet test HotelOps.slnx
~~~

Tắt HTTP host dùng race database trước chạy concurrency. Không dùng connection live. Các biến môi trường chỉ process-local; không sửa shared appsettings/User Secrets.

Chạy review backend và frontend bằng hai terminal:
~~~powershell
$env:ConnectionStrings__HotelOpsDb = 'Server=.\SQL2022;Database=HotelOpsCompactV3Test20261205108;Integrated Security=True;TrustServerCertificate=True'
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project src/HotelOps.Api --no-launch-profile --urls http://127.0.0.1:5299
~~~
~~~powershell
cd frontend
npm.cmd run build
$env:API_PROXY_TARGET = 'http://127.0.0.1:5299'
npm.cmd run dev
~~~

Host có background synchronization; luôn xác nhận đích SQL trước khởi động. Tài khoản/password từ baseline local của người dùng, không ghi vào report. HTTP smoke đã chạy dùng session test, không có lời khẳng định password login đã kiểm chứng.

Demo service SQL đã có bằng chứng:
1. HK vào ca, tạo MR; Storekeeper approve rồi post ISSUE riêng; nhân viên nhận một phần, kiểm tra outstanding/holding và retry.
2. Nhận việc/start, ghi dùng thực tế, ảnh/hoàn tất/inspection; request trả phần unused, Storekeeper confirm; end ca giữ remainder.
3. Kỹ thuật viên chọn assigned maintenance, request vật tư, receive/use/return; sửa không vật tư không tạo stock.
4. Bulk room target, giao từng phần, xem room progress; register asset theo code/serial, retry không thêm stock.
5. GENERAL room issue; reusable broken → approved replacement request → physical issue → recovery/inspection.
6. Browser thật đã kiểm chứng request/partial receipt/use/return kết hợp HTTP thủ kho. Với ghi giảm: OM mở Yêu cầu nội bộ → Ghi giảm vật tư → duyệt/từ chối; Storekeeper xác nhận xử lý thực tế riêng. Quyền/chuỗi nghiệp vụ đã chạy HTTP thật; OM có thêm browser thật qua API/SQL, Storekeeper vẫn qua HTTP trong bài đó. Browser component tests bổ sung cả hai vai trò, không thay thế E2E toàn bộ vòng đời.

Full frontend:
~~~powershell
cd frontend
npm.cmd test
~~~

Evidence .log là local Git-ignored; TRX/JSON/script dưới docs/verification/hotelops-v3/round02 và round03. Snapshot fresh ...5108 đang có sẵn; chạy lại file full vào cùng target sẽ bị từ chối, không xóa database chỉ để chạy lại. Snapshot giữ ngoài repo vì có dữ liệu. Không tự commit/push; người dùng audit rồi quyết định.

## N. Final readiness status

~~~text
WRITE_OFF_APPROVAL_AUTHORITY = PASS_INHERITED_IR04_NO_NEW_PERMISSION
WRITE_OFF_PHYSICAL_CONFIRMATION = PASS_STOREKEEPER_SEPARATE_WITH_RACE
FIXED_ASSET_DEMO_DATA = PASS_9_ADDED_6_PRESERVED_NO_STOCK
T28_ROOM_ASSET_LIFECYCLE = PASS_HTTP_SQL
T36_AUTHORIZATION = PASS_REPRESENTATIVE_HTTP_AND_SQL_REGRESSION
T37_DATA_INTEGRITY = PASS_RECONCILIATION_RACES_V2_V3_HISTORY
T38_HOUSEKEEPING_REWORK = PASS_REAL_CREATION_ASSIGNMENT_CHILD_USE_INSPECTION_RETURN_END
T39_MAINTENANCE = PASS_WITH_AND_WITHOUT_MATERIALS_FAILED_INSPECTION_RESUME
DATABASE_TABLE_COUNT = 57
WAREHOUSE_CATEGORY_COUNT = 5_ACTIVE_7_TOTAL
WAREHOUSE_ACTIVE_ITEM_COUNT = 30_ACTIVE_31_TOTAL
FINAL_DATABASE_V3 = D:\FinalDbV3.sql_STANDALONE_VERIFIED
DATABASE_UPGRADE_PREFLIGHT = PASS_V2_ROUND02_FINAL_REPEAT_GUARD
LIVE_DATABASE_UNCHANGED = YES_NO_MUTATION_TARGETED_LIVE
BACKEND_BUILD = PASS_0_WARNINGS_0_ERRORS
FRONTEND_BUILD = PASS_2_SIGNALR_DEPENDENCY_WARNINGS
BACKEND_REGRESSION = 413_PASS_0_FAIL_16_SKIP
FRONTEND_REGRESSION = 3848_PASS_0_FAIL_1_SKIP
HTTP_INTEGRATION = PASS_150_MATCHED_ASSERTIONS_IN_DOCUMENTED_CHECKPOINT_CHAINS
END_TO_END_VERIFICATION = PASS_REAL_HTTP_BROWSER_SQL_HYBRID_NOT_ALL_STEPS_BROWSER
T01_T42_PASS_COUNT = 42
REMAINING_BLOCKERS = NONE_IN_APPROVED_V3_BASELINE_SCOPE
OVERALL_READINESS = READY_FOR_APPROVED_V3_SCOPE_LIVE_NOT_DEPLOYED
~~~

## O. Round01 audit finding closure matrix

Bảng sau giữ trạng thái bàn giao Round02 để audit lịch sử. Các PARTIAL/giới hạn lịch sử của bảng này đã được đánh giá lại tại mục P; trạng thái hiện tại nằm ở J/N/P.

| Audit Finding | Previous Status | Implemented Correction | Verification Evidence | Final Status |
|---|---|---|---|---|
| WP01 receipt/holding dependent on config/INITIAL | BLOCKED | Nullable config + receipt ledger/batch provenance, partial/discrepancy/retry | V3HoldingsTests, receipt/batch integrity, contract/snapshot | IMPLEMENTED_SQL_VERIFIED |
| WP02 full-balance return only | BLOCKED | Partial request/physical confirmation, origin/conditions/remainder | V3HoldingsTests, V3ExpiryIntegrityTests, multi-batch return | IMPLEMENTED_SQL_VERIFIED |
| WP03 cleaning requires allocation | BLOCKED | Manual acceptance/actual use/photo/inspection/end; REWORK actual USE riêng | V3ExecutionFlowTests, V3AuditClosureTests, V3ReworkMaterialTests | CORE_SQL_PASS_HISTORICAL_E2E_LIMITS |
| WP04 reusable direct issue replacement | PARTIAL | Approved MR + separate physical issue + recovery/inspection | V3ReusableReplacementTests | MAIN_FLOW_VERIFIED |
| WP04 legacy refill/generic reversal bypass | PARTIAL | Block obsolete issuance routes, provenance/authority checks | Alternate-path audit and SQL guards | PARTIAL_ALL_HTTP_PATHS_NOT_EXHAUSTIVE |
| WP04 write-off approval moved stock | PARTIAL | OM branch decision without config grant; separate Storekeeper confirm and reservation | V3WriteOffTests + om-writeoff-http-result.json + browser component | CLOSED_SQL_HTTP_VERIFIED |
| WP05 maintenance actual use | BLOCKED | Own-work MR, receipt/use/return, later-receipt confirmation guard; failed inspection/resume | V3ExecutionFlowTests, V3MaintenanceResumedTests, own-other HTTP | SERVICE_SQL_VERIFIED |
| WP06 generic room issue | BLOCKED | GENERAL optional object on existing workflow | GeneralRoomIssueBatchUsesExistingIncidentWorkflowWithoutObjectOrStock | SQL_VERIFIED |
| WP07 filters/serial/progress/partial retry | PARTIAL | Existing dialog/component enhancements | V3RoomTargetRaceTests + mock browser | IMPLEMENTED_TARGET_SQL_VERIFIED_LIFECYCLE_PARTIAL |
| WP08 concurrency/expired/duplicate | NOT_RUN | Multi-session issue/approval/target/receipt; expiry/quarantine/batch return | Final TRX + focused race evidence | EXECUTED_SCOPE_DOCUMENTED |
| WP08 ledger reconciliation | PARTIAL | Workflow delta checks, standalone all-table comparison, final read-only audit | Snapshot/reconciliation JSON | PARTIAL_HISTORICAL_AND_RACE_LIMITS |
| WP09 31 skipped backend tests | PARTIAL | Categorize all, port relevant, V3 equivalents | legacy31-final.json | PARTIAL_HISTORICAL_ORIGINAL_NOT_ALL_RUN |
| WP09 frontend failures | FAILED | Browser executable/version/session/response fixtures | Final full log, retained failed logs | SEE_FINAL_FRONTEND_RESULT |
| WP09 HTTP/browser | NOT_RUN_FULL_STACK | Actual auth/API/SQL + real room browser + employee material UI/keeper HTTP | http-isolated-smoke-result-holdings-final.json; material-browser-lifecycle-result.json | MATERIAL_FLOW_PASS_FULL_ROLE_WORK_LIFECYCLE_LIMITS |
| Final DB absent | NOT_GENERATED | One immutable-baseline full V3 snapshot | final-snapshot-verification.json | GENERATED_STANDALONE_VERIFIED |
| Source size understated untracked | PARTIAL | Cumulative HEAD and saved Round02 start comparison | change-audit-final.json | REPORTED_WITH_UNTRACKED |
| IR-01 new mutation shift bypass | OPEN | supplies route gate | V3AuditClosureTests | FIXED_SERVICE_SQL |
| IR-02 continuation after shift | OPEN | Narrow started-cleaning continuation/zero confirmation | V3AuditClosureTests | FIXED_TESTED_SCOPE |
| IR-03 no extra usage/later receipt | OPEN | Explicit Additional + stale-confirmation guard | maintenance execution test + mock browser | FIXED_CLEANING_MAINTENANCE_SCOPE |
| IR-05 frozen input after rejection | OPEN | Reset on definite 4xx, preserve uncertain retry | frontend-audit-closure-final.log | FIXED_COMPONENT_TEST |
| IR-04 OM write-off permission | OPEN | Explicit user approval 05/12; narrow branch-role authority, no configuration grant | V3WriteOffTests; om-writeoff-http-result.json; om-writeoff-browser-final.log | CLOSED_SQL_HTTP_COMPONENT_VERIFIED |
| IR-06 wrong resource branch | OPEN | Resolve work/document/return audit separately | V3ShiftFilterTests | FIXED_2_SQL_FILTER_TESTS_PASS |
| Material input refresh | OPEN_DURING_REAL_BROWSER | Draft theo work, controlled inputs, recheck số dư; runner kiểm tra input hết inert và payload thực | compact-v3-round02-materials.test.mjs; material-browser-lifecycle-result.json | FOCUSED_8_PASS_REAL_UI_HTTP_SQL_PASS |
| Reusable holdings lặp qua ca | KNOWN_DISPLAY_LIMIT | Current positions chỉ gắn allocation chưa đóng mới nhất; giữ ledger từng allocation | ReusableCustodyAppearsOnceAcrossTwoManuallyReceivedShiftAllocations; reusable-holding-display.trx | FIXED_SQL_VERIFIED |

Không thay lịch sử thất bại bằng kết quả pass mới. Không đưa snapshot V2 đổi tên làm V3; không đưa fixture-approved write-off hoặc mock browser thành bằng chứng hoàn tất toàn hệ thống.

## P. ROUND03 FINAL AUDIT CLOSURE

Round03 kế thừa kết quả và quyết định IR-04; không viết lại luồng đã chạy đúng. Quyết định mới nhất của người dùng (regression IR-04, không tạo permission trùng) ưu tiên hơn đề xuất thêm REUSABLE_WRITE_OFF_APPROVE trong tài liệu Round03.

| Finding | Previous Status | Implemented Correction | Evidence | Final Status |
|---|---|---|---|---|
| IR-04 OM write-off approval | CLOSED Round02 | Giữ narrow branch-role decision; không thêm permission/grant; regression approve/reject/reservation/denials | [final-integrity.json](verification/hotelops-v3/round03/final-integrity.json); V3WriteOffTests trong full TRX; browser OM Round02 | PASS |
| T28 | PARTIAL | Kiểm register/edit/condition/transfer/handover/accept/retire; recover DIRTY/DAMAGED, laundry/approved redistribution, write-off thật | [lifecycle-1796410649817.json](verification/hotelops-v3/round03/lifecycle-1796410649817.json); [closure-1796411613037.json](verification/hotelops-v3/round03/closure-1796411613037.json) | PASS |
| T36 | PARTIAL | HTTP middleware thực cho mutation đại diện; role/branch/owner/expired/revoked/anonymous | [final-results.json](verification/hotelops-v3/round03/final-results.json); [reusable-auth-1796411445717.json](verification/hotelops-v3/round03/reusable-auth-1796411445717.json); [closure-1796411613037.json](verification/hotelops-v3/round03/closure-1796411613037.json) | PASS |
| T37 | PARTIAL | Concurrent return, recovery-vs-disposal, reconcile; no-audit history từ snapshot inactive có thật, positive/zero/corrupt/wrong room | [historical-original-v2.trx](verification/hotelops-v3/round03/historical-original-v2.trx); [backend-final-verified.trx](verification/hotelops-v3/round03/backend-final-verified.trx); [closure-1796411613037.json](verification/hotelops-v3/round03/closure-1796411613037.json) | PASS |
| T38 | PARTIAL | Tạo/phân công CLEANING/REWORK bằng API, USE cha/con riêng, photo/fail/pass/end/partial-return race | [lifecycle-1796410713064.json](verification/hotelops-v3/round03/lifecycle-1796410713064.json); [lifecycle-checkpoint.json](verification/hotelops-v3/round03/lifecycle-checkpoint.json) | PASS |
| T39 | PARTIAL | Hai scenario report/approve/create/assign/repair/verify; failed inspection/resume/use/return | [maintenance-1796410875561.json](verification/hotelops-v3/round03/maintenance-1796410875561.json); [maintenance-1796410946338.json](verification/hotelops-v3/round03/maintenance-1796410946338.json) | PASS |
| Fixed asset demo | 6 assets, chỉ điều hòa | 3 type + 9 assets có mã/serial riêng tại 101/102/103, 9 events + 1 audit; duplicate-safe | [snapshot-verification.json](verification/hotelops-v3/round03/snapshot-verification.json); browser object lists trong [final-integrity.json](verification/hotelops-v3/round03/final-integrity.json); browser detail trong [closure-1796411613037.json](verification/hotelops-v3/round03/closure-1796411613037.json) | PASS, tổng 15 |
| Backend skipped tests | 16 SKIP | Phân loại từng test; bổ sung equivalent no-audit thực V2/V3; không restore auto-kit | [skip-review.json](verification/hotelops-v3/round03/skip-review.json); bảng bên dưới | REVIEWED, 16 original vẫn SKIP |
| Frontend skipped test | 1 SKIP | Xác định dev2 SSR không chạy mounted effects; giữ giới hạn riêng | [skip-review.json](verification/hotelops-v3/round03/skip-review.json); full log | REVIEWED, ngoài Compact V3 |
| Final standalone DB | Round02 snapshot | V2 bất biến + exact contract + optional demo, không test transactions; fresh HotelOpsCompactV3Test20261205108 | [snapshot-verification.json](verification/hotelops-v3/round03/snapshot-verification.json) | PASS |
| Upgrade preflight | Chưa phân biệt đủ | Kiểm actual nullable/trigger + demo; V2 marker 3.0.0 không đủ; chặn repeat và demo trên V2 | [preflight.sql](verification/hotelops-v3/round03/preflight.sql); [upgrade-guard.sql](verification/hotelops-v3/round03/upgrade-guard.sql); [demo-v2-rejected.log](verification/hotelops-v3/round03/demo-v2-rejected.log) | PASS |
| Live protection | Không thay live | Mọi mutation target cô lập, giữ baseline hash; không shared config/secrets/commit/push | Snapshot metadata, runner target guards, hashes tại B | PASS |

**Ranh giới kiểm chứng HTTP/browser.** Host dùng database ...4106 đã có dữ liệu audit; session tạm được insert SQL, token chỉ trong bộ nhớ, middleware xác thực thật. Ca và mọi operational action mới đi qua API, ngoại trừ optional seed demo được nêu riêng và test lịch sử rollback. Không tạo test users hoặc đổi grants. Browser dùng Edge có sẵn, không mock API. Sau mỗi runner, host/Vite dừng và session tạm bị thu hồi.

Cleaning **730**, REWORK **732**, employee **439**: tạo ca/phân công bằng API; MR → keeper approval → ISSUE **574** → nhận 5; browser actual USE **2** trên cha; HTTP USE **1** trên con, retry cùng key; ảnh thật qua evidence API; supervisor fail rồi pass độc lập; request return **11680**, hai HTTP keeper confirm đồng thời + retry chỉ trả **1**; kết thúc ca giữ **1**. SQL after-shift tests xác nhận chỉ việc đã bắt đầu được tiếp tục, không cho request vật tư mới ngoài ca. Không thêm điều kiện bắt buộc khai báo zero-use mới cho mọi REWORK.

Maintenance A: incident **734**, repair **735**, asset **10**, không vật tư; stock **9543 → 9543**, asset GOOD và readiness READY. Maintenance B: incident **737**, repair **738**, asset **13**, ISSUE **577**, balance **4**; nhận **5**, browser USE **2**, failed verification, phân công/nhận lại, HTTP additional USE **1** retry-safe; thiếu ảnh mới trả **400 MAINTENANCE_PHOTO_REQUIRED**, upload rồi hoàn tất/independent pass; trả **1**, giữ **1**, warehouse **9543 → 9539**. Kỹ thuật viên không tự kiểm tra độc lập. Không có fixed equipment trong kho.

Reusable: approved room issue **4** → thu hồi **2 DIRTY + 2 DAMAGED**, giữ condition. Keeper proposal → OM duyệt → keeper physical confirm cạnh tranh với move toàn bộ DAMAGED: confirm thành công, conflicting move 409, retry không giảm lần nữa. Nhánh reject giải phóng reserved quantity; approval không stock. DIRTY sau xử lý LAUNDRY → READY được cấp sang phòng 105 bằng request **590**/issue **591**, không ghi đè quantity. Full backend bổ sung self-approval, expired role/membership/account và legacy already-posted disposal guards.

**Số lượt thực tế, không đếm checkpoint như HTTP.** Các chain được chọn có 150 HTTP assertions khớp expected status, 2 lỗi kỳ vọng của runner được giữ trong artifact cũ, và 8 browser thao tác/kiểm tra phòng (2 USE + 3 object-selection lists + 3 room detail displays). Đây không phải 8 scenario E2E độc lập. [final-results.json](verification/hotelops-v3/round03/final-results.json) ghi count từng file: lifecycle cuối 37 HTTP + 8 checkpoint; maintenance cuối 9 HTTP + 20 checkpoint; reusable 41 HTTP; closure 14 HTTP; các bước đã hoàn thành trước đó nằm trong hai artifact được link ở bảng. Không cộng lại các bước checkpoint. Bằng chứng final-integrity nối 41 HTTP/3 browser đã hoàn tất với truy vấn reconcile chạy lại sau lỗi BOM; không đổi trạng thái FAIL của artifact gốc.

**Lịch sử V2.** Baseline ...4102 có 0 staff balances/reservations/ledger và 0 active A, nhưng còn inactive immutable configurations. Test mới chọn revision có unit khớp catalog; dùng request được duyệt và SUPPLY_ISSUE/INITIAL có nguồn hợp lệ theo các trigger V2, batch issue rồi USE có reservation. Đọc historical không audit vẫn dùng capacity/per-guest đã chụp khi room capacity/active state đổi; positive USE/zero consumption hợp lệ, thiếu USE hoặc sai room bị chặn; snapshot/ledger không đổi qua repeated reads. Fixture chạy pass trên V2 original và V3 upgraded, sau đó rollback; hậu kiểm V2 vẫn **6 assets / 0 balances / 0 ledger / stock 9560**. Không tạo định mức giả, không bật lại A, không xuất fixture vào snapshot. Test gốc với database NormSql20261127 vẫn skip; không khẳng định nó đã chạy, hoặc đã tái dựng mọi lịch sử ngoài baseline.

**Các lần lỗi Round03 được giữ.** Hai lần fixture lịch sử đầu bị chặn đúng bởi unit mismatch (snapshot cũ không khớp base unit) và thiếu approved-request provenance của helper INITIAL; sửa fixture, không sửa trigger/source nghiệp vụ. Giữ historical-no-audit.trx và historical-no-audit-valid-unit.trx. Runner ban đầu: SQL JSON rỗng; chọn người nhận asset không có ASSET_VIEW; chọn employee có WORKING shift cũ nhưng không trong ca hiện tại; kỳ vọng missing-photo 409 thay vì400; tạo proposal sau khi đã hủy hết vị trí; BOM trong SQL read-only. Các lần tương ứng vẫn FAIL, các bước hoàn thành có checkpoint được tiếp tục và kiểm tra đúng quantity. Standalone ...5107 giữ để audit; ...5108 kiểm chứng guard demo cuối bằng schema thực thay vì chỉ version marker. Không có production defect được xác nhận cần rewrite trong Round03.

**Review 16 backend tests bị skip.** Mỗi equivalent có tên test/flow riêng, không đổi outcome của original. Ba fixture worker/account riêng chưa provision vì ngoài sửa đổi V3; không khẳng định đầy đủ regression account/email/scheduled recurrence. Chi tiết máy đọc: [skip-review.json](verification/hotelops-v3/round03/skip-review.json).

| Test gốc | Yêu cầu gốc | Liên quan hiện tại | Equivalent V3 / evidence | Lý do skip gốc | Chặn readiness? |
|---|---|---|---|---|---|
| AutomaticReusableReturnDatabaseTests.ReturnsCleanDirtyDamagedAndPendingApprovalWithoutSweepingNewerCustody | Tự trả reusable cuối ca, giữ dirty/damaged và đồ ca mới | Auto-return đã bỏ; segregation vẫn liên quan | V3ManualReusableReturnsSegregateConditionsReservePendingDisposalAndKeepNewReceipts; Round03 recovery/write-off | Fixture auto-return cũ | Không, trong scope V3 |
| WorkerIntegrationTests.RecurrenceAndLowStockAreCommittedOnceAcrossRepeatedTicks | Scheduler recurrence/low-stock không lặp | Worker ngoài thay đổi V3; không thay logic recurrence | Không có equivalent đủ recurrence; các luồng issue thực không thay thế worker tick | Thiếu ApiTest QA/qa_admin/SOAP/MAIN và HOTELOPS_COMPACT_WORKER_TEST | Không, trong scope V3 |
| AccountManagementTests.ManagementAndResetPreserveSecurityAndRollbackOnEmailFailure | Quản lý/reset tài khoản, rollback email lỗi | Account-management ngoài thay đổi V3; auth mutation được kiểm riêng | Không có equivalent reset/email; HTTP V3 kiểm auth riêng | Thiếu Account fixture và HOTELOPS_ACCOUNT_TEST | Không, trong scope V3 |
| AutomaticReturnDatabaseTests.EndedShiftReturnsCanonicalRemainderAndRetryPostsNothing | Tự trả toàn bộ phần còn cuối ca | Bị thay bằng manual partial return | ManualPartialReturnRequiresStorekeeperAndPreservesRemainingHoldings; HTTP return race | Kỳ vọng automatic full return không còn áp dụng | Không, trong scope V3 |
| ReplenishmentReceiptDatabaseTests.ApprovedMixedReplenishmentReceivesOnceWithoutClassifyingAssetsAsConsumables | Nhập hỗn hợp ASSET/reusable/consumable, chống lặp | ASSET trong warehouse đã bị loại theo yêu cầu | ReceiptDraftDoesNotMoveStockUntilStorekeeperPosts; PartialReturnAcrossTwoActualReceiptBatchesPreservesOriginAndLedger; asset lifecycle HTTP | Fixture warehouse ASSET không hợp lệ cho catalog V3 | Không, trong scope V3 |
| Note2511DatabaseTests.ConsumableRefillRejectsPartialIssueAndRecordsFullIssueOnce | Refill phải đủ, post tự credit holding | Trái quyết định nhận/cấp từng phần V3 | ManualPartialReceiptCreditsOnlyAcceptedBatchesAndRetryDoesNotMoveStock | Fixture full refill/credit tức thì cũ | Không, trong scope V3 |
| AutomaticShiftDatabaseTests.ScheduledStaffWaitForOldCustodyBeforeNewShiftAndOperateWithoutCheckIn | Custody cũ chặn ca; tự INITIAL | Hai kỳ vọng đã thay đổi rõ | WorkdayStartsWithoutAllocationAndRepeatedSynchronizationNeverMovesStock; ReusableCustodyAppearsOnceAcrossTwoManuallyReceivedShiftAllocations | Không dựng lại automatic kit | Không, trong scope V3 |
| AutomaticShiftDatabaseTests.InitialKitShortageIssuesNothingAndKeepsSnapshotForRefill | Thiếu kit đầu ca giữ snapshot/refill | Không còn kit đầu ca | WorkdayStartsWithoutAllocationAndRepeatedSynchronizationNeverMovesStock; IssueCannotExceedWarehouseStock | Auto-allocation obsolete | Không, trong scope V3 |
| AcceptedRecoveryDatabaseTests.RecoveryIsAtomicPreservesHistoryAndReturnsOnlyUnusedCurrentCustody | Scheduler phục hồi USE và tự trả sau 5 phút | Automation đã bỏ; atomicity/history giữ | V3PreviouslyStartedCleaningUsesActualCurrentHoldingsAndPreservesOtherWorkHistory; manual return/race | Không gọi lại scheduler recovery cũ | Không, trong scope V3 |
| AutomaticShiftDatabaseTests.StaleInitialKitUnitDoesNotAbortShiftSynchronizationOrIssuePartialStock | Config kit sai đơn vị không phá đồng bộ ca | Ca V3 không đọc kit để issue | WorkdayStartsWithoutAllocationAndRepeatedSynchronizationNeverMovesStock | Kit snapshot không còn được tạo | Không, trong scope V3 |
| MaintenanceWorkerTests.LeadPlanCreatesOneMaintenanceOccurrenceAcrossRepeatedTicks | Lịch bảo trì không tạo occurrence trùng | Scheduled worker ngoài sửa đổi V3 | Không có equivalent worker recurrence; Round03 kiểm maintenance thủ công đầy đủ | Thiếu LEAD-PM-TEST/ApiTest và HOTELOPS_COMPACT_MAINTENANCE_TEST | Không, trong scope V3 |
| TaskSupplyDatabaseTests.AcceptanceConsumesFullNormOnceAndCompletionAfterShiftDoesNotChargeAgain | Accept tự dùng full norm; không dùng lặp khi complete | Auto full norm bị thay; after-shift guard vẫn giữ | StartedCleaningCanConfirmZeroUseAfterShiftButCannotRequestNewMaterials; StartedReworkCanRecordActualUseAfterShiftAndBeIndependentlyInspected | Fixture kit và auto-return cũ | Không, trong scope V3 |
| ShiftAccessNoticeDatabaseTests.OldShiftAndPendingReturnAreExplainedWithoutChangingCommandAuthorization | Notice ca cũ và pending auto-return deadline | Pending-return deadline đã bỏ; shift guard giữ | compact-shift-access-notice.test.mjs; OutOfShiftStorekeeperCannotConfirmManualReturn | Kỳ vọng SUPPLY_RETURN_PENDING cũ | Không, trong scope V3 |
| LegacyCleaningShiftDatabaseTests.CurrentShiftConsumesFullNormForPreviouslyStartedCleaningAndPreservesHistory | Tiếp tục việc cũ, giữ lịch sử, dùng norm tự động | Actual USE thay automatic full norm | V3PreviouslyStartedCleaningUsesActualCurrentHoldingsAndPreservesOtherWorkHistory | Fixture cũ cần auto-consumption | Không, trong scope V3 |
| HistoricalRoomAssessmentDatabaseTests.HistoricalConsumptionWithoutAuditUsesOriginalNormAfterLiveConfigurationChanges | Đọc consumption V2 không audit theo norm đã chụp | Còn liên quan; không được suy từ config mới | LegacyNoAuditConsumptionUsesExistingInactiveSnapshotAndRejectsMissingUse: PASS trên original V2 và upgraded V3, positive/zero/missing USE/wrong room/capacity change | Original database NormSql20261127 không tồn tại; equivalent dùng snapshot thật và approved provenance trong rollback | Không, trong scope V3 |
| MissingItemsWorkflowDatabaseTests.ActualServicesPlaceOnceBatchAtomicallyVerifyAndRouteMissingAssets | Placement, atomic batch, missing asset verification | Placement tự động đã đổi; scope còn lại giữ | V3MissingBatchUsesActualIssuedRoomCustodyAndIndependentVerification; reusable replacement SQL/HTTP | Fixture auto-placement/config/auto-return cũ | Không, trong scope V3 |

| Frontend skipped test | Yêu cầu / liên quan | Equivalent / giới hạn | Lý do | Chặn readiness? |
|---|---|---|---|---|
| NOT_RUN_AUTHORIZATION_REQUIRED: target provider positive admission needs mounted browser effects | Render tất cả operation forms sau auth admission; Legacy dev2 SSR, ngoài Compact V3 | Không có equivalent đầy đủ tất cả dev2 operation forms; mounted auth/browser regression và Compact HTTP/browser đã pass riêng | SSR không chạy mounted revalidation effects. Chuỗi skip browser startup is not authorized là lý do lịch sử, không phải chờ quyền trong phiên này. | Không, ngoài Compact V3 |

**Preflight chỉ đọc** (chạy trước SQL bắt buộc mục B; không dùng schema version riêng lẻ):

~~~sql
-- Read-only; contract upgrade must run only for ORIGINAL_V2, never repeat on V3.
SET NOCOUNT ON;
DECLARE @version nvarchar(100)=(SELECT CONVERT(nvarchar(100),value) FROM sys.extended_properties WHERE class=0 AND name='HotelOpsCompactSchema');
DECLARE @nullable bit=(SELECT is_nullable FROM sys.columns WHERE object_id=OBJECT_ID('dbo.staff_supply_balances') AND name='configuration_id');
DECLARE @demo int=(SELECT COUNT(*) FROM dbo.assets WHERE asset_code LIKE 'DEMO-V3-%' AND name LIKE '[[]DEMO V3] %');
DECLARE @state varchar(40)=CASE
 WHEN @nullable=0 AND OBJECT_ID('dbo.TR_supply_manual_receipt') IS NULL THEN 'ORIGINAL_V2'
 WHEN @version='3.0.0' AND @nullable=1 AND OBJECT_ID('dbo.TR_supply_manual_receipt') IS NOT NULL AND @demo=0 THEN 'ROUND02_V3'
 WHEN @version='3.0.0' AND @nullable=1 AND OBJECT_ID('dbo.TR_supply_manual_receipt') IS NOT NULL AND @demo=9 THEN 'FINAL_ROUND03_V3_WITH_DEMO'
 ELSE 'UNKNOWN_OR_PARTIAL_STOP' END;
SELECT DB_NAME() database_name,@state upgrade_state,@version contract_version,@demo demo_assets,
 CONVERT(bit,CASE WHEN @state='ORIGINAL_V2' THEN 1 ELSE 0 END) contract_upgrade_required,
 (SELECT COUNT(*) FROM sys.tables) table_count,
 (SELECT COUNT(*) FROM reference_values WHERE kind='ITEM_CATEGORY' AND is_active=1) active_categories,
 (SELECT COUNT(*) FROM inventory_items WHERE is_active=1) active_items,
 (SELECT COUNT(*) FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1) invalid_checks,
 (SELECT COUNT(*) FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1) invalid_foreign_keys,
 (SELECT COUNT(*) FROM sys.triggers WHERE is_disabled=1) disabled_triggers
FOR JSON PATH,WITHOUT_ARRAY_WRAPPER;
IF @state='UNKNOWN_OR_PARTIAL_STOP' THROW 51996,'Unknown or partial contract; stop for review.',1;
~~~

Original V2: preflight ORIGINAL_V2 → guard → exact contract mục B → optional demo nếu muốn. Round02 V3: không chạy contract nữa; optional demo có guard V3/idempotency. Final có 9 demo: không cần chạy lại. UNKNOWN_OR_PARTIAL_STOP phải dừng để review schema, không tự chữa bằng reset/reseed. Guard hiện cố ý chỉ cho tên database test; chưa có lệnh được thực thi/ủy quyền deploy live. Dùng sqlcmd -b hoặc SQLCMD mode với :ON ERROR EXIT; không chạy nhiều batch bỏ qua lỗi.

**Quyết định kỹ thuật Round03:** chọn rooms101/102/103 cùng branch hiện có, department ENG và OM được resolve bằng code; mã/serial bắt đầu DEMO, tối đa9assets. Dùng9REGISTER events và1audit hiện có để giữ provenance; thêm0stock. Checkpoint giữ việc đã hoàn thành để retry runner không làm lại mutation; test lịch sử dùng transaction rollback và reflection vào batch accounting có sẵn, không mở API mới. Không quyết định kiến trúc nghiệp vụ mới; 0project/DI/controller/route/dependency/table mới, 0permission/grant mới. Danh sách source cumulative/Round03 tại G; code đã xóa cumulative894dòng là thay đổi các vòng trước, Round03 xóa0dòng production.

Final deliverable: **D:\FinalDbV3.sql**, SHA-256 **B1CA067E1F4A04C3661092FCE3F1582EE19F62D0AEDAE59F13E58ECDC099E1F6**. Snapshot guard từ chối target tồn tại; không overwrite baseline/live. Báo cáo chính duy nhất vẫn là **docs/HotelOps_V3_Summary.md**. Readiness tại N dựa trên acceptance, HTTP/browser/SQL và đối soát; không dựa vào build đơn lẻ.


## Q. LIVE DEPLOYMENT PREPARATION

Ngày preflight: **05/12/2026**. Đây là phần chuẩn bị triển khai theo yêu cầu mới nhất; chỉ bổ sung báo cáo này, không sửa source/test/config, nhánh hoặc các thay đổi có sẵn. Các chỉ dẫn database test tại B/M/P là lịch sử kiểm chứng; **triển khai live dùng riêng các khối SQL tại Q**, không chạy snapshot hoặc script test-prefix trên live.

### Q1. Kết quả đọc trực tiếp live và đối chiếu baseline

**PREFLIGHT = PASS; LIVE_CONTRACT = ORIGINAL_V2; LIVE_BACKEND_V3_COMPATIBILITY = UPGRADE_REQUIRED.** Không có sai lệch nghiệp vụ/schema cản trở việc dùng contract V3 đã kiểm chứng. Chưa triển khai; không khởi động host, đăng nhập hoặc chạy smoke trên live trong phiên này.

| Kiểm tra | Kết quả thực tế |
|---|---|
| Target kết nối đọc | Windows Integrated qua local alias .\SQL2022; SQL Server trả **KienPC\SQL2022**, machine KienPC, instance SQL2022, database **HotelOpsCompact** |
| SQL Server/database | 16.0.1000.6; ONLINE; READ_WRITE; compatibility 160; SQL_Latin1_General_CP1_CI_AS; transport Shared memory, authentication NTLM |
| Schema nghiệp vụ | **57 bảng, 696 cột, 7 views, 181 indexes, 117 checks, 234 FK, 40 table triggers** |
| Bảng phụ | Live có thêm **dbo.sysdiagrams**, 0 dòng: tổng sys.tables=58. SchemaGate hiện có loại bảng này; không xóa hoặc sửa nó |
| Contract thực tế | configuration_id **NOT NULL**; chưa có TR_supply_manual_receipt; hai unique indexes và ba checks còn bản V2; hai trigger scope/provenance còn bản V2 |
| Marker | HotelOpsCompactSchema=3.0.0 và HotelOpsWarehouseV2=2.0-demo đã tồn tại ở V2. Không dùng marker để kết luận V3 |
| Constraint/trigger | 0 FK/check disabled hoặc untrusted; 0 table trigger disabled; 0 database DDL trigger và 0 server DDL trigger đang bật |
| Kho/catalog | **5 active categories / 30 active items**; giữ 2 category inactive và 1 item inactive; không có item mới |
| Tồn kho | 60 stock movements, tổng base quantity **9.560**; DVBV/DEMO-MAIN **4.780**, DVCT/DEMO-MAIN **4.780**; tổng là tổng kiểm soát nhiều đơn vị, không phải một đơn vị vật lý chung |
| Batch/reusable | 32 batches READY, warehouse quantity **7.200**, reserved=0; 28 reusable positions tại kho READY, quantity **2.360**; không có position nhân viên/phòng |
| Staff/custody | **0 allocations, 0 balances, 0 ledger, 0 staff batches, 0 reservations, 0 supply_stock_documents**; không có employee ISSUE đã post chờ nhận; không có write-off chờ xử lý |
| Assets | **6 active assets: 5 GOOD, 1 FAULTY**; 0 DEMO-V3 assets; 0 ba ASSET_TYPE demo mới |
| Nghiệp vụ đang giữ | 96 rooms (95 READY, 1 DIRTY); 4 work items (CLEANING ASSIGNED, INCIDENT CLOSED, MAINTENANCE CLOSED, INTERNAL_REQUEST COMPLETED, mỗi loại 1); 60 RECEIPT POSTED |
| Ca/lịch sử | 14 workday assignments: 3 WORKING, 9 ENDED, 2 CANCELLED; giữ 139 audit logs, 120 document events, 16 work events, 2 work assignments, 1 work interval, 1 attachment; không reset lịch sử |
| Supply configuration | 31 inactive revisions: A=17, B=8, C=6; không bật lại A để chạy V3 |
| Đối soát | 0 tồn âm; 0 lệch staff↔ledger/batch; 0 lệch warehouse↔batch entries; 0 lệch consumable stock↔batches; 0 lệch reusable stock↔physical positions; 0 nhận vượt issue |

Năm nhóm active: LINEN, AMENITIES, CLEANING, MAINTENANCE, ROOM_SPARE. Số lượng theo mã/đơn vị tại thời điểm đọc:

| Mã vật tư | Đơn vị cơ sở | DVBV / DEMO-MAIN | DVCT / DEMO-MAIN |
|---|---|---:|---:|
| CL-BLEACH | LITRE | 30 | 30 |
| CL-CLOTH | P0-EACH | 80 | 80 |
| CL-FLOOR | LITRE | 50 | 50 |
| CL-MOP | P0-EACH | 15 | 15 |
| DEMO-ITEM-2 | P0-BOTTLE | 500 | 500 |
| DEMO-ITEM-3 | P0-EACH | 200 | 200 |
| DEMO-ITEM-4 | P0-BOTTLE | 600 | 600 |
| DEMO-ITEM-5 | PAIR | 200 | 200 |
| DEMO-ITEM-6 | LITRE | 30 | 30 |
| LIN-BLANKET | P0-EACH | 80 | 80 |
| LIN-PILLOW | P0-EACH | 80 | 80 |
| LIN-PILLOWCASE | P0-EACH | 160 | 160 |
| LIN-SHEET | P0-EACH | 150 | 150 |
| MT-AA | CELL | 100 | 100 |
| MT-AAA | CELL | 100 | 100 |
| MT-BULB | P0-EACH | 40 | 40 |
| MT-ELECTRIC | P0-EACH | 30 | 30 |
| MT-FITTING | P0-EACH | 20 | 20 |
| MT-REMOTE | P0-EACH | 15 | 15 |
| P0-FILL-BODYWASH | P0-BOTTLE | 500 | 500 |
| P0-FILL-FACETOWEL | P0-EACH | 200 | 200 |
| P0-FILL-TOILETPAPER | P0-ROLL | 300 | 300 |
| P0-FILL-TOOTHBRUSH | P0-EACH | 400 | 400 |
| P0-FILL-TOOTHPASTE | P0-TUBE | 400 | 400 |
| RM-DRYER | P0-EACH | 10 | 10 |
| RM-SLIPPER | PAIR | 300 | 300 |
| TEST-DURABLE-BIN | P0-EACH | 15 | 15 |
| TEST-DURABLE-GLASS | P0-EACH | 60 | 60 |
| TEST-DURABLE-HANGER | P0-EACH | 100 | 100 |
| TEST-DURABLE-KETTLE | P0-EACH | 15 | 15 |

**Khác baseline:** có dbo.sysdiagrams rỗng, tên SQL tự sinh của một số DEFAULT/PK/UQ/FK và cách bracket/newline trong định nghĩa module. Sau khi chỉ chuẩn hóa các khác biệt biểu diễn đó, toàn bộ cột, default/computed expressions, keys, index columns/filter, checks, FK relationships/actions/trust, views và trigger bodies khớp V2. Đã so sánh hai chiều các cột của **57/57 bảng nghiệp vụ** với bản V2 cô lập ...4102 bằng EXCEPT và COUNT_BIG: **0 bảng khác dữ liệu**, bỏ rowversion do import sinh lại. Không đưa các dòng tài khoản/token/credentials vào báo cáo.

Đối chiếu trạng thái V3 thực tế dùng ...4103 (contract không demo) và ...5108 (final snapshot có demo). Khác biệt schema V2→V3 đúng phạm vi đã duyệt: **1 cột đổi nullable, 2 indexes đổi key, 3 checks thay định nghĩa, 2 triggers thay định nghĩa, 1 trigger thêm**; không thêm bảng/cột/item/permission/grant. IR-04 OM giữ đúng quyền quyết định hủy trong branch, không cấp ROOM_SUPPLY_CONFIG và không thêm permission trùng.

Fingerprint dưới đây được tính bằng chính truy vấn nhúng trong Q2, không phải hash file SQL. Schema fingerprint bỏ tên DEFAULT tự sinh, hậu tố hash của PK/UQ/FK tự sinh, bracket tên module/parent và CR; chỉ loại đúng dbo.sysdiagrams. Data fingerprint SHA-256 dựa trên tất cả cột không phải rowversion, sắp theo PK, JSON INCLUDE_NULL_VALUES và số dòng của từng bảng; chỉ lưu fingerprint, không xuất dữ liệu nguồn.

| Đối tượng | SHA-256 |
|---|---|
| File D:\FinalDbV2.md, giữ nguyên | C8A284FC75A1AF0A97B54DE949B1EEC7B44A53CE5F6A243F110B46E58F3DA3AD |
| File D:\FinalDbV3.sql, giữ nguyên | **B1CA067E1F4A04C3661092FCE3F1582EE19F62D0AEDAE59F13E58ECDC099E1F6** |
| Contract Round02 đã kiểm chứng | 570960B5ED0E94E88E07F29FDF6DA438CF6085FB76E53C3D646019E108A337DA |
| Schema live V2 = baseline ...4102 | 27D5FD6ED2AA8995DE3F52956374F846F4AF729D326E5F730C7556434CFE88BF |
| Schema final V3: ...4103 = ...5108 | F1ADDEAE940298C813F092662889948D3C160CE164C7C2E765762183C6132B78 |
| Dữ liệu live = V2 ...4102 = V3 không demo ...4103 | EE218FF0F3BF6A6FE778C7A342B7912AD2CAAD349D44210460A5B2EFCE9B7A74 |
| Dữ liệu V3 + optional demo ...5108 | 2F1ABC78729952316070EA78676800F908505F401F2C75D603C36F644CC08C67 |

SchemaGate của backend hoàn chỉnh yêu cầu 41 triggers và nullable configuration_id, nên **live hiện chưa tương thích để khởi động backend V3**. Schema dự kiến sau Q2 khớp bản final đã qua build/SQL/HTTP/browser ở Round03; đây là xác minh contract, không phải tuyên bố đã smoke live.

### Q2. SQL incremental bắt buộc — copy cả khối vào một cửa sổ SSMS

**Chưa thực thi script này, kể cả chế độ deployment trên database test.** Bốn batch DDL được đối chiếu nguyên văn với contract đã chạy thành công trước đây; ba trigger bodies đối chiếu với final database, chỉ chuẩn hóa header CREATE OR ALTER do SQL Server lưu thành CREATE. Wrapper, fingerprint queries và bốn batch bên trong đã parse bằng Microsoft SQL Server TSql160Parser: **0 lỗi cú pháp**. Các truy vấn fingerprint/integrity riêng đã chạy chỉ đọc thực tế trên live/V2/V3. Chưa chạy thử rollback/error path của wrapper mới; không gọi kiểm tra cú pháp là deployment test.

Mặc định **@ApplyUpgrade=0** chỉ đọc schema/data và trả kết quả preflight. Người triển khai đổi duy nhất thành **1** sau review để áp dụng. Khối là **một batch, không GO, không cần SQLCMD mode, không tự USE database khác**. Guard kiểm đúng server/database, expected schema và toàn bộ dữ liệu đã audit. Nếu dữ liệu live thay đổi trước lúc triển khai, guard chủ động dừng: cần preflight lại, không sửa hash hoặc bỏ guard để ép chạy.

Khi Apply=1, transaction giữ khóa độc quyền trên các bảng nghiệp vụ để giữ ảnh trước–sau ổn định; khóa này chỉ dành cho cửa sổ bảo trì đã dừng ứng dụng. Mọi DDL nằm trong dynamic batches dưới TRY/CATCH + XACT_ABORT; lỗi thì rollback. V3 đã cài sẽ bị từ chối chạy DDL lặp. Không đổi marker, không disable constraint/trigger, không chạm grants, không seed/reset dữ liệu.

~~~sql
-- Exact audited live target; this is NOT a full snapshot. No GO in this block.
-- Default: read-only preflight. Change only @ApplyUpgrade to 1 for manual deployment.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET ARITHABORT ON;
SET NUMERIC_ROUNDABORT OFF;
SET LOCK_TIMEOUT 15000;
DECLARE @ApplyUpgrade bit=0;
IF DB_NAME() COLLATE Latin1_General_100_BIN2<>N'HotelOpsCompact'
 OR CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')) COLLATE Latin1_General_100_BIN2<>N'KienPC\SQL2022'
 OR CONVERT(nvarchar(128),SERVERPROPERTY('MachineName')) COLLATE Latin1_General_100_BIN2<>N'KienPC'
 OR CONVERT(nvarchar(128),SERVERPROPERTY('InstanceName')) COLLATE Latin1_General_100_BIN2<>N'SQL2022'
 THROW 51981,'Wrong server/database: expected KienPC\SQL2022 / HotelOpsCompact.',1;
IF CONVERT(int,SERVERPROPERTY('ProductMajorVersion'))<>16
 OR NOT EXISTS(SELECT 1 FROM sys.databases WHERE name=DB_NAME() AND compatibility_level=160 AND state_desc='ONLINE' AND is_read_only=0 AND collation_name=N'SQL_Latin1_General_CP1_CI_AS')
 THROW 51982,'Unexpected SQL Server/database configuration.',1;
IF @@TRANCOUNT<>0 THROW 51983,'Use a fresh query session without an existing transaction.',1;
DECLARE @schemaQuery nvarchar(max)=N'SELECT @schemaJson=(SELECT
 (SELECT SCHEMA_NAME(t.schema_id) s,t.name FROM sys.tables t WHERE t.object_id<>COALESCE(OBJECT_ID(N''dbo.sysdiagrams''),-1) ORDER BY s,t.name FOR JSON PATH) tables,
 (SELECT OBJECT_SCHEMA_NAME(c.object_id) s,OBJECT_NAME(c.object_id) t,c.name,c.column_id,TYPE_NAME(c.user_type_id) type,c.max_length,c.precision,c.scale,c.is_nullable,c.is_identity,c.is_computed,c.collation_name,cc.definition computed_definition,dc.definition default_definition,CONVERT(nvarchar(100),ic.seed_value) seed,CONVERT(nvarchar(100),ic.increment_value) increment FROM sys.columns c JOIN sys.tables t ON t.object_id=c.object_id LEFT JOIN sys.computed_columns cc ON cc.object_id=c.object_id AND cc.column_id=c.column_id LEFT JOIN sys.default_constraints dc ON dc.object_id=c.default_object_id LEFT JOIN sys.identity_columns ic ON ic.object_id=c.object_id AND ic.column_id=c.column_id WHERE t.object_id<>COALESCE(OBJECT_ID(N''dbo.sysdiagrams''),-1) ORDER BY s,t,c.column_id FOR JSON PATH) columns,
 (SELECT OBJECT_SCHEMA_NAME(c.parent_object_id) s,OBJECT_NAME(c.parent_object_id) t,c.name,c.definition,c.is_disabled,c.is_not_trusted,c.is_not_for_replication FROM sys.check_constraints c ORDER BY s,t,c.name FOR JSON PATH) checks,
 (SELECT OBJECT_SCHEMA_NAME(f.parent_object_id) s,OBJECT_NAME(f.parent_object_id) t,CASE WHEN f.name LIKE N''FK[_][_]%'' THEN LEFT(f.name,LEN(f.name)-8) ELSE f.name END name,f.is_disabled,f.is_not_trusted,f.is_not_for_replication,f.delete_referential_action,f.update_referential_action,OBJECT_SCHEMA_NAME(f.referenced_object_id) rs,OBJECT_NAME(f.referenced_object_id) rt,(SELECT COL_NAME(fc.parent_object_id,fc.parent_column_id) pc,COL_NAME(fc.referenced_object_id,fc.referenced_column_id) rc FROM sys.foreign_key_columns fc WHERE fc.constraint_object_id=f.object_id ORDER BY fc.constraint_column_id FOR JSON PATH) cols FROM sys.foreign_keys f ORDER BY s,t,name FOR JSON PATH) foreign_keys,
 (SELECT OBJECT_SCHEMA_NAME(i.object_id) s,OBJECT_NAME(i.object_id) t,CASE WHEN i.name LIKE N''PK[_][_]%'' OR i.name LIKE N''UQ[_][_]%'' THEN LEFT(i.name,LEN(i.name)-8) ELSE i.name END name,i.type,i.is_unique,i.is_primary_key,i.is_unique_constraint,i.is_disabled,i.has_filter,i.filter_definition,(SELECT c.name,ic.key_ordinal,ic.is_descending_key,ic.is_included_column FROM sys.index_columns ic JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id WHERE ic.object_id=i.object_id AND ic.index_id=i.index_id ORDER BY ic.index_column_id FOR JSON PATH) cols FROM sys.indexes i JOIN sys.tables t ON t.object_id=i.object_id WHERE t.object_id<>COALESCE(OBJECT_ID(N''dbo.sysdiagrams''),-1) AND i.index_id>0 ORDER BY s,t,name FOR JSON PATH) indexes,
 (SELECT OBJECT_SCHEMA_NAME(tr.object_id) s,tr.name,OBJECT_SCHEMA_NAME(tr.parent_id) ps,OBJECT_NAME(tr.parent_id) pt,tr.is_disabled,tr.is_instead_of_trigger,m.uses_ansi_nulls,m.uses_quoted_identifier,TRIM(NCHAR(10)+N'' '' FROM REPLACE(REPLACE(REPLACE(m.definition,QUOTENAME(OBJECT_SCHEMA_NAME(tr.object_id))+N''.''+QUOTENAME(tr.name),OBJECT_SCHEMA_NAME(tr.object_id)+N''.''+tr.name),QUOTENAME(OBJECT_SCHEMA_NAME(tr.parent_id))+N''.''+QUOTENAME(OBJECT_NAME(tr.parent_id)),OBJECT_SCHEMA_NAME(tr.parent_id)+N''.''+OBJECT_NAME(tr.parent_id)),NCHAR(13),N'''')) definition FROM sys.triggers tr JOIN sys.sql_modules m ON m.object_id=tr.object_id WHERE tr.parent_class=1 ORDER BY s,tr.name FOR JSON PATH) triggers,
 (SELECT SCHEMA_NAME(v.schema_id) s,v.name,m.uses_ansi_nulls,m.uses_quoted_identifier,TRIM(NCHAR(10)+N'' '' FROM REPLACE(REPLACE(m.definition,QUOTENAME(SCHEMA_NAME(v.schema_id))+N''.''+QUOTENAME(v.name),SCHEMA_NAME(v.schema_id)+N''.''+v.name),NCHAR(13),N'''')) definition FROM sys.views v JOIN sys.sql_modules m ON m.object_id=v.object_id ORDER BY s,v.name FOR JSON PATH) views,
 (SELECT name,CONVERT(nvarchar(100),value) value FROM sys.extended_properties WHERE class=0 ORDER BY name FOR JSON PATH) properties
FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
SET @schemaHash=HASHBYTES(''SHA2_256'',@schemaJson);';
DECLARE @dataQuery nvarchar(max)=N'DECLARE @manifest TABLE(table_name nvarchar(260),row_count bigint,data_hash varchar(64));
DECLARE @object int,@table nvarchar(260),@cols nvarchar(max),@order nvarchar(max),@sql nvarchar(max),@rows bigint,@hash varbinary(32);
DECLARE tables_cursor CURSOR LOCAL FAST_FORWARD FOR
 SELECT object_id,QUOTENAME(SCHEMA_NAME(schema_id))+N''.''+QUOTENAME(name) FROM sys.tables WHERE object_id<>COALESCE(OBJECT_ID(N''dbo.sysdiagrams''),-1) ORDER BY SCHEMA_NAME(schema_id),name;
OPEN tables_cursor;
FETCH NEXT FROM tables_cursor INTO @object,@table;
WHILE @@FETCH_STATUS=0
BEGIN
 SELECT @cols=STRING_AGG(CONVERT(nvarchar(max),QUOTENAME(name)),N'','') WITHIN GROUP(ORDER BY column_id) FROM sys.columns WHERE object_id=@object AND system_type_id<>189;
 SELECT @order=STRING_AGG(CONVERT(nvarchar(max),QUOTENAME(c.name)),N'','') WITHIN GROUP(ORDER BY ic.key_ordinal) FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id WHERE i.object_id=@object AND i.is_primary_key=1 AND ic.key_ordinal>0;
 IF @order IS NULL THROW 51980,''Expected primary key missing.'',1;
 SET @sql=N''SELECT @rows=COUNT_BIG(*) FROM ''+@table+CASE WHEN @lockTables=1 THEN N'' WITH(TABLOCKX,HOLDLOCK)'' ELSE N'''' END+N''; SELECT @hash=HASHBYTES(''''SHA2_256'''',(SELECT ''+@cols+N'' FROM ''+@table+N'' ORDER BY ''+@order+N'' FOR JSON PATH,INCLUDE_NULL_VALUES));'';
 EXEC sys.sp_executesql @sql,N''@rows bigint OUTPUT,@hash varbinary(32) OUTPUT'',@rows OUTPUT,@hash OUTPUT;
 INSERT @manifest VALUES(@table,@rows,CONVERT(varchar(64),@hash,2));
 FETCH NEXT FROM tables_cursor INTO @object,@table;
END;
CLOSE tables_cursor;
DEALLOCATE tables_cursor;
SET @dataHash=HASHBYTES(''SHA2_256'',(SELECT table_name,row_count,data_hash FROM @manifest ORDER BY table_name FOR JSON PATH));';
DECLARE @schemaJson nvarchar(max),@schemaHash varbinary(32),@dataHash varbinary(32),@beforeData varbinary(32),@integrity nvarchar(max),@lock int;
BEGIN TRY
 IF @ApplyUpgrade=1
 BEGIN
  SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
  BEGIN TRANSACTION;
  EXEC @lock=sys.sp_getapplock @Resource=N'HotelOps.LiveV3.ContractUpgrade',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=15000;
  IF @lock<0 THROW 51984,'Deployment lock unavailable.',1;
 END;
 IF EXISTS(SELECT 1 FROM sys.triggers WHERE parent_class=0 AND is_disabled=0) OR EXISTS(SELECT 1 FROM sys.server_triggers WHERE is_disabled=0)
  THROW 51985,'Unexpected DDL trigger; review before deployment.',1;
 EXEC sys.sp_executesql @schemaQuery,N'@schemaJson nvarchar(max) OUTPUT,@schemaHash varbinary(32) OUTPUT',@schemaJson OUTPUT,@schemaHash OUTPUT;
 IF @schemaHash IS NULL OR @schemaHash NOT IN(0x27D5FD6ED2AA8995DE3F52956374F846F4AF729D326E5F730C7556434CFE88BF,0xF1ADDEAE940298C813F092662889948D3C160CE164C7C2E765762183C6132B78)
  THROW 51986,'Schema differs from audited V2/final V3. Do not force the upgrade.',1;
 IF @schemaHash=0xF1ADDEAE940298C813F092662889948D3C160CE164C7C2E765762183C6132B78 AND @ApplyUpgrade=1
  THROW 51988,'V3 already installed; refusing duplicate DDL execution.',1;
 EXEC sys.sp_executesql @dataQuery,N'@lockTables bit,@dataHash varbinary(32) OUTPUT',@ApplyUpgrade,@dataHash OUTPUT;
 SET @beforeData=@dataHash;
 SET @integrity=(SELECT DB_NAME() AS database_name,
 (SELECT COUNT(*) FROM sys.tables) AS tables,
 (SELECT COUNT(*) FROM sys.views) AS views,
 (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1) AS triggers,
 (SELECT COUNT(*) FROM reference_values WHERE kind='ITEM_CATEGORY' AND is_active=1) AS active_categories,
 (SELECT COUNT(*) FROM inventory_items WHERE is_active=1) AS active_items,
 (SELECT COUNT(*) FROM assets) AS assets,
 (SELECT COUNT(*) FROM sys.triggers WHERE is_disabled=1) AS disabled_triggers,
 (SELECT COUNT(*) FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1) AS untrusted_checks,
 (SELECT COUNT(*) FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1) AS untrusted_foreign_keys,
 (SELECT COUNT(*) FROM reusable_positions WHERE quantity<0) AS negative_reusable,
 (SELECT COUNT(*) FROM stock_batches WHERE warehouse_quantity<0 OR reserved_quantity<0 OR reserved_quantity>warehouse_quantity) AS invalid_batches,
 (SELECT COUNT(*) FROM staff_batch_balances WHERE quantity<0) AS negative_staff_batches,
 (SELECT COUNT(*) FROM staff_supply_balances WHERE initial_issued+additional_issued-used-returned-reclassified_quantity-reserved<0) AS negative_available_holdings,
 (SELECT COUNT(*) FROM (SELECT warehouse_id,item_id FROM stock_movements GROUP BY warehouse_id,item_id HAVING SUM(signed_base_qty)<0) n) AS negative_warehouse_totals,
 (SELECT COUNT(*) FROM staff_supply_balances b WHERE b.initial_issued+b.additional_issued-b.used-b.returned-b.reclassified_quantity<>
   COALESCE((SELECT SUM(s.quantity) FROM staff_batch_balances s WHERE s.balance_id=b.balance_id),0)) AS staff_batch_balance_mismatches,
 (SELECT COUNT(*) FROM staff_supply_balances b WHERE b.initial_issued<>
   COALESCE((SELECT SUM(l.quantity) FROM staff_supply_ledger l WHERE l.balance_id=b.balance_id AND l.kind='INITIAL'),0)
   OR b.additional_issued<>COALESCE((SELECT SUM(l.quantity) FROM staff_supply_ledger l WHERE l.balance_id=b.balance_id AND l.kind='ADDITIONAL'),0)
   OR b.used<>COALESCE((SELECT SUM(l.quantity) FROM staff_supply_ledger l WHERE l.balance_id=b.balance_id AND l.kind='USE'),0)
   OR b.returned<>COALESCE((SELECT SUM(l.quantity) FROM staff_supply_ledger l WHERE l.balance_id=b.balance_id AND l.kind='RETURN'),0)) AS staff_ledger_mismatches,
 (SELECT COUNT(*) FROM stock_batches b WHERE b.warehouse_quantity<>
   COALESCE((SELECT SUM(e.quantity) FROM stock_batch_entries e WHERE e.batch_id=b.batch_id AND e.kind='WAREHOUSE'),0)) AS warehouse_batch_entry_mismatches,
 (SELECT COUNT(*) FROM (SELECT m.branch_id,m.warehouse_id,m.item_id,SUM(m.signed_base_qty) quantity FROM stock_movements m GROUP BY m.branch_id,m.warehouse_id,m.item_id) m
   JOIN item_lifecycle_profiles p ON p.branch_id=m.branch_id AND p.item_id=m.item_id
   WHERE p.classification='CONSUMABLE' AND m.quantity<>COALESCE((SELECT SUM(b.warehouse_quantity) FROM stock_batches b WHERE b.branch_id=m.branch_id AND b.warehouse_id=m.warehouse_id AND b.item_id=m.item_id),0)) AS consumable_stock_batch_mismatches,
 (SELECT COUNT(*) FROM (SELECT m.branch_id,m.warehouse_id,m.item_id,SUM(m.signed_base_qty) quantity FROM stock_movements m GROUP BY m.branch_id,m.warehouse_id,m.item_id) m
   JOIN item_lifecycle_profiles p ON p.branch_id=m.branch_id AND p.item_id=m.item_id
   WHERE p.classification='REUSABLE' AND m.quantity<>COALESCE((SELECT SUM(r.quantity) FROM reusable_positions r WHERE r.branch_id=m.branch_id AND r.warehouse_id=m.warehouse_id AND r.item_id=m.item_id AND r.status NOT IN('WRITTEN_OFF','LEGACY_REVIEW','IN_TRANSIT')),0)) AS reusable_stock_position_mismatches,
 (SELECT COUNT(*) FROM (SELECT l.document_line_id FROM staff_supply_ledger l JOIN inventory_document_lines dl ON dl.line_id=l.document_line_id JOIN inventory_documents d ON d.document_id=dl.document_id
   WHERE d.kind='ISSUE' AND l.kind='ADDITIONAL' GROUP BY l.document_line_id,dl.base_qty HAVING SUM(l.quantity)>dl.base_qty) r) AS over_received_issue_lines,
 (SELECT SUM(signed_base_qty) FROM stock_movements) AS stock_movement_sum,
 (SELECT SUM(warehouse_quantity) FROM stock_batches) AS warehouse_batch_sum,
 (SELECT SUM(quantity) FROM reusable_positions) AS reusable_position_sum,
 (SELECT COUNT(*) FROM staff_supply_balances) AS staff_balance_count
FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
IF EXISTS(SELECT 1 FROM OPENJSON(@integrity) WHERE ([key] LIKE 'negative[_]%' OR [key] LIKE 'invalid[_]%' OR [key] LIKE '%[_]mismatches' OR [key] IN('disabled_triggers','untrusted_checks','untrusted_foreign_keys','over_received_issue_lines')) AND TRY_CONVERT(bigint,[value])<>0)
 THROW 51987,'Integrity violation; stop and investigate.',1;
 IF @schemaHash=0xF1ADDEAE940298C813F092662889948D3C160CE164C7C2E765762183C6132B78
 BEGIN
  SELECT N'V3_VERIFIED_NO_UPGRADE_REQUIRED' result,CONVERT(varchar(64),@schemaHash,2) schema_sha256,CONVERT(varchar(64),@dataHash,2) data_sha256,@integrity integrity_json;
  RETURN;
 END;
 IF @dataHash IS NULL OR @dataHash<>0xEE218FF0F3BF6A6FE778C7A342B7912AD2CAAD349D44210460A5B2EFCE9B7A74
  THROW 51989,'Data changed since live audit; rerun preflight and review, do not bypass.',1;
 IF @ApplyUpgrade=0
 BEGIN
  SELECT N'V2_VERIFIED_UPGRADE_REQUIRED' result,CONVERT(varchar(64),@schemaHash,2) schema_sha256,CONVERT(varchar(64),@dataHash,2) data_sha256,@integrity integrity_json;
  RETURN;
 END;
 -- Exact four mutation batches from the verified contract (SHA256 570960B5...).
 EXEC sys.sp_executesql N'ALTER TABLE dbo.staff_supply_balances ALTER COLUMN configuration_id bigint NULL;
DROP INDEX UX_supply_ledger_stock_once ON dbo.staff_supply_ledger;
CREATE UNIQUE INDEX UX_supply_ledger_stock_once ON dbo.staff_supply_ledger(document_line_id,operation_key) WHERE document_line_id IS NOT NULL;
DROP INDEX UX_supply_document_return ON dbo.supply_stock_documents;
CREATE UNIQUE INDEX UX_supply_document_return ON dbo.supply_stock_documents(allocation_id,warehouse_id,operation_key) WHERE purpose=''RETURN'';
ALTER TABLE dbo.staff_supply_balances DROP CONSTRAINT CK_supply_balance_nonnegative;
ALTER TABLE dbo.staff_supply_balances WITH CHECK ADD CONSTRAINT CK_supply_balance_nonnegative CHECK (
 ((configuration_id IS NOT NULL AND initial_target>0 AND per_guest_quantity>0)
 OR (configuration_id IS NULL AND initial_target=0 AND per_guest_quantity=0 AND initial_issued=0))
 AND initial_issued>=0 AND initial_issued<=initial_target AND additional_issued>=0 AND reserved>=0 AND used>=0 AND returned>=0
 AND initial_issued+additional_issued-used-returned-reserved-reclassified_quantity>=0 AND reclassified_quantity>=0);
ALTER TABLE dbo.stock_batch_entries DROP CONSTRAINT CK_batchentry_source;
ALTER TABLE dbo.stock_batch_entries WITH CHECK ADD CONSTRAINT CK_batchentry_source CHECK (
 (kind=''WAREHOUSE'' AND movement_id IS NOT NULL AND ledger_id IS NULL)
 OR (kind=''STAFF_USE'' AND ledger_id IS NOT NULL AND movement_id IS NULL)
 OR (kind=''STAFF_RECEIPT'' AND quantity>0 AND ledger_id IS NOT NULL AND movement_id IS NULL));
ALTER TABLE dbo.staff_supply_ledger DROP CONSTRAINT CK_supply_ledger_kind;
ALTER TABLE dbo.staff_supply_ledger WITH CHECK ADD CONSTRAINT CK_supply_ledger_kind CHECK (
 quantity>0 AND ((kind IN(''RETURN'',''ADDITIONAL'',''INITIAL'') AND document_line_id IS NOT NULL)
 OR (kind IN(''RESERVE'',''RELEASE'') AND reservation_id IS NOT NULL AND work_id IS NOT NULL)
 OR (kind=''USE'' AND work_id IS NOT NULL)));';
 EXEC sys.sp_executesql N'CREATE OR ALTER TRIGGER dbo.TR_supply_balance_scope ON dbo.staff_supply_balances AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;

 IF EXISTS(SELECT 1 FROM inserted b JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id
 LEFT JOIN dbo.supply_configurations c ON c.configuration_id=b.configuration_id
 JOIN dbo.inventory_items item ON item.item_id=b.item_id JOIN dbo.warehouses w ON w.warehouse_id=b.warehouse_id
 WHERE w.branch_id<>a.branch_id OR item.base_unit_id<>b.unit_id
 OR (b.configuration_id IS NOT NULL AND (a.branch_id<>c.branch_id OR c.supply_group<>''A'' OR c.item_id<>b.item_id OR c.warehouse_id<>b.warehouse_id
 OR c.unit_id<>b.unit_id OR b.initial_target<>c.initial_quantity OR b.per_guest_quantity<>c.per_guest_quantity))
 OR (b.configuration_id IS NULL AND (b.initial_target<>0 OR b.per_guest_quantity<>0 OR b.initial_issued<>0)))
 THROW 51504,''Supply balance snapshot or branch mismatch.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.balance_id=d.balance_id WHERE i.allocation_id<>d.allocation_id
 OR ISNULL(i.configuration_id,-1)<>ISNULL(d.configuration_id,-1) OR i.item_id<>d.item_id OR i.warehouse_id<>d.warehouse_id OR i.unit_id<>d.unit_id
 OR i.initial_target<>d.initial_target OR i.per_guest_quantity<>d.per_guest_quantity OR i.initial_issued<d.initial_issued OR i.additional_issued<d.additional_issued
 OR i.used<d.used OR i.returned<d.returned OR i.reclassified_quantity<>d.reclassified_quantity)
 THROW 51504,''Supply snapshot and cumulative balances are immutable.'',1;
END;';
 EXEC sys.sp_executesql N'CREATE OR ALTER TRIGGER dbo.TR_supply_stock_provenance ON dbo.stock_movements AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted m JOIN dbo.inventory_document_lines l ON l.line_id=m.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 LEFT JOIN dbo.supply_stock_documents sd ON sd.document_id=d.document_id LEFT JOIN dbo.staff_supply_allocations a ON a.allocation_id=sd.allocation_id
 LEFT JOIN dbo.staff_supply_balances b ON b.allocation_id=a.allocation_id AND b.item_id=m.item_id AND b.warehouse_id=m.warehouse_id
 WHERE d.kind IN(''SUPPLY_ISSUE'',''SUPPLY_RETURN'') AND (sd.document_id IS NULL OR b.balance_id IS NULL OR a.status=''CLOSED'' OR a.branch_id<>m.branch_id OR sd.warehouse_id<>m.warehouse_id OR l.unit_id<>b.unit_id OR l.conversion_factor<>1
 OR (d.kind=''SUPPLY_ISSUE'' AND (sd.purpose NOT IN(''INITIAL'',''ADDITIONAL'') OR NOT EXISTS(SELECT 1 FROM dbo.workday_assignments wa WHERE wa.assignment_id=a.assignment_id AND wa.status=''WORKING'') OR (sd.purpose=''INITIAL'' AND (l.actual_qty<>b.initial_target OR b.initial_issued<>0))))
 OR (d.kind=''SUPPLY_RETURN'' AND (sd.purpose<>''RETURN'' OR l.actual_qty<=0 OR l.actual_qty>b.initial_issued+b.additional_issued-b.used-b.returned-b.reserved-b.reclassified_quantity))))
 THROW 51506,''Stock supply movement lacks valid workday, allocation or balance provenance.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.stock_movements original ON original.movement_id=i.reversal_of_movement_id JOIN dbo.inventory_document_lines l ON l.line_id=original.line_id JOIN dbo.supply_stock_documents sd ON sd.document_id=l.document_id)
 THROW 51506,''Supply documents cannot be reversed through a generic stock operation.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.stock_movements original ON original.movement_id=i.reversal_of_movement_id
 JOIN dbo.inventory_document_lines l ON l.line_id=original.line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind=''ISSUE'' AND d.receiving_room_id IS NULL)
 THROW 51506,''Employee issuance requires physical receipt and return reconciliation.'',1;
END;';
 EXEC sys.sp_executesql N'CREATE OR ALTER TRIGGER dbo.TR_supply_manual_receipt ON dbo.staff_supply_ledger AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.staff_supply_balances b ON b.balance_id=e.balance_id
 JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id LEFT JOIN dbo.work_items w ON w.work_id=e.work_id
 WHERE e.kind=''USE'' AND e.reservation_id IS NULL AND
 (w.work_id IS NULL OR w.kind NOT IN(''CLEANING'',''REWORK'',''MAINTENANCE'') OR w.branch_id<>a.branch_id OR a.user_id<>e.actor_user_id
 OR a.status=''CLOSED'' OR w.status NOT IN(''IN_PROGRESS'',''ON_HOLD'')
 OR NOT EXISTS(SELECT 1 FROM dbo.work_assignments wa WHERE wa.work_id=w.work_id AND wa.assignee_user_id=a.user_id AND wa.assignment_status=''ACTIVE'')))
 THROW 51508,''Actual material use requires the assigned employee and active work in the holding branch.'',1;
 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.staff_supply_balances b ON b.balance_id=e.balance_id
 JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id
 LEFT JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id
 LEFT JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 LEFT JOIN dbo.inventory_documents r ON r.document_id=d.source_document_id
 WHERE (b.configuration_id IS NULL OR d.kind=''ISSUE'') AND e.kind=''ADDITIONAL'' AND
 (d.kind IS NULL OR d.kind<>''ISSUE'' OR d.posted_at IS NULL OR d.receiving_room_id IS NOT NULL OR r.document_id IS NULL OR r.kind<>''MATERIAL_REQUEST''
 OR r.created_by<>a.user_id OR e.actor_user_id<>a.user_id OR a.branch_id<>d.branch_id OR b.warehouse_id<>d.source_warehouse_id
 OR b.item_id<>l.item_id OR a.status=''CLOSED''))
 THROW 51508,''Manual holding requires actual receipt by the approved request owner.'',1;
 IF EXISTS(SELECT l.line_id FROM dbo.staff_supply_ledger e WITH(UPDLOCK,HOLDLOCK)
 JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind=''ISSUE'' AND e.kind=''ADDITIONAL'' AND l.line_id IN(SELECT document_line_id FROM inserted)
 GROUP BY l.line_id,l.base_qty HAVING SUM(e.quantity)>l.base_qty)
 THROW 51508,''Employee receipts cannot exceed issued quantity.'',1;
 IF EXISTS(SELECT e.document_line_id FROM dbo.staff_supply_ledger e
 JOIN dbo.inventory_document_lines l ON l.line_id=e.document_line_id JOIN dbo.inventory_documents d ON d.document_id=l.document_id
 WHERE d.kind IN(''SUPPLY_ISSUE'',''SUPPLY_RETURN'') AND e.document_line_id IN(SELECT document_line_id FROM inserted)
 GROUP BY e.document_line_id HAVING COUNT(*)>1)
 THROW 51508,''Legacy supply and physical return lines can be credited only once.'',1;
END;';
 EXEC sys.sp_executesql @schemaQuery,N'@schemaJson nvarchar(max) OUTPUT,@schemaHash varbinary(32) OUTPUT',@schemaJson OUTPUT,@schemaHash OUTPUT;
 IF @schemaHash IS NULL OR @schemaHash<>0xF1ADDEAE940298C813F092662889948D3C160CE164C7C2E765762183C6132B78
  THROW 51990,'Post-upgrade schema does not equal verified final V3.',1;
 EXEC sys.sp_executesql @dataQuery,N'@lockTables bit,@dataHash varbinary(32) OUTPUT',1,@dataHash OUTPUT;
 IF @dataHash IS NULL OR @dataHash<>@beforeData
  THROW 51991,'Business rows changed during schema upgrade.',1;
 SET @integrity=(SELECT DB_NAME() AS database_name,
 (SELECT COUNT(*) FROM sys.tables) AS tables,
 (SELECT COUNT(*) FROM sys.views) AS views,
 (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1) AS triggers,
 (SELECT COUNT(*) FROM reference_values WHERE kind='ITEM_CATEGORY' AND is_active=1) AS active_categories,
 (SELECT COUNT(*) FROM inventory_items WHERE is_active=1) AS active_items,
 (SELECT COUNT(*) FROM assets) AS assets,
 (SELECT COUNT(*) FROM sys.triggers WHERE is_disabled=1) AS disabled_triggers,
 (SELECT COUNT(*) FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1) AS untrusted_checks,
 (SELECT COUNT(*) FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1) AS untrusted_foreign_keys,
 (SELECT COUNT(*) FROM reusable_positions WHERE quantity<0) AS negative_reusable,
 (SELECT COUNT(*) FROM stock_batches WHERE warehouse_quantity<0 OR reserved_quantity<0 OR reserved_quantity>warehouse_quantity) AS invalid_batches,
 (SELECT COUNT(*) FROM staff_batch_balances WHERE quantity<0) AS negative_staff_batches,
 (SELECT COUNT(*) FROM staff_supply_balances WHERE initial_issued+additional_issued-used-returned-reclassified_quantity-reserved<0) AS negative_available_holdings,
 (SELECT COUNT(*) FROM (SELECT warehouse_id,item_id FROM stock_movements GROUP BY warehouse_id,item_id HAVING SUM(signed_base_qty)<0) n) AS negative_warehouse_totals,
 (SELECT COUNT(*) FROM staff_supply_balances b WHERE b.initial_issued+b.additional_issued-b.used-b.returned-b.reclassified_quantity<>
   COALESCE((SELECT SUM(s.quantity) FROM staff_batch_balances s WHERE s.balance_id=b.balance_id),0)) AS staff_batch_balance_mismatches,
 (SELECT COUNT(*) FROM staff_supply_balances b WHERE b.initial_issued<>
   COALESCE((SELECT SUM(l.quantity) FROM staff_supply_ledger l WHERE l.balance_id=b.balance_id AND l.kind='INITIAL'),0)
   OR b.additional_issued<>COALESCE((SELECT SUM(l.quantity) FROM staff_supply_ledger l WHERE l.balance_id=b.balance_id AND l.kind='ADDITIONAL'),0)
   OR b.used<>COALESCE((SELECT SUM(l.quantity) FROM staff_supply_ledger l WHERE l.balance_id=b.balance_id AND l.kind='USE'),0)
   OR b.returned<>COALESCE((SELECT SUM(l.quantity) FROM staff_supply_ledger l WHERE l.balance_id=b.balance_id AND l.kind='RETURN'),0)) AS staff_ledger_mismatches,
 (SELECT COUNT(*) FROM stock_batches b WHERE b.warehouse_quantity<>
   COALESCE((SELECT SUM(e.quantity) FROM stock_batch_entries e WHERE e.batch_id=b.batch_id AND e.kind='WAREHOUSE'),0)) AS warehouse_batch_entry_mismatches,
 (SELECT COUNT(*) FROM (SELECT m.branch_id,m.warehouse_id,m.item_id,SUM(m.signed_base_qty) quantity FROM stock_movements m GROUP BY m.branch_id,m.warehouse_id,m.item_id) m
   JOIN item_lifecycle_profiles p ON p.branch_id=m.branch_id AND p.item_id=m.item_id
   WHERE p.classification='CONSUMABLE' AND m.quantity<>COALESCE((SELECT SUM(b.warehouse_quantity) FROM stock_batches b WHERE b.branch_id=m.branch_id AND b.warehouse_id=m.warehouse_id AND b.item_id=m.item_id),0)) AS consumable_stock_batch_mismatches,
 (SELECT COUNT(*) FROM (SELECT m.branch_id,m.warehouse_id,m.item_id,SUM(m.signed_base_qty) quantity FROM stock_movements m GROUP BY m.branch_id,m.warehouse_id,m.item_id) m
   JOIN item_lifecycle_profiles p ON p.branch_id=m.branch_id AND p.item_id=m.item_id
   WHERE p.classification='REUSABLE' AND m.quantity<>COALESCE((SELECT SUM(r.quantity) FROM reusable_positions r WHERE r.branch_id=m.branch_id AND r.warehouse_id=m.warehouse_id AND r.item_id=m.item_id AND r.status NOT IN('WRITTEN_OFF','LEGACY_REVIEW','IN_TRANSIT')),0)) AS reusable_stock_position_mismatches,
 (SELECT COUNT(*) FROM (SELECT l.document_line_id FROM staff_supply_ledger l JOIN inventory_document_lines dl ON dl.line_id=l.document_line_id JOIN inventory_documents d ON d.document_id=dl.document_id
   WHERE d.kind='ISSUE' AND l.kind='ADDITIONAL' GROUP BY l.document_line_id,dl.base_qty HAVING SUM(l.quantity)>dl.base_qty) r) AS over_received_issue_lines,
 (SELECT SUM(signed_base_qty) FROM stock_movements) AS stock_movement_sum,
 (SELECT SUM(warehouse_quantity) FROM stock_batches) AS warehouse_batch_sum,
 (SELECT SUM(quantity) FROM reusable_positions) AS reusable_position_sum,
 (SELECT COUNT(*) FROM staff_supply_balances) AS staff_balance_count
FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
IF EXISTS(SELECT 1 FROM OPENJSON(@integrity) WHERE ([key] LIKE 'negative[_]%' OR [key] LIKE 'invalid[_]%' OR [key] LIKE '%[_]mismatches' OR [key] IN('disabled_triggers','untrusted_checks','untrusted_foreign_keys','over_received_issue_lines')) AND TRY_CONVERT(bigint,[value])<>0)
 THROW 51987,'Integrity violation; stop and investigate.',1;
 COMMIT TRANSACTION;
 SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
 SELECT N'V3_UPGRADE_COMMITTED_DATA_PRESERVED' result,CONVERT(varchar(64),@schemaHash,2) schema_sha256,CONVERT(varchar(64),@dataHash,2) data_sha256,@integrity integrity_json;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
 THROW;
END CATCH;
~~~

### Q3. Optional: chín fixed asset demo — chạy riêng, sau Q2

**Không bắt buộc cho contract hoặc backend. Không nhập FinalDbV3.sql vào live.** Khối dưới tái sử dụng seed Round03, thêm guard live/final schema, TRY/CATCH rollback và kiểm xung đột identity. Nó chỉ thêm ba ASSET_TYPE (Tủ lạnh/Quạt/Tivi), chín assets mã/serial DEMO tại **DVBV, phòng 101/102/103**, chín REGISTER events và một audit. Actor OM hiện có được resolve theo role, trạng thái và branch; không tạo user/grant. Không tạo inventory item hay stock movement.

Live hiện đủ ba phòng/ENG và chưa có các demo identities. Mặc định **@ApplyDemo=0** không thêm dữ liệu; chọn 1 khi muốn thêm demo. Sau lần đầu phải có 15 assets; retry cùng dữ liệu thêm 0 assets/events/audit. Nếu asset đã chuyển phòng, đổi identity/tình trạng hoặc không còn active, script dừng để review, không ghi đè. Không dùng demo thay cho mã tài sản thực khi đưa hệ thống vào vận hành.

~~~sql
-- OPTIONAL: nine fixed assets only. Not needed by the V3 schema/backend.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET ARITHABORT ON;
SET NUMERIC_ROUNDABORT OFF;
SET LOCK_TIMEOUT 15000;
DECLARE @ApplyDemo bit=0;
IF DB_NAME() COLLATE Latin1_General_100_BIN2<>N'HotelOpsCompact'
 OR CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')) COLLATE Latin1_General_100_BIN2<>N'KienPC\SQL2022'
 OR CONVERT(nvarchar(128),SERVERPROPERTY('MachineName')) COLLATE Latin1_General_100_BIN2<>N'KienPC'
 OR CONVERT(nvarchar(128),SERVERPROPERTY('InstanceName')) COLLATE Latin1_General_100_BIN2<>N'SQL2022'
 THROW 51981,'Wrong server/database: expected KienPC\SQL2022 / HotelOpsCompact.',1;
IF CONVERT(int,SERVERPROPERTY('ProductMajorVersion'))<>16
 OR NOT EXISTS(SELECT 1 FROM sys.databases WHERE name=DB_NAME() AND compatibility_level=160 AND state_desc='ONLINE' AND is_read_only=0 AND collation_name=N'SQL_Latin1_General_CP1_CI_AS')
 THROW 51982,'Unexpected SQL Server/database configuration.',1;
IF @@TRANCOUNT<>0 THROW 51983,'Use a fresh query session without an existing transaction.',1;
IF @ApplyDemo=0
BEGIN
 SELECT N'OPTIONAL_DEMO_NOT_APPLIED' result,(SELECT COUNT(*) FROM dbo.assets) assets;
 RETURN;
END;
DECLARE @schemaQuery nvarchar(max)=N'SELECT @schemaJson=(SELECT
 (SELECT SCHEMA_NAME(t.schema_id) s,t.name FROM sys.tables t WHERE t.object_id<>COALESCE(OBJECT_ID(N''dbo.sysdiagrams''),-1) ORDER BY s,t.name FOR JSON PATH) tables,
 (SELECT OBJECT_SCHEMA_NAME(c.object_id) s,OBJECT_NAME(c.object_id) t,c.name,c.column_id,TYPE_NAME(c.user_type_id) type,c.max_length,c.precision,c.scale,c.is_nullable,c.is_identity,c.is_computed,c.collation_name,cc.definition computed_definition,dc.definition default_definition,CONVERT(nvarchar(100),ic.seed_value) seed,CONVERT(nvarchar(100),ic.increment_value) increment FROM sys.columns c JOIN sys.tables t ON t.object_id=c.object_id LEFT JOIN sys.computed_columns cc ON cc.object_id=c.object_id AND cc.column_id=c.column_id LEFT JOIN sys.default_constraints dc ON dc.object_id=c.default_object_id LEFT JOIN sys.identity_columns ic ON ic.object_id=c.object_id AND ic.column_id=c.column_id WHERE t.object_id<>COALESCE(OBJECT_ID(N''dbo.sysdiagrams''),-1) ORDER BY s,t,c.column_id FOR JSON PATH) columns,
 (SELECT OBJECT_SCHEMA_NAME(c.parent_object_id) s,OBJECT_NAME(c.parent_object_id) t,c.name,c.definition,c.is_disabled,c.is_not_trusted,c.is_not_for_replication FROM sys.check_constraints c ORDER BY s,t,c.name FOR JSON PATH) checks,
 (SELECT OBJECT_SCHEMA_NAME(f.parent_object_id) s,OBJECT_NAME(f.parent_object_id) t,CASE WHEN f.name LIKE N''FK[_][_]%'' THEN LEFT(f.name,LEN(f.name)-8) ELSE f.name END name,f.is_disabled,f.is_not_trusted,f.is_not_for_replication,f.delete_referential_action,f.update_referential_action,OBJECT_SCHEMA_NAME(f.referenced_object_id) rs,OBJECT_NAME(f.referenced_object_id) rt,(SELECT COL_NAME(fc.parent_object_id,fc.parent_column_id) pc,COL_NAME(fc.referenced_object_id,fc.referenced_column_id) rc FROM sys.foreign_key_columns fc WHERE fc.constraint_object_id=f.object_id ORDER BY fc.constraint_column_id FOR JSON PATH) cols FROM sys.foreign_keys f ORDER BY s,t,name FOR JSON PATH) foreign_keys,
 (SELECT OBJECT_SCHEMA_NAME(i.object_id) s,OBJECT_NAME(i.object_id) t,CASE WHEN i.name LIKE N''PK[_][_]%'' OR i.name LIKE N''UQ[_][_]%'' THEN LEFT(i.name,LEN(i.name)-8) ELSE i.name END name,i.type,i.is_unique,i.is_primary_key,i.is_unique_constraint,i.is_disabled,i.has_filter,i.filter_definition,(SELECT c.name,ic.key_ordinal,ic.is_descending_key,ic.is_included_column FROM sys.index_columns ic JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id WHERE ic.object_id=i.object_id AND ic.index_id=i.index_id ORDER BY ic.index_column_id FOR JSON PATH) cols FROM sys.indexes i JOIN sys.tables t ON t.object_id=i.object_id WHERE t.object_id<>COALESCE(OBJECT_ID(N''dbo.sysdiagrams''),-1) AND i.index_id>0 ORDER BY s,t,name FOR JSON PATH) indexes,
 (SELECT OBJECT_SCHEMA_NAME(tr.object_id) s,tr.name,OBJECT_SCHEMA_NAME(tr.parent_id) ps,OBJECT_NAME(tr.parent_id) pt,tr.is_disabled,tr.is_instead_of_trigger,m.uses_ansi_nulls,m.uses_quoted_identifier,TRIM(NCHAR(10)+N'' '' FROM REPLACE(REPLACE(REPLACE(m.definition,QUOTENAME(OBJECT_SCHEMA_NAME(tr.object_id))+N''.''+QUOTENAME(tr.name),OBJECT_SCHEMA_NAME(tr.object_id)+N''.''+tr.name),QUOTENAME(OBJECT_SCHEMA_NAME(tr.parent_id))+N''.''+QUOTENAME(OBJECT_NAME(tr.parent_id)),OBJECT_SCHEMA_NAME(tr.parent_id)+N''.''+OBJECT_NAME(tr.parent_id)),NCHAR(13),N'''')) definition FROM sys.triggers tr JOIN sys.sql_modules m ON m.object_id=tr.object_id WHERE tr.parent_class=1 ORDER BY s,tr.name FOR JSON PATH) triggers,
 (SELECT SCHEMA_NAME(v.schema_id) s,v.name,m.uses_ansi_nulls,m.uses_quoted_identifier,TRIM(NCHAR(10)+N'' '' FROM REPLACE(REPLACE(m.definition,QUOTENAME(SCHEMA_NAME(v.schema_id))+N''.''+QUOTENAME(v.name),SCHEMA_NAME(v.schema_id)+N''.''+v.name),NCHAR(13),N'''')) definition FROM sys.views v JOIN sys.sql_modules m ON m.object_id=v.object_id ORDER BY s,v.name FOR JSON PATH) views,
 (SELECT name,CONVERT(nvarchar(100),value) value FROM sys.extended_properties WHERE class=0 ORDER BY name FOR JSON PATH) properties
FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
SET @schemaHash=HASHBYTES(''SHA2_256'',@schemaJson);';
DECLARE @schemaJson nvarchar(max),@schemaHash varbinary(32);
EXEC sys.sp_executesql @schemaQuery,N'@schemaJson nvarchar(max) OUTPUT,@schemaHash varbinary(32) OUTPUT',@schemaJson OUTPUT,@schemaHash OUTPUT;
IF @schemaHash IS NULL OR @schemaHash<>0xF1ADDEAE940298C813F092662889948D3C160CE164C7C2E765762183C6132B78
 THROW 51991,'Verified final V3 contract required before optional demo.',1;
BEGIN TRY
BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock=sys.sp_getapplock @Resource=N'HotelOps.Round03.DemoAssets',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000;
IF @lock<0 THROW 51992,'Demo seed lock unavailable.',1;
DECLARE @branch bigint,@department bigint,@actor bigint;
SELECT TOP(1) @branch=b.branch_id FROM branches b WHERE b.is_active=1
 AND (SELECT COUNT(*) FROM rooms r WHERE r.branch_id=b.branch_id AND r.is_active=1 AND r.code IN ('101','102','103'))=3 ORDER BY b.branch_id;
SELECT @department=department_id FROM departments WHERE branch_id=@branch AND code='ENG' AND is_active=1;
SELECT TOP(1) @actor=ur.user_id FROM user_roles ur JOIN roles r ON r.role_id=ur.role_id JOIN users u ON u.user_id=ur.user_id
 WHERE ur.branch_id=@branch AND r.code='OPERATION_MANAGER' AND r.is_active=1 AND ur.revoked_at IS NULL
 AND ur.assigned_at<=SYSUTCDATETIME() AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME())
 AND u.account_status='ACTIVE' AND u.employment_status='ACTIVE' AND u.deleted_at IS NULL ORDER BY ur.user_id;
IF @branch IS NULL OR @department IS NULL OR @actor IS NULL OR NOT EXISTS(SELECT 1 FROM branches WHERE branch_id=@branch AND code='DVBV') THROW 51993,'Existing demo room/department/actor references missing.',1;
DECLARE @types TABLE(code varchar(60),name nvarchar(150));
INSERT @types VALUES('DEMO-REFRIGERATOR',N'Tủ lạnh'),('DEMO-FAN',N'Quạt'),('DEMO-TV',N'Tivi');
IF EXISTS(SELECT 1 FROM @types t JOIN reference_values v ON v.kind='ASSET_TYPE' AND v.code=t.code WHERE v.name<>t.name OR v.is_active<>1)
 THROW 51994,'Existing demo type conflicts; review without overwriting.',1;
INSERT reference_values(kind,code,name,sort_order,is_active)
 SELECT 'ASSET_TYPE',t.code,t.name,0,1 FROM @types t WHERE NOT EXISTS(SELECT 1 FROM reference_values v WHERE v.kind='ASSET_TYPE' AND v.code=t.code);
DECLARE @desired TABLE(code varchar(60),name nvarchar(200),serial nvarchar(100),room_id bigint,type_id bigint);
INSERT @desired SELECT CONCAT('DEMO-V3-',b.code,'-',r.code,'-',t.code),CONCAT(N'[DEMO V3] ',t.name,N' phòng ',r.code),
 CONCAT('DEMO-SN-',b.code,'-',r.code,'-',t.code),r.room_id,v.reference_id
 FROM rooms r JOIN branches b ON b.branch_id=r.branch_id CROSS JOIN @types t JOIN reference_values v ON v.kind='ASSET_TYPE' AND v.code=t.code
 WHERE r.branch_id=@branch AND r.is_active=1 AND r.code IN ('101','102','103');
IF EXISTS(SELECT 1 FROM @desired d JOIN assets a ON a.asset_code=d.code WHERE a.branch_id<>@branch OR a.room_id<>d.room_id OR a.asset_type_id<>d.type_id OR a.serial_number<>d.serial)
 THROW 51995,'Existing demo asset identity conflicts; review without overwriting.',1;
IF (SELECT COUNT(*) FROM @desired)<>9
 THROW 51996,'Exactly nine intended demo identities required.',1;
IF EXISTS(SELECT 1 FROM @desired d JOIN assets a ON a.serial_number=d.serial WHERE a.asset_code<>d.code)
 OR EXISTS(SELECT 1 FROM @desired d JOIN assets a ON a.asset_code=d.code WHERE NOT EXISTS(SELECT 1 WHERE a.branch_id=@branch AND a.room_id=d.room_id AND a.asset_type_id=d.type_id AND a.serial_number=d.serial AND a.is_active=1 AND a.condition_code='GOOD'))
 THROW 51997,'Demo identity conflicts with current asset; stop without overwrite.',1;
DECLARE @created TABLE(asset_id bigint,room_id bigint);
INSERT assets(branch_id,asset_code,name,asset_type_id,room_id,department_id,serial_number,condition_code,is_active,created_at,asset_type_kind)
 OUTPUT inserted.asset_id,inserted.room_id INTO @created
 SELECT @branch,d.code,d.name,d.type_id,d.room_id,@department,d.serial,'GOOD',1,SYSUTCDATETIME(),'ASSET_TYPE'
 FROM @desired d WHERE NOT EXISTS(SELECT 1 FROM assets a WHERE a.asset_code=d.code);
INSERT asset_events(branch_id,asset_id,event_type,to_room_id,new_condition,actor_user_id,operation_key,note,occurred_at)
 SELECT @branch,asset_id,'REGISTER',room_id,'GOOD',@actor,NEWID(),N'Optional Round03 DEMO seed; no warehouse receipt or issue',SYSUTCDATETIME() FROM @created;
IF EXISTS(SELECT 1 FROM @created)
 INSERT audit_logs(branch_id,actor_user_id,operation_key,entity_type,entity_key,action,after_json,occurred_at)
 VALUES(@branch,@actor,NEWID(),'DemoAssetSeed','Round03','REGISTER_DEMO_ASSETS',(SELECT asset_id,room_id FROM @created FOR JSON PATH),SYSUTCDATETIME());
SELECT (SELECT COUNT(*) FROM @created) inserted_assets,(SELECT COUNT(*) FROM @desired) expected_demo_assets;
IF (SELECT COUNT(*) FROM @desired d JOIN dbo.assets a ON a.asset_code=d.code AND a.branch_id=@branch AND a.room_id=d.room_id AND a.asset_type_id=d.type_id AND a.serial_number=d.serial AND a.is_active=1)<>9
 THROW 51998,'Optional demo post-check failed.',1;
COMMIT TRANSACTION;
SELECT N'OPTIONAL_DEMO_COMMITTED' result,(SELECT COUNT(*) FROM @created) inserted_assets,(SELECT COUNT(*) FROM dbo.assets) total_assets;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
~~~

### Q4. Trình tự triển khai thủ công và kiểm tra sau nâng cấp

1. Giữ nhánh/source hiện tại. Dừng các backend/worker/IIS/service đang trỏ HotelOpsCompact và ngừng ghi nghiệp vụ từ frontend; tránh cả bản V2 và V3 cùng hoạt động. Chưa chạy các lệnh startup ở Q5. Có 3 ca WORKING và một CLEANING ASSIGNED từ baseline: giữ nguyên, xử lý theo quy trình ứng dụng sau nâng cấp, không reset SQL.
2. Trong SSMS, kết nối **KienPC\SQL2022** bằng tài khoản DBA hiện có, chọn database **HotelOpsCompact**. Mở query mới, không có transaction trước đó. Chạy truy vấn identity bên dưới. Không đổi guard sang instance khác. Chụp full backup bằng SSMS → database → Tasks → Back Up → Full, Copy-only, destination local do DBA chọn; bật backup checksum/verify backup. Backup là bước DBA thực hiện, agent chưa tạo backup hoặc thay live.
3. Copy **toàn bộ Q2**, giữ @ApplyUpgrade=0, Execute. Phải trả **V2_VERIFIED_UPGRADE_REQUIRED**, schema hash 27D5...88BF, data hash EE218...7A74, các integrity counters lỗi bằng 0. Nếu trả V3_VERIFIED_NO_UPGRADE_REQUIRED thì không cần upgrade; nếu THROW/unknown/different thì dừng và preflight lại, không chạy những phần DDL rời.
4. Sau review, trong cùng target mở query mới với toàn bộ Q2 và đổi @ApplyUpgrade=1. Execute đúng một lần. Thành công chỉ khi nhận **V3_UPGRADE_COMMITTED_DATA_PRESERVED**, schema hash F1AD...2B78, data hash vẫn EE218...7A74. Lưu Messages/Results local, không lưu password/token. Nếu bị lỗi/timeout, script rollback; điều tra nguyên nhân trước retry. Nếu người vận hành bấm Cancel/ngắt kết nối giữa chừng, kiểm tra transaction/session đã đóng hoặc rollback trước khi tiếp tục.
5. Chạy lại toàn bộ Q2 trong query mới với @ApplyUpgrade=0. Phải trả **V3_VERIFIED_NO_UPGRADE_REQUIRED**, 58 bảng gồm sysdiagrams, 41 triggers, FK=234, checks=117, tất cả trusted/enabled; 5/30 catalog, 6 assets và 9.560 stock còn nguyên. Fingerprint schema đã kiểm cả index keys, nullable column và định nghĩa trigger/check, không chỉ counts.
6. Nếu cần demo, chạy **Q3 riêng** với @ApplyDemo=1. Kiểm inserted_assets=9, total_assets=15; tồn kho/catalog vẫn 9.560 và 5/30. Có thêm 3 ASSET_TYPE, 9 REGISTER events, 1 audit. Không cộng chín assets vào stock. Nếu không chọn demo, dừng ở 6 assets là hợp lệ.
7. Chạy truy vấn số dư bên dưới và Q2 ở mode 0 lần nữa. Sau demo hoặc sau startup/smoke, data fingerprint có thể khác baseline do giao dịch mới; kiểm schema fingerprint V3 và integrity, đối soát đúng delta nghiệp vụ. Không yêu cầu data hash của standalone ...5108 giống live sau demo vì GUID/timestamp được sinh mới.
8. Chỉ sau các bước trên mới startup Q5 và thực hiện Q6. Bất kỳ lỗi schema/integrity hoặc sai delta thực tế nào đều là chặn mở vận hành rộng; giữ bằng chứng, không reset/reseed/drop hoặc nhập lại snapshot để sửa.

~~~sql
-- Read-only identity: execute before any deployment action.
SELECT CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')) server_name,
       CONVERT(nvarchar(128),SERVERPROPERTY('MachineName')) machine_name,
       CONVERT(nvarchar(128),SERVERPROPERTY('InstanceName')) instance_name,
       DB_NAME() database_name,@@TRANCOUNT open_transactions;
-- Expected: KienPC\SQL2022 / KienPC / SQL2022 / HotelOpsCompact / 0.
~~~

~~~sql
-- Read-only inventory/holdings after upgrade/demo/smoke, on the exact target.
IF DB_NAME() COLLATE Latin1_General_100_BIN2<>N'HotelOpsCompact'
 OR CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')) COLLATE Latin1_General_100_BIN2<>N'KienPC\SQL2022'
 THROW 51981,'Wrong live target.',1;
SELECT b.code branch,w.code warehouse,i.code item,u.code unit,
       SUM(m.signed_base_qty) warehouse_quantity
FROM dbo.stock_movements m JOIN dbo.branches b ON b.branch_id=m.branch_id
JOIN dbo.warehouses w ON w.warehouse_id=m.warehouse_id
JOIN dbo.inventory_items i ON i.item_id=m.item_id
JOIN dbo.reference_values u ON u.reference_id=i.base_unit_id
GROUP BY b.code,w.code,i.code,u.code ORDER BY b.code,w.code,i.code;
SELECT a.branch_id,a.user_id,b.balance_id,b.item_id,b.warehouse_id,b.configuration_id,
       b.initial_issued,b.additional_issued,b.used,b.returned,b.reserved,
       b.initial_issued+b.additional_issued-b.used-b.returned-b.reclassified_quantity outstanding,
       b.initial_issued+b.additional_issued-b.used-b.returned-b.reclassified_quantity-b.reserved available
FROM dbo.staff_supply_balances b JOIN dbo.staff_supply_allocations a ON a.allocation_id=b.allocation_id;
SELECT branch_id,item_id,warehouse_id,user_id,room_id,status,quantity
FROM dbo.reusable_positions ORDER BY branch_id,item_id,position_id;
SELECT (SELECT COUNT(*) FROM dbo.assets) assets,
       (SELECT COUNT(*) FROM dbo.assets WHERE asset_code LIKE 'DEMO-V3-%') demo_assets,
       (SELECT COUNT(*) FROM dbo.reference_values WHERE kind='ITEM_CATEGORY' AND is_active=1) active_categories,
       (SELECT COUNT(*) FROM dbo.inventory_items WHERE is_active=1) active_items;
~~~

### Q5. Startup đúng connection target và password login thật

Các lệnh dưới **dành cho người dùng chạy sau upgrade**, từ root repository hiện tại. Không sửa shared appsettings/User Secrets. Environment override chỉ sống trong cửa sổ PowerShell này; nó chốt target dùng cho lần chạy review local. User Secrets tại vị trí đã dò không có file đọc được trong phiên preflight; không suy đoán connection mặc định của máy. Khi vận hành bằng service/IIS phải đặt connection target tương ứng trong cấu hình triển khai riêng của host đó.

Terminal backend:

~~~powershell
Set-Location 'C:\Users\Admin\Documents\GitHub\HotelOps'
git branch --show-current
git rev-parse HEAD
Get-FileHash 'D:\FinalDbV2.md','D:\FinalDbV3.sql' -Algorithm SHA256
$env:ConnectionStrings__HotelOpsDb = 'Server=KienPC\SQL2022;Database=HotelOpsCompact;Integrated Security=True;TrustServerCertificate=True'
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project src/HotelOps.Api --no-launch-profile --urls http://127.0.0.1:5299
~~~

Kỳ vọng main / d8fe4867eebfc05033d27c26c7a6bac7ed6d503c, hash file tại Q1; HTTP listener chỉ mở sau SchemaGate thành công. Host có background reconciliation/workday: từ lúc startup, việc cập nhật trạng thái ca/thông báo có thể phát sinh bình thường, nên không dùng data fingerprint trước deployment làm oracle bất biến sau startup. Đây là lệnh review local loopback, không phải publish/IIS deployment.

Terminal frontend riêng:

~~~powershell
Set-Location 'C:\Users\Admin\Documents\GitHub\HotelOps\frontend'
$env:API_PROXY_TARGET = 'http://127.0.0.1:5299'
npm.cmd run dev -- --host localhost --port 5173
~~~

Mở **http://localhost:5173/**. Vite proxy /api tới 5299; nếu port đang bận thì dừng tiến trình đúng ứng dụng trước, không nối nhầm server cũ. Dùng cửa sổ private/profile riêng cho từng vai trò.

1. Đăng nhập bằng **Username và mật khẩu thật** của tài khoản active hiện có; không dùng EmployeeCode thay Username, không tạo user_sessions trực tiếp SQL và không sửa password hash.
2. Trong DevTools → Network, xác minh **POST /api/v2/auth/login = 200**, sau đó **GET /api/v2/auth/me = 200**; đúng user, role và branch. Không chép accessToken vào báo cáo/log hoặc chia sẻ HAR chứa token. Nếu yêu cầu đổi mật khẩu tạm, dùng màn hình đổi mật khẩu chuẩn rồi đăng nhập lại.
3. Kiểm đăng xuất rồi /me không còn được phép; đăng nhập lại bằng password. Nếu login báo 401/423/403, xử lý theo lỗi INVALID_CREDENTIALS/ACCOUNT_LOCKED/TEMPORARY_PASSWORD_EXPIRED bằng quy trình quản trị tài khoản hiện có, không bypass bằng fixture session hoặc grant Admin.
4. Xác minh Storekeeper, HK staff, supervisor/inspector, Maintenance và OM có branch membership/role còn hiệu lực; bố trí ca hợp lệ và phân công công việc qua UI cho những thao tác có shift guard. Không bật config A/INITIAL để mở khóa dọn phòng.

**Actual password login chưa được thực thi trong các vòng trước hoặc phiên preflight này.** Đây là bước bắt buộc người dùng kiểm tra sau khi chủ động mở host live; login cũng ghi session/last_login nên không thuộc kiểm tra chỉ đọc.

### Q6. Smoke thực tế sau deployment

Smoke dưới đây tạo giao dịch thật trên target người dùng đã chọn. Dùng đúng người/phòng/vật tư và số lượng thực tế; mẫu số dưới đây giúp đối soát, không yêu cầu ghi nhận sử dụng/hỏng không có thật. Ghi document/work/return/write-off IDs và lượng trước–sau để audit; không xóa giao dịch sau test. Các expected outcomes là tiêu chí kiểm, **chưa phải kết quả chạy live**.

| Bước | Thao tác và kết quả phải thấy |
|---|---|
| Ca mới | Bố trí ca và vào màn hình công việc. Không sinh INITIAL, không trừ kho và không tự hoàn trả đồ đang giữ. Ca cũ/việc cũ vẫn được giữ theo guard hiện có |
| Storekeeper approval | HK gửi MATERIAL_REQUEST cho cá nhân với vật tư CONSUMABLE đủ tồn/batch READY chưa hết hạn (ví dụ dầu gội DEMO-ITEM-2), lượng yêu cầu 6. Storekeeper duyệt 5; approval không tạo movement. Nhân viên thường không được duyệt hoặc post |
| Physical issuance | Storekeeper tạo ISSUE từ request đã duyệt, lượng 5, rồi **post riêng**. Kho S→S−5; holding usable nhân viên vẫn 0 trước nhận. Không cấp 6 vượt approved; không dùng Move trực tiếp thay approved request. Lưu request/issue ID |
| Employee receipt | Nhân viên mở **Nhận và trả vật tư cá nhân → Vật tư chờ nhận thực tế**. Nhận 3: usable=3, còn chờ=2; nhận tiếp 2: usable=5, chờ=0. Không có lần trừ kho thứ hai. Retry cùng operation key/payload không cộng lần nữa; refresh kiểm lại số nhận |
| Housekeeping actual use | Supervisor phân công CLEANING cho phòng phù hợp, HK nhận việc và làm thực tế. Tại **Vật tư thực tế sử dụng**, xác nhận dùng 2: holdings 5→3, kho giữ S−5. Hoàn tất checklist/evidence theo UI; submit sang kiểm tra, không tự đặt phòng READY |
| Inspection và REWORK | Inspector/supervisor độc lập kiểm không đạt với finding thật, tạo/phân công REWORK. Người làm nhận REWORK, ghi thêm USE 1 trên work con: holdings 3→2, warehouse không đổi. Bổ sung evidence, hoàn tất và kiểm lại PASS độc lập. Readiness chỉ READY khi cả cleaning/inspection/rework/finding và các room blocks/incidents đủ điều kiện |
| Partial return | Nhân viên đề nghị trả GOOD 1 từ số dư đã nhận. Tạo đề nghị chưa tăng kho; Storekeeper vào **Nhận trả vật tư từ nhân viên → Xác nhận nhận trả**, xác nhận vật lý 1. Holdings 2→1, kho S−5→S−4; batch/ledger cùng nguồn. Retry cùng key không tăng thêm. Kết thúc ca giữ 1, không tự sweep/return |
| Fixed asset reporting | Tại chi tiết phòng chọn tài sản thực tế (điều hòa baseline hoặc optional demo đã đăng ký), báo sự cố đúng asset. Asset xuất hiện dù config C inactive; báo cáo không tạo inventory item/stock issue và không tự sửa quantity |
| Maintenance không vật tư | Supervisor xác minh/chuyển sửa chữa và phân công kỹ thuật viên. Nhận việc, ghi kết quả + ảnh/evidence, submit và người khác verify. Không dùng vật tư thì xác nhận 0 theo UI; kho không đổi, asset condition/readiness chỉ cập nhật theo kết quả quy trình |
| Maintenance có vật tư | Tại repair work dùng **Yêu cầu vật tư cho công việc** → keeper approve → ISSUE/post → kỹ thuật viên receive. Ví dụ nhận 3, USE 1, trả GOOD 1 qua keeper confirm, còn giữ 1; kho chỉ −3 khi issue và +1 khi return, không trừ khi USE. Nếu kiểm không đạt, bổ sung thực dùng/evidence đúng lần làm lại, không dùng lại ảnh hoàn tất cũ |
| Reusable và OM write-off | Cấp reusable vào phòng bằng approved MATERIAL_REQUEST + ISSUE/post. Khi có đồ hỏng, báo sự cố, thực hiện thu hồi/xác nhận về vị trí **DAMAGED** qua workflow hiện có. Storekeeper lập đề nghị hủy 1; OM cùng branch và khác người đề nghị duyệt: proposal APPROVED nhưng quantity/stock chưa giảm, lượng chờ bị giữ khỏi thao tác xung đột. Storekeeper khác người duyệt xác nhận hủy vật lý: giảm nguồn DAMAGED đúng 1, ghi movement/audit đúng 1 |
| IR-04 và reject/retry | OM có thể duyệt/từ chối riêng đề nghị hủy; không có thêm quyền cấu hình kho. Reject một đề nghị riêng giải phóng lượng đang giữ, không ghi stock. OM/employee không được thay Storekeeper xác nhận vật lý; wrong branch/self approval bị chặn. Retry confirmation không giảm lần nữa. Xem physicallyApplied/audit **PHYSICALLY_CONFIRMED**, không đòi status POSTED mới vì proposal vẫn dùng status APPROVED |
| Đối soát cuối | Chạy Q2 @ApplyUpgrade=0 và truy vấn số dư Q4. Schema vẫn final V3; mọi negative/mismatch/untrusted/disabled counter = 0. Kiểm delta từng item/warehouse/holding theo các ID vừa tạo. 5 active groups/30 items giữ nguyên; fixed assets không thành warehouse items |

API đối chiếu khi xem Network: POST /api/v2/documents/{id}/actions/{command}; POST /api/v2/supplies/handovers/{id}/receive; POST /api/v2/supplies/work/{id}/use; POST /api/v2/supplies/returns; POST /api/v2/supplies/returns/{id}/confirm; POST /api/v2/reusable-inventory/write-offs/{id}/decision và /confirm. Dùng payload/rowVersion/operation key do UI hiện tại tạo, không sửa actor/branch hoặc dựng fixture SQL để bỏ qua authorization.

### Q7. Bằng chứng và trạng thái bàn giao preparation

Evidence chỉ đọc/so sánh/cú pháp được giữ local tại **%TEMP%\hotelops-live-deployment-preflight\**: schema/data aggregates cho live/V2/V3, schema-comparison.json, row-comparison.json, live-integrity.json, inventory-by-branch.json, fingerprints.json, round02-fingerprint.json, sql-parse-results.json, prepare-metadata.json và scripts phục vụ audit. Đây không phải full database snapshot; dữ liệu tài khoản/token không được xuất. SQL final copy-paste đầy đủ nằm ngay Q2/Q3, không phụ thuộc file temp, database test hoặc file ngoài để chạy.

- **Preflight:** PASS cho trạng thái thực tế đã đọc; live là V2, không có drift ảnh hưởng upgrade. Guard sẽ dừng nếu state thay đổi sau audit.
- **Deployment:** PREPARED_ONLY / NOT_EXECUTED. Q2 tái sử dụng đúng DDL đã kiểm chứng; wrapper mới chỉ kiểm cú pháp và các thành phần read-only, chưa được execute. Q3 optional cũng chưa được execute.
- **Compatibility:** live hiện UPGRADE_REQUIRED; sau Q2 thành công, expected schema khớp final V3. Đăng nhập password thật và live smoke vẫn NOT_RUN, cần hoàn tất Q5–Q6 trước mở vận hành rộng.
- **Build/test lượt preparation:** NOT_RUN, vì không sửa C#/frontend/test. Kết quả Round03 được giữ nguyên, không tính lại thành một lần pass mới; 16 backend/1 frontend skip và hai cảnh báo dependency đã ghi ở trên vẫn là giới hạn đã công bố.
- **Change control:** chỉ thêm mục Q của báo cáo; main/HEAD, source và các file có sẵn giữ nguyên. Không commit/push, không cài agent kit, không tạo full snapshot/FinalDbV4.sql; D:\FinalDbV3.sql giữ đúng SHA-256 tại Q1.

Chặn hiện tại trước khi chạy backend live: **contract V2 chưa được nâng cấp**. Không phát hiện blocker dữ liệu/schema cần thay đổi phạm vi V3. Tài khoản/password login thật, startup và smoke sau deployment còn cần người dùng thực hiện; không có bằng chứng để đánh dấu các bước live này đã pass.

### Q8. FINAL DEPLOYMENT VALIDATION — complete wrappers executed

Kiểm chứng thực tế ngày **05/12/2026, 11:56–12:00 giờ Việt Nam**, trên SQL Server **KienPC\SQL2022**. Mục này cập nhật trạng thái kiểm chứng của Q2/Q3/Q7: mô tả “wrapper chưa execute” ở các mục đó là trạng thái tại thời điểm preparation; **nay toàn bộ wrapper đã được execute và kiểm chứng trên database cô lập**. Không triển khai live, không khởi động backend. Không phát hiện lỗi wrapper cần sửa; **SQL live Q2 và Q3 giữ nguyên từng byte**, gồm guard server/database và mặc định Apply=0.

Hai database mới được nạp trực tiếp từ nội dung `D:\FinalDbV2.md` trong bộ nhớ, không xuất thêm file full snapshot. Chỉ đổi database target và bỏ đường dẫn MDF/LDF cố định khi tạo clone; cả hai được xác nhận đúng fingerprint V2 và dữ liệu baseline trước thử nghiệm. Không drop/overwrite database cũ hoặc mất evidence:

| Target cô lập | Mục đích / trạng thái cuối |
|---|---|
| HotelOpsCompactV3Test20261205109 | Q2 preflight → commit → repeat guard; Q3 no-op → rollback → seed → retry. Cuối: V3, 15 assets, stock 9560 |
| HotelOpsCompactV3Test20261205110 | Q2 controlled failure sau toàn bộ mutations và post-checks, trước COMMIT. Cuối: original V2, 6 assets, stock 9560 |

Các bản SQL test chỉ thay **tên database trong exact guard và thông báo lỗi tương ứng**, chọn giá trị Apply, và riêng hai bài rollback chèn `THROW 51999` ngay trước `COMMIT TRANSACTION`. Server guard vẫn kiểm đúng KienPC\SQL2022. Đã so sánh tự động toàn bộ từng script với Q2/Q3: không thay DDL, transaction, fingerprint, integrity, khóa hoặc điều kiện bảo vệ. Lỗi chủ động **không có trong SQL live**.

| Bài thực thi | Kết quả thực tế | Evidence JSON |
|---|---|---|
| Q2 ApplyUpgrade=0 trên V2 | `V2_VERIFIED_UPGRADE_REQUIRED`; schema/data hash và manifest 57 bảng trước–sau bằng nhau | q2-preflight; q2-before; q2-after-preflight |
| Q2 rollback | Đã chạy cả 4 mutation batches và qua post-check V3/data/integrity, sau đó nhận đúng lỗi **51999**; CATCH rollback. Kết nối mới xác nhận schema V2 và dữ liệu gốc; 40 triggers, không còn trigger manual receipt hoặc index/check V3 dở dang | q2-rollback; q2-after-rollback |
| Q2 ApplyUpgrade=1 | `V3_UPGRADE_COMMITTED_DATA_PRESERVED`; commit thật. Kết nối mới đọc được schema V3 và dữ liệu baseline không đổi | q2-commit; q2-after-commit |
| Q2 ApplyUpgrade=0 sau upgrade | `V3_VERIFIED_NO_UPGRADE_REQUIRED` | q2-v3-preflight |
| Q2 ApplyUpgrade=1 lặp | Lỗi **51988**, từ chối trước DDL; schema/data và manifest 57 bảng giữ nguyên | q2-duplicate; q2-after-duplicate |
| Q3 ApplyDemo=0 | `OPTIONAL_DEMO_NOT_APPLIED`, 6 assets; schema/data và manifest không đổi | q3-noop; q3-after-noop |
| Q3 rollback | Seed đã thực hiện trong transaction, result set tạm báo 9; lỗi **51999** trước COMMIT rollback toàn bộ. Sau đó còn 6 assets, **0 demo assets/types/events/audit**, schema/data đúng V3 không demo | q3-rollback; q3-after-rollback |
| Q3 ApplyDemo=1 | Result set cuối `OPTIONAL_DEMO_COMMITTED`, inserted_assets=9, total_assets=15; đúng 3 ASSET_TYPE, 9 REGISTER events và 1 DemoAssetSeed audit | q3-commit; q3-after-commit |
| Q3 ApplyDemo=1 lặp | `OPTIONAL_DEMO_COMMITTED`, inserted_assets=0; không thêm event/audit/type, schema/data hash bằng lần commit trước | q3-repeat; q3-after-repeat |
| Q2 read-only sau demo | `V3_VERIFIED_NO_UPGRADE_REQUIRED`; mọi counter integrity lỗi bằng 0 | q2-after-demo-preflight |

Sau mỗi lần chạy wrapper, phép đo riêng **trên cùng connection** xác nhận `@@TRANCOUNT=0` và `XACT_STATE()=0`. Các lần rollback còn được xác minh lại bằng connection mới, không chỉ dựa vào lỗi trả về. Q3 có result set trước COMMIT nên **không coi riêng inserted_assets=9 là thành công**; phải nhận result cuối `OPTIONAL_DEMO_COMMITTED` và kiểm dữ liệu đã lưu. Rollback có thể làm tăng identity counter và để lại khoảng trống ID theo hành vi SQL Server; không reseed, không coi identity liên tục là điều kiện đúng. Fingerprint dữ liệu đã thống nhất không bao gồm rowversion hoặc identity counter hiện tại.

**Đối chiếu dữ liệu và integrity.** Q2 giữ nguyên manifest của **57/57 bảng**, 696 cột, 5 active categories, 30 active items, tổng stock **9560**, warehouse batches **7200**, reusable positions **2360**, và 6 assets gốc. Schema V3 có **41 triggers / 117 checks / 234 FK**, tất cả enabled; checks/FK trusted. Q3 giữ nguyên toàn bộ dòng gốc của **57/57 bảng** bằng EXCEPT trên mọi cột không phải rowversion; bao gồm đầy đủ giá trị của 6 assets gốc. Có đúng bốn delta: assets **6→15**, reference_values **28→31**, asset_events **0→9**, audit_logs **139→140**. **53 bảng còn lại có hash và số dòng không đổi**, gồm inventory/stock, staff, permissions và role_permissions. Chín assets mới có đúng room/branch, type, department, serial DEMO, condition GOOD và active; FK/check hợp lệ. Sau retry, không có delta bổ sung.

| Fingerprint / artifact | SHA-256 đã xác nhận |
|---|---|
| Q2 live SQL, giữ nguyên | E029EF335F0698FD3B55DA1401B1F476FD6EDA2D36D312F3BE759FDD4C8DDB69 |
| Q3 live SQL, giữ nguyên | 4B947144D7FCABB84A93CFF306C98EEC86C370D1F091C80F05C7386A88C685E9 |
| V2 trước thử / sau Q2 rollback / live đầu–cuối | 27D5FD6ED2AA8995DE3F52956374F846F4AF729D326E5F730C7556434CFE88BF |
| V3 sau Q2 commit / Q3 rollback / seed / retry | F1ADDEAE940298C813F092662889948D3C160CE164C7C2E765762183C6132B78 |
| Business data trước/sau Q2, sau Q3 rollback, live đầu–cuối | EE218FF0F3BF6A6FE778C7A342B7912AD2CAAD349D44210460A5B2EFCE9B7A74 |
| Business data clone 5109 sau demo và retry | F76B4E8B688D948E5BDF07BB474AF18593A7C479C747D22FC98A8531E461CD25 |
| D:\FinalDbV3.sql, giữ nguyên | B1CA067E1F4A04C3661092FCE3F1582EE19F62D0AEDAE59F13E58ECDC099E1F6 |

Hash dữ liệu demo khác standalone ...5108 do ID/GUID/timestamp sinh khi chạy; expected V3 schema và mọi dòng baseline vẫn được giữ. Live được đọc fingerprint trước/sau, vẫn **ORIGINAL_V2**, stock 9560, 6 assets; không chạy wrapper Apply=1 hoặc bất kỳ mutation nào vào HotelOpsCompact.

**Evidence và phạm vi.** Toàn bộ kết quả/script chỉ dành cho clone được giữ tại `%TEMP%\hotelops-deployment-validation\` (máy hiện tại: `C:\Users\Admin\AppData\Local\Temp\hotelops-deployment-validation\`). `validation-results.json` tổng hợp **10/10 trường hợp đúng expected outcome**, gồm lỗi rollback/duplicate dự kiến; `original-rows-preserved.json` chứa đối chiếu 57 bảng, các JSON trong bảng trên chứa result sets/error/session state thật. `validate.ps1`, `verify-original-rows.ps1`, `assert-results.cjs` giữ phương pháp chạy/đối chiếu; từng bản SQL test và SHA-256 được lưu. Đây là evidence kiểm chứng, **không phải script để chạy live**; live chỉ dùng nguyên Q2/Q3 trong báo cáo.

Giữ hai JSON `q2-preflight-initial-measurement.json` và `q2-rollback-initial-measurement.json`: runner lần đầu thấy XACT_STATE=1 khi đánh giá trực tiếp trong câu SELECT có FOR JSON, dù @@TRANCOUNT=0, nên assertion runner dừng. Sau khi chụp hai giá trị vào biến **trước** câu xuất JSON và chạy lại nguyên bài Q2, cả hai đều 0; schema/data độc lập xác nhận rollback. Chỉ sửa phép đo của runner, không sửa wrapper; không tính lượt assertion lỗi ban đầu là pass hoặc khẳng định đã xác định mọi cơ chế nội bộ của kết quả đo đầu tiên.

**Change control:** chỉ bổ sung Q8; giữ nguyên nội dung báo cáo trước Q8 và toàn bộ SQL live. Đối chiếu SHA-256 **6795 file có sẵn ngoài báo cáo: 0 thay đổi**; main/HEAD vẫn `d8fe4867eebfc05033d27c26c7a6bac7ed6d503c`. V2/V3 file hash khớp bản chấp thuận. Không sửa production/frontend/test/dependency/permission, không commit/push, không tạo FinalDbV4.sql hoặc full snapshot mới. Build và application regression **NOT_RUN trong lượt này** vì chỉ kiểm chứng SQL deployment; kết quả Round03 được giữ riêng. Password login/startup/smoke live vẫn **NOT_RUN**, không được đánh dấu pass từ kiểm chứng clone.

~~~text
LIVE_PREFLIGHT = PASS_ACCEPTED_RECONFIRMED_READ_ONLY_ORIGINAL_V2
Q2_READ_ONLY_PREFLIGHT = PASS_NO_SCHEMA_OR_BUSINESS_DATA_CHANGE
Q2_FULL_TRANSACTION = PASS_COMMITTED_ON_ISOLATED_V2
Q2_SCHEMA_FINGERPRINT = PASS_ACCEPTED_FINAL_V3
Q2_DATA_PRESERVATION = PASS_ALL_57_TABLES_STOCK_9560_ORIGINAL_6_ASSETS
Q2_ROLLBACK = PASS_ORIGINAL_V2_SCHEMA_AND_DATA_RESTORED
Q2_DUPLICATE_EXECUTION_GUARD = PASS_51988_NO_MUTATION
Q3_DEMO_SEED = PASS_9_NEW_15_TOTAL_3_TYPES_9_EVENTS_1_AUDIT
Q3_IDEMPOTENCY = PASS_ZERO_DUPLICATES_NO_DATA_DELTA
Q3_ROLLBACK = PASS_NO_DEMO_RECORDS_PERSISTED
FINAL_SNAPSHOT_UNCHANGED = PASS_ACCEPTED_SHA256
LIVE_DATABASE_UNCHANGED = PASS_NO_MUTATION_OR_BACKEND_START
DEPLOYMENT_READINESS = READY_FOR_REVIEWED_MANUAL_LIVE_UPGRADE_NOT_DEPLOYED
~~~

**Lệnh triển khai dành cho người dùng:** dừng các ứng dụng/worker ghi live và tạo full backup theo Q4. Trong SSMS kết nối **KienPC\SQL2022**, chọn **HotelOpsCompact**, dùng query session mới. Chạy **toàn bộ Q2 với ApplyUpgrade=0** và kiểm `V2_VERIFIED_UPGRADE_REQUIRED`; sau review chạy lại toàn bộ Q2 với **ApplyUpgrade=1**, yêu cầu `V3_UPGRADE_COMMITTED_DATA_PRESERVED`; rồi chạy Q2 **ApplyUpgrade=0** để nhận `V3_VERIFIED_NO_UPGRADE_REQUIRED`. Nếu guard báo drift thì dừng để preflight lại, không sửa hash/guard để ép chạy. Demo là tùy chọn: chạy **toàn bộ Q3 riêng với ApplyDemo=1**, chỉ nhận thành công khi có `OPTIONAL_DEMO_COMMITTED`, inserted_assets=9, total_assets=15; Q2 mode 0 kiểm integrity lần nữa. Không chạy D:\FinalDbV3.sql trên live, không dùng các bản SQL clone hoặc bản có lỗi chủ động. Sau đó người dùng startup đúng target và kiểm password login/nghiệp vụ theo **Q5–Q6** trước mở vận hành rộng. Không còn blocker wrapper đã xác định; live vẫn cần chính người dùng thực hiện upgrade và smoke.
