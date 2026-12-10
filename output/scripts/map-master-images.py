from pathlib import Path
import sys,json,zipfile,re,base64,io,hashlib
sys.path.insert(0,str(Path(__file__).parent/'.deps'))
from PIL import Image,ImageChops,ImageStat
P=Path('plans/261128-0007-output-reconciliation');O=Path('output');result={}
def thumb(data):
 im=Image.open(io.BytesIO(data)).convert('RGB');return im.size,im.resize((64,64))
for f in (O/'backup').glob('*.docx'):
 if '(1)' in f.name:continue
 md=P/'originals'/(f.name+'.md')
 if not md.exists():continue
 z=zipfile.ZipFile(f);media={}
 for n in z.namelist():
  if n.startswith('word/media/'):
   try:media[n]=thumb(z.read(n))
   except Exception:pass
 rows=[]
 for num,enc in re.findall(r'^\[(image\d+)\]:\s*<?data:image/[^;]+;base64,([^>\r\n]+)>?',md.read_text(encoding='utf8'),re.M):
  size,im=thumb(base64.b64decode(enc));scores=[]
  for n,(s,t) in media.items():
   score=sum(ImageStat.Stat(ImageChops.difference(im,t)).mean)/3
   scores.append((score,n,s))
  scores.sort();r={'id':num,'md_size':size,'media':scores[0][1],'score':scores[0][0],'master_size':scores[0][2],'runner_up':scores[1][0] if len(scores)>1 else None};rows.append(r)
 result[f.name]=rows
 print(f.name,'images',len(rows),'worst',max(x['score'] for x in rows),'unique',len(set(x['media'] for x in rows)))
 print([x for x in rows if x['score']>2])
(O/'audit/master-image-map.json').write_text(json.dumps(result,indent=2),encoding='utf8')
