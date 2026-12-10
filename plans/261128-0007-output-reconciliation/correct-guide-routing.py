from pathlib import Path
import json

root = Path('F:/Hotelops2')
plan = root / 'plans/261128-0007-output-reconciliation'
p = root / 'docs/user-guide/compact-current.md'
s = p.read_text(encoding='utf-8')
changes = []
def change(before, after, evidence):
    global s
    assert before in s, before
    s = s.replace(before, after)
    changes.append({'file': p.relative_to(root).as_posix(), 'finding': 'DOC-01', 'before': before, 'after': after, 'reason': 'Correct navigation instructions against the final router permission gate.', 'evidence': evidence})
change('; Lịch làm việc: `#workday`', '', 'frontend/src/compact/App.tsx:408,440')
change('Tình trạng phòng: `#rooms`; Buồng phòng & Bảo trì:', 'Tình trạng phòng: `#rooms`; Lịch làm việc: `#workday`; Buồng phòng & Bảo trì:', 'frontend/src/compact/App.tsx:408,440')
change('Nhân viên mở **Lịch làm việc** và kiểm tra ca được phân.', 'Nhân viên kiểm tra thông tin ca được phân qua người quản lý hoặc thông tin ca mà giao diện tài khoản cho phép xem; trang `#workday` yêu cầu quyền `SHIFT_MANAGE`.', 'frontend/src/compact/App.tsx:408,440')
change('Các mục trên vẫn chịu kiểm tra quyền và phạm vi thực tế.', 'Các mục trên vẫn chịu kiểm tra quyền và phạm vi thực tế. Màn Lịch làm việc chỉ mở khi có quyền `SHIFT_MANAGE`; không hướng dẫn nhân viên thiếu quyền truy cập hash này.', 'frontend/src/compact/App.tsx:408,440')
change('../../frontend/src/compact/app.tsx', '../../frontend/src/compact/App.tsx', 'Filesystem case and frontend/src/compact/App.tsx')
p.write_text(s, encoding='utf-8')
(plan / 'guide-routing-corrections.json').write_text(json.dumps(changes, ensure_ascii=False, indent=2), encoding='utf-8')
print('Corrected guide navigation; original historical documents unchanged by this patch.')
