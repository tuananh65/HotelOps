import zipfile,json,xml.etree.ElementTree as E
from pathlib import Path
from PIL import Image,ImageDraw
z=zipfile.ZipFile('docs/srs-revised/hotelops-srs-original.docx')
w='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
r=E.fromstring(z.read('word/document.xml'))
print('ins',len(list(r.iter(w+'ins'))),'del',len(list(r.iter(w+'del'))))
imgs=[n for n in z.namelist() if n.startswith('word/media/')]
thumb=Image.new('RGB',(1200,((len(imgs)+5)//6)*215),'#ddd');d=ImageDraw.Draw(thumb)
import io
for i,n in enumerate(imgs):
 im=Image.open(io.BytesIO(z.read(n))).convert('RGB');im.thumbnail((190,185));x=(i%6)*200;y=(i//6)*215;thumb.paste(im,(x,y+22));d.text((x+3,y+3),n.split('/')[-1],fill='black')
thumb.save('plans/261127-1049-srs-revision/diagrams/contact.png')
print('\n'.join(p['text'] for p in json.loads(Path('plans/261127-1049-srs-revision/paragraphs.json').read_text('utf8')) if p['id']<3800 and any(k in p['text'].lower() for k in ['reserved suppl','start shift','started the','refill','reconcil','end shift','non-housekeeping'])))
