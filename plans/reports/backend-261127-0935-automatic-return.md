# Automatic return restoration — 27 November 2026

Status: DONE_WITH_CONCERNS

## Implemented
- Restored canonical consumable RETURN through PostStaffSupply, exact positive remaining balance, document/stock/batch provenance, RETURN ledger, allocation CLOSED in the caller transaction.
- Both manual end and scheduled expiry use CloseAllocation. Repeat automatic processing selects only non-CLOSED allocations and does not post again.
- Releases legacy RESERVED (without fabricating USE), cancels unfulfilled refill workflows, preserves existing posted consumption.
- Automatic RETURN authorization requires matching ended assignment, allocation user/branch, recorded start/end and assignment creator. Automated document provenance is AUTO_END; audit actor remains null.
- Removed pending-returns/confirm-return routes, receipt DTOs and obsolete StaffSupplyService.Receipt.cs.
- Automatic reusable return uses persisted assignment creator, preserves DIRTY/DAMAGED, and uses existing stock/custody accounting. Older allocations cannot sweep pooled custody when a newer allocation exists.
- Preserves pending write-off quantity at its original position, returns only unencumbered quantity, and records REUSABLE_RETURN_DEFERRED. Moving pending approvals is unsafe without changing the existing approval contract; no schema/entity changes made.

## Files changed by this delegate
- src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs
- src/HotelOps.Api/Compact/Services/StaffSupplyService.Reusable.cs
- src/HotelOps.Api/Compact/Services/DocumentService.Supplies.cs
- src/HotelOps.Api/Compact/Controllers/SuppliesController.cs
- src/HotelOps.Api/Compact/Contracts/SupplyContracts.cs (obsolete records removed; now matches baseline)
- Removed src/HotelOps.Api/Compact/Services/StaffSupplyService.Receipt.cs (obsolete new file).
- Added tests/HotelOps.Compact.Tests/AutomaticReturnDatabaseTests.cs
- Private implementation helpers: deployment/private/restore-auto-returns.cjs, deployment/private/guard-auto-reusable-return.cjs (syntax checked, not application artifacts).
- Did not edit StaffSupplyService.cs or WorkdayService.cs: their current delegation to CloseAllocation already restores canonical behavior; ENDED cannot be manually ended again.

## Verification
- node --check passed for both implementation helper scripts.
- dotnet build HotelOps.slnx --artifacts-path plans/reports/automatic-return-build: Passed, 0 warnings, 0 errors.
- dotnet test HotelOps.slnx --artifacts-path plans/reports/automatic-return-build --no-build --no-restore --filter 'FullyQualifiedName~AutomaticReturnDatabaseTests|FullyQualifiedName~SupplyMathTests|FullyQualifiedName~ReusableShelfLifeTests|FullyQualifiedName~ShiftExpiryTests': Passed 37, Failed 0, Skipped 0.
- TRX: plans/reports/automatic-return-results/automatic-return-final.trx.
- SQL regression ran only against HotelOpsCompactWorkdayTestNormSql20261127, in an explicit rollback transaction. It verified actual canonical stock triggers, remaining=0, reserved=0, used unchanged, allocation closure, no duplicate documents/movements/ledger on retry, and original open allocations restored after rollback.
- Initial connection-builder PowerShell property syntax failed; clone-name assertion prevented database access to the wrong configured database. Corrected to indexed Initial Catalog setter plus pre-run guard; rerun passed. No main database mutations.
- git diff --check passed; Git emits existing LF-to-CRLF conversion advisories only.
- No HTTP endpoint execution, commits, branch operations, deployment or background servers.

## Integration concerns for parent
- Update stale comments in parent-owned ShiftExpiryService: it still claims reusable custody requires physical handover, which is no longer the normal path.
- All unencumbered remaining consumables/reusables auto-return. Pending reusable write-off approval is a retained ownership exception; audit is explicit. No fake physical receipt is required.
- Custody is pooled by user, not allocation: old allocation cleanup deliberately defers to any newer allocation; cannot safely attribute mixed historical custody without schema/provenance redesign.
- New SQL test directly exercises CloseEndedAllocations on real ended clone allocations. HTTP/concurrency and specialized reusable dirty/damaged/pending-writeoff SQL scenarios were not separately exercised.
