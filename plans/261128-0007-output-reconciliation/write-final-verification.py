from pathlib import Path
import json, collections

P=Path(__file__).resolve().parent
A=P.parent/'261127-2210-source-output-audit'
rows=json.loads((A/'audit-findings.json').read_text(encoding='utf-8'))
load=lambda n: json.loads((P/n).read_text(encoding='utf-8'))
esc=lambda s: str(s).replace('|','&#124;').replace('\n','<br>')
reviews={}
for filename in ['independent-srs-sds-review.json','independent-tests-repository-review.json','final-independent-tests-review.json']:
    for f in load(filename)['findings']:
        reviews[f['id']]=(f,filename)
aliases={'FE-D01':'BUS-D03','FE-D04':'BUS-D04','BUS-D05':'TEST-03'}
followup={'BUS-D02':'REVIEW-04','BUS-D03':'REVIEW-03','WFC-D01':'REVIEW-01','UI-D01':'REVIEW-01 / REVIEW-05','UI-D02':'REVIEW-02'}
result=[]
for row in rows:
    id=row['ID']; status='VERIFIED_DOCUMENT'; details=''; evidence=[]
    if row['Group']=='SOURCE':
        status='OPEN_SOURCE'; details='Đã ghi nhận thiếu sót và đặc tả hồi quy; không sửa source và không tuyên bố đóng lỗi.'
        evidence=['../../docs/testing/implementation-gaps.md','test-changes.json']
    elif row['Group']=='DUPLICATE_REFERENCE':
        status='ALIAS'; details='Theo trạng thái '+aliases[id]+', không tính thành finding mới.'
    elif id in ['TEST-03','BUS-I01']:
        status='UNVERIFIED'; details='Thiếu archive thực thi/harness/seed/coverage lịch sử.' if id=='TEST-03' else 'Giữ yêu cầu thông báo phân công; chưa xác minh đầy đủ producer/trigger và thực thi.'
        evidence=['final-independent-tests-review.json' if id=='TEST-03' else 'final-independent-corrections-review.json']
    elif id=='TEST-08':
        status='MATCHED_HISTORICAL'; details='1.307 ca: 1.187 Passed, 117 Failed, 3 chưa thực thi được giữ nguyên. Không xác nhận nguồn gốc thực thi lịch sử.'
        evidence=['final-independent-tests-review.json']
    else:
        f,filename=reviews.get(id,({},'')); details=f.get('assessment',f.get('evidence','')); evidence=[filename] if filename else []
        if id in followup:
            details='Đã sửa sau kiểm tra độc lập: '+followup[id]+'. Bằng chứng follow-up thay thế kết luận PARTIAL của vòng đầu.'
            evidence=['final-independent-corrections-review.json']
        if id=='FE-D03':
            details='Bổ sung Maintenance Staff, quyền người được giao, ảnh và kết quả sửa chữa; năm tham chiếu FTR-01 đã được kiểm tra độc lập trỏ đúng IT-REV-009.'
            evidence=['final-independent-tests-review.json','final-reference-verification.json']
        if id=='PL-D01':
            status='PARTIAL'; details='Đã sửa hợp đồng 57 bảng/234 FK/116 CHECK/38 trigger; bổ sung 90 cột/51 constraint/5 index của tám bảng V2. ERD 49 bảng giữ rõ phạm vi lịch sử; chưa chứng nhận ERD V2 đầy đủ hoặc live schema.'
            evidence=['final-independent-corrections-review.json','independent-srs-sds-review.json']
        if id=='DOC-01':
            status='VERIFIED_CONTENT_RENDER_UNVERIFIED'; details='Giữ sáu Markdown và ba DOCX hướng dẫn cũ dưới nhãn lịch sử; thêm hướng dẫn Compact hiện tại, sửa quyền route. Chưa render Word hoặc chạy walkthrough UI.'
            evidence=['independent-tests-repository-review.json','final-independent-corrections-review.json']
        if id=='DOCS-F01':
            status='VERIFIED_STRUCTURE_RENDER_UNVERIFIED'; details='67 separator sai đã sửa; 68 bảng năm cột đã quét. Chưa kiểm tra trình xuất/render mục tiêu.'
    result.append(dict(id=id,status=status,details=details,source=row['Evidence'],reviews=evidence))

diagram_file=P/'final-diagram-verification.json'
diagram_status='PENDING_INDEPENDENT_REVIEW' if not diagram_file.exists() else 'VERIFIED_PARTIAL_FOLLOWUP_PENDING'
if (P/'final-diagram-followup.json').exists():
    diagram_status='VERIFIED_DOCUMENT (đọc kèm follow-up cuối)'
counts=collections.Counter(r['status'] for r in result if r['status']!='ALIAS')
lines=['# 08 — Xác minh cuối và đối chiếu output','',
    'Ngày 28/11/2026. Source baseline: `5495c8503497d70d4d0e9b7282581468d783dbea`. Phạm vi: sửa output dựa trên các finding của audit; không sửa application hoặc database.','',
    'Bản cập nhật của cả bảy tài liệu được bàn giao tại [docs/reconciled-output](../../docs/reconciled-output/README.md). Các bản Downloads và [backup originals](originals/) được giữ nguyên. [07_CHANGE_LOG.md](07_CHANGE_LOG.md) ghi trước/sau và source reference; các ledger JSON giữ chi tiết từng ô và hình.','',
    '## Kết luận và giới hạn','',
    'Đã xử lý nội dung sai lệch đã xác minh và giữ các requirement chưa triển khai. Không có kết luận rằng toàn bộ corpus đã được rà soát 100%. `VERIFIED_DOCUMENT` chỉ xác nhận nội dung chỉnh sửa bằng đọc source và kiểm tra artifact, không phải chức năng đã chạy thành công. Không dùng RESOLVED cho lỗi source, kết quả lịch sử thiếu provenance hoặc kiểm tra runtime chưa chạy.','',
    '- Kiểm tra nguyên vẹn 4.269 file source/test/script/deployment trong baseline: không thay đổi, không thiếu file; bảy bản gốc và backup khớp hash.',
    '- Giữ 268 anchor SRS, 128 anchor SDS, UC/GBR ID và 129 image ID; thay sáu hình SRS và 12 hình SDS, giữ 111 hình khác nguyên byte. Bố cục hình sửa đã kiểm tra riêng; không chứng nhận ngữ nghĩa của toàn bộ 111 hình giữ lại.',
    '- Giữ 1.307 ID/kết quả test lịch sử, styles/merges và 986 công thức/cache. Thêm 216 đặc tả NOT RUN/Pending (UT 6, IT 185, FR 18, NFR 7); không chuyển chúng thành PASS.',
    '- Matrix hiện hành gồm 164 method/route. Đây là kiểm kê đặc tả quyền/API; payload, fixture và expected lỗi cụ thể của từng route vẫn cần chốt trước khi thực thi.',
    '- Đã bổ sung yêu cầu còn thiếu vào SRS/SDS/test và ghi riêng 20 lỗi source trong implementation-gaps; tất cả còn OPEN_SOURCE. BUS-I01 và TEST-03 còn UNVERIFIED.',
    '- ERD 49 bảng được ghi rõ là snapshot lịch sử; dictionary V2 và hợp đồng startup đã bổ sung. Chưa có xác minh ERD V2 toàn diện/live database.',
    '- Word/Excel renderer, phân trang Word, engine tính lại Excel, live API/DB/SMTP và kiểm thử nghiệp vụ mới: NOT RUN. Không khẳng định format hiển thị hoặc runtime đã đạt.',
    '- Một liên kết bằng chứng trong hướng dẫn demo lịch sử trỏ tới artifacts/db-import-20261118-6flow/RESULT.md hiện không có trong workspace. Giữ nguyên bản lịch sử, không tạo bằng chứng giả. Các liên kết mới được kiểm tra riêng.',
    '- Không khởi động server nền trong đợt đối chiếu; không có process do tác vụ này tạo cần dừng. Không commit/push/deploy.','',
    '## Trạng thái từng finding','',
    '48 finding chính và 3 alias. Thống kê: '+', '.join(k+'='+str(v) for k,v in sorted(counts.items()))+'.','',
    '| Finding | Trạng thái | Kết quả / tồn đọng | Source reference của audit | Bằng chứng kiểm tra |',
    '|---|---|---|---|---|']
for r in result:
    links=', '.join(f'[{f}]({f})' for f in r['reviews']) or 'Finding gốc trong audit-findings.json'
    lines.append('| '+' | '.join([r['id'],r['status'],esc(r['details']),esc(r['source']),links])+' |')
lines += ['', '## Finding bổ sung trong re-audit', '',
    '| Finding | Kết quả | Bằng chứng |','|---|---|---|',
    '| REVIEW-01–05 | VERIFIED_DOCUMENT: actor bảo trì, rationale recovery, điều kiện system activation, delayed return, Maintenance Staff attendance | [Kiểm tra độc lập](final-independent-corrections-review.json) |',
    '| REVIEW-TRACE-01 | VERIFIED: 26 hash byte sửa đúng, không dùng hash chuỗi đã normalize xuống dòng | [Manifest corrections](manifest-corrections.json), [kiểm tra độc lập](final-independent-corrections-review.json) |',
    '| GUIDE-ROUTING | VERIFIED_DOCUMENT: route #workday yêu cầu SHIFT_MANAGE, không chỉ dẫn HK Staff truy cập sai quyền | [Kiểm tra độc lập](final-independent-corrections-review.json) |',
    '| FTR-01 | VERIFIED: năm ô P35/P38/P49/P51/P55, case_scan và testcase đích đã kiểm tra độc lập | [Kiểm tra tham chiếu](final-reference-verification.json) |',
    '| DIAG-R01–06 | '+diagram_status+': sửa tám hình về consumption, automatic shifts, actor và refill; xem trạng thái chi tiết của reviewer | [Ledger](remaining-diagram-corrections.json)'+(', [kiểm tra độc lập](final-diagram-verification.json)' if diagram_file.exists() else '')+(', [follow-up input refill và bảng thay đổi](final-diagram-followup.json)' if (P/'final-diagram-followup.json').exists() else '')+' |',
    '', '## Các bước kiểm tra artifact', '',
    'Kết quả thực thi được ghi tại [artifact-checks.json](artifact-checks.json); lần kiểm tra sau sửa cuối tại [final-artifact-checks.json](final-artifact-checks.json). Các script chỉ kiểm tra tài liệu, không thay thế bộ test ứng dụng.', '',
    '| Kiểm tra | Bằng chứng |', '|---|---|',
    '| Source hash, backup, XML/ZIP, image reference, styles/formulas, database Markdown | [reconciliation-validation.json](reconciliation-validation.json) |',
    '| Anchor, figure number, UC/GBR ID, embedded PNG đúng asset | validate-reaudit.cjs; validate-sds.cjs |',
    '| Công thức tham chiếu sheet, #REF!, 216 test mới và source20 | test-formula-validate.py; test-validate.mjs |',
    '| DOCX original XML runs, styles, numbering, media và Markdown legacy | validate-guides.cjs; independent-tests-repository-review.json |',
    '| Liên kết và final byte hashes | [final-artifact-links.json](final-artifact-links.json); [delivery-manifest.json](delivery-manifest.json) |',
    '| Build / application tests / API / database | NOT RUN trong đợt sửa tài liệu. Kết quả của audit trước là bằng chứng lịch sử, không ghi thành lần chạy mới. |',
    '', '## Điều kiện để đóng các mục còn mở', '',
    'TEST-03 cần archive harness/seed/coverage đúng commit lịch sử. BUS-I01 cần chứng minh producer và delivery của thông báo bằng runtime/trigger phù hợp. Source20 cần nhiệm vụ sửa code được cho phép và test hồi quy thực thi. PL-D01 cần hoàn thiện/kiểm tra ERD V2 toàn diện và schema thực tế. Format cuối cần render Word/Excel bằng engine mục tiêu. Những việc này chưa có bằng chứng thực tế nên vẫn được ghi rõ là tồn đọng.','']
(P/'08_FINAL_VERIFICATION.md').write_text('\n'.join(lines),encoding='utf-8')
(P/'finding-disposition.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print('Wrote verification for',len(result),'records:',dict(counts))
