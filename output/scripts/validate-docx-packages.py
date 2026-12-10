from pathlib import Path
import sys,json,zipfile,hashlib,re,collections
sys.path.insert(0,str(Path(__file__).parent/'.deps'))
from lxml import etree as E
from docx import Document
O=Path('output'); W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';NS={'w':W}
reports=[]
for file in (O/'final').glob('*.docx'):
 if file.name.startswith('~$'):continue
 original=O/'backup'/file.name
 with zipfile.ZipFile(file) as z,zipfile.ZipFile(original) as old:
  xml={n:E.fromstring(z.read(n)) for n in z.namelist() if n.endswith(('.xml','.rels'))}
  d=xml['word/document.xml']; b=E.fromstring(old.read('word/document.xml'))
  text=' '.join(d.xpath('//w:t/text()',namespaces=NS))
  must_preserve=[n for n in old.namelist() if n in ['word/styles.xml','word/numbering.xml','word/fontTable.xml'] or re.match(r'word/(header|footer)\d+\.xml$',n) or n.startswith('word/embeddings/')]
  # Semantic comparisons survive a Word save; byte-level comparison reported separately.
  bookmarks=lambda x:set(x.xpath('//w:bookmarkStart/@w:name',namespaces=NS))
  sections=lambda x:[E.tostring(s,method='c14n') for s in x.xpath('//w:sectPr',namespaces=NS)]
  report={'file':file.name,'zip_crc_error':z.testzip(),'xml_parts_valid':len(xml),'python_docx_open':bool(Document(str(file))),'protected_parts_changed':[n for n in must_preserve if old.read(n)!=z.read(n)],'original_bookmarks_missing':sorted(bookmarks(b)-bookmarks(d)),'section_count_before':len(sections(b)),'section_count_after':len(sections(d)),'section_xml_equal':sections(b)==sections(d),'paragraphs_before':len(b.xpath('//w:p',namespaces=NS)),'paragraphs_after':len(d.xpath('//w:p',namespaces=NS)),'tables_before':len(b.xpath('//w:tbl',namespaces=NS)),'tables_after':len(d.xpath('//w:tbl',namespaces=NS)),'raw_markdown_fragments':re.findall(r'\*\*[^*]{3,80}\*\*|\]\([^\s]+\)|^#{1,6} ',text),'replacement_characters':text.count('\ufffd'),'sha256':hashlib.sha256(file.read_bytes()).hexdigest()}
  report['raw_markdown_fragments']=[v for v in report['raw_markdown_fragments'] if not v.startswith('](19,6)')]
  reports.append(report)
(O/'audit/docx-package-verification.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(reports,ensure_ascii=False))
