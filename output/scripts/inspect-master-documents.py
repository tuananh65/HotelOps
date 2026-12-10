from pathlib import Path
import sys, json, zipfile, hashlib, shutil, collections, re
sys.path.insert(0,str(Path(__file__).parent/'.deps'))
from lxml import etree as E
from docx import Document
R=Path('F:/Hotelops2'); O=R/'output'; P=R/'plans/261128-0007-output-reconciliation'
for n in ['final','audit','backup','diagram_sources','scripts']:(O/n).mkdir(parents=True,exist_ok=True)
NS={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main','a':'http://schemas.openxmlformats.org/drawingml/2006/main','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
def txt(e):return ''.join(e.itertext()) if False else ''.join(e.xpath('.//w:t/text()',namespaces=NS))
result=[]
for name in ['Report-3_Software Requirement Specification.docx','Report-4_Software Design Specification.docx','Report-5.0_Test_Documentation_Completed.docx']:
    f=Path('C:/Users/maitu/Downloads')/name; shutil.copy2(f,O/'backup'/f.name)
    z=zipfile.ZipFile(f); parts={n:z.read(n) for n in z.namelist()}
    root=E.fromstring(parts['word/document.xml']); doc=Document(str(f)); body=root.find('w:body',NS)
    blocks=[]
    for i,e in enumerate(body):
        kind=E.QName(e).localname
        item={'index':i,'kind':kind,'text':txt(e)}
        if kind=='tbl':item['rows']=[[txt(c) for c in row.findall('w:tc',NS)] for row in e.findall('w:tr',NS)]
        if kind=='p':
            item['style']=e.xpath('./w:pPr/w:pStyle/@w:val',namespaces=NS)
            item['images']=e.xpath('.//a:blip/@r:embed',namespaces=NS)
        blocks.append(item)
    xml_parts={n:E.fromstring(b) for n,b in parts.items() if n.endswith(('.xml','.rels'))}
    info={'file':f.name,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'parts':{n:hashlib.sha256(b).hexdigest() for n,b in parts.items()},'xml_parts_read':len(xml_parts),'paragraphs':len(root.xpath('//w:p',namespaces=NS)),'tables':len(doc.tables),'sections':[E.tostring(s,encoding='unicode') for s in root.xpath('//w:sectPr',namespaces=NS)],'styles':dict(collections.Counter(root.xpath('//w:pStyle/@w:val',namespaces=NS))),'fonts':dict(collections.Counter(root.xpath('//w:rFonts/@w:ascii',namespaces=NS))),'font_sizes':dict(collections.Counter(root.xpath('//w:sz/@w:val',namespaces=NS))),'colors':dict(collections.Counter(root.xpath('//w:color/@w:val',namespaces=NS))),'fields':root.xpath('//w:instrText/text()',namespaces=NS),'bookmarks':root.xpath('//w:bookmarkStart/@w:name',namespaces=NS),'hyperlinks':len(root.xpath('//w:hyperlink',namespaces=NS)),'merged_cells':len(root.xpath('//w:gridSpan|//w:vMerge',namespaces=NS)),'headers_footers':[n for n in parts if re.match(r'word/(header|footer)\d+\.xml$',n)],'images':[n for n in parts if n.startswith('word/media/')],'embedded':[n for n in parts if n.startswith('word/embeddings/')],'blocks':blocks}
    (O/'audit'/(f.stem+'-master-inventory.json')).write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf-8')
    result.append({k:v for k,v in info.items() if k not in ['blocks','parts','bookmarks','sections','fields']})
    print(f.name, 'blocks',len(blocks),'tables',len(doc.tables),'paragraphs',info['paragraphs'],'images',len(info['images']),'fields',len(info['fields']))
for f in Path('C:/Users/maitu/Downloads').glob('Report-5.*_Completed.xlsx'):
    shutil.copy2(f,O/'backup'/f.name)
markdown=[]
for directory in [R/'plans/261127-2210-source-output-audit',P,R/'docs/reconciled-output',R/'docs/srs',R/'docs/sds']:
    for f in directory.rglob('*.md'):
        if 'originals' in f.parts:continue
        content=f.read_text(encoding='utf-8')
        markdown.append({'file':f.relative_to(R).as_posix(),'bytes':len(content.encode()),'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'headings':re.findall(r'^#{1,6} .+',content,re.M)})
(O/'audit/master-summary.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
(O/'audit/intermediate-read-manifest.json').write_text(json.dumps(markdown,ensure_ascii=False,indent=2),encoding='utf-8')
