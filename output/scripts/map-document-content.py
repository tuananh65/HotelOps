from pathlib import Path
import sys, re, json, difflib, unicodedata
sys.path.insert(0,str(Path(__file__).parent/'.deps'))
from markdown_it import MarkdownIt
P=Path('plans/261128-0007-output-reconciliation'); O=Path('output')
md=MarkdownIt('commonmark').enable('table')
def inline(t):
    if t.type=='image':return ''
    if t.children:
        return ''.join(inline(c) for c in t.children)
    if t.type in ['text','code_inline']:return t.content
    if t.type in ['softbreak','hardbreak']:return ' '
    if t.type=='html_inline':return ' ' if re.match(r'<br',t.content,re.I) else ''
    return ''
def norm(s):return re.sub(r'\s+',' ',unicodedata.normalize('NFKC',s)).strip()
def key(s):return re.sub(r'\s+','',norm(s)).replace('**','').casefold()
def parse(file):
    text=file.read_text(encoding='utf-8-sig')
    text=re.sub(r'\s*\{#.*$', '',text,flags=re.M)
    tokens=md.parse(text); out=[]; i=0
    while i<len(tokens):
        t=tokens[i]
        if t.type=='table_open':
            rows=[]; i+=1
            while tokens[i].type!='table_close':
                if tokens[i].type=='tr_open': rows.append([])
                if tokens[i].type=='inline': rows[-1].append(norm(inline(tokens[i])))
                i+=1
            out.append({'kind':'tbl','rows':rows,'text':norm(''.join(''.join(r) for r in rows))})
        elif t.type=='inline':
            s=norm(inline(t))
            if s: out.append({'kind':'p','text':s,'heading':tokens[i-1].type=='heading_open','level':tokens[i-1].tag if tokens[i-1].type=='heading_open' else None})
        i+=1
    return out
if __name__=='__main__':
    for name in ['Report-3_Software Requirement Specification','Report-4_Software Design Specification','Report-5.0_Test_Documentation_Completed']:
        inv=json.loads((O/'audit'/(name+'-master-inventory.json')).read_text(encoding='utf8'))
        old=parse(P/'originals'/(name+'.docx.md')); new=parse(Path('docs/reconciled-output')/(name+'.docx.md'))
        wb=[b for b in inv['blocks'] if b['kind'] in ['p','tbl'] and norm(b['text'])]
        oldkeys=[key(b['text']) for b in old]; wkeys=[key(b['text']) for b in wb]
        sm=difflib.SequenceMatcher(None,oldkeys,wkeys,autojunk=False); matches={}
        for a,b,n in sm.get_matching_blocks():
            for j in range(n):matches[a+j]=wb[b+j]['index']
        mismatches=[{'md':old[a:a+n],'word':wb[b:b+m]} for tag,a,ae,b,be in sm.get_opcodes() if tag!='equal' for n,m in [(ae-a,be-b)]]
        report={'file':name,'old':old,'new':new,'matches':matches,'mismatches':mismatches}
        (O/'audit'/(name+'-content-map.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        print(name,'MD blocks',len(old),'Word',len(wb),'mapped',len(matches),'mismatch groups',len(mismatches))
        for x in mismatches[:5]:print('MD',[(b['kind'],b['text'][:100]) for b in x['md'][:2]],'WORD',[(b['kind'],b['text'][:100]) for b in x['word'][:2]])
