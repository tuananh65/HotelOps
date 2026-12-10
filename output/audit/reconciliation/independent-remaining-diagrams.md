# Independent remaining-diagram review

Status: DONE_WITH_CONCERNS

Nine distinct diagrams visually examined, current embedded bytes equal original audit images. Not full129 coverage.

Source references below are relative to `src/HotelOps.Api/Compact/Services/`. Document line numbers reflect the snapshot read during parallel corrections.

SRS line6266 globally preserves older diagrams and gives corrected prose precedence. BF-01 and navigation figures still have unqualified current headings: correct these exact contradictions or add local historical labels and precise current replacement descriptions. SDS historical ERD scoping does not cover sequence diagrams.

## DIAG-R01 ? High

SRS image3 BF-01:616; SDS image50 Figure50:1772 and image51 Figure51:1778

BF-01 consumes after Complete. SDS51 calls Consume(workId,key), posts CONSUMED/Used/USE at completion; SDS50 omits acceptance consumption.

Evidence: WorkService.cs:423-424,443; StaffSupplyService.Completion.cs methods ConsumeForAcceptance, ConsumeAcceptedWork, ValidateForCompletion

Minimum sufficient edit: Move consumption to CLEANING accept/start; completion validates existing consumption without another USE. Preserve historical idempotency. Do not add consumption to REWORK: source guard is CLEANING only.

## DIAG-R02 ? Medium

SRS image22 Figure5.1.4:1271; image23 Figure5.1.5:1277

Navigation retains Start Shift and Start / End Shift despite automatic activation and absent start route.

Evidence: ../Controllers/WorkdayController.cs:20-23; ShiftExpiryService.cs:18-79

Minimum sufficient edit: Replace Start Shift with automatic status/schedule viewing; preserve authorized End Shift and figure numbering.

## DIAG-R03 ? High

SRS image23 Figure5.1.5:1277

Caption is Maintenance Supervisor but Repair Detail leads to Report Completion / Attach Evidence, execution responsibilities of assigned Maintenance Staff.

Evidence: WorkService.RoomIssueActions.cs:84-101; WorkService.MaintenanceReports.cs:13-21,37-45; revised SRS UC054-058

Minimum sufficient edit: Keep supervisor figure and replace execution actions with create/assign/review and read-only evidence. Explicitly separate Staff branches if retaining execution. Do not relabel entire diagram as Staff: MaintenanceInbox requires supervisor in WorkService.MaintenanceInbox.cs:12.

## DIAG-R04 ? High

SDS image42 Figure42:1722

Create refill inserts PENDING_SUPERVISOR and displays Pending Supervisor; source creates PENDING_STOREKEEPER.

Evidence: RequestWorkflowService.Actions.cs:26-28,69,96

Minimum sufficient edit: Change inserted/displayed status to PENDING_STOREKEEPER, direct Storekeeper full issue or reject. Remove supervisor approval from new-refill path.

## DIAG-R05 ? Medium

SDS image46 Figure46:1746

Stock error branch says below approved quantity; source enforces every requested line and exact RequestedQuantity, with no independently reduced quantity.

Evidence: RequestWorkflowService.Actions.cs:135-149

Minimum sufficient edit: Show exact requested count/quantity validation with APPROVED_LINES_MISMATCH before atomic full issue. Replace approved quantity label with full requested quantity.

## DIAG-R06 ? Medium

SDS image44 Figure44:1734

Approve sequence includes refill branch without explaining it only applies to compatibility records already in approval-pending states. New refills never enter it.

Evidence: RequestWorkflowService.Actions.cs:26,123-132

Minimum sufficient edit: Preserve replenishment approval; label refill branch historical/compatibility only and point new requests to Figures42/46. Do not delete surviving compatibility code or claim approve endpoint was removed.

## Checked without a new contradiction

- SRS image25 Issue Refill has no supervisor approval. Approve/Reject is under Material Request Detail, a distinct flow.
- SDS line349 explicitly scopes historical ERD; its old inventory is not treated as an unlabelled current contract.

## Verification and limits

- Nine extracted current PNGs match original audit counterparts byte-for-byte; JSON records SHA-256.
- node --check plans/261128-0007-output-reconciliation/validate-sds.cjs: PASS. No new JavaScript authored.
- Build: NOT_RUN. Tests: NOT_RUN. API and database: NOT_RUN; review only.
- Only independent-remaining-diagrams.md/json and diagram-review previews written; original reports, numbering, valid requirements, application and DB untouched.
- Recovery visual coverage not certified; no invented recovery finding.
- SRS image14 and SDS image68 owned by parallel fixer; not edited or certified here.
- Small PNGs constrain fine-label reading. Findings use readable labels and current source.

Unresolved questions: none necessary for these precise corrections. No whole-corpus certification.
