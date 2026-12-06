---
title: "Phân ca và điều phối buồng phòng theo cặp tầng"
status: completed
date: 2026-12-06
---

# Phân ca và điều phối buồng phòng

## Hợp đồng kết quả

Triển khai đầy đủ [yêu cầu người dùng](requirements.md) trong Compact đang được entrypoint sử dụng. Ca buồng phòng kế tiếp giao nhau 60 phút; phân cặp tầng theo nhân viên/ca/ngày; hàng chờ chung tách khỏi công việc cá nhân; tối đa một việc đang làm và một việc tiếp theo. Dùng cùng đánh giá thời gian/ca/quyền/tầng cho đọc ứng viên và mọi lệnh giao/phân công lại/bàn giao. Dự báo quá tải mô phỏng hàng chờ không ghi dữ liệu; hỗ trợ khác tầng chỉ ngoài khoảng giao ca.

## Ràng buộc

- Chỉ nguồn `F:/DO AN FILE/FinalDB.sql` (SHA-256 `0488C0C74E3E0456607252402DE54F2AB8EF8485B92995E5254C8CCDBED30AFA`). Database ứng dụng local: `localhost / HotelOpsCompactWorkdayTestLocalDev_20261126`. Bản sao kiểm thử phải xuất phát từ nguồn này.
- Backup trước mọi thay đổi schema/dữ liệu. Database First, patch SQL có hướng dẫn; không EF migration, không tự chạy Production.
- Giữ lịch sử, ca mẫu đã dùng, quyền/branch/role/account, UX Compact và luồng vật tư V3. Không tự giao hàng chờ, không self-pick, không dời hạn để che trễ.
- Nhánh `feature/BE2-room-material-request`, baseline `ca94944d`; không commit/push/merge/deploy. Giữ các thay đổi cũ trong `existing-changes.txt`.

## Phases

1. **Hoàn tất — khảo sát và chốt contract.** Ba scout backend/frontend/schema độc lập; [contract và ownership](contracts.md) đã chốt. Entry thực tế Compact được xác nhận; không sửa legacy/prototype.
2. **Hoàn tất — schema và triển khai song song.** Ba worker dispatch backend, scheduling/schema và frontend hoàn thành; controller sửa lỗi biên dịch batch SQL khi rehearsal.
3. **Hoàn tất — tích hợp và kiểm chứng.** Backend build0 warning/error; test472 Passed/16 Skipped/0 Failed. Frontend build Passed, Compact55/55; migration9/9. HTTP/browser thật lưu20 phút Passed. Development đã áp patch/chạy lặp/DBCC và qua SchemaGate; hash giá trị gốc57 bảng giữ nguyên. Production không thay đổi.
4. **Hoàn tất — review, sửa và bàn giao.** Hai lỗi support reassignment/overtime personal board đã sửa với8 SQL regression; review lại xác nhận resolved. Simplifier thực hiện một lượt có phạm vi. Docs và [summary bàn giao](../reports/summary-261206-housekeeping-dispatch.md) đã cập nhật; journal ghi cục bộ qua AgentKit.

## Điều kiện hoàn tất

- Ví dụ 04:20 có việc tới 04:30 không nhận phòng 30 phút; rảnh 04:20 nhận 30 phút; rảnh 04:30 nhận 20 phút; đúng biên và timezone server, giữ giới hạn mẫu ca cùng ngày của schema hiện có.
- Đổi thời lượng cập nhật ứng viên; phòng đúng/khác tầng/khác branch, ca chưa bắt đầu, overlap khác nhóm và cấm cùng người trùng ca.
- Accepted nhưng chưa bắt đầu chiếm next slot; cleaning/rework/support cùng giới hạn; pending inspection không chiếm slot; overdue chưa có estimate chặn nhận mới; early completion/cancel/reassign cập nhật.
- Forecast xếp tuần tự từng phòng theo ưu tiên, không cộng trùng hàng chờ; 30 phút mặc định có nhãn ước tính; không overload chỉ vì đang bận; assistance chỉ khi đúng phần vượt khả năng và ngoài overlap, không đổi floor duty gốc.
- Hai supervisor đồng thời không trùng room/turnover, không vượt slot hoặc quỹ thời gian. Cả candidate/read và command dùng cùng đánh giá, backend tải đủ dữ liệu.
- Build/test có evidence thực; báo rõ mọi skip/fail chưa xử lý; summary gồm file, SQL, API/DB, kiểm thử tay và giới hạn.

## Baseline kiểm chứng kế thừa

Trước thay đổi: build backend/frontend đạt; backend 413 pass/16 skip; frontend 3847 pass/1 fail/1 skip. Lỗi có sẵn `shift-planning-vietnamese.test.mjs:125` thuộc legacy UI, tái hiện riêng 3 pass/1 fail. Không tính lại thành kết quả của revision mới.
