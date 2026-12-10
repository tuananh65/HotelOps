# Room supply SQL integration evidence

Status: DONE

Owned test: tests/HotelOps.Compact.Tests/RoomSupplyRequestDatabaseTests.cs.
Actual SQL localhost / HotelOpsCompactWorkdayTestNormSql20261127, exact database guard and Integrated Security. All fixture and business writes were in an outer SERIALIZABLE transaction rolled back after assertions; expected failures used savepoints because Atomic reuses an existing transaction.

Focused test PASS (1 passed, no skip): catalog REUSABLE/ASSET; two-line batch and replay without stock movement; same-branch storekeeper notifications; wrong role, quantity, returned quantity and warehouse rejection; insufficient stock rollback; exact issue for reusable and asset inventory; replay same/new key without additional stock issue; READY decreases by 2, room IN_USE increases by 2, physical ledger -2; asset ledger -1; source FULLY_ISSUED, issue POSTED, request completed; requester notification; baseline document/movement counts restored after outer rollback.

Command: dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --filter FullyQualifiedName~RoomSupplyRequestDatabaseTests --logger "console;verbosity=normal"
Environment: HOTELOPS_TASK_SUPPLY_TEST points to the guarded local test database using Windows authentication.
Build: Passed, zero warnings/errors. Default solution suite: 328 passed, 32 skipped, zero failed (SQL flags absent for default run).

Fixture clock 2026-11-27 03:00 UTC aligns both roles. Asset receipt posted through actual DocumentService inside rollback. Initial harness issues (AsyncLocal accessor, receipt prerequisite, clock, handler assignment and file-edit corruption) were corrected before passing. No production source/schema was modified by the test worker.

Limits: no HTTP endpoint/browser run, no concurrent-client test, no standalone Atomic transaction rollback test. Do not interpret outer transaction savepoint evidence as proof of those paths.
