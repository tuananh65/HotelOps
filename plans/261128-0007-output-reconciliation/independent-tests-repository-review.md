# Independent repository and test-document re-audit

Status: DONE_WITH_CONCERNS

Repository and guide review completed; test documents pending author completion, not failed. No application or authored artifacts changed.

- DOCS-F01 ? VERIFIED_STRUCTURE_RENDER_UNVERIFIED: All database Markdown separator widths match headers; 68 five-column tables scanned, 67 corrections in manifest. Target renderer not checked.
- DATA-D01 ? RESOLVED: database.md optional one-to-one workflow/document agrees with p0-requests.sql:32 filtered unique document_id.
- DATA-D02 ? RESOLVED: database-stock.md decimal(19,6) persisted agrees with 01_Schema.sql:453 and HotelOpsCompactDbContext.cs:606-609.
- FE-D02 ? RESOLVED: S22 drops UI advisory mapping only; stock.tsx has no advisory match while AdvisoryController retains POST api/v2/advisory.
- BUS-D04 ? RESOLVED: Current opening text: full refill or reject, HK manual end, delayed return. Verified RequestWorkflowService.Actions.cs:26,135-146; StaffSupplyService.Return.cs:10-25; ShiftExpiryService.cs:164. Superseded text preserved in repository backup and diff.
- FE-D04 ? RESOLVED_DUPLICATE: Same correction as BUS-D04.
- DOC-01 ? VERIFIED_SOURCE_AND_HISTORY_RENDER_E2E_UNVERIFIED: Six Markdown originals preserved byte-identically as suffix. Three DOCX preserve original run sequence as suffix, and all other parts except document.xml and document.xml.rels byte-identically; ZIP CRC passes. New guide has zero broken local links. app.tsx role/hash paths, housekeeping-workspace history, supply return/refill, HK expiry exception and completion photo/reason contracts checked. Word rendering and live walkthrough not verified.
- TEST-01 ? PENDING_TEST_ARTIFACT_REVIEW: test-changes.json absent; author still editing. No pass or failure inferred for unchanged work in progress.
- TEST-02 ? PENDING_TEST_ARTIFACT_REVIEW: test-changes.json absent; author still editing. No pass or failure inferred for unchanged work in progress.
- TEST-03 ? PENDING_TEST_ARTIFACT_REVIEW: test-changes.json absent; author still editing. No pass or failure inferred for unchanged work in progress.
- TEST-04 ? PENDING_TEST_ARTIFACT_REVIEW: test-changes.json absent; author still editing. No pass or failure inferred for unchanged work in progress.
- TEST-05 ? PENDING_TEST_ARTIFACT_REVIEW: test-changes.json absent; author still editing. No pass or failure inferred for unchanged work in progress.
- TEST-06 ? PENDING_TEST_ARTIFACT_REVIEW: test-changes.json absent; author still editing. No pass or failure inferred for unchanged work in progress.
- TEST-07 ? PENDING_TEST_ARTIFACT_REVIEW: test-changes.json absent; author still editing. No pass or failure inferred for unchanged work in progress.
- TEST-08 ? PENDING_TEST_ARTIFACT_REVIEW: test-changes.json absent; author still editing. No pass or failure inferred for unchanged work in progress.
- FE-D03 ? PENDING_TEST_ARTIFACT_REVIEW: test-changes.json absent; author still editing. No pass or failure inferred for unchanged work in progress.

Outstanding verification:

- Compare Report5.0 and four workbooks to originals once test-changes.json exists: IDs, formulas, historical results, changed expectations, regression NOT RUN, changes record.
- TEST-03 historical harness and coverage evidence must remain unverified unless provided.
- Target Markdown/Word rendering and live guide E2E unverified.

Build, application tests, API and database: NOT RUN. Corrected node stdin syntax check passed. UTF-8 reports only.

Corrective finding REVIEW-TRACE-01: 14 repository files differ from manifest after_sha256. Refresh final hashes/diffs after concurrent edits settle. This is evidence-manifest drift, not proof the documents are wrong. Exact paths are in companion JSON.
