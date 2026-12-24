import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ciTarget } from '../../../deployment/ci-sql-contract.mjs';

// Reuse the repository's empty schema, SQL checks and role catalog. The demo
// runs in a newly created, tagged Windows database instead of the CI container.
const run = process.argv[2];
if (!/^[a-f0-9]{32}$/.test(run)) throw Error('Expected a local demo run id');
const db = 'HotelOpsCompactTutorial_' + run;
const renderer = fileURLToPath(new URL('../../../deployment/render-migration.mjs', import.meta.url));
const ci = 'HotelOpsCompactCiTest';
const sql = execFileSync(process.execPath, [renderer, 'schema-only', ci], {
  encoding: 'utf8',
  maxBuffer: 8 * 1024 * 1024,
});
const guard = ciTarget(ci);
if (sql.split(guard).length !== 4 || !sql.startsWith(`:ON ERROR EXIT\nUSE [${ci}];\nGO\n`)) {
  throw Error('Review the updated Compact bootstrap before creating a demo');
}
const local = `IF DB_NAME() COLLATE Latin1_General_100_BIN2<>N'${db}'
 OR CONVERT(nvarchar(128),SERVERPROPERTY('MachineName'))<>HOST_NAME()
 OR NOT EXISTS (SELECT 1 FROM sys.extended_properties WHERE class=0
 AND name=N'HotelOpsTutorial' AND CONVERT(nvarchar(32),value)=N'${run}')
 THROW 51993,'A local, disposable tutorial database is required.',1;
`;
const schema = sql.slice(sql.indexOf('SET XACT_ABORT ON;')).replaceAll(guard, local).replaceAll(ci, db);
const shifts = readFileSync(
  new URL('../../../database/patches/20261219_housekeeping_eight_hour_shifts.sql', import.meta.url),
  'utf8',
);
if (/^\s*(?:USE\s|:)/im.test(schema + shifts)) throw Error('Unexpected database switch in schema');
writeFileSync(process.argv[3], schema + '\nGO\n' + local + shifts, { flag: 'wx' });
