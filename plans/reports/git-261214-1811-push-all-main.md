# Ki?m ch?ng tr??c khi ??y to?n b? ch?nh s?a l?n main

## Ph?m vi

Ng??i d?ng cho ph?p commit/push to?n b? ch?nh s?a. H?p nh?t origin/main t?i `224527d35893b6678a99f6830812112098e6676e`, gi? lu?ng v?t t? c? nh?n v? t?i s?n m?i c?a main. Ba commit local: `53572526` (ho?n th?nh d?n ph?ng b?ng ?nh), `0bb0f9c1` (inbox v?t t? v? nh?c ca), `8f5d8755` (t?i li?u). Commit merge s? ch?a ph?n t?ch h?p v? h?i quy cu?i.

- CLEANING kh?ng c?n c?n x?c nh?n v?t t? khi g?i ho?n th?nh; gi? ?nh, quy?n, tr?ng th?i v? version. G? ph?n v?t t? trong chi ti?t d?n ph?ng; gi? lu?ng b?o tr?.
- Y?u c?u v?t t? c? trong inbox tr??c khi b?m th?ng b?o, t?n tr?ng quy?n/chi nh?nh v? m? ??ng lu?ng ch?ng t?.
- Gi? t? k?t ca c?c vai tr? kh?c; HK_STAFF k?t ca th? c?ng, nh?c ?? t? 15 ph?t tr??c gi? k?t th?c, nh?c ??u ca m? form v?t t? c? nh?n hi?n h?nh c?a main.
- Ghi nh?n ?? m? form theo assignmentId do API form tr? v?, kh?ng ph? thu?c snapshot workday c? th? tr?ng/c?. Ch? form ??u ca t?i th?nh c?ng m?i ghi nh?n; form b? sung v? l?i t?i kh?ng l?m m?t nh?c.

## Ki?m ch?ng

- Backend Release build: Passed, 0 warnings/errors. Full solution tests: 475 passed, 172 conditional SQL skips, 0 failed.
- Frontend `npm.cmd run build`: Passed. C?n 2 c?nh b?o PURE annotation c?a th? vi?n SignalR.
- Browser reminders: 15/15 passed; null/stale workday, m? ca m?i, user/branch, quy?n, t?i ch?m/retry, giao ca qua ng?y v? popup desktop/mobile.
- Full Compact cu?i: 107/107 passed, 0 failed/skipped. Log c?c b?: `artifacts/ship-main-compact-final.log`.
- Deployment contracts tr?n b?n xu?t Git s?ch: 16/16 passed; kh?ng ch?y SQL trong b??c n?y.
- Review ??c l?p ph?n t?ch h?p v? b?n s?a reminder cu?i: kh?ng c?n finding ch?n.
- Qu?t credential tr?n index v? `git diff --check`: Passed. Kh?ng ??a cache, backup, dependency t?i v?, c?u h?nh c?c b? ho?c t?i li?u g?c th? nghi?m v?o Git.

C?c l?i ki?m ch?ng ?? x? l?: PowerShell ch?n npm.ps1 n?n d?ng npm.cmd; test reminder ch? resource timing d??i ??ng h? gi? b? timeout, ??i sang ch? ph?n h?i fixture; full Compact c? 1/107 test asset ??c payload tr??c request, th?m ch? handler v? gi? nguy?n assertions, nh?m asset 9/9 v? full 107/107 sau s?a. Kh?ng s?a logic s?n ph?m t?i s?n ?? n? test.

## Database v? runtime

Kh?ng thay schema, SQL script, generated entity ho?c DbContext so v?i main. Kh?ng ch?y migration, import hay SQL s?a d? li?u trong l??t t?ch h?p/push n?y. Kh?ng c?n SQL b? sung cho c?c thay ??i c?a l??t n?y. Vi?c r?t gi?i h?n l? do ? database ?? ???c ch?p thu?n ? t?c v? c? kh?ng ph?i thay ??i m?i c?a ??t push.

Browser tests d?ng component th?c v?i HTTP fixtures; c?c SQL integration tests thi?u ?i?u ki?n ch?y ???c b?o skipped, kh?ng coi l? passed. Kh?ng th?c hi?n quy tr?nh m?i ghi d? li?u tr?n database Development. Kh?ng c?p nh?t hay tri?n khai Production. Gi? runtime Development hi?n c?: API PID 29596/5081, Vite PID 24688/5173; API ?ang d?ng binary Debug c?, build ki?m ch?ng l? Release. C?c ti?n tr?nh test/build do l??t n?y t?o ?? ho?n t?t.

## Tr?ng th?i xu?t b?n l?c ghi b?o c?o

?? ???c ng??i d?ng cho ph?p push th?ng main. B?o c?o ghi tr??c commit merge/push ?? kh?ng t? x?c nh?n m?t thao t?c ch?a x?y ra; SHA remote v? CI ???c ki?m tra sau push v? b?o tr?c ti?p cho ng??i d?ng. Kh?ng force-push.

## Danh s?ch thay ??i so v?i main tr??c t?ch h?p

`A`: th?m; `M`: s?a; `D`: x?a. Danh s?ch d??i g?m ch?nh s?a ?? c? t? c?c t?c v? tr??c v? ph?n t?ch h?p l?n n?y; th?m ch?nh b?o c?o n?y.

```text
M	docs/ui/compact-ux.md
M	frontend/src/compact/alert-popup.css
M	frontend/src/compact/alert-popup.tsx
M	frontend/src/compact/app.tsx
M	frontend/src/compact/documents.tsx
A	frontend/src/compact/material-request-inbox.ts
M	frontend/src/compact/personal-material-request.tsx
M	frontend/src/compact/personal-materials.tsx
M	frontend/src/compact/personal-overview.tsx
M	frontend/src/compact/requests.tsx
M	frontend/src/compact/shift-close.tsx
A	frontend/src/compact/shift-reminders.ts
M	frontend/src/compact/use-domain-requests.ts
M	frontend/src/compact/work.tsx
M	frontend/tests/compact-assets-registration.test.mjs
A	frontend/tests/compact-material-inbox.test.mjs
A	frontend/tests/compact-shift-reminders.test.mjs
M	plans/261210-1720-vietnamese-text-validation/plan.md
A	plans/261214-1447-cleaning-photo-completion/plan.md
A	plans/261214-1541-material-request-inbox/plan.md
A	plans/261214-1620-shift-lifecycle-reminders/plan.md
A	plans/261214-1811-push-all-main/plan.md
A	plans/journals/2026-12-14-hon-thnh-dn-phng-ch-cn-nh.md
A	plans/journals/2026-12-14-housekeeping-shift-lifecycle-reminders.md
A	plans/journals/2026-12-14-material-requests-in-unified-inbox.md
A	plans/reports/database-261210-2024-finaldb-comparison.md
A	plans/reports/explorer-261214-1632-shift-reminders-review.md
A	plans/reports/fix-261214-1453-cleaning-photo-completion.md
A	plans/reports/fix-261214-1541-material-request-inbox.md
A	plans/reports/fix-261214-1620-shift-lifecycle-reminders.md
A	plans/reports/git-261210-1755-push-all-main.md
D	plans/reports/integration-261210-1720-vietnamese-text-validation.md
A	plans/reports/integration-261214-1811-main-frontend.md
A	plans/reports/worker-261214-1626-shift-auto-end-tests.md
A	plans/reports/worker-261214-1626-shift-reminders-browser-tests.md
M	src/HotelOps.Api/Compact/Services/WorkService.cs
A	tests/HotelOps.Compact.Tests/CleaningPhotoCompletionTests.cs
M	tests/HotelOps.Compact.Tests/HousekeepingShiftClosureTests.cs
M	tests/HotelOps.Compact.Tests/ShiftExpiryTests.cs
A	plans/reports/git-261214-1811-push-all-main.md
```
