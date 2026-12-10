from pathlib import Path
import re,base64,json,sys
out=Path('plans/261127-2210-source-output-audit');sys.path.insert(0,str(out/'.tools'))
from PIL import Image,ImageOps,ImageDraw
records=[];dest=out/'diagrams';dest.mkdir(exist_ok=True)
for prefix,name in [('sds','Report-4_Software Design Specification.docx.md'),('srs','Report-3_Software Requirement Specification.docx.md')]:
 s=(Path('C:/Users/maitu/Downloads')/name).read_text(encoding='utf-8-sig')
 for m in re.finditer(r'\[(image\d+)\]:\s*<data:image/([^;]+);base64,([^>]+)>',s):
  try:
   raw=base64.b64decode(m[3]);p=dest/(prefix+'-'+m[1]+'.'+m[2].replace('jpeg','jpg'));p.write_bytes(raw)
   im=Image.open(p);records.append({'doc':name,'image':m[1],'path':p.as_posix(),'size':im.size})
  except Exception as ex:print(type(ex).__name__)
print('images extracted',len(records))
for prefix in ['sds','srs']:
 rows=[r for r in records if Path(r['path']).name.startswith(prefix)]
 for batch in range(0,len(rows),12):
  subset=rows[batch:batch+12];sheet=Image.new('RGB',(1600,300*((len(subset)+3)//4)),'white');draw=ImageDraw.Draw(sheet)
  for j,r in enumerate(subset):
   im=Image.open(r['path']).convert('RGB');im.thumbnail((390,265));x=(j%4)*400;y=(j//4)*300;sheet.paste(im,(x,y+25));draw.text((x+4,y+4),r['image'],fill='black')
  sheet.save(dest/(prefix+'-contact-'+str(batch//12)+'.jpg'))
(out/'embedded-images.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')
