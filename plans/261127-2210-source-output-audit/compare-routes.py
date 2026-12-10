from pathlib import Path
import re,csv,json
out=Path('plans/261127-2210-source-output-audit')
src=list(csv.DictReader((out/'api-inventory.csv').open(encoding='utf-8-sig')))
doc=[]
for i,l in enumerate(Path('docs/srs/endpoints.md').read_text(encoding='utf-8').splitlines(),1):
 m=re.match(r'\| (E\d+) \| (\w+) \| `([^`]+)`',l)
 if m:doc.append({'id':m[1],'method':m[2],'route':m[3],'line':i})
ss={(r['method'],r['route']) for r in src};ds={(r['method'],r['route']) for r in doc}
print('doc',len(doc),'src',len(src));print('doc-only',ds-ss);print('src-only',ss-ds)
