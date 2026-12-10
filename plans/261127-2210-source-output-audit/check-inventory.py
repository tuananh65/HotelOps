from pathlib import Path
import csv,json,collections,re,hashlib
out=Path('plans/261127-2210-source-output-audit')
rows=list(csv.DictReader((out/'file-inventory.csv').open(encoding='utf-8-sig')))
print('root counts',collections.Counter(r['path'].split('/')[0] for r in rows))
print('source extensions',collections.Counter(Path(r['path']).suffix for r in csv.DictReader((out/'source-inventory.csv').open(encoding='utf-8-sig'))))
print('review files',[p.name for p in out.glob('*review.md')])
for name in ['frontend-build.log','frontend-lint.log']:
 s=(out/name).read_text(encoding='utf-8-sig',errors='replace');print(name,[(i,l) for i,l in enumerate(s.splitlines(),1) if ('warn' in l.lower() or 'error' in l.lower() or 'built in' in l)][:7]);print('warn lines',sum('[warn]' in l for l in s.splitlines()))
# Add external attachments as explicit immutable audit inputs.
inputs=[]
for p in Path('C:/Users/maitu/Downloads').glob('Report-*'):
 if p.name not in ['Report-3_Software Requirement Specification.docx.md','Report-4_Software Design Specification.docx.md','Report-5.0_Test_Documentation_Completed.docx.md','Report-5.1_Unit_Test_Completed.xlsx','Report-5.2_Integration_Test_Completed.xlsx','Report-5.3_System_Test_FRs_Completed.xlsx','Report-5.4_System_Test_NFRs_Completed.xlsx']:continue
 inputs.append({'path':p.as_posix(),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'size':p.stat().st_size,'status':'READ_ONLY_INPUT','scope':'SRS' if 'Report-3' in p.name else 'SDS' if 'Report-4' in p.name else 'TEST'})
(out/'external-inputs.json').write_text(json.dumps(inputs,ensure_ascii=False,indent=2),encoding='utf-8')
