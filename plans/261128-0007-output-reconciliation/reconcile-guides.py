"""Add scope notices without reserializing historical Word runs or package parts."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape
import hashlib
import json
import re
import shutil
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
PLAN = Path(__file__).resolve().parent
GUIDES = ROOT / 'docs/user-guide'
BACKUPS = PLAN / 'originals/repository/docs/user-guide'
BACKUPS.mkdir(parents=True, exist_ok=True)
NOTICE = ('TÀI LIỆU LỊCH SỬ — 18/11/2026. Nội dung bên dưới được bảo tồn để đối chiếu; '
          'không phải hướng dẫn thao tác Compact hiện tại. URL Cacao, bước mở ca thủ công, '
          'quy trình duyệt vật tư/bảo trì và dữ liệu thử cũ không được coi là hiện hành. '
          'Kết quả kiểm thử, ID và ảnh lịch sử không xác nhận hệ thống hiện tại đã chạy đạt.')
REVISION = ('Record of Changes — 28/11/2026: thêm nhãn phạm vi lịch sử và liên kết hướng dẫn '
            'Compact; giữ nguyên toàn bộ nội dung gốc bên dưới. Chưa chạy lại E2E/database.')
POINTER = 'Hướng dẫn hiện hành: docs/user-guide/compact-current.md (cùng thư mục với bản Word).'
SOURCES = [
    'frontend/src/main.tsx:3', 'frontend/src/compact/app.tsx:103',
    'frontend/src/compact/workday.tsx:118',
    'src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs:98',
    'src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs:10',
    'src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs:26',
    'frontend/src/compact/cleaning-completion-report.tsx:53',
    'frontend/src/compact/asset-replacement.tsx:27',
]
changes = []
validation = []
def digest(data):
    return hashlib.sha256(data).hexdigest()

for path in sorted(GUIDES.iterdir()):
    if path.suffix not in ('.md', '.docx') or path.name == 'compact-current.md':
        continue
    backup = BACKUPS / path.name
    if not backup.exists():
        shutil.copy2(path, backup)
    original = backup.read_bytes()
    if path.suffix == '.md':
        prefix = f'> **{NOTICE}**\n>\n> Đọc [hướng dẫn HotelOps Compact hiện hành](compact-current.md) trước khi thao tác.\n>\n> {REVISION}\n\n'.encode('utf-8')
        expected = prefix + original
        path.write_bytes(expected)
        assert path.read_bytes()[len(prefix):] == original
        validation.append({'file': str(path.relative_to(ROOT)), 'original_bytes_preserved': True})
    else:
        # The explicit preservation contract requires byte-identical existing XML runs.
        # Only prepend new XML; do not rebuild the original document via a high-level exporter.
        with ZipFile(backup) as src:
            document = src.read('word/document.xml')
            rels = src.read('word/_rels/document.xml.rels')
            rid = 'rIdCompactCurrentGuide'
            assert rid.encode() not in rels
            def paragraph(text, bold=False):
                props = '<w:rPr><w:b/></w:rPr>' if bold else ''
                return f'<w:p><w:r>{props}<w:t>{escape(text)}</w:t></w:r></w:p>'
            additions = paragraph(NOTICE, True) + paragraph(REVISION)
            additions += ('<w:p><w:hyperlink xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
                          f'r:id="{rid}"><w:r><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/>'
                          '</w:rPr><w:t>' + escape(POINTER) + '</w:t></w:r></w:hyperlink></w:p>')
            additions += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
            start = re.search(rb'<w:body\b[^>]*>', document).end()
            amended = document[:start] + additions.encode('utf-8') + document[start:]
            relation = (f'<Relationship Id="{rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" '
                        'Target="compact-current.md" TargetMode="External"/>').encode()
            end = rels.rfind(b'</')
            amended_rels = rels[:end] + relation + rels[end:]
            with ZipFile(path, 'w') as dst:
                for info in src.infolist():
                    data = amended if info.filename == 'word/document.xml' else amended_rels if info.filename == 'word/_rels/document.xml.rels' else src.read(info.filename)
                    dst.writestr(info, data)
        with ZipFile(backup) as src, ZipFile(path) as dst:
            assert src.namelist() == dst.namelist()
            changed_parts = [name for name in src.namelist() if src.read(name) != dst.read(name)]
            assert changed_parts == [name for name in src.namelist() if name in ('word/document.xml', 'word/_rels/document.xml.rels')]
            assert dst.read('word/document.xml').replace(additions.encode('utf-8'), b'', 1) == document
            assert dst.read('word/_rels/document.xml.rels').replace(relation, b'', 1) == rels
            for name in dst.namelist():
                if name.endswith(('.xml', '.rels')):
                    ET.fromstring(dst.read(name))
            validation.append({'file': str(path.relative_to(ROOT)), 'zip_crc': dst.testzip(), 'xml_wellformed': True,
                               'changed_parts': changed_parts, 'original_runs_xml_and_other_parts_byte_identical': True,
                               'render': 'UNVERIFIED: no soffice renderer on PATH; original page content is preceded by notice and page break'})
    changes.append({'finding': 'DOC-01', 'file': str(path.relative_to(ROOT)),
                    'before': 'Historical 18 November guide/data/test content presented without a prominent Compact scope boundary.',
                    'after': NOTICE + ' ' + POINTER + ' ' + REVISION,
                    'reason': 'Preserve historical evidence and prevent obsolete routes and workflow instructions from being treated as current.',
                    'source_refs': SOURCES, 'backup': str(backup.relative_to(ROOT)),
                    'before_sha256': digest(original), 'after_sha256': digest(path.read_bytes())})

guide = GUIDES / 'compact-current.md'
body = guide.read_text(encoding='utf-8')
for link in re.findall(r'\]\(([^)]+)\)', body):
    assert (guide.parent / link.split('#')[0]).exists(), link
assert '\ufffd' not in body
changes.append({'finding': 'DOC-01', 'file': str(guide.relative_to(ROOT)), 'before': 'No current Compact-specific guide in docs/user-guide.',
                'after': body, 'reason': 'Provide source-backed navigation and steps without relabeling historical guides as current.',
                'source_refs': SOURCES, 'after_sha256': digest(guide.read_bytes())})
report = {'finding': 'DOC-01', 'status': 'PARTIALLY_RESOLVED', 'changes': changes, 'validation': validation,
          'current_guide_links': 'PASS', 'build': 'Not Run: documentation-only', 'application_tests': 'Not Run',
          'api_database': 'Not Run', 'ooxml_schema_validation': 'UNVERIFIED: skill DOCXSchemaValidator import failed because lxml is not installed in available Python.',
          'limits': ['Historical instructions remain intentionally preserved below notices; not fully rewritten or re-executed.',
          'Full OOXML XSD validation unavailable: ModuleNotFoundError for lxml. ZIP CRC, XML parsing and exact preservation checks passed.',
          'No renderer available on PATH; Word visual layout and relative-link launching remain unverified.',
          'No current account, environment, or six-flow E2E verification; no new PASS results claimed.']}
(PLAN / 'guide-changes.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
lines = ['# Đối chiếu hướng dẫn người dùng — DOC-01', '', 'Trạng thái: **PARTIALLY_RESOLVED**.', '',
         'Đã thêm hướng dẫn Compact theo source; gắn nhãn lịch sử và liên kết ở đầu sáu Markdown, ba Word. Nội dung gốc giữ nguyên; không chuyển kết quả mong đợi hoặc test cũ thành PASS.', '',
         '## Before / after / reason / source', '']
for row in changes:
    lines.extend([f"### {row['file']}", '', f"- Before: {row['before']}",
                  '- After: thêm nhãn phạm vi và pointer; hoặc tạo hướng dẫn Compact theo source (toàn văn trong guide-changes.json).',
                  f"- Reason: {row['reason']}", '- Source: ' + '; '.join(row['source_refs']),
                  '- Backup: ' + row.get('backup', 'New file; no prior content.'), ''])
lines.extend(['## Kiểm chứng và giới hạn', '',
              '- Markdown: phần nguyên bản giữ nguyên từng byte sau thông báo; liên kết trong hướng dẫn mới tồn tại.',
              '- Word: ZIP CRC và XML well-formed đạt; chỉ document.xml và relationships thay đổi. Gỡ đúng phần chèn sẽ khôi phục XML gốc byte-for-byte; tất cả phần còn lại giữ nguyên, gồm ảnh, styles, numbering, headers và footers.',
              '- OOXML XSD: UNVERIFIED. Không nhập được DOCXSchemaValidator của skill vì Python thiếu lxml (ModuleNotFoundError). Kiểm tra XML well-formed không thay thế xác thực toàn bộ schema.',
              '- Chèn thông báo và ngắt trang trước nội dung gốc; phân trang/render Word chưa xác minh. Không tuyên bố giữ nguyên số trang.',
              '- Build / application tests / API / database: Not Run (chỉ sửa tài liệu).',
              '- DOC-01 giữ PARTIALLY_RESOLVED vì legacy chưa viết lại toàn bộ và chưa chạy lại đủ sáu luồng, chưa kiểm tra Word trực quan.', ''])
(PLAN / 'guide-changes.md').write_text('\n'.join(lines), encoding='utf-8')
print(json.dumps({'changes': len(changes), 'validation': validation}, ensure_ascii=False))
