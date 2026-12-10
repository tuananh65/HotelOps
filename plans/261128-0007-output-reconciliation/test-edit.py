import json,zipfile,xml.etree.ElementTree as ET,re,csv
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
PLAN=Path(__file__).resolve().parent
OUT=ROOT/'docs/reconciled-output'
AUD=ROOT/'plans/261127-2210-source-output-audit'
NS={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def read_book(file):
 z=zipfile.ZipFile(file); strings=[''.join(t.itertext()) for t in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si',NS)] if 'xl/sharedStrings.xml' in z.namelist() else []
 sheets=[]
 for i,s in enumerate(ET.fromstring(z.read('xl/workbook.xml')).findall('m:sheets/m:sheet',NS),1):
  path='xl/worksheets/sheet%d.xml'%i; root=ET.fromstring(z.read(path)); cells={}
  for c in root.findall('.//m:sheetData/m:row/m:c',NS):
   v=c.find('m:v',NS); inline=c.find('m:is',NS)
   value=(strings[int(v.text)] if c.get('t')=='s' else v.text or '') if v is not None else ''.join(inline.itertext()) if inline is not None else ''
   cells[c.get('r')]=value
  sheets.append({'name':s.get('name'),'path':path,'root':root,'cells':cells})
 return z,sheets
if __name__=='__main__':
 trace=list(csv.DictReader((AUD/'test-case-traceability.csv').open(encoding='utf-8-sig')))
 for file in OUT.glob('*.xlsx'):
  z,sheets=read_book(file)
  print(file.name,[(s['name'],len(s['cells'])) for s in sheets])
  for s in sheets:
   if s['name'] in ['Cover','Test Cases','Test Statistics']:
    print(s['name'],[(a,v[:100]) for a,v in s['cells'].items() if v][:25]);continue
   for t in trace:
    if t['file']!=file.name or t['sheet']!=s['name']:continue
    r=t['row']; text=' | '.join(s['cells'].get(c+r,'') for c in 'BCDE')
    if re.search(r'shift|refill|reconcil|repair|ms1|ms2|128|eight roles|password reset',text,re.I):
     print(s['name'],r,t['case_id'],text[:1800])
