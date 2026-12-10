from pathlib import Path
import csv, hashlib, json, re, zipfile
from xml.etree import ElementTree as ET

root = Path('F:/Hotelops2')
plan = root / 'plans/261128-0007-output-reconciliation'
old = root / 'plans/261127-2210-source-output-audit'
outputs = root / 'docs/reconciled-output'
digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
result = {'source_changes': [], 'source_missing': [], 'source_checked': 0, 'inputs': [], 'outputs': [], 'database_tables': []}
for row in csv.DictReader((old / 'file-inventory.csv').open(encoding='utf-8-sig')):
    relative = row['path'].replace('\\', '/')
    if not relative.startswith(('src/', 'frontend/', 'scripts/', 'deployment/', 'tests/')):
        continue
    p = root / relative
    if not p.exists():
        result['source_missing'].append(relative)
    elif row['sha256']:
        result['source_checked'] += 1
        if digest(p) != row['sha256']:
            result['source_changes'].append(relative)
for row in json.loads((old / 'external-inputs.json').read_text(encoding='utf-8')):
    p = Path(row['path'])
    backup = plan / 'originals' / p.name
    result['inputs'].append({'path': str(p), 'original_unchanged': p.exists() and digest(p) == row['sha256'], 'backup_matches': backup.exists() and digest(backup) == row['sha256']})
for p in sorted(outputs.glob('Report-*')):
    backup = plan / 'originals' / p.name
    row = {'file': p.name, 'sha256': digest(p), 'changed': digest(p) != digest(backup)}
    if p.suffix == '.xlsx':
        with zipfile.ZipFile(p) as z, zipfile.ZipFile(backup) as b:
            row['zip_crc_error'] = z.testzip()
            row['xml_errors'] = []
            for name in z.namelist():
                if name.endswith(('.xml', '.rels')):
                    try:
                        ET.fromstring(z.read(name))
                    except ET.ParseError as e:
                        row['xml_errors'].append(f'{name}: {e}')
            row['styles_preserved'] = z.read('xl/styles.xml') == b.read('xl/styles.xml')
            ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
            def formulas(archive):
                return {name: [(e.get('r'), ET.tostring(e.find('m:f', ns), encoding='unicode')) for e in ET.fromstring(archive.read(name)).findall('.//m:c', ns) if e.find('m:f', ns) is not None] for name in archive.namelist() if re.fullmatch(r'xl/worksheets/sheet\d+.xml', name)}
            f1, f2 = formulas(b), formulas(z)
            row['existing_formulas_preserved'] = all(f2.get(k) == v for k, v in f1.items())
            row['formula_recalculation'] = 'UNVERIFIED: no spreadsheet engine execution'
    else:
        s, before = p.read_text(encoding='utf-8'), backup.read_text(encoding='utf-8')
        row['replacement_characters'] = s.count('\ufffd')
        row['old_anchors_preserved'] = set(re.findall(r'\{#([^}]+)\}', before)) <= set(re.findall(r'\{#([^}]+)\}', s))
        pattern = r'^\[(image\d+)\]:.*$'
        image1 = dict((m.group(1), m.group(0)) for m in re.finditer(pattern, before, re.M))
        image2 = dict((m.group(1), m.group(0)) for m in re.finditer(pattern, s, re.M))
        row['images_before'] = len(image1)
        row['images_after'] = len(image2)
        row['image_ids_preserved'] = set(image1) <= set(image2)
        row['changed_images'] = [k for k in image1 if image1[k] != image2.get(k)]
        row['missing_image_refs'] = sorted(set(re.findall(r'\]\[(image\d+)\]', s)) - set(image2))
    result['outputs'].append(row)
for p in sorted((root / 'docs/sds').glob('database*.md')):
    lines = p.read_text(encoding='utf-8').splitlines()
    errors = []
    for i, line in enumerate(lines):
        if i and re.fullmatch(r'\|(?:\s*:?-+:?\s*\|)+\s*', line) and lines[i-1].startswith('|'):
            if line.count('|') != lines[i-1].count('|'):
                errors.append(i + 1)
    result['database_tables'].append({'file': p.name, 'bad_separator_lines': errors})
(plan / 'reconciliation-validation.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(result, ensure_ascii=False, indent=2))
