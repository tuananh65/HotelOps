# Incident material compatibility

Status: DONE_WITH_CONCERNS

## Implementation
- Removed assessment JSON, `AssessRoomSupplyLine`, `RoomSupplyAssessmentRules`, `AssessedAt` gate from `RoomIssueQuantityRules`.
- Kept existing internal caller name `AssessedOutstanding` to avoid editing files owned by other agents. It now reads the immutable room reservation norm and quantity, and actual `USE` ledger entries scoped by work/reservation/balance.
- Bound = reservation quantity minus recorded consumption; reject inconsistent quantity/precision or reservation beyond norm. Exactly one non-released reservation is required. No stock, assessments, consumption or database data are manufactured.
- Existing caller subtraction of prior report quantities and remediation commitments remains unchanged. Authorization remains in callers, unchanged.
- Added 10 focused unit cases for canonical reservation/consumption bounds, malformed evidence and existing-report/commitment subtraction; existing 10 tests remain.
- Added Vietnamese error text for the existing missing/remediation limit error codes to `frontend/src/compact/api.ts`.

## Files
- src/HotelOps.Api/Compact/Services/RoomIssueQuantityRules.cs
- tests/HotelOps.Compact.Tests/RoomIssueQuantityTests.cs
- frontend/src/compact/api.ts

## Verification
- Passed: `git diff --check` for the three owned files.
- Passed: TypeScript transpile of `frontend/src/compact/api.ts` piped into `node --check --input-type=module`.
- Build: NOT COMPLETED. Started `dotnet build HotelOps.slnx --no-restore --verbosity quiet`; no output/completion while multiple other agents were building the same solution. Stopped only this agent's build process (39228 and its MSBuild child 39992).
- Tests: NOT COMPLETED. Started `dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --filter FullyQualifiedName~RoomIssueQuantityTests --no-restore --verbosity quiet`; no output/completion under concurrent builds. Stopped own test process 20452. Parent must rerun after integration.
- API and live SQL execution: not verified. Read and checked Compact supply entities/DbContext mappings before query changes. No schema or data writes.

## Integration notes
- A full norm already consumed yields zero further norm shortage: missing-consumable reports cannot be used to request a second full kit. Physical lost/damaged item reporting remains under existing non-consumable/report flows. If product expects new consumable losses after full consumption, that requires a distinct bounded rule, not fabricated shortage.
- Old reduced reservations remain reduced. Legacy confirmed replenishment not posted to the USE ledger is not represented as consumed; parent handles reconciliation. No manual verification API is required by this rule.
- Current method/error names retain ASSESSED for compatibility only; no assessment mechanism remains in the implementation.
- No commits, push, deployment, or unrelated edits.

## Final collected process output (supersedes provisional pending status above)
- Build FAILED: WorkService.cs(425,70) CS1061 missing StaffSupplyService.Consume, while supply service removal and parent integration were in progress. Parent owns this call site.
- Focused test command FAILED before tests: MSB3026 retries then MSB3027/MSB3021 copying apphost.exe because HotelOps.Api.exe is locked by running HotelOps.Api PID 38480. Do not stop that server without confirming ownership. Rerun with `-p:UseAppHost=false` after parent integrates WorkService.
- No C# errors were reported in this agent's RoomIssueQuantityRules edits.
