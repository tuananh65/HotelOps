import sys,json,shutil,difflib,zipfile
from pathlib import Path
BASE=Path(__file__).resolve().parent
sys.path.insert(0,str(BASE/'python-deps'))
sys.path.insert(0,'C:/Users/maitu/.agents/skills/ak-document-skills/ak-docx')
from scripts.document import Document
from ooxml.scripts.pack import pack_document

doc=Document(str(BASE/'unpacked'),author='HotelOps',initials='HO')
dom=doc['word/document.xml'].dom
paras=list(dom.getElementsByTagName('w:p'))
edits=json.loads((BASE/'all-replacements.json').read_text(encoding='utf-8'))

def node_text(n):
    return ''.join(c.data for c in n.childNodes if c.nodeType==c.TEXT_NODE)
def set_text(n,s):
    for child in list(n.childNodes):n.removeChild(child)
    n.appendChild(dom.createTextNode(s))
    if s.startswith(' ') or s.endswith(' '):n.setAttribute('xml:space','preserve')
for edit in edits:
    p=paras[edit['id']];nodes=list(p.getElementsByTagName('w:t'))
    original=''.join(node_text(n) for n in nodes)
    assert original==edit['old'],(edit['id'],original)
    offsets=[];pos=0
    for n in nodes:
        t=node_text(n);offsets.append((pos,pos+len(t),n));pos+=len(t)
    # Modify only differing spans; keep unchanged runs, styles, table layout and bookmarks.
    changes=[op for op in difflib.SequenceMatcher(None,original,edit['new'],autojunk=False).get_opcodes() if op[0]!='equal']
    for _,start,end,ns,ne in reversed(changes):
        insert=edit['new'][ns:ne]
        candidates=[(a,b,n) for a,b,n in offsets if a<=start<b]
        if not candidates:candidates=[offsets[-1]]
        a,b,first=candidates[0]
        for x,y,n in reversed(offsets):
            if x<end and y>start:
                text=node_text(n);lo=max(start,x)-x;hi=min(end,y)-x
                set_text(n,text[:lo]+text[hi:])
        text=node_text(first);at=min(start-a,len(text));set_text(first,text[:at]+insert+text[at:])
    assert ''.join(node_text(n) for n in nodes)==edit['new'],edit['id']

mapping=json.loads((BASE/'diagram-replacements.json').read_text(encoding='utf-8'))
for part,image in mapping.items():shutil.copyfile(image,doc.unpacked_path/part)
doc['word/document.xml'].save()
# Preserve original metadata instead of the library's unused author infrastructure.
# The installed library lacks the schema for its generated people.xml.
shutil.copytree(BASE/'unpacked',BASE/'modified',dirs_exist_ok=True)
shutil.copyfile(doc.unpacked_path/'word/document.xml',BASE/'modified/word/document.xml')
for part,image in mapping.items():shutil.copyfile(image,BASE/'modified'/part)
from ooxml.scripts.validation.docx import DOCXSchemaValidator
validator=DOCXSchemaValidator(BASE/'modified',Path('docs/srs-revised/hotelops-srs-original.docx'),verbose=False)
assert validator.validate(),'OOXML validation failed'
target=Path('docs/srs-revised/HotelOps-SRS-Revised-2026-11-27.docx')
pack_document(BASE/'modified',target,validate=False)
print('Saved',target,'with',len(edits),'text edits and',len(mapping),'image edits')
