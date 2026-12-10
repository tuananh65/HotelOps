import json, re, runpy
from pathlib import Path
P=Path(__file__).resolve().parent
H=runpy.run_path(str(P/'test-edit.py'))
NS=H['NS']
report=json.loads((P/'test-changes.json').read_text(encoding='utf-8'))
for record in report['validation']:
    z,sheets=H['read_book'](H['OUT']/record['file'])
    names={s['name'] for s in sheets}; errors=[]; checked=0
    for s in sheets:
        for c in s['root'].findall('.//m:c',NS):
            f=c.find('m:f',NS)
            if f is None:continue
            text=f.text or '';checked+=1
            for quoted,plain in re.findall(r"(?:'([^']+)'|([A-Za-z_][A-Za-z0-9_ -]*))!",text):
                target=quoted or plain
                if target not in names:errors.append(s['name']+'!'+c.get('r')+': unknown '+target)
            if '#REF!' in text:errors.append(s['name']+'!'+c.get('r')+': #REF!')
        for ref in s['root'].findall('m:mergeCells/m:mergeCell',NS):
            assert ref.get('ref')
    assert not errors,errors
    record['formula_reference_validation']={'checked':checked,'missing_sheets':errors,'scope':'Static sheet-reference and #REF! check; exact original formula/cache preservation independently asserted. No evaluation.'}
    z.close()
(P/'test-changes.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'formula_references':'PASSED','formulas_checked':sum(v['formula_reference_validation']['checked'] for v in report['validation'])}))
