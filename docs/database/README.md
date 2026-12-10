# HotelOps — Database documentation

> Nguồn hiện hành từ 06/12/2026: chỉ sử dụng `F:/DO AN FILE/FinalDB.sql` do người dùng cung cấp hoặc bản sao được kiểm chứng từ nguồn đó. SHA-256: `0488C0C74E3E0456607252402DE54F2AB8EF8485B92995E5254C8CCDBED30AFA`. Backend đang chạy là `src/HotelOps.Api/Compact`, schema nền V3 có 57 bảng. Các hướng dẫn V1/V2 bên dưới là lịch sử, không dùng để dựng lại database hiện hành. Xem [báo cáo thay database](../../plans/reports/database-261206-1950-main-db-refresh.md) và [kế hoạch nâng cấp phân ca/điều phối](../../plans/261206-2008-housekeeping-dispatch/plan.md). Mọi nâng cấp cần backup và SQL Database First được kiểm chứng; không chạy lại seed cũ hoặc tạo EF migrations.

## Tài liệu lịch sử — draft trước Compact

Cập nhật 10/12/2026: [patch cho lý do ngắn](../../scripts/database/allow-short-request-reasons.sql) thay riêng `CK_request_event_rejection_reason` trên `request_workflow_events`: `reject`/`rework`/`fail` yêu cầu lý do không rỗng sau trim thay vì tối thiểu 10 ký tự. Giữ cột `nvarchar(2000)`, lịch sử, hash và các ràng buộc khác. Chỉ áp dụng vào môi trường được duyệt sau backup `COPY_ONLY, CHECKSUM` và `RESTORE VERIFYONLY`; không chạy lại seed cũ. Đã áp dụng và kiểm chứng metadata trên Development ngày 10/12; Production chưa áp dụng. Bằng chứng và backup nằm trong [báo cáo](../../plans/reports/integration-261210-1720-vietnamese-text-validation.md).

Hướng dẫn nâng cấp hiện hành: [phân ca và điều phối buồng phòng](housekeeping-dispatch.md).

**Read this before writing database-dependent backend code.** These files are a non-executing, source-derived summary of the three uploaded SQL scripts. Their status is **provisional** and they have **not been run** or validated against the actual developer database.

## File order (when an authorized developer provisions a brand-new database)

1. `HotelOpsDB_SQLServer.sql`
2. `HotelOpsDB_Patch_v3_1_Fixed.sql` — **actual uploaded filename**, even though the comments inside SQL refer to `HotelOpsDB_Patch_v3_Final.sql`.
3. `HotelOpsDB_SampleData_Final.sql` — test data for an **empty database only**.

**Never run scripts against an existing database without verifying version and making a backup.** Note that "Final" in a filename does not mean the product/SRS permissions are formally approved.

## Reading order for Codex

1. `AGENTS.md` — repo policies and scope.
2. `docs/requirements/SRS_CHANGE_NOTES.md` — newer requirements and open decisions.
3. Relevant SRS section (`docs/requirements/HotelOps_SRS_DRAFT.md`, etc.) — old SRS pre-dates Reception.
4. `docs/database/DATABASE_RULES.md` — SQL-encoded constraints and unresolved role semantics.
5. `docs/database/DATABASE_SCHEMA.md` — tables, FK inventory, columns.
6. Actual `src/HotelOps.Api/Data/HotelOpsDbContext.cs`, `Entities`, and SQL Server schema.

## Unresolved conflicts / highest-risk areas

- Script sample already includes `RECEPTION` and three room lifecycle permissions, but these are **provisional**, while SRS change approval and revised Permission Matrix remain pending.
- Seed `DEPT_MANAGER` describes an individual department head, whereas the user-defined `Department Head` manages departments across a single branch. **Do not equate them.**
- Original SRS references Operations Manager; seed role list does not use a directly corresponding role code.
- Base `rooms.operational_status` default is `AVAILABLE`; patch changes it to `DIRTY`.
- The SQL script `HotelOpsDB_Patch_v3_1_Fixed.sql` header refers to a different filename `HotelOpsDB_Patch_v3_Final.sql` (documentation discrepancy).

## What is and is not included

- Included: derived inventory and rules; no SQL was executed; no personal account records, seeded hashes or addresses are copied into these documentation files.
- Not included: raw SQL scripts. If your team approves storing SQL, place reviewed versions in a deliberate tracked path (e.g. `database/`) rather than mixing executable seed scripts into `docs/` by accident.
- As an intentional safeguard, do not automatically regenerate the database, migration, EF scaffold, or sample records from this documentation.
