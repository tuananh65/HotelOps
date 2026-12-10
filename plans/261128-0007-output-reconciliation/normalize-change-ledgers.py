import json
from pathlib import Path

plan = Path('F:/Hotelops2/plans/261128-0007-output-reconciliation')
for domain in ['srs', 'sds']:
    data = json.loads((plan / f'{domain}-changes.json').read_text(encoding='utf-8'))
    lines = [f'# {domain.upper()} change ledger', '', '28/11/2026. Source baseline: 5495c8503497d70d4d0e9b7282581468d783dbea.', '', 'Editor evidence only. Final per-finding disposition is owned by 08_FINAL_VERIFICATION.md after independent review.', '']
    lines += ['| Change | Finding | Before | After | Source |', '|---|---|---|---|---|']
    def cell(text):
        return text.replace('|', '&#124;').replace('\n', '<br>').replace('\r', '')
    for i, row in enumerate(data['changes'], 1):
        finding = row.get('id', row.get('finding', ''))
        lines += ['| ' + ' | '.join(cell(str(x)) for x in [i, finding, row['before'], row['after'], row['evidence']]) + ' |']
    lines += ['## Validation and limitations', '', '```json', json.dumps(data.get('validation', {}), ensure_ascii=False, indent=2), '```', '']
    (plan / f'{domain}-changes.md').write_text('\n'.join(lines), encoding='utf-8')
print('Rebuilt human-readable ledgers from intact JSON without changing user reports.')
