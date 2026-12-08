import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const run=(...args)=>execFileSync(process.execPath,['deployment/render-migration.mjs',...args],{encoding:'utf8'});
test('schema-only cannot target production or an injected identifier',()=>{
 for(const db of ['HotelOpsCompactDB',"HotelOpsCompactTest';DROP DATABASE x;--"])
  assert.notEqual(spawnSync(process.execPath,['deployment/render-migration.mjs','schema-only',db]).status,0);
});
test('fresh TEST schema avoids demo migrations and user/stock seeding',()=>{
 const sql=run('schema-only','HotelOpsCompactCiTest');
 assert.match(sql,/BEGIN TRANSACTION/);assert.match(sql,/COMMIT/);
 assert.ok(!sql.includes('-- 07_V10Roles.sql'));assert.ok(sql.includes('-- p0-role-migration.sql'));
 assert.ok(!sql.includes('INSERT users('));assert.ok(!sql.includes('INSERT stock_movements('));
 assert.match(sql,/p0-finalize.sql/);assert.ok(!sql.includes('Seed-Testing'));
});
test('P0 migration preserves credentials and ledger and uses exact target guards',()=>{
 const sql=run('p0','HotelOpsCompactDB');
 assert.equal((sql.match(/Exact deployment database required/g)??[]).length,9);
 assert.match(sql,/#users_before/);assert.match(sql,/#stock_before/);assert.match(sql,/#audit_before/);
 assert.ok(!sql.includes('DISABLE TRIGGER'));
});
test('deployment never calls schema install or resets SQL volumes',()=>{
 const deploy=fs.readFileSync('deployment/deploy.sh','utf8');
 assert.ok(!deploy.includes('init-database'));assert.ok(!deploy.includes('migrate-database'));
 assert.ok(!deploy.includes('down -v'));assert.match(deploy,/backup-database/);assert.match(deploy,/healthcheck/);
});
test('fresh V2 schema includes lifecycle, assessment, invitations and maintenance staff without legacy fixture recovery',()=>{
 const sql=run('schema-only','HotelOpsCompactCiTest');
 for(const table of ['item_lifecycle_profiles','stock_batches','stock_batch_entries','staff_batch_balances','reusable_positions','reusable_movements','reusable_write_offs','account_invitations'])
  assert.ok(sql.includes(`CREATE TABLE dbo.${table}(`),table);
 assert.match(sql,/VALUES\('MAINTENANCE_STAFF',N'Nhân viên bảo trì',1\)/);
 assert.match(sql,/V3 schema table count mismatch/);
 assert.ok(!sql.includes('-- v2-recover-maintenance.sql'));
 assert.ok(!sql.includes('-- v2-kettle-pending-assets.sql'));
 assert.ok(!sql.includes('Approved mapping identity does not match this baseline'));
 assert.ok(!sql.includes('HotelOpsCompactWorkdayTestV22611250010'));
 const health=fs.readFileSync('deployment/healthcheck.sh','utf8');
 assert.match(health,/x\.tables===57/);
});

test('fresh CI applies the official V3 delta after all V2 prerequisites, without docs artifacts',()=>{
 const sql=run('schema-only','HotelOpsCompactCiTest');
 assert.ok(sql.indexOf('-- database/patches/20261205_compact_v3_manual_materials.sql')>sql.indexOf('-- v2-reusable-shift-configuration.sql'));
 assert.match(sql,/ALTER TABLE dbo\.staff_supply_balances ALTER COLUMN configuration_id bigint NULL/);
 for(const object of ['TR_supply_manual_receipt','tr_warehouse_v2_authority','tr_warehouse_v2_movement','CK_warehouse_v2_approved_quantity'])
  assert.ok(sql.includes(object),object);
 assert.ok(!sql.includes('docs/verification'));
 assert.ok(!sql.includes('KienPC'));
 assert.ok(!sql.includes('$(DatabaseName)'));
 assert.ok(!sql.includes('REUSABLE_WRITE_OFF_APPROVE'));
 assert.ok(!sql.includes('DEMO-V3-'));
});

test('V3 upgrade is an exact-target guarded transaction without replaying foundation or seeds',()=>{
 const sql=run('v3','HotelOpsCompactCiTest');
 assert.match(sql,/DB_NAME\(\) COLLATE Latin1_General_100_BIN2<>N'HotelOpsCompactCiTest'/);
 assert.match(sql,/BEGIN TRY/);assert.match(sql,/BEGIN CATCH/);assert.match(sql,/ROLLBACK TRANSACTION/);
 assert.match(sql,/V3_CONTRACT_ALREADY_PRESENT/);
 assert.match(sql,/Check definitions differ from the reviewed contract/);
 assert.match(sql,/Trigger definitions differ from the reviewed contract/);
 assert.ok(!sql.includes('-- 01_Schema.sql'));
 assert.ok(!sql.includes('INSERT roles('));assert.ok(!sql.includes('INSERT permissions('));
 assert.ok(!sql.includes('DISABLE TRIGGER'));assert.ok(!sql.includes('NOCHECK'));
 for(const mode of ['schema-only','v3'])
  assert.notEqual(spawnSync(process.execPath,['deployment/render-migration.mjs',mode,"HotelOpsCompactTest';DROP DATABASE x;--"]).status,0);
 const entry=fs.readFileSync('deployment/migrate-database.sh','utf8');
 assert.match(entry,/--v3\) mode=v3/);assert.match(entry,/--apply-reviewed/);assert.match(entry,/backup-database/);
});

test('published V3 mutation batches retain the accepted contract without a docs dependency',()=>{
 const patch=fs.readFileSync('database/patches/20261205_compact_v3_manual_materials.sql','utf8').replace(/\r\n/g,'\n');
 const batches=[...patch.matchAll(/EXEC sys.sp_executesql N'((?:''|[^'])*)';/g)]
  .map(match=>match[1].replaceAll("''","'")).slice(-4);
 assert.equal(batches.length,4);
 // SHA256 of the four approved batches, LF-normalized and joined by \nGO\n.
 assert.equal(createHash('sha256').update(batches.join('\nGO\n')).digest('hex'),
  '473927730eb407162509a91f8620894d5c142589121aaff8d6538bc45e116819');
 assert.ok(!/\b(?:INSERT|UPDATE|DELETE|CREATE TABLE)\s+dbo\./i.test(patch));
});

test('housekeeping delta follows V3 and repeat upgrades skip the frozen V3 count guard',()=>{
 for(const mode of ['schema-only','v3','housekeeping']) {
  const sql=run(mode,'HotelOpsCompactCiTest');
  assert.match(sql,/20261206_housekeeping_dispatch.sql/);
  assert.match(sql,/HOUSEKEEPING_DISPATCH_CONTRACT_PRESENT/);
  assert.match(sql,/first_floor_location_id bigint NULL,second_floor_location_id bigint NULL/);
  assert.match(sql,/workday_assignment_id bigint NULL,is_cross_floor_support bit NULL/);
  for(const trigger of ['TR_workday_shift_definition','TR_workday_floor_scope','TR_work_assignment_dispatch_scope']) assert.ok(sql.includes(trigger));
  assert.ok(!sql.includes('$(DatabaseName)'));
  if(mode!=='housekeeping') {
   assert.ok(sql.indexOf('-- database/patches/20261206_housekeeping_dispatch.sql')>sql.indexOf('-- database/patches/20261205_compact_v3_manual_materials.sql'));
   assert.match(sql,/IF NOT EXISTS\(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsHousekeepingDispatch'\)/);
  } else {
   assert.ok(!sql.includes('20261205_compact_v3_manual_materials.sql'));
   assert.ok(!sql.includes('-- 01_Schema.sql'));
  }
 }
 const delta=fs.readFileSync('database/patches/20261206_housekeeping_dispatch.sql','utf8');
 assert.ok(!/\b(?:UPDATE|DELETE FROM|INSERT INTO)\s+dbo\./i.test(delta));
 assert.match(delta,/<>237/);assert.match(delta,/<>119/);assert.match(delta,/<>44/);
 assert.match(fs.readFileSync('deployment/migrate-database.sh','utf8'),/--housekeeping\) mode=housekeeping/);
});

test('overnight cycle follows dispatch and repeat upgrades validate the new contract',()=>{
 for(const mode of ['schema-only','v3','housekeeping']) {
  const sql=run(mode,'HotelOpsCompactCiTest');
  assert.ok(sql.indexOf('-- database/patches/20261207_housekeeping_cycle.sql')>sql.indexOf('-- database/patches/20261206_housekeeping_dispatch.sql'));
  assert.match(sql,/IF NOT EXISTS\(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name=N'HotelOpsHousekeepingCycle'\)/);
  assert.match(sql,/HOUSEKEEPING_CYCLE_CONTRACT_PRESENT/);
  assert.match(sql,/Cycle trigger definitions differ from reviewed contract/);
  assert.match(sql,/end_minute<=start_minute\+1440/);
  assert.ok(!sql.includes('$(DatabaseName)'));
 }
 const delta=fs.readFileSync('database/patches/20261207_housekeeping_cycle.sql','utf8');
 assert.ok(!/\b(?:UPDATE|DELETE FROM|INSERT INTO)\s+dbo\./i.test(delta));
 assert.ok(!delta.includes('DISABLE TRIGGER')); assert.ok(!delta.includes('NOCHECK'));
});
