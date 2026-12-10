import os,csv,json,hashlib,subprocess,zipfile,xml.etree.ElementTree as ET,re
from pathlib import Path
from collections import Counter
root=Path('F:/Hotelops2'); out=root/'plans/261127-2210-source-output-audit'; out.mkdir(exist_ok=True)
skip={'.git','node_modules','bin','obj','dist','.vs','private','compact-evidence','.vite','__pycache__','.venv','venv','site-packages','Cache','Code Cache','GPUCache','Default'}
source_ext={'.cs','.csproj','.slnx','.tsx','.ts','.jsx','.js','.mjs','.cjs','.css','.html','.sql','.ps1','.sh','.py','.yml','.yaml','.json','.xml','.config'}
output_ext={'.md','.docx','.xlsx','.xls','.pdf','.puml','.plantuml','.mmd','.mermaid','.drawio','.svg','.png','.jpg','.jpeg','.csv','.json','.html','.txt','.pptx'}
files=[]; outputs=[]; sources=[]; ignored=[]; symbols=[]
for base,dirs,names in os.walk(root):
 dirs[:]=[d for d in dirs if d not in skip and not (Path(base)/d).is_symlink() and Path(base)/d!=out]
 for name in names:
  p=Path(base)/name; rel=p.relative_to(root).as_posix(); ext=p.suffix.lower()
  if name.startswith('.env') and name!='.env.example' or ext in {'.bak','.enc','.key','.pem','.pfx','.mdf','.ldf'} or any(x in name.lower() for x in ['secrets.json','browser-sessions','tokens.json']):
   ignored.append({'path':rel,'reason':'private/runtime/binary database; metadata only'});continue
  if rel.startswith(('.artifacts/','artifacts/')):
   outputs.append({'path':rel,'size':p.stat().st_size,'sha256':'','status':'INVENTORIED','format':ext,'scope':'runtime evidence','review_status':'UNVERIFIED','reason':'Runtime artifact; no raw personal content copied'})
   continue
  try: data=p.read_bytes()
  except Exception as e: files.append({'path':rel,'size':0,'sha256':'','status':'UNVERIFIED','reason':type(e).__name__});continue
  row={'path':rel,'size':len(data),'sha256':hashlib.sha256(data).hexdigest(),'status':'INVENTORIED','reason':''}
  files.append(row)
  is_source=ext in source_ext and (rel.startswith(('src/','frontend/src/','frontend/tests/','tests/','scripts/','database/','deployment/','.github/')) or '/' not in rel)
  is_output=ext in output_ext and (rel.startswith(('docs/','plans/','artifacts/','.artifacts/')) or ext in {'.md','.docx','.xlsx','.pdf','.puml','.mmd','.drawio','.pptx'})
  if is_source:
   text=data.decode('utf-8-sig',errors='replace'); entry={**row,'lines':len(text.splitlines()),'scope':rel.split('/')[0],'review_status':'INDEXED_NOT_SEMANTICALLY_REVIEWED'};sources.append(entry)
   for n,line in enumerate(text.splitlines(),1):
    if re.search(r'\[(?:HttpGet|HttpPost|HttpPatch|HttpPut|HttpDelete|Route|Permission)|\b(?:class|interface|record|enum)\s+\w+|CREATE\s+(?:TABLE|VIEW|TRIGGER|PROCEDURE)|\.ToTable\(',line,re.I):
     symbols.append({'path':rel,'line':n,'declaration':line.strip()[:700]})
  if is_output:
   scope='historical evidence' if rel.startswith(('plans/','artifacts/','.artifacts/','docs/verification/')) else 'documentation'
   outputs.append({**row,'format':ext,'scope':scope,'review_status':'UNVERIFIED','reason':'Chưa đối chiếu ngữ nghĩa; không suy ra từ tên hoặc nhãn PASS'})
inputs=[Path('C:/Users/maitu/Downloads')/x for x in ['Report-3_Software Requirement Specification.docx.md','Report-4_Software Design Specification.docx.md','Report-5.0_Test_Documentation_Completed.docx.md','Report-5.1_Unit_Test_Completed.xlsx','Report-5.2_Integration_Test_Completed.xlsx','Report-5.3_System_Test_FRs_Completed.xlsx','Report-5.4_System_Test_NFRs_Completed.xlsx']]
ns={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
allrows=[]; books=[]
for p in inputs:
 if not p.exists():outputs.append({'path':str(p),'size':0,'sha256':'','status':'MISSING','format':p.suffix,'scope':'user input','review_status':'UNVERIFIED','reason':'File missing'});continue
 data=p.read_bytes();outputs.append({'path':str(p),'size':len(data),'sha256':hashlib.sha256(data).hexdigest(),'status':'READ_EXTRACTED','format':p.suffix,'scope':'user input','review_status':'EXTRACTED_PENDING_RECONCILIATION','reason':''})
 if p.suffix=='.xlsx':
  with zipfile.ZipFile(p) as z:
   strings=[]
   if 'xl/sharedStrings.xml' in z.namelist():strings=[''.join(e.itertext()) for e in ET.fromstring(z.read('xl/sharedStrings.xml'))]
   rels={e.attrib['Id']:e.attrib['Target'] for e in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
   sheets=ET.fromstring(z.read('xl/workbook.xml')).find('s:sheets',ns)
   book={'path':str(p),'sheets':[]}
   for sh in sheets:
    target=rels[sh.attrib['{'+ns['r']+'}id']];target=target.lstrip('/') if target.startswith('/') else 'xl/'+target
    tree=ET.fromstring(z.read(target));rows=[];formulas=[]
    for row in tree.findall('.//s:sheetData/s:row',ns):
     cells={}
     for c in row.findall('s:c',ns):
      val=c.find('s:v',ns);val='' if val is None else val.text or '';typ=c.attrib.get('t')
      if typ=='s':val=strings[int(val)]
      elif typ=='inlineStr':val=''.join(c.find('s:is',ns).itertext())
      f=c.find('s:f',ns)
      if f is not None: formulas.append({'cell':c.attrib['r'],'formula':f.text,'cached':val})
      if val:cells[c.attrib['r']]=val
     if cells: rows.append({'file':p.name,'sheet':sh.attrib['name'],'row':int(row.attrib['r']),'cells':cells})
    allrows+=rows;book['sheets'].append({'name':sh.attrib['name'],'rows':len(rows),'formulas':formulas,'visible':sh.attrib.get('state','visible')})
   books.append(book)
for name,rows in [('file-inventory',files),('source-inventory',sources),('output-inventory',outputs),('excluded-private',ignored)]:
 keys=list(dict.fromkeys(k for r in rows for k in r))
 with (out/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=keys);w.writeheader();w.writerows(rows)
for name,rows in [('source-declarations',symbols),('test-workbook-rows',allrows)]:
 with (out/(name+'.jsonl')).open('w',encoding='utf-8') as f:
  for r in rows:f.write(json.dumps(r,ensure_ascii=False)+'\n')
(out/'test-workbook-metadata.json').write_text(json.dumps(books,ensure_ascii=False,indent=2),encoding='utf-8')
summary={'files':len(files),'sources':len(sources),'outputs':len(outputs),'source_lines':sum(x['lines'] for x in sources),'outputs_by_extension':dict(Counter(x['format'] for x in outputs)),'source_by_root':dict(Counter(x['scope'] for x in sources)),'workbooks':[{ 'file':Path(x['path']).name,'sheets':[{ 'name':s['name'],'rows':s['rows'],'formulas':len(s['formulas'])} for s in x['sheets']]} for x in books]}
(out/'inventory-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(summary,ensure_ascii=False))
