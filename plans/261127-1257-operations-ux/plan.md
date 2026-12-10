# Operations UX and assignment rules

Latest user decisions supersede earlier handover behavior: housekeeping can request one supervisor handover only before acceptance. Pending handover blocks accept/start, and accepted work cannot hand over. Preserve all non-housekeeping workflows.

Improve refill form, centered in-page warehouse processing, semantic alert colors and maintenance actionable queues. Remove maintenance-lead checklist configuration and employee schedule screens/links; retain OM scheduling and provide manual HK end outside the removed schedule screen. Audit repair assignment eligibility/routing and fix evidenced bugs.

Ownership: handover_backend_revision backend WorkService.cs/SupervisorHandover/security; requests_ui_revision requests.tsx/css; parent nav/alerts/workUI/maintenanceaudit/runtimeintegration. No schema changes or unrelated cleanup; preserve dirtytree. Backup before SQL changes. Restart local afterbuild withinexistingauthorization, verify UI/API andreportlimits.

Acceptance: one handover action, server rejects bypass/races; warehouse actions centered and usable with existingrole/shift; compact responsive forms; info/success/warning/error distinguish; pendingrepair clear; employee calendar routes absent; maintleadcannotconfigurechecklists; OM scheduling preserved; HKmanualendstillaccessible.

Progress: implementation integrated. Backend build passed; 282 unit tests passed, 20 SQL-dependent skipped; 17 frontend focused tests passed. Live SQL/browser checks in progress. Per-assignment handover limitation replaces delegate's overly broad once-per-work assumption.

Final verification: SQL handover regression passed on isolated clone with rollback. Real browser checks passed for HK Staff, maintenance supervisor, OM and storekeeper, including desktop/mobile refill form and centered request dialogs. API/template authorization and maintenance candidates verified. API restarted on existing 5081; frontend reused 5173. See [delivery report](../reports/operations-ux-current.md) for files, limitations and runtime evidence. No schema change or operational test transactions on the live database.

Design brief: Product / existing HotelOps operational desktop and mobile UI; preserve teal, existing typography and spacing. Restrained colors only for actions and semantic states; centered task dialogs, compact labeled inputs; density 6, motion 1, variance 2. No visual rebranding.
