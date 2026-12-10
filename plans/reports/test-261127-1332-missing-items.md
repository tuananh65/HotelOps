# Ki?m th? SQL — missing items (27/11/2026)

Status: DONE_WITH_CONCERNS

## Ph?m vi dã hoàn t?t

T?o `tests/HotelOps.Compact.Tests/MissingItemsDatabaseTests.cs` g?m hai ki?m th? tích h?p SQL th?t, dùng các hàm custody/accounting production qua reflection (internal API), transaction SERIALIZABLE và rollback:

- Báo thi?u gi? dúng m?t ph?n ngu?n DIRTY, không l?y ph?n thu?c task khác; ch?n chuy?n di gi?t trong khi ch? xác minh; WRITE_OFF g?n dúng incident và dúng ngu?n; sau dóng incident, ngu?n còn l?i tính dúng, CLEAN và stock movements không b? tr? thêm.
- Chuy?n nguyên lô DIRTY gi? MovementId g?c và v? trí m?i; chuy?n m?t ph?n không nhãn làm ngu?n còn l?i không du?c báo thi?u thay cho task khác.

Ch? file test m?i và báo cáo này du?c ch?nh trong ph?m vi delegate. Không s?a backend/schema, không git write, không d?ng runtime.

## An toàn database

- Ch? k?t n?i `HotelOpsCompactWorkdayTestNormSql20261127`, có assert tên database tru?c transaction.
- Connection string d?c User Secrets, thay qua builder['Initial Catalog']; không in bí m?t.
- Tru?c m?i mutation: BACKUP COPY_ONLY CHECKSUM và RESTORE VERIFYONLY WITH CHECKSUM thành công.
- Backup: `C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\MissingItemsBeforeTests_20261127064433.bak`.
- Database localdev không b? ghi b?i ki?m th? này. T?t c? d? li?u fixture rollback.

## K?t qu? th?c ch?y

- `dotnet build HotelOps.slnx --artifacts-path .artifacts/missing-items-sql-build --no-restore --verbosity minimal`: **Passed**, 0 warnings, 0 errors.
- `dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --artifacts-path .artifacts/missing-items-sql-build --filter 'FullyQualifiedName~MissingItemsDatabaseTests|FullyQualifiedName~MissingDirtyProvenanceTests' --no-restore --verbosity minimal`: **Passed 8/8**, không skip. Trong dó 2 SQL integration m?i, 6 provenance unit c?a backend agent.
- Ban d?u build thi?u project.assets.json vì dùng du?ng artifacts m?i: dã restore và build l?i thành công.
- Ban d?u m?t SQL test fail CK_work_items_review_required do fixture chua d?t VerifiedBy/VerifiedAt khi dóng incident. Ð?c definition constraint tr?c ti?p, b? sung metadata xác minh vào fixture; rerun pass. Không n?i constraint ho?c assertion.

## Gi?i h?n ki?m ch?ng

- Các test ki?m ch?ng custody/accounting và truy v?n SQL, không thay th? ki?m th? authorization/service/API end-to-end.
- Bu?c ghi nh?n báo cáo và dóng incident trong fixture du?c d?ng tr?c ti?p: chua ch?ng minh quy?n supervisor d?c l?p qua HTTP, replay action/batch ho?c routing asset lên OM.
- Chua thêm ki?m th? batch atomic/replay; c?n fixture ngu?i báo dang th?c thi task, supervisor khác và OM phù h?p h?p d?ng service d? ch?y d?y d?.
- Không ch?y Node syntax check vì module du?c giao là C#; solution build th?c t? ki?m ch?ng cú pháp/type.
