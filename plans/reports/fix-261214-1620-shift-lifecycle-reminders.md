# Kết ca tự động và nhắc đầu/cuối ca buồng phòng

## Kết quả

- Backend hiện có tự kết thúc ca WORKING của vai trò khác khi đến giờ, ngoại trừ HK_STAFF; đã kiểm chứng và mở rộng test hồi quy, không sửa production C#.
- HK_STAFF có popup đỏ từ 15 phút trước giờ kết ca, tồn tại cả khi quá giờ. Popup và nút Kết thúc ca mở cùng luồng; hủy, lỗi hoặc còn điều kiện chặn không xóa nhắc.
- Mỗi ca HK mới nhắc mở yêu cầu vật tư đầu ca. Mở form chứng từ MATERIAL_REQUEST trong Yêu cầu nội bộ bằng popup hoặc nút hiện có sẽ xác nhận lời nhắc. Không tự tạo yêu cầu hoặc cấp vật tư.
- Ghi nhận theo user/branch/assignment trên trình duyệt, giữ qua reload; hỗ trợ tài khoản nhiều vai trò và ca qua ngày theo giờ chi nhánh từ API.

## Tệp thuộc tác vụ

Production: `frontend/src/compact/shift-reminders.ts` (mới), `shift-close.tsx`, `alert-popup.tsx`, `alert-popup.css`, `app.tsx`, `documents.tsx`, `personal-overview.tsx`, `requests.tsx`.

Tests: `frontend/tests/compact-shift-reminders.test.mjs` (mới), `tests/HotelOps.Compact.Tests/HousekeepingShiftClosureTests.cs`, `tests/HotelOps.Compact.Tests/ShiftExpiryTests.cs`.

Tài liệu: `docs/ui/compact-ux.md`, [plan](../261214-1620-shift-lifecycle-reminders/plan.md), báo cáo này và journal. Giữ nguyên các chỉnh sửa chưa commit của tác vụ trước, gồm inbox vật tư và hoàn thành dọn phòng bằng ảnh.

## Kiểm chứng

- `dotnet build HotelOps.slnx`: Passed, 0 warnings/errors.
- `dotnet test HotelOps.slnx`: 447 passed, 148 skipped theo điều kiện fixture SQL, 0 failed. Test hẹp expiry/closure: 35 passed.
- `npm.cmd run build`: Passed; còn hai cảnh báo PURE annotation của thư viện SignalR.
- Browser test riêng: 10 tình huống, 11 mục tính cả suite, 0 failed. Dùng component thực với API intercepted; đã xem ảnh desktop 1280×900 và mobile 390×844.
- Full Compact: `node --test --test-concurrency=1 --test-timeout=60000 tests/compact-*.test.mjs` đạt 75 passed, 0 failed/skipped. Lượt `npm.cmd run test:compact:ci` song song bị treo trong browser test OM, đã dừng cây tiến trình thuộc lượt chạy. Test OM tách riêng đạt 6/6; nguyên nhân treo chưa được chứng minh, không sửa production theo giả thuyết.
- Typecheck, scoped Prettier với end-of-line auto và `git diff --check`: Passed.
- Review độc lập không phát hiện lỗi production; lỗi harness/ghi ảnh trong lượt chạy review đã được xử lý và test riêng chạy lại đạt. Rà soát simplification không có thay đổi bắt buộc.

## API/database và giới hạn

Không đổi API, schema, entity generated hoặc dữ liệu trực tiếp. Đã đọc SELECT trên Development: 4 ca HK_STAFF WORKING, 2 ca HOUSEKEEPING_SUPERVISOR ENDED, 1 ca RECEPTION ENDED; audit có 12 AUTO_END, 20 AUTO_START. Đây là bằng chứng trạng thái đã có, không phải chạy qua một ca thật mới. Worker chạy mỗi 30 giây; thời điểm kết ca lưu theo lịch.

Kiểm thử trình duyệt xác minh route, quyền, payload và hành vi component qua HTTP fixtures; chưa thực hiện phiên nhận vật tư/kết ca thật trên SQL Development. Trạng thái đã mở form lưu tại trình duyệt, không đồng bộ giữa thiết bị. Những SQL tests bị skip được báo riêng ở trên.

Runtime Development tái sử dụng API PID 29596 port 5081, Vite PID 24688 port 5173. Không tạo server mới. Không commit/push/deploy. AgentWiki publish skipped.

## Bằng chứng liên quan

- [Backend regression](worker-261214-1626-shift-auto-end-tests.md)
- [Browser regression](worker-261214-1626-shift-reminders-browser-tests.md)
- [Review độc lập](explorer-261214-1632-shift-reminders-review.md)

Không còn câu hỏi nghiệp vụ chưa giải quyết.
