# Integration contract — housekeeping dispatch

Controllers/workers use this shared contract. Keep all new DTO arguments optional at the end where existing tests/callers need source compatibility; require floor/context in the new business paths at validation time. No new roles/statuses/grants.

## Ownership

- Scheduling/schema worker: WorkdayService*.cs, WorkdayRequests.cs, Workday entities + mapping partial, WorkItem/WorkAssignment mapping only for agreed provenance, SQL new patch, SchemaGate, deployment migration wiring/tests; its own scheduling/schema tests. Do not edit WorkService*.cs, Common.cs or OperationsControllers.cs.
- Dispatch worker: WorkService*.cs, new dispatch evaluator, Common.cs, OperationsControllers.cs, dispatch DTOs and tests. Do not edit WorkdayService*, entities, DbContext, SQL/deployment or frontend.
- Frontend worker: affected frontend/src/compact files and focused tests, including labels/errors. No backend/SQL edits.
- Controller: integration, DB operations, additional acceptance verification, docs/summary, final review coordination. Do not overwrite worker files concurrently.

## Schema and shared helpers

- WorkdayAssignment.FirstFloorLocationId / SecondFloorLocationId: nullable bigint columns `first_floor_location_id` / `second_floor_location_id`, FKs locations, second requires distinct first. Null is legacy unknown; never infer/backfill historical rows.
- WorkAssignment.WorkdayAssignmentId: nullable bigint FK workday_assignments; IsCrossFloorSupport: nullable bool. Both null or both present. New cleaning/rework assignment must record selected active shift and support flag. Keep old assignment rows untouched.
- Keep 57 tables. Proposed 3 FK, 2 checks, 3 triggers yields 237 FK / 119 checks / 44 triggers; verify actual counts. Preserve V3 marker and guards; additive separate patch. Trigger mapping HasTrigger required.
- No duration column: new assignment work.PlannedStartAt and DueAt encode selected 20/25/30 minutes. Do not rewrite historical deadlines. Existing overdue/unknown estimates block new allocation conservatively.
- Scheduling worker provides `HousekeepingFloorPairs.Load(db, branchId, ct)` returning canonical `HousekeepingFloorPairDto[]`; and `HousekeepingFloorPairs.ResolveRoomFloor(db, branchId, roomId, ct)` returning `long?`. DTO declared in `Contracts/WorkdayRequests.cs`: `HousekeepingFloorDto(long LocationId,string Name,int? FloorNumber)`, `HousekeepingFloorPairDto(string Key,string Label,long FirstFloorLocationId,long? SecondFloorLocationId,HousekeepingFloorDto[] Floors)`. Sort real active FLOOR locations by FloorNumber (no null/duplicate order guessing), group adjacent ordered floors, singleton only final odd floor. Invalid hierarchy yields understandable error. Resolve room location through actual FLOOR/AREA parent links, never room code.
- Lock order Workday then StaffSupplies whenever both needed. Use existing transaction-scoped locks/Serializable and recheck before save. Do not call Synchronize under Supply lock.

## Workday API

- `GET /api/v2/workday/floor-pairs?branchId=...` -> `{floorPairs:[HousekeepingFloorPairDto], unavailableReason?:string}`. Read authorization same applicable scheduling authority; service helpers usable internally by dispatch.
- Batch AssignShiftsRequest adds `FloorAssignments` array of `{userId,workDate,firstFloorLocationId,secondFloorLocationId?}` (one per requested employee/date for HK_STAFF only); reject missing/duplicate/out-of-request entries. Single assign accepts equivalent floor IDs.
- Workday read shift objects expose `roleCode`, `requiresFloorPair` (HK_STAFF). Assignment objects expose first/second IDs and floorPairLabel; null legacy clearly identified. Each recorded pair immutable; future cancellation/recreation changes scope without rewriting history.
- SaveWorkdayShiftRequest adds optional `PreviousShiftId` for creating successive HK shifts. Derive/validate StartMinute = predecessor.EndMinute - 60 and distinct staff overlap remains rejected. Existing used shift definitions immutable; UI explains predecessor vs 10-minute handover. Preserve schema same-day shift limits. Do not rewrite existing schedules or seed hours.

## Dispatch API

- Keep old candidates route for non-HK and existing handover compatibility. Add `GET /api/v2/work/cleaning-dispatch?branchId&roomId&durationMinutes&workId?&parentWorkId?&support=false`.
- Response `{candidates:[{userId,employeeCode,fullName,workdayAssignmentId,shiftId,shiftName,shiftStartAt,shiftEndAt,floorPair,isBusy,currentWorkId,nextWorkId,expectedStartAt,expectedEndAt,remainingMinutes,isSupport}],rejectionReasons:[{code,message,count}],serverNow,timeZone,overlapActive,canRequestAssistance}`. FloorPair is HousekeepingFloorPairDto. Empty list has reason. Only eligible candidates listed. WorkId scopes current reassignment; distinguish supervisor dispatch from old self-handover permission.
- Add `IsCrossFloorSupport=false` at end of CreateWorkRequest and ActionRequest; server reevaluates support, slot, room/turnover, full workload, time and authorization atomically. Save PlannedStartAt/DueAt from evaluator; audit original/new schedule and assistance provenance. Reject stale support request if forecast/overlap changes.
- Add `GET /api/v2/work/cleaning-dispatch-board?branchId&personal=false` -> `{groups:[{key,label,firstFloorLocationId,secondFloorLocationId,staff:[candidate-shaped readiness summaries],waitingRooms:[{roomId,code,name,workId,kind,queueEnteredAt,durationMinutes,estimatedDuration,overCapacity,canRequestAssistance,reason,expectedStartAt,expectedEndAt}],overloadedCount}],overlapActive,serverNow,timeZone,currentWorkId?,nextWorkId?,unmappedRooms:[]}`. Fields impossible for readiness summaries may be nullable (no fake actionable candidate). Board forecast loads all authoritative rows, unrelated to UI pagination.
- Personal board restricts server-side to actor's current assigned pair and own current/next IDs; waitingRooms read-only. No whole-branch staff data leakage. New endpoint admission must respect existing branch/role/grants and actor session.
- Ordinary queue endpoint retains existing shape/behavior; frontend combines board metadata for floor groups and only opens create/assign with concrete room + chosen duration. General status tabs/history remain accepted UX.

## Evaluator and forecast semantics

- Current bucket: started unfinished CLEANING/REWORK including ON_HOLD. Next bucket: assigned unfinished not started, including accepted, all floors and support. Completed/pending inspection do not occupy slots. Legacy overload conservatively blocks new work.
- Availability uses server UTC with branch-local shift boundaries; exclude same work during reassign. Deadline for new work <= shift end minus 10 minutes. Floor duty and active valid HK shift mandatory for new assignment. Prior-shift staff eligible during overlap if they fit; future shift excluded.
- Expired or missing/unreliable estimate for unfinished work blocks adding; never silently treat DueAt in past as free, never push old due dates. Recompute eligibility after early completion/cancel/reassign from persisted current state. Stored duration permits estimating remaining queued work without rewriting deadline history; current overdue still blocks.
- Forecast greedy queue order uses existing priority or queue arrival, earliest feasible finish, then floor distance for support. Can project many future sequential rooms even though actual next slot is full. Queue already assigned counted only in that assignee's load, not every staff member. Unspecified queue duration = 30 and estimatedDuration=true.
- Assistance only outside actual 60-minute HK shift overlap and only room forecast could not place in its own pair; same-branch other-pair eligible HK, ordered earliest completion then floor distance. Support flag does not change initial floor duty or reorder existing work.
