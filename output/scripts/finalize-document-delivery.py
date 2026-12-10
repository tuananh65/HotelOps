from pathlib import Path
import sys,json,shutil,copy,zipfile,hashlib,re,collections
sys.path.insert(0,str(Path(__file__).parent/'.deps'))
from docx import Document
from lxml import etree as E
R=Path('F:/Hotelops2');O=R/'output';P=R/'plans/261128-0007-output-reconciliation';A=O/'audit'
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'};W='{'+ns['w']+'}'
for folder in ['reconciliation','intermediate','source-audit']:(A/folder).mkdir(exist_ok=True)
for f in P.iterdir():
 if f.is_file() and f.suffix in ['.md','.json','.csv']:shutil.copy2(f,A/'reconciliation'/f.name)
for f in (R/'plans/261127-2210-source-output-audit').iterdir():
 if f.is_file() and f.suffix in ['.md','.json','.csv']:shutil.copy2(f,A/'source-audit'/f.name)
for f in (R/'docs/reconciled-output').glob('*.md'):shutil.copy2(f,A/'intermediate'/f.name)
# Retain source diagram generators alongside their rendered SVG and PNG outputs.
for n in ['render-srs-diagrams.py','sds-diagrams.py','correct-remaining-diagrams.py','finalize-srs.cjs']:
 if (P/n).exists():shutil.copy2(P/n,O/'scripts'/n)
records=json.loads((P/'finding-disposition.json').read_text(encoding='utf8'))
counts=dict(collections.Counter(x['status'] for x in records))
limitations=[
 'Acceptance remains PARTIAL. All seven requested deliverables exist, but full visual page verification and complete current-ERD certification have not been achieved.',
 'Microsoft Word opened the three reports without repair mode. Field update, repagination and save completed on verification attempts; PDF export stalled and was terminated. Word save removed original bookmark names and normalised protected XML. Those normalised copies are diagnostic artifacts only; final copies retain the original XML structures and updateFields flag. Final TOC page numbers, caption fields and visual pagination are therefore UNVERIFIED.',
 'Microsoft Excel opened Report 5.1 read-only. Its activation wizard then blocked automation (HRESULT 0x800AC472); the remaining workbooks were not certified through Excel. All four workbooks parse successfully and retain verified original styles, merges, historical results, formulas and cached values. Formula recalculation and visual worksheet review remain UNVERIFIED.',
 'The 49-table ERD remains a labelled historical snapshot. Eight V2 table dictionaries were added, but a complete 57-table relationship diagram and live database reconciliation remain PARTIAL (PL-D01).',
 'Eighteen affected diagrams were replaced. Unchanged diagrams and mockups were retained; their entire semantic corpus has not been recertified. Their placement on rendered Word pages remains UNVERIFIED.',
 'Twenty previously identified source defects remain OPEN_SOURCE. BUS-I01 and TEST-03 remain UNVERIFIED. This task does not repair application defects or establish historical execution provenance.',
 'An additional verified discrepancy is retained: SRS login-screen requirement specifies a 30-minute lock after five failures; AuthService.cs line 29 implements 15 minutes. Requirement authority has not been changed to conceal this gap.',
 'No application build, automated business tests, live API, SQL database or SMTP operation was executed during this document-formatting task. 4,269 baseline source/test/script/deployment file hashes remain unchanged.'
]
office={'word_open':'all three final reports opened read-only after final SRS appendix changes; no repair mode requested','pdf_export':'STALLED; no PDF certified','field_update':'attempted successfully but Word-normalised saves rejected because original bookmarks were removed','excel_open':'Report 5.1 opened read-only; activation modal then blocked remaining workbooks','excel_error':'0x800AC472','visual_all_pages':'UNVERIFIED','recalculation':'UNVERIFIED'}
(A/'office-verification.json').write_text(json.dumps(office,indent=2),encoding='utf8')
# New audit summary inherits Report 5 cover, page geometry, styles, headers and footers.
d=Document(str(O/'backup/Report-5.0_Test_Documentation_Completed.docx'));body=d._element.body
original=list(body);sect=copy.deepcopy(body.sectPr)
p_template=next(copy.deepcopy(p._p) for p in d.paragraphs if p.text.startswith('This document covers'))
h_template=next(copy.deepcopy(p._p) for p in d.paragraphs if p.text=='I. Overall Plan')
t_template=copy.deepcopy(d.tables[0]._tbl)
for x in list(body):body.remove(x)
for x in original[:21]:body.append(copy.deepcopy(x))
body.append(sect)
def settext(e,t):
 nodes=e.xpath('.//w:t')
 if nodes:
  nodes[0].text=t
  for x in nodes[1:]:x.text=''
 else:
  p=e if e.tag==W+'p' else E.SubElement(e,W+'p');r=E.SubElement(p,W+'r');E.SubElement(r,W+'t').text=t
for p in body.findall(W+'p'):
 text=''.join(p.xpath('.//w:t/text()'))
 if text.startswith('Report 5'):settext(p,'Document Update Summary')
 if 'Hanoi' in text:settext(p,'28 November 2026')
def para(t,heading=False):
 e=copy.deepcopy(h_template if heading else p_template)
 for b in e.xpath('.//w:bookmarkStart|.//w:bookmarkEnd'):b.getparent().remove(b)
 settext(e,t);body.insert(len(body)-1,e)
def table(rows):
 t=copy.deepcopy(t_template);rs=t.findall(W+'tr');h=copy.deepcopy(rs[0]);r=copy.deepcopy(rs[-1])
 for x in rs:t.remove(x)
 for i,row in enumerate(rows):
  nr=copy.deepcopy(h if i==0 else r)
  for c,v in zip(nr.findall(W+'tc'),row):settext(c,v)
  t.append(nr)
 body.insert(len(body)-1,t)
para('I. Scope and delivery status',True)
para('This record describes the original-template update of the HotelOps SRS, SDS, Test Documentation and four test workbooks. The original DOCX and XLSX files are preserved under output/backup. Deliverables are under output/final; audit evidence, intermediate text and this summary are outside the final directory.')
para('Source reference: 5495c8503497d70d4d0e9b7282581468d783dbea. The update changes documentation only. Overall acceptance is PARTIAL, not fully verified.')
para('II. Documents and principal changes',True)
rows=[['Document','Format','Principal changes','Verification']]
for f in sorted((O/'final').glob('Report-*')):
 if f.suffix not in ['.docx','.xlsx']:continue
 if 'Report-3_' in f.name:change='Actors, use cases, rules, screens, six diagrams, recovery messages and implementation-status appendix.'
 elif 'Report-4_' in f.name:change='Architecture, twelve diagrams, V2 database dictionaries and technical contracts.'
 elif 'Report-5.0_' in f.name:change='Test scope, strategy, coverage and explicit separation of historical execution evidence.'
 else:change='Preserved historical cases/results and added unexecuted regression specifications and traceability.'
 rows.append([f.name,f.suffix[1:].upper(),change,'Package verified; rendering limitations apply.'])
table(rows)
para('III. Template and evidence preservation',True)
para('The three masters were edited as existing OpenXML packages. Unaffected package parts, styles, numbering, section properties, headers, footers, original bookmarks and embedded objects remain byte-preserved where applicable. Existing use-case table field order and secondary-actor cells are retained; new tables clone existing matching grids. All seven final packages pass ZIP/XML parsing. Markdown and scripts are excluded from output/final.')
para('The workbooks retain 1,307 historical case IDs/results and 986 formulas/caches. Added specifications total 216 (6 unit, 185 integration, 18 functional system and 7 non-functional system), with NOT RUN/Pending status. No new PASS or FAIL execution result is asserted.')
para('IV. Remaining limitations and decisions',True)
for x in limitations:para(x)
para('V. Finding disposition and traceability',True)
para('Prior finding statuses are retained without promoting open or unverified findings to RESOLVED: '+', '.join(f'{k}: {v}' for k,v in sorted(counts.items()))+'. Per-finding details and source references are preserved in output/audit/reconciliation/finding-disposition.json and 08_FINAL_VERIFICATION.md.')
para('Authentication discrepancy reference: src/HotelOps.Api/Compact/Services/AuthService.cs:29. Recovery text reference: src/HotelOps.Api/Compact/Services/AccountInvitationService.cs:74-93. The original dangling SRS TOC link to 3.7 Implementation Status is now backed by a real heading and bookmark; cached TOC pagination remains unverified.')
para('VI. Record of changes',True)
table([['Date','Change','Reason','Evidence'],['28/11/2026','Original-template DOCX update and verified XLSX copy','Restore requested deliverable format without replacing original templates','docx-change-ledger.json; docx-package-verification.json'],['28/11/2026','Recovery screen corrections and implementation-status section','Remove stale administrator-only recovery instruction; retain unmet lockout/audit/notification requirements','AccountInvitationService.cs:74-93; AuthService.cs:29'],['28/11/2026','Reject Word-normalised saves; retain strict-template copies','Native save removed bookmark names; PDF export did not finish','office-verification.json; word-normalized-attempt/']])
summary=A/'Document_Update_Summary.docx';d.save(summary)
with zipfile.ZipFile(summary) as z:assert z.testzip() is None
Document(str(summary))
manifest=[]
for f in sorted((O/'final').glob('Report-*')):
 manifest.append({'file':f.name,'bytes':f.stat().st_size,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'master':str(O/'backup'/f.name)})
(A/'final-delivery-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
(A/'08_FINAL_VERIFICATION.md').write_text('# Original-template DOCX/XLSX verification\n\nStatus: PARTIAL.\n\n'+'\n\n'.join('- '+x for x in limitations)+'\n\nSee `docx-package-verification.json`, `word-open-verification.json`, `final-delivery-manifest.json` and `reconciliation/finding-disposition.json`. Original per-finding statuses are retained.\n',encoding='utf8')
(A/'07_CHANGE_LOG.md').write_text('# Original-template update change log\n\nThe exact DOCX changes, before/after text and source references are in `docx-change-ledger.json`; original reconciliation source references and spreadsheet cell changes are in `reconciliation/07_CHANGE_LOG.md` and its ledgers.\n\nThree DOCX masters were edited in place on copies; four verified XLSX revisions were copied unchanged. Eighteen mapped diagrams were replaced. Audit-only content was excluded from business/design sections. Username-based recovery screen/messages were corrected. The missing implementation-status heading/bookmark was restored without changing the 30-minute lockout requirement.\n\nWord-normalised saves are retained only under `word-normalized-attempt/`, never as final deliverables. Full rendering and field-cache updates remain unverified.\n',encoding='utf8')
print('Summary created:',summary)
print('Deliverables:',len(manifest),'Finding statuses:',counts)
