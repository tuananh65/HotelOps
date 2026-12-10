from pathlib import Path
import sys,re,json,zipfile,copy,difflib,runpy,base64,hashlib,shutil,posixpath
sys.path.insert(0,str(Path(__file__).parent/'.deps'))
from lxml import etree as E
from docx import Document
from PIL import Image
H=runpy.run_path('output/scripts/map-document-content.py'); key=H['key']; norm=H['norm']
R=Path('F:/Hotelops2'); O=R/'output'; P=R/'plans/261128-0007-output-reconciliation'
NS={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main','a':'http://schemas.openxmlformats.org/drawingml/2006/main','wp':'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
W='{'+NS['w']+'}'; XML='{http://www.w3.org/XML/1998/namespace}'
changes=[]; unresolved=[]; excluded=[]
def txt(e):return ''.join(e.xpath('.//w:t/text()',namespaces=NS))
def clean(text):
    text=re.sub(r'\*\*([^*]+)\*\*',r'\1',text)
    text=text.replace('Source baseline:','Implementation reference:')
    return text

def replace_text(e,new):
    new=clean(new); nodes=e.xpath('.//w:t',namespaces=NS); old=''.join(t.text or '' for t in nodes)
    if new.startswith('Link/action. Displays the same instruction for every input: the user must contact'):
        new='Link/action. Opens the username-based password-recovery form. The same response is returned for every submission. For an eligible account, a single-use password-setup link is sent to the registered email address and expires after 30 minutes. Requesting recovery does not change the password or revoke current sessions.'
    if new=='Invalid username/email or password.':new='Invalid username or password.'
    if new=='If you need your password reset, please contact the Administrator.':new='If the account has a valid registered email address, password-reset instructions will be sent to that address.'
    if old==new:return
    if not nodes:
        p=e if e.tag==W+'p' else e.find('w:p',NS)
        if p is None:p=E.SubElement(e,W+'p')
        r=E.SubElement(p,W+'r'); t=E.SubElement(r,W+'t');t.text=new;t.set(XML+'space','preserve');return
    # Edit text-node spans only. Every original run/property, field, bookmark and break stays.
    starts=[];pos=0
    for t in nodes:starts.append(pos);pos+=len(t.text or '')
    for tag,a,b,c,d in reversed(difflib.SequenceMatcher(None,old,new,autojunk=False).get_opcodes()):
        if tag=='equal':continue
        affected=[i for i,t in enumerate(nodes) if starts[i]<b and starts[i]+len(t.text or '')>a]
        if a==b:
            idx=next((i for i,t in enumerate(nodes) if starts[i]<=a<=starts[i]+len(t.text or '')),len(nodes)-1)
            offset=a-starts[idx];s=nodes[idx].text or '';nodes[idx].text=s[:offset]+new[c:d]+s[offset:]
        elif affected:
            first=affected[0]
            for i in reversed(affected):
                s=nodes[i].text or '';lo=max(0,a-starts[i]);hi=min(len(s),b-starts[i]);nodes[i].text=s[:lo]+(new[c:d] if i==first else '')+s[hi:]
    for t in nodes:t.set(XML+'space','preserve')
    assert txt(e)==new,(txt(e)[:100],new[:100])

def clone_clean(e):
    c=copy.deepcopy(e)
    for bad in c.xpath('.//w:bookmarkStart|.//w:bookmarkEnd|.//w:commentRangeStart|.//w:commentRangeEnd|.//w:commentReference|.//w:proofErr',namespaces=NS):bad.getparent().remove(bad)
    for x in c.iter():
        for a in list(x.attrib):
            if E.QName(a).localname in ['paraId','textId']:del x.attrib[a]
    return c

def cells(row):
    out=[]
    for c in row.findall('w:tc',NS):
        span=int(c.xpath('string(w:tcPr/w:gridSpan/@w:val)',namespaces=NS) or 1)
        out.append((c,len(out)));out.extend([(None,None)]*(span-1))
    return out

def fill_row(row,values):
    logical=cells(row)
    if len(logical)!=len(values):raise ValueError(('grid mismatch',len(logical),len(values),values[:2]))
    for i,(c,_) in enumerate(logical):
        if c is None:continue
        span=int(c.xpath('string(w:tcPr/w:gridSpan/@w:val)',namespaces=NS) or 1)
        content=' '.join(v for v in values[i:i+span] if v)
        replace_text(c,content)

def update_table(e,old,new,context):
    rows=e.findall('w:tr',NS); before_rows=old['rows']; after_rows=new['rows']
    assert len(rows)==len(before_rows),(context,'row count',len(rows),len(before_rows))
    # Existing UC templates keep every field and row, even when intermediate prose omitted N/A cells.
    is_uc=before_rows[0][0]=='UC ID and Name'
    if is_uc:
        by_label={r[0]:r for r in after_rows}
        for row,prior in zip(rows,before_rows):
            target=by_label.get(prior[0],prior)
            target=target+['']*(len(prior)-len(target))
            # Retain original secondary-actor field when revised content leaves it blank.
            if len(prior)==4 and prior[2] and not target[2]:target[2:4]=prior[2:4]
            fill_row(row,target)
        return
    matcher=difflib.SequenceMatcher(None,[key(''.join(x)) for x in before_rows],[key(''.join(x)) for x in after_rows],autojunk=False)
    for tag,a,b,c,d in reversed(matcher.get_opcodes()):
        if tag=='equal':continue
        count=min(b-a,d-c)
        for j in range(count):fill_row(rows[a+j],after_rows[c+j])
        for j in range(a+count,b):e.remove(rows[j])
        anchor=rows[a+count-1] if count else (rows[a-1] if a else None)
        for vals in after_rows[c+count:d]:
            candidates=[r for r in rows if len(cells(r))==len(vals)]
            template=candidates[-1] if candidates else rows[-1]
            nr=clone_clean(template);fill_row(nr,vals)
            if anchor is None:e.insert(list(e).index(rows[0]),nr)
            else:anchor.addnext(nr)
            anchor=nr

def adapt_new(block,docname):
    b=copy.deepcopy(block); t=b['text']
    if 'Reconciliation evidence and implementation gaps' in t:return None
    if b['kind']=='tbl' and b['rows'][0]==['Finding','Requirement retained','Implementation limitation','Status']:return None
    if t.startswith(('BF-02 and BF-03 are corrected diagrams','These notes preserve requirements','See per-cell changes and evidence')):return None
    if t.startswith('Evidence boundary'):
        b['text']='Execution evidence and current test scope';b['heading']=False
    if t.startswith('All original rounds and analysis below are historical:'):
        b['text']='The results below describe the original execution rounds: 1,307 cases, 1,187 passed, 117 failed and 3 unexecuted. The execution baseline and supporting archives have not been established. These results do not establish current-version coverage. Revised test specifications remain NOT RUN until separately executed.'
    if t.startswith('The current specifications cover'):
        b['text']='Current specifications cover automatic shift activation, consumption once at cleaning acceptance, removed manual routes, full staff refill or rejection, delayed return, Maintenance Staff outcomes and photographs, independent Housekeeping inspection, public account recovery and partial transfer receipt reconciliation. Unimplemented requirements remain in scope; new cases do not imply implementation or execution success.'
    if t.startswith('Historical references Unit_Test_Coverage'):
        b['text']='The referenced historical coverage and traceability archives are unavailable. The claimed 133 of 172 use-case coverage is not verified. Updated workbooks contain explicit requirement and implementation references for the new, unexecuted specifications.'
    if t.startswith('The following eight table dictionaries'):
        b['text']='The following dictionaries extend the existing database design for the eight V2 tables. Existing table identifiers are retained. Column types, nullability, keys, defaults, foreign keys, indexes and CHECK constraints follow the declared SQL schema. Live database verification is separate from this design specification.'
    if t.startswith('The table descriptions and inter-module counts below'):
        b['text']='The existing 49-table ERD is retained as a historical design snapshot. The current design includes 57 tables; the eight V2 tables and their detailed declarations are specified below. The schema version string 3.0.0 is shared by both snapshots and does not identify the structural revision on its own.'
    if t.startswith('Room assessment adds usable_quantity'):
        b['text']='Room assessment adds usable_quantity, assessed_at and assessed_by to supply_reservations without introducing another table.'
    if t=='Khóa, FK, index và CHECK':
        b['text']='Keys, foreign keys, indexes and CHECK constraints'
        b['heading']=False
    if t.startswith('Nguồn:'):
        b['text']=t.replace('Nguồn:','Declaration source:',1)
    if b['kind']=='tbl':
        if b['rows'][0][0]=='Cột':
            b['rows']=[['Column','Data Type','Constraints','Description']]+[[r[0],r[1],('NULL' if r[2]=='Có' else 'NOT NULL')+('; '+r[3] if r[3]!='Không khai báo' else ''),'Declared in '+r[4]] for r in b['rows'][1:]]
        elif b['rows'][0]==['Nguồn','Khai báo']:
            b['rows']=[['Source','Declaration']]+b['rows'][1:]
        for row in b['rows']:
            for i,v in enumerate(row):
                row[i]=row[i].replace('Username / Email','Username').replace('Accepts either the provisioned username address.','Accepts the provisioned username only.')
                if 'Record of Changes:' in v or 'DIAG-R01' in v:
                    row[i]='Updated role responsibilities, account recovery, automatic attendance, inventory lifecycle, maintenance outcomes and associated diagrams. Existing identifiers and historical execution results retained.'
        b['text']=norm(''.join(''.join(r) for r in b['rows']))
    return b

for name in ['Report-3_Software Requirement Specification','Report-4_Software Design Specification','Report-5.0_Test_Documentation_Completed']:
    source=O/'backup'/(name+'.docx'); z=zipfile.ZipFile(source); infos=z.infolist(); parts={n:z.read(n) for n in z.namelist()}; z.close()
    root=E.fromstring(parts['word/document.xml']);body=root.find('w:body',NS); original_children=list(body)
    data=json.loads((O/'audit'/(name+'-content-map.json')).read_text(encoding='utf8')); old=data['old'];new=data['new'];mapping={int(k):v for k,v in data['matches'].items()}
    paragraphs=[p for p in body.findall('w:p',NS) if txt(p) and not p.xpath('.//w:instrText|.//w:fldChar|.//w:hyperlink|.//w:drawing',namespaces=NS)]
    body_template=next(p for p in paragraphs if len(txt(p))>150 and not p.xpath('./w:pPr/w:pStyle',namespaces=NS))
    tables=body.findall('w:tbl',NS)
    def fresh(block):
        if block['kind']=='p':
            template=body_template
            if block.get('heading'):
                level=int(block['level'][1:]); preferred=[p for p in paragraphs if p.xpath('./w:pPr/w:pStyle/@w:val',namespaces=NS)==[f'Heading{level}']]
                if not preferred:preferred=[p for p in paragraphs if p.xpath('./w:pPr/w:pStyle/@w:val',namespaces=NS)==[str(level)]]
                if preferred:template=preferred[0]
                else:raise ValueError(('Heading template absent',name,level))
            p=clone_clean(template);replace_text(p,block['text']);return p
        cols=len(block['rows'][0]);candidates=[t for t in tables if len(cells(t.findall('w:tr',NS)[0]))==cols]
        assert candidates,(name,cols)
        # Reuse a simple unmerged template with matching grid; retain original header style and widths.
        template=min(candidates,key=lambda t:len(t.xpath('.//w:gridSpan|.//w:vMerge',namespaces=NS)))
        t=clone_clean(template);rs=t.findall('w:tr',NS);head=copy.deepcopy(rs[0]);bodyrow=copy.deepcopy(rs[1] if len(rs)>1 else rs[0])
        for r in rs:t.remove(r)
        for i,row in enumerate(block['rows']):
            nr=clone_clean(head if i==0 else bodyrow);fill_row(nr,row);t.append(nr)
        return t
    ops=difflib.SequenceMatcher(None,[key(b['text']) for b in old],[key(b['text']) for b in new],autojunk=False).get_opcodes()
    for tag,a,b,c,d in reversed(ops):
        if tag=='equal':continue
        if a<b and all(i not in mapping for i in range(a,b)):
            excluded.append({'file':name,'reason':'Original generated TOC: update via Word fields, not Markdown','before':[x['text'] for x in old[a:b]]});continue
        revised=[]
        for x in new[c:d]:
            adapted=adapt_new(x,name)
            if adapted is not None:revised.append(adapted)
            else:excluded.append({'file':name,'reason':'Audit-process content kept outside business/design report','text':x['text']})
        oldids=[i for i in range(a,b) if i in mapping];oldnodes=[original_children[mapping[i]] for i in oldids]
        # Match captions/headings with their own paragraphs before inserting surrounding explanations.
        used=set();last=None
        for j,x in enumerate(revised):
            options=[]
            for k,(i,node) in enumerate(zip(oldids,oldnodes)):
                if k in used or old[i]['kind']!=x['kind']:continue
                score=difflib.SequenceMatcher(None,key(old[i]['text']),key(x['text'])).ratio()
                if len(oldnodes)==1 and len(revised)==1:score=2
                if x['kind']=='p' and old[i].get('heading')!=x.get('heading'):score-=1
                if x['kind']=='p' and old[i]['text'].startswith('Figure')!=x['text'].startswith('Figure'):score-=1
                options.append((score,k))
            best=max(options,default=(-1,None))
            if len(options)==1 and sum(y['kind']==x['kind'] for y in revised[j:])==1:
                best=(2,options[0][1])
            if best[0]>=0.25:
                k=best[1];used.add(k);i=oldids[k];node=oldnodes[k]
                if x['kind']=='tbl':update_table(node,old[i],x,(name,a))
                else:replace_text(node,x['text'])
                last=node
            else:
                node=fresh(x)
                if last is not None:last.addnext(node)
                elif oldnodes:oldnodes[0].addprevious(node)
                else:
                    following=next((original_children[mapping[i]] for i in range(a,len(old)) if i in mapping),None)
                    if following is not None:following.addprevious(node)
                    else:body.insert(len(body)-1,node)
                last=node
        for k,node in enumerate(oldnodes):
            if k not in used:
                # Do not delete unmentioned original paragraphs: flag them for explicit review.
                unresolved.append({'file':name,'old_index':oldids[k],'text':txt(node),'reason':'Original block not paired with revised block'})
        changes.append({'file':name+'.docx','old_range':[a,b],'new_range':[c,d],'old_blocks':len(oldnodes),'new_blocks':len(revised),'before':[x['text'] for x in old[a:b]],'after':[x['text'] for x in revised]})
    for table in body.findall('w:tbl',NS):
        for cell in table.xpath('.//w:tc',namespaces=NS):
            before=txt(cell)
            if before.startswith('Link/action. Displays the same instruction for every input: the user must contact') or before in ['Invalid username/email or password.','If you need your password reset, please contact the Administrator.']:
                replace_text(cell,before)
                changes.append({'file':name+'.docx','before':before,'after':txt(cell),'source':'src/HotelOps.Api/Compact/Services/AccountInvitationService.cs:74-93; AuthService.cs:15-29'})
    if name.startswith('Report-3'):
        heading=fresh({'kind':'p','heading':True,'level':'h3','text':'3.7 Implementation Status'})
        bid=str(max([int(x) for x in root.xpath('//w:bookmarkStart/@w:id',namespaces=NS)]+[0])+1)
        start=E.Element(W+'bookmarkStart');start.set(W+'id',bid);start.set(W+'name','_heading=h.azgsc8dvewz9')
        end=E.Element(W+'bookmarkEnd');end.set(W+'id',bid)
        heading.insert(1,start);heading.append(end);body.insert(len(body)-1,heading)
        statements=[
          'Requirements in this specification remain applicable when implementation or execution evidence is incomplete. An implementation limitation does not retire the affected requirement.',
          'Authentication: the login screen specifies a 30-minute lock after five failed attempts; the implemented lock duration is 15 minutes. The 30-minute requirement remains pending reconciliation. Login, lock and logout audit events remain required; explicit application audit recording for those events is not established.',
          'Scheduling: notification to employees affected by a workday assignment remains required. Creation of assignment and audit records alone does not establish notification delivery.',
          'Asset repair: evidence used to restore asset condition must relate to the current failure. Acceptance of historical verified maintenance without correlation to that failure remains an implementation limitation.'
        ]
        for statement in statements:body.insert(len(body)-1,fresh({'kind':'p','heading':False,'text':statement}))
        changes.append({'file':name+'.docx','section':'3.7 Implementation Status','before':'TOC link existed but its target section was absent in the original master.','after':statements,'source':'AuthService.cs:29; prior findings PL-S02, BUS-I01, BUS-I02'})
    # Match images by original media SHA, not assumed OOXML numbering.
    original_md=(P/'originals'/(name+'.docx.md')).read_text(encoding='utf8'); revised_md=(R/'docs/reconciled-output'/(name+'.docx.md')).read_text(encoding='utf8')
    refs=lambda t:dict(re.findall(r'^\[(image\d+)\]:\s*<?data:image/[^;]+;base64,([^>\r\n]+)>?',t,re.M))
    oldimgs,newimgs=refs(original_md),refs(revised_md)
    relroot=E.fromstring(parts['word/_rels/document.xml.rels']); rels={e.get('Id'):posixpath.normpath('word/'+e.get('Target')) for e in relroot}
    for image_id,encoded in oldimgs.items():
        if encoded==newimgs.get(image_id):continue
        oldbytes=base64.b64decode(encoded);matches=[n for n,v in parts.items() if n.startswith('word/media/') and v==oldbytes]
        if not matches:
            image_map=json.loads((O/'audit/master-image-map.json').read_text(encoding='utf8'))
            match=next(x for x in image_map[name+'.docx'] if x['id']==image_id)
            assert match['score']<5 and match['runner_up']>match['score']+1,(name,image_id,match)
            matches=[match['media']]
        assert len(matches)==1,(name,image_id,len(matches));media=matches[0];data_bytes=base64.b64decode(newimgs[image_id]);parts[media]=data_bytes
        import io
        im=Image.open(io.BytesIO(data_bytes));width,height=im.size
        for drawing in root.xpath('//w:drawing',namespaces=NS):
            rid=drawing.xpath('.//a:blip/@r:embed',namespaces=NS)
            if not rid or rels.get(rid[0])!=media:continue
            extent=drawing.find('.//wp:extent',NS);cx=int(extent.get('cx'));cy=int(cx*height/width)
            # Keep original width unless the page height requires proportional reduction.
            max_h=7800000
            if cy>max_h:cx=int(cx*max_h/cy);cy=max_h
            extent.set('cx',str(cx));extent.set('cy',str(cy))
            for ext in drawing.xpath('.//a:xfrm/a:ext',namespaces=NS):ext.set('cx',str(cx));ext.set('cy',str(cy))
        changes.append({'file':name+'.docx','image':image_id,'media':media,'sha256':hashlib.sha256(data_bytes).hexdigest()})
    settings=E.fromstring(parts['word/settings.xml']);upd=settings.find('w:updateFields',NS)
    if upd is None:upd=E.SubElement(settings,W+'updateFields')
    upd.set(W+'val','true');parts['word/settings.xml']=E.tostring(settings,xml_declaration=True,encoding='UTF-8',standalone=True)
    parts['word/document.xml']=E.tostring(root,xml_declaration=True,encoding='UTF-8',standalone=True)
    dest=O/'final'/(name+'.docx')
    with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as out:
        for info in infos:out.writestr(info,parts[info.filename])
    Document(str(dest))
    print(dest.name,'written')

for f in (R/'docs/reconciled-output').glob('*.xlsx'):shutil.copy2(f,O/'final'/f.name)
for folder in ['srs-diagrams','sds-diagrams']:
    for f in (R/'docs/reconciled-output'/folder).glob('*'):
        if f.suffix in ['.svg','.png']:shutil.copy2(f,O/'diagram_sources'/f.name)
(O/'audit/docx-change-ledger.json').write_text(json.dumps(changes,ensure_ascii=False,indent=2),encoding='utf8')
(O/'audit/docx-unresolved-mapping.json').write_text(json.dumps(unresolved,ensure_ascii=False,indent=2),encoding='utf8')
(O/'audit/docx-excluded-process-notes.json').write_text(json.dumps(excluded,ensure_ascii=False,indent=2),encoding='utf8')
print('Changes',len(changes),'unresolved',len(unresolved),'process/TOC exclusions',len(excluded))
