from pathlib import Path
import json,re
out=Path('plans/261127-2210-source-output-audit');cases=json.loads((out/'test-cases.json').read_text(encoding='utf-8'))
for pat in ['investigat','INCIDENT.*advis','UTC135|UTC137|UTC138|UTC462|UTC463|IT-WD-28','TC-SEC-001','ST-BF-05','ST-BF-06']:
 print('PATTERN',pat)
 matches=[]
 for c in cases:
  n=str(c['row']); v=' '.join(c['cells'].get(k+n,'') for k in ['A','B','C','D','E'])
  if re.search(pat,v,re.I):matches.append(c)
 for c in matches[:6]:
  n=str(c['row']);print(c['file'],c['sheet'],n,{k:c['cells'].get(k+n,'')[:550] for k in ['A','B','C','D']})
 print('matches',len(matches))
