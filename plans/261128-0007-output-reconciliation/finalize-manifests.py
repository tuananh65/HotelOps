from pathlib import Path
import hashlib, json

root = Path('F:/Hotelops2')
plan = root / 'plans/261128-0007-output-reconciliation'
digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
p = plan / 'repository-changes.json'
rows = json.loads(p.read_text(encoding='utf-8'))
corrections_path = plan / 'manifest-corrections.json'
corrections = json.loads(corrections_path.read_text(encoding='utf-8')) if corrections_path.exists() else []
for row in rows:
    target = root / row['file']
    backup = plan / 'originals/repository' / row['file']
    for key, file in [('before_sha256', backup), ('after_sha256', target)]:
        if not file.exists():
            continue
        actual = digest(file)
        if key in row and row[key] != actual:
            corrections.append({'file': row['file'], 'field': key, 'before': row[key], 'after': actual, 'reason': 'Use raw file bytes, not newline-normalized Unicode text, for SHA-256.'})
            row[key + '_normalized_text'] = row[key]
        row[key] = actual
p.write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding='utf-8')
(plan / 'manifest-corrections.json').write_text(json.dumps(corrections, ensure_ascii=False, indent=2), encoding='utf-8')
manifest = []
for file in sorted((root / 'docs/reconciled-output').rglob('*')):
    if file.is_file():
        manifest.append({'path': file.relative_to(root).as_posix(), 'sha256': digest(file), 'bytes': file.stat().st_size})
for row in rows:
    file = root / row['file']
    manifest.append({'path': row['file'], 'sha256': digest(file), 'bytes': file.stat().st_size})
for file in sorted((root / 'docs/user-guide').glob('*')):
    if file.is_file():
        manifest.append({'path': file.relative_to(root).as_posix(), 'sha256': digest(file), 'bytes': file.stat().st_size})
(plan / 'delivery-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
print('Hash fields corrected:', len(corrections), 'Delivery files:', len(manifest))
