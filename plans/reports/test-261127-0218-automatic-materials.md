# Automatic materials regression handoff

Authority: plans/261127-0218-remove-manual-materials/plan.md, approved 27 November automatic consumption and legacy reconciliation policy.

Files updated (tests only): TaskSupplyDatabaseTests.cs, LegacyCleaningShiftDatabaseTests.cs, AutomaticShiftDatabaseTests.cs, RoomSupplyAssessmentTests.cs.

Backup completed before fixtures: localhost HotelOpsCompactWorkdayTestAuto20261126, deployment/private/before-manual-removal-auto-20261127.bak; COPY_ONLY,INIT,CHECKSUM processed 4665 pages. RESTORE VERIFYONLY WITH CHECKSUM returned valid backup.

Validation: dotnet build HotelOps.slnx -p:UseAppHost=false --no-restore FAILED with 0 warnings and CS1061 WorkService.cs:425 calls removed Consume method. Focused dotnet test also failed compilation on same error, so execution NOT RUN. Both processes exited 1; no owned background process remains. No JavaScript module changed, node syntax check not applicable. No production data or schema changed. No API or browser verification.

Coverage (implemented assertions, NOT reported PASS):
- T01: TaskSupply consumption at canonical quantity plus AutomaticShift full WorkService start.
- T02: Expired batch rejects Reserve without reservations or extra warehouse movements; full WorkService shortage scenario remains missing.
- T03: ConsumeAtStart same and different key retries cannot add USE; HTTP start retry still missing.
- T04: MISSING two-connection concurrent start.
- T05: Savepoint rollback restores balances, reservations, USE ledger and ASSIGNED status; full transition fault injection still missing.
- T06: Existing Note2511 refill approval/issue idempotency test not executed here. MISSING combined shortage/refill/start retry.
- T07/T08: Parent owns photo completion checks.
- T09: Three contract tests reject removed RoomAssessment/AssessRoom/Consume entry points. Retired six unit tests for explicitly removed manual calculation policy.
- T10: AutomaticShift invokes ValidateForCompletion and asserts Used and warehouse movement count unchanged. Actual completion with photos still needs verification.
- T11/T12: Parent owns inspection and rework checks.
- T13: MISSING positive consumable end-shift return scenario.
- T14: Legacy ValidateForCompletion returns LEGACY disposition without changing balance/reservation rowversions, custody or ledger; expired-shift guard still enforced. HTTP completion missing.
- T15: Existing Note2511 refill test remains; partial issue not verified here.

Parent integration needed: implement ValidateForCompletion(long,Guid,CancellationToken) returning Task<string>, legacy disposition containing LEGACY, and remove old WorkService.Consume call. Rerun focused tests matching TaskSupplyDatabaseTests, LegacyCleaningShiftDatabaseTests, AutomaticShiftDatabaseTests, RoomSupplyAssessmentTests with HOTELOPS_AUTO_SHIFT_TEST and HOTELOPS_TASK_SUPPLY_TEST pointing to backed-up clone. Then broader mandatory gates. Add new START missing-ledger fail-closed regression and T04/T06/T13. No new automatic-material SQL test file created because completion contract was not ready at attempted compilation.
