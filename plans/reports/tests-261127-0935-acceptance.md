# Acceptance SQL tests — focused PASS

Status: focused verification complete; full suite running.

Changed only owned test sources: TaskSupplyDatabaseTests.cs, LegacyCleaningShiftDatabaseTests.cs, AutomaticShiftDatabaseTests.cs.

- Direct WorkService ACCEPT consumes full norm. Same task consumption retry keeps identical USE ledger IDs.
- Injected audit failure after custody writes rolls back via enclosing transaction savepoint.
- Actual ACCEPT with expired batches rejects STAFF_SUPPLIES_INSUFFICIENT; assignment AcceptedAt stays null, work remains ASSIGNED, no reservation or USE inserted.
- START autoaccept consumes exact capacity times per-guest quantity; assessment read does not consume again.
- Shift closure returns issued minus used, closes allocation, cancels refill without additional issue, and is idempotent.
- Read-only ValidateForCompletion after shift end leaves exact ledger IDs, amounts, balances and reservation links unchanged.
- Legacy current allocation settlement preserves all unrelated historical USE.

Validation: solution build PASS, zero warnings/errors. Focused SQL tests PASS 5/5, skipped 0. Real SQL exclusively HotelOpsCompactWorkdayTestNormSql20261127, all fixtures rollback. TRX acceptance-test-build/results/acceptance-focused.trx. No production service edits, database schema edits, commits or pushes.

Limit: overtime completion evidence validation tested directly; full WorkService COMPLETE after expiry and HTTP continuation authorization need parent integration verification. Atomic rollback fault injection uses explicit outer transaction savepoint (production Atomic owns transaction only when none exists).

Node syntax invocation initially rejected --check with --eval; corrected stdin syntax check passed. No JavaScript source changed. Git diff unavailable because this workspace does not resolve as a Git repository in this process.

Final validation: dotnet test HotelOps.slnx --artifacts-path plans/reports/acceptance-test-build --no-build completed PASS 239, SKIP 10, FAIL 0 (249 total). The 10 unrelated SQL/environment-dependent tests were not enabled; no focused acceptance test skipped. TRX acceptance-test-build/results/acceptance-full.trx. No background process remains. Source may continue changing in other agents after this build; rerun integration gates on final merged source.
Status: DONE_WITH_CONCERNS (full HTTP overtime command remains outside this verified scope).
