import sys,json
from pathlib import Path
BASE=Path(__file__).resolve().parent
sys.path.insert(0,str(BASE/'python-deps'))
import fitz
from PIL import Image,ImageDraw
pdf=fitz.open('docs/srs-revised/HotelOps-SRS-Revised-2026-11-27.pdf')
terms=['2.3 Material Request','4.5 UC-031','UC-153 Request','UC-154 Return','UC-171 Reconcile','GBR-172','GBR-189']
found={t:[] for t in terms};errors=[]
for i,p in enumerate(pdf):
 text=p.get_text()
 for t in terms:
  if t in text:found[t].append(i+1)
 for t in ['Error! Reference source not found','Error! Bookmark not defined']:
  if t in text:errors.append((i+1,t))
selected={0,1,2}
for pages in found.values():
 if pages:selected.add(pages[-1]-1)
 if len(pages)>1:selected.add(pages[1]-1)
selected=sorted(selected)
out=BASE/'rendered';out.mkdir(exist_ok=True)
thumb=Image.new('RGB',(1200,((len(selected)+2)//3)*590),'#cccccc');draw=ImageDraw.Draw(thumb)
for index,i in enumerate(selected):
 pix=pdf[i].get_pixmap(matrix=fitz.Matrix(1.35,1.35))
 pix.save(str(out/f'page-{i+1}.png'))
 im=Image.open(out/f'page-{i+1}.png');im.thumbnail((390,555))
 x=index%3*400;y=index//3*590
 thumb.paste(im,(x,y+25));draw.text((x+8,y+6),f'Page {i+1}',fill='black')
thumb.save(out/'contact.png')
report={'pages':len(pdf),'matches':found,'reference_errors':errors,'rendered_pages':[i+1 for i in selected]}
(BASE/'pdf-validation.json').write_text(json.dumps(report,indent=2),'utf8')
print(json.dumps(report,indent=2))
assert not errors
