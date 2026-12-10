import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

test('AWS release can render the reviewed housekeeping upgrade without the source checkout', () => {
 const script = readFileSync('deployment/aws-dispatch.sh', 'utf8');
 const inputs = script.match(/^tar -czf "[^"\r\n]+" ([^\r\n]+)$/m)?.[1].split(' ');
 assert.ok(inputs?.length, 'Release archive inputs must be explicit');
 for (const input of inputs) assert.match(input, /^[a-zA-Z0-9_./-]+$/);
 const dir = mkdtempSync(path.join(tmpdir(), 'hotelops-aws-package-'));
 try {
  const archive = path.join(dir, 'release.tar.gz');
  const extracted = path.join(dir, 'release');
  mkdirSync(extracted);
  execFileSync('tar', ['-czf', archive, ...inputs]);
  execFileSync('tar', ['-xzf', archive, '-C', extracted]);
  const sql = execFileSync(process.execPath, ['deployment/render-migration.mjs', 'housekeeping', 'HotelOpsCompactReleaseTest'], {
   cwd: extracted, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
  });
  assert.match(sql, /HotelOpsHousekeepingDispatch/);
  assert.match(sql, /HotelOpsHousekeepingCycle/);
  assert.match(sql, /USE \[HotelOpsCompactReleaseTest\]/);
 } finally { rmSync(dir, {recursive: true, force: true}); }
});
