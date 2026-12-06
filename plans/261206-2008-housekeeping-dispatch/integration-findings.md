# Integration findings

- SQL rollback trial against `HotelOpsCompactDispatchTest202612062008` failed: Msg207 Invalid column name `second_floor_location_id`, Msg1750 constraint could not be created. The patch combines ADD columns and ADD CHECK constraints in the same `sp_executesql` compilation batch. Split column additions into one EXEC and constraints into a subsequent EXEC. Parent will integrate after scheduling worker releases ownership. Evidence: `artifacts/housekeeping-dispatch-20261206/rollback-trial.log`. No committed schema change.
- Review frontend board reason rendering: API uses reason codes; ensure human-readable labels rather than raw technical codes.
- Review personal current/next display after shift end, including continuing overtime work; active-shift-only snapshot must not silently hide assigned work.
- Existing V3 SQL fixtures create floorless HK assignments; adapt fixtures to new valid floor/provenance requirements before running regressions on patched FinalDB clones. Do not weaken assertions or use the old NormSql source.

## Resolved SQL integration

Parent split column-add and constraint compilation batches in the final patch. Final rollback rehearsal passed; both test clones upgraded. Repeat apply passed. Original column values and row counts preserved for all 57 tables in transactional clone. DBCC CHECKDB/CHECKCONSTRAINTS passed; catalog 57 tables, 237 FK,119 checks,44 triggers. Evidence in `artifacts/housekeeping-dispatch-20261206/`: `rollback-trial-final.log`, `apply-test.log`, `apply-concurrency.log`, `idempotency.log`, `db-integrity.log`, `test-after-patch.json`.

## Resolved review findings

- Support reassignment now forecasts its target exactly once, preserving priority/arrival and excluding its old load. Read and transactional write re-evaluate selected duration, overlap and current overload.
- Personal current/next is read independently of candidate eligibility. Overtime floor scope uses immutable assignment duty provenance; legacy null scope remains unknown. Expired employees remain ineligible for new dispatch.
- Eight SQL regressions plus existing dispatch SQL/evaluator tests passed 44/44. Independent focused re-review found both blockers resolved: `plans/reports/review-261206-housekeeping-dispatch-final.md`.
- Frontend reason codes have Vietnamese labels. Final Compact frontend tests passed 55/55. The old material-completion assertion was narrowed to its owning component while retaining material/photograph checks.
- Simplifier made scoped edits only in `workday-assignment.tsx`, deduplicating submit eligibility and employee lookup; one pass completed.
- Browser rerun required increasing capacity through the real API on the isolated clone because an earlier run occupied its supervisor shift. The first repeated UI check timed out at the default 5 seconds while loading candidates during a concurrent SQL suite; final browser verification uses 30-second assertions and runs after that suite.

## Final evidence

- Backend build Passed with zero warnings/errors; full backend suite472 Passed,16 Skipped,0 Failed. Compact frontend55/55 and migration9/9 Passed.
- Final sequential HTTP/browser run Passed, including real20-minute create, departure from shared queue and nextWorkId. Sessions revoked and test API/Vite stopped.
- Development patch and repeat apply Passed; DBCC and SchemaGate/health/anonymous401 Passed. Original values/counts of57 tables match baseline after smoke. All new history columns remain NULL on existing rows; no backfill. FinalDB source SHA unchanged.
- Initial Development guard saw the capture script's own pooled connection; clearing its local pool restored a meaningful other-session check. SQLCMD needed Windows backslash paths. Both preflight failures occurred before patch execution; final apply completed successfully.
- Summary/docs links and AgentKit journal validated. Production untouched; no commit/push/deploy. No test listeners remain on5080/5081/5173; build-server shutdown completed.
