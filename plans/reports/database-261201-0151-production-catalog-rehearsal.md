# Production catalog cleanup — rehearsal preparation

## Evidence and limits

Evidence below is from the user's SSM outputs, not a direct AWS session. Auto Deploy V2 is paused; keep DEPLOY_ENABLED=false. No application stop or Production cleanup commit is authorized yet.

- Production: HotelOpsCompactDB20261126, SQL container hotelops-db-1.
- Verified COPY_ONLY/CHECKSUM backup: /var/opt/mssql/data/HotelOpsCompactDB20261126_before_catalog_cleanup_5E2D23BFB27144A59C653950016B73C1.bak (35.15 MB).
- Actual restore succeeded into HotelOpsCatalogRehearsal_5E2D23BF, ONLINE/RESTRICTED_USER, separate MDF/LDF. Same SQL instance, not resource isolation. No application should target this database.
- Restored baseline CHECKDB: zero allocation/consistency errors; CHECKCONSTRAINTS: no violations; no disabled/untrusted protections.
- Pending source changes on Production must be checked again after writer maintenance and a new backup before eventual apply.

## Approved data scope

Hard-delete items 211/215/216 (DEMO-ITEM-1/5/6). Direct counts: 3 items, 10 document lines, 6 stock movements, 3 policies, 6 lifecycle profiles. Current stock removed: 100 of each item per warehouse 413/415.

Preserve documents 243/244 with eight retained lines each; preserve all five document headers, audit logs, document_events, notifications. Incoming FK inspection found no line-specific document_events, batch-entry movement references, reversals, source-line children, or supply-ledger references to deletion targets. Document-level references: 19 events and three notifications, all retained.

Normalize item units: 212/214 to UOM227 (Chai), 213 to UOM228 (Cai). Also update 40 document lines (conversion factor1), six supply configurations, 15 staff balances and two request lines; quantities must not change.

## Open business decision

447/465 are already CANCELLED; preserve headers. 448 is STOCKTAKE/COUNTED and will have zero lines. Verified Compact DocumentService.cs at Production-reported commit773fa11: cancel excludes COUNTED. User has now explicitly authorized testing the administrative cancellation on the clone, with retained history and an audit reason, and persisting clone changes for post-change CHECKDB/constraint/UI verification. Production commit remains prohibited until separate confirmation. Initial rollback rehearsal left448 unchanged.

Compact DocumentService.Event at commit773fa11 appends document_events with event_type CANCEL, next revision, actor_user_id, operation_key, reason and document snapshot; it also appends an InventoryDocument audit entry using the same operation key. Need actual clone metadata and an explicitly identified acting application account before generating administrative records; do not infer actor from document creator or old event actor. Additional maintenance-context before/after information should make the direct SSM exception explicit, not impersonate a normal UI action.

## Prepared script

[inventory-catalog-production-rehearsal.sql](inventory-catalog-production-rehearsal.sql) is clone-only and always rolls back. It has no commit mode. Exact row guards, SERIALIZABLE transaction, exclusive locks on the isolated copy, five named trigger exceptions restored before comparison, no disabled FKs/checks, expected-content SHA256 comparison for every user table in primary-key order. Rowversion is excluded only on tables with intended unit updates. Hashes are supporting integrity evidence, not a formal proof. Constraints checked inside the modified transaction; rollback counts and trigger state printed afterward.

First clone execution failed at expected-content comparison for three empty tables: work_checklist_items, account_invitations, reusable_write_offs. User's SSM diagnostic proved empty FOR JSON scalar output and its HASHBYTES result are NULL. Rollback verification returned 3 items/10 lines/6 movements, original UOM211 for retained items, and no disabled triggers. This was a verification-script bug, not evidence of unintended persisted data changes.

Corrected all three before/expected/after hash expressions with COALESCE(empty JSON,N'[]') before hashing. Empty tables remain included in comparison. Local transformation required the exact original SHA256 and exactly three matches for each replacement; corrected full rehearsal still pending user execution. Transfer corrected script by a guarded file-only patch and verify new SHA256 before rerunning. Existing Development script is unchanged. No code build/test required; no commit/push/deploy performed.

## Corrected rollback rehearsal — user SSM evidence

Script SHA256 f0b488d3497403482f8ccadb82847e073cb15f7173c83198acc0f15f538fbda6; remote file /tmp/inventory-catalog-rehearsal-fixed-mxhbhz9m.sql. Result log /tmp/inventory-catalog-rehearsal-result-VWAkkV.log.

- Deletes matched all 28 expected rows across five tables. Unit updates matched 3 items, 40 lines, 6 configurations, 15 balances, 2 request lines.
- All 57 user tables matched expected content; constraint validation and trigger/FK/check state comparisons passed before rollback. Existing document headers, audit, events and notifications remained unchanged under that comparison.
- Retained stock: warehouse413 items212/213/214 =278/178/168; warehouse415 =200/200/200. Units became Chai/Cai/Chai inside transaction.
- Documents243/244 retained eight lines each. Documents447/465 remained CANCELLED with zero lines;448 remained COUNTED with zero lines and is an unresolved business condition.
- Script printed ROLLED BACK. Follow-up target counts3/10/6 restored; no disabled triggers. No cleanup committed on either clone or Production.
- CHECKDB has passed only on the restored baseline so far; modified, committed disposable-copy CHECKDB and final business acceptance are still pending. Production writer maintenance, fresh backup/drift review and explicit commit approval are also pending.

## Remaining gates

## Committed clone verification — user SSM evidence

User executed clone-only script SHA256 f884d9212d52db836880b3bc982ea4309e3dd51b91ac0e1ef1dfa8fe73313270. Result log /tmp/inventory-catalog-clone-result-ICt75X.log. Script printed CLONE COMMITTED; Production was not targeted.

- Deleted exactly28 approved rows; updated3 item units and63 related rows. All57 user tables matched expected content with explicit audit/header exceptions.
- Preserved stock413:278/178/168 and stock415:200/200/200 for items212/213/214; units Chai/Cai/Chai.
- Documents243/244 remain POSTED with8 lines each.447/465 remain CANCELLED with0 lines.448 now CANCELLED with0 lines.
- New document_event493, CANCEL/revision5/actor425, operation A5A8C39D-08B6-4DBF-B64E-E1A7D4D1FA97. Historical revisions1-4 retained. Audit/event totals65/1224; notifications297 unchanged.
- No disabled triggers; pre-commit full protection-state comparison passed. Post-commit CHECKDB returned0 allocation and0 consistency errors; CHECKCONSTRAINTS reported no violations.
- Application/UI against the changed clone has not been verified. No Production commit approval. Next: inspect existing Docker runtime without exposing secrets, establish isolated temporary application route with side effects/background writers controlled, test empty documents and units. Preserve Production routes and paused deployment.

## Clone apply preparation with approved cancellation

User supplied actor username KhoiTM1; SSM read verified user425 ACTIVE/ACTIVE and not deleted. Existing448 event revisions1-4; new event should be revision5. Confirmed clone totals64 document events,1223 audit logs,297 notifications. Backup of the clone before apply succeeded with checksum/VERIFYONLY: /var/opt/mssql/data/HotelOpsCatalogRehearsal_5E2D23BF_before_apply_9C1A1134516C4DE58A974DD91EF23C2C.bak.

[inventory-catalog-clone-apply.sql](inventory-catalog-clone-apply.sql) is a separate explicitly committing clone-only script. The original rollback script is retained. New allowed deltas:448 status CANCELLED and closed_at, one document event CANCEL revision5 and one InventoryDocument/CANCEL audit with before/after JSON and shared operation key. Reason identifies the SSM administrative exception, user-designated approval account and rehearsal context. It does not claim an ordinary UI action. Existing history is hash-compared excluding only captured IDs of the two new rows; their values/counts are checked separately. Notifications remain unchanged. All57 tables compared with expected deltas; all protection states compared. Constraint violations abort before commit; CHECKDB and CHECKCONSTRAINTS also run after clone commit. Post-commit failures require investigation/recovery of clone, not a claimed rollback.

New script has been reviewed statically but not executed yet. Local SQL Server connection failed earlier with an SSL/credential provider error, so no successful local execution is claimed. Transfer with SHA256 verification before running. Application/UI verification and Production maintenance plan remain pending.

1. Rollback rehearsal passed. Inspect clone audit/event schema and identify authorized audit actor, then prepare clone-only committed rehearsal with cancellation448 and append-only history.
2. Verify all57 tables against explicitly permitted deltas (including the new audit/event and448 state), post-change CHECKDB/constraints, inventory quantities and an isolated application instance/UI. Do not repoint or stop Production application for UI tests.
3. Plan/approve writer maintenance (API/background jobs and other writers), fresh Production backup, drift check, and explicit final approval before Production commit.
4. Verify remaining stock, line quantities, units, all protections, historical records, database integrity and website; keep deployment paused.
