from pathlib import Path
import zipfile,xml.etree.ElementTree as E,json
out=Path('plans/261127-2210-source-output-audit'); rows=[]; books=[]; ns={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
for p in Path('C:/Users/maitu/Downloads').glob('Report-5.*_Completed.xlsx'):
 with zipfile.ZipFile(p) as z:
  strings=[]
  if 'xl/sharedStrings.xml' in z.namelist():strings=[''.join(x.itertext()) for x in E.fromstring(z.read('xl/sharedStrings.xml'))]
  rels={x.attrib['Id']:x.attrib['Target'] for x in E.fromstring(z.read('xl/_rels/workbook.xml.rels'))}; sheets=E.fromstring(z.read('xl/workbook.xml')).find('s:sheets',ns)
  b={'file':p.name,'sheets':[]}
  for s in sheets:
   target=rels[s.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']];target=target.lstrip('/') if target.startswith('/') else 'xl/'+target;tree=E.fromstring(z.read(target)); count=0; formulas=0
   for row in tree.findall('.//s:sheetData/s:row',ns):
    cells={}
    for c in row:
     v=c.find('s:v',ns); val='' if v is None else v.text or ''
     if c.attrib.get('t')=='s':val=strings[int(val)]
     elif c.attrib.get('t')=='inlineStr':val=''.join(c.find('s:is',ns).itertext())
     if c.find('s:f',ns) is not None:formulas+=1
     if val:cells[c.attrib['r']]=val
    if cells:rows.append({'file':p.name,'sheet':s.attrib['name'],'row':int(row.attrib['r']),'cells':cells});count+=1
   b['sheets'].append({'sheet':s.attrib['name'],'rows':count,'formulas':formulas})
  books.append(b)
with (out/'test-workbook-rows.jsonl').open('w',encoding='utf-8') as f:
 for r in rows:f.write(json.dumps(r,ensure_ascii=False)+'\n')
(out/'workbook-summary.json').write_text(json.dumps(books,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(books,ensure_ascii=True))
