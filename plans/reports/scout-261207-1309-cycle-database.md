# Scout SQL — chu kỳ HK ba ca, 07/12/2026

## Phạm vi và xác minh

Chỉ đọc repository và catalog/dữ liệu tổng hợp từ `localhost/HotelOpsCompactWorkdayTestLocalDev_20261126` bằng Windows Authentication. Không thay DB, không dừng runtime, không backup/apply thay controller. Sandbox không mở được integrated connection; lần đọc qua escalation thành công. Không truy vấn tên người dùng hoặc thông tin cá nhân.

Nguồn hiện hành được `docs/database/README.md` chỉ định: `F:/DO AN FILE/FinalDB.sql`, hash tài liệu `0488C0C74E3E0456607252402DE54F2AB8EF8485B92995E5254C8CCDBED30AFA`. Catalog Development xác nhận `HotelOpsCompactSchema=3.0.0`, `HotelOpsHousekeepingDispatch=1.0.0`. Không replay installer/seed V1/V2. Chưa tự tính lại hash file nguồn trong lượt scout.

## Dữ liệu hiện tại

| Branch/department | Shift ID | Khoảng phút | Capacity | Active | Tổng assignment | WORKING | PLANNED |
|---|---:|---|---:|---:|---:|---:|---:|
| 413/211 | 11 | 0–480 | 4 | 1 | 2 | 1 | 0 |
| 413/211 | 12 | 480–960 | 4 | 1 | 0 | 0 | 0 |
| 413/211 | 31 | 480–690 | 3 | 0 | 0 | 0 | 0 |
| 413/211 | 32 | 780–1020 | 3 | 0 | 0 | 0 | 0 |
| 413/211 | 13 | 960–1440 | 4 | 1 | 3 | 2 | 0 |
| 414/207 | 26 | 0–480 | 4 | 1 | 0 | 0 | 0 |
| 414/207 | 27 | 480–960 | 4 | 1 | 0 | 0 | 0 |
| 414/207 | 35 | 480–690 | 3 | 1 | 0 | 0 | 0 |
| 414/207 | 36 | 780–1020 | 3 | 1 | 0 | 0 | 0 |
| 414/207 | 28 | 960–1440 | 4 | 1 | 0 | 0 | 0 |

Tổng 8 mẫu active; 5 assignment HK, gồm 3 WORKING và 2 CANCELLED, tất cả ở 413/211 và ngày 29–30/11/2026. Cả 5 chưa có floor provenance; `work_assignments` có `workday_assignment_id IS NOT NULL`: **0**. Không được diễn giải những bản ghi WORKING cũ thành quyền tự đóng/chỉnh lịch sử.

## Owner và ràng buộc phải xử lý

- `scripts/database/compact-v2/06_Workday.sql`: nguồn lịch sử tạo `CK_workday_shift_time` là `start_minute>=0 AND end_minute<=1440 AND start_minute<end_minute`; catalog live đúng như vậy. Chặn EndMinute=1500. Các cột đã là `int`; EF `Compact/Entities/Workday.cs` và `Data/HotelOpsCompactDbContext.Workday.cs` không cần đổi kiểu/cột.
- `UQ_workday_shift(branch_id,department_id,role_id,start_minute,end_minute)` không lọc active: chạy lại phải reuse mẫu trùng đúng tuple, không insert duplicate. Không đổi giờ/department/role mẫu có lịch sử.
- `database/patches/20261206_housekeeping_dispatch.sql` / `TR_workday_shift_definition`: giữ bất biến definition đã có assignment. Kiểm tra hiện tại chỉ tìm một predecessor có start nhỏ hơn với overlap 60; không kiểm tra count=3, predecessor liền kề, successor, vòng midnight; bỏ qua một phần kiểm tra khi mẫu có lịch sử.
- `TR_workday_floor_scope`: cùng hạn chế predecessor; overlap nhân viên chỉ `a.work_date=i.work_date`, nên bỏ lọt ca 16:00 D–01:00 D+1 và 00:00 D+1–09:00 D+1. Giữ guards floor pair, assignment identity và immutability. Kiểm tra conflict khi tạo và khi một trạng thái từ CANCELLED trở lại trạng thái có hiệu lực nếu cho phép đường này; đừng chỉ kiểm tra insert.
- `TR_work_assignment_dispatch_scope`: đòi mẫu active cho dispatch mới. Nếu ngừng template cũ, các assignment WORKING cũ không còn dispatch được; hiện chúng đã hết khung giờ và thiếu floor provenance, nhưng vẫn phải bảo toàn lịch sử/custody/khả năng đóng ca.
- Catalog chỉ có 7 SQL module tham chiếu `workday_`: ba dispatch triggers trên; `TR_workday_events_immutable`; `TR_supply_allocation_scope`; `TR_supply_stock_provenance`; `TR_work_intervals_assignment`. Đã đọc ba trigger supply/interval: không có giả định EndMinute<=1440 hay cùng WorkDate. Không có SQL view/procedure tham chiếu Workday theo tìm kiếm live `sys.sql_modules`.
- `SchemaGate.cs` chỉ kiểm marker/đếm objects/tên trigger, không kiểm definition ca: thay CHECK/ALTER trigger giữ count 57 tables, 237 FKs,119 CHECKs,44 triggers vẫn lọt gate cũ. Cần marker cycle rõ ràng, kiểm bound/check mong đợi (và reviewed trigger definitions ở patch) để runtime mới không chạy schema cũ.
- `deployment/render-migration.mjs` luôn replay patch dispatch 1.0.0 và patch đó so sánh chính xác text trigger. Nếu ALTER triggers bằng delta mới, lần render/apply lại sẽ bị từ chối bởi patch cũ. Cần đường render hiểu marker mới: fresh schema áp dispatch rồi cycle; DB đã cycle bỏ replay frozen dispatch và validate cycle. Giữ patch lịch sử bất biến.

## Khuyến nghị patch Database First

1. Controller backup COPY_ONLY CHECKSUM, RESTORE VERIFYONLY; snapshot manifest các mẫu/assignment/events liên quan trước thay đổi. `scripts/database/compact-v2/Backup-Workday.ps1` có mẫu thao tác, nhưng defaults/secret target không phải bằng chứng đúng target: truyền Server/Database rõ và xác nhận exact target. Không cần restore DB khác trong phạm vi được giao.
2. Transaction với `XACT_ABORT`, exact DB guard, marker/schema preconditions, lock `HotelOps.Workday` exclusive. Không thay mappings, tables, permission, history. Đối chiếu snapshots/counts sau và rollback nếu vi phạm.
3. Thay CHECK bằng bound hỗ trợ next-day rõ ràng: `start_minute>=0 AND start_minute<1440 AND end_minute>start_minute AND end_minute<=start_minute+1440` là miền tổng quát tối đa 24 giờ; nếu chỉ chấp nhận HK9h/ba ca, giữ giới hạn role khác trong trigger/application. Cần thống nhất miền chính xác với implementation; chỉ đổi <=2880 mà không giới hạn start/duration là chưa đủ. Dùng WITH CHECK; không disable/untrust.
4. Chu kỳ active HK theo branch/department/role: chính xác ba tuple `(0,540),(480,1020),(960,1500)` nếu giờ cố định là contract; hoặc nếu hỗ trợ xoay giờ thì ba khoảng dài540, start cách480, overlap60 với successor kể cả wrap+1440. Với yêu cầu hiện tại mẫu cố định là thay đổi nhỏ nhất. Mọi phép đổi cả bộ cần một UPDATE/INSERT nhiều dòng/transaction có cơ chế staging rõ: trigger statement-level count=3 sẽ chặn các bước tạo đơn lẻ. Không bỏ invariant chỉ để vượt apply.
5. Mẫu mới capacity4 giữ capacity của ba ca chuẩn cũ. Nhóm HK lấy từ config hiện hữu theo role code và branch/department, không hard-code IDs trong patch tổng quát. Tạo sáu mẫu mới (3 mỗi scope); reuse đúng tuple khi rerun; chỉ hạ `is_active` tám mẫu active cũ. Không xóa/chuyển assignment hoặc sửa giờ mẫu cũ. Capacity3 của hai mẫu phụ ở 414/207 không tự cộng vào capacity mới; giữ mẫu đó inactive và ghi quyết định capacity trong contract.
6. Chuyển cấu hình và guards cùng transaction. Giữ WorkDate của ca đêm là ngày bắt đầu; EndMinute1500 là 01:00 ngày kế tiếp, không modulo trước lưu/tính duration.
7. Overlap SQL tính timestamp từ `DATEADD(minute,start_minute,CONVERT(datetime2,work_date))` và tương tự end; khoảng nửa mở `[start,end)`. Không join equality WorkDate; có thể prune ngày D-1..D+1 nếu bound <=24h. Nhân viên thuộc các branch múi giờ khác phải so UTC qua branch timezone hoặc quyết định scope rõ; phép local date đơn thuần không chứng minh đúng cross-timezone. App lock/appropriate range locks cần bảo vệ hai insert đồng thời, kể cả direct SQL.
8. Số assignment/events và toàn bộ các cột lịch sử trước/sau phải bằng nhau. Với cấu hình chỉ cho phép is_active đổi trên mẫu cũ và rowversion phát sinh tự nhiên; bảng khác nguyên vẹn. Patch rerun phải no-op dữ liệu và kiểm definitions chính xác.

## Rủi ro tương thích cần controller xử lý

`WorkdayService.Scheduling.SaveShift` từ chối deactivate khi có PLANNED/WORKING. `ShiftExpiryService.CloseExpired` cố ý giữ HK WORKING tới khi đóng thủ công. Vì vậy không thể dùng endpoint deactivate hiện tại cho mẫu11/13 mà không đụng trạng thái lịch sử. Target-specific configuration patch có thể hạ active mà giữ assignments, nhưng runtime phải vẫn cho phép đóng/settle ca cũ; đừng tự gọi expiry hoặc đóng ca để né guard.

`Security/ShiftCommandAccess.cs` đòi `s.IsActive`; `Services/WorkService.Dispatch.cs` vừa đòi active vừa lọc WorkDate==today. Đường scheduling candidate cũng lọc WorkDate==date và SaveShift giới hạn1440. Parent/module owners cần sửa các read/write paths này phù hợp với cycle. `ShiftExpiryService.Boundary` và `ShiftCommandAccess.Covers` đã dùng AddMinutes nên biểu diễn1500 tự nhiên; không cần đổi WorkDate lịch sử.

## Kiểm thử cần có

- Catalog trusted, số objects mong đợi, marker đúng; wrong DB/partial delta/tampered trigger bị chặn; patch repeat idempotent; render fresh+upgrade+repeat.
- Mỗi scope đúng3 active, 24h không hở; overlap08–09,16–17,00–01 đúng60; duration540 từng ca.
- Cấm template thứ4, thiếu một ca, lệch overlap59/61, end<start/start>=1440; bảo vệ mẫu có history.
- Cùng nhân viên: ca cuối D x ca đầu D+1 bị từ chối; D x D+2 hợp lệ; khoảng tiếp xúc không overlap; CANCELLED không block; batch inserts và concurrency không lách guard.
- Qua ngày/cuối tháng/cuối năm: ca đêm vẫn hiện và dispatch lúc00:30 ngày sau; 01:00 hết coverage; chấm công/hours đếm540 phút, không âm.
- Snapshot5 assignment/3 WORKING/2 CANCELLED không đổi; lịch sử floor-null cũ không bị backfill; settlement/đóng ca cũ vẫn hoạt động; không làm rộng quyền dispatch ca cũ đã hết giờ.

## Kết quả và giới hạn

Đã đọc catalog live, aggregate data và mappings; `node --check deployment/render-migration.mjs`: **Passed**. Không sửa JS/C#/SQL; build/test API và thay đổi schema: **Not Run** vì nhiệm vụ read-only. Chỉ tạo báo cáo này. Không có backup mới trong scout; controller chịu trách nhiệm backup trước apply.

Unresolved: controller cần thống nhất exact fixed tuples hay hỗ trợ rotate; miền EndMinute áp cho role khác; capacity4 của bộ mới; đường bảo toàn khả năng đóng ca khi template cũ inactive. Có đủ evidence để bắt đầu delta, nhưng không được tự sửa3 WORKING lịch sử.

Status: DONE_WITH_CONCERNS
Summary: Catalog Development chứng minh hai blockers SQL (CHECK1440 và overlap cùng ngày), cùng đường replay dispatch cần version-aware. Dữ liệu có8 active templates/5 historical assignments; thay cấu hình phải giữ nguyên3 WORKING.
