// Fresh, synthetic Docker bootstrap only. The owner patches remain the source of
// business SQL; their instance guards and apply/rollback wrappers are not reused.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const lifecycleFile='database/patches/20261214_shift_material_lifecycle.sql';
const bf04File='database/patches/20261216_bf04_replenishment.sql';
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replaceAll('\r','');
const unquote=value=>value.replaceAll("''","'");
const literal=value=>"N'"+value.replaceAll("'","''")+"'";
// SQL Server stores CREATE OR ALTER as CREATE + two placeholder spaces.
const digest=value=>createHash('sha256').update(value.replace(/^CREATE OR ALTER TRIGGER/,'CREATE   TRIGGER').replace(/^ +| +$/g,''),'utf16le').digest('hex').toUpperCase();

export function contracts() {
 const lifecycle=[...read(lifecycleFile).matchAll(/\(N'([^']+)',N'([^']+)',([01]),N'((?:''|[^'])*)',N'((?:''|[^'])*)'\)/g)]
  .map(([,name,parent,check,,definition])=>({name,parent,check:check==='1',definition:unquote(definition)}));
 const bf04=[...read(bf04File).matchAll(/INSERT @objects VALUES\(N'([^']+)','(C|TR)',(?:NULL|'[A-F0-9]{64}'),(?:NULL|'[A-F0-9]{64}'),'([A-F0-9]{64})',N'((?:''|[^'])*)'\);/g)]
  .map(([,name,kind,hash,definition])=>({name,check:kind==='C',hash,definition:unquote(definition)}));
 const lifecycleNames=['CK_supply_ledger_kind','TR_supply_manual_receipt','tr_warehouse_v2_authority','tr_warehouse_v2_movement'];
 const bf04Names=['CK_request_workflow_status','TR_request_workflow_provenance','TR_inventory_lines_posted','TR_request_receipt_approved','TR_bf04_document_events'];
 if(JSON.stringify(lifecycle.map(x=>x.name))!==JSON.stringify(lifecycleNames)
  ||JSON.stringify(bf04.map(x=>x.name))!==JSON.stringify(bf04Names)) throw Error('Review authoritative CI SQL contract extraction');
 for(const row of lifecycle) {
  if(!row.check) row.definition=row.definition.replace(/^CREATE(?:   | )TRIGGER/,'CREATE OR ALTER TRIGGER');
  row.hash=digest(row.definition);
 }
 for(const row of bf04) {
  if(digest(row.definition)!==row.hash) throw Error('BF04 postimage hash mismatch: '+row.name);
  row.parent=row.check?'request_workflows':row.definition.match(/^CREATE OR ALTER TRIGGER dbo\.\w+ ON dbo\.(\w+) /)?.[1];
 }
 for(const row of [...lifecycle,...bf04]) {
  if(!row.parent||(!row.check&&!row.definition.startsWith('CREATE OR ALTER TRIGGER '))) throw Error('Unknown CI object: '+row.name);
 }
 // Use the authoritative index DDL too, not a second copy of its business filter.
 const indexes=[...read(bf04File).matchAll(/CREATE UNIQUE INDEX (UX_bf04_\w+_identity) ON dbo\.document_events\(operation_key\) WHERE event_type='(BF04_\w+)';/g)]
  .map(([ddl,name,event])=>({ddl,name,event}));
 if(indexes.length!==2||indexes[0].name!=='UX_bf04_delivery_identity'||indexes[1].name!=='UX_bf04_requirement_identity') throw Error('Review BF04 identity indexes');
 return {lifecycle,bf04,indexes};
}

export function ciTarget(database,{fresh=false}={}) {
 if(!(fresh?['HotelOpsCompactCiTest']:['HotelOpsCompactCiTest','HotelOpsCompactRestoreTest']).includes(database)) throw Error('Exact isolated Docker CI target required');
 return `IF DB_NAME() COLLATE Latin1_General_100_BIN2<>N'${database}'
 OR NOT EXISTS(SELECT 1 FROM sys.dm_os_host_info WHERE host_platform=N'Linux')
 OR SERVERPROPERTY('InstanceName') IS NOT NULL
 THROW 51993,'Isolated Linux Docker CI database required.',1;
`;
}

export function verifyCiContract(database) {
 const {lifecycle,bf04,indexes}=contracts();
 let sql=ciTarget(database)+`SET NOCOUNT ON;
IF (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0)<>57
 OR (SELECT COUNT(*) FROM sys.foreign_keys)<>237
 OR (SELECT COUNT(*) FROM sys.check_constraints)<>119
 OR (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1)<>45
 OR (SELECT COUNT(*) FROM sys.views WHERE is_ms_shipped=0)<>6
 THROW 51993,'Integrated CI SQL object counts mismatch.',1;
IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.triggers WHERE parent_class=1 AND is_disabled=1)
 THROW 51993,'CI protections must be enabled and trusted.',1;
IF EXISTS(SELECT 1 FROM (VALUES(N'HotelOpsCompactSchema',N'3.0.0'),(N'HotelOpsHousekeepingDispatch',N'1.0.0'),(N'HotelOpsHousekeepingCycle',N'1.0.0')) v(name,version)
 WHERE NOT EXISTS(SELECT 1 FROM sys.extended_properties p WHERE p.class=0 AND p.name=v.name AND CONVERT(nvarchar(20),p.value)=v.version))
 THROW 51993,'Integrated CI SQL markers mismatch.',1;
IF EXISTS(SELECT 1 FROM dbo.role_permissions rp JOIN dbo.roles r ON r.role_id=rp.role_id JOIN dbo.permissions p ON p.permission_id=rp.permission_id
 WHERE r.code='OPERATION_MANAGER' AND p.code='REPLENISHMENT_APPROVE')
 OR EXISTS(SELECT 1 FROM dbo.roles WHERE code='DEPT_MANAGER' AND is_active=1)
 THROW 51993,'Unexpected legacy CI authority.',1;
`;
 for(const row of [...lifecycle,...bf04]) {
  sql+=`IF OBJECT_ID(N'dbo.${row.name}',N'${row.check?'C':'TR'}') IS NULL
 OR NOT EXISTS(SELECT 1 FROM sys.objects WHERE object_id=OBJECT_ID(N'dbo.${row.name}') AND parent_object_id=OBJECT_ID(N'dbo.${row.parent}'))
 OR COALESCE(CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.${row.name}')),CHAR(13),'')))),2),'')<>'${row.hash}'
 THROW 51993,'CI postimage mismatch: ${row.name}',1;
`;
  if(!row.check) sql+=`IF NOT EXISTS(SELECT 1 FROM sys.sql_modules WHERE object_id=OBJECT_ID(N'dbo.${row.name}') AND uses_ansi_nulls=1 AND uses_quoted_identifier=1)
 THROW 51993,'CI trigger SET flags mismatch: ${row.name}',1;
`;
 }
 for(const {name,event} of indexes) sql+=`IF NOT EXISTS(SELECT 1 FROM sys.indexes i WHERE i.object_id=OBJECT_ID(N'dbo.document_events') AND i.name=N'${name}'
 AND i.is_unique=1 AND i.is_disabled=0 AND i.has_filter=1 AND i.is_hypothetical=0
 AND REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(i.filter_definition,N' ',N''),N'[',N''),N']',N''),N'(',N''),N')',N'') COLLATE Latin1_General_100_BIN2=N'event_type=''${event}'''
 AND (SELECT COUNT(*) FROM sys.index_columns c WHERE c.object_id=i.object_id AND c.index_id=i.index_id)=1
 AND EXISTS(SELECT 1 FROM sys.index_columns c JOIN sys.columns col ON col.object_id=c.object_id AND col.column_id=c.column_id
 WHERE c.object_id=i.object_id AND c.index_id=i.index_id AND c.key_ordinal=1 AND c.is_included_column=0 AND col.name=N'operation_key'))
 THROW 51993,'CI BF04 index mismatch: ${name}',1;
`;
 return sql+"SELECT N'CI_BF04_CONTRACT_VERIFIED' result;\n";
}

export function installCiContract(database) {
 const {lifecycle,bf04,indexes}=contracts();
 let sql=ciTarget(database,{fresh:true})+`SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON;
IF @@TRANCOUNT<>1 OR (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1)<>44
 OR OBJECT_ID(N'dbo.TR_bf04_document_events') IS NOT NULL
 THROW 51993,'CI contract install requires the fresh foundation transaction.',1;
-- A fresh foundation has schema/catalog policy only. Refuse every business row,
-- including history; this path is not an upgrade for an existing database.
DECLARE @emptySql nvarchar(max)=N'';
SELECT @emptySql=@emptySql+N'IF EXISTS(SELECT 1 FROM '+QUOTENAME(SCHEMA_NAME(schema_id))+N'.'+QUOTENAME(name)+N') THROW 51993,''CI business data must be empty.'',1;'
FROM sys.tables WHERE is_ms_shipped=0 AND name NOT IN('roles','permissions','role_permissions','internal_settings','audit_logs');
EXEC sys.sp_executesql @emptySql;
-- Foundation scripts record their own migrations without a business actor.
IF EXISTS(SELECT 1 FROM dbo.audit_logs a WHERE a.actor_user_id IS NOT NULL OR a.branch_id IS NOT NULL
 OR a.action<>'APPLIED' OR NOT EXISTS(SELECT 1 FROM (VALUES
 ('P0_ROLE_MIGRATION','261124-v1'),('P0_STORE_POLICY','261124-v1'),('P0_REQUEST_SCHEMA','261124-v1'),
 ('V2_CHECKLIST_PERMISSIONS','261125-v1'),('V2_ASSESSMENT_GUARD','261125-v1'),
 ('V2_REUSABLE_MIGRATION','261125-v1'),('V2_REUSABLE_SETTLEMENT','261125-v1')) m(kind,revision)
 WHERE m.kind=a.entity_type AND m.revision=a.entity_key))
 THROW 51993,'CI foundation contains non-migration history.',1;
`;
 for(const [file,rows] of [[lifecycleFile,lifecycle],[bf04File,bf04]]) {
  sql+='\n-- '+file+' (authoritative postimages; fresh CI only)\n';
  for(const row of rows) {
   const ddl=row.check?`ALTER TABLE dbo.${row.parent} DROP CONSTRAINT ${row.name}; ALTER TABLE dbo.${row.parent} WITH CHECK ADD CONSTRAINT ${row.name} CHECK ${row.definition};`:row.definition;
   sql+='EXEC sys.sp_executesql '+literal(ddl)+';\n';
  }
 }
 sql+=indexes.map(x=>x.ddl).join('\n')+'\n';
 return sql+verifyCiContract(database);
}
