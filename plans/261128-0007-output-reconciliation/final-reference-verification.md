# FTR-01 independent reference verification

Status: DONE
Verdict: VERIFIED

Five notes in Report-5.1_Unit_Test_Completed.xlsx / WorkService-RoomIssue now identify the existing destination **Report-5.2_Integration_Test_Completed.xlsx, Reconciliation!A10:P10, IT-REV-009**.

| Cell | Original case | Historical final result |
|---|---|---|
| P35 | UTC483 | Passed |
| P38 | UTC486 | Passed |
| P49 | UTC495 | Passed |
| P51 | UTC497 | Passed |
| P55 | UTC500 | Failed |

Each cell exactly matches final-test-reference-corrections.json; original note text remains a prefix, including UTC500's PERMISSION_DENIED observation. All five case_scan.replacement values point to the complete destination.

The IT target exists: A10 = IT-REV-009; B10 = Maintenance Staff result/photos and independent HK inspection; L10 = Pending; M10/N10 are empty; P10 begins NOT RUN; specification only 28/11/2026. Its workflow covers assigned maintenance worker reports/photos, unauthorized actor/branch guards, and independent housekeeping reinspection. No current PASS is claimed.

The per-cell ledger is chronological. Earlier STAFF placeholders remain as history, followed by FTR-01 entries whose before equals the preceding after and whose after equals the current workbook. This is consistent history, not a current mapping mismatch.

Direct XML comparison against originals verified:

- 490,430 original cells compared; all 178 changed original values match the latest corresponding ledger entries.
- All 1,108 historical case IDs (500 unit, 608 integration), plus their F:O result/date/tester/defect cells, remain unchanged.
- All 721 formula/cache pairs (457 unit, 264 integration) remain exactly equal.
- styles.xml bytes, every original cell style ID and merge range remain unchanged; all workbook XML parts parse.
- Both SHA-256 values match test-changes.json validation entries (see JSON report).

No mismatches found. FTR-01 can be closed as document traceability VERIFIED.

Validation: static document checks Passed. node --check through stdin Passed for the target declaration only. Initial incompatible node flags and Python newline escape syntax errors were corrected; subsequent checks completed successfully. Application build/tests, API calls and database checks: NOT RUN, outside this document-only task. No recalculation or Excel rendering; stored cache preservation is verified, evaluated formula correctness is not claimed. Historical execution provenance remains unverified. No pre-FTR workbook snapshot was supplied, so preservation was checked against originals plus the chronological ledger.

Only final-reference-verification.md and final-reference-verification.json were written. No workbook, ledger, source, database or Git modification.
