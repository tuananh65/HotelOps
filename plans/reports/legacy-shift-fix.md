# Legacy cleaning shift repair

Status: DONE

Parent verification: SQL regression executed against HotelOpsCompactWorkdayTestAuto20261126 and passed. Fixture now expires restored previous attendance via CloseExpired before inserting current attendance, and checks outside-hours before session expiry. Browser/API legacy assessment and completion also passed; see final-cleaning-integration.md.

## Implemented
- WorkService.Cleaning.cs: an active same-branch assignee with a current eligible CLEANING_EXECUTE shift and current HK shift may execute an older assignment without requiring assignment time to fall inside the new shift. Existing historical reconciliation fallback retained.
- StaffSupplyService.Assessment.cs: requires current CLEANING_EXECUTE shift, active ownership and IN_PROGRESS work. Existing custody may be assessed with allowFinishing only when ActualStartAt exists and reservation delta <= 0. Increasing reservations still requires the allocation's active shift. Allocation branch ownership checked explicitly.
- tests/HotelOps.Compact.Tests/LegacyCleaningShiftDatabaseTests.cs: transaction-rollback SQL regression for old assignment, ended custody assessment, forbidden reservation increase and outside-shift assessment. Does not modify AutomaticShiftDatabaseTests.cs.

## Validation
- dotnet build HotelOps.slnx --no-restore -v quiet: PASS, 0 warnings/errors.
- Focused tests: PASS 27, SKIP 1 SQL regression (HOTELOPS_AUTO_SHIFT_TEST absent).
- dotnet test HotelOps.slnx --no-restore -v quiet: PASS 216, SKIP 14, FAIL 0.
- node --check frontend/tests/compact-cleaning-bf03.mjs: PASS (existing browser runner; not modified).
- No SQL/API execution in this delegated session. Parent must run regression with isolated clone connection and repeat actual browser flow before claiming end-to-end verified.
- Git diff invocation behaved as no-index comparison, so it is not evidence of repository diff cleanliness. Only the two assigned service files and focused test/report were written.

## Remaining concerns
The SQL regression is compiled but unexecuted; fixture expects an existing IN_PROGRESS legacy cleaning work with positive reserved consumables and an HK shift 16:00-24:00 in the approved clone. No database/schema/branch/commit/push changes.
