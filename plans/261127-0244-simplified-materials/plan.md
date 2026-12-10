# Simplified material verification

Outcome: start cleaning without reserving/consuming materials; show one canonical table with only usable quantity editable; confirm actual replenishment atomically once; complete with valid photos without second deduction.

Approved: integer-only inputs; reject above standard; blank differs from zero. Preserve automatic shifts, whole initial kit/SHORT, refill, unused return, incidents, inspection/rework and immutable history. Legacy started work without valid consumption may finish with photos while custody remains pending separate reconciliation.

Constraints/non-goals: no schema/entities/migrations, no unrelated changes, no commits/push/branch changes; preserve accepted compact UX. Test data changes only in backed-up clones.

- [x] Inspect source/schema and accepted request; implement backend confirmation and table UI.
- [x] Build solution: zero errors/warnings.
- [x] Verify legacy completion UI and review cross-module integration.
- [x] SQL tests: zero/partial/full, invalid/shortage/idempotency/rollback/return; fix fixture timer close failure.
- [x] HTTP/browser: concurrency, refill, photos/complete, rework/inspection and responsive table.
- [x] Independent review, final builds/tests, current docs and delivery report.
- [x] Restart main API5081; keep frontend5173; stop test processes and revoke fixture sessions.

Reports: ../reports/*261127-0244*. Latest request supersedes plans/261127-0218-remove-manual-materials/plan.md. API5081 restarted PID38460 and /health ok; frontend PID24308/5173 retained. Isolated test API5082/proxy5182 stopped and five test sessions revoked. Final fault-injection SQL check is recorded in reports.

Final verification: SQL fault injection passed; full result recorded in deployment/private/confirmation-test-results/simplified-final.trx. HTTP/browser refill, mobile, photos and cleanup are complete. Known verification limits (unrelated skipped fixtures, historical already-consumed HTTP scenario, process-crash simulation) are explicit in implementation report. No required implementation remains pending.
