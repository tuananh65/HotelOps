from pathlib import Path
import json
for f in ['docs/srs/traceability.json','docs/sds/traceability.json']:
 d=json.loads(Path(f).read_text(encoding='utf-8-sig'));rs=d.get('requirements',d.get('entries',[]));print(f,len(rs));print(json.dumps(rs[:2],ensure_ascii=False)[:2600])
