from pathlib import Path
import json, re, csv, collections
out=Path('plans/261127-2210-source-output-audit');routes=[]
for p in Path('src/HotelOps.Api/Compact/Controllers').glob('*.cs'):
 s=p.read_text(encoding='utf-8-sig');base='';cls=''
 for no,line in enumerate(s.splitlines(),1):
  r=re.search(r'\bRoute\("([^"]*)"\)',line)
  if r:base=r.group(1)
  c=re.search(r'\bclass\s+(\w+)',line)
  if c:cls=c.group(1)
  for m in re.finditer(r'\bHttp(Get|Post|Put|Patch|Delete)(?:\("([^"]*)"\))?(?=\s*[,\]])',line):
   path='/'+base.strip('/')+('/'+m.group(2).strip('/') if m.group(2) else '')
   routes.append({'method':m.group(1).upper(),'route':path,'file':p.as_posix(),'line':no,'class':cls,'signature':line[m.end():].strip()})
with (out/'api-inventory.csv').open('w',newline='',encoding='utf-8-sig') as f:
 w=csv.DictWriter(f,fieldnames=routes[0].keys());w.writeheader();w.writerows(routes)
print('attribute routes',len(routes),'controllers',len(set(r['class'] for r in routes)))
print('\n'.join(str(r) for r in routes if any(t in r['route'] for t in ['reconcile','start','staff-issues','report','replacement'])))
for name in ['source-inventory.csv','output-inventory.csv']:
 rows=list(csv.DictReader((out/name).open(encoding='utf-8-sig')));print(name,'count',len(rows));print('largest',[(r['path'],r['size']) for r in sorted(rows,key=lambda r:int(r['size']),reverse=True)[:8]])


