const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../..');
const report = JSON.parse(fs.readFileSync(path.join(__dirname, 'guide-changes.json'), 'utf8'));
assert.equal(report.changes.length, 10);
for (const change of report.changes) {
  assert.ok(fs.existsSync(path.join(root, change.file)));
  if (change.backup) assert.ok(fs.existsSync(path.join(root, change.backup)));
}
const guide = fs.readFileSync(path.join(root, 'docs/user-guide/compact-current.md'), 'utf8');
for (const match of guide.matchAll(/\]\(([^)]+)\)/g)) {
  assert.ok(fs.existsSync(path.resolve(root, 'docs/user-guide', match[1].split('#')[0])), match[1]);
}
assert.ok(!guide.includes('\uFFFD'));
assert.equal(report.status, 'PARTIALLY_RESOLVED');
console.log('Guide records, backups, UTF-8 and new guide links: PASS. Application and Word rendering: Not Run.');
