from pathlib import Path
import re,json,base64,math,html
from PIL import Image,ImageDraw,ImageFont
R=Path('F:/Hotelops2');P=R/'plans/261128-0007-output-reconciliation';D=R/'docs/reconciled-output';N='Report-4_Software Design Specification.docx.md';O=D/'sds-diagrams';O.mkdir(exist_ok=True)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18);bold=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',23)
class Drawing:
 def __init__(self,title,h):
  self.h=h;self.im=Image.new('RGB',(1400,h),'white');self.d=ImageDraw.Draw(self.im);self.svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="{h}" viewBox="0 0 1400 {h}"><rect width="1400" height="{h}" fill="white"/>'];self.text(700,25,title,True)
 def text(self,x,y,t,b=False):
  for j,v in enumerate(t.split('\n')):
   yy=y+j*26;self.d.text((x,yy),v,font=bold if b else font,fill='#111827',anchor='mt');self.svg.append(f'<text x="{x}" y="{yy+19}" text-anchor="middle" font-family="Arial,sans-serif" font-size="{23 if b else 18}">{html.escape(v)}</text>')
 def box(self,x,y,w,h,t):
  self.d.rounded_rectangle((x,y,x+w,y+h),8,fill='#eff6ff',outline='#9ca3af',width=2);self.svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#eff6ff" stroke="#9ca3af"/>');self.text(x+w/2,y+12,t)
 def arrow(self,x,y,xx,yy):
  self.d.line((x,y,xx,yy),fill='#2563eb',width=2);a=math.atan2(yy-y,xx-x);pts=[(xx,yy),(xx-12*math.cos(a-.5),yy-12*math.sin(a-.5)),(xx-12*math.cos(a+.5),yy-12*math.sin(a+.5))];self.d.polygon(pts,fill='#2563eb');self.svg.append(f'<line x1="{x}" y1="{y}" x2="{xx}" y2="{yy}" stroke="#2563eb" stroke-width="2"/><polygon points="'+' '.join(f'{u},{v}' for u,v in pts)+'" fill="#2563eb"/>')
 def save(self,n):
  self.im.save(O/f'sds-image{n}.png');(O/f'sds-image{n}.svg').write_text(''.join(self.svg)+'</svg>',encoding='utf-8')
def sequence(n,title,actors,steps,footer):
 d=Drawing(title,240+len(steps)*90);xs=[150+i*1100/(len(actors)-1) for i in range(len(actors))]
 for x,a in zip(xs,actors):
  d.box(x-135,85,270,65,a)
  for y in range(155,d.h-60,14):
   d.d.line((x,y,x,y+7),fill='#9ca3af');d.svg.append(f'<line x1="{x}" y1="{y}" x2="{x}" y2="{y+7}" stroke="#9ca3af"/>')
 for i,(a,b,t) in enumerate(steps):
  y=210+i*90;d.arrow(xs[a],y,xs[b],y);d.text(max(340,min(1050,(xs[a]+xs[b])/2)),y-51,t)
 d.text(700,d.h-45,footer);d.save(n)
d=Drawing('Figure 1. Compact runtime architecture',900)
for z in [(420,80,560,75,'React SPA / frontend/src/compact\nNginx static hosting and /api proxy'),(420,220,560,75,'Program.cs -> CompactHost\nOpaque Bearer sessions; /api/v2'),(60,365,560,95,'Compact.Controllers + Contracts\nCompact.Security / Access\nCompact.Services / business transactions'),(760,350,580,125,'Hosted services\nOperationsWorker / ShiftExpiryWorker (30 s)\nInvitationDeliveryWorker (10 s)\nSQL outbox and application locks'),(420,560,560,75,'Compact.Data / HotelOpsCompactDbContext\nCompact.Entities / EF Core 10'),(30,740,440,105,'SQL Server / SchemaGate contract\n57 tables, 234 FK, 116 CHECK, 38 triggers\n6 mapped views; live DB unverified'),(505,740,360,105,'Evidence storage\nLocal attachment files\nMetadata / hashes in SQL'),(900,740,470,105,'SMTP\nEmail: setup / recovery links\nPasswordResetEmail: admin reset')]:d.box(*z)
for z in [(700,155,700,220),(540,295,340,365),(860,295,1050,350),(340,460,590,560),(1050,475,810,560),(590,635,250,740),(80,460,80,690),(80,690,685,690),(685,690,685,740),(1050,475,1135,740)]:d.arrow(*z)
d.save(2)
d=Drawing('Figure 2. Active Compact package dependencies',850)
for z in [(390,80,620,75,'HotelOps.Api / Program.cs -> CompactHost\nOnly Compact.Controllers registered'),(40,240,570,85,'HotelOps.Api.Compact.Controllers\nHTTP /api/v2; bind contracts; call services'),(790,240,570,85,'HotelOps.Api.Compact.Security\nSessionAuthentication / Access / shift checks'),(40,430,570,85,'HotelOps.Api.Compact.Contracts\nRequest records / response DTOs'),(790,430,570,105,'HotelOps.Api.Compact.Services\nBusiness rules / audit / transactions\nThree hosted workers'),(40,640,570,85,'HotelOps.Api.Compact.Infrastructure\nAtomic / Audit / Output / SchemaGate'),(790,640,570,85,'HotelOps.Api.Compact.Data + Entities\nHotelOpsCompactDbContext -> SQL Server')]:d.box(*z)
for z in [(550,155,325,240),(850,155,1075,240),(610,280,790,280),(325,325,325,430),(610,300,790,460),(1075,535,1075,640),(790,490,610,680)]:d.arrow(*z)
d.text(700,780,'Legacy Controllers / cookie / CSRF packages are not registered by the active host.');d.save(3)
sequence(55,'Figure 55. Room equipment repair: assigned worker result',['Supervisor / staff','WorkController','WorkService','SQL / evidence'],[(0,1,'Supervisor: create-repair\nPOST /api/v2/work/room-issues/{id}/create-repair'),(1,2,'Create / assign repair; enforce branch and role'),(2,3,'Persist work, assignment and workflow events'),(0,1,'Maintenance Staff: upload own execution photos;\nPOST /api/v2/work/{id}/actions/complete or unrepairable'),(1,2,'Current accepted assignment; IN_PROGRESS; version / key'),(2,3,'Validate photos bound to work / assignment / execution;\nverify files and replacement settlement'),(2,3,'Success: COMPLETED/PASS; incident RESOLVED;\nPENDING_REINSPECTION -> HK supervisor'),(2,3,'Alternative unrepairable: COMPLETED/FAIL; asset FAULTY;\nnotify maintenance supervisor; incident / blocks remain'),(2,0,'Result returned; Housekeeping independently inspects readiness')],'Broken-equipment report-remedy is rejected with MAINTENANCE_STAFF_RESULT_REQUIRED (403).')
d=Drawing('Figure 65. Workday classes and automatic synchronization',800)
for z in [(60,90,560,105,'WorkdayController -> WorkdayService\nAssign / AssignBatch / End / Cancel / reads\nNo manual Start endpoint'),(780,90,560,105,'ShiftExpiryWorker + ShiftCommandFilter\nPeriodic / request synchronization'),(410,310,580,110,'ShiftExpiryService\nSynchronize / CloseExpired / TryStart\nTimezone / eligibility / custody guards'),(60,560,560,105,'HotelOpsCompactDbContext\nWorkdayAssignment / WorkdayShift\nUser / Membership / Role / AuditLog'),(780,560,560,105,'StaffSupplyService\nAllocateAutomatic / CloseEndedAllocations\nRecoverAcceptedConsumption')]:d.box(*z)
for z in [(340,195,560,310),(1060,195,840,310),(560,420,340,560),(840,420,1060,560)]:d.arrow(*z)
d.text(700,720,'PLANNED -> WORKING: system AUTO_START; End/Cancel remain explicit commands.');d.save(65)
sequence(67,'Figure 67. Automatic shift start',['Worker / request','ShiftExpiryService','SQL Server','StaffSupplyService'],[(0,1,'Synchronize(ct) before operational transaction'),(1,2,'Serializable transaction; close expired assignments first;\nWorkday lock then staff-supply lock'),(1,2,'Read eligible PLANNED: active user / branch / shift / department;\nvalid employment, branch access, role + ATTENDANCE_RECORD'),(1,2,'Check local start <= now < end; no WORKING shift;\nno open allocation / pending missing custody'),(1,2,'Set WORKING; StartedAt = now (never backdated);\nAUTO_START audit with ActorUserId = null'),(1,3,'AllocateAutomatic; recover consumption / route pending refills'),(1,2,'Save and commit; failure rolls back')],'No POST /workday/assignments/{id}/start; ineligible assignments remain unstarted.')
sequence(69,'Figure 69. Shift synchronization and role-aware expiry',['ShiftExpiryWorker','ShiftExpiryService','SQL / supplies'],[(0,1,'Every 30 s if Compact:AutoEndShiftsEnabled; Synchronize(ct)'),(1,2,'CloseExpired: transaction + Workday / staff-supply locks'),(1,2,'Expired WORKING HK_STAFF: retain attendance;\nnotify unfinished work once; explicit end required'),(1,2,'Other expired WORKING: ENDED + AUTO_END;\nnever-started PLANNED: CANCELLED after one-hour grace'),(1,2,'Close ended allocations; recover accepted consumption'),(1,2,'Start eligible planned shifts (Figure 67); allocate supplies; commit'),(1,0,'Return count; on failure rollback, log and retry on later tick')],'Expiry never fabricates a start or silently ends HK attendance.')
print('Generated six PNG and six SVG diagrams with Pillow fallback; rsvg-convert unavailable.')
