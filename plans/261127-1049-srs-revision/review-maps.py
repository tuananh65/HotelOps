import json
from pathlib import Path
p=Path('plans/261127-1049-srs-revision');a=json.loads((p/'paragraphs.json').read_text('utf8'))
for x in a:
 if x['id']<3800 and any(s in x['text'].lower() for s in ['refill','reserved suppl','reconcile cleaning','non-housekeeping','start shift','starts a shift','shift start','on shift','end shift']):print(x['id'],x['text'])
print('--- UCs ---')
for x in json.loads((p/'uc-replacements.json').read_text('utf8-sig')):print(x['id'],x['new'])

