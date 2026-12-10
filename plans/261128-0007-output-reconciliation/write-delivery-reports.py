from pathlib import Path
import json, re, collections

root = Path('F:/Hotelops2')
plan = root / 'plans/261128-0007-output-reconciliation'
audit = root / 'plans/261127-2210-source-output-audit'
findings = json.loads((audit / 'audit-findings.json').read_text(encoding='utf-8'))
def read(name, default=None):
    p = plan / name
    return json.loads(p.read_text(encoding='utf-8')) if p.exists() else default
def cell(value):
    if not isinstance(value, str):
        value = json.dumps(value, ensure_ascii=False)
    return value.replace('[', '&#91;').replace(']', '&#93;').replace('|', '&#124;').replace('\r', '').replace('\n', '<br>')

lines = ['# 07 — Nhật ký thay đổi output', '', 'Ngày 28/11/2026. Baseline source: `5495c8503497d70d4d0e9b7282581468d783dbea`.', '', 'Chỉ thay đổi tài liệu và công cụ kiểm chứng tài liệu. Không sửa application/database; không commit, push hoặc deploy. Bản gốc bảy tài liệu nằm trong [originals](originals/); bản làm việc nằm trong [reconciled-output](../../docs/reconciled-output/).', '', 'Mỗi dòng dưới đây ghi thay đổi trước/sau và căn cứ. Ledger JSON liên kết giữ nguyên chi tiết, hash và phép đối chiếu. Đọc [08_FINAL_VERIFICATION](08_FINAL_VERIFICATION.md) để biết trạng thái xác minh; một thay đổi tài liệu không đồng nghĩa lỗi source đã được khắc phục.', '']
for name, title in [('srs-changes.json','SRS'), ('sds-changes.json','SDS'), ('repository-changes.json','Tài liệu repository'), ('guide-changes.json','Hướng dẫn'), ('guide-routing-corrections.json','Hiệu chỉnh hướng dẫn theo router'), ('test-changes.json','Test Documentation và workbook'), ('reaudit-corrections.json','Hiệu chỉnh sau re-audit'), ('remaining-diagram-corrections.json','Hiệu chỉnh tám sơ đồ sau re-audit độc lập')]:
    data = read(name)
    if data is None:
        continue
    rows = data if isinstance(data, list) else data.get('changes', [])
    if name == 'test-changes.json':
        lines += [f'## {title}', '', f'{len(rows)} thay đổi từng ô/đoạn văn; bản đầy đủ máy đọc: [{name}]({name}). Giữ nguyên kết quả lịch sử, ca bổ sung chưa chạy.', '', '| Phần | Thay đổi | Chi tiết trước / sau / nguồn |', '|---|---|---|']
        for start in range(0, len(rows), 400):
            filename = f'07-test-changes-{start // 400 + 1:02}.md'
            detail = [f'# Test change details {start + 1}–{min(start + 400, len(rows))}', '', '[Main change log](07_CHANGE_LOG.md). Original evidence: [test-changes.json](test-changes.json).', '', '| STT | File / sheet / cell | Finding | Before | After | Reason / source |', '|---|---|---|---|---|---|']
            for i, row in enumerate(rows[start:start + 400], start + 1):
                location = ' / '.join(str(row.get(k, '')) for k in ['file','sheet','cell'])
                detail.append('| ' + ' | '.join(cell(x) for x in [i, location, row.get('finding', ''), row.get('before', ''), row.get('after', ''), row.get('reason', 'Reconcile expected behavior; preserve historical execution evidence.') + ' Source: ' + str(row.get('evidence', ''))]) + ' |')
            (plan / filename).write_text('\n'.join(detail) + '\n', encoding='utf-8')
            lines.append(f'| {start // 400 + 1} | {start + 1}–{min(start + 400, len(rows))} | [{filename}]({filename}) |')
        lines.append('')
        continue
    lines += [f'## {title}', '', f'Chi tiết: [{name}]({name}).', '', '| STT | Finding / vị trí | Trước | Sau | Lý do / nguồn |', '|---|---|---|---|---|']
    for i, row in enumerate(rows, 1):
        ids = row.get('id', row.get('finding', row.get('findings', '')))
        location = row.get('file', row.get('path', ''))
        location += (' / ' + str(row['cell'])) if row.get('cell') else ''
        before, after = row.get('before', ''), row.get('after', '')
        if row.get('diff'):
            before = '\n'.join(x[1:] for x in row['diff'].splitlines() if x.startswith('-') and not x.startswith('---'))
            after = '\n'.join(x[1:] for x in row['diff'].splitlines() if x.startswith('+') and not x.startswith('+++'))
        reason = row.get('reason', 'Đồng bộ mô tả với bằng chứng source; giữ requirement và kết quả lịch sử hợp lệ.')
        evidence = row.get('evidence', row.get('source', 'Xem ledger'))
        lines.append('| ' + ' | '.join(cell(x) for x in [i, f'{ids} {location}', before, after, f'{reason} Nguồn: {evidence}']) + ' |')
    lines.append('')
lines += ['## Requirement và lỗi source được giữ lại', '', 'Các finding nhóm SOURCE vẫn OPEN_SOURCE. Việc thêm [implementation gaps](../../docs/testing/implementation-gaps.md) và test hồi quy không được ghi là đã sửa application. TEST-03 và BUS-I01 thiếu bằng chứng nên vẫn UNVERIFIED. Alias được truy về finding gốc, không cộng thành lỗi mới.', '']
(plan / '07_CHANGE_LOG.md').write_text('\n'.join(lines), encoding='utf-8')
print('07_CHANGE_LOG.md generated from available ledgers:', len(lines), 'logical lines')
