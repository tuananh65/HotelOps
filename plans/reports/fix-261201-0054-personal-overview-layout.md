# Personal overview layout fix

- Cause: shared two-column metric-card layout put MetricHeading beside a wide query-state wrapper, squeezing and overlapping text.
- Fix: scoped vertical personal-work-card layout; responsive card grid; wrapped task titles and preserved status badges and links.
- Changed: frontend/src/compact/personal-overview.tsx, frontend/src/compact/dashboard-colors.css, frontend/tests/compact-personal-overview-layout.mjs, docs/ui/compact-ux.md.
- Browser reproduction failed before the fix at 1855px. After the fix, 1855/1280/768/375px passed using intercepted API fixtures, with no business writes. Desktop and mobile screenshots visually inspected under .artifacts/personal-overview-layout/.
- Frontend build: PASS. Two existing SignalR PURE annotation warnings remain.
- Scoped formatting: PASS. Global lint: FAIL on six unchanged files: account-management.tsx, api.ts, page-title.tsx, reset-password-form.tsx, compact-account-management.mjs, compact-admin-email-reset.mjs.
- Backend build/tests and live database/API behavior: not run; no backend or database changes.
- Existing Vite PID 24436 on port 5173 reused. Both attempted launches exited; no new server retained.
- Commit d8fe4867 published to main. AWS rollout not yet verified. AgentWiki publish skipped.
