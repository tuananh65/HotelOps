import json,re,collections,csv
from pathlib import Path
out=Path('plans/261127-2210-source-output-audit'); rows=[json.loads(x) for x in (out/'test-workbook-rows.jsonl').read_text(encoding='utf-8').splitlines()]
cases=[]
for r in rows:
 cs=r['cells'];n=r['row'];id=cs.get('A'+str(n),'')
 if not re.fullmatch(r'(UTC\d+|IT-[A-Z0-9-]+|ST-[A-Z0-9-]+|TC-[A-Z0-9-]+)',id):continue
 if r['sheet'] in ['Test Cases','Test Statistics','API Test Data','Cover']:continue
 cases.append(r)
(out/'test-cases.json').write_text(json.dumps(cases,ensure_ascii=False,indent=2),encoding='utf-8')
print('COUNTS',dict(collections.Counter(x['file'] for x in cases)))
for r in cases:
 text=' '.join(r['cells'].values())
 if re.search('start.{0,15}shift|StartAsync|reconcil|investigat|advisory|analysis|approve.{0,30}refill|replacement|repair outcome|128|all.*endpoint',text,re.I):
  print(r['file'],r['sheet'],r['row'],json.dumps({k:v for k,v in r['cells'].items() if k.startswith(('A','B','C','D','E','F','O','P'))},ensure_ascii=False)[:1400])
for p in Path('C:/Users/maitu/Downloads').glob('Report-*.docx.md'):
 if p.name not in ['Report-3_Software Requirement Specification.docx.md','Report-4_Software Design Specification.docx.md','Report-5.0_Test_Documentation_Completed.docx.md']:continue
 lines=p.read_text(encoding='utf-8-sig').splitlines();clean=['[embedded image omitted from text; see original document]' if 'data:image/' in l else l for l in lines];(out/('input-'+p.name)).write_text('\n'.join(clean),encoding='utf-8')
