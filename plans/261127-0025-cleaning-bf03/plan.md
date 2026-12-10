# Cleaning completion and BF-03

Outcome: replace housekeeping execution checklist with a validated photo completion report; consume room norms atomically on first cleaning start without duplicate stock issue; retain inspection/rework, refill, partial issue and returns. Preserve automatic shift activation and finish the existing cleaning-start repair.

Constraints: no schema changes, commits or push; no fabricated completion of real work. Existing in-progress work and historical evidence must remain valid and traceable. Scope includes the affected shared material/file contracts as explicitly requested.

Evidence: work 690 has the user's open timer; attempting work 692 previously hit the unique active-timer index. Regression now passes with an explicit business error. Current supply implementation snapshots at shift activation, issues per task, reserves at acceptance and consumes manually assessed placements at completion. This differs from BF-03's initial shift kit; user decision requested before changing issuance policy.

- [x] Read user attachment and prior plan; reconcile running processes (frontend PID 24308 port 5173, main API stopped for build).
- [x] AgentKit routing and independent source audit delegated.
- [x] Audit schema, material writers, attachment permissions and affected consumers.
- [x] Implement photo completion and remove cleaning-only checklist gates/UI; preserve inspection and maintenance.
- [x] Implement approved initial issue/first-start consumption policy, retry and legacy-work handling.
- [x] Finish active-work guidance and remove manual shift-start callsites.
- [x] Focused SQL/API/browser tests, full build/tests, independent review.
- [x] Update behavior docs/report, restart local API and verify health.

Delivery report: [implementation and verification](../reports/implementation-261127-cleaning-bf03.md), including explicit remaining verification limits. Main /health returns status=ok; frontend HTTP200.

Acceptance includes valid/invalid photos, assignment authorization, immutable submitted evidence, inspection/rework history, sufficient/insufficient materials, retry/concurrency/rollback, refill and returns, no duplicate warehouse deduction. Record any unverified cases explicitly.

Approved decision: issue the entire initial kit automatically when a new eligible shift becomes current; if any item is short, issue none and use the refill request workflow. No per-room automatic consumable warehouse issue.

Verification in progress: backend build 0 warnings/errors; default suite 216 passed with opt-in SQL cases skipped; frontend build passed with two existing SignalR annotation warnings, compact suite 11 passed. SQL automatic-shift cases 2 passed; legacy-shift case passed after correcting restored attendance/session fixture setup. Browser/API 11 checks passed including concurrent completion, immutability and supervisor file access; inspection FAIL passed. Independent review found stale-unit initial-kit preflight gap, being fixed with regression. Main user database tasks are untouched.

Final evidence: initial-kit SQL suite now 3 passed including stale-unit regression; legacy 1 passed; material/refill suite 4 passed. Full default backend suite 216 passed/15 optional SQL skipped; these targeted SQL suites were run separately. Rework HTTP/browser 9 checks passed, supervisor PASS and original-image retention confirmed with no extra consumption. Legacy return/retry passed; reusable leftovers returned exactly once, consumable remainder was zero. Positive consumable return and fresh first-start concurrency were not exercised end-to-end. Test sessions revoked (2) and API5082 stopped; main API38480/5081 and existing frontend24308/5173 retained for user.
