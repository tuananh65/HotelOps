# Backend báo thiếu đồ — bàn giao 27/11/2026

Status: DONE_WITH_CONCERNS

**Bàn giao quyền sửa backend ngay từ báo cáo này.** Worker review-fix có thể sửa các file backend đã chờ theo `backend-261127-1332-review-fix-contract.md`; worker này không sửa tiếp sau báo cáo. Phần nhận hàng/lắp và kiểm tra kết thúc tài sản sau duyệt mua vẫn cần review-fix hoàn thiện; không tuyên bố toàn bộ room lifecycle đã hoàn tất.

## Đã triển khai

- Nhận việc đặt bộ tái sử dụng từ STAFF_HOLDING -> IN_USE, thu phần đồ cũ có thật -> DIRTY, gắn WorkId; audit REUSABLE_TASK_PLACED theo work để không thu/đặt lại khi đổi operation key. Giữ các placement thủ công đã ghi trước đó. Trừ lượng legacy unavailable khi tính thực thu, không biến báo mất cũ thành đồ bẩn mới. Background audit không đòi Actor HTTP.
- Báo thiếu mới dùng nguồn REPLACEMENT của cleaning root; không cấp hoặc trừ sạch lần nữa. Snapshot DirtySources lưu movement nguồn, position và quantity. Truy nguyên qua trả nguyên pool DIRTY; từ chối lượng không còn chứng cứ sau chuyển một phần/giặt.
- Báo pending tới HK supervisor; giữ toàn pool DIRTY có báo pending khỏi laundry/return để không chuyển nhầm nguồn. Khi giám sát độc lập approve mới chuyển DIRTY -> WRITTEN_OFF bằng kind WRITE_OFF đã tồn tại. Từ DIRTY kho vẫn post giảm ledger kho tương ứng. Reject giải phóng hold. Khi ca đã đóng và không còn báo pending, trả phần DIRTY còn lại. Không âm kho, không sửa generated entity/schema.
- Batch API 1–50 dòng, XOR item/asset, chống dòng trùng, transaction + supply lock, kiểm room version một lần, child key ổn định, receipt hash cho retry và conflict. Receipt được SaveChanges ngay trong ambient transaction (đã bắt và sửa qua test).
- Báo thiếu actual AssetId số lượng 1; danh sách `missingAssets` riêng, không cần tài sản cấu hình nhóm C để báo mất. Chặn báo mất lặp. Supervisor xác minh tạo event-backed OM queue `/api/v2/work/missing-asset-purchases`; OM ASSET_MANAGE approve/reject. Không tạo maintenance giả, không giả đã mua/nhận, không mở phòng sớm.
- Mở OM notification/deeplink visibility đúng missing asset đã được chuyển mua, giữ ordinary room request policy. DTO flags và route contract ở `backend-261127-1332-contract.md`.

## File thuộc thay đổi worker này

Tạo mới:
- `src/HotelOps.Api/Compact/Services/ReusableMissingCustody.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.MissingItems.cs`
- `tests/HotelOps.Compact.Tests/MissingDirtyProvenanceTests.cs`
- `tests/HotelOps.Compact.Tests/MissingItemsWorkflowDatabaseTests.cs`

Sửa:
- `src/HotelOps.Api/Compact/Contracts/RoomIssueRequests.cs`
- `src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs`
- `src/HotelOps.Api/Compact/Services/StaffSupplyService.Reusable.cs`
- `src/HotelOps.Api/Compact/Services/ReusableAccounting.cs`
- `src/HotelOps.Api/Compact/Services/ReusableInventoryService.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.ReusableIncidents.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.RoomIssues.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.RoomIssueActions.cs`
- `src/HotelOps.Api/Compact/Services/WorkService.RoomIssueConfig.cs`
- `src/HotelOps.Api/Compact/Services/RequestWorkflowVisibility.cs`
- `tests/HotelOps.Compact.Tests/MissingItemsDatabaseTests.cs`: file đã bị worker test khác thay đồng thời; giữ nguyên cấu trúc của worker đó, chỉ bổ sung VerifiedBy/VerifiedAt khi fixture close incident để đúng CK_work_items_review_required. Test service đầy đủ được chuyển sang tên riêng nêu trên.

Không sửa Return.cs, RequestWorkflowService.Actions.cs, ShiftExpiryService.cs, ShiftCommandFilter.cs trong worker này. Các thay đổi sẵn có/worker khác được giữ nguyên.

## Kiểm chứng

- Build **Passed**: `dotnet build HotelOps.slnx --artifacts-path F:/Hotelops2/.artifacts/missing-items-backend --no-restore --verbosity quiet`; 0 warnings, 0 errors.
- Focused **Passed 34/34, 0 skipped/failed**: filter `FullyQualifiedName~Missing|FullyQualifiedName~ReusableIncident|FullyQualifiedName~AutomaticReusableReturn`; SQL env TASK_SUPPLY_TEST + AUTO_SHIFT_TEST trỏ clone NormSql20261127. TRX: `.artifacts/missing-items-backend/results/missing-items-focused.trx`.
- Test service mới chạy thật: placement khác retry key không lặp; batch hai item; dòng thứ hai invalid + rollback; same payload retry trả đúng ids; key khác payload bị chặn; room version cũ bị chặn; pending return không gửi DIRTY; laundry bị chặn; HK staff không tự approve; supervisor giảm đúng 1 trên mỗi source; clean tổng giữ nguyên; approve retry không lặp movement; đã trả nguyên pool kho vẫn truy đúng nguồn và warehouse StockMovements giảm 1; actual missing asset supervisor -> active OM list/detail/approve; không có maintenance child và block vẫn giữ.
- Full solution **Failed: 297 passed, 7 failed, 9 skipped**, không che lỗi. TRX `.artifacts/missing-items-backend/results/missing-items-backend.trx`.
- 7 lỗi: TaskSupplyDatabaseTests.AcceptanceConsumesFullNormOnceAndCompletionAfterShiftDoesNotChargeAgain; Note2511DatabaseTests.ConsumableRefillRoutesDirectlyToStoreAndRecordsActualPartialIssueOnce; AutomaticShiftDatabaseTests.InitialKitShortageIssuesNothingAndKeepsSnapshotForRefill; AutomaticShiftDatabaseTests.StaleInitialKitUnitDoesNotAbortShiftSynchronizationOrIssuePartialStock; AutomaticShiftDatabaseTests.ScheduledStaffOperateWithoutCheckInAndOldCustodyDoesNotBlockNewShift; AutomaticReturnDatabaseTests.EndedShiftReturnsCanonicalRemainderAndRetryPostsNothing; AcceptedRecoveryDatabaseTests.RecoveryIsAtomicPreservesHistoryAndReturnsOnlyUnusedCurrentCustody.
- Evidence nguyên nhân ngoài thay đổi worker: `StaffSupplyService.Return.cs` hiện ReturnDeadline=scheduledAt+5 minutes và lần đầu CloseEndedAllocations chỉ ScheduleReturn; các test cũ chờ đóng/trả ngay. `RequestWorkflowService.Actions.cs:138` hiện bắt quantity==RequestedQuantity, nhưng test ConsumableRefill vẫn gửi 1 cho yêu cầu 2 và nhận APPROVED_LINES_MISMATCH. Không đổi chính sách/giảm assertion để làm xanh. Cần owner luồng ca/refill cập nhật và xác minh các fixture theo quyết định người dùng.
- `node --check frontend/tests/cleaning-progress.test.mjs` Passed; không tạo/sửa JS trong worker này. `git diff --check` scoped Passed.
- SQL constraints đọc trực tiếp: room workflow không cho PENDING_OPERATIONS_MANAGER; reusable WRITE_OFF/WRITTEN_OFF có sẵn. Event-backed purchase queue giữ workflow ACCEPTED ở supervisor, không lách bằng status mới.
- Backup trước mọi test mutation clone: `deployment/private/before-missing-items-backend-20261127.bak`, COPY_ONLY/CHECKSUM + RESTORE VERIFYONLY Passed. Clone `HotelOpsCompactWorkdayTestNormSql20261127`, Windows authentication. Fixture đều transaction rollback. Kiểm tra sau chạy: 0 work title Rollback missing items workflow còn lại; 0 custody âm.

## Giới hạn / tiếp tục cần thiết

- Review-fix worker đang chờ tiếp quản để thêm actual registered replacement delivery + inspection closure; hiện approve-purchase là chờ xử lý tiếp, không hoàn tất phòng. Cũng cần flag reapproval sau purchase rejected theo review contract.
- Legacy guard đã sửa tính actual collected bằng RoomUnavailable; reviewer muốn chuyển sang reject rõ cho legacy discrepancy có thể thực hiện sau handoff. Không tự giảm legacy loss và không ghi DIRTY giả.
- Source clone hiện không có IN_USE trước fixture; không thể tạo lượng used bị thiếu khi chưa có lịch sử đặt/thu thật. Không backfill hay sửa operational data để lấp khoảng trống. Task cũ đã có historical consumption không bị retroactively đặt đồ.
- Không chạy HTTP trên runtime mới vì không được restart server; API contracts/authorization/workflows đã chạy qua service và SQL clone. Parent kiểm tra browser/runtime ở bản build tích hợp cuối.
- Không commit/push/deploy, không stop/start server hay background daemon. Không chỉnh DB/schema thật.

Unresolved: 7 regression tests cũ theo chính sách ca/refill; hoàn thiện đường kết thúc asset purchase bởi reviewer; revalidate cuối sau tích hợp frontend/review fixes.
