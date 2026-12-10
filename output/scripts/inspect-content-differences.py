from pathlib import Path
import json,difflib,runpy
h=runpy.run_path('output/scripts/map-document-content.py'); key=h['key']
for p in Path('output/audit').glob('*content-map.json'):
 d=json.loads(p.read_text(encoding='utf8')); print('\n',p.stem)
 for tag,a,b,c,e in difflib.SequenceMatcher(None,[key(x['text']) for x in d['old']],[key(x['text']) for x in d['new']],autojunk=False).get_opcodes():
  if tag=='equal':continue
  print(tag,a,b,c,e,[(x['kind'],x['text'][:90]) for x in d['old'][a:b]][:2],'=>',[(x['kind'],x['text'][:110]) for x in d['new'][c:e]][:3])
