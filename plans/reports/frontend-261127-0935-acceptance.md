Status: DONE_WITH_CONCERNS
Summary: UI consumes full room norm at ACCEPT/implicit START in copy; removes completion refill flow; continuation markers enable completion/photo form and resume only when backend capability explicitly true. Existing hidden pause UX preserved. Workday and current UX decision describe all remaining supplies returning and pending refill stopping.

REQUIRED PARENT CONTRACT: GET work/{id} capabilities.canContinueCleaning = await CleaningContinuationAccess.CanFinishExisting(db, actor, clock, id, w.BranchId, ct). Without this field true, global ShiftCommandGuard continues blocking complete/resume after shift. No backend edits made. Refresh detail after shift expiry must return the capability; verify open drawer transition in browser. New accept/start and other commands have no continuation marker.

Modified files:
- frontend/src/compact/work.tsx
- frontend/src/compact/shift-command-guard.tsx
- frontend/src/compact/room-material-verification.tsx
- frontend/src/compact/cleaning-completion-report.tsx
- frontend/src/compact/p0-error-messages.ts
- frontend/src/compact/workday.tsx
- frontend/tests/compact-material-verification.test.mjs
- docs/ui/compact-ux.md

Validation: node --check test script PASSED; test:compact:ci PASSED 18/18; production build PASSED with two existing SignalR PURE annotation warnings. Initial test assertion for shortage-at-completion updated to assert absence per new decision. Initial build import problem fixed (ApiError still used in image history). API/SQL/browser live NOT RUN. No server process started, no commit/push, no C# or database changes. git diff unavailable: workspace not recognized as Git repository in tool invocation.

Concerns: Parent must implement capability and verify API authorization and no double consumption in real clone. Global guard polls shift access every 15 seconds; server remains authority at exact expiry. No new physical receipt UI added. Existing inventory UI is outside consumption continuation markers.
