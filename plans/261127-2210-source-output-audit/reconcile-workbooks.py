from pathlib import Path
import csv,json,collections,zipfile,xml.etree.ElementTree as E,sys,re
out=Path('plans/261127-2210-source-output-audit')
inv=list(csv.DictReader((out/'file-inventory.csv').open(encoding='utf-8-sig')))
binary=[r for r in inv if Path(r['path']).suffix.lower() in ['.docx','.pdf','.xlsx','.puml','.mmd'] and not r['path'].startswith('.artifacts/')]
print('BINARY/DIA',json.dumps([r['path'] for r in binary],ensure_ascii=True))
cases=json.loads((out/'test-cases.json').read_text(encoding='utf-8'))
for book in sorted(set(r['file'] for r in cases)):
 rs=[r for r in cases if r['file']==book]; cols=collections.defaultdict(collections.Counter)
 for r in rs:
  for cell,v in r['cells'].items():
   if v.upper() in ['PASS','PASSED','FAIL','FAILED','NOT RUN','NOT EXECUTED','N/A','BLOCKED','SKIPPED']:
    cols[re.sub(r'\d','',cell)][v]+=1
 print(book,len(rs),dict(cols))
ids=collections.Counter((r['file'],r['cells']['A'+str(r['row'])]) for r in cases)
print('duplicate ids',[k for k,v in ids.items() if v>1])
print('HEADERS')
rows=[json.loads(x) for x in (out/'test-workbook-rows.jsonl').read_text(encoding='utf-8').splitlines()]
for book in sorted(set(r['file'] for r in rows)):
 for r in rows:
  if r['file']==book and r['row']==11 and r['sheet'] not in ['Cover','Test Cases','Test Statistics','API Test Data']:
   print(book,r['sheet'],r['cells']);break
(out/'binary-output-list.json').write_text(json.dumps(binary,ensure_ascii=False,indent=2),encoding='utf-8')
