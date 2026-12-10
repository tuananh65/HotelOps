from pathlib import Path
import json,re,hashlib,shutil,difflib

root=Path.cwd()
plan=root/'plans/261128-0007-output-reconciliation'
changes=[]
def save(path,before,after,ids,reason,evidence):
    if before==after:return
    backup=plan/'originals/repository'/path
    backup.parent.mkdir(parents=True,exist_ok=True)
    if not backup.exists():shutil.copy2(root/path,backup)
    (root/path).write_text(after,encoding='utf-8')
    changes.append(dict(file=path,findings=ids,reason=reason,source=evidence,before_sha256=hashlib.sha256(before.encode()).hexdigest(),after_sha256=hashlib.sha256(after.encode()).hexdigest(),diff=''.join(difflib.unified_diff(before.splitlines(True),after.splitlines(True),fromfile=path,tofile=path))))

for p in (root/'docs/sds').glob('database*.md'):
    before=p.read_text(encoding='utf-8');lines=before.splitlines(True);fixed=[]
    for i,line in enumerate(lines):
        if re.match(r'^\|(?:\s*:?-+:?\s*\|)+\s*$',line.strip()) and i and lines[i-1].startswith('|'):
            n=len(lines[i-1].strip().split('|'))-2
            if n==5 and len(line.strip().split('|'))-2==6:
                lines[i]='|---|---|---|---|---|\n';fixed.append(i+1)
    after=''.join(lines);ids=['DOCS-F01'] if fixed else []
    if p.name=='database.md':
        after=after.replace('inventory_documents o|--o{ request_workflows : document_id','inventory_documents o|--o| request_workflows : document_id');ids+=['DATA-D01']
    if p.name=='database-stock.md':
        after=after.replace('| `base_qty` | `AS` |','| `base_qty` | `decimal(19,6)` |');ids+=['DATA-D02']
    if after!=before:
        after+='\n<!-- Record of Changes: 28/11/2026; '+', '.join(ids)+'; sửa cấu trúc bảng/cardinality/kiểu computed theo nguồn; không xác nhận catalog live. -->\n'
    save(p.relative_to(root).as_posix(),before,after,ids,'Khôi phục số cột bảng; sửa cardinality theo UNIQUE filtered và kiểu computed theo SQL.','scripts/database/compact-v2/p0-requests.sql:32; 01_Schema.sql:453; Compact/Data/HotelOpsCompactDbContext.cs:606–609')

p='docs/srs/interfaces.md';before=(root/p).read_text(encoding='utf-8')
after='\n'.join(line.replace(', FR-ADV-001','').replace('Tồn/lô/reusable/liên chi nhánh/tư vấn','Tồn/lô/reusable/liên chi nhánh; advisory API không có thao tác tại màn này') if line.startswith('| S22 |') else line for line in before.split('\n'))
after+='\n<!-- Record of Changes: 28/11/2026; FE-D02; bỏ ánh xạ advisory khỏi S22, không xóa backend advisory. -->\n'
save(p,before,after,['FE-D02'],'Stock UI không còn advisory; backend vẫn tồn tại.','frontend/src/compact/stock.tsx; src/HotelOps.Api/Compact/Controllers/AdvisoryController.cs')

p='docs/ui/compact-ux.md';before=(root/p).read_text(encoding='utf-8');after=before
paragraphs=after.split('\n\n')
for i,t in enumerate(paragraphs):
    if t.startswith('Bổ sung giữa ca: nhân viên chủ động'):
        paragraphs[i]='Bổ sung giữa ca: nhân viên gửi yêu cầu đến thủ kho. Thủ kho tiếp nhận rồi cấp đủ chính yêu cầu hoặc từ chối; xác nhận cấp mới xuất kho và tăng số dư nhân viên trong cùng transaction. Không có bước OM hoặc giám sát duyệt refill mới. Yêu cầu, tiếp nhận và ghi chú không làm tăng vật tư. Chứng từ cấp một phần trong lịch sử vẫn giữ nguyên. Bổ sung hàng cho kho là luồng riêng, OM duyệt trước khi kho ghi nhận hàng thực nhận.'
    if t.startswith('Hết giờ hoặc kết thúc ca, tự hoàn trả'):
        paragraphs[i]='HK Staff không tự bị đóng ca khi hết giờ. Sau kết thúc ca thủ công hợp lệ, hệ thống lên lịch hoàn trả sau 5 phút; tác vụ đồng bộ ghi nhận khi đến hạn hoặc lần chạy tiếp theo. Không cộng kho ngay lúc kết ca. Chỉ đóng phân bổ sau xử lý hoàn trả; đồ sạch/bẩn/hỏng giữ trạng thái tương ứng, không ghi nhận lại khi chạy lặp. Không có bước xác nhận nhận trả riêng của thủ kho.'
    if t.startswith('Hệ thống đồng bộ trước các API'):
        paragraphs[i]=t.replace('Hết giờ tự kết thúc;','Ngoại trừ HK Staff theo quyết định 27/11 bên dưới, hết giờ tự kết thúc;')
after='\n\n'.join(paragraphs)
after+='\n\n## Record of Changes — 28/11/2026\n\nĐồng bộ phần hướng dẫn đầu tài liệu với quyết định cuối ngày 27/11: refill cấp đủ hoặc từ chối, HK kết ca thủ công và hoàn trả theo lịch sau 5 phút. Các ghi chú lịch sử bên dưới không thay thế quyết định mới khi có mâu thuẫn. Nguồn: `RequestWorkflowService.Actions.cs`, `StaffSupplyService.Return.cs`, `ShiftExpiryService.cs`.\n'
save(p,before,after,['BUS-D04','FE-D04'],'Loại hướng dẫn hiện hành mâu thuẫn mà không viết lại dữ liệu/lịch sử.','src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs; StaffSupplyService.Return.cs; ShiftExpiryService.cs')

findings=json.loads((root/'plans/261127-2210-source-output-audit/audit-findings.json').read_text(encoding='utf-8'))
gap='''# Requirement và lỗi implementation còn mở

Record of Changes: 28/11/2026 — bổ sung từ audit source baseline `5495c8503497d70d4d0e9b7282581468d783dbea`. Chỉ cập nhật tài liệu; chưa sửa application hoặc DB.

Các requirement hợp lệ vẫn giữ nguyên. Mô tả hiện trạng không được dùng để hợp thức hóa lỗi source. Các ca hồi quy đề xuất trong Test Documentation là NOT RUN cho đến khi có execution evidence đúng phiên bản. Kết quả build/test trước đó không xác minh các phản ví dụ chưa được tái hiện.

| Finding | Requirement / rủi ro | Bằng chứng source | Trạng thái |
|---|---|---|---|
'''
for r in findings:
    if r['Group'] not in {'SOURCE','UNVERIFIED'}:continue
    vals=[r['ID'],r['Current']+'; '+r['Correction'],r['Evidence'],'OPEN_SOURCE' if r['Group']=='SOURCE' else 'UNVERIFIED']
    gap+='| '+' | '.join(x.replace('|','\\|').replace('\n',' ') for x in vals)+' |\n'
(root/'docs/testing/implementation-gaps.md').write_text(gap,encoding='utf-8')
changes.append(dict(file='docs/testing/implementation-gaps.md',findings=[r['ID'] for r in findings if r['Group'] in {'SOURCE','UNVERIFIED'}],reason='Giữ requirement và source defects công khai, không đóng bằng sửa tài liệu.',source='audit-findings.json và evidence từng hàng',before='Không có danh sách source gaps hợp nhất',after=gap))
for p in ['docs/SRS_HotelOps.md','docs/SDS_HotelOps.md']:
    before=(root/p).read_text(encoding='utf-8')
    after=before+'\n\n## Record of Changes — 28/11/2026\n\nĐối chiếu bổ sung với source baseline `5495c8503497d70d4d0e9b7282581468d783dbea`: sửa output theo finding đã xác minh, giữ các snapshot và kết quả kiểm tra lịch sử đúng ngữ cảnh. [Requirement/lỗi implementation còn mở](testing/implementation-gaps.md) là giới hạn áp dụng cho các nhãn đầy đủ source, không phải xác nhận chức năng không có lỗi. [Change log và verification](../plans/261128-0007-output-reconciliation/07_CHANGE_LOG.md). Không thay đổi source hoặc cấp quyền mới.\n'
    save(p,before,after,['PL-S02','BUS-I01','BUS-I02'],'Gắn requirement còn mở và revision record vào hai tài liệu sở hữu.','docs/testing/implementation-gaps.md')
(plan/'repository-changes.json').write_text(json.dumps(changes,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'changed_files':len(changes),'tables_fixed':sum(len(re.findall(r'^-\|---\|---\|---\|---\|---\|---\|',r.get('diff',''),re.M)) for r in changes)},ensure_ascii=False))
