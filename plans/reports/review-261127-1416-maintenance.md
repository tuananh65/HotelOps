# Rà soát bảo trì và cấp vật tư — 27/11/2026 (Asia/Bangkok)

Status: DONE_WITH_CONCERNS

## Phát hiện cần sửa

### P2 — Báo cáo không sửa được không được nhận diện trong lịch sử ảnh

- `frontend/src/compact/cleaning-completion-report.tsx:90` lọc sự kiện `UNREPAIRABLE`; dòng 100 cũng dùng tên này để hiển thị kết quả không thể sửa chữa.
- Backend thực tế ghi `MAINTENANCE_UNREPAIRABLE` tại `src/HotelOps.Api/Compact/Services/WorkService.MaintenanceOutcome.cs:33`, kèm snapshot ảnh ở dòng 34. `WorkService.cs:124` trả nguyên các sự kiện qua Output.Record, không đổi tên.
- Khi nhân viên gửi báo cáo thất bại hợp lệ, ảnh bị đưa vào nhóm “Ảnh đính kèm chưa gắn báo cáo / ảnh lịch sử”, không hiển thị kết luận và thời điểm tương ứng trong nhóm báo cáo. Trưởng đội không nhận được cách trình bày bằng chứng đúng với báo cáo đã gửi.
- Sửa frontend nhận diện `MAINTENANCE_UNREPAIRABLE` cho cả bộ lọc và nhãn; kiểm tra lịch sử bằng tên sự kiện backend thật. Không thay đổi tên sự kiện lưu trong DB.

## Các kiểm tra đã đối chiếu

- Bàn giao bảo trì chạy trong atomic transaction, dùng khóa StaffSupplyService.Lock; kiểm tra row version và phân công ACTIVE chưa nhận, chưa START. Accept/start chặn yêu cầu bàn giao đang mở. Giữ quyền actor, chi nhánh, vai trò và ca hiện hành.
- Ảnh bắt buộc cho cả hai kết quả, đối chiếu work/branch/uploader, assignment, START event, chữ ký và hash tệp. Download gọi quyền đọc owner; invalidate chặn ảnh đã nộp. Không xác nhận lỗ hổng vượt quyền từ mã đã đọc.
- Thành công không cần maintenance verify; API verify bị chặn, vẫn giữ bước kiểm tra độc lập của housekeeping và không tự mở READY.
- Thất bại tạo kết quả FAIL; trưởng đội propose ghi REPLACEMENT_CONFIRMED; OM duyệt tạo công việc lắp đặt tiếp theo qua CreateReplacementFollowup, nên không kết luận nhầm rằng bản ghi thất bại terminal làm mất tuyến lắp đặt.
- StaffIssues yêu cầu INVENTORY_VIEW theo branch, không truyền cờ OWN. Nguồn consumable INITIAL/ADDITIONAL và reusable HANDOVER kho → nhân viên được chọn riêng. Luồng refill reusable dùng continue trước ledger consumable; loại DocumentLineId trùng nguồn. Không thấy bằng chứng đếm trùng trong luồng hiện tại.

## Giới hạn kiểm chứng

- Chỉ rà soát mã hiện tại; backend đang được agent khác hoàn tất nên cần đối chiếu lại sau tích hợp.
- Không sửa source, không dùng Git, không chạy dịch vụ hoặc ghi DB.
- Build: Not Run trong lượt review. Test: Not Run. `node --check frontend/tests/maintenance-photo-report.test.mjs`: Passed.
- Chưa xác minh runtime SQL Server dịch truy vấn Concat của StaffIssues hoặc tính đúng dữ liệu thật; cần kiểm tra live read của parent, không coi đọc mã là SQL translation Passed.
- Không tạo báo cáo khẳng định toàn bộ concurrency hoặc API end-to-end đã đạt.

Tệp tạo: `plans/reports/review-261127-1416-maintenance.md`.
Câu hỏi chưa giải quyết: Không có; còn các kiểm chứng tích hợp nêu trên.

## Kết quả xử lý của parent

- Đã đổi filter/nhãn sang `MAINTENANCE_UNREPAIRABLE`; test render báo cáo theo sự kiện lưu thật Passed.
- StaffIssues đã chạy SQL thực và API đọc LocalDev: 60 dòng, tìm kiếm hoạt động; không còn giới hạn chưa kiểm tra Concat.
- Năm kịch bản SQL bảo trì/ảnh/bàn giao/lead→OM trên clone đều Passed. Sáu vai trò trình duyệt Passed. Chi tiết tại báo cáo triển khai cùng mốc 1416.
