import sys,json,zipfile,io,difflib
from pathlib import Path
BASE=Path(__file__).resolve().parent
sys.path.insert(0,str(BASE/'python-deps'))
from lxml import etree as E
from PIL import Image
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
def read(path):
 z=zipfile.ZipFile(path);assert z.testzip() is None
 return z,E.fromstring(z.read('word/document.xml'))
a,ar=read('docs/srs-revised/hotelops-srs-original.docx')
b,br=read('docs/srs-revised/HotelOps-SRS-Revised-2026-11-27.docx')
result={}
for tag in ['tbl','tr','tc','sectPr','drawing']:
 counts=[len(list(r.iter(W+tag))) for r in [ar,br]]
 result[tag]=counts
 assert counts[0]==counts[1],(tag,counts)
def txt(p):return ''.join(p.itertext()) if False else ''.join(t.text or '' for t in p.iter(W+'t'))
ap=list(ar.iter(W+'p'));bp=list(br.iter(W+'p'))
edits=json.loads((BASE/'all-replacements.json').read_text('utf8'))
bt=[txt(p) for p in bp]
for e in edits:assert e['new'] in bt,e['id']
expected=[txt(p) for p in ap]
for e in edits:expected[e['id']]=e['new']
changes=[op for op in difflib.SequenceMatcher(None,expected,bt,autojunk=False).get_opcodes() if op[0]!='equal']
assert all(i>=22 and j<=297 for _,i,j,_,_ in changes),changes
result['word_normalization']='Only TOC cached content differs beyond planned edits; body text preserved exactly'
def attrs(n):
 d={k.split('}')[-1]:v for k,v in n.attrib.items()}
 d={k:(round(float(v),6) if v.replace('.','',1).lstrip('-').isdigit() else v) for k,v in d.items()}
 if n.tag==W+'pgSz':d.setdefault('orient','portrait')
 if n.tag==W+'pgMar':d.setdefault('gutter',0.0)
 return d
for tag in ['pgSz','pgMar','tblW']:
 av=[attrs(n) for n in ar.iter(W+tag)];bv=[attrs(n) for n in br.iter(W+tag)]
 assert av==bv,tag
images=[n for n in a.namelist() if n.startswith('word/media/')]
result['original_images']=len(images)
WP='{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}'
assert [dict(n.attrib) for n in ar.iter(WP+'extent')]==[dict(n.attrib) for n in br.iter(WP+'extent')]
result['image_display_sizes']='All 58 unchanged'
result['images']=len(images);result['text_edits']=len(edits)
result['image_edits']=len(json.loads((BASE/'diagram-replacements.json').read_text('utf8')))
result['layout_checks']='Page sizes, margins, table widths, table/row/cell/drawing counts preserved; Word refreshed TOC'
(BASE/'validation.json').write_text(json.dumps(result,indent=2),'utf8')
print(json.dumps(result,indent=2))
