import runpy, json, csv, re, copy, zipfile, hashlib
import xml.etree.ElementTree as E
from pathlib import Path
from xml.sax.saxutils import escape

P=Path(__file__).resolve().parent
R=P.parents[1]
O=R/'docs/reconciled-output'
A=R/'plans/261127-2210-source-output-audit'
H=runpy.run_path(str(P/'test-edit.py'))
read_book=H['read_book']; NS=H['NS']; M=NS['m']
S=runpy.run_path(str(P/'test-specifications.py'))
BASE='5495c8503497d70d4d0e9b7282581468d783dbea'
changes=[]; scans=[]; additions=[]; validation=[]
E.register_namespace('',M)

def classify(sheet,row,text,context):
    result=[]
    if re.search(r'assignments/[^ /]+/start|command = "start"|Bắt đầu ca|start(?:s|ing)? (?:the |a |own )?shift|shift start|eight roles',text,re.I) or (sheet=='WorkdayService' and row in [43,44,45,46,47,63]): result.append('SHIFT')
    if 'reconcile-supplies' in text or 'ReconcileCleaningSupplies' in context:result.append('SUPPLIES')
    if re.search(r'refill|PENDING_SUPERVISOR|Chờ giám sát xác nhận',text,re.I) or (sheet=='RequestWorkflowService' and row in [39,40,41,42,43,44]):result.append('REFILL')
    if sheet in ['StaffSupplyService','WorkdaySupplies','WF3-MaterialRequest'] and re.search(r'end|return|closed|kết thúc|hoàn trả',text,re.I):result.append('RETURN')
    if sheet in ['WorkService-Cleaning','RoomsHousekeeping','WF1-RoomCleaning'] and re.search(r'consum|USE |reserved|vật tư|suppl',text,re.I):result.append('SUPPLIES')
    if sheet in ['WorkService-RoomIssue','IncidentMaintenance','WF2-RoomIssue','WF12-AssetLifecycle'] and re.search(r'ms1|ms2|supervisor|report-remedy|repair|bảo trì',text,re.I):result.append('STAFF')
    if '128' in text or 'every endpoint except' in text.lower():result.append('ANON')
    if sheet in ['WF7-AccessAdmin','WF14-Usability'] and re.search(r'every role|each.{0,10}role|eight|ms1|password|mật khẩu',text,re.I):result.append('CURRENT-UI')
    return sorted(set(result))

def cell(addr,value,style=None):
    return '<c r="'+addr+'"'+(' s="'+style+'"' if style else '')+' t="inlineStr"><is><t xml:space="preserve">'+escape(str(value))+'</t></is></c>'

def patch(s,addr,value,finding,parts,z):
    before=s['cells'].get(addr,'')
    if before==value:return
    xml=parts.get(s['path'],z.read(s['path'])).decode()
    pattern=r'<c\b[^>]*\br="'+re.escape(addr)+r'"[^>]*(?:/>|>.*?</c>)'
    hit=re.search(pattern,xml,re.S)
    if hit:
        style=re.search(r'\bs="([^"]+)"',hit.group())
        xml=xml[:hit.start()]+cell(addr,value,style.group(1) if style else None)+xml[hit.end():]
    else:
        row=re.search(r'\d+',addr).group()
        empty=re.search(r'<row\b[^>]*\br="'+row+r'"[^>]*/>',xml)
        if empty:
            xml=xml[:empty.start()]+empty.group()[:-2]+'></row>'+xml[empty.end():]
        hit=re.search(r'(<row\b[^>]*\br="'+row+r'"[^>]*>)(.*?)(</row>)',xml,re.S)
        assert hit,addr
        body=hit.group(2); col=re.sub(r'\d','',addr)
        def number(v):
            n=0
            for ch in v:n=n*26+ord(ch)-64
            return n
        insertion=len(body)
        for c in re.finditer(r'<c\b[^>]*\br="([A-Z]+)\d+"',body):
            if number(c.group(1))>number(col):insertion=c.start();break
        body=body[:insertion]+cell(addr,value)+body[insertion:]
        xml=xml[:hit.start(2)]+body+xml[hit.end(2):]
    parts[s['path']]=xml.encode()
    changes.append(dict(file=Path(z.filename).name,sheet=s['name'],cell=addr,before=before,after=value,finding=finding,evidence='Reconciliation source anchors; audit-findings.json'))

def new_sheet(template,items,kind,name,filename):
    root=E.Element('{'+M+'}worksheet')
    for tag in ['sheetViews','sheetFormatPr','cols']:
        element=template['root'].find('m:'+tag,NS)
        if element is not None:root.append(copy.deepcopy(element))
    data=E.SubElement(root,'{'+M+'}sheetData')
    headerrow=11 if kind=='UT' else 1 if kind=='NFR' else 10
    headers=(['Test Case ID','Pre-conditions','Input parameters / steps','Expected Results','Type'] if kind=='UT' else ['Test Case ID','Test Case Description','Test Case Procedure','Expected Results','Pre-conditions'])+['Prior round','Test date','Tester','Prior round','Test date','Tester','Current revision','Test date','Tester','Finding IDs','Notes / evidence']
    if kind=='NFR':headers=['Test Case ID','Scenario Name','Role / Session','Given','When','Then (Expected)','Priority','Status','Finding ID','Notes']
    def row(n,values,tr):
        result=E.SubElement(data,'{'+M+'}row',{'r':str(n),'ht':'120' if n>1 else '35','customHeight':'1'})
        for i,v in enumerate(values):
            col=chr(65+i);source=template['root'].find('.//m:c[@r="'+col+str(tr)+'"]',NS)
            element=E.fromstring(cell(col+str(n),v,source.get('s') if source is not None else None))
            for node in element.iter():
                if not node.tag.startswith('{'):node.tag='{'+M+'}'+node.tag
            result.append(element)
    row(1,headers,headerrow)
    for n,it in enumerate(items,2):
        notes='NOT RUN; specification only 28/11/2026; comparison baseline '+BASE+'. '+it['title']+'. Evidence: '+it['evidence']
        if it.get('source'):notes+=' OPEN_SOURCE: '+it['source']
        if it.get('historical'):notes+=' Historical references: '+', '.join(it['historical'])
        if kind=='UT':values=[it['id'],it['given'],it['steps'],it['expected'],'Normal','N/A','','','N/A','','','Pending','','',it['finding'],notes]
        elif kind=='NFR':values=[it['id'],it['title'],'See Given',it['given'],it['steps'],it['expected'],'High','Not Run',it['finding'],notes]
        else:values=[it['id'],it['title'],it['steps'],it['expected'],it['given'],'N/A','','','N/A','','','Pending','','',it['finding'],notes]
        row(n,values,13 if kind=='UT' else 2 if kind=='NFR' else 12)
        for i,v in enumerate(values):
            if v:changes.append(dict(file=filename,sheet=name,cell=chr(65+i)+str(n),before=None,after=v,finding=it['finding'],evidence=it['evidence']))
        additions.append(dict(file=filename,sheet=name,row=n,**it,status='NOT_RUN'))
    return E.tostring(root,encoding='utf-8',xml_declaration=True)

def add_sheet(z,parts,name,xml):
    book=parts.get('xl/workbook.xml',z.read('xl/workbook.xml')).decode()
    rel=parts.get('xl/_rels/workbook.xml.rels',z.read('xl/_rels/workbook.xml.rels')).decode()
    types=parts.get('[Content_Types].xml',z.read('[Content_Types].xml')).decode()
    num=max(map(int,re.findall(r'sheetId="(\d+)"',book)))+1
    rid=max(map(int,re.findall(r'Id="rId(\d+)"',rel)))+1
    path='xl/worksheets/sheet'+str(num)+'.xml';parts[path]=xml
    book=book.replace('</sheets>','<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="'+name+'" sheetId="'+str(num)+'" r:id="rId'+str(rid)+'"/></sheets>')
    rel=rel.replace('</Relationships>','<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+str(num)+'.xml" Id="rId'+str(rid)+'"/></Relationships>')
    types=types.replace('</Types>','<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
    parts.update({'xl/workbook.xml':book.encode(),'xl/_rels/workbook.xml.rels':rel.encode(),'[Content_Types].xml':types.encode()})

def run():
    findings=json.loads((A/'audit-findings.json').read_text(encoding='utf-8-sig'))
    source={f['ID']:f for f in findings if f['Group']=='SOURCE'}
    assert len(source)==20 and set(source)==set(S['SOURCE_CASES'])
    trace=list(csv.DictReader((A/'test-case-traceability.csv').open(encoding='utf-8-sig')))
    apis=list(csv.DictReader((A/'api-inventory.csv').open(encoding='utf-8-sig')));assert len(apis)==164
    for output in sorted(O.glob('*.xlsx')):
        original=P/'originals'/output.name;z,sheets=read_book(original);parts={}
        kind='UT' if '5.1' in output.name else 'IT' if '5.2' in output.name else 'ST' if '5.3' in output.name else 'NFR'
        keys={'UT':['SHIFT','SHIFT-BOUNDARY','SUPPLIES','REFILL','REFILL-DENY','RETURN'],'IT':[w['key'] for w in S['WORKFLOWS'] if w['key']!='CURRENT-UI'],'ST':['SHIFT','SUPPLIES','REFILL','REFILL-DENY','RETURN','STAFF','STAFF-FAIL','RECOVERY','TRANSFER','CURRENT-UI'],'NFR':['ANON','RECOVERY','STAFF']}[kind]
        items=[copy.deepcopy(w) for w in S['WORKFLOWS'] if w['key'] in keys]
        ids={'SHIFT':'TEST-04','SUPPLIES':'TEST-05','REFILL':'TEST-06','RETURN':'BUS-D02','STAFF':'FE-D03','ANON':'TEST-07','RECOVERY':'UI-D02','TRANSFER':'WFC-D02','CURRENT-UI':'FE-D03'}
        for it in items:it['finding']=ids.get(it['key'],ids.get(it['key'].split('-')[0],'TEST-04; TEST-05'))
        for key,values in S['SOURCE_CASES'].items():
            target='NFR' if key.startswith('PL-') or key=='DATA-S03' else 'ST' if key.startswith(('FE-','UI-')) else 'IT'
            if target==kind:
                it=S['scenario'](key,*values,source[key]['Evidence']);it.update(finding=key,source=source[key]['Implementation']);items.append(it)
        for i,it in enumerate(items,1):it['id']=kind+'-REV-'+str(i).zfill(3)
        mapping={it['key']:it['id'] for it in items}
        for sheet in sheets:
            cases=[t for t in trace if t['file']==output.name and t['sheet']==sheet['name']]
            if not cases:continue
            header='H1' if sheet['name'] in ['Security','SecurityTest'] else 'F1' if sheet['name']=='Performance' else 'L11' if kind=='UT' else 'L10'
            patch(sheet,header,sheet['cells'].get(header,'')+' (historical only; not current verification)','TEST-08',parts,z)
            for t in cases:
                r=int(t['row']);context=''
                for n in range(1,r+1):
                    value=sheet['cells'].get('A'+str(n),'')
                    if value and not re.match(r'^(UTC\d|IT-|ST-|TC-)',value):context=value
                content=' | '.join(sheet['cells'].get(c+str(r),'') for c in 'BCDEFG')
                matched=classify(sheet['name'],r,content,context)
                refs=[mapping.get(k,'Report5.2 Reconciliation: '+k) for k in matched]
                for it in items:
                    if it['key'] in matched:it.setdefault('historical',[]).append(t['case_id'])
                scans.append(dict(file=output.name,sheet=sheet['name'],row=r,case_id=t['case_id'],historical_result=t['historical_result'],matched_categories=matched,replacement=refs,review='TARGETED_FULL_ROW_SCAN; unrelated historical semantics not asserted verified'))
                if matched:
                    col='J' if sheet['name'] in ['Security','SecurityTest'] else 'H' if sheet['name']=='Performance' else 'P';addr=col+str(r)
                    note=sheet['cells'].get(addr,'')+'\n28/11/2026: HISTORICAL CASE ONLY; old steps/results do not verify current workflow. Replacement NOT RUN: '+', '.join(refs)+'. Original assertions retained only as execution history; no new PASS.'
                    patch(sheet,addr,note,','.join(matched),parts,z)
        cover=next((s for s in sheets if s['name']=='Cover'),None)
        if cover:
            last=max(int(a[1:]) for a,v in cover['cells'].items() if a.startswith('A') and a[1:].isdigit() and 11<=int(a[1:])<40 and v)
            for col,value in zip('ABCDEF',['28/11/2026','2.2','Current unexecuted reconciliation','A, M',str(len(items))+' new specifications; history unchanged. Current API matrix separate; old totals exclude additions. No execution claimed.','Reconciliation; test-changes.json']):patch(cover,col+str(last+1),value,'TEST-01..08; FE-D03',parts,z)
            patch(cover,'F6','2.2','Documentation revision only',parts,z)
        else:patch(sheets[0],'J1','Notes / change log: 28/11/2026 revision2.2; '+str(len(items))+' NOT RUN Reconciliation cases added; history preserved.','TEST-07; TEST-08',parts,z)
        template=next(s for s in sheets if s['name']==('AuthService' if kind=='UT' else 'Authentication' if kind=='IT' else 'WF1-RoomCleaning' if kind=='ST' else 'Security'))
        add_sheet(z,parts,'Reconciliation',new_sheet(template,items,kind,'Reconciliation',output.name))
        if kind=='IT':
            apiitems=[]
            for i,a in enumerate(apis,1):
                public=a['route'] in ['/api/v2/auth/login','/api/v2/invitations/setup-password','/api/v2/invitations/forgot-password']
                given='Isolated seeded fixture; resolve actual IDs/body/current version and authorized actor from controller/service. Record permission/branch guard applicability.'
                steps='Call exact method/route without token, then valid and invalid input.' if public else 'Call exact method/route without token and expired/revoked session. Repeat valid authorized fixture; where guarded, remove permission or change branch/owner. Record actual policy and fixture.'
                expected='Anonymous reaches validation/business/rate-limit handling, not blanket401; use ANON/RECOVERY cases.' if public else 'Missing/expired/revoked session401 without protected data. Authorized fixture follows DTO/business contract; invalid scope/required permission cannot read or mutate. Resolve expected403/404 from actual service; do not assume every own/public read has a separate permission guard.'
                it=S['scenario']('API-'+str(i),a['method']+' '+a['route'],given,steps,expected,a['file']+':'+a['line']);it.update(id='IT-API-REV-'+str(i).zfill(3),finding='TEST-01; TEST-07');apiitems.append(it)
            add_sheet(z,parts,'API Current Matrix',new_sheet(template,apiitems,'IT','API Current Matrix',output.name))
        with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as dst:
            for info in z.infolist():dst.writestr(copy.copy(info),parts.pop(info.filename,z.read(info.filename)))
            for name,data in parts.items():dst.writestr(name,data)
        new,now=read_book(output)
        for name in new.namelist():
            if name.endswith(('.xml','.rels')):E.fromstring(new.read(name))
        assert new.read('xl/styles.xml')==z.read('xl/styles.xml')
        assert [s['name'] for s in now[:len(sheets)]]==[s['name'] for s in sheets]
        formulas=0;errors=[]
        for old,ns in zip(sheets,now):
            merge=old['root'].find('m:mergeCells',NS);nm=ns['root'].find('m:mergeCells',NS)
            assert (E.tostring(merge) if merge is not None else None)==(E.tostring(nm) if nm is not None else None)
            current={c.get('r'):c for c in ns['root'].findall('.//m:sheetData/m:row/m:c',NS)}
            for c in old['root'].findall('.//m:sheetData/m:row/m:c',NS):
                nc=current[c.get('r')];assert c.get('s')==nc.get('s')
                f=c.find('m:f',NS)
                if f is not None:
                    assert E.tostring(c)==E.tostring(nc);formulas+=1
                    if '#REF!' in (f.text or ''):errors.append(old['name']+'!'+c.get('r'))
                if c.get('t')=='e':errors.append(old['name']+'!'+c.get('r'))
            for t in trace:
                if t['file']==output.name and t['sheet']==old['name']:
                    r=t['row'];cols=['A']+(['H','I'] if old['name'] in ['Security','SecurityTest'] else ['E','F','G'] if old['name']=='Performance' else list('FGHIJKLMNO'))
                    for col in cols:assert old['cells'].get(col+r)==ns['cells'].get(col+r),(old['name'],col+r)
        validation.append(dict(file=output.name,historical_cases=sum(t['file']==output.name for t in trace),new_cases=len(items)+(164 if kind=='IT' else 0),formulas_and_caches_preserved=formulas,styles_merges_ids_history_preserved=True,xml_valid=True,formula_errors=errors,original_sha256=hashlib.sha256(original.read_bytes()).hexdigest(),output_sha256=hashlib.sha256(output.read_bytes()).hexdigest(),unchanged_parts=sum(z.read(n)==new.read(n) for n in z.namelist()),original_parts=len(z.namelist()),recalculation='NOT RUN: engine unavailable; cache values unverified'))
        z.close();new.close()
    report_script=runpy.run_path(str(P/'test-report-edit.py'))
    changes.extend(report_script['edit'](P,O,BASE))
    result=dict(baseline=BASE,date='2026-11-28',historical_baseline='UNVERIFIED: execution archive absent',changes=changes,validation=validation,case_scan=scans,new_specifications=additions,source_findings=[dict(id=k,status='OPEN_SOURCE',test_case=next(a['id'] for a in additions if a['key']==k)) for k in source],limitations=['No new business/API/DB/browser execution','No formula recalculation engine','Historical harness/seed/coverage archive unavailable','Targeted full-row scan, not full unrelated semantic review','BUS-S03 recurrence scope, DATA-S02 LOW definition and FE-S02 date timezone need decisions'])
    (P/'test-changes.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    lines=['# Kiểm chứng tài liệu kiểm thử','','Status: DONE_WITH_CONCERNS','','Giữ nguyên 1.307 ID/kết quả lịch sử; ca mới NOT RUN/Pending. Baseline lịch sử chưa xác minh. Đối chiếu source '+BASE+'.','','| Workbook | Ca lịch sử | Ca mới | Công thức/cache giữ nguyên | XML/styles/history |','| --- | ---: | ---: | ---: | --- |']
    for v in validation:lines.append('| '+v['file']+' | '+str(v['historical_cases'])+' | '+str(v['new_cases'])+' | '+str(v['formulas_and_caches_preserved'])+' | Passed |')
    lines+=['','Quét đủ '+str(len(scans))+' ca; '+str(sum(bool(s['matched_categories']) for s in scans))+' ca được liên kết đặc tả thay thế. Before/after từng ô, evidence và danh sách ca: [test-changes.json](test-changes.json).','','20 source findings có ca hồi quy, giữ OPEN_SOURCE. TEST-03 vẫn UNVERIFIED; TEST-08 chỉ khớp số liệu lịch sử, không xác minh thực thi.','','Build: Not Run (không sửa source). Kiểm tra cấu trúc: Passed. Ca nghiệp vụ/API/DB/browser mới: Not Run. Không có engine tính lại Excel; cache giữ nguyên, không tuyên bố đã tính lại.','','Còn mở: archive harness/seed/coverage; BUS-S03 PM-only hay recurring OPERATIONAL; DATA-S02 định nghĩa LOW; FE-S02 timezone ngày báo cáo.']
    (P/'test-changes.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
    print(json.dumps(dict(validation=validation,scanned=len(scans),affected=sum(bool(s['matched_categories']) for s in scans),new_cases=len(additions))))

if __name__=='__main__':run()
