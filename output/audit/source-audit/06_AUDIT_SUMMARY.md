# Tổng hợp audit — chưa hoàn tất toàn phạm vi

Đã tạo đủ sáu khung báo cáo và hợp nhất bằng chứng đã rà soát. **Chưa thể xác nhận yêu cầu audit toàn bộ đã hoàn thành**: còn source legacy, scripts/test harness, output và sơ đồ chưa semantic review đầy đủ. Không thay đổi application, DB hoặc tài liệu gốc; không commit/push.

## Số liệu có định nghĩa

- 9 nhóm module được tổng hợp, chưa nhóm nào được dùng để khẳng định end-to-end100%.
- 164 method/route,21 controller; 49 FR có mapping kế thừa. Tổng chức năng độc lập: UNVERIFIED, không lấy số endpoint thay số chức năng.
- 1307 test case lịch sử đã trích xuất và đối chiếu tổng kết; chưa chạy lại1307 ca.
- 7 input ngoài repo đã ghi hash;6 DOCX+2PDF trích xuất;129 ảnh xem contact-sheet, chỉ3 ảnh đã xem riêng. Các con số này không phải số output semantic review đầy đủ.
- Số file theo trạng thái review tại checkpoint:

| Status | Files |
| --- | --- |
| EXCLUDED_FIXTURE_EVIDENCE | 11 |
| EXCLUDED_PRIVATE_OR_BINARY | 1 |
| FULL_READ | 180 |
| INDEX_ONLY | 239 |
| INHERITED_FULL_READ | 9 |
| INVENTORIED_ONLY | 6020 |
| MECHANICAL_SNIPPET_CHECK | 5 |
| METADATA_ONLY | 2 |
| NOT_READ | 55 |
| NOT_SEMANTICALLY_REVIEWED | 664 |
| PARTIAL_READ | 2 |
| READ_FULL | 278 |
| READ_FULL_COMBINED | 1 |
| READ_PARTIAL | 5 |

## Findings đã hợp nhất

| Classification | Số bản ghi |
| --- | --- |
| OUTDATED | 19 |
| INCORRECT | 16 |
| UNVERIFIED | 2 |
| MATCHED | 1 |
| PARTIALLY IMPLEMENTED | 5 |
| INCONSISTENT | 4 |
| MISSING | 1 |

| Severity | Số bản ghi |
| --- | --- |
| High | 17 |
| Medium | 24 |
| Low | 7 |

MATCHED/UNVERIFIED không được cộng như lỗi đã xác minh. Duplicate references đã loại khỏi tổng canonical. [Danh sách JSON](audit-findings.json) giữ alias và bằng chứng.

## Kiểm chứng và ưu tiên

Backend build Passed;308 tests Passed,30 Skipped. Frontend build Passed với2warnings;24Compact tests Passed;6deployment tests Passed. Lint Failed (thiếu playwright.config.ts và formatting warnings). Không chạy mutation trên DB. Đọc [01](01_SOURCE_CODE_AUDIT.md) và logs để biết giới hạn.

Ưu tiên kiểm asset repair guard, overdue worker500, Derive ISSUE, Owner stock/room counters. Output ưu tiên Report3–5, ERD/cardinality/type, manual shift/refill/return và maintenance flows. Xem [02](02_OUTPUT_GAP_ANALYSIS.md), [03](03_TRACEABILITY_MATRIX.md), [04](04_SOURCE_CODE_ISSUES.md), [05](05_UPDATE_PLAN.md).

## Phần còn thiếu

[consolidated-coverage.csv](consolidated-coverage.csv) ghi từng file và reviewer nguồn. Source legacy chưa được kết luận dead code; còn scripts/installers/tests và output chưa đọc đủ. Các liên kết test trong FR là candidate, không phải test execution coverage. Nhiều sơ đồ chỉ xem overview, chưa kiểm method/cardinality từng mũi tên. Production schema, SMTP/AI và concurrency chưa kiểm nghiệm. Những phần này vẫn UNVERIFIED; không được tự chuyển sang MATCHED hoặc PASS.

## Checkpoint ngày 28/11/2026

Đã đọc đủ 215 file backend Compact và 140 file frontend Compact. Đây là source runtime hiện hành, chưa phải toàn repository hoặc toàn output. Trong inventory output nội bộ có 25 file full-read và 4 file partial-read; không cộng trích xuất binary, contact sheet hoặc mechanical snippet thành full semantic review. Xem [output-review-status.csv](output-review-status.csv).

Đã đối chiếu 536 trích SQL và114 mệnh đề EF với nguồn; kết quả cơ học không chứng minh catalog DB đã áp dụng. [docs-final-review.md](docs-final-review.md) ghi phạm vi ERD và lỗi67bảng Markdown. [audit-validation.json](audit-validation.json) xác nhận tập5.819file baseline và7input không đổi tại thời điểm kiểm.
