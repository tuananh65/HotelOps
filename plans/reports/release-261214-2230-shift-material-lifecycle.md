# Bàn giao mã nguồn và database vật tư theo ca

Ngày 14/12/2026 (Asia/Bangkok), người dùng yêu cầu đẩy thay đổi đã kiểm chứng lên main và gửi database nếu có sửa.

- Commit chức năng: `e3433ab8` — xác nhận xuất kho, cộng ngay vật tư cá nhân, ghi sử dụng và hoàn phần còn lại khi HK kết ca.
- Database Development đã đổi một CHECK (`CK_supply_ledger_kind`) và ba trigger (`TR_supply_manual_receipt`, `tr_warehouse_v2_authority`, `tr_warehouse_v2_movement`). Không thêm bảng/cột hoặc sửa generated entities.
- [SQL patch có preflight và rollback](../../database/patches/20261214_shift_material_lifecycle.sql). Script yêu cầu SQLCMD variables DatabaseName, ApplyChanges, RollbackChanges; tên đích phải khớp database Compact được kiểm tra. Dừng API/workers, backup/verify trước khi apply. Nếu khôi phục bản backup cập nhật thì không cần apply lại patch.
- Đã xuất bản backup đầy đủ, gồm cấu trúc và dữ liệu Development sau cập nhật, tại `artifacts/database-exports/20261214-2230/HotelOps-Development-20261214.bak` (22,110,720 bytes). COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY đã thành công; SHA256 bản sao khớp bản nguồn. File backup và manifest chỉ giữ cục bộ, không đưa lên Git.
- Dùng SQL Server/SSMS Restore Database → Device để chọn file .bak. Chọn database đích mới nếu muốn giữ nguyên database đang dùng.
- [Bằng chứng build/test và các giới hạn](../261214-2106-shift-material-lifecycle/reports/verification.md): build không lỗi/cảnh báo; 475 backend tests và 18 SQL acceptance tests passed. Hai frontend tests cũ đã cập nhật và nhóm 26 tests chạy lại passed. Hai SQL tests mở rộng thiếu baseline Cycle chưa được kiểm chứng.
- GitHub CLI không có trong PATH/máy nên không tra được issue/checks qua gh; commit/push và xác minh main dùng Git. Không tuyên bố CI từ xa đạt.