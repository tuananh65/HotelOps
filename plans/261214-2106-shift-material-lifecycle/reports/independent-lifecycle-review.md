# Independent lifecycle review — 2026-12-14

Status: DONE_WITH_CONCERNS

Scope: read-only review of the current working diff, personal fulfillment/use files, current SQL proposal, UI balances/issue confirmation, and the two new lifecycle test files. Production files were not changed. SQL is explicitly still being finalized: findings below describe the version read during this review, not a final worker handoff.

## Findings

1. **P1 — keeper-confirmed consumable issue is rejected by the SQL proposal.** `StaffSupplyService.Receipt.cs:126` correctly writes the actual keeper as `ActorUserId`. The after-definition of `TR_supply_manual_receipt` in `database/patches/20261214_shift_material_lifecycle.sql:85` still rejects `e.actor_user_id<>a.user_id` for every ADDITIONAL entry, with no narrow PersonalMaterialRequest/keeper exception. Consequently the first personal consumable credit rolls back with SQL 51508; stock-minus + holding-plus cannot succeed. Keep the real keeper identity and finish the trigger contract; do not impersonate the employee. This is a known in-progress integration boundary, but it must pass the isolated SQL tests before handoff.

2. **P1 — manual HK end cannot return any reusable custody under the proposed warehouse guards.** `StaffSupplyService.Reusable.cs:143` calls `accounting.Move` with the actual HK actor. `ReusableAccounting.cs:58,65,66` creates/posts a `REUSABLE_RETURN` and a positive stock movement with that actor. Both proposed keeper exceptions only admit `SUPPLY_RETURN` joined to `supply_stock_documents` (`20261214_shift_material_lifecycle.sql:119` and `:156`); reusable returns have neither that kind nor that link. Therefore reusable end fails with SQL 51010 (and 51013 if document guard alone were fixed), rolling back attendance and all returns. The existing new test `ManualShiftEndReturnsAllUnusedReusableCustodyToWarehouse` should exercise this once the fixture has the approved proposal. Preserve HK provenance with a narrow validated reusable-return route.

3. **P1 — return relocation includes already physically applied write-offs and can make them executable again.** `StaffSupplyService.Reusable.cs:122` now selects every PENDING or APPROVED proposal at a staff position. `ReusableInventoryService.Confirm` leaves a physically confirmed proposal APPROVED; applied status is determined by the movement matching its position (`ReusableAccounting.UnpostedWriteOffs`, lines 10–13). Example: damaged custody 10, approved/confirmed write-off 3 leaves 7. End selects the historical 3, changes its `PositionId` to the warehouse, and the old write-off movement no longer matches that position, so the existing `UnpostedWriteOffs`/`canConfirm` logic sees the proposal as unposted again. If already-written-off quantity exceeds remaining custody, end instead fails at line 124. Use the existing `ReusableAccounting.ReservedWriteOffs(db)` to relocate only pending/unposted approved proposals, and test confirmed-history + later return. This is independent of the SQL blocker above.

4. **P2 — SQL disallows the accepted retired-template finishing route.** `RecordPersonalUse` intentionally calls `AllocationActive(...allowFinishing:true)`, and `StaffSupplyService.cs:120` allows an inactive template after its scheduled end. Existing Compact UX explicitly preserves finishing/material handling/closure for old retired templates. The proposed new USE and end-return exceptions require `s.is_active=1` at SQL lines 66,128,167, so that supported scenario passes application checks and then fails SQL, preventing use and end with remaining consumables. Align the narrow working-assignment finishing predicate; do not broadly weaken issuance rules, which may still require an active template.

## Confirmed source-level properties

- Issue, use, and end share the supply application lock and serializable outer transaction; workday end acquires Workday then StaffSupplies and calls supply end before marking attendance ENDED.
- Confirm-issue and generic personal ISSUE post credit inside the same transaction. Replays are checked before stale row versions; quantity ceiling aggregates pending lines. No extra warehouse decrement occurs during personal use.
- Initial/additional display is classified using persisted PersonalMaterialRequest provenance; manual database counters remain compatible.
- Current materials UI filters by the active assignment; before/after a shift it shows empty; manual use posts to the new balance endpoint and preserves its key on uncertain failures.
- Personal issue/credit selection is provenance based; room/source-work requests remain outside automatic credit. Existing generic employee RETURN/REVERSAL guards prevent duplicating custody into warehouse stock.
- Current ShiftExpiryService explicitly leaves WORKING HK attendance open. No cleaning completion changes were introduced in this reviewed diff.

## Validation and limitations

Build: Not Run (delegated read-only review constraint). Tests: Not Run. API/database execution: Not Run. No SQL writes, servers, commits, or production-file edits performed. New issue/lifecycle tests were inspected, but they are database-gated and cannot be treated as passed without the required isolated fixture flags and actual run. A simultaneous two-request test is not present in the new files; source-level serialization is visible but concurrency was not empirically exercised here.

Report is a working-tree snapshot; recheck the SQL file and touched code after workers finish. No unresolved product question was identified.
