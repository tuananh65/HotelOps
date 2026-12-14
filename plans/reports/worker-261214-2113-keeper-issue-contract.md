# Keeper issue integration contract

SQL prerequisite for parent: `database/patches/20261205_compact_v3_manual_materials.sql` trigger `TR_supply_manual_receipt` rejects `ADDITIONAL` ledgers when `e.actor_user_id <> a.user_id`. New immediate-credit path will honestly set actor to keeper, and requires narrowly allowing `e.actor_user_id = d.posted_by` for an approved personal request owned by allocation user. Preserve branch, warehouse, item, open allocation, posted ISSUE and over-receipt checks. Identify personal requests from audit `PersonalMaterialRequest`, EntityKey = source request ID, Action = REQUESTED, ActorUserId = source CreatedBy; no receiving room/source work.

Worker is implementing existing generic action route `confirm-issue`, preserving ActionRequest shape and ResourceDto response of source request. `inventory.canConfirmIssue` added. Personal recognition uses persisted PersonalMaterialRequest provenance; unrelated generic maintenance/manual receipt paths stay unchanged.

No SQL run by worker. Parent must validate live trigger and apply approved patch to isolated test fixture before SQL tests. Audit of new credit uses keeper actor throughout.

## Delivery

- Implemented `POST documents/{id}/actions/confirm-issue` through existing action dispatch, source ResourceDto response, `inventory.canConfirmIssue`, entire approved remainder only.
- Generic ISSUE `post` now auto-credits only persisted personal request provenance. Manual/maintenance/room routes keep prior behavior.
- Shared receipt accounting handles consumable batch holdings and reusable IN_TRANSIT -> STAFF_HOLDING. Keeper is genuine ledger/audit/reusable actor; allocation recipient is source creator and persisted original duty from PersonalMaterialRequest audit.
- Confirmation and generic personal post retry recognize successful event before row-version check; source quantities are checked explicitly under shared supply lock. Notification links source MATERIAL_REQUEST.
- New `V3PersonalIssueTests.cs`: immediate credit + retry, additional aggregation, reusable, partial generic post then full confirmation, insufficient stock rollback, quarantined batch rollback, keeper/stale guards, initial kit all-lines, ended original duty rollback. Existing PersonalOutstanding test updated for immediate credit.
- Files: `DocumentService.cs`, `DocumentService.Inventory.cs`, new `DocumentService.PersonalFulfillment.cs`, `StaffSupplyService.Receipt.cs`, new `V3PersonalIssueTests.cs`, `V3PersonalMaterialTests.cs`.
- Validation: git diff --check passed. Build/test/API/SQL not run by worker per controller instruction; parent coordinates mandatory build/tests and fixture patch. No database writes, schema/entity edits, git mutations or servers started.
- Test filters: `FullyQualifiedName~PersonalIssue|FullyQualifiedName~PersonalInitialKit|FullyQualifiedName~PersonalMaterialsOutstanding`; retain `V3HoldingsTests` manual receipt regression tests, which use generic non-personal provenance and should stay unchanged.
- Concurrency design uses existing transaction-scoped StaffSupplies exclusive applock and serializable Atomic transaction, and approved remainder recheck. New tests cover retries/stale state; true concurrent separate connections not executed here.
