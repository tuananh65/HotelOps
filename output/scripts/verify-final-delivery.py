from pathlib import Path
import sys,zipfile,json,hashlib,collections
sys.path.insert(0,'output/scripts/.deps')
from lxml import etree as E
from openpyxl import load_workbook
O=Path('output'); reports=[]; ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
for f in O.joinpath('final').glob('Report-*'):
 row={'file':f.name,'original_matches_backup':hashlib.sha256((O/'backup'/f.name).read_bytes()).hexdigest()==hashlib.sha256((Path('C:/Users/maitu/Downloads')/f.name).read_bytes()).hexdigest()}
 with zipfile.ZipFile(f) as z:
  row['zip_crc_error']=z.testzip()
  for n in z.namelist():
   if n.endswith(('.xml','.rels')):E.fromstring(z.read(n))
  if f.suffix=='.docx':
   x=E.fromstring(z.read('word/document.xml'));bm=set(x.xpath('//w:bookmarkStart/@w:name',namespaces=ns))
   row['dangling_internal_links']=[v for v in x.xpath('//w:hyperlink/@w:anchor',namespaces=ns) if v not in bm]
   row['cover_blocks_equal']=None
   with zipfile.ZipFile(O/'backup'/f.name) as old:
    b=E.fromstring(old.read('word/document.xml'))
    before=list(b.find('w:body',ns));after=list(x.find('w:body',ns))
    row['cover_blocks_equal']=all(E.tostring(a)==E.tostring(c) for a,c in zip(before[:21],after[:21]))
    # Blocks before original cover-ending TOC are unchanged. SRS/SDS use ordinary paragraphs.
    for a,c in zip(before,after):
     if a.tag.endswith('sdt') or 'Table of Contents' in ''.join(a.xpath('.//w:t/text()',namespaces=ns)):break
     if E.tostring(a)!=E.tostring(c):break
    row['unchanged_leading_body_blocks']=next((i for i,(a,c) in enumerate(zip(before,after)) if E.tostring(a)!=E.tostring(c)),min(len(before),len(after)))
    row['drawing_count_before']=len(b.xpath('//w:drawing',namespaces=ns));row['drawing_count_after']=len(x.xpath('//w:drawing',namespaces=ns))
  else:
   row['matches_verified_reconciliation']=f.read_bytes()==(Path('docs/reconciled-output')/f.name).read_bytes()
   b=load_workbook(f,read_only=True,data_only=False)
   row['sheets']=len(b.sheetnames);row['formula_count']=0;row['formula_errors']=[]
   for s in b:
    for cells in s:
     for c in cells:
      if c.data_type=='f':row['formula_count']+=1
      if c.data_type=='e':row['formula_errors'].append([s.title,c.coordinate,c.value])
   b.close()
 reports.append(row)
(O/'audit/final-package-checks.json').write_text(json.dumps(reports,indent=2),encoding='utf8')
print(json.dumps(reports,indent=2))
