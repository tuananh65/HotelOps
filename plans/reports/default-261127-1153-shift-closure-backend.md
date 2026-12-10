# Shift closure backend handoff

Status: DONE_WITH_CONCERNS

Implemented in ShiftExpiryService.cs: HK_STAFF WORKING rows never auto-end; expiry records SHIFT_EXPIRED_UNFINISHED once per Workday under the existing exclusive transaction lock and creates one notification per active branch HK_SUPERVISOR, linked to an unfinished cleaning/rework work item. No warning when no unfinished work. Next shift activation waits for all previous custody allocations to be CLOSED and any existing WORKING row to end. Planned HK shifts still cancel after the existing one-hour grace period. Other roles retain scheduled expiry.

WorkdayService.cs explicitly sets EndedAt=Now after successful supplies.End; retains required call ordering (EndBlocker needs WORKING). Supply delegate must keep End as scheduling only and CloseEndedAllocations due-time based. No controller/security changes made.

New tests: tests/HotelOps.Compact.Tests/HousekeepingShiftClosureTests.cs covers boundary, long expiry delay, unchanged start/end, planned cancellation and other-role compatibility.

Validation: node --check for source-validation script passed; executed source assertions passed; git diff --check owned files passed. C# build and tests NOT RUN, delegated to parent to avoid concurrent heavy builds. No live API/database verification. Existing AutomaticShiftDatabaseTests and legacy continuation tests encode old auto-end/next-kit semantics and need coordinated review before running.

IMPORTANT outstanding authorization: CleaningContinuationAccess currently allows consumed, previously started work outside scheduled hours WITHOUT approval and even ENDED rows. I did not invent approver authority or modify this while user answer is pending. Parent must replace this with explicit authorized continuation for WORKING + EndedAt null; keep accepting/starting new work blocked. Suggested endpoint POST /api/v2/workday/assignments/{id}/overtime with ActionRequest (operationKey, rowVersion, reason), approved authority to be confirmed. Serialize with Workday lock; require HK_STAFF expired WORKING assignment; snapshot eligible ACTIVE accepted cleaning/rework IDs with START event during scheduled shift into Workday audit AfterJson, Action OVERTIME_APPROVED, actor non-null; validate resource ID against snapshot and actual active assignment on every continuation. Revoke via latest OVERTIME_REVOKED audit if requested. These are proposed audit actions only, no schema or new permissions and no approval writer implemented.

Files owned and changed in this turn:
- src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs
- src/HotelOps.Api/Compact/Services/WorkdayService.cs
- tests/HotelOps.Compact.Tests/HousekeepingShiftClosureTests.cs

No commit/push/deploy. Existing dirty changes preserved.
