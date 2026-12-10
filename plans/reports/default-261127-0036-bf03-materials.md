# BF03 materials delivery

Status: DONE_WITH_CONCERNS

Implemented in StaffSupplyService.cs, StaffSupplyService.Reservations.cs, ShiftExpiryService.cs, DocumentService.Supplies.cs, NotificationService.cs, and AutomaticShiftDatabaseTests.cs.

- Newly auto-effective HK assignments receive the entire configured consumable INITIAL kit atomically. Any unavailable item produces SHORT, no stock issue for any item, UC-153 message, and notifications to staff/supervisor/storekeeper.
- Existing allocation snapshots are not retroactively issued. One allocation per assignment; synchronization retries do not duplicate allocation or issue.
- Automatic canonical posting uses persisted assignment.CreatedBy explicitly as authorization identity in mandatory document/event/stock/supply-ledger fields. Reason and snapshot identify AUTO_START provenance; system AuditLog actor remains null. The canonical writer validates INITIAL-only, WORKING assignment, matching staff/branch/creator, and persisted null-actor AUTO_START audit. No fabricated HTTP principal or schema changes.
- Reserve no longer issues additional consumables per accepted room. Rework and previously consumed work are no-ops. Existing reusable custody workflow is preserved.
- ConsumeAtStart(workId, operationKey, ct) consumes the full reservation norm and staff batch custody under the same supply lock and Atomic transaction, with no new warehouse stock movement. Previously started legacy work returns without consumption; existing completion Consume retains actual-assessment behavior for that legacy work and no-ops for consumed work.
- Historical SUPPLY_INITIAL_SHORT alerts are visible again, with appropriate staff/supervisor/storekeeper read checks.

## Required parent integration

WorkService.cs is outside this agent's ownership and has NOT been edited. Add await supplies.ConsumeAtStart(id, r.OperationKey, ct) for first CLEANING start BEFORE assigning w.ActualStartAt, within the existing Atomic.Run work transition, after access/room/timer gates. Keep Reserve on accept/handover; keep Consume on complete for legacy fallback. Rework and resume must not consume a fresh kit.

ShiftExpiryService constructor now accepts fourth parameter StaffSupplyService? supplies = null. Application DI resolves it. Any manually constructed instance that actually Synchronize-starts assignments MUST pass the real service; omission fails closed with STAFF_SUPPLY_SERVICE_REQUIRED. Existing read-only WorkdayCandidateTests constructor remains compatible. StaffSupplyService constructor is unchanged; PostStaffSupply gains an optional trailing authorizingUserId.

The automatic-shift SQL regression explicitly invokes the internal ConsumeAtStart hook before WorkService start to test this module while parent owns integration. Once the parent adds the hook, REMOVE that pre-start test invocation (the three-line comment + reflection call immediately before var accepted) so the test verifies the production start integration itself. Keep the later repeat calls: they verify no double use at retry/complete.

## Verification

- dotnet build HotelOps.slnx: passed, 0 warnings, 0 errors.
- dotnet test HotelOps.slnx --no-restore: 216 passed, 13 skipped, 0 failed (before final fixture-only revision fix).
- HOTELOPS_AUTO_SHIFT_TEST selected clone HotelOpsCompactWorkdayTestAuto20261126; dotnet test HotelOps.slnx --filter FullyQualifiedName~AutomaticShiftDatabaseTests --no-restore: 2 passed, 0 failed, 0 skipped. Both fixtures use Nov 27 transactions and rollback. Verified actor-free scheduler, full issuance, no retrospective old-custody mutation, no automatic ADDITIONAL issue, norm use, repeated use/complete no-op, no additional warehouse deduction, all-or-none shortage, alerts and repeated synchronization idempotency.
- git diff --check for owned files: passed.
- node --check is not applicable to C# sources; actual .NET compilation was used.
- No production database writes, schema edits, commits, pushes or deployments.

Remaining verification: production WorkService hook integration, its atomic failure/rollback and concurrent-start requests, full refill/start-after-refill and end-return regressions are for parent integration. Existing opt-in TaskSupplyDatabaseTests asserts the superseded per-room issuance rule and must be updated by its owner before enabling it. No HTTP endpoint was executed here.
