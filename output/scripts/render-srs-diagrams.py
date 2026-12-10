import sys, pathlib, textwrap, math, json, base64, re, hashlib, html
sys.path.insert(0,str(pathlib.Path('plans/261127-2210-source-output-audit/.tools').resolve()))
from PIL import Image,ImageDraw,ImageFont
root=pathlib.Path('docs/reconciled-output/srs-diagrams'); root.mkdir(exist_ok=True)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',22); titlefont=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',29)
def render(name,title,nodes,edges,height):
 im=Image.new('RGB',(1500,height),'white'); d=ImageDraw.Draw(im); svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="%s" viewBox="0 0 1500 %s"><rect width="100%%" height="100%%" fill="white"/>'%(height,height)]
 d.text((40,25),title,font=titlefont,fill='#173047');svg.append('<text x="40" y="52" font-family="Arial" font-size="29" fill="#173047">'+html.escape(title)+'</text>')
 for a,b,label in edges:
  x,y,w,h,t=nodes[a];X,Y,W,H,T=nodes[b];p=(x+w/2,y+h);q=(X+W/2,Y)
  if Y<y+h:p=(x+w,y+h/2);q=(X,Y+H/2)
  mid=(p[1]+q[1])/2; points=[p,(p[0],mid),(q[0],mid),q]
  if name=='bf02-maintenance-resolution' and a=='g': points=[(1450,545),(1475,545),(1475,1045),(750,1045),q]
  d.line(points,fill='#506579',width=3);d.polygon([(q[0],q[1]),(q[0]-7,q[1]-12),(q[0]+7,q[1]-12)],fill='#506579')
  svg.append('<polyline points="'+ ' '.join(f'{a},{b}' for a,b in points)+'" fill="none" stroke="#506579" stroke-width="3"/><path d="M %s %s l -7 -12 h 14 z" fill="#506579"/>'%q)
  if label:d.text((q[0]+12,mid-26),label,font=font,fill='#173047');svg.append(f'<text x="{q[0]+12}" y="{mid-5}" font-family="Arial" font-size="22">{html.escape(label)}</text>')
 for x,y,w,h,t in nodes.values():
  d.rounded_rectangle((x,y,x+w,y+h),12,fill='#f2f6fa',outline='#506579',width=2);svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="#f2f6fa" stroke="#506579" stroke-width="2"/>')
  lines=[]
  for part in t.split('\n'):
   line=''
   for word in part.split():
    candidate=(line+' '+word).strip()
    if d.textlength(candidate,font=font)>w-32 and line: lines.append(line);line=word
    else:line=candidate
   lines.append(line)
  assert len(lines)*29<h-15,(name,t)
  for i,line in enumerate(lines):d.text((x+16,y+13+i*29),line,font=font,fill='#173047');svg.append(f'<text x="{x+16}" y="{y+35+i*29}" font-family="Arial" font-size="22" fill="#173047">{html.escape(line)}</text>')
 svg.append('</svg>');(root/(name+'.svg')).write_text('\n'.join(svg),encoding='utf8');im.save(root/(name+'.png'))
render('bf03-supply-lifecycle','BF-03 | Material request, staff refill and scheduled return',{
 'a':(70,100,600,120,'SYSTEM: automatic scheduled shift activation\nAllocate the shift kit or record shortage (UC-139, UC-152).'),
 'b':(70,290,600,120,'HOUSEKEEPING STAFF: submit refill\nCurrent allocation, positive requested lines, one open request (UC-153).'),
 'c':(70,480,600,120,'STOREKEEPER: claim responsibility\nDirect queue; claim changes no stock. No supervisor approval.'),
 'd':(70,670,600,145,'STOREKEEPER: issue every requested line in full, or reject with reason. Insufficient stock: issue nothing. No partial refill.'),
 'g':(830,100,600,120,'GENERAL MATERIAL REQUEST (separate flow)\nCreate request and obtain independent Storekeeper approval (UC-091, UC-095).'),
 'h':(830,290,600,120,'STOREKEEPER: issue approved quantities\nGeneral request may be partially fulfilled; track its remainder (UC-097, UC-098).'),
 'i':(830,480,600,120,'GENERAL RETURN: refer to issued document\nIndependent approval and posted return remain in UC-082.'),
 'e':(70,900,1360,120,'HOUSEKEEPING STAFF: manual End Shift after work checks. SYSTEM: record ENDED, cancel unfinished refill, and record RETURN_SCHEDULED with dueAt = scheduledAt + 5 minutes. No immediate warehouse credit.'),
 'f':(70,1100,1360,145,'SYSTEM at or after dueAt: process canonical remainder, release holds without inventing consumption, apply reusable custody return, post return and close allocation atomically. Record RETURNED_CLOSED. Failed transaction remains pending for retry; no duplicate stock posting.')},[('a','b',''),('b','c',''),('c','d',''),('d','e',''),('e','f',''),('g','h',''),('h','i','')],1300)
render('bf02-maintenance-resolution','BF-02 | Room issue, maintenance outcome and independent inspection',{
'a':(370,95,760,110,'STAFF / RECEPTION / HK SUPERVISOR: report eligible room issue. SYSTEM creates issue and room block.'),
'b':(370,270,760,110,'HK SUPERVISOR validates report (UC-157). Reject: retain history, release this issue block, reevaluate readiness.'),
'c':(50,470,650,110,'BROKEN ASSET: MAINTENANCE SUPERVISOR coordinates repair and assigns MAINTENANCE STAFF.'),
'd':(50,650,650,110,'MAINTENANCE STAFF starts assigned work and submits required photos with success or unrepairable result (UC-058).'),
'e':(50,850,650,130,'SUCCESS: record outcome directly and request HK reinspection. No supervisor approval of successful completion. Block remains.'),
'f':(800,850,650,130,'FAILURE: preserve failed attempt and incident/block. Supervisor handles escalation; OPERATIONS MANAGER decides replacement; record replacement evidence.'),
'g':(800,470,650,150,'MISSING ITEM: HK SUPERVISOR requests remedy; STOREKEEPER issues room supplies. Asset replacement uses its separate approval/evidence flow. Remedy then awaits inspection.'),
'h':(370,1080,760,160,'HK SUPERVISOR independently reinspects remedy (UC-059 / UC-159). Fail: return for follow-up and keep history/block. Pass: close this issue, release only its block; Safety block requires OPERATIONS MANAGER.'),
'i':(370,1330,760,110,'SYSTEM reevaluates readiness only after all current cleaning, inspection and blocking conditions are satisfied. No automatic Ready at worker completion.')},[('a','b',''),('b','c','Approved broken'),('b','g','Approved missing'),('c','d',''),('d','e','Success'),('d','f','Failure'),('e','h',''),('f','h',''),('g','h',''),('h','i','')],1490)
p=pathlib.Path('docs/reconciled-output/Report-3_Software Requirement Specification.docx.md');s=p.read_text(encoding='utf8');ledger=pathlib.Path('plans/261128-0007-output-reconciliation/srs-changes.json');j=json.loads(ledger.read_text(encoding='utf8'))
for image,name,finding in [(4,'bf02-maintenance-resolution','WFC-D01/UI-D01'),(5,'bf03-supply-lifecycle','DIA-01')]:
 pattern=rf'^\[image{image}\]:.*$';before=re.search(pattern,s,re.M).group();data=(root/(name+'.png')).read_bytes();after=f'[image{image}]: <data:image/png;base64,'+base64.b64encode(data).decode()+ '>'
 s=re.sub(pattern,lambda m:after,s,flags=re.M)
 j['changes']=[c for c in j['changes'] if not (c['id']==finding and c.get('after','').startswith('srs-diagrams/'))]
 j['changes'].append({'id':finding,'before':f'image{image} SHA256 '+hashlib.sha256(before.encode()).hexdigest(),'after':f'srs-diagrams/{name}.png; PNG SHA256 '+hashlib.sha256(data).hexdigest(),'evidence':'WorkdayController; RequestWorkflowService.Actions; StaffSupplyService.Return; WorkService.MaintenanceOutcome; original diagrams inspected','validation':'Rendered with Pillow and matching SVG geometry; visual review pending'})
p.write_text(s,encoding='utf8');ledger.write_text(json.dumps(j,ensure_ascii=False,indent=2),encoding='utf8');print('Created two SVG + PNG artifacts; replaced image4 and image5 in-place.')
