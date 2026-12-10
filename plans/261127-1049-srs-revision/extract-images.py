import json,zipfile,xml.etree.ElementTree as E
from pathlib import Path
from PIL import Image
base=Path('plans/261127-1049-srs-revision'); out=base/'diagrams';out.mkdir(exist_ok=True)
with zipfile.ZipFile('docs/srs-revised/hotelops-srs-original.docx') as z:
 rel=E.fromstring(z.read('word/_rels/document.xml.rels')); links={x.get('Id'):x.get('Target') for x in rel}
 for rid in ['rId11','rId13','rId15']:
  part='word/'+links[rid];p=out/(rid+Path(part).suffix);p.write_bytes(z.read(part));print(rid,part,Image.open(p).size)
 print('fields',z.read('word/document.xml').count(b'instrText'),'tracked',z.read('word/document.xml').count(b'<w:ins'))

