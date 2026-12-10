# Full source and output reconciliation

Status: in progress. Baseline: 5495c8503497d70d4d0e9b7282581468d783dbea; working tree tracked files clean at start.

## Contract
Audit implementation as it exists, independently of prior reports. Compare both directions with all discoverable output and the two supplied SRS/SDS Markdown documents. Findings require current path/symbol/line evidence. Requirements remain requirements; source is authority only for what is implemented. No application changes, database writes, commits, pushes, or deployments are authorized by this audit. Produce Vietnamese findings, inventories, traceability, change analysis and explicit review gaps.

## Scope and acceptance
- [ ] Inventory source/config/tests, every output format and supplied documents with hashes and review status.
- [ ] Establish active architecture and distinguish legacy/inactive code.
- [ ] Audit backend workflows, contracts, validations, statuses and permissions.
- [ ] Audit frontend routes/actions, API integration and tests.
- [ ] Audit database mappings/scripts and infrastructure/auth/integrations.
- [ ] Reconcile SRS/SDS and other outputs in both directions, including diagrams and binary documents.
- [x] Run safe build/tests, report failures/skips and unverified runtime claims.
- [ ] Review findings and publish an evidence-linked report with exact remaining coverage.

## Evidence rules
Mechanical indexing is not semantic review. Binary extraction is not visual diagram verification. Passing tests is not exhaustive workflow verification. Historical reports keep historical status; no silent rewriting of user documents. Current source changes since 3566a5ad are a comparison aid, not the audit boundary. Each reviewer must record files actually reviewed and explicit omissions.

## Checkpoint tiếp tục

Đã tạo sáu báo cáo 01–06, audit-findings.csv/json, consolidated-coverage.csv và ma trận test case. Trạng thái vẫn đang rà soát, không đóng audit toàn repository. Backend build Passed; 308 tests Passed/30 Skipped; frontend build Passed/2 warnings; Compact24 tests Passed; deployment6 tests Passed; lint Failed vì thiếu playwright.config.ts và formatting warnings. Không chạy lại các test SQL bị khóa môi trường bằng cách trỏ vào DB người dùng.

Kiểm tra hash 5.819 file baseline thuộc tập extension/size trong validate-audit.py và 7 input Downloads: không đổi; tracked Git diff trống. Các báo cáo chi tiết ghi phạm vi read-only SQL local đã kiểm, không suy ra deployed DB.

Công việc còn lại: đọc đủ source legacy/scripts/test harness, output và từng sơ đồ, đối chiếu expected result từng test case; hoàn thiện các actor/diagram/exception mappings đang UNVERIFIED. Các lượt bổ sung đang hoàn thiện Compact UI, backend helper và DB docs. Coverage là nguồn để tiếp tục; không đọc lại file đã full read nếu không có phát hiện mới cần kiểm chứng.
