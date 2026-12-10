# End-of-shift return review

Status: DONE_WITH_CONCERNS

## Implemented
- StaffSupplyService.Return.cs: removed AUTO_RETURN_LEGACY_REVIEW_REQUIRED blocker. Release all RESERVED rows, including completed legacy rooms, never create USE, return canonical remaining through PostStaffSupply. System audit records reservation/work IDs, completed status, and explicit no-inferred-consumption policy.
- StaffSupplyService.cs: manual End uses the same cancellation/release/return helper as expiry; pending refill and reservation no longer block End. Existing unfinished-work blocker and explicit manual reusable handover remain.
- WorkdayService.cs: acquire StaffSupplies immediately after Workday before reading attendance, matching expiry and preventing read-lock inversion with refill.
- Both paths keep allocation CLOSED guard, immutable Used/issued values, transaction rollback and canonical batch return. Pending refill cancellation clears handler/queue while retaining approved lines/history.

## Review evidence
- RequestWorkflowService.Actions issue requires PENDING_STOREKEEPER; StaffSupplyService.Refill additionally validates allocation active and current shift boundary. Shared StaffSupplies lock serializes cancellation/issue. Replay of already-applied issue returns existing result without new stock movement.
- ReusableInventoryService.Move is independent of allocation and can be invoked by an on-duty STOREKEEPER with STOCK_ISSUE_POST after the original staff allocation closes. STAFF_HOLDING -> READY, DIRTY -> LAUNDRY and DAMAGED -> READY routes remain available. Original off-duty staff cannot self-return via this endpoint; storekeeper performs handover. Automatic cleanup never moves reusable custody; manual End preserves existing explicit handover.
- No schema/entities/live DB/process/git modifications.

## Validation
- Initial build failed on concurrent WorkService.cs syntax errors outside owned files. Other session corrected them; subsequent dotnet test rebuilt successfully.
- dotnet test HotelOps.slnx --artifacts-path plans/reports/norm-return-review-build --no-restore -v quiet: PASSED 234, SKIPPED 15, FAILED 0. Log: norm-return-review-test.log.
- node --check scripts/verification/p0-runtime-supply-scenarios.mjs: PASSED (syntax only, unchanged script).
- SQL/API/concurrency behavior not exercised here; parent owns isolated clone runtime verification. Existing tests owned by another delegate; no new tests created.

## Remaining integration checks
- Verify manual End with pending refill cancels and returns once; expiry with completed legacy RESERVED releases without USE; repeated expiry idempotent; late issue denied; batch rollback on failure; storekeeper physical handover after CLOSED allocation.
- RequestWorkflowService.Actions still has obsolete comment on unused HasOpenRefill stating Workday must check before close; documentation-only cleanup outside file ownership.
- Workday response keeps pendingReconciliations compatibility property, but automatic closure now removes ended allocations without a legacy exception. Parent owns full UI removal if desired.
