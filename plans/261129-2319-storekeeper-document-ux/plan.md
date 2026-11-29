# Storekeeper documents UX

Outcome: hide unit price, integer quantity steps, multi-select materials with adjacent quantities, readable document titles, automatic receipt header save, green post/red cancel actions in list instead of drawer.
Scope: Compact inventory frontend using existing APIs and permissions. No schema, roles, stock rules or backend infrastructure changes. Preserve existing user edits. Approved branch: feature/BE2-storekeeper-document-ux from main.
Acceptance: header survives close/reopen and rapid edits; writes serialize versions; errors preserve input; bulk add reports partial failures without replaying saved lines; list actions recheck current server capability; focused browser interaction checks, TypeScript and frontend build.

Status: Implementation and available validation complete. Backend additionally permits cancellation of empty drafts while preserving permission, version, reason and audit checks. No schema changes.
Validation: frontend typecheck/build passed; backend build passed with zero warnings/errors; backend tests 308 passed, 30 skipped; focused browser checks passed with intercepted API responses. SQL integration checks remain unverified without the dedicated test database environment. Existing API process was not restarted.
Report: [implementation report](../reports/implementation-261129-2319-storekeeper-document-ux.md).
