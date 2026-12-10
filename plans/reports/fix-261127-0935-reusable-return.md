# Hoàn tr? v?t tu tái s? d?ng cu?i ca

Status: DONE_WITH_CONCERNS

- Ðã s?a StaffSupplyService.Reusable.cs: chuy?n toàn b? v?t tu nhân viên gi? v? kho; STAFF_HOLDING thành READY, DIRTY/DAMAGED gi? nguyên. Ð? ngh? h?y PENDING theo v?t tu DAMAGED sang v? trí kho trong cùng transaction/khóa supply; gi? nguyên s? lu?ng, ngu?i t?o và tr?ng thái, không t? duy?t/t? ch?i. Ghi audit REUSABLE_WRITE_OFF_RELOCATED v?i v? trí cu/m?i. RowVersion d?i d? ngan quy?t d?nh trên phiên b?n cu.
- Ki?m tra ReusableAccounting, ReusableInventoryService.Decide và mapping/entity hi?n có: quy?t d?nh d?c PositionId hi?n t?i, yêu c?u DAMAGED, h?ch toán xu?t kho khi h?y. SQL clone không có trigger reusable/write-off ngan d?i v? trí. Không d?i schema/entity/quy?n/lu?ng duy?t.
- Thêm tests/HotelOps.Compact.Tests/AutomaticReusableReturnDatabaseTests.cs. Dùng kho th?c và h?ch toán th?c d? c?p/chuy?n v?t tu trong fixture rollback; xác minh s?ch/b?n/h?ng, d? ngh? ch? duy?t, b?o v? pooled custody c?a ca m?i hon, idempotency và d? li?u khôi ph?c sau rollback.

## Ki?m ch?ng

- dotnet build HotelOps.slnx --artifacts-path plans/reports/reusable-return-build: Passed, 0 warnings, 0 errors.
- dotnet test HotelOps.slnx --artifacts-path plans/reports/reusable-return-build --no-build --no-restore --filter FullyQualifiedName~AutomaticReusableReturnDatabaseTests: Passed 1, Failed 0, Skipped 0.
- Ch? SQL clone HotelOpsCompactWorkdayTestNormSql20261127, Windows authentication, transaction rollback; test ki?m tra tên DB chính xác và IntegratedSecurity tru?c k?t n?i. Không ghi main DB.
- TRX: reusable-return-results/reusable-return.trx.
- node --check deployment/private/guard-auto-reusable-return.cjs: Passed (helper hi?n h?u, không s?a).
- git diff --check trên ph?m vi: Passed.
- L?i build d?u tiên do test g?i internal Lock tr?c ti?p; s?a reflection theo m?u test hi?n có và build l?i d?t. Hai l?n dò connection ban d?u sai key/property PowerShell; không có mutation, dã s?a constructor/indexer và khóa tên clone tru?c test.

## Gi?i h?n

- Chua ch?y HTTP/API quy?t d?nh duy?t h?y sau relocation; ki?m ch?ng b?ng source cho contract Decide và test SQL xác nh?n proposal v?n PENDING/encumbered dúng v? trí, s? lu?ng, actor; không t? quy?t d?nh thay ngu?i duy?t.
- Test g?i helper ReturnReusable d? t?p trung các tru?ng h?p riêng; test AutomaticReturnDatabaseTests hi?n h?u c?a parent bao ph? dóng ca.
- Không commit/push/branch/deploy; không thay d?i file ngoài module và test du?c giao (ngo?i tr? báo cáo/artifacts ki?m ch?ng).
