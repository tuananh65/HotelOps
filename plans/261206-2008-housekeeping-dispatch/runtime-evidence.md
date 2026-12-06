# Runtime và nguồn kiểm thử

- CWD `F:/Hotelops2`, Windows PowerShell, Asia/Bangkok, giao tiếp tiếng Việt.
- Entry `frontend/src/main.tsx` → Compact; `src/HotelOps.Api/Program.cs` → CompactHost. Cả hai runtime local đang dừng trước thay đổi; các port 5080/5081/5173 không có listener khi kiểm tra đầu phiên.
- FinalDB SHA-256: `0488C0C74E3E0456607252402DE54F2AB8EF8485B92995E5254C8CCDBED30AFA`; từ nay chỉ nguồn này hoặc bản sao của nó.
- App target `localhost / HotelOpsCompactWorkdayTestLocalDev_20261126`, User Secrets giữ nguyên, không in connection string hay credential.
- Backup mới: `C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/HotelOps_FinalDB_before_dispatch_20261206_2008.bak`, COPY_ONLY/CHECKSUM/VERIFYONLY Passed.
- Controller đã tạo hai database TEST mới từ backup này: `HotelOpsCompactDispatchTest202612062008` (transactional/HTTP fixtures), `HotelOpsCompactDispatchTest20261206200802` (race/committing fixtures). Chưa patch khi tạo. Worker không tự chạy SQL mutation; controller áp patch sau review/backup.
- App và transactional test có manifest hash của toàn bộ 57 bảng trong `artifacts/housekeeping-dispatch-20261206/app-before.json`, `test-before.json`. Hash bỏ rowversion, giữ mọi cột gốc; dùng `capture-database-state.ps1 -BaselineFile ...` sau nâng cấp để chứng minh không sửa lịch sử.
- Tầng thực tế: hai branch có 8 FLOOR gốc, FloorNumber 1..8; cặp 1–2/3–4/5–6/7–8 theo ID thật. Không hard-code branch/location IDs trong source.
- Mẫu HK cũ chủ yếu 00:00–08:00,08:00–16:00,16:00–24:00; branch thứ hai có thêm hai mẫu chồng nhau. Giữ lịch sử, không tự sửa giờ hoặc phân tầng hồi tố.
- Baseline frontend full suite có lỗi legacy `shift-planning-vietnamese.test.mjs:125`; không thuộc entry Compact. Full suite mất khoảng 10 phút; focused first.
