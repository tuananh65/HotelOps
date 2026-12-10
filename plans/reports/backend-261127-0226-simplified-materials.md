Backend contract (implementation underway)
- GET supplies/room-assessments/{id}: RoomSupplyAssessmentDto
- POST same route: SubmitRoomSupplyAssessmentRequest(Guid OperationKey,string RowVersion,IReadOnlyList<RoomSupplyAssessmentInput> Lines)
- input line: long ItemId, decimal? UsableQuantity
- service: RoomAssessment(long workId,CancellationToken ct), ConfirmRoomAssessment(long workId,SubmitRoomSupplyAssessmentRequest request,CancellationToken ct)
- response: WorkId, RoomId, Confirmed, ReadOnly, ExecutionId (START WorkEventId), RowVersion, AllocationId, Lines; each line ItemId, ItemName, StandardQuantity, UsableQuantity, RequiredQuantity, AvailableQuantity, ShortageQuantity, UnitId, UnitCode, IntegerOnly
- immutable audit action SUPPLIES_CONFIRMED EntityType WorkItem EntityKey workId; snapshot includes ExecutionId, AssignmentId (work), ShiftAssignmentId, ShiftId, EmployeeId, RoomId and Lines.
Parent completion should check SUPPLIES_CONFIRMED for WorkId (CLEANING only); old consumed reservation/USE may satisfy historical completion without new deductions. No Consume helper will be added.

Implementation completed in five assigned files. DTO IntegerOnly is nullable: existing ReferenceValue metadata has no typed fractional policy in inspected source. Unknown policy permits whole quantities but returns UNIT_QUANTITY_POLICY_REQUIRED for decimal inputs; do not claim all unit metadata resolved. Parent should inspect live canonical unit settings before delivery if a documented setting is available. No guessed unit-name mapping added.

Removed ConsumeAtStart method; kept Reserve for existing explicit legacy reconciliation caller. Parent must remove WorkService calls ConsumeAtStart and Consume (build currently fails solely at those two obsolete calls). Completion owns checking SUPPLIES_CONFIRMED, historical CONSUMED/USE and explicitly permitted legacy audit.

Confirm requires accepted active assignee, CLEANING IN_PROGRESS, real START event, shift access, same-owner allocation. Existing holds retain original custody; different-owner holds reject LEGACY_SUPPLY_RECONCILIATION_REQUIRED. Zero use stores consumed zero reservations + audit but no USE and no warehouse issue. Actual USE goes through StockBatchAccounting.Consume. Original holds above needed quantity record RELEASE for difference. Historical consumed/use returns read-only Historical=true without fabricated usable values or new snapshot. ReadOnly for draft before start/non-owner; configuration fallback only with no allocation. Unknown usable remains null.

Build command run: dotnet build HotelOps.slnx -p:UseAppHost=false --no-restore. Initial result FAILED: two parent-owned obsolete WorkService methods. Nullable warnings in new service corrected. Database/API mutation tests NOT RUN; no actual DB writes performed. node --check is not applicable to C# modules; .NET compile is the syntax gate.
