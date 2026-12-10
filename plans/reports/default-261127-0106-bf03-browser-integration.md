# BF03 HTTP + browser verification

Status: DONE_WITH_CONCERNS

## Actual checks
- PASS: browser has no Start shift button.
- PASS: real POST complete without attachment returns 400 CLEANING_PHOTO_REQUIRED.
- PASS: supervisor/non-assignee upload rejected.
- PASS: arbitrary and truncated PNG bytes rejected (400).
- PASS: actual browser PNG preview, replacement, removal.
- PASS: desktop 1440 and mobile 390 have no document horizontal overflow; screenshots saved.
- BLOCKED: starting assigned work 692 returns 409 CLEANING_ASSIGNEE_NOT_ON_SHIFT. Its assignment predates current shift. Current shift 69 already WORKING in restored DB, with no current allocation; old allocation 4 belongs ended shift 50. This is fixture migration context, not evidence that fresh auto-start fails.
- BLOCKED: completion of legacy work 690 with actual uploaded PNG reaches ROOM_SUPPLIES_NOT_REPLENISHED; updating real legacy assessments with reserved quantities returns ACTIVE_SHIFT_REQUIRED because allocation belongs ended shift. No invented stock or SQL data changes used.
- NOT VERIFIED: successful completion, idempotent/concurrent completion, submitted-image immutability, supervisor image rendering, FAIL/rework history, full-norm deduction/no double debit. Test code contains later assertions but they did not execute.

## Persisted clone changes
- Work 690 paused via API, then resumed via API; remains IN_PROGRESS.
- Work 692 remains ASSIGNED after rejected start.
- At least one real screenshot uploaded to work 690 (unsubmitted attachment); preview-only images stayed local to browser.
- No production edits, schema modifications, commits, or process shutdowns.

## Files and validation
- frontend/tests/compact-cleaning-bf03.mjs: reusable targeted browser + HTTP runner, currently reproduces legacy allocation blocker.
- artifacts/cleaning-bf03/: results.json, started-detail.json, proof-photo.png, completion-1440.png, completion-390.png, staff-text.txt.
- node --check: PASS.
- C# build/test: not run in this browser-only assignment.

## Harness concern
Initial networkidle readiness was unsuitable for SignalR long polling; replaced with heading assertion. Initial teardown printed an isolated test bearer credential through Playwright's route.fetch exception log. Subsequent route errors are caught without logging request headers. Parent should revoke/regenerate isolated test sessions before further use. No credential copied into report or test source.

## Remaining questions
Use a genuinely fresh current-shift fixture with initial allocation and newly assigned work, or explicitly migrate/reconcile the restored legacy work through the owning workflow, to complete the blocked end-to-end chain.
