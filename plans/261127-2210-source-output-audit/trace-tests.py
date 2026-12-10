from pathlib import Path
import csv,json,re,collections
out=Path('plans/261127-2210-source-output-audit')
cases=json.loads((out/'test-cases.json').read_text(encoding='utf-8'))
routes=list(csv.DictReader((out/'api-inventory.csv').open(encoding='utf-8-sig')))
patterns=[]
for route in routes:
 template=re.sub(r'\{[^{}]+\}','PLACEHOLDER',route['route'])
 patterns.append((re.compile('^'+re.escape(template).replace('PLACEHOLDER','[^/]+')+'/?$'),route))
results=[]
for c in cases:
 n=str(c['row']);cells=c['cells'];text=' '.join(v for k,v in cells.items() if re.match('[BCDE]'+n+'$',k))
 endpoints=list(dict.fromkeys(re.findall(r'/api/v2/[A-Za-z0-9_/{}:.-]+',text)))
 matches=[]
 for endpoint in endpoints:
  for p,r in patterns:
   if p.match(endpoint):matches.append(r['method']+' '+r['route']+' @ '+r['file']+':'+str(r['line']))
 col='L' if '5.1_' in c['file'] or ('5.2_' in c['file'] and c['sheet']!='SecurityTest') else 'H' if c['sheet'] in ['Security','SecurityTest'] else 'F'
 results.append({'file':c['file'],'sheet':c['sheet'],'row':c['row'],'case_id':cells['A'+n],'historical_result':cells.get(col+n,''),'explicit_endpoints':' ; '.join(endpoints),'candidate_source':' ; '.join(dict.fromkeys(matches)),'review_status':'CANDIDATE_ROUTE_MATCH_ONLY' if matches else 'UNVERIFIED','limitation':'URL matching does not verify HTTP method, permissions, states or expected assertions; not executed in this audit'})
with (out/'test-case-traceability.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.DictWriter(f,fieldnames=results[0].keys());w.writeheader();w.writerows(results)
print('cases',len(results),'candidate route matches',sum(bool(r['candidate_source']) for r in results))
inv=list(csv.DictReader((out/'file-inventory.csv').open(encoding='utf-8-sig')))
need=['Unit_Test_Coverage.md','Integration_Test_Coverage.md','System_Test_Coverage_Matrix.md','seed_ut.py','seed3.py','seed4.py','Defect_List.md']
print('evidence lookup', {n:[r['path'] for r in inv if Path(r['path']).name.lower()==n.lower()] for n in need})
summary={}
for book in sorted(set(r['file'] for r in results)):
 summary[book]=dict(collections.Counter(r['historical_result'] for r in results if r['file']==book))
(out/'historical-result-counts.json').write_text(json.dumps(summary,indent=2),encoding='utf-8');print(summary)

