-- Round AC / owner decision AC-D01. BF04/1, no OM grant. No table/column changes.
-- DEFAULT: PREFLIGHT ONLY. Execute as one batch; do not add GO inside this script.
-- Caller sets SESSION_CONTEXT HotelOps.BF04.Target to the exact database name.
-- HotelOps.BF04.Apply=1 enables transactional apply; primary is OWNER ONLY.
-- HotelOps.BF04.RollbackCheck=1 checks compatibility only; it never deletes data or downgrades.
SET NOCOUNT ON; SET XACT_ABORT ON; SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON;
DECLARE @target sysname=TRY_CONVERT(nvarchar(128),SESSION_CONTEXT(N'HotelOps.BF04.Target'));
DECLARE @apply bit=COALESCE(TRY_CONVERT(bit,SESSION_CONTEXT(N'HotelOps.BF04.Apply')),0);
IF CONVERT(nvarchar(128),SERVERPROPERTY('ServerName'))<>N'KienPC\SQL2022' OR @target IS NULL OR DB_NAME()<>@target OR DB_NAME() NOT IN(N'HotelOpsCompact',N'HotelOpsCompactDispatchTest202612062008',N'HotelOpsCompactCycleTest20261207',N'HotelOpsCompactWorkdayTestNormSql20261127',N'HotelOpsCompactWorkdayTestAccount20261215',N'HotelOpsCompactWorkdayTestAudit20261215',N'HotelOpsCompactV3Test2026121501',N'HotelOpsCompactDispatchTest20261206200802',N'HotelOpsCompactApiTest202612150001')
 THROW 51624,'BF04 exact instance/database target confirmation required.',1;
IF @@TRANCOUNT<>0 THROW 51624,'Run BF04 patch outside caller transactions.',1;
IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1) OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.triggers WHERE parent_class=1 AND is_disabled=1) THROW 51624,'Existing protections must be trusted and enabled.',1;
DECLARE @objects table(name sysname PRIMARY KEY,kind char(2),beforeHash varchar(64),fixtureHash varchar(64),afterHash varchar(64),afterDefinition nvarchar(max));
INSERT @objects VALUES(N'CK_request_workflow_status','C','86BA401E4D369AECF02B954BCE2D592E8A0779820691604E0337A809B9B81CF7','86BA401E4D369AECF02B954BCE2D592E8A0779820691604E0337A809B9B81CF7','D905E87FFA0046067FCDB0511E7BD0DF6B4E75E10E0355628ECFD4141961B8B9',N'([request_type]=''CONSUMABLE_REFILL_REQUEST'' AND [allocation_id] IS NOT NULL AND [warehouse_id] IS NULL AND ([status]=''CANCELLED'' OR [status]=''REJECTED'' OR [status]=''FULFILLED'' OR [status]=''PENDING_STOREKEEPER'' OR [status]=''PENDING_OPERATIONS_MANAGER'' OR [status]=''PENDING_SUPERVISOR'') OR [request_type]=''WAREHOUSE_REPLENISHMENT_REQUEST'' AND [allocation_id] IS NULL AND [warehouse_id] IS NOT NULL AND ([status]=''CANCELLED'' OR [status]=''REJECTED'' OR [status]=''FULFILLED'' OR [status]=''PENDING_RECEIPT'' OR [status]=''PENDING_STOREKEEPER'' OR [status]=''PENDING_OPERATIONS_MANAGER'') OR NOT ([request_type]=''WAREHOUSE_REPLENISHMENT_REQUEST'' OR [request_type]=''CONSUMABLE_REFILL_REQUEST'') AND [allocation_id] IS NULL AND [warehouse_id] IS NULL AND ([status]=''CANCELLED'' OR [status]=''REJECTED'' OR [status]=''COMPLETED'' OR [status]=''FULFILLED'' OR [status]=''REWORK_REQUIRED'' OR [status]=''PENDING_REINSPECTION'' OR [status]=''IN_PROGRESS'' OR [status]=''ACCEPTED'' OR [status]=''PENDING_MAINTENANCE_SUPERVISOR'' OR [status]=''PENDING_STOREKEEPER'' OR [status]=''PENDING_SUPERVISOR''))');
INSERT @objects VALUES(N'TR_request_workflow_provenance','TR','D9C989AB8009403A824BAF2338545AA8B302ED13287FD337307635F92AA449A8','B98FF4575C79E3B9B49DB8F56AE126E0C9CCBDF13C20E1A2F179420EDE57AF60','B250EFF5A0251DC889C47C7AB96ADFFAF721DE8DAEDED9F658DC42A1A60D7762',N'CREATE OR ALTER TRIGGER dbo.TR_request_workflow_provenance ON dbo.request_workflows AFTER INSERT,UPDATE AS
 BEGIN
  SET NOCOUNT ON;
  IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON d.work_id=i.work_id WHERE i.branch_id<>d.branch_id OR i.request_type<>d.request_type OR i.correlation_id<>d.correlation_id OR ISNULL(i.allocation_id,-1)<>ISNULL(d.allocation_id,-1) OR ISNULL(i.warehouse_id,-1)<>ISNULL(d.warehouse_id,-1) OR ISNULL(i.parent_request_work_id,-1)<>ISNULL(d.parent_request_work_id,-1) OR (d.document_id IS NOT NULL AND ISNULL(i.document_id,-1)<>d.document_id))
   THROW 51601,''Request origin and correlation are immutable.'',1;
  IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.work_items w ON w.work_id=i.work_id LEFT JOIN dbo.staff_supply_allocations a ON a.allocation_id=i.allocation_id WHERE i.request_type IN(''CONSUMABLE_REFILL_REQUEST'',''WAREHOUSE_REPLENISHMENT_REQUEST'') AND (w.kind<>''INTERNAL_REQUEST'' OR (i.allocation_id IS NOT NULL AND (a.branch_id<>i.branch_id OR a.user_id<>w.created_by))))
   THROW 51602,''Typed request root or allocation owner mismatch.'',1;
  IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.inventory_documents d ON d.document_id=i.document_id WHERE i.request_type=''WAREHOUSE_REPLENISHMENT_REQUEST'' AND (d.kind<>''REPLENISHMENT'' OR d.source_work_id IS NULL OR d.source_work_id<>i.work_id OR ISNULL(d.destination_warehouse_id,-1)<>i.warehouse_id))
   THROW 51602,''Replenishment document provenance mismatch.'',1;
  IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.roles r ON r.role_id=i.queue_role_id WHERE
   (i.status=''PENDING_SUPERVISOR'' AND r.code<>''HOUSEKEEPING_SUPERVISOR'') OR
   (i.status IN(''PENDING_STOREKEEPER'',''PENDING_RECEIPT'') AND r.code<>''STOREKEEPER'') OR
   (i.status=''PENDING_OPERATIONS_MANAGER'' AND r.code<>''OPERATION_MANAGER'') OR
   (i.status=''PENDING_MAINTENANCE_SUPERVISOR'' AND r.code<>''MAINTENANCE_SUPERVISOR'') OR
   (i.status=''PENDING_REINSPECTION'' AND r.code<>''HOUSEKEEPING_SUPERVISOR''))
   THROW 51603,''Request queue does not match typed routing.'',1;
  IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.request_workflows p ON p.work_id=i.parent_request_work_id WHERE p.correlation_id<>i.correlation_id)
   THROW 51604,''Child request must preserve parent correlation.'',1;
 
 -- BF04/1: explicit creation evidence distinguishes historical approval flows.
 IF EXISTS(SELECT 1 FROM inserted i WHERE i.request_type=''WAREHOUSE_REPLENISHMENT_REQUEST'' AND i.document_id IS NOT NULL AND i.status=''PENDING_STOREKEEPER''
  AND NOT EXISTS(SELECT 1 FROM dbo.document_events e WHERE e.document_id=i.document_id AND e.event_type=''BF04_CREATED'' AND JSON_VALUE(e.snapshot_json,''$.Version'')=''BF04/1''))
  THROW 51620,''BF04 pending planning requires version provenance.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.document_events e ON e.document_id=i.document_id AND e.event_type=''BF04_CREATED''
  WHERE i.status NOT IN(''PENDING_STOREKEEPER'',''PENDING_RECEIPT'',''FULFILLED'')) THROW 51620,''BF04 outstanding demand cannot be waived or sent for OM approval.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.document_events e ON e.document_id=i.document_id AND e.event_type=''BF04_CREATED''
  WHERE i.status IN(''PENDING_RECEIPT'',''FULFILLED'') AND NOT EXISTS(SELECT 1 FROM dbo.document_events p WHERE p.document_id=i.document_id AND p.event_type=''BF04_PLAN''))
  THROW 51620,''BF04 waiting delivery requires a persisted plan.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.document_events e ON e.document_id=i.document_id AND e.event_type=''BF04_CREATED''
  JOIN dbo.request_workflow_lines l ON l.work_id=i.work_id
  WHERE i.status=''FULFILLED'' AND l.requested_quantity>COALESCE((SELECT SUM(m.signed_base_qty) FROM dbo.stock_movements m
   JOIN dbo.inventory_document_lines rl ON rl.line_id=m.line_id JOIN dbo.inventory_documents rd ON rd.document_id=rl.document_id
   WHERE rl.source_line_id=l.document_line_id AND rd.kind=''RECEIPT'' AND NOT EXISTS(SELECT 1 FROM dbo.stock_movements rev WHERE rev.reversal_of_movement_id=m.movement_id)),0))
  THROW 51620,''BF04 remaining quantity must stay open.'',1;
END;');
INSERT @objects VALUES(N'TR_inventory_lines_posted','TR','21C26BD4124B65F1000D199F9ABAE996235147B4ACC2553247A733882EF70B99','9BFDA6925C3D14D80980FE9665016CAA5A18EB8210C8E4B76E889001C5245560','CF27EC483D1180D1328CF07314ECAC04FE2F449DF271CA188EB3FB9F93AD8E1D',N'CREATE OR ALTER TRIGGER dbo.TR_inventory_lines_posted ON dbo.inventory_document_lines AFTER INSERT,UPDATE,DELETE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM
   (SELECT document_id FROM inserted UNION SELECT document_id FROM deleted) x
   JOIN dbo.inventory_document_lines l ON l.document_id=x.document_id
   JOIN dbo.stock_movements m ON m.line_id=l.line_id)
   THROW 51020,''Lines of a document with ledger entries are immutable.'',1;

 IF EXISTS(SELECT 1 FROM (SELECT document_id FROM inserted UNION SELECT document_id FROM deleted) x
  JOIN dbo.document_events e ON e.document_id=x.document_id AND e.event_type=''BF04_CREATED'')
  THROW 51621,''BF04 original requested lines are immutable after creation.'',1;
END;');
INSERT @objects VALUES(N'TR_request_receipt_approved','TR','0FE47A692AB5F423D393BD2C72CC126E357869D6BDEFE3AE9947C6D75A4EC777','9A9F49630A12FD3803DD1A8DCD6B409F9D69BEE09A7C57B7531FADF2BA7A6893','A66369D7DDBC43A5D979C2A9F3263ADC786C16856A08D8A0E5B601A1E5D29E95',N'CREATE OR ALTER TRIGGER dbo.TR_request_receipt_approved ON dbo.inventory_documents AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.request_workflows r ON r.document_id=i.source_document_id
  JOIN dbo.inventory_documents source ON source.document_id=r.document_id WHERE i.kind=''RECEIPT'' AND i.posted_at IS NOT NULL AND
  (r.status NOT IN(''PENDING_RECEIPT'',''FULFILLED'') OR ISNULL(i.destination_warehouse_id,-1)<>r.warehouse_id OR i.branch_id<>r.branch_id
   OR ISNULL(i.source_work_id,-1)<>r.work_id OR source.branch_id<>r.branch_id OR ISNULL(i.destination_branch_id,-1)<>r.branch_id
   OR (source.approved_by IS NULL AND NOT EXISTS(SELECT 1 FROM dbo.document_events e WHERE e.document_id=source.document_id AND e.event_type=''BF04_CREATED'' AND JSON_VALUE(e.snapshot_json,''$.Version'')=''BF04/1''))))
  THROW 51607,''Receipt requires historical approval or versioned BF04 source provenance.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.document_events v ON v.document_id=i.document_id AND v.event_type=''BF04_CREATED''
  WHERE i.approved_by IS NOT NULL OR i.approved_at IS NOT NULL OR i.closed_at IS NOT NULL OR i.status NOT IN(''REQUESTED'',''PARTIALLY_RECEIVED'',''FULLY_RECEIVED''))
  THROW 51622,''BF04 request cannot fabricate approval or close outstanding demand.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.document_events v ON v.document_id=i.source_document_id AND v.event_type=''BF04_CREATED''
  WHERE i.kind=''RECEIPT'' AND i.posted_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.document_events e
   WHERE e.document_id=i.source_document_id AND e.event_type=''BF04_DELIVERY'' AND TRY_CONVERT(bigint,JSON_VALUE(e.snapshot_json,''$.ReceiptId''))=i.document_id
    AND e.actor_user_id=i.posted_by AND TRY_CONVERT(bigint,JSON_VALUE(e.snapshot_json,''$.ReceiverId''))=i.posted_by))
  THROW 51622,''BF04 receipt requires an actual delivery decision.'',1;
 IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.document_events v ON v.document_id=i.source_document_id AND v.event_type=''BF04_CREATED''
  JOIN dbo.inventory_document_lines l ON l.document_id=i.document_id
  LEFT JOIN dbo.inventory_document_lines original ON original.line_id=l.source_line_id AND original.document_id=i.source_document_id
  WHERE i.kind=''RECEIPT'' AND i.posted_at IS NOT NULL AND (original.line_id IS NULL OR original.item_id<>l.item_id OR original.unit_id<>l.unit_id OR l.conversion_factor<>1
   OR NOT EXISTS(SELECT 1 FROM dbo.document_events e CROSS APPLY OPENJSON(e.snapshot_json,''$.Lines'') WITH
    (RequestedItemId bigint,DeliveredItemId bigint,AcceptedQuantity decimal(18,4),Condition varchar(20),AcceptExcess bit,Reason nvarchar(2000)) a
    WHERE e.document_id=i.source_document_id AND e.event_type=''BF04_DELIVERY'' AND TRY_CONVERT(bigint,JSON_VALUE(e.snapshot_json,''$.ReceiptId''))=i.document_id
     AND a.RequestedItemId=l.item_id AND a.DeliveredItemId=l.item_id AND a.Condition=''GOOD'' AND a.AcceptedQuantity=l.base_qty
     AND (a.AcceptExcess=1 AND LEN(LTRIM(RTRIM(a.Reason)))>0 OR l.base_qty+COALESCE((SELECT SUM(m.signed_base_qty) FROM dbo.stock_movements m
      JOIN dbo.inventory_document_lines other ON other.line_id=m.line_id WHERE other.source_line_id=l.source_line_id AND other.document_id<>i.document_id
       AND NOT EXISTS(SELECT 1 FROM dbo.stock_movements rev WHERE rev.reversal_of_movement_id=m.movement_id)),0)<=original.requested_qty*original.conversion_factor))))
  THROW 51622,''BF04 accepted material, quantity, condition or excess decision mismatch.'',1;
END;');
INSERT @objects VALUES(N'TR_bf04_document_events','TR',NULL,NULL,'E5C72958B8F100186A5B9171872601400C3726A3B9D1EDCD49A9B08A5F6C949D',N'CREATE OR ALTER TRIGGER dbo.TR_bf04_document_events ON dbo.document_events AFTER INSERT AS
BEGIN
 SET NOCOUNT ON;
 IF NOT EXISTS(SELECT 1 FROM inserted WHERE event_type IN(''BF04_CREATED'',''BF04_PLAN'',''BF04_REQUIREMENT'',''BF04_DELIVERY'')) RETURN;
 -- Serialize physical identities even if a direct SQL caller supplies a different operation key.
 DECLARE @lockResult int;
 EXEC @lockResult=sys.sp_getapplock @Resource=N''HotelOps.BF04.Evidence'',@LockMode=''Exclusive'',@LockOwner=''Transaction'',@LockTimeout=15000;
 IF @lockResult<0 THROW 51623,''Cannot acquire BF04 evidence lock.'',1;
 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.inventory_documents d ON d.document_id=e.document_id
  WHERE e.event_type IN(''BF04_CREATED'',''BF04_PLAN'',''BF04_REQUIREMENT'',''BF04_DELIVERY'') AND
   (d.kind<>''REPLENISHMENT'' OR d.branch_id<>e.branch_id OR d.approved_by IS NOT NULL OR d.closed_at IS NOT NULL
    OR NOT EXISTS(SELECT 1 FROM dbo.request_workflows r WHERE r.work_id=d.source_work_id AND r.branch_id=d.branch_id
      AND r.request_type=''WAREHOUSE_REPLENISHMENT_REQUEST'' AND r.warehouse_id=d.destination_warehouse_id AND r.status IN(''PENDING_STOREKEEPER'',''PENDING_RECEIPT''))
    OR NOT EXISTS(SELECT 1 FROM dbo.users u JOIN dbo.user_roles ur ON ur.user_id=u.user_id JOIN dbo.roles role ON role.role_id=ur.role_id
     WHERE u.user_id=e.actor_user_id AND u.account_status=''ACTIVE'' AND u.employment_status=''ACTIVE'' AND u.deleted_at IS NULL
      AND role.code=''STOREKEEPER'' AND role.is_active=1 AND ur.branch_id=e.branch_id AND ur.assigned_at<=SYSUTCDATETIME() AND ur.revoked_at IS NULL AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME())
      AND EXISTS(SELECT 1 FROM dbo.memberships m WHERE m.user_id=u.user_id AND m.branch_id=e.branch_id AND m.kind=''BRANCH_ACCESS'' AND m.valid_from<=SYSUTCDATETIME() AND (m.valid_to IS NULL OR m.valid_to>SYSUTCDATETIME()))
      AND EXISTS(SELECT 1 FROM dbo.role_permissions rp JOIN dbo.permissions p ON p.permission_id=rp.permission_id WHERE rp.role_id=role.role_id AND rp.data_scope IN(''BRANCH'',''ALL'')
       AND p.code=CASE WHEN e.event_type=''BF04_DELIVERY'' THEN ''REPLENISHMENT_RECEIVE'' ELSE ''REPLENISHMENT_CREATE'' END)
      AND (e.event_type<>''BF04_DELIVERY'' OR EXISTS(SELECT 1 FROM dbo.role_permissions rp JOIN dbo.permissions p ON p.permission_id=rp.permission_id WHERE rp.role_id=role.role_id AND rp.data_scope IN(''BRANCH'',''ALL'') AND p.code=''STOCK_RECEIPT_POST'')))))
  THROW 51623,''BF04 evidence requires active branch storekeeper authority and source.'',1;
 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.inventory_documents d ON d.document_id=e.document_id WHERE e.event_type=''BF04_CREATED''
  AND (ISNULL(JSON_VALUE(e.snapshot_json,''$.Version''),'''')<>''BF04/1'' OR ISNULL(TRY_CONVERT(bigint,JSON_VALUE(e.snapshot_json,''$.WorkId'')),-1)<>d.source_work_id
    OR e.actor_user_id<>d.created_by OR d.status<>''REQUESTED'' OR EXISTS(SELECT 1 FROM dbo.request_workflows r WHERE r.work_id=d.source_work_id AND r.status<>''PENDING_STOREKEEPER'')
    OR (SELECT COUNT(*) FROM dbo.document_events v WHERE v.document_id=e.document_id AND v.event_type=''BF04_CREATED'')<>1))
  THROW 51623,''BF04 version cannot be attached to legacy records.'',1;
 IF EXISTS(SELECT 1 FROM inserted e WHERE e.event_type IN(''BF04_PLAN'',''BF04_REQUIREMENT'',''BF04_DELIVERY'')
  AND NOT EXISTS(SELECT 1 FROM dbo.document_events v WHERE v.document_id=e.document_id AND v.event_type=''BF04_CREATED''))
  THROW 51623,''BF04 evidence requires version marker.'',1;
 IF EXISTS(SELECT 1 FROM inserted e WHERE e.event_type=''BF04_DELIVERY'' AND
  (ISNULL(TRY_CONVERT(uniqueidentifier,JSON_VALUE(e.snapshot_json,''$.Identity'')),''00000000-0000-0000-0000-000000000000'')<>e.operation_key
   OR ISNULL(TRY_CONVERT(bigint,JSON_VALUE(e.snapshot_json,''$.ReceiverId'')),-1)<>e.actor_user_id
   OR NULLIF(LTRIM(RTRIM(JSON_VALUE(e.snapshot_json,''$.SupplierName''))),'''') IS NULL OR NULLIF(LTRIM(RTRIM(JSON_VALUE(e.snapshot_json,''$.DeliveryReference''))),'''') IS NULL
   OR NOT EXISTS(SELECT 1 FROM OPENJSON(e.snapshot_json,''$.Lines'')))) THROW 51623,''BF04 delivery identity and lines required.'',1;
 IF EXISTS(SELECT 1 FROM inserted e JOIN dbo.document_events other WITH(UPDLOCK,HOLDLOCK) ON other.event_type=''BF04_DELIVERY'' AND other.document_event_id<>e.document_event_id
  JOIN dbo.inventory_documents d ON d.document_id=e.document_id JOIN dbo.inventory_documents od ON od.document_id=other.document_id
  WHERE e.event_type=''BF04_DELIVERY'' AND d.branch_id=od.branch_id AND d.destination_warehouse_id=od.destination_warehouse_id
   AND UPPER(LTRIM(RTRIM(JSON_VALUE(e.snapshot_json,''$.SupplierName''))))=UPPER(LTRIM(RTRIM(JSON_VALUE(other.snapshot_json,''$.SupplierName''))))
   AND UPPER(LTRIM(RTRIM(JSON_VALUE(e.snapshot_json,''$.DeliveryReference''))))=UPPER(LTRIM(RTRIM(JSON_VALUE(other.snapshot_json,''$.DeliveryReference'')))))
  THROW 51623,''Physical supplier delivery already recorded.'',1;
 IF EXISTS(SELECT 1 FROM inserted e CROSS APPLY OPENJSON(e.snapshot_json,''$.Lines'') WITH
  (RequestedItemId bigint,DeliveredItemId bigint,DeliveredQuantity decimal(18,4),AcceptedQuantity decimal(18,4),RejectedQuantity decimal(18,4),Condition varchar(20),Reason nvarchar(2000)) a
  WHERE e.event_type=''BF04_DELIVERY'' AND (a.DeliveredQuantity IS NULL OR a.DeliveredQuantity<=0 OR a.AcceptedQuantity IS NULL OR a.AcceptedQuantity<0 OR a.RejectedQuantity IS NULL OR a.RejectedQuantity<0
   OR a.DeliveredQuantity<>a.AcceptedQuantity+a.RejectedQuantity OR a.Condition IS NULL OR a.Condition NOT IN(''GOOD'',''DAMAGED'',''EXPIRED'',''DIRTY'',''UNVERIFIED'')
   OR NOT EXISTS(SELECT 1 FROM dbo.inventory_document_lines l WHERE l.document_id=e.document_id AND l.item_id=a.RequestedItemId)
   OR NOT EXISTS(SELECT 1 FROM dbo.inventory_items item WHERE item.item_id=a.DeliveredItemId)
   OR a.AcceptedQuantity>0 AND (a.RequestedItemId<>a.DeliveredItemId OR a.Condition<>''GOOD'')
   OR (a.RejectedQuantity>0 OR a.RequestedItemId<>a.DeliveredItemId OR a.Condition<>''GOOD'') AND NULLIF(LTRIM(RTRIM(a.Reason)),'''') IS NULL))
  THROW 51623,''BF04 delivery inspection quantities or condition invalid.'',1;
 IF EXISTS(SELECT 1 FROM inserted e CROSS APPLY OPENJSON(e.snapshot_json,''$.Lines'') WITH(RequestedItemId bigint,AcceptedQuantity decimal(18,4)) a
  WHERE e.event_type=''BF04_DELIVERY'' AND a.AcceptedQuantity>0 AND NOT EXISTS(SELECT 1 FROM dbo.inventory_documents receipt JOIN dbo.inventory_document_lines l ON l.document_id=receipt.document_id
   WHERE receipt.document_id=TRY_CONVERT(bigint,JSON_VALUE(e.snapshot_json,''$.ReceiptId'')) AND receipt.kind=''RECEIPT'' AND receipt.status=''DRAFT'' AND receipt.source_document_id=e.document_id
    AND receipt.branch_id=e.branch_id AND receipt.created_by=e.actor_user_id AND l.item_id=a.RequestedItemId AND l.base_qty=a.AcceptedQuantity))
  THROW 51623,''BF04 accepted decision requires matching draft receipt lines.'',1;
END;');
IF EXISTS(SELECT 1 FROM @objects o LEFT JOIN sys.objects s ON s.name=o.name AND s.schema_id=SCHEMA_ID(N'dbo')
 WHERE (s.object_id IS NULL AND o.beforeHash IS NOT NULL) OR (s.object_id IS NOT NULL AND
  CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(s.object_id),CHAR(13),'')))),2) NOT IN(o.afterHash,COALESCE(o.beforeHash,''),COALESCE(o.fixtureHash,''))))
 THROW 51624,'Unknown BF04 object definition; no change applied.',1;
IF TRY_CONVERT(bit,SESSION_CONTEXT(N'HotelOps.BF04.RollbackCheck'))=1
BEGIN
 IF EXISTS(SELECT 1 FROM dbo.document_events WHERE event_type IN('BF04_CREATED','BF04_PLAN','BF04_DELIVERY','BF04_REQUIREMENT'))
  THROW 51624,'Rollback incompatible: persisted BF04 evidence exists. Preserve records and deploy forward recovery.',1;
 SELECT 'NO_BF04_RECORDS_REVIEWED_DOWNGRADE_STILL_REQUIRED' rollbackAssessment; RETURN;
END;
-- Preserve the historical approval-pair, quantity, issue and movement contracts.
IF EXISTS(SELECT 1 FROM (VALUES(N'CK_inventory_documents_approval'),(N'CK_request_line_quantities'),(N'CK_warehouse_v2_approved_quantity'),
 (N'TR_request_lines_provenance'),(N'TR_stock_movements_quantity'),(N'tr_warehouse_v2_authority'),(N'tr_warehouse_v2_movement')) p(name)
 WHERE OBJECT_DEFINITION(OBJECT_ID(N'dbo.'+p.name)) IS NULL)
 THROW 51624,'Missing or unreadable BF04 prerequisite definition; no change applied.',1;
IF CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.CK_inventory_documents_approval')),CHAR(13),'')))),2)NOT IN('AE51B67637F3B57EB17AE58730B8FCA3E9A2822BF53E09FBBB440981EF14E16C','AE51B67637F3B57EB17AE58730B8FCA3E9A2822BF53E09FBBB440981EF14E16C') THROW 51624,'Unrecognized prerequisite CK_inventory_documents_approval.',1;
IF CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.CK_request_line_quantities')),CHAR(13),'')))),2)NOT IN('171758306CF30DF49DE6764ECA825DC4D05B9D79FCE8FE64E38781188313D4A4','171758306CF30DF49DE6764ECA825DC4D05B9D79FCE8FE64E38781188313D4A4') THROW 51624,'Unrecognized prerequisite CK_request_line_quantities.',1;
IF CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.CK_warehouse_v2_approved_quantity')),CHAR(13),'')))),2)NOT IN('145EC274F2E33E825E1C3155CC6119A6C5B4216BAFF7EFC3B2820F44E15DEE64','145EC274F2E33E825E1C3155CC6119A6C5B4216BAFF7EFC3B2820F44E15DEE64') THROW 51624,'Unrecognized prerequisite CK_warehouse_v2_approved_quantity.',1;
IF CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.TR_request_lines_provenance')),CHAR(13),'')))),2)NOT IN('F7B1E17900DE3C03A49D801EAF0E0E1449591BAFA9426056953D39553313F171','CCC73AE57BE128942A6E47883F56E26446997DE17C4F53FF2B45344D032971B7') THROW 51624,'Unrecognized prerequisite TR_request_lines_provenance.',1;
IF CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.TR_stock_movements_quantity')),CHAR(13),'')))),2)NOT IN('AD682A812595637AEEDE610E6F9C42F633529DA255D8624C4F7BBF1E5F92A29B','04D4C7946EED9A1B1835D2CF0AF913174C0F46F0D0F6DCD6B5A2ABF70A2E8999') THROW 51624,'Unrecognized prerequisite TR_stock_movements_quantity.',1;
IF CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.tr_warehouse_v2_authority')),CHAR(13),'')))),2)NOT IN('E34112A36F1DC4C58008327C6CB77C53BAE429D22EF27A4626F0EEE46909BFDF','415692FD1FE930C363982A19D961AC800D3035DAEA911863B5EDC22990EBB70D') THROW 51624,'Unrecognized prerequisite tr_warehouse_v2_authority.',1;
IF CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.tr_warehouse_v2_movement')),CHAR(13),'')))),2)NOT IN('C70BE3B48ABBFB7DF78466DE7770FB7D0AAE17C1A622A62E7C7439191D0B7DCD','B409E1558FBB4BD6AC9B7FD4E620C3CF5465A63E37CB364C8303491D054DEF71') THROW 51624,'Unrecognized prerequisite tr_warehouse_v2_movement.',1;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.document_events') AND name='UX_bf04_delivery_identity') AND NOT EXISTS
 (SELECT 1 FROM sys.indexes i WHERE i.object_id=OBJECT_ID('dbo.document_events') AND i.name='UX_bf04_delivery_identity' AND i.is_unique=1 AND i.is_disabled=0
 AND REPLACE(REPLACE(REPLACE(REPLACE(i.filter_definition,' ',''),'[',''),']',''),'(', '') IN('event_type=''BF04_DELIVERY'')')
 AND (SELECT COUNT(*) FROM sys.index_columns c WHERE c.object_id=i.object_id AND c.index_id=i.index_id AND c.key_ordinal>0)=1
 AND EXISTS(SELECT 1 FROM sys.index_columns c JOIN sys.columns col ON col.object_id=c.object_id AND col.column_id=c.column_id WHERE c.object_id=i.object_id AND c.index_id=i.index_id AND c.key_ordinal=1 AND col.name='operation_key'))
 THROW 51624,'Unknown BF04 identity index.',1;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.document_events') AND name='UX_bf04_requirement_identity') AND NOT EXISTS
 (SELECT 1 FROM sys.indexes i WHERE i.object_id=OBJECT_ID('dbo.document_events') AND i.name='UX_bf04_requirement_identity' AND i.is_unique=1 AND i.is_disabled=0
 AND REPLACE(REPLACE(REPLACE(REPLACE(i.filter_definition,' ',''),'[',''),']',''),'(', '') IN('event_type=''BF04_REQUIREMENT'')')
 AND (SELECT COUNT(*) FROM sys.index_columns c WHERE c.object_id=i.object_id AND c.index_id=i.index_id AND c.key_ordinal>0)=1
 AND EXISTS(SELECT 1 FROM sys.index_columns c JOIN sys.columns col ON col.object_id=c.object_id AND col.column_id=c.column_id WHERE c.object_id=i.object_id AND c.index_id=i.index_id AND c.key_ordinal=1 AND col.name='operation_key'))
 THROW 51624,'Unknown BF04 identity index.',1;
IF @apply=0 BEGIN SELECT DB_NAME() target,'PREFLIGHT_PASS_NO_CHANGE' result,name,beforeHash,afterHash FROM @objects; RETURN; END;
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @name sysname,@kind char(2),@definition nvarchar(max),@afterHash varchar(64),@command nvarchar(max);
 DECLARE objects CURSOR LOCAL FAST_FORWARD FOR SELECT name,kind,afterDefinition,afterHash FROM @objects;
 OPEN objects; FETCH NEXT FROM objects INTO @name,@kind,@definition,@afterHash;
 WHILE @@FETCH_STATUS=0
 BEGIN
  IF OBJECT_ID(N'dbo.'+@name) IS NULL OR CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.'+@name)),CHAR(13),'')))),2)<>@afterHash
  BEGIN
   IF @kind='C' BEGIN
    SET @command=N'ALTER TABLE dbo.request_workflows DROP CONSTRAINT '+QUOTENAME(@name)+N'; ALTER TABLE dbo.request_workflows WITH CHECK ADD CONSTRAINT '+QUOTENAME(@name)+N' CHECK '+@definition+N'; ALTER TABLE dbo.request_workflows CHECK CONSTRAINT '+QUOTENAME(@name)+N';';
    EXEC sys.sp_executesql @command;
   END ELSE EXEC sys.sp_executesql @definition;
  END;
  FETCH NEXT FROM objects INTO @name,@kind,@definition,@afterHash;
 END;
 CLOSE objects; DEALLOCATE objects;
 IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.document_events') AND name='UX_bf04_delivery_identity') CREATE UNIQUE INDEX UX_bf04_delivery_identity ON dbo.document_events(operation_key) WHERE event_type='BF04_DELIVERY';
 IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.document_events') AND name='UX_bf04_requirement_identity') CREATE UNIQUE INDEX UX_bf04_requirement_identity ON dbo.document_events(operation_key) WHERE event_type='BF04_REQUIREMENT';
 IF EXISTS(SELECT 1 FROM @objects o WHERE CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.'+o.name)),CHAR(13),'')))),2)<>o.afterHash)
  THROW 51624,'BF04 postimage mismatch; transaction rolled back.',1;
 IF EXISTS(SELECT 1 FROM sys.sql_modules m JOIN @objects o ON OBJECT_ID(N'dbo.'+o.name)=m.object_id WHERE m.uses_ansi_nulls=0 OR m.uses_quoted_identifier=0)
  THROW 51624,'BF04 trigger SQL flags invalid.',1;
 IF EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1) OR EXISTS(SELECT 1 FROM sys.triggers WHERE parent_class=1 AND is_disabled=1)
  THROW 51624,'BF04 protections not trusted/enabled.',1;
 COMMIT;
 SELECT DB_NAME() target,'BF04_APPLIED_VERIFIED' result,(SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0 AND name<>'sysdiagrams') businessTables,
  (SELECT COUNT(*) FROM sys.foreign_keys) foreignKeys,(SELECT COUNT(*) FROM sys.check_constraints) checks,(SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1) tableTriggers;
END TRY BEGIN CATCH IF @@TRANCOUNT>0 ROLLBACK; THROW; END CATCH;
