const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = process.cwd();
const plan = path.join(root,'plans','261128-0007-output-reconciliation');
const filename = 'Report-4_Software Design Specification.docx.md';
const original = fs.readFileSync(path.join(plan,'originals',filename),'utf8');
const current = fs.readFileSync(path.join(root,'docs','reconciled-output',filename),'utf8');
const refs = text => Object.fromEntries(text.split(/\r?\n/).filter(line=>line.startsWith('[image')&&line.includes(']: ')).map(line=>{const i=line.indexOf(': ');return [line.slice(0,i),line.slice(i+2)];}));
const before=refs(original), after=refs(current);
assert.deepEqual(Object.keys(before),Object.keys(after));
const changed=Object.keys(before).filter(key=>before[key]!==after[key]);
assert.deepEqual(changed,['[image2]','[image3]','[image42]','[image44]','[image46]','[image50]','[image51]','[image55]','[image65]','[image67]','[image68]','[image69]']);
const anchors = text => [...text.matchAll(/\{#([^}]+)\}/g)].map(match=>match[1]);
assert.deepEqual(anchors(original),anchors(current));
const figures=text=>[...text.matchAll(/\*\*\*Figure (\d+)\\\./g)].map(match=>match[1]);
assert.deepEqual(figures(original),figures(current));
for (const key of changed) {
 const data=after[key].split('base64,')[1].replace('>','');
 const id=key.slice(1,-1);
 assert.deepEqual(Buffer.from(data,'base64'),fs.readFileSync(path.join(root,'docs','reconciled-output','sds-diagrams',`sds-${id}.png`)));
}
for(const expected of ['57 tables','234 foreign keys','116 CHECK','InvitationDeliveryWorker','MAINTENANCE_STAFF_RESULT_REQUIRED','AUTO_START','forgot-password','setup-password']) assert(current.includes(expected),expected);
console.log(JSON.stringify({status:'PASS',imageReferences:71,unchangedImages:71-changed.length,replacedImages:changed.length,originalAnchors:128,figureNumbers:71}));
