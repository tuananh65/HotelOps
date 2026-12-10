# Housekeeping materials and overtime integration — 27/11/2026

## Delivered source behavior

No overtime approval. Scheduled expiry reports unfinished work to OM and HK Supervisor; HK attendance remains WORKING until manual end. New acceptance/start and ordinary refill remain restricted to scheduled hours. Started work can finish, report incidents and exchange reusable stock under ownership/branch checks. Manual end records actual time; unresolved work requires completion or supervisor handover.

Initial consumable/reusable kit is atomic. Refills issue the complete requested quantities or are rejected. A refill of selected items does not falsely mark a deficient initial kit complete. Cleaning consumption is posted once on acceptance. Clean reusable delivery and actual old-item collection are separate movements. Missing and unreceived damaged quantities stay excluded from ordinary returns.

Reusable incidents go directly to warehouse for full replacement or refusal; supervisor reevaluates. Duplicate command keys verify the original payload. Missing goods do not generate physical returns or automatic write-offs. Scheduled returns run after five minutes, persist through restart, and keep clean/dirty/damaged destinations distinct. A new shift kit waits for old custody closure.

## Files in this integration

- Backend security: CleaningContinuationAccess.cs, ShiftCommandFilter.cs, Access.cs.
- Shifts/notification: ShiftExpiryService.cs, WorkdayService.cs, NotificationService.cs.
- Work: WorkService.cs, WorkService.SupervisorHandover.cs (new), WorkService.RoomIssues.cs, WorkService.RoomIssueActions.cs, WorkService.RoomIssueConfig.cs, WorkService.ReusableIncidents.cs (new), RoomIssueRequests.cs.
- Supplies: StaffSupplyService.cs, StaffSupplyService.Reusable.cs, StaffSupplyService.Completion.cs, StaffSupplyService.Return.cs, SupplyContracts.cs, ReusableInventoryService.cs.
- Requests: RequestWorkflowService.cs, RequestWorkflowService.Actions.cs, RequestWorkflowService.RefillOptions.cs.
- Frontend compact: work.tsx, workflow.ts, room-issues.tsx, workday.tsx, requests.tsx, shift-supply-balances.tsx, supply-api.ts, reusable-inventory.tsx, p0-error-messages.ts.
- Tests: HousekeepingShiftClosureTests.cs, ReusableIncidentTests.cs, SupplyLifecycleGuardTests.cs, compact-reusable-incidents.test.mjs, compact-material-verification.test.mjs.
- Owning docs: docs/ui/compact-ux.md, docs/requirements/SRS_CHANGE_NOTES.md. Existing unrelated dirty changes were retained.

## Review disposition

Independent review found a UI/backend custody destination mismatch: fixed collection to current staff, delivery to the room. HK own-scope execution no longer incorrectly requires a branch-wide role permission. Refill leaves an incomplete initial kit SHORT.

The review suggestion to impose an arbitrary ceiling on ordinary refill was not applied: the accepted cap is for incident issued/committed need, while regular refill is explicitly a staff request confirmed in full by the warehouse. No approved numeric ceiling exists for ordinary refill. Warehouse confirmation remains mandatory. Incident cumulative issue and actual return limits are enforced.

## Verification and limits

Default dotnet build failed because running API PID 28288 locks the DLL. Isolated artifacts build succeeded with zero warnings/errors. Backend unit tests passed; 19 SQL integration tests were skipped because their isolated database fixtures were not configured. Final counts are in the verification addendum below.

Frontend production build succeeded; existing SignalR PURE annotation warnings remain. Focused materials/incident tests: 12 passed. The broad npm test run encountered repeat 30-second timeouts in activate-user/assign-user-role router tests outside Compact housekeeping; it was stopped and its owned browser/process tree cleaned up. It is NOT reported as passing. Log: .artifacts/housekeeping-materials/frontend-tests.log.

No database schema or operational data mutation was performed. No live end-to-end SQL/API/browser execution of the changed workflow was completed. Existing API/Vite processes were retained; source changes have not been asserted to be running in that API. No commit/push/deploy.

### Final verification addendum

- `dotnet build HotelOps.slnx --artifacts-path .artifacts/housekeeping-materials --no-restore`: Passed, 0 warnings, 0 errors.
- `dotnet test HotelOps.slnx --artifacts-path .artifacts/housekeeping-materials --no-build`: 260 passed, 19 skipped, 0 failed.
- `npm.cmd run build`: Passed. SignalR annotation warnings only.
- Three focused frontend material/incident test files: 12 passed, 0 failed.
- `git diff --check`: Passed; Git reports LF/CRLF normalization notices.
- Owned broad test tree PID 37816 was stopped after graceful termination failed for child browsers; no owned test/browser processes remain. Existing Vite PID 24308 and API PID 28288 retained.
- AgentKit CLI was not found on this shell PATH; journal recorded locally rather than claiming CLI execution or publication.
