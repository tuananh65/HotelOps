from pathlib import Path
import json,zipfile,xml.etree.ElementTree as E,sys,hashlib
out=Path('plans/261127-2210-source-output-audit');sys.path.insert(0,str(out/'.tools'))
from pypdf import PdfReader
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
records=[]
for row in json.loads((out/'binary-output-list.json').read_text(encoding='utf-8')):
 p=Path(row['path']);dest=out/'extracted';dest.mkdir(exist_ok=True)
 if p.suffix.lower() not in ['.docx','.pdf']:continue
 if p.name.startswith('~$') or 'python-deps' in p.parts:
  records.append({'path':str(p),'status':'EXCLUDED','reason':'Office lock file' if p.name.startswith('~$') else 'third-party package template'});continue
 try:
  if p.suffix.lower()=='.docx':
   with zipfile.ZipFile(p) as z:
    root=E.fromstring(z.read('word/document.xml'));text='\n'.join(''.join(x.itertext()) for x in root.findall('.//w:p',ns));media=[x for x in z.namelist() if x.startswith('word/media/')]
  else:
   reader=PdfReader(p);text='\n'.join(f'PAGE {i+1}\n'+(x.extract_text() or '') for i,x in enumerate(reader.pages));media=[]
  name=p.stem+'-'+hashlib.sha256(str(p).encode()).hexdigest()[:8]+'.txt';(dest/name).write_text(text,encoding='utf-8')
  records.append({'path':p.as_posix(),'status':'TEXT_EXTRACTED','text':(dest/name).as_posix(),'characters':len(text),'embedded_media':len(media)})
 except Exception as ex:records.append({'path':p.as_posix(),'status':'UNVERIFIED','reason':str(ex)})
(out/'binary-extraction.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(records,ensure_ascii=True))

