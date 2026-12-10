from pathlib import Path
import json, runpy, re, zipfile
from xml.sax.saxutils import escape

p = Path(__file__).resolve().parent
target = p.parents[1] / 'docs/reconciled-output/Report-5.1_Unit_Test_Completed.xlsx'
h = runpy.run_path(str(p / 'test-edit.py'))
z, sheets = h['read_book'](target)
s = next(s for s in sheets if s['name'] == 'WorkService-RoomIssue')
parts = {i.filename: z.read(i.filename) for i in z.infolist()}
infos = z.infolist()
z.close()
xml = parts[s['path']].decode('utf-8')
changes = []
new = 'Report-5.2_Integration_Test_Completed.xlsx, Reconciliation!A10:P10, IT-REV-009'
for addr in ['P35', 'P38', 'P49', 'P51', 'P55']:
    before = s['cells'][addr]
    after = before.replace('Report5.2 Reconciliation: STAFF', new)
    assert after != before, (addr, before)
    pattern = r'<c\b[^>]*\br="' + addr + r'"[^>]*>.*?</c>'
    hit = re.search(pattern, xml, re.S)
    assert hit
    style = re.search(r'\bs="([^"]+)"', hit.group())
    replacement = '<c r="' + addr + '"' + (' s="' + style.group(1) + '"' if style else '') + ' t="inlineStr"><is><t xml:space="preserve">' + escape(after) + '</t></is></c>'
    xml = xml[:hit.start()] + replacement + xml[hit.end():]
    changes.append(dict(file=target.name, sheet=s['name'], cell=addr, finding='FTR-01 / FE-D03', before=before, after=after, reason='Replace internal routing key with visible cross-workbook testcase ID and exact range.', evidence='Report-5.2_Integration_Test_Completed.xlsx Reconciliation!A10:P10; final-independent-tests-review.json; WorkService.MaintenanceOutcome.cs'))
parts[s['path']] = xml.encode('utf-8')
with zipfile.ZipFile(target, 'w') as out:
    for info in infos:
        out.writestr(info, parts[info.filename])
ledger = json.loads((p / 'test-changes.json').read_text(encoding='utf-8'))
ledger['changes'].extend(changes)
for entry in ledger.get('case_scan', []):
    if isinstance(entry, dict) and 'STAFF' in str(entry.get('replacement', '')):
        value = entry['replacement']
        if isinstance(value, str):
            entry['replacement'] = value.replace('Report5.2 Reconciliation: STAFF', new)
(p / 'test-changes.json').write_text(json.dumps(ledger, ensure_ascii=False, indent=2), encoding='utf-8')
(p / 'final-test-reference-corrections.json').write_text(json.dumps(changes, ensure_ascii=False, indent=2), encoding='utf-8')
print('Corrected', len(changes), 'cross-workbook references; original cells/results/styles retained.')
