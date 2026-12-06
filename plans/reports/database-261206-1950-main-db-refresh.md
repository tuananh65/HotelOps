# Cập nhật main và thay database local bằng FinalDB

Ngày: 06/12/2026, múi giờ Asia/Bangkok. Workspace: `F:/Hotelops2`.

## Kết quả

- Fetch `origin/main`, fast-forward nhánh hiện tại `feature/BE2-room-material-request` từ `d8fe4867` tới `ca94944d`. HEAD bằng origin/main tại thời điểm fetch. Không tạo/chuyển nhánh, commit hoặc push.
- Nhận 3 commit, 115 file thay đổi: `d4b85904` cập nhật kho/tài sản/cấp phát; `f024cf69` sửa kho; `ca94944d` đồng bộ khởi tạo database Docker với V3.
- Thay toàn bộ database ứng dụng đang cấu hình trong User Secrets: `localhost / HotelOpsCompactWorkdayTestLocalDev_20261126`. Giữ nguyên tên database và connection string; dữ liệu/tài khoản hiện tại lấy từ file mới. Database cũ đã được sao lưu trước thay đổi.
- `HotelOpsCompactDB` (Production local) không được thay; không deploy môi trường ngoài máy. Các runtime đang dừng trước thao tác; API kiểm chứng được dừng sau smoke.
- Mười tài liệu sửa dở được giữ nguyên từng byte khi fast-forward. Sau đó chỉ bổ sung ghi chú V3 vào tài liệu chạy local; không thay nội dung sửa dở có sẵn. Các file untracked cũ được giữ.

## Nguồn và các thay đổi đã đọc

`F:/DO AN FILE/HotelOps_V3_Summary.md` trùng nội dung với `docs/HotelOps_V3_Summary.md` trên main sau chuẩn hóa newline. Nội dung hướng dẫn triển khai trong tài liệu là tài liệu tham khảo, không được coi là lệnh tự động hay quyền triển khai máy khác.

File thực tế được nhập: `F:/DO AN FILE/FinalDB.sql`, 2.402.012 byte, SHA-256 `0488C0C74E3E0456607252402DE54F2AB8EF8485B92995E5254C8CCDBED30AFA`. File này khác hash snapshot cũ được báo cáo V3 nhắc đến, nên kiểm chứng trực tiếp file được gửi thay vì kế thừa kết luận cũ. File gốc không bị chỉnh sửa. Bản nhập tạm chỉ đổi tên database và bỏ đường dẫn MDF/LDF cố định của máy người gửi; giữ schema và dữ liệu nghiệp vụ.

Các thay đổi chính:

1. Bỏ tự cấp bộ vật tư đầu ca, tự trả cuối ca và tự tiêu hao theo định mức. Bắt đầu/kết thúc ca không tự tạo movement kho.
2. Tách yêu cầu, duyệt, xuất vật lý và nhân viên xác nhận nhận. Hỗ trợ nhận từng phần, ghi chênh lệch, giữ lượng chờ nhận và chống ghi trùng khi retry.
3. Ghi lượng sử dụng thực tế cho CLEANING, REWORK và MAINTENANCE trên đúng công việc. Dùng vật tư đã nhận không trừ kho thêm lần nữa. Dùng bổ sung cần lý do và operation key riêng.
4. Trả một phần phải được Storekeeper xác nhận thực nhận; phân biệt sạch/bẩn/hỏng/hết hạn/cách ly. Đồ còn giữ không tự biến mất khi kết thúc ca.
5. Bổ sung đăng ký tài sản và cấp vật tư hàng loạt theo phòng/tầng/loại phòng, mục tiêu và tiến độ từng phòng. GENERAL room issue có thể không gắn item/asset; thay reusable đi qua yêu cầu được duyệt và xuất thật.
6. Operation Manager trong đúng branch duyệt/từ chối đề nghị ghi giảm; Storekeeper xác nhận vật lý riêng. Không cấp thêm quyền cấu hình kho cho OM.
7. Contract V3 vẫn 57 bảng: `staff_supply_balances.configuration_id` nullable, chỉnh 2 unique indexes, 3 checks, sửa 2 trigger và thêm trigger manual receipt. Commit mới nhất cập nhật migration/init Docker và test liên quan.

## Sao lưu và khôi phục

Backup nằm trong thư mục SQL Server local:

`C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/`

- `HotelOpsLocalDev_before_FinalDB_20261206_1950.bak`: toàn bộ database Development trước thay thế; COPY_ONLY, CHECKSUM, VERIFYONLY hợp lệ.
- `HotelOps_FinalDB_clean_20261206_1950.bak`: database nhập sạch từ file người dùng, chụp trước mọi test ghi dữ liệu; CHECKSUM và VERIFYONLY hợp lệ. Database ứng dụng được restore từ chính bản sạch này.

Script thao tác: [replace-development.sql](../261206-1950-main-db-refresh/replace-development.sql). Script rollback thủ công: [rollback-development.sql](../261206-1950-main-db-refresh/rollback-development.sql). Rollback chưa thực thi; script sao lưu trạng thái hiện tại trước khi khôi phục bản cũ. Khi rollback database V2 phải dùng code tương thích, không chạy code V3 với schema V2.

Ba database kiểm chứng được giữ lại để đối chiếu, không dùng làm database ứng dụng: `HotelOpsCompactV3Test202612061950`, `HotelOpsCompactV3Test20261204`, `HotelOpsCompactV3Test2026120402`. Hai tên cuối do các test hiện hữu yêu cầu cố định. Các database này không tồn tại trước lượt làm việc. Dữ liệu test đã ghi chỉ ở các database này.

## Kiểm chứng thực tế

| Kiểm tra | Kết quả |
|---|---|
| `dotnet build HotelOps.slnx` | Passed, 0 warning / 0 error |
| `npm.cmd run build` | Passed; 2 cảnh báo PURE annotation từ SignalR |
| `dotnet test HotelOps.slnx --no-build` với V3 SQL fixtures riêng | Passed: 413 pass, 0 fail, 16 skip |
| `npm.cmd test` | Failed: 3847 pass, 1 fail, 1 skip; lỗi test shift-planning-vietnamese tại dòng 125 |
| `node --test deployment/tests/migration.test.mjs` | Passed: 8 pass, 0 fail |
| DBCC CHECKDB / CHECKCONSTRAINTS trước và sau restore | Passed, không báo lỗi dữ liệu/ràng buộc |
| Schema | 57 bảng, 7 view, 41 trigger, 117 check, 234 FK; tất cả enabled/trusted |
| Catalog/dữ liệu | 5 nhóm active, 30 vật tư active, 15 assets; batches 7200 + reusable positions 2360 = 9560 |
| Đối chiếu file SQL với database sau restore/smoke | Số dòng khớp 57/57 bảng; không xuất dữ liệu cá nhân |
| API mới trên database đã thay | SchemaGate Passed; `/health` 200, schema 3.0.0 / 57 bảng; anonymous `/api/v2/auth/me` 401 |
| Password login / toàn bộ workflow qua browser | Not Run; không có mật khẩu được cung cấp |

Lượt test V3 đầu: 72 pass / 1 fail vì test ép tên database concurrency. Lượt full đầu: 403 pass / 10 fail / 16 skip: 8 lỗi ép tên baseline và 2 lỗi ROOM_ALLOCATION_PENDING vì dùng chung database baseline với các test có commit. Sau khi tạo hai bản sao test riêng theo đúng tên/contract của suite, full suite đạt 413/0/16. Không sửa test hoặc source để đạt kết quả. Giữ các TRX và log thất bại ban đầu.

Lỗi frontend tái hiện khi chạy riêng `node --test tests/shift-planning-vietnamese.test.mjs`: sau click thêm dòng, test kỳ vọng select "Bộ phận" disabled nhưng nhận false (`tests/shift-planning-vietnamese.test.mjs:125`). File test và `src/workday/SecureShiftPlanWorkspace.tsx` không đổi trong ba commit vừa lấy về. Không xác nhận đây là regression do cập nhật V3 và không tự sửa UI/test ngoài phạm vi yêu cầu. Kết quả full frontend vẫn là **Failed**, không tính lần kiểm tra riêng thành suite Passed. Chi tiết tại `frontend-tests.log` và `frontend-shift-recheck.log` trong thư mục evidence.
Một truy vấn thống kê phụ dùng nhầm bảng `item_categories` bị SQL 208; sau đọc mapping đã kiểm lại đúng `reference_values` với `kind='ITEM_CATEGORY'`, kết quả 5 nhóm active. Không có thay đổi dữ liệu từ truy vấn lỗi.

Các lần chạy đầu trong sandbox gặp quyền NuGet/cache/SSPI; chạy lại cùng thao tác với quyền cần thiết đã thành công. `npm.ps1` bị ExecutionPolicy chặn nên dùng `npm.cmd`. Không thay cấu hình bảo mật máy.

## File tạo/sửa và evidence

Ngoài 115 file lấy từ main, lượt này chỉ sửa/tạo:

- [docs/deployment/local-development-production.md](../../docs/deployment/local-development-production.md): thêm ghi chú database V3 và cách chọn binary mới khi chạy local.
- Báo cáo hiện tại.
- [smoke-api.ps1](../261206-1950-main-db-refresh/smoke-api.ps1), [replace-development.sql](../261206-1950-main-db-refresh/replace-development.sql), [rollback-development.sql](../261206-1950-main-db-refresh/rollback-development.sql).
- Evidence cục bộ Git-ignored: `artifacts/main-db-refresh-20261206/` chứa log backup/import/restore, manifest, source-row-counts.json, API smoke, build/test logs và TRX. SQL chứa dữ liệu chỉ nằm trong thư mục ignored; không stage/commit.
- `.artifacts/main-db-refresh-20261206/local-changes-before.json` chỉ lưu tên/hash các file sửa dở để kiểm tra bảo toàn, không chứa credential.

Xem [hướng dẫn chạy Development bằng bản build mới](../../docs/deployment/local-development-production.md). Smoke chạy với worker/email/AI tắt để tránh giao dịch ngoài kiểm chứng; đây không phải kiểm chứng worker hay email thật. Phiên này không để lại dev server chạy nền.