from pathlib import Path
import csv, json, hashlib, re, collections
out=Path('plans/261127-2210-source-output-audit')
records=list(csv.DictReader((out/'file-inventory.csv').open(encoding='utf-8-sig')))
changed=[]
missing=[]
checked=0
for r in records:
    p=Path(r['path'])
    if not p.exists():
        missing.append(r['path'])
        continue
    if p.suffix.lower() not in {'.cs','.csproj','.slnx','.ts','.tsx','.js','.mjs','.sql','.md','.xlsx','.docx','.pdf','.yml','.yaml','.json','.ps1','.sh','.css'}:continue
    if p.stat().st_size>15_000_000:continue
    checked+=1
    if hashlib.sha256(p.read_bytes()).hexdigest()!=r['sha256']:changed.append(r['path'])
external=[]
for r in json.loads((out/'external-inputs.json').read_text(encoding='utf-8')):
    p=Path(r['path'])
    external.append({'path':r['path'],'unchanged':p.exists() and hashlib.sha256(p.read_bytes()).hexdigest()==r['sha256']})
reports=[]
for p in sorted(out.glob('0[1-6]_*.md')):
    s=p.read_text(encoding='utf-8')
    broken=[]
    for link in re.findall(r'\]\(([^)]+)\)',s):
        if '://' in link or link.startswith('#'):continue
        if not (p.parent/link.split('#')[0]).exists():broken.append(link)
    reports.append({'path':p.name,'lines':len(s.splitlines()),'broken_links':broken,'replacement_characters':s.count('\ufffd')})
result={'baseline_hashes_checked':checked,'changed':changed,'missing':missing,'external_inputs':external,'reports':reports}
(out/'audit-validation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=False))
