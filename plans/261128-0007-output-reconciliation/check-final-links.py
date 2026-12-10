from pathlib import Path
import re,json,hashlib,urllib.parse
P=Path(__file__).resolve().parent; R=P.parents[1]
manifest=json.loads((P/'delivery-manifest.json').read_text(encoding='utf-8'))
files=[R/r['path'] for r in manifest if r['path'].endswith('.md')]
files += [P/'07_CHANGE_LOG.md',P/'08_FINAL_VERIFICATION.md']+list(P.glob('07-test-changes-*.md'))
missing=[]; checked=0; changed_missing=[]
for f in sorted(set(files)):
    text=f.read_text(encoding='utf-8')
    old=P/'originals'/f.name
    if not old.exists():old=P/'originals/repository'/f.relative_to(R)
    original=old.read_text(encoding='utf-8') if old.exists() and old.suffix=='.md' else ''
    for m in re.finditer(r'(?<!\\)\[[^\]\n]*\]\((<[^>]+>|[^\n)]+)\)',text):
        target=m.group(1).strip('<>'); target=target.split(' "')[0]
        if re.match(r'^[a-z]+://',target) or target.startswith(('mailto:','#','data:')):continue
        target=urllib.parse.unquote(target.split('#')[0]).replace('\\','/')
        if not target:continue
        checked+=1
        path=Path(target) if re.match(r'^[A-Za-z]:/',target) else f.parent/target
        if not path.exists():
            entry={'file':f.relative_to(R).as_posix(),'target':target,'line':text.count('\n',0,m.start())+1,'preexisting':m.group() in original}
            missing.append(entry)
            if not entry['preexisting']:changed_missing.append(entry)
hash_errors=[r['path'] for r in manifest if hashlib.sha256((R/r['path']).read_bytes()).hexdigest()!=r['sha256']]
result={'files':len(set(files)),'local_links_checked':checked,'missing_links':missing,'new_missing_links':changed_missing,'manifest_hash_errors':hash_errors,'scope':'Local Markdown inline links and byte hashes; fragment anchors and historical external web links not validated.'}
(P/'final-artifact-links.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=False))
