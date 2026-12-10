import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const here = path.dirname(fileURLToPath(import.meta.url));
const report = JSON.parse(fs.readFileSync(path.join(here, 'test-changes.json'), 'utf8'));
assert.equal(report.case_scan.length, 1307);
assert.equal(report.source_findings.length, 20);
assert.equal(report.validation.length, 4);
for (const workbook of report.validation) {
  assert.equal(workbook.xml_valid, true);
  assert.equal(workbook.styles_merges_ids_history_preserved, true);
  assert.deepEqual(workbook.formula_errors, []);
}
const keys = new Set();
for (const test of report.new_specifications) {
  const key = `${test.file}/${test.id}`;
  assert(!keys.has(key), `Duplicate ID: ${key}`);
  keys.add(key);
  assert.equal(test.status, 'NOT_RUN');
  for (const field of ['given', 'steps', 'expected', 'evidence']) assert(test[field]);
}
assert.equal(report.new_specifications.filter(test => test.sheet === 'API Current Matrix').length, 164);
for (const finding of report.source_findings) {
  assert.equal(finding.status, 'OPEN_SOURCE');
  assert(report.new_specifications.some(test => test.finding === finding.id && test.id === finding.test_case));
}
console.log(JSON.stringify({ status: 'PASSED', historicalCases: report.case_scan.length, newUnexecutedCases: report.new_specifications.length, sourceFindingsRetained: report.source_findings.length }));
