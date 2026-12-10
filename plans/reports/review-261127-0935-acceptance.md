# Review acceptance and automatic return — 2026-11-27

Status: DONE_WITH_CONCERNS
Scope: read-only review of current working-tree acceptance/recovery/assessment, work transitions, shift expiry, continuation authorization and evidence handling. No application source edits, commits or database writes.

## Findings

### P1 — All-zero norms persist a null result and break assessment/completion
- `src/HotelOps.Api/Compact/Services/StaffSupplyService.Completion.cs:67` skips every zero requirement; line 99 calls HistoricalAssessment, which returns null when no consumed reservation/USE exists (`StaffSupplyService.Assessment.cs:81`). The acceptance audit persists this null result.
- `StaffSupplyService.Assessment.cs:57` deserializes that null and executes a record `with`, causing NullReferenceException on subsequent RoomAssessment and ValidateForCompletion. Additionally `CleaningContinuationAccess.cs:48-54` requires positive USE, so a legitimate zero-material job cannot finish after expiry even if the snapshot null is fixed.
- Reproduction by source: valid nonempty consumable configuration with every PerGuestQuantity=0; ACCEPT succeeds without USE, then GET assessment or COMPLETE reaches null snapshot.
- Fix: persist an explicit confirmed zero-consumption assessment with the accepted norm snapshot; recognize validated zero-material acceptance in continuation without inventing a positive USE. Test zero norms before and after expiry.

### P1 — Valid posted materials from a previous assignee prevent overtime completion
- `WorkService.cs:344-360` permits reassignment of accepted/in-progress cleaning and preserves posted consumption. `StaffSupplyService.Completion.cs:47` returns HISTORICAL_CONSUMPTION for valid existing consumed rows without charging the new employee, correctly preserving history.
- `CleaningContinuationAccess.cs:52` nevertheless requires the USE allocation owner to equal the current actor for CLEANING. Thus B can accept/start a job reassigned from A on shift, but cannot upload photos/resume/complete after B's shift ends because the immutable USE belongs to A.
- Fix: authorize work continuation using the current accepted assignment and its valid START/shift, while validating material consumption at work level independently of historical allocation ownership. Preserve branch, room and consumption integrity guards. Test A accepts, supervisor reassigns to B, B starts, B shift ends, B uploads and completes with unchanged USE.

### P2 — Successful completion cannot be retried after expiry
- `CleaningContinuationAccess.cs:40` accepts only IN_PROGRESS/ON_HOLD. A successful cleaning completion transitions to PENDING_INSPECTION; rework transitions to PENDING_REINSPECTION.
- `ShiftCommandFilter.cs` checks continuation before invoking action and requires an active shift when continuation returns false. `WorkService.cs:295-297` also loads/authorizes before its operation replay lookup at 299-301.
- A lost response from a successful after-shift COMPLETE cannot be retried with the same operation key: 403 replaces the successful replay, despite the explicit idempotency implementation.
- Fix: narrowly authorize replay of a persisted COMPLETE event matching actor/work/operation key and request payload, retaining current permission/session checks. Do not broadly allow new mutations on submitted work. Exercise exact retry, mismatched payload/key and different actor after expiry.

## Confirmed paths / limitations
- Acceptance writes occur within Atomic's serializable transaction; nested supply calls use the existing transaction. Consumption and work event rollback together on later transition validation failure.
- ShiftExpiryService acquires Workday then StaffSupplies and runs RecoverAcceptedConsumption before marking attendance ENDED/returning allocations. Recovery only selects accepted assignments and leaves valid historical USE untouched. The recorded live context for work 692 has no RESERVED rows and current WORKING allocation, fitting this recovery selection.
- Recovery catches only preflight shortage/configuration errors; other integrity failures propagate. No evidence of broad exception swallowing or manufactured historical USE was found.
- No runtime/database verification was performed by this reviewer. Parent integration tests must verify SQL trigger behavior (especially system-authorized recovery and USE while work is ASSIGNED), real work-692 recovery, and current return/refill edits. Return/Reusable/Document modules were being edited by another worker and were not treated as a stable reviewed revision.
- No C# files modified, so no reviewer-owned C# build required. No JS files modified; the requested node syntax check is recorded separately in execution output.

Unresolved questions: none for these three source-proven findings.
