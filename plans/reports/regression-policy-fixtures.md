# Regression policy fixtures — 27/11/2026

Status: DONE_WITH_CONCERNS

## Phạm vi và quyết định

Chỉ sửa 5 file test được giao; không sửa production code, MissingItemsDatabaseTests, schema, Git, server hay dữ liệu thật. Quyết định người dùng làm căn cứ: cấp bù đủ toàn bộ, thời gian chờ trả 5 phút, không trộn bộ ca cũ với ca mới. Đối chiếu nguồn StaffSupplyService.Return.cs, ShiftExpiryService.cs, RequestWorkflowService.Actions.cs.

## File sửa

- tests/HotelOps.Compact.Tests/TaskSupplyDatabaseTests.cs: kiểm tra chưa trả ngay khi lên lịch và trả sau 5 phút; giữ nguyên kiểm tra tiêu hao một lần, hoàn trả và retry.
- tests/HotelOps.Compact.Tests/Note2511DatabaseTests.cs: yêu cầu 2/cấp 1 phải APPROVED_LINES_MISMATCH và không thay đổi kho, số cấp hoặc workflow; cấp đủ 2 thành công đúng một lần.
- tests/HotelOps.Compact.Tests/AutomaticReturnDatabaseTests.cs: clock điều khiển được; chưa trả trước deadline, trả đúng deadline và retry không ghi thêm.
- tests/HotelOps.Compact.Tests/AutomaticShiftDatabaseTests.cs: fixture khai báo ca HK cũ đã đóng thay cho kỳ vọng tự hết giờ; đợi thu hồi trước cấp bộ mới; phục hồi tiêu hao công việc cũ trên allocation gốc trước khi đóng fixture; assert ca mới vẫn PLANNED/chưa allocation khi nhân viên active nhưng còn custody; cuối giờ HK vẫn WORKING, các vai trò khác ENDED tại ranh giới lịch.
- tests/HotelOps.Compact.Tests/AcceptedRecoveryDatabaseTests.cs: HK không tự đóng khi thiếu vật tư/hết giờ; fixture đóng attendance rõ ràng rồi chờ 5 phút trước kiểm tra hoàn trả. Giữ nguyên atomic shortage, retry và historical ledger assertions.

## Kiểm chứng

- Backup clone duy nhất HotelOpsCompactWorkdayTestNormSql20261127: deployment/private/before-regression-policy-fixtures-20261127.bak; COPY_ONLY/CHECKSUM + RESTORE VERIFYONLY Passed.
- Build: Passed, 0 warnings/0 errors. `dotnet build HotelOps.slnx --artifacts-path F:/Hotelops2/.artifacts/regression-policy-fixtures --no-restore --verbosity quiet`.
- Test SQL cuối: Passed 7/7, 0 skipped/failed. TRX `.artifacts/regression-policy-fixtures/results/all-assigned.trx`. Filter gồm 5 class được giao, riêng Note2511 chỉ ConsumableRefill để không chạy clone khác.
- Các lượt trước: focused 3/3 Passed; remaining 3 Passed/1 Failed; scheduled retest 1/1 Passed. Lỗi remaining: ScheduledStaff expected Used=2 but actual=4 ở 6 balance, do recovery công việc cũ chạy sau cấp kit ca mới. Sửa tiền đề bằng RecoverAcceptedConsumption trước khi kết thúc ca cũ, giữ assert Used=capacity*PerGuestQuantity cho công việc mới.
- node --check frontend/tests/cleaning-progress.test.mjs: Passed (không sửa JS).
- git diff --check scoped: Passed.
- Mỗi fixture SQL dùng transaction rollback; không HTTP/runtime restart.

## Giới hạn quan trọng cho parent

- Chưa chạy lại full solution tests sau tích hợp các worker; parent cần chạy full gate trên state cuối.
- Các test return gọi helper nội bộ sau khi fixture đặt attendance ENDED. Chúng kiểm tra delay/accounting, KHÔNG chứng minh end-shift API chặn khi công việc chưa đủ điều kiện hoàn thành. TaskSupply còn giữ công việc IN_PROGRESS trong fixture đã-ended nhằm kiểm tra completion không tiêu hao lần hai. Cần gate riêng cho eligibility nếu parent thay production contract.
- Không thêm ca atomic reusable shortage mới; ca AcceptedRecovery hiện có kiểm tra consumable batch shortage. Parent đang sửa reusable preflight nên vẫn cần regression riêng cho thiếu dòng reusable thứ hai và không tạo position/movement ở dòng đầu.
- Optional post-test custody SQL check không chạy được: `compact.reusable_positions` báo Invalid object name; không có mutation từ query này. Không tuyên bố đã xác minh toàn DB không âm.
- Sandbox process thường lỗi helper_unknown_error; các lệnh chạy bằng require_escalated. Git read dùng safe.directory tại câu lệnh, không sửa config.

Unresolved: full integrated regression; end-shift eligibility gate; reusable two-line atomic shortage regression.
