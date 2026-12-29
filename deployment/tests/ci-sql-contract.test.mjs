import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync,execFileSync} from 'node:child_process';
import {contracts,ciTarget,installCiContract,verifyCiContract} from '../ci-sql-contract.mjs';
const read=file=>fs.readFileSync(file,'utf8');
const render=(mode,db='HotelOpsCompactCiTest')=>execFileSync(process.execPath,['deployment/render-migration.mjs',mode,db],{encoding:'utf8',maxBuffer:4*1024*1024});

test('all BF04 postimages match the independent API SchemaGate hash contract',()=>{
 const {lifecycle,bf04,indexes}=contracts(),gate=read('src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs');
 assert.equal(lifecycle.length,4); assert.equal(bf04.length,5); assert.equal(indexes.length,2);
 // Captured SQL postimage hashes also cover trailing LF (SQL RTRIM trims spaces).
 assert.deepEqual(lifecycle.map(x=>x.hash),[
  'E2ECA866B1AF34BA852FCFC5FA5A2D63687F8FADF14186532FA0F2C3520B2EA0',
  '73DE5385940ACB5489A8ACEA4480B689D3CB37CCCF49B77AB65B0E6629186C78',
  'E34112A36F1DC4C58008327C6CB77C53BAE429D22EF27A4626F0EEE46909BFDF',
  'C70BE3B48ABBFB7DF78466DE7770FB7D0AAE17C1A622A62E7C7439191D0B7DCD',
 ]);
 // SchemaGate accepts the authoritative postimage and compatible upgraded
 // postimages, so the canonical contract hash may appear inside an IN list.
 for(const row of bf04) assert.ok(gate.includes(row.hash),row.name);
 assert.deepEqual(indexes.map(x=>x.event),['BF04_DELIVERY','BF04_REQUIREMENT']);
 assert.match(lifecycle[0].definition,/work_id.*IS NOT NULL OR.*reservation_id.*IS NULL AND.*document_line_id.*IS NULL/);
});

test('fresh CI installs V3, Dispatch, Cycle, lifecycle and BF04 in order from authoritative sources',()=>{
 const sql=render('schema-only');
 const paths=['20261205_compact_v3_manual_materials.sql','20261206_housekeeping_dispatch.sql','20261207_housekeeping_cycle.sql','20261214_shift_material_lifecycle.sql','20261216_bf04_replenishment.sql'];
 let last=-1; for(const file of paths) {const next=sql.indexOf('-- database/patches/'+file);assert.ok(next>last,file);last=next;}
 const {lifecycle,bf04,indexes}=contracts();
 for(const row of [...lifecycle,...bf04]) assert.ok(sql.includes(row.definition.replaceAll("'","''")),row.name);
 for(const index of indexes) assert.ok(sql.includes(index.ddl));
 assert.match(sql,/WITH CHECK ADD CONSTRAINT CK_request_workflow_status/);
 assert.ok(!sql.includes('KienPC'));assert.ok(!sql.includes('HotelOps.BF04.Apply'));
 assert.ok(!sql.includes("('OPERATION_MANAGER','REPLENISHMENT_APPROVE','BRANCH')"));
 assert.ok(!sql.includes('DISABLE TRIGGER'));assert.ok(!sql.includes('NOCHECK'));
});

test('fresh installer rejects existing or nonempty databases before contract mutation',()=>{
 const sql=render('schema-only');
 assert.ok(sql.indexOf('Schema-only requires a new empty CI database')<sql.indexOf('-- 01_Schema.sql'));
 const delta=installCiContract('HotelOpsCompactCiTest');
 assert.ok(delta.indexOf('CI business data must be empty')<delta.indexOf('-- database/patches/20261214'));
 assert.match(delta,/@@TRANCOUNT<>1/);assert.match(delta,/<>44/);
 assert.match(delta,/CI foundation contains non-migration history/);
 assert.match(sql,/host_platform=N'Linux'/);assert.match(sql,/SERVERPROPERTY\('InstanceName'\) IS NOT NULL/);
});

test('CI target allowlist excludes primary, named fixtures and arbitrary TEST databases',()=>{
 for(const db of ['HotelOpsCompact','HotelOpsCompactDB','HotelOpsCompactApiTest202612150001','HotelOpsCompactOtherTest','HotelOpsCompactCiTestX']) {
  assert.throws(()=>ciTarget(db),/Exact isolated/);
  const result=spawnSync(process.execPath,['deployment/render-migration.mjs','schema-only',db],{encoding:'utf8'});
  assert.notEqual(result.status,0);assert.equal(result.stdout,'');
 }
 assert.throws(()=>ciTarget('HotelOpsCompactRestoreTest',{fresh:true}));
 assert.match(ciTarget('HotelOpsCompactRestoreTest'),/HotelOpsCompactRestoreTest/);
});

test('restore verification is read-only and checks every postimage, filter and index key',()=>{
 const sql=render('verify-ci','HotelOpsCompactRestoreTest');
 assert.ok(!/\b(?:CREATE|ALTER|DROP|INSERT|UPDATE|DELETE|COMMIT|ROLLBACK)\b/.test(sql));
 for(const row of [...contracts().lifecycle,...contracts().bf04]) assert.ok(sql.includes(row.hash));
 for(const count of [57,237,119,45,6]) assert.ok(sql.includes('<>'+count));
 for(const check of ['is_not_trusted=1','is_disabled=1','uses_ansi_nulls=1','uses_quoted_identifier=1','key_ordinal=1','is_included_column=0','has_filter=1','is_unique=1','filter_definition','operation_key']) assert.ok(sql.includes(check),check);
 assert.match(sql,/BF04_DELIVERY/);assert.match(sql,/BF04_REQUIREMENT/);
 assert.equal(verifyCiContract('HotelOpsCompactCiTest').match(/CI postimage mismatch:/g).length,9);
});

test('owner patch remains instance guarded and is not converted into a portable upgrade',()=>{
 const patch=read('database/patches/20261216_bf04_replenishment.sql');
 assert.match(patch,/SERVERPROPERTY\('ServerName'\).*KienPC\\SQL2022/);
 assert.match(patch,/DB_NAME\(\) NOT IN/);assert.match(patch,/IF @@TRANCOUNT<>0/);
 assert.match(patch,/PREFLIGHT_PASS_NO_CHANGE/);assert.match(patch,/Unknown BF04 object definition/);
 for(const mode of ['p0','v3','housekeeping']) {
  const sql=render(mode);assert.ok(!sql.includes('-- database/patches/20261216_bf04_replenishment.sql'));
  assert.ok(!sql.includes('-- database/patches/20261214_shift_material_lifecycle.sql'));
 }
});

test('owner SQLCMD context wrappers fail rendering before any SQL reaches stdout',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hotelops-ci-context-'));
 try {
  fs.cpSync('deployment',path.join(dir,'deployment'),{recursive:true});
  fs.cpSync('database/patches',path.join(dir,'database/patches'),{recursive:true});
  const patch=path.join(dir,'database/patches/20261206_housekeeping_dispatch.sql'),body=read(patch);
  for(const prefix of [':setvar DatabaseName "HotelOpsCompact"\n','USE [HotelOpsCompact];\n','GO\n']) {
   fs.writeFileSync(patch,prefix+body);
   const result=spawnSync(process.execPath,['deployment/render-migration.mjs','housekeeping','HotelOpsCompactCiTest'],{cwd:dir,encoding:'utf8'});
   assert.notEqual(result.status,0);assert.equal(result.stdout,'');assert.match(result.stderr,/Nonportable SQL context/);
  }
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('smoke verifies fresh and restored SQL before API startup and retains deployment security gates',()=>{
 const smoke=read('deployment/ci-smoke.sh'),init=read('deployment/init-database.sh'),workflow=read('.github/workflows/ci.yml');
 const fresh=smoke.indexOf('verify_ci_contract HotelOpsCompactCiTest'),restore=smoke.indexOf('verify_ci_contract HotelOpsCompactRestoreTest');
 assert.ok(fresh>smoke.indexOf('init-database.sh" --schema-only'));
 assert.ok(fresh<smoke.indexOf('up -d api frontend'));
 assert.ok(restore>smoke.indexOf('init-database.sh" --restore'));
 assert.ok(restore<smoke.lastIndexOf('up -d api frontend'));
 assert.ok(init.indexOf('> "$bundle"')<init.indexOf('dc up -d --wait db'));
 assert.match(init,/sql -d "\$DATABASE_NAME" < "\$bundle"/);
 assert.match(init,/github-hosted/);assert.match(init,/Existing database refused/);
 assert.match(workflow,/needs: \[build-test, docker-smoke\]/);assert.ok(!workflow.includes('continue-on-error'));
 assert.match(read('deployment/healthcheck.sh'),/--cacert/);assert.ok(!/--insecure|curl[^\n]* -k\b/.test(smoke+read('deployment/healthcheck.sh')));
 assert.match(smoke,/trap cleanup EXIT/);assert.ok(!smoke.includes('down -v'));
});
