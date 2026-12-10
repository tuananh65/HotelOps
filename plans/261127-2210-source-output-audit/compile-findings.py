from pathlib import Path
import csv,json,re,collections
out=Path('plans/261127-2210-source-output-audit')
fields=['ID','Module','Output_File','Location','Current','Implementation','Evidence','Classification','Severity','Correction']
findings=json.loads((out/'test-document-findings.json').read_text(encoding='utf-8'))
for r in findings:
 if r['ID']=='TEST-02':r['Location']='97,129,224';r['Evidence']=r['Evidence'].replace(':130',':129')
 r['Group']='OUTPUT'
for name,prefix in [('platform-review.md','PL'),('frontend-review.md','FE'),('business-review.md','BUS')]:
 for line in (out/name).read_text(encoding='utf-8-sig').splitlines():
  if not re.match(r'\| (PL|FE|BUS)-[SDI]\d+',line):continue
  c=[s.strip() for s in re.split(r'(?<!\\)\|',line.strip())[1:-1]]
  r={k:'' for k in fields};r['ID']=c[0];r['Group']='SOURCE' if '-S' in c[0] else 'UNVERIFIED' if '-I' in c[0] else 'OUTPUT'
  if prefix in ['PL','FE']:
   r.update(zip(fields,[c[0],c[1],c[2],c[2],c[3],c[4],name+'; '+c[4],c[5],c[6],c[7]]))
  elif '-D' in c[0]:
   r.update(zip(fields,[c[0],'Nghiệp vụ Compact',c[1],c[1],c[2],c[3],name+'; '+c[3],c[4],c[5],c[6]]))
  else:
   r.update(zip(fields,[c[0],'Nghiệp vụ Compact',c[1],c[1],c[2],c[2],name+'; '+c[1],c[3],c[4],c[5]]))
  findings.append(r)
# Same output location and root cause: retain one canonical finding, preserve aliases.
merge={'FE-D01':'BUS-D03','FE-D04':'BUS-D04','BUS-D05':'TEST-03'}
for r in findings:
 if r['ID'] in merge:r['Group']='DUPLICATE_REFERENCE';r['Correction']='Xem '+merge[r['ID']]+'. '+r['Correction']
for r in findings:
 if r['ID']=='FE-S03':r['Evidence']+='; frontend-lint.log (exit 2, missing playwright.config.ts)';r['Correction']+=' Đã chạy npm run lint: Failed.'
 if r['ID']=='PL-D02':r['Evidence']+='; diagrams/sds-image3.png đã xem ở kích thước gốc'
canonical=[r for r in findings if r['Group']!='DUPLICATE_REFERENCE']
(out/'audit-findings.json').write_text(json.dumps(findings,ensure_ascii=False,indent=2),encoding='utf-8')
with (out/'audit-findings.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.DictWriter(f,fieldnames=fields+['Group']);w.writeheader();w.writerows(findings)
def table(rows):
 lines=['| ID | Module | Output/File | Vị trí | Nội dung hiện tại | Source Code thực tế | Evidence | Classification | Severity | Đề xuất |','|---|---|---|---|---|---|---|---|---|---|']
 for r in rows:lines.append('| '+' | '.join(str(r[k]).replace('|','\\|').replace('\n',' ') for k in fields)+' |')
 return '\n'.join(lines)
header='Baseline source: `5495c8503497d70d4d0e9b7282581468d783dbea`, workspace `F:/Hotelops2`, ngày 27/11/2026 (Asia/Bangkok). Báo cáo đang được bổ sung; chưa ký xác nhận rà soát toàn bộ repository. Không thay đổi source, database hoặc output gốc.'
(out/'02_OUTPUT_GAP_ANALYSIS.md').write_text('# 02 — Sai lệch source và output\n\n'+header+'\n\n## Findings đã có bằng chứng\n\n'+table([r for r in canonical if r['Group']=='OUTPUT'])+'\n\n## Quy tắc đối chiếu hai chiều\n\nSource → output: invitation worker, API bổ sung, actor nhân viên bảo trì và luồng ca/vật tư mới cần phản ánh trong Report3–5. Output → source: thao tác start ca, reconcile supplies thủ công và supervisor duyệt refill đã không còn tương ứng luồng mới. Không suy tất cả phần khác trong tài liệu đều sai. Bảng endpoint hiện hành 164 route là phần đã khớp.\n\nCác yêu cầu audit đăng nhập/đăng xuất và các nghi vấn thông báo phân ca được giữ như implementation gap/UNVERIFIED ở [04](04_SOURCE_CODE_ISSUES.md), không tự sửa requirement cho khớp code.\n\n## Inventory và trạng thái\n\nXem `output-inventory.csv`, `binary-extraction.json`, `embedded-images.json`, `external-inputs.json` và `test-case-traceability.csv`. Inventory cơ học không phải số output đã semantic review. Hướng dẫn Word legacy đã trích xuất; các ảnh liên hệ ở `diagrams/` được phân loại riêng với text. Báo cáo lịch sử có ngày/baseline không bị coi là sai chỉ vì chứa kết quả cũ.\n',encoding='utf-8')
(out/'04_SOURCE_CODE_ISSUES.md').write_text('# 04 — Lỗi source và khoảng trống implementation\n\n'+header+'\n\n## Phát hiện từ source và test tooling\n\nCác lỗi logic dưới đây có bằng chứng static; chỉ lint đã được tái hiện bằng lệnh thực. Không tuyên bố đã tái hiện qua HTTP/SQL các lỗi có điều kiện dữ liệu.\n\n'+table([r for r in canonical if r['Group']=='SOURCE'])+'\n\n## Nghi vấn chưa đủ bằng chứng\n\n'+table([r for r in canonical if r['Group']=='UNVERIFIED'])+'\n\n## Không nâng quan sát thành lỗi\n\n- ResourceDto reflection hoặc token sessionStorage tự nó không chứng minh dữ liệu bí mật bị lộ. Cần kiểm field filter và đường thực tế.\n- Legacy controller còn source không có nghĩa đang được host; controller filter loại namespace ngoài Compact.\n- DateOnly dùng UTC+7 chỉ gây lỗi được mô tả khi chi nhánh dùng timezone khác; chưa xác minh timezone production.\n- Không xóa hoặc bật lại OPERATIONAL dựa trên report cũ; cần giữ quyết định sản phẩm và phân biệt engine/history còn tồn tại với create/mutate bị chặn.\n- FK/check trong SQL có thể tồn tại dù EF không mô tả toàn bộ metadata. Cần catalog live để kết luận schema triển khai.\n',encoding='utf-8')
metrics={'findings_canonical':len(canonical),'classification':dict(collections.Counter(r['Classification'] for r in canonical)),'severity':dict(collections.Counter(r['Severity'] for r in canonical)),'group':dict(collections.Counter(r['Group'] for r in canonical)),'duplicate_references':merge}
(out/'finding-counts.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2),encoding='utf-8');print(metrics)

