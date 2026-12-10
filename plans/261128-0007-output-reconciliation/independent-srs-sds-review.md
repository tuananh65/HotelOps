# Independent SRS / SDS review

Status: DONE_WITH_CONCERNS

Baseline: 5495c8503497d70d4d0e9b7282581468d783dbea. 104 SRS and 27 SDS ledger changes; independent source inspection for substantive changed flows; eight replacement diagrams. Not whole-audit completion.

VERIFIED concerns documentation only. PL-S02 and BUS-I02 remain OPEN_SOURCE; BUS-I01 remains UNVERIFIED.

## Per-finding results

| ID | Status | Evidence and assessment |
| --- | --- | --- |
| PL-D01 | VERIFIED | SchemaGate.cs:14-28; SDS 317-319,349-360; Current 57/234/116/38 contract correctly distinguished from historical 49-table snapshot; live DB and full V2 ERD remain unverified. |
| PL-D02 | VERIFIED | CompactHost.cs:59-63,127; SDS 294-343,images2/3; Compact runtime, controller namespace and SQL opaque Bearer authentication correctly replace legacy architecture. |
| PL-D03 | VERIFIED | CompactHost.cs:39,56,58; InvitationDeliveryWorker.cs; SDS 314,322,1664; Three workers, intervals, outbox lease/retry, setup/recovery links and separate administrative password reset match source; SMTP not run. |
| PL-D04 | VERIFIED | AuthService.cs:20-22; AccountInvitationService.cs:71-89; SRS UC001,GBR019; Username-only query and revised login/recovery prose agree. |
| BUS-D01 | VERIFIED | RequestWorkflowService.Actions.cs:26,135-149; SRS UC153,GBR175/176; Direct PENDING_STOREKEEPER; exact requested quantities in atomic full issue; claim alone changes no stock. |
| BUS-D02 | PARTIAL | StaffSupplyService.Return.cs:10,23-25,30-37,74-82; SRS UC090/154,GBR174,BF03; SDS image68; SRS correctly separates ENDED, RETURN_SCHEDULED and RETURNED_CLOSED audit events with five-minute deadline. Unchanged SDS end sequence image68 inspected at original size, but small labels prevent full semantic certification. Cross-document end/return visual coverage remains incomplete. |
| BUS-D03 | PARTIAL | ShiftExpiryService.cs:18-79; WorkdayController.cs:20-22; SRS UC139:3673,UC152:3201; SDS Figure67; Automatic activation and absent manual-start route verified. SRS still requires logged-in user as precondition for system-driven UC139/UC152, contradicting worker activation independent of login. |
| FE-D01 | VERIFIED | SDS Figure67/section6.3; WorkdayController.cs:20-22; Caption and new sequence corrected; old anchor retained intentionally for links, not an active-route claim. |
| WFC-D01 | PARTIAL | WorkService.RoomIssueActions.cs:84-101,120; MaintenanceOutcome.cs:24-72; MaintenanceReports.cs:12-45; SRS UC054-058,BF02; SDS Figure55; Corrected worker result/photos, terminal failure and HK reinspection match source. Original SRS image14 still visually assigns execution/resolution to supervisor. |
| WFC-D02 | VERIFIED | DocumentService.Transfers.cs:194-215; SRS UC084,GBR104; Actual receipts only; outstanding dispatched quantity remains pending reconciliation, no automatic loss/source return. |
| UI-D01 | PARTIAL | SRS image14:1132,UC165:3734,permission supplement1152-1159; SDS role model; Major role text corrected, but image14 still links Maintenance Supervisor to Execute Maintenance Work and Resolve Maintenance Incident. UC165 personal attendance actor list also omits Maintenance Staff; needs targeted permission check. |
| UI-D02 | PARTIAL | AccountInvitationService.cs:19-32,50-89; SRS GBR023/024:6042-6043; 30-minute recovery, five-minute cooldown, 24-hour invitation, single-use/fingerprint/session revocation verified. Old rationale cells remain: No public reset token in V1 and Secure first login without email integration. |
| DIA-01 | VERIFIED | SRS image5/BF03; RequestWorkflowService.Actions.cs; StaffSupplyService.Return.cs; Replacement visually inspected; automatic start, direct full-issue/refuse refill, delayed return correct. Embedded PNG equals file; SVG parses. |
| PL-S02 | VERIFIED | SRS6272,GBR008,UC001/002; AuthService.cs:16-45,63-65; Requirement retention verified only. Login/Logout lack explicit audit writes; OPEN_SOURCE retained, no fix claimed and live triggers unverified. |
| BUS-I01 | UNVERIFIED | SRS6273,UC138 notification requirement; Requirement preserved as UNVERIFIED. All worker/outbox/trigger delivery routes not independently exhausted. |
| BUS-I02 | UNVERIFIED | SRS6274,GBR089; original audit BUS-I02; Requirement and OPEN_SOURCE preserved. Current-failure mutation/API and live trigger investigation not independently repeated; no source fix claimed. |

## Remaining concerns

- **REVIEW-01 (High)** SRS section4.3.5 image14, line1132: Confirmed stale supervisor diagram: actor connects to Execute Maintenance Work and Resolve Maintenance Incident. Global disclaimer does not remove contradiction. Correct specific diagram preserving image ID, or explicitly label incompatible links historical locally.
- **REVIEW-02 (Medium)** SRS GBR023/024 rationale cells,6042-6043: Rationales still say without email integration and No public reset token in V1 despite new email/public recovery rules. Update rationale or explicitly mark historical; preserve rule IDs.
- **REVIEW-03 (Medium)** SRS UC139:3673,UC152:3201: Logged-in user precondition conflicts with worker-driven automatic activation/allocation. Limit login requirement to user interactions; document system eligibility for automatic actions.
- **REVIEW-04 (Medium)** SDS Figure68/image68: Original end sequence preserved. Small labels prevent complete independent semantic check. No assertion of immediate-return text is made. Inspect readable source/export and reconcile delayed-return steps before whole visual closure.
- **REVIEW-05 (Low)** SRS UC165:3734: Maintenance Staff absent from personal attendance actor list while revised own-shift boundary includes it. Check actual permission and align actor list if supported; do not invent grants.

## Preservation and validation

- SRS: all 172 UC IDs and 194 GBR IDs retained; 268 anchors; 58 image definitions, 56 unchanged; image4/5 replaced.
- SDS: 128 anchors, original Figure 1-71 numbering retained; 71 images, 65 unchanged; image2/3/55/65/67/69 replaced.
- Eight embedded replacement PNGs equal assets exactly; eight SVG files parse; eight PNGs visually inspected. No broken image reference.
- Both ledgers contain zero literal question marks and zero replacement characters.
- node --check validate-sds.cjs: PASS. Build and tests: NOT_RUN. API, database and SMTP: NOT_RUN.
- Structural Markdown preservation checked; Word export, pagination and whole historical visual corpus remain UNVERIFIED.

## Unresolved questions

- Are old GBR023/024 rationale cells intended as historical? Label explicitly or update.
- Figure68 needs readable source/export before certifying return timing.
- No valid unimplemented requirement was deleted by this reviewer; source gaps remain open.
- Only independent-srs-sds-review.md and independent-srs-sds-review.json were written.
