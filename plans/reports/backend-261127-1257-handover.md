# Backend handover revision

Contract: GET work detail `capabilities.hasPendingHandover: boolean` (new), existing `canRequestHandover: boolean` false after acceptance/start or any previous request for this work. Existing `canAcceptHandover` identifies supervisor with pending request.

CLEANING/REWORK generic handover-* rejected with USE_SUPERVISOR_HANDOVER; pending supervisor request blocks accept/start with HANDOVER_REQUEST_PENDING under StaffSupplies transaction lock. One supervisor request per work; idempotent same-operation replay preserved.

## Validation

Changed WorkService.cs, WorkService.SupervisorHandover.cs, CleaningContinuationAccess.cs.
Added SupervisorHandoverPolicyTests.cs (18 cases) and SupervisorHandoverDatabaseTests.cs (isolated SQL rollback).

dotnet build HotelOps.slnx --artifacts-path .artifacts/handover-review --no-restore: Passed; 0 warnings, 0 errors.
Focused policy and continuation tests: 32 Passed.
dotnet test HotelOps.slnx --artifacts-path .artifacts/handover-review --no-restore: 278 Passed, 20 Skipped, 0 Failed. Compiled new SQL test.

New SQL test skipped: HOTELOPS_TASK_SUPPLY_TEST not set in this session. API, live SQL and concurrent requests not executed. Atomic.Run and StaffSupplyService.Lock inspected for shared transactional serialization.
Initial no-restore test failed due missing artifacts assets; restore and subsequent tests passed.

One request per WorkId across reassignments. Same-operation retries remain idempotent. No schema, frontend, Git or API process changes.

Status: DONE_WITH_CONCERNS. Implementation, compiler and unit tests complete; controller should run SQL clone test and live API verification.

