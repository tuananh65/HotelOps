from pathlib import Path
import csv, json, re, collections, hashlib

root = Path.cwd()
out = root / 'plans/261127-2210-source-output-audit'
def readcsv(p):
    with p.open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))
def write(name, text):
    (out/name).write_text(text, encoding='utf-8')
def table(headers, rows):
    escape = lambda x: str(x).replace('|', '\\|').replace('\n', ' ')
    return '\n'.join(['| '+' | '.join(headers)+' |', '| '+' | '.join(['---']*len(headers))+' |'] + ['| '+' | '.join(map(escape,r))+' |' for r in rows])

# Preserve each reviewer's evidence, then select the strongest explicit read status.
rank = {'READ_FULL':4,'FULL_READ':4,'INHERITED_FULL_READ':4,'READ_CONTINUATION':3,'READ_PARTIAL':2,'PARTIAL_READ':2}
reviews = collections.defaultdict(list)
for p in out.glob('*coverage.csv'):
    if p.name == 'consolidated-coverage.csv': continue
    for r in readcsv(p):
        r = {k.lower():v for k,v in r.items()}
        path = r.get('path','').replace('\\','/')
        status = r.get('review_status',r.get('status','UNVERIFIED'))
        reviews[path].append((status,p.name))
inventory = readcsv(out/'file-inventory.csv')
coverage = []
for r in inventory:
    p = r['path'].replace('\\','/')
    ev = reviews.get(p,[])
    best = max(ev,key=lambda x:rank.get(x[0],0))[0] if ev else 'INVENTORIED_ONLY'
    if p.endswith('/WorkService.cs') and any(x[0]=='READ_CONTINUATION' for x in ev):
        best = 'READ_FULL_COMBINED'
    coverage.append({'path':p,'status':best,'evidence':'; '.join(f'{a}:{b}' for a,b in ev),'sha256':r['sha256']})
with (out/'consolidated-coverage.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.DictWriter(f,fieldnames=['path','status','evidence','sha256']);w.writeheader();w.writerows(coverage)
counts=collections.Counter(r['status'] for r in coverage)
write('coverage-summary.json',json.dumps(counts,ensure_ascii=False,indent=2))
by_path={r['path']:r for r in coverage}
outputs=[]
for r in readcsv(out/'output-inventory.csv'):
    path=r['path'].replace('\\','/')
    suffix=Path(path).suffix.lower()
    kind=('document' if suffix in {'.md','.docx','.pdf'} else 'spreadsheet' if suffix in {'.xlsx','.csv'} else 'diagram/image' if suffix in {'.mmd','.svg','.png','.jpg','.jpeg','.puml'} else 'runtime/test artifact' if suffix in {'.log','.trx','.dll','.exe','.pdb'} else 'other output/evidence')
    record=by_path.get(path,{})
    outputs.append({'path':path,'format':suffix,'scope_category':kind,'review_status':record.get('status','INVENTORIED_ONLY'),'evidence':record.get('evidence',''),'sha256':r['sha256']})
with (out/'output-review-status.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(outputs[0]));w.writeheader();w.writerows(outputs)
write('output-review-summary.json',json.dumps({'categories':dict(collections.Counter(r['scope_category'] for r in outputs)),'status':dict(collections.Counter(r['review_status'] for r in outputs))},ensure_ascii=False,indent=2))

findings=json.loads((out/'audit-findings.json').read_text(encoding='utf-8'))
def add(id,module,file,evidence,current,actual,classification,severity,correction,group):
    if any(r['ID']==id for r in findings):return
    findings.append(dict(ID=id,Module=module,Output_File=file,Location=evidence,Current=current,Implementation=actual,Evidence=evidence,Classification=classification,Severity=severity,Correction=correction,Group=group))
add('DATA-S01','Owner / phòng','InsightService.Owner.cs','src/HotelOps.Api/Compact/Services/InsightService.Owner.cs:51–61; scripts/database/compact-v2/p0-readiness.sql:19–24','Phòng không có cleaning được đếm cần dọn','ADMIN_BASELINE_RESET có thể READY không cần cleaning','INCORRECT','Medium','Dùng predicate readiness/current work thống nhất; test baseline READY.','SOURCE')
add('DATA-S02','Owner / tồn kho','InsightService.OwnerReports.cs','src/HotelOps.Api/Compact/Services/InsightService.OwnerReports.cs:28–36; InsightService.Inventory.cs:29–37,59,66','LOW dựa BaseQty','Dashboard dùng AvailableQty, loại reserved/lô không cấp được','INCONSISTENT','Medium','Thống nhất LOW theo định nghĩa được chọn và kiểm trường hợp tổng100/khả dụng0.','SOURCE')
add('DATA-S03','Deployment','deployment/migrate-database.sh','deployment/migrate-database.sh:6–9; render-migration.mjs:14; healthcheck.sh:8','Shell --p0 chỉ chạy P0 baseline49 bảng','Host healthcheck cần57; chưa kiểm đủ installer PowerShell','PARTIALLY IMPLEMENTED','Medium','Xác minh tuyến nâng cấp V2 hoặc restore; diễn tập trước khi dùng shell nâng từ2.1. Không kết luận production lỗi.','SOURCE')
add('DATA-D01','ERD','docs/sds/database.md:159','scripts/database/compact-v2/p0-requests.sql:32','Diagram cho nhiều workflow/document','UNIQUE filtered document_id giới hạn tối đa một','INCORRECT','Low','Đổi cardinality phía workflow thành tối đa một, giữ optional.','OUTPUT')
add('DATA-D02','Database specification','docs/sds/database-stock.md:166','scripts/database/compact-v2/01_Schema.sql:453','Kiểu base_qty ghi AS','Computed decimal(19,6) persisted','INCORRECT','Low','Ghi decimal(19,6), thuộc tính computed persisted.','OUTPUT')
add('WFC-S01','Material request','DocumentService.Inventory.cs','src/HotelOps.Api/Compact/Services/DocumentService.Inventory.cs:16–17,93–96; DocumentService.cs:193–194,271–274; Report3:6121','Derive ISSUE yêu cầu actor khác người duyệt','Post và GBR-111 cho thủ kho duyệt phiếu người khác rồi cấp','INCORRECT','Medium','Đồng bộ guard Derive với quy tắc approved actor; giữ creator independence và quyền.','SOURCE')
add('WFC-D01','Bảo trì','Report3 UC058; Report4 Figure55','Report3:2493–2507; Report4:1545–1549; WorkService.RoomIssueActions.cs:120; WorkService.MaintenanceOutcome.cs:42–72','Supervisor báo sửa ngoài/report-remedy','Worker báo ảnh và kết quả trực tiếp; HK kiểm tra độc lập','OUTDATED','High','Cập nhật actor, trigger, endpoint và postcondition; chưa xác minh mọi mũi tên Figure55.','OUTPUT')
add('WFC-D02','Điều chuyển','Report3 UC084; GBR104','Report3:3025–3039,6114; DocumentService.Transfers.cs:194–215','Thiếu khi nhận tự ghi mất/hỏng','Lượng chưa nhận giữ pending reconciliation, chưa tự ghi mất','OUTDATED','High','Tách actual receipt khỏi quyết định mất hàng; sửa postcondition.','OUTPUT')
add('UI-C01','Xác minh lô','frontend/src/compact/inventory-lifecycle.tsx','frontend/src/compact/inventory-lifecycle.tsx:45,52; src/HotelOps.Api/Compact/Services/InventoryLifecycleService.cs:67–68','datetime-local cắt mất giây khi nạp rồi gửi lại','Backend kiểm receivedAt bằng tuyệt đối khi lô đã xuất','INCORRECT','Medium','Giữ timestamp gốc nếu ô không đổi; test 03:15:42.123Z, không bỏ invariant backend. JS probe xác minh phép làm tròn; chưa gọi API.','SOURCE')
add('UI-C02','Quản lý tài khoản','frontend/src/compact/account-management.tsx:293','frontend/src/compact/account-management.tsx:292–298; UserService.cs:143–150; docs/ui/compact-ux.md:252,299–303','Whitelist bỏ MAINTENANCE_STAFF','Actor nhân viên bảo trì có workflow hiện hành; API cho active role theo quyền','PARTIALLY IMPLEMENTED','Medium','Bổ sung role hợp lệ theo contract; giữ scope và SYS_ADMIN guard.','SOURCE')
add('UI-D01','Role và actor','Report3:6028; Report4:1707','docs/ui/compact-ux.md:252,299–303; ui-completion-review.md','Tài liệu thay Maintenance Staff bằng supervisor','Source tách người phân công và người báo kết quả','OUTDATED','High','Cập nhật actor/permission/test data đồng bộ; không xóa staff để khớp tài liệu.','OUTPUT')
add('UI-D02','Khôi phục mật khẩu','Report3:6034 GBR024','InvitationsController.cs:12–15; AccountInvitationService.cs:71–89; frontend/src/compact/forgot-password.tsx:22','Chỉ liên hệ quản trị, không public reset token','Có anonymous recovery/setup token hạn30phút','OUTDATED','Medium','Bổ sung flow, generic response, expiry, single use, session revocation và security tests.','OUTPUT')
add('BFIN-S01','Catalog/branch contact','src/HotelOps.Api/Compact/Services/CatalogService.cs','src/HotelOps.Api/Compact/Services/CatalogService.cs:77,159–174','Chấp nhận representativeName không phân biệt casing','TryGetProperty chỉ nhận đúng camelCase, casing khác bị bỏ qua nhưng có thể trả success','INCORRECT','Low','Tra field cùng quy tắc casing hoặc trả lỗi rõ; test dữ liệu lưu và rowVersion. Chưa gọi HTTP.','SOURCE')
add('UI-F01','Sự cố phòng/retry','frontend/src/compact/room-issues.tsx','frontend/src/compact/room-issues.tsx:55–63; api.ts:51–53; WorkService.MissingItems.cs:16–40','Catch xóa retry payload với status<500','Lỗi mạng status0 cũng xóa key, lần sau không replay receipt đã commit','INCORRECT','Medium','Giữ key/version khi kết quả mạng chưa biết; phân biệt0 và4xx. JS branch probe Passed; chưa tái hiện mất response sau commit qua API.','SOURCE')
add('UI-I01','Owner reports','frontend/src/compact/owner-reports.tsx','frontend/src/compact/owner-reports.tsx:70–82,235–260; src/HotelOps.Api/Compact/Services/InsightService.OwnerReports.cs:9–10,38–75','staffRows luôn sort trong render, lựa chọn Tên gọi department.localeCompare','MonitoringRow của báo cáo ngoài staffing không có department; >=2 dòng gây TypeError','INCORRECT','Medium','Chỉ tính staffRows cho staffing; các báo cáo khác dùng sort server. Node expression probe Passed; chưa chạy browser.','SOURCE')
add('DOCS-F01','Database documentation','docs/sds/database*.md','docs/sds/database-access.md:11–13; database-stock.md:154–156; database-supplies.md:11–13; docs-final-review.md','67 bảng có5ô header/data nhưng6ô separator','Cấu trúc cột Markdown không khớp; SQL và EF không bị ảnh hưởng','INCORRECT','Low','Bỏ ô separator thừa ở67bảng, kiểm renderer đích; chưa tuyên bố đã thấy lỗi hiển thị thực tế.','OUTPUT')
for r in findings:
    if r['ID']=='BUS-I02':
        r.update(Group='SOURCE',Classification='INCORRECT',Evidence='src/HotelOps.Api/Compact/Services/AssetService.cs:70–71; Report3:6099 GBR-089; workflow-completion-review.md (SQL local: assets không trigger; candidate=0)',Correction='Gắn repair với lần hỏng hiện tại hoặc thời gian sau lần hỏng. Static guard đã xác minh; chưa tái hiện mutation/HTTP.')
canonical=[r for r in findings if r['Group']!='DUPLICATE_REFERENCE']
write('audit-findings.json',json.dumps(findings,ensure_ascii=False,indent=2))
with (out/'audit-findings.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(findings[0]));w.writeheader();w.writerows(findings)
metrics={'canonical_records':len(canonical),'classification':dict(collections.Counter(r['Classification'] for r in canonical)),'severity':dict(collections.Counter(r['Severity'] for r in canonical)),'group':dict(collections.Counter(r['Group'] for r in canonical))}
write('finding-counts.json',json.dumps(metrics,ensure_ascii=False,indent=2))
headers=['ID','Module','Output/File','Vị trí','Nội dung hiện tại','Source thực tế','Evidence','Classification','Severity','Đề xuất']
keys=['ID','Module','Output_File','Location','Current','Implementation','Evidence','Classification','Severity','Correction']
for name,title,groups in [('02_OUTPUT_GAP_ANALYSIS.md','Sai lệch source và output',{'OUTPUT'}),('04_SOURCE_CODE_ISSUES.md','Lỗi source và implementation gap',{'SOURCE','UNVERIFIED'})]:
    write(name,'# '+title+'\n\nTrạng thái: báo cáo đang hoàn thiện; không chứng nhận toàn repository. Baseline `5495c8503497d70d4d0e9b7282581468d783dbea`.\n\n'+table(headers,[[r[k] for k in keys] for r in canonical if r['Group'] in groups])+'\n\nCác phản ví dụ logic là phân tích tĩnh trừ khi Evidence ghi rõ thực thi. Không thay đổi requirement hợp lệ để che implementation gap. MATCHED chỉ áp dụng phạm vi ghi trong finding. Đọc các báo cáo reviewer và coverage để biết giới hạn.\n')

tr=[]
for name in ['business-traceability.csv','platform-traceability.csv','frontend-traceability.csv']:
    p=out/name
    if not p.exists():continue
    for r in readcsv(p):
        aliases={'function/uc id':'function_uc_id','function name':'function_name','source code reference':'source_reference','test case':'test_case'}
        lower={aliases.get(k.lower(),k.lower()):v for k,v in r.items()}
        tr.append([lower.get(k,'UNVERIFIED') for k in ['function_uc_id','function_name','actor','source_reference','srs','sds','diagram','test_case','status']])
srs=json.loads((root/'docs/srs/traceability.json').read_text(encoding='utf-8-sig'))
sds=json.loads((root/'docs/sds/traceability.json').read_text(encoding='utf-8-sig'))
design={r['id']:r for r in sds['entries']}
for r in srs['requirements']:
    d=design.get(r['id'],{})
    content=(root/'docs/srs'/r['file']).read_text(encoding='utf-8-sig')
    heading=next((x.strip('# ') for x in content.splitlines() if x.startswith('#') and r['id'] in x),r['id'])
    sources=d.get('sources',[])
    exists=all((root/p).exists() for p in sources)
    tr.append([r['id'],heading,'UNVERIFIED: theo role/permission từng action','; '.join(sources),'docs/srs/'+r['file'],'docs/sds/'+d.get('design','UNVERIFIED'),'UNVERIFIED','; '.join(r.get('tests',[])) or 'UNVERIFIED','UNVERIFIED; kế thừa mapping '+srs['commit']+'; paths '+('tồn tại' if exists else 'có thiếu')])
write('03_TRACEABILITY_MATRIX.md','# Ma trận truy vết\n\nCác UC cụ thể dưới đây lấy từ review có bằng chứng. 49 FR kế thừa tài liệu source-derived chỉ được kiểm tồn tại đường dẫn, chưa chứng nhận semantic coverage hoặc test PASS. Không dùng chúng thay cho requirement đã phê duyệt. Test case chi tiết: [1307 dòng truy vết](test-case-traceability.csv), URL candidate không chứng minh expected result.\n\n'+table(['Function/UC ID','Function Name','Actor','Source Code Reference','SRS','SDS','Diagram','Test Case','Status'],tr)+'\n')

write('01_SOURCE_CODE_AUDIT.md','''# Audit source code hiện tại

Baseline: `5495c8503497d70d4d0e9b7282581468d783dbea`. Chỉ audit; không sửa application/DB. Chưa đạt bao phủ toàn repository.

Checkpoint hiện tại: 215/215 file trong src/HotelOps.Api/Compact và 140/140 file trong frontend/src/compact có bằng chứng đọc toàn văn theo consolidated-coverage.csv. Đây là độ phủ đọc file runtime Compact; không đồng nghĩa mọi tổ hợp quyền/state đã được kiểm thử. Legacy, scripts/test harness và toàn bộ output vẫn còn phạm vi chưa đọc đủ. Xem thêm contracts-final-review.md, backend-final-review.md, ui-final-review.md, work-ui-review.md và inventory-ui-review.md.

## Kiến trúc và phạm vi

Host hiện hành là Compact trong một ASP.NET Core Web API project. `src/HotelOps.Api/Program.cs` chuyển vào CompactHost; `Compact/CompactHost.cs` lọc controller namespace. Legacy Controllers/Services còn trên đĩa không chứng minh đang phục vụ request. Frontend entry đi vào Compact; import closure không đủ để gọi các file còn lại là dead code. SQL Server, EF Core Database First; schema scripts và runtime mappings phải đọc cùng nhau.

164 khai báo method/route từ 21 controller Compact được kiểm kê trong [api-inventory.csv](api-inventory.csv). Chúng khớp bảng endpoint hiện hành; không đồng nghĩa 164 chức năng hay 164 endpoint đã kiểm thử. Hợp đồng mutation còn phụ thuộc kind/action/permission/branch/version.

## Tổng hợp theo nhóm module

| Nhóm | Implementation đã đọc | Sai lệch / việc còn lại | Báo cáo |
|---|---|---|---|
| Auth, accounts, permissions | Session, login, password, invitations, scope | Audit login/logout thiếu ở service; email/commit boundary; cần fault injection | [platform](platform-review.md) |
| Rooms, housekeeping, inspection | Cleaning, accept/complete, paper inspection, issue/readiness | SRS còn timing reserve/consume cũ; cần UAT đầy đủ | [business](business-review.md), [workflow](workflow-completion-review.md) |
| Maintenance, assets | Report outcome, replacement, HK follow-up | Repair-history guard; actor/approval cũ trong tài liệu | [workflow](workflow-completion-review.md) |
| Inventory, documents, transfers | Post/derive, batch, reusable, receive/reconcile | Derive ISSUE; expired stock, timezone; pending discrepancy | [workflow](workflow-completion-review.md), [data](data-review.md) |
| Workday, staff supplies, internal requests | Auto shift, refill, return, request configuration | Manual start/partial refill cũ; paging overflow | [business](business-review.md) |
| Reporting, notifications, workers | Owner/Insight, operations/invitation/shift workers | Overdue500 starvation; LOW/room counters inconsistent | [platform](platform-review.md), [data](data-review.md) |
| Frontend Compact | Routes, API client, role actions | Error text, fractional end date, lint/harness drift; remaining coverage ledger | [frontend](frontend-review.md) |
| Database, deployment, integration | Mappings/entities, V2 SQL, shell/renderer | P0→V2 path incomplete; live production unverified | [data](data-review.md) |
| Tests and output evidence | Build/tests, XLSX rows, historical totals | Coverage claims not linked to reproducible harness | [test review](test-document-review.md) |

Các nhóm trên là 9 nhóm báo cáo, không phải 9 module đã audit toàn diện. Mỗi finding chi tiết nằm ở [04](04_SOURCE_CODE_ISSUES.md); các omissions nằm trong consolidated-coverage.csv.

## Thay đổi có bằng chứng Git

So sánh `3566a5ad..HEAD`: 175 file, +6515/-1345; frontend66 file, services52 file. Xem git-changes.txt. Đây là thống kê diff, không phải chứng nhận đã review mọi hunk. Các thay đổi được đối chiếu gồm tự động ca, refill trực tiếp kho, maintenance outcome với ảnh, replacement và inspection, invitations/outbox, batch/reusable schema. Luồng manual start và reconcile-supplies cũ không còn route tương ứng. OPERATIONAL còn history/engine nhưng create validation chặn; không tự khôi phục chức năng đã rút.

Không kết luận mock/hardcode/dead code chỉ dựa grep. Dữ liệu fixture và script one-off có target guard được tách khỏi runtime. Browser tests intercept API không chứng minh backend/live DB.

## Thực thi

- Backend Release build: Passed, 0 warnings/errors.
- Backend tests: 308 Passed, 30 Skipped, 0 Failed; SQL gated tests chưa chạy.
- Frontend build: Passed; 2 cảnh báo SignalR PURE annotation.
- Compact tests: 24 Passed; chạy lại CI script cũng 24 Passed, không cộng thành48 test độc lập.
- Deployment renderer/package tests: 6 Passed; không deploy.
- Frontend lint: Failed exit2; thiếu playwright.config.ts và có formatting warnings.
- API workflow/live mutation, SMTP/AI/load: Not Run. SQL local metadata được đọc cho assets; không xác minh deployed DB.

Logs và TRX nằm cùng thư mục. Không suy toàn hệ thống PASS từ build.
''')
write('05_UPDATE_PLAN.md','''# Kế hoạch cập nhật sau audit

Đây là đề xuất, chưa sửa source/output gốc. Không yêu cầu khôi phục behavior cũ đã bị quyết định mới thay thế.

| Ưu tiên | Phạm vi | Chỉnh sửa cụ thể | Tiêu chí kiểm chứng |
|---|---|---|---|
| P0 | Hoàn tất audit | Đọc các file còn INVENTORIED/PARTIAL, sơ đồ full size và đối chiếu từng test expected result | Coverage ledger không còn gap chưa giải thích; không lấy indexing thay semantic review |
| P1 | Source asset/notification | Repair guard theo lần hỏng; pagination overdue worker không bỏ đói các mục sau500 | Fixture hỏng lần2 + worker >500; không giảm guard quyền |
| P1 | Source inventory | Derive ISSUE đồng bộ GBR111; LOW theo định nghĩa tồn khả dụng | Same approver/noncreator case, reserved/expired/batch cases |
| P1 | Report3 SRS | UC058/084/138/139/153/154; actor maintenance staff, automatic shift, actual receipt, refill, delayed return | Đối chiếu approved notes, service/actions/permissions và state transitions |
| P1 | Report4 SDS | Thay package legacy; 3 workers; schema57/234/116; invitation and inventory lifecycle | Mỗi class/route/table có nguồn; ảnh và caption cùng baseline |
| P1 | Test Report5 +4 XLSX | Phân loại SQL tests, sửa expected flow cũ; bổ sung quyền maintenance và anonymous setup/recovery | Mỗi PASS có run ID/log/fixture; giữ kết quả lịch sử, ghi run mới riêng |
| P2 | Docs srs/sds + ERD | Cardinality workflow/document, computed base_qty; gỡ link advisory UI cũ | Unique/nullable/type đối chiếu DDL, mapping; không sửa snapshot lịch sử |
| P2 | compact-ux.md, guides | Đánh dấu phần đầu refill/return đã superseded; phiên bản guide mới | Actor, menu và trạng thái khớp giao diện hiện hành |
| P2 | Tooling/operations | Sửa lint config; xác minh tuyến migration V2; liên kết coverage artifacts | CI/lint chạy thật; diễn tập DB disposable, không tự chạy lên DB hiện tại |

Trước bất kỳ sửa source nào: xác định requirement được chấp thuận, test tái hiện, quyền/branch/transaction bị ảnh hưởng. Không đổi database/schema hoặc push trong phạm vi audit này.
''')
write('06_AUDIT_SUMMARY.md','# Tổng hợp audit — chưa hoàn tất toàn phạm vi\n\nĐã tạo đủ sáu khung báo cáo và hợp nhất bằng chứng đã rà soát. **Chưa thể xác nhận yêu cầu audit toàn bộ đã hoàn thành**: còn source legacy, scripts/test harness, output và sơ đồ chưa semantic review đầy đủ. Không thay đổi application, DB hoặc tài liệu gốc; không commit/push.\n\n## Số liệu có định nghĩa\n\n- 9 nhóm module được tổng hợp, chưa nhóm nào được dùng để khẳng định end-to-end100%.\n- 164 method/route,21 controller; 49 FR có mapping kế thừa. Tổng chức năng độc lập: UNVERIFIED, không lấy số endpoint thay số chức năng.\n- 1307 test case lịch sử đã trích xuất và đối chiếu tổng kết; chưa chạy lại1307 ca.\n- 7 input ngoài repo đã ghi hash;6 DOCX+2PDF trích xuất;129 ảnh xem contact-sheet, chỉ3 ảnh đã xem riêng. Các con số này không phải số output semantic review đầy đủ.\n- Số file theo trạng thái review tại checkpoint:\n\n'+table(['Status','Files'],sorted(counts.items()))+'\n\n## Findings đã hợp nhất\n\n'+table(['Classification','Số bản ghi'],metrics['classification'].items())+'\n\n'+table(['Severity','Số bản ghi'],metrics['severity'].items())+'\n\nMATCHED/UNVERIFIED không được cộng như lỗi đã xác minh. Duplicate references đã loại khỏi tổng canonical. [Danh sách JSON](audit-findings.json) giữ alias và bằng chứng.\n\n## Kiểm chứng và ưu tiên\n\nBackend build Passed;308 tests Passed,30 Skipped. Frontend build Passed với2warnings;24Compact tests Passed;6deployment tests Passed. Lint Failed (thiếu playwright.config.ts và formatting warnings). Không chạy mutation trên DB. Đọc [01](01_SOURCE_CODE_AUDIT.md) và logs để biết giới hạn.\n\nƯu tiên kiểm asset repair guard, overdue worker500, Derive ISSUE, Owner stock/room counters. Output ưu tiên Report3–5, ERD/cardinality/type, manual shift/refill/return và maintenance flows. Xem [02](02_OUTPUT_GAP_ANALYSIS.md), [03](03_TRACEABILITY_MATRIX.md), [04](04_SOURCE_CODE_ISSUES.md), [05](05_UPDATE_PLAN.md).\n\n## Phần còn thiếu\n\n[consolidated-coverage.csv](consolidated-coverage.csv) ghi từng file và reviewer nguồn. Source legacy chưa được kết luận dead code; còn scripts/installers/tests và output chưa đọc đủ. Các liên kết test trong FR là candidate, không phải test execution coverage. Nhiều sơ đồ chỉ xem overview, chưa kiểm method/cardinality từng mũi tên. Production schema, SMTP/AI và concurrency chưa kiểm nghiệm. Những phần này vẫn UNVERIFIED; không được tự chuyển sang MATCHED hoặc PASS.\n')
print(json.dumps({'coverage':dict(counts),'findings':metrics,'traceability_rows':len(tr)},ensure_ascii=False))

full={'READ_FULL','FULL_READ','READ_FULL_COMBINED','INHERITED_FULL_READ'}
runtime={prefix:collections.Counter(r['status'] for r in coverage if r['path'].startswith(prefix)) for prefix in ['src/HotelOps.Api/Compact/','frontend/src/compact/']}
out_full=sum(r['review_status'] in full for r in outputs)
out_partial=sum(r['review_status'] in {'READ_PARTIAL','PARTIAL_READ'} for r in outputs)
with (out/'06_AUDIT_SUMMARY.md').open('a',encoding='utf-8') as f:
    f.write('\n## Checkpoint ngày 28/11/2026\n\nĐã đọc đủ 215 file backend Compact và 140 file frontend Compact. Đây là source runtime hiện hành, chưa phải toàn repository hoặc toàn output. Trong inventory output nội bộ có '+str(out_full)+' file full-read và '+str(out_partial)+' file partial-read; không cộng trích xuất binary, contact sheet hoặc mechanical snippet thành full semantic review. Xem [output-review-status.csv](output-review-status.csv).\n\nĐã đối chiếu 536 trích SQL và114 mệnh đề EF với nguồn; kết quả cơ học không chứng minh catalog DB đã áp dụng. [docs-final-review.md](docs-final-review.md) ghi phạm vi ERD và lỗi67bảng Markdown. [audit-validation.json](audit-validation.json) xác nhận tập5.819file baseline và7input không đổi tại thời điểm kiểm.\n')
