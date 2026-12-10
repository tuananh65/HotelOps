# Maintenance execution and supply issuance

Outcome: warehouse can see actual staff supply issuance; maintenance assignment only targets currently in-shift technicians with idle people first. Remove incident advisory and cause-investigation functions. Maintenance staff detail supports acceptance, pre-acceptance supervisor handover, photo evidence and two repair outcomes. Successful repair is reported directly without maintenance-lead approval; unsuccessful repair needing replacement goes to lead confirmation then OM procurement.

Constraints: preserve existing historical records, branch/permission checks and independent room-readiness rules. No schema changes or Git writes. Existing dirty work preserved. Backup before database writes; use rollback clone for operational tests. API5081 PID42556 and Vite5173 PID27456 initially running.

Ownership: maintenance_backend_1416 backend and tests; supply_listing_1416 inventory listing frontend/backend; maintenance_frontend_1416 work detail/photo component; parent room-issues UI, integration, docs and browser verification. Reports in plans/reports using 261127-1416.

Acceptance: out-of-shift assignment rejected API and absent UI; idle ordering; no advisory/cause editing surfaces or callable mutation; receive/handover permissions reflect real states; both outcomes require valid evidence; success no maintenance review, failure correctly reaches lead/OM; actual material recipients/quantities visible; focused tests, solution build/tests, frontend build, live read/browser checks.

Status: completed and verified. 'Danh sách cung cấp vật tư' is implemented as actual staff issue history in warehouse transactions, from existing ledgers rather than a parallel dataset. Solution build Passed (0 warnings/errors); solution tests 326 Passed, 7 environment-dependent Skipped; frontend build Passed with two existing SignalR PURE annotation warnings; 30 frontend tests Passed; 5 maintenance SQL rollback scenarios Passed; six-role live browser checks Passed. See ../reports/implementation-261127-1416-maintenance-and-supply.md.

UI brief: Product, existing compact HotelOps desktop/mobile operational screens. Preserve current teal action colors, neutral panels, typography and small rounded controls; use amber for handover/failure, green for successful submission. Density6, motion1, variance2. Explicit status, assignee and photo report are the hierarchy; remove internal GUID/status clutter. No new visual theme.

Environment note: tools.exec_command must request require_escalated because default sandbox helper fails. First supply-list agent could not run shell and made no code edits; replacement agent has the working escalation context. This is an environment workaround, not a skill-code change.

Parent ownership addition: AdvisoryService.cs INCIDENT branch removed; IncidentAdviceText.cs and unused advisory-panel.tsx removed; AdvisoryTests.cs replaces obsolete incident sanitization test with unsupported-mode regression. Forecast/transfer analysis retained. Backend worker owns investigation removal, not these advisory files.
