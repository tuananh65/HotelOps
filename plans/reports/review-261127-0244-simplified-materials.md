# Independent review — simplified cleaning materials

Status: DONE_WITH_CONCERNS

Reviewed the requested assessment, completion, work service, quantity rules and frontend files against the latest attachment and the explicit instruction allowing old work without valid USE to complete with separate reconciliation. Read-only source review; no source, schema, Git or database mutations. Build/tests/API/browser verification were not run by this reviewer (owned by other agents). No JavaScript module was modified, so node --check is not applicable.

## Findings

### P1 — UI prevents the approved legacy completion exception

Evidence: frontend/src/compact/work.tsx:1364 disables complete whenever materialReady is false. room-material-verification.tsx:34–35 sets readiness only from data.confirmed. StaffSupplyService.Assessment.cs:76–82 marks historical/confirmed only when a CONSUMED reservation or USE exists; an old started task with only RESERVED rows or no supply records is therefore not ready. StaffSupplyService.Completion.cs:38–48 explicitly permits this task to finish with LEGACY_RECONCILIATION_PENDING, but the employee cannot open the photo completion form through the UI.

Reproduce: legacy START without the new materialConsumptionMode marker, IN_PROGRESS, accepted current assignment, no USE, no consumed rows. Load task: complete remains disabled even though backend permits photo completion and separate reconciliation. Allocation/stock shortage can make confirmation impossible, leaving no UI route.

Fix: expose an explicit server-derived completion eligibility/material disposition for legacy pending reconciliation; let the frontend use that eligibility while displaying pending reconciliation distinctly from confirmed. Do not manufacture confirmation or ledger entries. Test both old unconsumed tasks and new unconfirmed tasks (new tasks must remain blocked).

### P1 — Old invalid consumption evidence still blocks completion instead of separate reconciliation

Evidence: StaffSupplyService.Completion.cs:33–35 throws MATERIAL_CONSUMPTION_INVALID whenever an old task has any USE/CONSUMED/automatic-consumption marker but incomplete or mismatched evidence. The legacy pending path at lines 38–48 is unreachable in these cases. This conflicts with the explicit decision covering existing work without valid USE.

Reproduce: old START contract, reservation marked CONSUMED with Quantity > 0 and missing USE; or old automatic-consumption audit with missing rows; or partial historical ledger with quantity mismatch. Even with a valid completion photo and proper assignment the API refuses completion.

Fix: establish old/new execution contract first. For legacy tasks, distinguish valid historical consumption from invalid/incomplete evidence and record pending reconciliation for the latter without changing old inventory records. Preserve strict validation for newly confirmed tasks. Add cases for missing, partial and mismatched legacy ledger evidence.

### P2 — Consumable missing-incident reporting has no usable state for new cleaning tasks

Evidence: WorkService.RoomIssues.cs:51–57 still calls AssessedOutstanding for consumable missing incidents. RoomIssueQuantityRules.cs:56 requires one non-released reservation. New WorkService start creates no reservation (approved change), and assessment creates reservations only during confirmation (StaffSupplyService.Assessment.cs:126–143). Before confirmation incident creation throws CLEANING_SUPPLY_RESERVATION_REQUIRED. After confirmation ReservationOutstanding returns reserved minus consumed, which is zero because confirmation immediately consumes the full actual replenishment. Thus any positive missing quantity is rejected in either state.

Impact: existing consumable missing-incident path is unreachable for new work; shortage cannot be reported using this preserved incident route. Durable-item/damage branches are separate and are not implicated by this finding.

Fix: retain incident reporting with authoritative physical/assessment evidence compatible with the no-reservation-at-start contract, or explicitly establish whether consumable shortages must exclusively use UC-153 and remove/reroute the incompatible option. Do not restore reservations at start or invent stocktake quantities. Preserve the separately functioning durable/damage incident routes.

## Checks that look consistent by source inspection

- Confirmation validates nonblank usable quantity, nonnegative quantity, whole units and <= standard via RoomSupplyAssessmentRules and hardcoded server integerOnly=true.
- Confirmation joins Atomic's Serializable transaction and acquires the shared transaction-owned supply lock before reading and writing supply facts.
- Replays require same operation key, actor and sorted payload before returning saved confirmation. New writes require CLEANING_EXECUTE, active shift, accepted active assignment and IN_PROGRESS.
- USE and batch consumption occur only for positive required quantity; zero rows retain confirmation evidence without creating a USE.
- Completion validates evidence without issuing another consume; rework does not run the cleaning completion consume logic.
- Photo validation, active-assignee checks, room-cycle validation and incident/inspection transitions remain in WorkService.

## Limits

No live concurrency, rollback, role, API or SQL checks performed here. The assessment read endpoint itself does not hold a transaction across reads; no concrete inventory-corruption finding was established from that alone. Report findings concern the exact source read during the active implementation session and should be rechecked after parent fixes.
