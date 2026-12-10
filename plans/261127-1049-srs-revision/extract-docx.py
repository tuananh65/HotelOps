import zipfile,json,xml.etree.ElementTree as E
from pathlib import Path
p=Path('docs/srs-revised/hotelops-srs-original.docx')
w='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
r='{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
with zipfile.ZipFile(p) as z:
 root=E.fromstring(z.read('word/document.xml'))
 pars=[]
 for i,e in enumerate(root.iter(w+'p')):
  text=''.join(n.text or '' for n in e.iter(w+'t'))
  style=e.find('./'+w+'pPr/'+w+'pStyle')
  imgs=[x.attrib for x in e.iter() if x.tag.endswith('}blip')]
  pars.append({'id':i,'text':text,'style':None if style is None else style.get(w+'val'),'images':imgs})
 Path('plans/261127-1049-srs-revision/paragraphs.json').write_text(json.dumps(pars,ensure_ascii=False,indent=2),encoding='utf8')
 Path('plans/261127-1049-srs-revision/paragraphs.txt').write_text('\n'.join(f"{x['id']}: {x['text']}" + (f" [IMAGES {x['images']}]" if x['images'] else '') for x in pars),encoding='utf8')
 print('Paragraphs',len(pars),'tables',len(list(root.iter(w+'tbl'))),'images',sum(bool(x['images']) for x in pars))
 print('Other parts',len(z.namelist()))
 print('\n'.join(f"{x['id']}: {x['text']}" for x in pars if 'BF-03' in x['text'] or 'UC-152 Allocate' in x['text']))

