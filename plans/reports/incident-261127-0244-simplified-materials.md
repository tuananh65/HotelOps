# Room-issue compatibility before material confirmation

Status: DONE_WITH_CONCERNS

## Implemented

- `src/HotelOps.Api/Compact/Services/RoomIssueQuantityRules.cs`: retain legacy reservation quantity less USE, including reduced or zero custody. When no custody exists, verify cleaning/rework belongs to branch and room, then obtain the same norm source as assessment: current active employee allocation snapshot, otherwise current group-A configuration, multiplied by active room-type capacity. Deduct recorded work/item/branch USE. A prior SUPPLIES_CONFIRMED audit cannot reopen a missing reservation. An existing custody set cannot gain an extra item through fallback.
- `tests/HotelOps.Compact.Tests/RoomIssueQuantityTests.cs`: add cases for no reservation, partial/full recorded consumption, reduced/zero legacy holds, physical report and material commitment caps, invalid consumption evidence.
- All reads are asynchronous, cancellation-aware and read-only. No stock, reservation, assessment, audit, permission, schema, git or main-database mutation.

The returned quantity remains an upper bound for the explicitly submitted physical report, not an assertion of room stock or missing quantity. Existing CreateRoomIssue subtracts prior reports; CreateRoomRemediation subtracts commitments including net deliveries, preserving anti-duplication behavior without subtracting them twice inside the helper. Confirmed consumption remains zero outstanding; this repair specifically restores reporting before confirmation.

## Verification

- Build Passed: `dotnet build HotelOps.slnx --no-restore --verbosity minimal`: 0 warnings, 0 errors.
- Focused tests Passed: `dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --filter FullyQualifiedName~RoomIssueQuantityTests --no-restore --verbosity minimal`: 27 passed, 0 failed, 0 skipped.
- Initial test run found two xUnit nullable-decimal InlineData conversion failures; corrected test parameter to nullable integer before the passing rerun.
- Scoped `git diff --check`: passed.
- No JavaScript modified; node --check does not apply to these C# files.

## Integration verification still owned by parent/test agent

No live API or SQL clone test run by this agent. Test the query path with actual fixture: new started cleaning with no reservation and no USE, valid canonical item norm, positive MISSING report, request within norm, duplicate report/request rejected; another item absent from active allocation rejected rather than silently using current config; reduced legacy reservation unchanged. Also verify saved confirmation without reservation remains blocked. No main API started, no main database touched. Full solution tests remain with parent/test agent.
