from pathlib import Path
import sys, re, json, base64, hashlib
sys.path.insert(0, str(Path('plans/261127-2210-source-output-audit/.tools').resolve()))
P=Path('plans/261128-0007-output-reconciliation'); D=Path('docs/reconciled-output')
ns={}
primitives=(P/'sds-diagrams.py').read_text(encoding='utf-8').split("d=Drawing('Figure 1.")[0]
primitives=primitives.replace('max(340,min(1050,(xs[a]+xs[b])/2))','700')
exec(primitives,ns)
Drawing=ns['Drawing']; sequence=ns['sequence']
changes=[]

# Same diagram classes, reference IDs and captions; change only affected figures.
def flow(n,title,steps,footer):
    ns['O']=D/'srs-diagrams'
    d=Drawing(title,180+len(steps)*125)
    for i,t in enumerate(steps):
        y=90+i*125
        d.box(170,y,1060,90,t)
        if i: d.arrow(700,y-35,700,y)
    d.text(700,d.h-55,footer)
    d.save(n)
    for ext in ['svg','png']:
        (ns['O']/f'sds-image{n}.{ext}').replace(ns['O']/f'srs-image{n}.{ext}')

flow(3,'BF-01 | Room cleaning and independent inspection',[
    'RECEPTION: checkout makes room DIRTY. HOUSEKEEPING SUPERVISOR:\nselect eligible on-shift staff, check supplies and create / assign cleaning.',
    'SYSTEM: reserve the configured supplies for the room.\nShortage prevents assignment; no invented stock or duplicate reservation.',
    'ASSIGNED HOUSEKEEPING STAFF: accept / start CLEANING.\nSYSTEM consumes reserved supplies once in the same transaction as acceptance.',
    'Consumption validates custody, branch, configured norm and existing USE records.\nKeep valid historical consumption unchanged; REWORK does not invoke this CLEANING branch.',
    'STAFF: perform cleaning; report room issues when found.\nIssues follow their own confirmation / remedy process and may block readiness.',
    'STAFF: submit completion photos and complete.\nSYSTEM validates recorded consumption; does not post another USE at completion.',
    'HOUSEKEEPING SUPERVISOR: independent paper-checklist inspection.\nFAIL: rework / follow-up. PASS: reevaluate room readiness.',
    'SYSTEM: READY only when cleaning / inspection / active block rules permit.\nWorker completion alone does not make the room READY.'
], 'Source: WorkService.Act; StaffSupplyService.Completion; room readiness rules.')

def navigation(n,title,branches,footer):
    ns['O']=D/'srs-diagrams'
    d=Drawing(title,180+len(branches)*130)
    d.box(20,90,210,80,'Login /\nDashboard')
    for i,(menu,detail) in enumerate(branches):
        y=90+i*130
        d.box(320,y,350,90,menu); d.box(780,y,590,90,detail)
        d.arrow(230,130,280,130); d.arrow(280,130,280,y+45); d.arrow(280,y+45,320,y+45)
        d.arrow(670,y+45,780,y+45)
    d.text(700,d.h-55,footer); d.save(n)
    for ext in ['svg','png']:(ns['O']/f'sds-image{n}.{ext}').replace(ns['O']/f'srs-image{n}.{ext}')

navigation(22,'Figure 5.1.4 | Housekeeping Staff navigation',[
    ('My Cleaning / My History','Task: accept / start / hold / complete\nReport room issue; view prior work'),
    ('Own schedule / attendance','Automatic shift status; no Start Shift action\nExplicit End Shift when authorized'),
    ('Internal Requests','Create request / request detail'),
    ('Staff Supplies','Supply ledger / request refill'),
    ('Material Requests','Material request detail'),
    ('Notifications / Profile','View notifications / change password')
], 'Own attendance is permission-scoped; this figure does not grant staff access to #workday.')
navigation(23,'Figure 5.1.5 | Maintenance Supervisor navigation',[
    ('Maintenance Inbox','Room issue detail: coordinate / assign repair\nRepair detail: review outcome / view evidence'),
    ('Assets and Equipment','Asset detail / custody actions when authorized'),
    ('Repair History','Read repair results and prior attempts'),
    ('Internal Requests','Create request / request detail'),
    ('Own schedule / attendance','Automatic shift status; no Start Shift action\nExplicit End Shift when authorized'),
    ('Notifications / Profile','View notifications / change password')
], 'Assigned Maintenance Staff executes repairs and submits photos / outcomes (Figure 4.3.5).')

ns['O']=D/'sds-diagrams'
sequence(42,'Figure 42. Create staff refill request',['HK Staff / UI','Controller','RequestWorkflowService','SQL Server'],[
    (0,1,'Submit refill: AllocationId, Items, Reason, OperationKey'),
    (1,2,'CreateRefill: permission / branch / current allocation checks'),
    (2,3,'Atomic lock; retry; own active allocation and required reason\nWhole positive quantities; items in shift snapshot and eligible lifecycle'),
    (2,3,'Reject a conflicting open refill; persist requested quantities'),
    (2,3,'Create INTERNAL_REQUEST and refill workflow\nStatus = PENDING_STOREKEEPER; route STOREKEEPER'),
    (2,3,'Record CREATE_REFILL and commit; failure rolls back'),
    (2,0,'Return request detail: waiting for Storekeeper\nFull issue (Figure 46) or reject; no supervisor approval')
], 'New refill requests never enter PENDING_SUPERVISOR.')
sequence(44,'Figure 44. Approval and compatibility routing',['Authorized handler','Controller','RequestWorkflowService','SQL / documents'],[
    (0,1,'Approve existing approval-pending request with key / version'),
    (1,2,'Load visible workflow; lock; retry key and version check'),
    (2,3,'HandlerAuthority / queue / branch / independent approver checks'),
    (2,3,'Approval guard: PENDING_SUPERVISOR or PENDING_OPERATIONS_MANAGER\nGuard alone does not bypass HandlerAuthority'),
    (2,3,'Validate all approved lines: positive and <= requested quantity'),
    (2,3,'Replenishment: approve document -> PENDING_RECEIPT\nRoute Storekeeper; work IN_PROGRESS'),
    (2,3,'Existing refill compatibility branch only: -> PENDING_STOREKEEPER\nNew refills bypass approval (Figure 42); issue uses full request (Figure 46)'),
    (2,3,'Record action and commit; failed checks roll back'),
    (2,0,'Return refreshed workflow detail')
], 'Compatibility branch existence does not prove every historical status is reachable.')
sequence(46,'Figure 46. Issue staff refill in full',['Storekeeper','Controller','RequestWorkflowService','SQL / StaffSupplyService'],[
    (0,1,'Issue request with operation key / row version; quantities optional'),
    (1,2,'Lock / retry / visibility / version / handler authority'),
    (2,3,'Require refill + PENDING_STOREKEEPER + allocation'),
    (2,3,'Default quantities to RequestedQuantity for every line'),
    (2,3,'Require exact line count, distinct items, positive valid integers\nand Quantity == RequestedQuantity for every line'),
    (2,0,'Invalid line set / quantity: 400 APPROVED_LINES_MISMATCH\nNo stock or workflow change'),
    (2,3,'Valid branch: set ApprovedQuantity to requested quantity; Refill\nInsufficient stock / custody failure rolls back entire issue'),
    (2,3,'FULFILLED workflow; CLOSED work; record action; commit'),
    (2,0,'Return full issue result; never partially issue a staff refill')
], 'General material-request fulfillment is a separate workflow.')
sequence(50,'Figure 50. Start cleaning and consume once',['HK Staff / UI','WorkController','WorkService','SQL / StaffSupplyService'],[
    (0,1,'POST /api/v2/work/{id}/actions/start; operation key / version'),
    (1,2,'Act: atomic transaction; own active assignment and working shift'),
    (2,3,'Validate row version / allowed transition; failures roll back'),
    (2,3,'CLEANING only: ConsumeForAcceptance(workId, key)\nValidate custody / norm / existing reservation and USE records'),
    (2,3,'Post consumption exactly once; preserve valid historical consumption\nREWORK does not invoke this CLEANING-only branch'),
    (2,3,'Then set AcceptedAt when absent; transition to IN_PROGRESS'),
    (2,3,'Persist work / interval / START event and audit; commit together'),
    (2,0,'Return work detail; any consumption failure rolls back acceptance')
], 'The accept action also invokes CLEANING acceptance consumption; completion does not re-consume.')
sequence(51,'Figure 51. Complete cleaning without duplicate consumption',['HK Staff / UI','WorkController','WorkService','SQL / StaffSupplyService'],[
    (0,1,'POST /api/v2/work/{id}/actions/complete; key / version / evidence'),
    (1,2,'Act: atomic transaction; current assignment / shift / state / version'),
    (2,3,'Validate required completion photos / checklist rules'),
    (2,3,'CLEANING: ValidateForCompletion(workId)\nValidate existing accepted consumption; do not add another USE'),
    (2,0,'Missing / inconsistent consumption or other guard failure:\nrollback; return error; no duplicate stock posting'),
    (2,3,'Valid branch: close interval, save completion / audit\nMove into pending inspection under cleaning workflow'),
    (2,3,'Commit all changes together'),
    (2,0,'Return pending inspection; supervisor checks independently')
], 'Historical valid consumption remains immutable; a worker result does not imply room READY.')

specs=[('srs',3,'DIAG-R01','Move consumption from completion to acceptance'),('srs',22,'DIAG-R02','Remove manual shift start'),('srs',23,'DIAG-R02/DIAG-R03','Separate supervisor review from staff execution; automatic shifts'),('sds',42,'DIAG-R04','Direct PENDING_STOREKEEPER refill'),('sds',44,'DIAG-R06','Scope refill approval to compatibility branch'),('sds',46,'DIAG-R05','Exact requested lines and atomic full issue'),('sds',50,'DIAG-R01','Consumption at CLEANING acceptance/start'),('sds',51,'DIAG-R01','Completion validates prior consumption only')]
sources=['src/HotelOps.Api/Compact/Services/WorkService.cs','src/HotelOps.Api/Compact/Services/StaffSupplyService.Completion.cs','src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs','src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs','src/HotelOps.Api/Compact/Controllers/WorkdayController.cs','src/HotelOps.Api/Compact/Services/WorkService.MaintenanceReports.cs']
for prefix,n,finding,meaning in specs:
    report=next(D.glob('Report-'+('3' if prefix=='srs' else '4')+'_*.md'))
    text=report.read_text(encoding='utf-8'); pattern=rf'^\[image{n}\]:.*$'; old=re.search(pattern,(P/'originals'/report.name).read_text(encoding='utf-8'),re.M).group()
    asset=D/f'{prefix}-diagrams'/f'{prefix}-image{n}.png'; data=asset.read_bytes()
    new=f'[image{n}]: <data:image/png;base64,'+base64.b64encode(data).decode()+'>'
    report.write_text(re.sub(pattern,lambda m:new,text,flags=re.M),encoding='utf-8')
    changes.append(dict(id=finding,file=report.as_posix(),before={'image':n,'sha256':hashlib.sha256(base64.b64decode(old.split('base64,')[1].rstrip('>'))).hexdigest(),'meaning':'See independent-remaining-diagrams.json contradiction'},after={'image':n,'asset':asset.as_posix(),'sha256':hashlib.sha256(data).hexdigest(),'meaning':meaning},evidence=sources))
for prefix,num in [('srs',3),('sds',4)]:
    report=next(D.glob(f'Report-{num}_*.md')); text=report.read_text(encoding='utf-8')
    # Append within the existing Record of Changes table without altering prior entries.
    entry=re.search(r'^\| 28/11/2026 \| M \|.*$',text,re.M); assert entry
    row='| 28/11/2026 | M | Re-audit correction | DIAG-R01–06: corrected affected figures for consumption timing, automatic shifts, actor duties and refill routing. Original figure IDs retained; see reconciliation change log. |'
    assert len(entry.group().split('|'))==len(row.split('|'))
    if row not in text:
        pos=entry.end(); text=text[:pos]+'\n'+row+text[pos:]
    report.write_text(text,encoding='utf-8')
    changes.append(dict(id='DIAG-ROC',file=report.as_posix(),before='Existing Record of Changes retained',after=row,evidence=sources))
(P/'remaining-diagram-corrections.json').write_text(json.dumps({'changes':changes},ensure_ascii=False,indent=2),encoding='utf-8')
print('Updated 8 diagrams and two Record of Changes entries; no source edits.')
