# Hoàn tất đường đóng báo thiếu tài sản

Status: DONE_WITH_CONCERNS

## Đã triển khai

- OM có ASSET_MANAGE ghi `record-delivery` sau duyệt mua hoặc kiểm tra giao hàng không đạt; hợp đồng `replacementAssetId` đúng bản frontend đã nhận.
- Tài sản cũ phải rời phòng; replacement thực sự tồn tại, khác asset cũ, cùng branch/type/room, active, chưa retired, GOOD/FAIR, không có incident đang mở. Kiểm tra lại khi inspection-pass, không chỉ lúc giao. Không dùng cùng replacement cho hai báo thiếu.
- HK supervisor độc lập và có ca/INSPECTION_PERFORM kiểm tra đạt/không đạt. Giữ queue SQL ACCEPTED cho tới kết quả, không thêm status/schema hay maintenance giả. Fail cho OM giao lại; pass CLOSED và giải phóng chặn READINESS, giữ SAFETY; gọi readiness và completion cleaning hiện có.
- Mọi bước transactional, kiểm work/room version, hash retry, audit/event/notification. Giao không mở phòng. Capability xác minh asset gồm purchase rejected. Queue có createdBy/updatedAt.

## Files

- src/HotelOps.Api/Compact/Services/WorkService.MissingItems.cs
- src/HotelOps.Api/Compact/Services/WorkService.RoomIssues.cs
- src/HotelOps.Api/Compact/Services/WorkService.RoomIssueActions.cs
- src/HotelOps.Api/Compact/Services/WorkService.RoomIssueConfig.cs
- src/HotelOps.Api/Compact/Contracts/RoomIssueRequests.cs
- tests/HotelOps.Compact.Tests/MissingAssetClosureTests.cs (mới)

Không sửa StaffSupplyService, generated entities hoặc schema. Không git mutation, không restart runtime.

## Kiểm chứng

- Build Passed, 0 warnings/errors: `dotnet build HotelOps.slnx --artifacts-path F:/Hotelops2/.artifacts/missing-review-build --no-restore --verbosity quiet`.
- Focused Passed **25/25**, 0 skipped: MissingAssetClosureTests (2 SQL workflows), MissingItemsWorkflowDatabaseTests, MissingDirtyProvenanceTests, CleaningContinuationPolicyTests. SQL dùng Windows auth localhost clone HotelOpsCompactWorkdayTestNormSql20261127. Artifact `.artifacts/missing-review-build/results/asset-closure-focused.trx`.
- Hai SQL closure workflows bao gồm rejection/reapproval, invalid same asset, old asset still in room, unusable condition, unauthorized staff delivery, OM cannot inspect, replay/hash mismatch, moved-away replacement fails pass, fail/redelivery, success, duplicate replacement rejection, READINESS release và SAFETY retention, queue timestamps. Thực thi qua WorkService thật, rollback transaction.
- Full solution Passed **290**, skipped **25**, failed **0** khi không bật environment SQL. Không tuyên bố skipped tests đã chạy. Artifact `.artifacts/missing-review-build/results/asset-closure-full.trx`.
- Backup clone trước test: deployment/private/before-asset-closure-20261127.bak; COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY Passed. Operational database không thay đổi.
- `node --check frontend/tests/cleaning-progress.test.mjs` Passed; không sửa JS.
- Scoped `git diff --check` Passed.

## Giới hạn

Chưa restart/test HTTP runtime hoặc browser cho phiên bản tích hợp mới; parent cần thực hiện. Full SQL suite 7 failure ca/refill mà backend trước đã báo không được xác nhận lại ở subtask này. Không đổi chính sách ca/refill để che lỗi. Main đang là branch sẵn có; không tạo/chuyển branch trong subtask.

Unresolved: không có câu hỏi nghiệp vụ; còn runtime integration verification phía parent.
