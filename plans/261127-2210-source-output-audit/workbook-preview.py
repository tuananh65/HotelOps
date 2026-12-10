import json,collections
from pathlib import Path
p=Path('plans/261127-2210-source-output-audit/test-workbook-rows.jsonl');rows=[json.loads(x) for x in p.read_text(encoding='utf-8').splitlines()]
for file in dict.fromkeys(r['file'] for r in rows):
 print('\nFILE',file)
 for sheet in dict.fromkeys(r['sheet'] for r in rows if r['file']==file):
  selected=[r for r in rows if r['file']==file and r['sheet']==sheet]
  if sheet in ['Cover','Test Cases','Test Statistics','API Test Data']:continue
  print('SHEET',sheet)
  for r in selected[:2]:print(r['row'],json.dumps(r['cells'],ensure_ascii=False)[:2400])
  print('CASE EXAMPLE',json.dumps(selected[min(8,len(selected)-1)],ensure_ascii=False)[:2200])
