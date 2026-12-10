# Final two-fix follow-up

Status: DONE

- **DIAG-R04-FINAL: VERIFIED.** Figure 42 SVG/PNG contains AllocationId, Items, Reason, OperationKey, matching RequestWorkflowContracts.cs:3. Allocation ownership/activity, positive whole quantities, snapshot and lifecycle checks match CreateRefill in RequestWorkflowService.Actions.cs:10-30 and Quantities in RequestWorkflowService.cs:126. No warehouse input/active-warehouse assertion. PENDING_STOREKEEPER routing retained.
- **DIAG-ROC-FINAL: VERIFIED.** SRS line 576 retains one valid four-column correction row (date, M, in charge, description). No duplicate orphan row remains. Adjacent historical entries and table continuity inspected.

PNG SHA-256: 1b52439cb1fd8cc57597cb3e13595d1d5c33b866fae4f57e4e04f15e74be66a5. Matches remaining-diagram-corrections.json and embedded image42 bytes exactly. SVG SHA-256: fc08f8057989b0f17597d89d4e69ba42e66a6adda79f3a893f8c6ba8db37555c; ledger has no expected SVG hash. SVG XML parsed successfully. PNG visually inspected: no clipping or obscured arrow endpoints observed.

Focused assertions: PASS. Existing validate-sds.cjs syntax via node --check: PASS. Build, application tests, API and database: NOT RUN; no app/source/database changes. Only these two report files written.

Scope is limited to the two discrepancies; this is not certification of every document figure. Whole-document rendering and independent SVG raster comparison were not performed.

Unresolved questions: none within the assigned scope.
