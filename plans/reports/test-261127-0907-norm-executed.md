# K?t qu? ki?m th? ??nh m?c ? 27/11/2026

Status: DONE_WITH_CONCERNS

Build: PASSED, 0 warnings, 0 errors. Full suite: FAILED ? 222 passed, 1 failed, 10 skipped, 233 total. Kh?ng s?a m? s?n ph?m; kh?ng h? assertion.

## L?i c?n phi?n t?ch h?p s?a

`AutomaticShiftDatabaseTests.ScheduledStaffOperateWithoutCheckInAndOldCustodyDoesNotBlockNewShift`, d?ng 266: b?t ??u c?ng vi?c khi nh?n vi?n ?? c? timer ?ang m? ph?i tr? `ApiException` / `ACTIVE_WORK_IN_PROGRESS`. Th?c t? `DbUpdateException`, SQL unique index `UX_work_intervals_user_id`, duplicate user427. `WorkService.ActCore` d?ng 407 th?m interval m?i v? d?ng 478 SaveChanges; kh?ng c? guard `ACTIVE_WORK_IN_PROGRESS` trong file ???c ph?c h?i. L?i s?n ph?m t?i hi?n c? focused v? full run. Gi? nguy?n test; parent c?n kh?i ph?c guard r?i ch?y l?i.

## Ph?m vi ?? x?c minh

- Completion ?? ??nh m?c capacity ? perGuest, kh?ng tr? warehouse l?n n?a, kh?ng USE tr?ng khi g?i l?i.
- Inject l?i ghi audit sau consumption: giao d?ch ngo?i/savepoint rollback custody/USE/audit. ??y l? ki?m th? service trong outer transaction, ch?a ch?ng minh HTTP transaction.
- Batch h?t h?n g?y thi?u h?ng UC-153, kh?ng USE ho?c stock movement m?i.
- Ca k?t th?c: tr? to?n b? v?t t? ch?a d?ng d? c?ng vi?c IN_PROGRESS, ??ng allocation, g?i cleanup l?i kh?ng RETURN tr?ng.
- H?y refill pending manager: CANCELLED, clear queue/handler, audit h? th?ng, gi? lines/history, kh?ng additional issue.
- C?ng vi?c b?t ??u ng?y tr??c ch?a c? USE: ti?u hao ??y ?? t? ca hi?n t?i; USE c?ng vi?c kh?c kh?ng ??i; ngo?i ca b? t? ch?i.
- Initial shortage v? stale unit kh?ng ph?t sinh c?p h?ng m?t ph?n.
- Endpoint assessment ch? c?n GET theo route reflection; serialization l?ch s? gi? nullable/zero observation; matching historical USE unit tests pass.

## File test ?? s?a

- `tests/HotelOps.Compact.Tests/TaskSupplyDatabaseTests.cs`: b? caller ConfirmRoomAssessment ?? retired, b? legacy flag ?? x?a, ch?p nh?n exact SQL clone m?i, fixture gi?08:25UTC/ca480?960 kh?p backup.
- `tests/HotelOps.Compact.Tests/LegacyCleaningShiftDatabaseTests.cs`: t??ng t? guard/flag, fixture08:05UTC/ca480?960.
- `tests/HotelOps.Compact.Tests/AutomaticShiftDatabaseTests.cs`: ch?p nh?n exact clone m?i, b? assertion flag ?? x?a. Gi? assertion timer ?ang fail.
- `tests/HotelOps.Compact.Tests/RoomSupplyAssessmentTests.cs`: DTO ??c RoomSupplyAssessmentLine thay DTO input ?? b?; th?m route ch? GET.
- `HistoricalSupplyEvidenceTests.cs`: kh?ng s?a.

## M?i tr??ng v? b?ng ch?ng

T?o m?i `HotelOpsCompactWorkdayTestNormSql20261127` t? `deployment/private/before-norm-lifecycle-20261127-0907.bak`, logical files HotelOpsCompactDB/HotelOpsCompactDB_log, physical files `deployment/private/norm-sql-20261127.mdf` v? `_log.ldf`. Kh?ng restore/ghi database ch?nh ho?c clone HTTP c?a parent. Clone gi? l?i ?? t?i ch?y. T?t c? fixture SQL rollback; truy v?n sau full run: 0 work test v? 0 assignment ng?y28/11 t?n d?. Kh?ng t?o process/server n?n.

- `norm-test-build-first.log`: build passed.
- `norm-focused-first.log`: 10 pass / 3 fail; hai l?i fixture ch?n sai ca (backup ca480?960, test c?960?1440) ?? s?a; m?t l?i s?n ph?m timer n?u tr?n.
- `norm-focused-second.log`: hai test TaskSupply/Legacy pass sau s?a fixture.
- `norm-full-first.log`: full solution 222 pass / 1 fail / 10 skip.
- `norm-source-before.csv` v? `norm-source-after.csv`: SHA256 to?n b? Compact C# kh?p, source kh?ng ??i trong full run.
- `node --check scripts/verification/p0-runtime-supply-scenarios.mjs`: passed; script kh?ng s?a, kh?ng thay th? C# build.

L?nh ch?y full:
```powershell
$env:HOTELOPS_TASK_SUPPLY_TEST='Server=localhost;Database=HotelOpsCompactWorkdayTestNormSql20261127;Integrated Security=True;TrustServerCertificate=True'
$env:HOTELOPS_AUTO_SHIFT_TEST=$env:HOTELOPS_TASK_SUPPLY_TEST
dotnet test HotelOps.slnx --artifacts-path plans/reports/norm-test-build -v minimal
```

Gi?i h?n: 10 SQL integration kh?c skip v? c?c env ri?ng ch?a b?t (maintenance worker, worker, workday candidates, account, Note2511). HTTP/browse do parent ph? tr?ch. Ch?a th?m ca late fulfill sau expiry/pending storekeeper, reserved legacy settlement, historical snapshot kh?ng topup qua database. Kh?ng tuy?n b? to?n b? ki?m th? pass; c?n s?a guard timer v? rerun tr??c b?n giao.
