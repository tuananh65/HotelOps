# Bàn giao dọn phòng và BF-03 — 27/11/2026

Đã triển khai bằng AgentKit và sub-agent; chưa commit/push. Không đổi schema, migration hoặc entity sinh tự động. Không sửa công việc thật để vượt điều kiện nghiệp vụ. Cấu hình kết nối vẫn dùng User Secrets.

## Hành vi

- Ca tự có hiệu lực trong giờ được phân; bỏ nút/API bắt đầu ca thủ công. Ca cũ chờ đối soát không chặn ca mới. Vẫn kiểm tra quyền, chi nhánh, vai trò và giờ làm.
- Cấp đủ bộ vật tư đầu ca. Thiếu một thành phần thì không cấp dở dang, lưu SHORT và thông báo yêu cầu bổ sung. Cấu hình vật tư/đơn vị/kho sai cũng không làm hỏng đồng bộ ca toàn hệ thống.
- Bắt đầu CLEANING tiêu hao định mức từ vật tư nhân viên giữ, cùng transaction với chuyển trạng thái. Không xuất thêm từ kho mỗi phòng. Bấm lại, resume và REWORK không tiêu hao lại toàn bộ định mức.
- Bỏ checklist thực hiện CLEANING/REWORK. Hoàn thành cần ảnh PNG/JPEG hợp lệ; có xem trước/thay/xóa ảnh chưa gửi, ghi chú tùy chọn. Backend kiểm tra file, người được giao và lần thực hiện; ảnh báo cáo đã gửi bất biến. Giám sát xem được ảnh cũ và ảnh làm lại.
- Lỗi trùng timer chuyển thành lỗi nghiệp vụ và hướng dẫn mở việc đang làm. Assignment cũ dùng được trong ca hiện tại hợp lệ; công việc cũ đã bắt đầu được đánh giá vật tư đang giữ từ ca trước nhưng không tăng giữ chỗ ngoài ca đó.

## Kiểm chứng

| Kiểm tra | Kết quả |
| --- | --- |
| dotnet build HotelOps.slnx | Passed, 0 warnings/errors |
| dotnet test HotelOps.slnx --no-build | 216 Passed, 15 Skipped, 0 Failed; các SQL opt-in chạy riêng bên dưới |
| AutomaticShiftDatabaseTests, SQL clone | 3 Passed: tự vào ca, cấp/tiêu hao một lần, thiếu bộ, cấu hình đơn vị cũ |
| LegacyCleaningShiftDatabaseTests, SQL clone | 1 Passed |
| TaskSupplyDatabaseTests + Note2511DatabaseTests, SQL clone | 4 Passed; cấp kit, legacy actual placement, refill duyệt/cấp đúng một lần và kiểm soát ca |
| npm run build | Passed; 2 cảnh báo PURE annotation có sẵn trong SignalR |
| npm run test:compact:ci | 11 Passed |
| Browser/API cleaning | 11 Passed: ảnh bắt buộc, phân quyền, ảnh lỗi, preview/thay/xóa, mobile/desktop, legacy assessment, concurrent completion/retry, bất biến, tải ảnh |
| Browser/API rework | 9 Passed; FAIL → làm lại → ảnh mới → PASS; không tăng USE/reservation/balance |
| Kết ca/đối soát | HTTP200, retry không ghi trùng; vật tư reusable dư hoàn về kho chính xác |
| git diff --check | Passed |

SQL test chạy trên hai database bản sao riêng; test unit SQL rollback fixture. HTTP/browser chỉ thay đổi bản sao Cleaning20261127. Hai token thử đã thu hồi; API thử 5082 đã dừng. Main API PID38480 tại 5081 được khởi động lại; GET /health trả status=ok, frontend PID24308 tại 5173 trả HTTP200. Giữ hai tiến trình này theo yêu cầu chạy dự án. Route health chỉ kiểm tra tiến trình; kết nối SQL thực tế được chứng minh riêng qua SQL tests và truy vấn worker thành công.

## Giới hạn cần biết

- Chưa chạy end-to-end trường hợp hoàn trả consumable có số dư dương: fixture đã tiêu hao hết consumables; đã kiểm tra hoàn trả reusable và retry.
- Chưa chạy đồng thời hai request first-start trên fixture mới; tính nguyên tử được review theo transaction/khóa SQL, first-start và idempotency đã có SQL regression, completion đồng thời đã chạy HTTP.
- Ca WORKING được bản cũ tạo mà chưa có allocation không tự được backfill vật tư; fixture692 báo STAFF_SUPPLY_ALLOCATION_REQUIRED. Ca mới tự kích hoạt đã được kiểm chứng cấp bộ. Không cấp vật tư hồi tố hoặc sửa dữ liệu thật ngầm.
- Nếu cấu hình kit sai khiến không tạo được snapshot, allocation SHORT không có balances. Sửa cấu hình không tự sửa snapshot ca cũ; cần đối soát và ca hợp lệ mới. Cảnh báo này khác trường hợp thiếu tồn kho thông thường có snapshot và bổ sung được.
- Công việc thật cũ vẫn cần ghi số vật tư thực tế và ảnh hoàn thành; không tự đánh dấu đã dọn hoặc đã bổ sung.

## File chính

Backend sửa: Compact/Contracts/Common.cs; Controllers/WorkdayController.cs; Security/ShiftCommandFilter.cs; Services/ShiftExpiryService.cs, WorkdayService.cs, WorkService.cs, WorkService.Cleaning.cs, WorkService.ExecutionChecklist.cs, StaffSupplyService.cs, StaffSupplyService.Reservations.cs, StaffSupplyService.Assessment.cs, DocumentService.Supplies.cs, EvidenceService.cs, NotificationService.cs. Thêm WorkService.CleaningReports.cs.

Frontend sửa: compact/work.tsx, workday.tsx, api.ts, p0-error-messages.ts, shift-command-guard.tsx, ui.tsx; các lời nhắc ca ở requests.tsx, room-issues.tsx, rooms.tsx, supply-configuration.tsx. Thêm cleaning-completion-report.tsx và .css. Cập nhật test compact-v10-flows.mjs; thêm compact-automatic-shifts.mjs, compact-cleaning-bf03.mjs và compact-cleaning-rework-verification.mjs.

Tests thêm: AutomaticShiftDatabaseTests.cs, LegacyCleaningShiftDatabaseTests.cs, CleaningPhotoValidationTests.cs. Tests sửa: ExecutionChecklistPolicyTests.cs, ShiftCommandPolicyTests.cs, ShiftExpiryTests.cs, TaskSupplyDatabaseTests.cs, Note2511DatabaseTests.cs. Script ca: scripts/database/compact-v2/test-cleaning-on-shift.ps1.

Docs cập nhật: docs/ui/compact-ux.md, docs/coordination/hotelops-subagents.md; kế hoạch, nhật ký AgentKit và báo cáo trong plans/. Các file .codex cấu hình sub-agent thuộc yêu cầu thiết lập trước đó, được giữ nguyên trong lượt này.

Chi tiết: [integration](final-cleaning-integration.md), [rework](rework-verification.md), [review](final-cleaning-review.md), [sửa review](kit-preflight-fix.md), [legacy](legacy-shift-fix.md). AgentWiki publish skipped; nhật ký chỉ lưu cục bộ.
