exec(open('plans/261128-0007-output-reconciliation/sds-diagrams.py',encoding='utf-8-sig').read().split("d=Drawing('Figure 1.")[0])
s=(P/'originals'/N).read_text(encoding='utf-8-sig');original=s;changes=[]
def change(old,new,id,evidence):
 global s
 assert old in s,old[:90]
 s=s.replace(old,new);changes.append(dict(finding=id,before=old,after=new,evidence=evidence,status='RESOLVED_IN_SDS'))
def line(prefix,new,id,evidence):change(next(v for v in s.splitlines() if v.startswith(prefix)),new,id,evidence)
for n in [2,3,55,65,67,69]:
 prefix=f'[image{n}]: ';old=next(v for v in s.splitlines() if v.startswith(prefix));new=prefix+'<data:image/png;base64,'+base64.b64encode((O/f'sds-image{n}.png').read_bytes()).decode()+'>';s=s.replace(old,new)
 changes.append(dict(finding={2:'PL-D01/PL-D03',3:'PL-D02',55:'WFC-D01/UI-D01',65:'BUS-D03/FE-D01',67:'BUS-D03/FE-D01',69:'BUS-D03/FE-D01'}[n],before=f'Original image{n}',after=f'Replacement embedded image{n}, matching PNG/SVG in sds-diagrams',evidence='CompactHost.cs; ShiftExpiryService.cs; WorkService.MaintenanceOutcome.cs; WorkService.MaintenanceReports.cs',status='RESOLVED_IN_SDS'))
s=s.replace('|  |  |  |  |','| 28/11/2026 | M |  | Reconcile Compact host, V2 schema contract, three workers, token recovery, Maintenance Staff results and automatic shifts; replace Figures 1, 2, 55, 65, 67 and 69. Preserve existing IDs and other images. Live database/email unverified. |',1)
change('Two hosted services run scheduled work. Evidence files are stored on the local file system, and temporary passwords are sent through an SMTP server.','Three hosted services run scheduled work. Evidence files are stored on the local file system. SMTP delivers single-use setup/recovery links through the invitation outbox; the separate administrative reset path retains temporary-password email.','PL-D03','CompactHost.cs; InvitationDeliveryWorker.cs; InvitationEmail.cs')
line('| 02 | Controllers |','| 02 | Controllers | Only HotelOps.Api.Compact.Controllers are exposed under /api/v2. Controllers bind request contracts and invoke services; CompactHost excludes legacy controllers outside that namespace. |','PL-D02','CompactHost.cs')
line('| 05 | Background workers |','| 05 | Background workers | OperationsWorker (30 seconds: recurring work, overdue and stock alerts), ShiftExpiryWorker (30 seconds: synchronization, automatic start and role-aware expiry), InvitationDeliveryWorker (10 seconds: leased setup/recovery email outbox delivery). |','PL-D03','CompactHost.cs; ShiftExpiryService.cs; InvitationDeliveryWorker.cs')
line('| 08 | Data access |','| 08 | Data access | HotelOpsCompactDbContext (EF Core 10, SQL Server) maps the V2 source contract of 57 tables and 6 views. Database First; no EF migrations. SchemaGate compiles empty queries for mapped scalar columns before startup. |','PL-D01','SchemaGate.cs; DATABASE_SCHEMA_DELTA.md')
line('| 01 | SQL Server 2022 |','| 01 | SQL Server 2022 | Current source contract: schema property 3.0.0 plus 57 tables, 234 foreign keys, 116 CHECK constraints, 38 table triggers and 6 mapped views. FK/CHECK constraints must be enabled and trusted; triggers enabled. The earlier 49-table / 205-FK / 97-CHECK snapshot also used 3.0.0, so that string alone is insufficient. Live database counts are UNVERIFIED in this reconciliation. ConnectionStrings:HotelOpsDb comes from User Secrets or environment. |','PL-D01','SchemaGate.cs:14-23; DATABASE_SCHEMA_DELTA.md')
line('| 04 | SMTP server |','| 04 | SMTP server | Email configuration serves invitation/setup and username-only recovery links via InvitationDeliveryWorker; PasswordResetEmail separately serves the existing administrative temporary-password reset. Email settings include SMTP, PublicBaseUrl, TLS/live-delivery guards and DataProtectionKeysPath for protected pending tokens. |','PL-D03','InvitationEmail.cs; AccountInvitationService.cs; CompactHost.cs')
start=s.index('| 01 | HotelOps.Api.Controllers |');end=s.index('\n\n## **3\\. Database Design**',start)
change(s[start:end],'''| 01 | HotelOps.Api.Compact | CompactHost composes the active application and registers only Compact controllers; Program.cs starts it. |
| 02 | HotelOps.Api.Compact.Controllers | HTTP endpoints under /api/v2; request binding, authorization and service calls. Includes invitations, workday, work, rooms, inventory and documents. |
| 03 | HotelOps.Api.Compact.Security | SessionAuthentication validates opaque Bearer tokens with SQL sessions; Access evaluates permissions/scopes; shift checks precede operational commands. No cookie/CSRF authentication path is registered. |
| 04 | HotelOps.Api.Compact.Services | AuthService, AccountManagementService and AccountInvitationService own accounts. WorkService, RoomService, DocumentService, RequestWorkflowService, WorkdayService and related services enforce business rules, scope, transactions, concurrency, evidence and audit. |
| 05 | HotelOps.Api.Compact.Contracts | Request/response records independent of mapped entities; Output.Record removes secret fields from responses. |
| 06 | HotelOps.Api.Compact.Infrastructure | Atomic, Audit, Actor, Output, ApiException, ErrorMiddleware, SchemaGate and configuration helpers. |
| 07 | HotelOps.Api.Compact.Data | HotelOpsCompactDbContext and mapped views; SQL Server access through EF Core and guarded SQL. |
| 08 | HotelOps.Api.Compact.Entities | Compact database entities for the V2 contract, distinct from legacy HotelOps.Api.Entities. |
| 09 | Workers in Compact.Services | OperationsWorker, ShiftExpiryWorker and InvitationDeliveryWorker resolve scoped services and database contexts. |
| 10 | Legacy namespaces outside Compact | HotelOps.Api.Controllers, Middleware, Security, Services, DTOs, Data and Entities remain source artifacts; their cookie/CSRF packages and controllers are not the runtime shown in Figure 2. |''','PL-D02','Program.cs; CompactHost.cs')
change('***Inter-module foreign keys (count of FK constraints from tables of one module to tables of another)***','''The table descriptions and inter-module counts below retain the earlier 49-table design snapshot. They are not a complete V2 inventory or a claim about the live database. Startup now requires the 57-table contract in section I.1. The eight additional tables are listed below. The version string 3.0.0 alone cannot distinguish the snapshots. Current column mappings are owned by HotelOpsCompactDbContext and the approved SQL scripts in scripts/database/compact-v2; the historical ERD has not been regenerated as a full V2 ERD.

| Added V2 table | Design responsibility | SQL source |
| :---- | :---- | :---- |
| account_invitations | Single-use token hash, password fingerprint, protected delivery payload, lease, attempts and invitation/recovery lifecycle. | v2-invitations.sql |
| item_lifecycle_profiles | Branch/item classification and expiry policy. | v2-inventory-batches.sql |
| stock_batches | Stock lot origin, expiry, remaining quantity and state. | v2-inventory-batches.sql |
| stock_batch_entries | Movement allocation by lot. | v2-inventory-batches.sql |
| staff_batch_balances | Lot quantities in staff custody. | v2-inventory-batches.sql |
| reusable_positions | Reusable quantity by position/state. | v2-reusable-inventory.sql |
| reusable_movements | Custody transfers preserving total ownership. | v2-reusable-inventory.sql |
| reusable_write_offs | Independent write-off request and decision. | v2-reusable-inventory.sql |

Room assessment adds usable_quantity, assessed_at and assessed_by to supply_reservations; it does not add a separate table. Source: docs/restructure-v2/DATABASE_SCHEMA_DELTA.md and Compact/Infrastructure/SchemaGate.cs. Live SQL validation remains UNVERIFIED.

***Inter-module foreign keys (historical 49-table snapshot; not the V2 count)***''','PL-D01','DATABASE_SCHEMA_DELTA.md; SchemaGate.cs')
change('RoomIssueAction() \\- create-repair / report-remedy','RoomIssueAction() / Act() \\- create-repair / worker outcome','WFC-D01','WorkService.RoomIssueActions.cs; WorkService.MaintenanceOutcome.cs')
line('***Figure 55','***Figure 55\\. Sequence diagram \\- create-repair then assigned Maintenance Staff complete / unrepairable with photos***','WFC-D01','WorkService.MaintenanceReports.cs; WorkService.MaintenanceOutcome.cs')
needle='![W07\\_seq\\_room\\_issue\\_repair.png][image55]'
change(needle,needle+'\n\nThe supervisor creates/assigns repair work using POST /api/v2/work/room-issues/{id}/create-repair. The accepted Maintenance Staff assignee reports directly using POST /api/v2/work/{id}/actions/complete or /unrepairable with RowVersion, OperationKey, Reason and AttachmentIds. At least one valid photo must belong to this work, branch, assignee, assignment and execution and pass stored-image validation. Success records the result and hands the room issue to independent Housekeeping inspection; it does not set READY or release blocks. Unrepairable work records COMPLETED/FAIL, keeps the incident/block open and notifies the maintenance supervisor. For broken equipment supervisor report-remedy returns 403 MAINTENANCE_STAFF_RESULT_REQUIRED; it is not a completion shortcut.','WFC-D01/UI-D01','WorkService.MaintenanceReports.cs; WorkService.MaintenanceOutcome.cs; WorkService.RoomIssueActions.cs')
change('Action() \\- start \\- POST /api/v2/workday/assignments/{id}/start','Synchronize() \\- automatic shift start','BUS-D03/FE-D01','WorkdayController.cs; ShiftExpiryService.cs')
line('***Figure 67','***Figure 67\\. Sequence diagram \\- ShiftExpiryService.Synchronize() \\- automatic shift start***','BUS-D03/FE-D01','ShiftExpiryService.cs')
needle='![T02\\_seq\\_shift\\_start.png][image67]'
change(needle,needle+'\n\nSynchronization starts eligible PLANNED assignments automatically within the branch-local shift window. Eligibility requires active user, branch, shift, department and role, current branch/employment memberships and ATTENDANCE_RECORD permission. An existing WORKING shift, open supply allocation or pending missing custody prevents another start. StartedAt is the actual synchronization time; AUTO_START audit uses a null system actor. Automatic kit allocation shares the transaction. WorkdayController exposes End/Cancel, not a manual start endpoint. ShiftCommandFilter synchronizes before operational transactions; the enabled worker repeats every 30 seconds.','BUS-D03/FE-D01','ShiftExpiryService.cs; ShiftCommandFilter.cs')
change('ShiftExpiryWorker \\- automatic end of shift','ShiftExpiryWorker \\- automatic synchronization and role-aware expiry','BUS-D03','ShiftExpiryService.cs')
needle='![T04\\_seq\\_shift\\_expiry\\_worker.png][image69]'
change(needle,needle+'\n\nHK_STAFF attendance remains WORKING after scheduled end until explicit closure. Open cleaning/rework generates a once-per-assignment unfinished-work notification; continuing eligible existing work does not require overtime approval. Other WORKING roles expire through AUTO_END. Never-started PLANNED assignments are cancelled after the one-hour end-time grace period using AUTO_CANCEL_EXPIRED rather than fabricated attendance.','BUS-D03','ShiftExpiryService.cs')
needle='# **III. Design for Non-Functional Requirements**'
change(needle,'''### **7.3 InvitationDeliveryWorker \\- account setup and recovery**

The third worker polls every 10 seconds. Under a serializable transaction and HotelOps.InvitationDelivery lock, it claims a valid pending outbox row with a two-minute lease, checks active user/password fingerprint and increments attempts. It decrypts the protected token and sends the setup link outside that transaction. The same lease must still own the row before recording SENT or FAILED. Retry delay grows exponentially, capped at 60 minutes; selection stops after five attempts or token expiry/revocation/use. Successful delivery clears the protected payload. Email settings and persisted Data Protection keys are distinct from PasswordResetEmail. SMTP delivery has not been executed for this reconciliation.

'''+needle,'PL-D03','InvitationDeliveryWorker.cs; InvitationEmail.cs')
old=next(v for v in s.splitlines() if v.startswith('* **Administrative reset:**'))
change(old,old+'  \n* **Invitation / recovery:** POST /api/v2/invitations/forgot-password accepts Username only and returns the same generic response for every account. A qualifying account queues a 30-minute single-use token with a five-minute queue cooldown; requesting recovery does not change credentials, revoke sessions or invalidate a usable link. New-account invitations expire after 24 hours. POST /api/v2/invitations/setup-password validates token hash, expiry/use/revocation, active account and password fingerprint, then changes the password, rotates the security stamp, revokes sessions and requires login again.','PL-D03','AccountInvitationService.cs; InvitationsController.cs')
line('| Role model |','| Role model | Includes SYS\\_ADMIN, OPERATION\\_MANAGER, OWNER, HOUSEKEEPING\\_SUPERVISOR, HK\\_STAFF, MAINTENANCE\\_SUPERVISOR, MAINTENANCE\\_STAFF, RECEPTION and STOREKEEPER. Supervisors coordinate/assign maintenance; Maintenance Staff execute and submit their own evidence/results. user_roles has scoped validity windows and role_permissions supplies grants. The previous 8-role/113-grant count is historical, not verified live data. No role hierarchy is assumed. |','UI-D01','WorkService.cs; docs/ui/compact-ux.md; v2-recover-maintenance.sql')
line('| Coverage |','| Coverage | Operational endpoints require authentication. Public exceptions include POST /api/v2/auth/login, POST /api/v2/invitations/forgot-password, POST /api/v2/invitations/setup-password and GET /health. Invitation status/resend require authorization. |','PL-D03','AuthController.cs; InvitationsController.cs; CompactHost.cs')
line('* **Background jobs:**','* **Background jobs:** Three hosted services: OperationsWorker and ShiftExpiryWorker every 30 seconds; InvitationDeliveryWorker every 10 seconds. Operations/shift processing uses application locks; invitation delivery claims outbox leases, sends SMTP outside the claiming transaction and checks lease ownership before persisting the outcome.','PL-D03','CompactHost.cs; InvitationDeliveryWorker.cs')
s=s.replace('Read-only queries use AsNoTracking() (308 occurrences)','Read-only queries use AsNoTracking()')
s=s.replace('The schema defines 106 non-primary indexes (92 unique, 26 filtered) and 9 unique constraints in addition to the primary keys.','The earlier 49-table snapshot reported 106 non-primary indexes (92 unique, 26 filtered) and 9 unique constraints; these are historical, not verified V2/live counts.')
(D/N).write_text(s,encoding='utf-8')
refs=lambda t:{v.split(': ',1)[0]:v.split(': ',1)[1] for v in t.splitlines() if v.startswith('[image') and ']: ' in v}
a,b=refs(original),refs(s);assert a.keys()==b.keys();changed=[k for k in a if a[k]!=b[k]];assert len(changed)==6
anchors=lambda t:re.findall(r'\{#([^}]+)\}',t)
assert anchors(original)==anchors(s)
figures=lambda t:re.findall(r'\*\*\*Figure (\d+)\\\.',t)
assert figures(original)==figures(s)
from xml.etree import ElementTree
for n in [2,3,55,65,67,69]:ElementTree.parse(O/f'sds-image{n}.svg')
for v in b.values():assert base64.b64decode(v.split('base64,')[1].rstrip('>'))[:8]==b'\x89PNG\r\n\x1a\n'
validation=dict(image_ids=len(a),unchanged_images=len(a)-6,changed_images=changed,anchors_preserved=len(anchors(s)),figure_numbers_preserved=len(figures(s)),svg_xml='PASS',png_base64='PASS',visual_review='PENDING',live_database='UNVERIFIED',smtp='NOT_RUN',build='NOT_RUN (docs only)',tests='NOT_RUN (application unchanged)',limitations=['49-table detailed schema and ERD retained as historical; not a regenerated full V2 ERD.','Other images preserved byte-for-byte; full semantic audit not claimed.'])
(P/'sds-changes.json').write_text(json.dumps(dict(changes=changes,validation=validation),indent=2),encoding='utf-8')
print(json.dumps(validation,indent=2))
