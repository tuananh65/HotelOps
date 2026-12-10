from pathlib import Path
import re,json,base64,hashlib,xml.etree.ElementTree as ET
R=Path('F:/Hotelops2');P=R/'plans/261128-0007-output-reconciliation';D=R/'docs/reconciled-output'
ns={};exec((P/'sds-diagrams.py').read_text(encoding='utf-8').split("d=Drawing('Figure 1.")[0],ns)
Drawing=ns['Drawing'];sequence=ns['sequence'];changes=[]
srs=next(D.glob('Report-3*'));sds=next(D.glob('Report-4*'));before={srs:srs.read_text(encoding='utf-8'),sds:sds.read_text(encoding='utf-8')};texts=before.copy()
# Support reruns against this exact re-audit output without touching unrelated content.
if '### Current V2 field and constraint supplement' in texts[sds]:
 texts[sds]=re.sub(r'### Current V2 field and constraint supplement.*?(?=\*\*\*Inter-module foreign keys)', '',texts[sds],flags=re.S)
 texts[sds]=re.sub(r'\n\nManual end validates the own WORKING assignment.*?HK_STAFF requires explicit end\.', '',texts[sds],flags=re.S)
 texts[srs]=texts[srs].replace('Secure initial access through expiring temporary credentials or a single-use emailed invitation','Secure first login without email integration').replace('Prevent account enumeration and token replay while enabling time-limited email recovery','No public reset token in V1')
 for uc,label,old in [('139','Preconditions','| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |'),('152','Preconditions','| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The shift has just been started. |  |  |'),('165','Primary Actors','| Primary Actors | Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Reception, Storekeeper | Secondary Actors | N/A |')]:
  a=texts[srs].index('| UC ID and Name | UC-'+uc);b=texts[srs].find('\n### ',a);block=texts[srs][a:b];current=next(l for l in block.splitlines() if l.startswith('| '+label+' |'));texts[srs]=texts[srs][:a]+block.replace(current,old)+texts[srs][b:]
 for p,n in [(srs,14),(sds,68)]:
  current=next(l for l in texts[p].splitlines() if l.startswith(f'[image{n}]:'));original=base64.b64encode((P/f'original-image{n}.png').read_bytes()).decode();texts[p]=texts[p].replace(current,f'[image{n}]: <data:image/png;base64,{original}>')
 before=texts.copy()
def replace(p,old,new,id,evidence):
 assert texts[p].count(old)==1,(id,texts[p].count(old));texts[p]=texts[p].replace(old,new);changes.append(dict(id=id,file=p.relative_to(R).as_posix(),before=old,after=new,evidence=evidence))
def row(p,uc,label,new,id,evidence):
 start=texts[p].index('| UC ID and Name | UC-'+uc);end=texts[p].find('\n### ',start);section=texts[p][start:end];old=next(l for l in section.splitlines() if l.startswith('| '+label+' |'));replace(p,section,section.replace(old,new),id,evidence)
replace(srs,'Secure first login without email integration','Secure initial access through expiring temporary credentials or a single-use emailed invitation','REVIEW-02a',['src/HotelOps.Api/Compact/Services/AccountInvitationService.cs'])
replace(srs,'No public reset token in V1','Prevent account enumeration and token replay while enabling time-limited email recovery','REVIEW-02b',['src/HotelOps.Api/Compact/Services/AccountInvitationService.cs'])
row(srs,'139','Preconditions','| Preconditions | **PRE-01 (system activation):** An eligible PLANNED assignment is within its branch-local start/end window; account, branch, department, shift and role are active; current branch access, employment and role membership grant ATTENDANCE_RECORD. No other WORKING assignment, open supply allocation or pending missing custody may exist. No employee login session is required for worker synchronization. **PRE-02 (user interactions):** Viewing or manually ending a shift requires an authenticated user with applicable permission and own-shift scope (GBR-001, GBR-002). |  |  |','REVIEW-03a',['src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs','src/HotelOps.Api/Compact/Services/WorkdayService.cs'])
row(srs,'152','Preconditions','| Preconditions | PRE-01: System has automatically activated an eligible HK_STAFF assignment under UC-139; the allocation runs within the same transaction using persisted assignment authorization. PRE-02: No allocation for this assignment, other open allocation or pending missing custody exists. An employee login session is not required; login and permissions apply to subsequent user interactions (GBR-001, GBR-002). |  |  |','REVIEW-03b',['src/HotelOps.Api/Compact/Services/StaffSupplyService.cs','src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs'])
row(srs,'165','Primary Actors','| Primary Actors | Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Maintenance Staff, Reception, Storekeeper | Secondary Actors | N/A |','REVIEW-05',['src/HotelOps.Api/Compact/Services/WorkdayService.Summary.cs','scripts/database/compact-v2/v2-recover-maintenance.sql'])
# Reuse the existing matched SVG/Pillow drawing primitives; no unrelated diagrams regenerate.
ns['O']=D/'srs-diagrams';ns['O'].mkdir(exist_ok=True)
d=Drawing('Maintenance roles - supervision and assigned execution',1320)
def line(x,y,xx,yy):
 d.d.line((x,y,xx,yy),fill='#6b7280',width=2);d.svg.append(f'<line x1="{x}" y1="{y}" x2="{xx}" y2="{yy}" stroke="#6b7280" stroke-width="2"/>')
def actor(x,y,label):
 d.d.ellipse((x-14,y,x+14,y+28),outline='#111827',width=2);d.svg.append(f'<circle cx="{x}" cy="{y+14}" r="14" fill="none" stroke="#111827"/>')
 for coords in [(x,y+28,x,y+65),(x-25,y+43,x+25,y+43),(x,y+65,x-25,y+95),(x,y+65,x+25,y+95)]:line(*coords)
 d.text(x,y-65,label)
def usecase(y,label,xactor,yactor):
 d.d.ellipse((370,y,1030,y+76),fill='#eff6ff',outline='#9ca3af',width=2);d.svg.append(f'<ellipse cx="700" cy="{y+38}" rx="330" ry="38" fill="#eff6ff" stroke="#9ca3af"/>');d.text(700,y+16,label);line(xactor,yactor,370 if xactor<700 else 1030,y+38)
d.d.rectangle((340,75,1060,1200),outline='#9ca3af',width=2);d.svg.append('<rect x="340" y="75" width="720" height="1125" fill="none" stroke="#9ca3af"/>')
actor(160,300,'Maintenance\nSupervisor');actor(1230,990,'Maintenance\nStaff')
for i,t in enumerate(['View Room Directory / Incident Dashboard','Manage Incidents: triage and escalate','Manage Maintenance Tasks / Assign Work','Manage Preventive Maintenance / Schedules','View Assets and Equipment / History','Manage Internal Requests / Repeat Queue','Manage Own Attendance / Shift Handover']):usecase(105+i*115,t,160,365)
usecase(940,'Execute Assigned Maintenance Work\n(including scheduled work)',1230,1055)
usecase(1080,'Submit Result and Execution Photos\nPASS repair or unrepairable FAIL',1230,1055)
d.text(700,1220,'PASS: system resolves linked incident; Housekeeping independently reinspects readiness.\nFAIL: attempt completes; incident / room blocks remain; supervisor is notified.\nAssociations show actor responsibility; grants and scope are checked at runtime.');d.save(14)
# Drawing.save uses sds prefix; rename only new files.
for ext in ('png','svg'):(D/'srs-diagrams'/('sds-image14.'+ext)).replace(D/'srs-diagrams'/('srs-image14.'+ext))
ns['O']=D/'sds-diagrams'
sequence(68,'Figure 68. Manual end and delayed automatic supply return',['Employee / worker','Workday / expiry','StaffSupplyService','SQL Server'],[(0,1,'Employee: POST /api/v2/workday/assignments/{id}/end'),(1,3,'Atomic transaction; Workday -> StaffSupplies locks;\nown attendance permission, operation key, version, WORKING'),(1,2,'End: check HK open-work blockers;\nblocker -> reject and roll back; no attendance end'),(2,3,'If allocation exists: cancel unfinished refills;\nRETURN_SCHEDULED with dueAt = now + 5 minutes'),(1,3,'Set attendance ENDED, EndedAt = now; END event / audit;\ncommit scheduling and attendance together; return response'),(0,1,'Later: worker or request synchronization calls CloseExpired;\nHK_STAFF is never automatically ended at scheduled expiry'),(1,2,'CloseEndedAllocations for ENDED attendance;\nif not scheduled: schedule now and defer'),(2,3,'Before RETURN_SCHEDULED + 5 minutes: no return;\nat/after deadline: cancel unfinished refills, release holds'),(2,3,'Post canonical consumable remainder RETURN + ledger;\nsettle reusable custody under its lifecycle rules'),(2,3,'Set allocation CLOSED; audit RETURNED_CLOSED;\ncommit atomically, or rollback and retry later')],'Other roles may AUTO_END at expiry; ENDED attendance and CLOSED supplies are distinct.')
for p,n,folder,prefix,id,evidence in [(srs,14,'srs-diagrams','srs','REVIEW-01',['src/HotelOps.Api/Compact/Services/WorkService.MaintenanceOutcome.cs','src/HotelOps.Api/Compact/Services/WorkService.RoomIssueActions.cs']),(sds,68,'sds-diagrams','sds','REVIEW-04',['src/HotelOps.Api/Compact/Services/WorkdayService.cs','src/HotelOps.Api/Compact/Services/StaffSupplyService.cs','src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs','src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs'])]:
 old=next(l for l in texts[p].splitlines() if l.startswith(f'[image{n}]:'));asset=D/folder/f'{prefix}-image{n}.png';new=f'[image{n}]: <data:image/png;base64,{base64.b64encode(asset.read_bytes()).decode()}>'
 assert texts[p].count(old)==1;texts[p]=texts[p].replace(old,new);changes.append(dict(id=id,file=p.relative_to(R).as_posix(),before={'image':n,'sha256':hashlib.sha256(base64.b64decode(old.split('base64,')[1].rstrip('>'))).hexdigest(),'meaning':'Supervisor execution/resolution edges' if n==14 else 'Small historical end sequence; timing not certified'},after={'image':n,'asset':asset.relative_to(R).as_posix(),'sha256':hashlib.sha256(asset.read_bytes()).hexdigest(),'meaning':'Separate supervisory and assigned staff responsibilities' if n==14 else 'Explicit scheduling, five-minute deferral, worker return and atomic closure'},evidence=evidence))
needle='***Figure 68\\. Sequence diagram \\- WorkdayController.Action() \\- end : POST /api/v2/workday/assignments/{id}/end***'
replace(sds,needle,needle+'\n\nManual end validates the own WORKING assignment and blockers, schedules RETURN_SCHEDULED when an allocation exists, then records ENDED attendance and END audit in one transaction. No warehouse return posts at that point. A later synchronization closes the allocation only at or after RETURN_SCHEDULED.OccurredAt plus five minutes; an unscheduled ended allocation is first scheduled and deferred. It releases residual holds without inventing consumption, posts the remaining consumables, applies reusable-custody rules and records RETURNED_CLOSED. Failure rolls back that transaction. Figure 69 covers automatic attendance expiry; HK_STAFF requires explicit end.','REVIEW-04-prose',['src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs','src/HotelOps.Api/Compact/Services/WorkdayService.cs'])
# Supplement the existing database section, preserving all historical table numbering.
access=(R/'docs/sds/database-access.md').read_text(encoding='utf-8');life=(R/'docs/sds/database-lifecycle.md').read_text(encoding='utf-8')
chunks=[access[access.index('## 5.3.8 `account_invitations`'):].split('<!-- Record')[0].strip()]+[x.strip() for x in re.split(r'(?=^## 5\.7\.\d+ `)',life,flags=re.M)[1:]]
parts=[];fields={}
for chunk in chunks:
 chunk=chunk.split('<!-- Record')[0].strip();table=re.search(r'^## [^`]+`([^`]+)`',chunk).group(1)
 fields[table]=re.findall(r'^\| `([a-z][a-z0-9_]*)` \|',chunk,re.M)
 chunk=re.sub(r'^## [^`]+`([^`]+)`',r'#### V2 supplement: `\1`',chunk,flags=re.M)
 chunk=re.sub(r'^### [\d.]+ (.+)$',r'##### \1',chunk,flags=re.M)
 chunk=chunk.replace('(../SDS_HotelOps.md)','(../SDS_HotelOps.md)')
 parts.append(chunk)
intro='### Current V2 field and constraint supplement\n\nThe following eight table dictionaries extend the existing database section without renumbering its historical entries. Fields, SQL types, nullability, declared keys/defaults, foreign keys, indexes and CHECK declarations are reproduced from the source-backed [access dictionary](../sds/database-access.md) and [lifecycle dictionary](../sds/database-lifecycle.md). The [complete database dictionary and method](../sds/database.md) and [table index](../sds/database-index.md) cover the remaining current tables and their additions. DDL constraints are an ordered declaration ledger, not a verified final live catalog; DROP/replacement and conditional SQL must be interpreted in script order. No live database or complete current V2 ERD is certified here.\n\n'
needle='***Inter-module foreign keys (historical 49-table snapshot; not the V2 count)***'
replace(sds,needle,intro+'\n\n'.join(parts)+'\n\n'+needle,'PL-D01-fields',['docs/sds/database-access.md','docs/sds/database-lifecycle.md','docs/sds/database.md','scripts/database/compact-v2/v2-invitations.sql','scripts/database/compact-v2/v2-inventory-batches.sql','scripts/database/compact-v2/v2-reusable-inventory.sql','src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Invitations.cs','src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.InventoryLifecycle.cs','src/HotelOps.Api/Compact/Data/HotelOpsCompactDbContext.Reusable.cs'])
# Verify dictionary field names against CREATE blocks, including the composite-key tables.
sql='\n'.join((R/'scripts/database/compact-v2'/name).read_text(encoding='utf-8') for name in ['v2-invitations.sql','v2-inventory-batches.sql','v2-reusable-inventory.sql'])
for table,cols in fields.items():
 m=re.search(r'CREATE TABLE dbo\.'+table+r'\s*\(',sql,re.I);assert m,table
 tail=sql[m.end():];depth=1;end=0
 for i,c in enumerate(tail):
  if c=='(':depth+=1
  elif c==')':depth-=1
  if depth==0:end=i;break
 body=tail[:end]
 for col in cols:assert re.search(r'\b'+col+r'\s+(?:bigint|int|varchar|nvarchar|varbinary|datetime2|date|decimal|rowversion|uniqueidentifier|bit)\b',body,re.I),(table,col)
 assert cols,(table,'no fields')
for p,t in texts.items():
 assert re.findall(r'\{#[^}]+\}',before[p])==re.findall(r'\{#[^}]+\}',t)
 assert set(re.findall(r'UC-\d+',before[p]))==set(re.findall(r'UC-\d+',t))
 assert set(re.findall(r'GBR-\d+',before[p]))==set(re.findall(r'GBR-\d+',t))
 assert re.findall(r'\*\*\*Figure \d+\\\.',before[p])==re.findall(r'\*\*\*Figure \d+\\\.',t)
 assert '\ufffd' not in t
 p.write_text(t,encoding='utf-8')
for change in changes:
 for source in change['evidence']:assert (R/source).is_file(),source
for folder,prefix,n in [('srs-diagrams','srs',14),('sds-diagrams','sds',68)]:ET.parse(D/folder/f'{prefix}-image{n}.svg')
report={'baseline':'5495c8503497d70d4d0e9b7282581468d783dbea','status':'VERIFIED_DOCUMENT_CORRECTIONS','changes':changes,'table_fields':fields,'validation':{'anchors_ids_figures_preserved':True,'ddl_field_names_verified':True,'svg_xml_parse':True},'limits':['Live SQL/API/SMTP not executed','Historical ERD not a full V2 ERD','Word export and pagination not checked','PL-S02 and BUS-I02 remain OPEN_SOURCE; BUS-I01 remains UNVERIFIED']}
(P/'reaudit-corrections.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'changes':len(changes),'tables':{k:len(v) for k,v in fields.items()}},indent=2))
