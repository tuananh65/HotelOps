# Independent corrections review

Readable report regenerated from the unchanged reviewer JSON to remove encoding corruption. Review conclusions are unchanged.

Status: DONE_WITH_CONCERNS

Scope: Independent correction verification only; excludes test documents, remaining historical diagrams, global delivery-manifest.

| Finding | Evidence and disposition |
|---|---|
| REVIEW-01 | {"id": "REVIEW-01", "status": "VERIFIED_DOCUMENT_CORRECTION", "assessment": "SRS image14 visibly separates supervisor management from assigned Maintenance Staff execution and result/photos. PASS resolves incident with independent HK readiness check; FAIL ends attempt while blocks remain.", "evidence": "WorkService.RoomIssueActions.cs:84-101; WorkService.MaintenanceOutcome.cs:24-72; scripts/database/compact-v2/v2-recover-maintenance.sql:47-50"} |
| REVIEW-02 | {"id": "REVIEW-02", "status": "VERIFIED_DOCUMENT_CORRECTION", "assessment": "GBR-023/024 rationale cells now describe expiring initial access and email recovery; both obsolete rationales absent.", "evidence": "Report-3:6041-6042; AccountInvitationService.cs:19-32,51-89"} |
| REVIEW-03 | {"id": "REVIEW-03", "status": "VERIFIED_DOCUMENT_CORRECTION", "assessment": "UC139 and UC152 explicitly separate worker eligibility from authenticated user interactions; no login session required for automatic activation/allocation.", "evidence": "ShiftExpiryService.cs:18-79,193-209; StaffSupplyService.cs:103-116; WorkdayService.cs:112-135"} |
| REVIEW-04 | {"id": "REVIEW-04", "status": "VERIFIED_DOCUMENT_CORRECTION", "assessment": "New image68 visibly shows atomic manual ENDED plus RETURN_SCHEDULED, deferred processing at/after five minutes, RETURNED_CLOSED separately, and no automatic HK expiry.", "evidence": "WorkdayService.cs:112-135; StaffSupplyService.Return.cs:10-37,54-82; ShiftExpiryService.cs:116-125,169-189"} |
| REVIEW-05 | {"id": "REVIEW-05", "status": "VERIFIED_DOCUMENT_CORRECTION", "assessment": "UC165 now includes Maintenance Staff; source SQL explicitly grants ATTENDANCE_RECORD OWN. This is permission/actor documentation verification, not proof of current UI access or live database grants.", "evidence": "scripts/database/compact-v2/v2-recover-maintenance.sql:47-50; WorkdayService.cs:16-20"} |
| GUIDE-ROUTING | {"id": "GUIDE-ROUTING", "status": "VERIFIED_DOCUMENT_CORRECTION", "assessment": "Guide removes HK workday shortcut, includes OM shortcut conditionally, states SHIFT_MANAGE and correct App.tsx casing. Final nav and route gate both require SHIFT_MANAGE; no frontend bug fix claimed.", "evidence": "frontend/src/compact/App.tsx:408,440; docs/user-guide/compact-current.md:15-27"} |
| SDS-EIGHT-TABLES | {"id": "SDS-EIGHT-TABLES", "status": "VERIFIED_DOCUMENT_CORRECTION", "assessment": "Independent CREATE parser checked 90 names/types/nullability/identity/default declarations, 51 table constraints and 5 indexes against three SQL scripts. No discrepancy. SQL script declarations are not a live schema inspection.", "evidence": "Report-4:367-609; scripts/database/compact-v2/v2-invitations.sql; v2-inventory-batches.sql; v2-reusable-inventory.sql"} |
| MANIFEST-BYTE-HASH | {"id": "MANIFEST-BYTE-HASH", "status": "VERIFIED", "assessment": "All 26 correction rows match SHA256 of original repository backup bytes or current repository document bytes. delivery-manifest.json excluded.", "evidence": "manifest-corrections.json; originals/repository; current docs"} |

## Validation and limits

`json
{
  "schema_issues": [],
  "preservation": [
    {
      "file": "Report-3_Software Requirement Specification.docx.md",
      "checks": {
        "anchors": {
          "count": 268,
          "preserved": true
        },
        "figures": {
          "count": 0,
          "preserved": true,
          "note": "SRS has no captions matching Figure-number syntax; no positive figure-count claim for SRS."
        },
        "images": {
          "count": 58,
          "preserved": true
        },
        "UC": true,
        "GBR": true
      },
      "sha256": "a9eab540395775ba91b1de0d5a4d7d914beeb1d24a128e667341950bc53945d8"
    },
    {
      "file": "Report-4_Software Design Specification.docx.md",
      "checks": {
        "anchors": {
          "count": 128,
          "preserved": true
        },
        "figures": {
          "count": 71,
          "preserved": true
        },
        "images": {
          "count": 71,
          "preserved": true
        },
        "UC": true,
        "GBR": true
      },
      "sha256": "b86b2a7ebc85a3a9d54e6438ccd80ef7ebaf5bed02698e51889c96c7d4960da1"
    }
  ],
  "limitations": [
    "PL-S02 and BUS-I02 remain OPEN_SOURCE; BUS-I01 remains UNVERIFIED. Documentation correction does not close source defects.",
    "Live database/API/SMTP and Word/export renderer not executed. Existing PNG assets visually inspected, not independently re-rendered from SVG.",
    "No claim of full historical ERD or full original diagram certification.",
    "No source changes; only assigned independent Markdown/JSON reports written."
  ],
  "validation": {
    "node_check": "PASS: node --check plans/261128-0007-output-reconciliation/validate-reaudit.cjs",
    "application_build": "NOT_RUN (review only)",
    "application_tests": "NOT_RUN (review only)",
    "visual_pngs": "image14 and image68 inspected; labels readable; no clipped labels observed",
    "schema_columns": 90,
    "schema_constraints": 51,
    "schema_indexes": 5,
    "manifest_hash_rows": 26,
    "image14_embedded_matches": true,
    "image68_embedded_matches": true
  }
}
`
