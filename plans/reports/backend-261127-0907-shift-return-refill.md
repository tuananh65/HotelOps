# Shift return/refill — implementation contract

- `ShiftExpiryService.CloseExpired` will invoke `StaffSupplyService.CloseEndedAllocations(branchId, ct)` inside Workday → StaffSupplies transaction locks after saving ENDED attendance. Includes old ended allocations.
- Canonical `DocumentService.PostStaffSupply` gains validated automatic RETURN provenance using persisted assignment creator for required actor FKs and null-actor system audit; no impersonation of an interactive caller.
- Pending refill workflows are cancelled under the same supply lock, retaining approved lines/history. Late fulfillment already checks active assignment and time boundary.
- Unfinished-room legacy reservations may be RELEASED (never USE); completed-room legacy RESERVED entries are ambiguous and MUST NOT be consumed or returned without parent decision. Proposed conservative behavior: leave those allocations open and system-audit the reason once; parent must decide reconciliation before final completion.
- Physical reusable positions remain untouched by automatic cleanup; manual end keeps its existing explicit return behavior. Existing independent reusable custody flow handles physical return.
- No schema edits or live DB writes. Build/runtime verification deferred to parent integration to avoid the running API shared output.

## Delivery

Status: DONE_WITH_CONCERNS

Changed files:
- `src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs`
- `src/HotelOps.Api/Compact/Services/DocumentService.Supplies.cs`
- new `src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs`

No change to manual end permissions or its explicit reusable return path. No schema/entities, live DB, Git, API process or frontend changes.

Validation:
- `node --check scripts/verification/p0-runtime-supply-scenarios.mjs`: passed (syntax only).
- Initial isolated `dotnet build ... --no-restore`: failed NETSDK1004 because new artifacts directory lacked assets. Reran with restore.
- `dotnet build HotelOps.slnx --artifacts-path F:/Hotelops2/plans/reports/shift-return-build --ignore-failed-sources -v minimal`: PASSED, 0 warnings/errors.
- `dotnet test HotelOps.slnx --artifacts-path F:/Hotelops2/plans/reports/shift-return-build --no-build --no-restore -v minimal`: PASSED 234, skipped 15 database-dependent tests, failed 0.
- Runtime SQL/API and expiry/refill races remain parent integration checks. Shared API output untouched.

Important integration decisions:
1. Completed legacy RESERVED holds are deliberately NOT released/consumed. Allocation remains open with one null-actor `AUTO_RETURN_LEGACY_REVIEW_REQUIRED` audit, while pending refill is still cancelled. Parent decision required before data reconciliation; this exception means no claim that all historical allocations are closed.
2. Unfinished holds are RELEASED, never USE; canonical RETURN restores staff batch holdings with original lot expiry/quarantine, preserves InitialIssued/AdditionalIssued/Used and closes allocation. Repeated ticks skip CLOSED, preventing duplicate returns.
3. Required non-null ledger/document FK actor uses persisted assignment.CreatedBy, following AUTO_START precedent. Null-actor audit plus document provenance explicitly says AUTO_END_RETURN. RequestWorkflowEvent cannot represent system actors (required user+role); cancellation is truthful null-actor AuditLog, preserving original human events. Request UI sees CANCELLED but no fabricated human event.
4. Automatic cleanup does not touch ReusablePositions. Manual End still calls ReturnReusable. Parent must verify the existing independent physical handover route remains reachable after allocation CLOSED; no automatic physical return was introduced.
5. One malformed legacy balance, unavailable warehouse/catalog, or inconsistent staff-batch holding causes full atomic rollback, as canonical writer requires. This is intentionally fail-closed, not partial stock mutation.
6. No `WorkdayService.cs` changes needed for normal allocations: existing pendingReconciliations query drops automatically CLOSED allocations. Historical ambiguous holds still surface until parent decides.

Suggested parent runtime checks: new ENDED allocation returns all remainder once; previous ENDED cleanup; unfinished reservation release without USE; completed legacy hold retained/audited; pending manager/storekeeper refill CANCELLED and queue/handler cleared; attempted late issue fails; reusable positions unchanged; expired batches remain unavailable; transaction rollback on posting failure.
