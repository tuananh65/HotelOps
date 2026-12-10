# Cleaning evidence screen and local restart

Outcome: remove consumable/reusable replacement panels from cleaning task details, expose photo evidence upload clearly, preserve existing inventory accounting and completion evidence rules. Apply current code to the existing local SQL-backed application and restart the project.

Scope: compact work/evidence UI, focused regression tests, database backup and compatibility verification, local API/Vite restart. No deletion of stock or historical evidence, no invented schema migration, no remote deployment/commit.

Acceptance: no material replacement panels in cleaning detail; evidence can be added and viewed under current ownership rules; completion still requires valid photos. SQL backup verified before runtime background mutations. API and frontend respond at existing 5081/5173 ports with the new build. Record real checks and limitations.

Delegation: cleaning_screen_photos owns work.tsx, cleaning-completion-report.tsx and focused tests. Parent owns database/runtime, review and docs.

Completed: UI panels removed and evidence entry restored; backend build 0 warnings/errors, 260 tests passed/19 skipped; frontend build passed and 12 focused tests passed. Database COPY_ONLY/CHECKSUM backup verified; schema remains 57 tables. Restarted API 38780:5081, Vite 27456:5173 (launcher28748). Live authenticated browser verified no material panels, photo selection/preview/cancel and mobile layout without uploading synthetic evidence or completing work. Temporary verification session revoked. See reports/implementation-261127-1222-cleaning-photos.md.
