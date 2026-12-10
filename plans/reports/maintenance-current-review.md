# Maintenance current review

## Implemented
- TemplateService: excludes MAINTENANCE_SUPERVISOR as a source of checklist configuration authority; list/detail/create enforce the same allowed kinds. Housekeeping and separately granted other role rights remain intact. Scheduling and execution checklist routes are unchanged.
- Added MaintenanceChecklistConfigurationTests (4 role-combination cases).

## Assignment inspection
- RoomIssueActions create-repair enforces MAINTENANCE_ASSIGN role path, current request handler ownership/status, row version, idempotency, internal technician role, active account/branch membership and MAINTENANCE_EXECUTE grant. HandlerAuthority -> WorkdayAuthority checks the supervisor is working in the maintenance-supervisor role. No proven correction to RoomIssueActions was needed from this inspection; existing dirty changes preserved.
- CandidateRows in WorkService.cs excludes OWNER dual-role candidates, while EligibleMaintenanceAssignee only tests branch technician role and EligibleFor checks active account/grants. A crafted direct assignment to a dual-role OWNER/MAINTENANCE_STAFF can therefore bypass candidate filtering and create unexecutable work (RequireWorkMutation rejects OWNER). Parent should align direct-assignee validation if addressing this boundary. WorkService.cs is outside this delegate ownership.
- Technician candidates currently do not require an active technician shift (CandidateRows default false); eligible assignee also does not. No requirement was inferred to change assignment scheduling, which may intentionally precede shift execution.

## Verification
- dotnet build HotelOps.slnx --artifacts-path F:/Hotelops2/.artifacts/maintenance-current-review: PASSED, 0 warnings/errors.
- Initial --no-restore build failed with missing new artifact assets; subsequent restore/build passed.
- node --check frontend/tests/compact-v10-flows.mjs: PASSED (existing harness; no JavaScript changed).
- Focused test result recorded in delegate final response.
- No SQL writes, schema changes, API calls, commits or branch changes. Live HTTP/SQL behavior not exercised; role tests run isolated from SQL.
