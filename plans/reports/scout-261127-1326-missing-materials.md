# Scout: báo thiếu đồ phòng — 27/11/2026

Status: DONE_WITH_CONCERNS
Phạm vi: chỉ đọc source; không đổi DB/Git/code. Chưa quyết định thời điểm ghi giảm DIRTY (đang chờ người dùng).

## Phát hiện quan trọng

1. **Giả định đồ vải đã tự trừ khi nhận việc chưa đúng với source hiện tại.** `StaffSupplyService.Completion.cs:52-58` gọi `AllocateReusableForTask`, nhưng `StaffSupplyService.Reusable.cs:10-44` chỉ kiểm tra STAFF_HOLDING đủ dùng và ghi audit REUSABLE_TASK_HANDOVER; không chuyển đồ sạch, không tạo DIRTY. Tiêu hao tự động thực tế ở Completion là CONSUMABLE USE. Không nên sửa riêng báo thiếu rồi tuyên bố đã đáp ứng toàn bộ yêu cầu: cần kiểm tra/hoàn thiện placement tự động theo quyết định người dùng.
2. Chuyển đồ vải thực tế nằm tại `ReusableInventoryService.cs:83-103`: Move Replace=true chuyển IN_USE phòng -> DIRTY người giữ (kind REPLACEMENT), rồi STAFF_HOLDING/READY -> IN_USE (kind MOVE). Mỗi movement có WorkId. Đây là chứng cứ nguồn để xác định đồ bẩn giả định thuộc lần dọn nào, thay vì trừ DIRTY bất kỳ cùng nhân viên.
3. `StaffSupplyService.Reusable.cs:83-125` trả hết STAFF_HOLDING về READY, DIRTY về DIRTY kho khi đóng ca. Custody pooled theo user, không theo allocation; ca mới hơn sở hữu sweep. Nếu giám sát xác nhận sau ca, đồ bẩn đã ở kho: chỉ trừ position DIRTY của nhân viên sẽ thất bại hoặc trừ nhầm ca mới. Phải truy nguồn movement và giới hạn số đã chuyển/trả; xử lý rõ nếu đã giặt LAUNDRY/READY trước lúc xác nhận.

## Vì sao danh sách thiếu trống

- `frontend/src/compact/room-issues.tsx:51-53`: loại MISSING chỉ lấy objects.items + reusableItems; assets chỉ lấy cho BROKEN. Vì thế tài sản C không xuất hiện khi báo mất.
- `WorkService.RoomIssueConfig.cs:62-73`: assets chỉ nhóm cấu hình C; items chỉ vật tư B đã có ISSUE POSTED vào phòng trừ RETURN/reversal; reusableItems chỉ position IN_USE quantity>0. Không lấy bộ định mức theo task/ca. Nếu chưa từng placement, đồ vải thiếu không hiện, dù nhân viên được cấp đồ sạch đầu ca.
- `AssessedConsumableItems` yêu cầu reservation RESERVED + AssessedAt; luồng mới chuyển CONSUMED lúc nhận việc, nên đây không phải nguồn hợp lệ cho danh sách mới.
- `WorkService.RoomIssues.cs:86-88` tạo MISSING còn đòi SupplyGroup B khi không reusable/assessedConsumable. Chỉ sửa frontend để hiện asset sẽ vẫn bị ROOM_OBJECT_CLASSIFICATION_REQUIRED cho tài sản C.
- Không kiểm tra DB thực: các điều kiện trên được chứng minh bằng source, chưa khẳng định row nào đang thiếu trong DB người dùng.

## Luồng reusable hiện tại không phù hợp yêu cầu mới

- `WorkService.RoomIssues.cs:105-108`: reusable báo thẳng STOREKEEPER/PENDING_STOREKEEPER.
- `WorkService.ReusableIncidents.cs:20-41`: giới hạn theo IN_USE, trừ toàn bộ báo MISSING lịch sử không CANCELLED, kể cả CLOSED; không lọc turnover/cleaning. Cố ý giữ discrepancy vĩnh viễn vì chưa có loss process.
- `WorkService.ReusableIncidents.cs:59-86`: issue-replacement buộc cấp đầy đủ từ READY kho sang IN_USE. Báo MISSING không trả đồ cũ. Gọi lại nhánh này cho đồ sạch đã thay sẽ trừ kho lần hai.
- `ReusableInventoryService.cs:108-126` ReportedUnavailable cũng giữ báo mất vĩnh viễn. Khi bổ sung correction phải cập nhật cả hai chỗ để không double-reserve/giữ mất qua các lượt phòng sau.
- Không có ledger LOSS/LOST. `scripts/database/compact-v2/v2-reusable-inventory.sql:14,27` chỉ cho position READY, STAFF_HOLDING, IN_USE, DIRTY, LAUNDRY, DAMAGED, IN_TRANSIT, WRITTEN_OFF, LEGACY_REVIEW; movement MOVE, RECEIPT, HANDOVER, REPLACEMENT, LAUNDRY, DAMAGE, RECOVERY, WRITE_OFF, LEGACY_OPENING.
- `ReusableInventoryService.cs:127-171`: write-off hiện chỉ DAMAGED, thủ kho đề nghị, OM + ROOM_SUPPLY_CONFIG quyết định độc lập. Không âm thầm dùng endpoint này như loss approval của HKsup.
- Về cấu trúc có thể thêm correction có audit theo incident, dùng movement WRITE_OFF tới WRITTEN_OFF cùng custody và không tạo clean debit. Nhưng đây là nghĩa nghiệp vụ mới cho thiếu/mất, cần ghi rõ trong contract/kiểm chứng schema thực. Không phát minh status LOST/LOSS hoặc giả dữ liệu DAMAGED để lách validator.
- `ReusableAccounting.Move`: tự post tồn kho nếu qua ranh giới warehouse. Nếu DIRTY đã trả về kho, ghi giảm từ DIRTY warehouse -> WRITTEN_OFF phải giảm stock ledger kho tương ứng (không dùng postWarehouse:false để che mismatch). Nếu từ DIRTY staff, không có warehouse movement.

## Tài sản mất và OM

- Hiện asset mất chưa có đường hoàn chỉnh: MISSING cần B, request-material đòi info.ItemId == request.ItemId nên incident AssetId không thể đi nhánh cấp vật tư.
- API OM hiện có: GET `/api/v2/work/replacements`, GET `/{id}/replacement`, POST `/{id}/replacement/{command}` trong OperationsControllers.cs:10-12. `WorkService.Replacement.cs:13-16,24-35,75-98` chỉ MAINTENANCE + AssetId, bắt kết quả unrepairable và MAINTENANCE_SUPERVISOR; OM có ASSET_MANAGE approve/reject. Đây là duyệt thay tài sản hỏng không sửa được, **không phải API mua tài sản bị mất**. Không dựng MAINTENANCE giả để tái sử dụng.
- RequestWorkflowService.Domain.cs:46-52 không cho queue OPERATION_MANAGER, không cho PENDING_OPERATIONS_MANAGER trong room domain; chặn mọi actor có role OM. HandlerAuthority Actions.cs:76-80 tương tự.
- OM list action và Visible trong RequestWorkflowService.cs:43,69-71 chỉ nhận refill/replenishment/general; RequestWorkflowVisibility.cs:18 cũng chặn room domain. Sửa riêng notification không tạo inbox/hành động cho OM.
- PENDING_OPERATIONS_MANAGER là status tồn tại, nhưng SQL `p0-requests.sql:25-30` giới hạn theo request_type. Cần kiểm tra toàn bộ constraint/trigger triển khai trước mở rộng room missing; không nghĩ EF không khai check nghĩa là DB cho phép.
- Đề xuất tối thiểu: tuyến asset missing chuyên biệt dưới room issue đã có, HKsup kiểm tra độc lập -> xác nhận -> OM đọc hàng chờ mua với capability ASSET_MANAGE. Dùng event chứng cứ và các status DB đã cho phép, chỉ mở OM visibility/handler cho đúng nhánh AssetId + MISSING đã xác minh, không nới quyền OM toàn bộ room issues. Nếu cần sửa schema để biểu diễn queue mới phải được duyệt; alternative giữ specialized event-backed purchase inbox và room workflow chờ, không giả completed để lách queue. Cần xác định scope người dùng là thông báo/đưa hàng chờ mua hay còn duyệt, nhận tài sản, lắp và đóng báo cáo.

## Contract tối thiểu đề xuất

- GET room-issue-objects: trả phân nhóm có maxReportableQuantity, unit, sourceCleaningWorkId/custody evidence và eligibility. Reusable thiếu dùng snapshot task/placement đã ghi, quantity DIRTY phát sinh trừ các báo đang giữ/đã correction cho cùng task-item. Asset list lấy tài sản thuộc phòng đang active chưa retired, cấu hình C đang active nếu giữ quy tắc phân loại. Với asset riêng biệt số lượng cố định 1.
- POST batch riêng: BranchId, RoomId, CleaningWorkId, RoomRowVersion, TypeId/Impact hiện có, OperationKey, Lines[{ItemId XOR AssetId, Quantity}]. UI checkbox + số lượng mỗi reusable. Không lặp nhiều request create với cùng room version (create đầu tiên làm room rowversion đổi). Trả workIds, batch correlation, updated room version. Mỗi dòng vẫn một WorkItem/IssueData hiện hữu để không sửa mọi detail/actions; batch có audit parent với payload fingerprint và danh sách IDs.
- Kiểm tra toàn batch trước ghi: không rỗng/trùng item/asset, số nguyên dương reusable, asset=1, đúng branch-room-task-turnover, assignment/ca/continuation, quyền IR_CREATE, active type/impact. Trên retry cùng key+payload trả đúng IDs trước kiểm tra rowversion; cùng key khác payload 409. Giới hạn số dòng hợp lý.
- Ghi giảm sau supervisorverify hay ngay khi report: **chưa quyết định**. Nếu sau verify: phải reserve lượng báo pending và bảo vệ provenance qua auto-return/laundry; reject giải phóng reserve. Nếu ngay: reject cần reversal có audit theo movement gốc, không tăng clean stock. Parent phải lấy quyết định người dùng trước triển khai.
- Review reusable missing cần action riêng hoặc special-case approve/reject; không gọi issue-replacement. Giữ giám sát độc lập và WorkdayAuthority; status/event kết quả, correction movement và unblock/readiness trong cùng transaction. Không tự hoàn thành cleaning chưa có bằng chứng ảnh/kiểm tra.

## Transaction và concurrency

- Dùng Atomic hiện có; mọi batch/report/correction/auto-return giữ `StaffSupplyService.Lock` (global HotelOps.StaffSupplies, transaction owner, 10s) trước request workflow lock. RequestWorkflowService.cs:23-24 quy định cùng lock order.
- Revalidate quantity dưới lock, RowVersion work/room/position; optimistic concurrency và rollback toàn batch. Không lưu rowversion từng create sau khi tự cập nhật room để lách optimistic check ban đầu.
- UNIQUE reusable movement `(actor_user_id,operation_key,item_id,kind)` (`v2-reusable-inventory.sql:29`). Một batch cùng item/kind qua nhiều source positions cần stable subkeys hoặc reject duplicates; parent key chỉ cho audit retry. Đừng dùng lại cùng key cho 2 WRITE_OFF cùng item/actor.
- No negative custody; source must be actual attributable DIRTY; no second clean debit, no receipt of absent items. WorkId evidence must link original cleaning and incident; existing movement has one WorkId only, persist complementary source links in event snapshot.

## Kiểm chứng cần làm khi implement

- Hai item batch thành công; dòng thứ hai invalid rollback toàn bộ; retry timeout không trùng; cùng key khác payload bị chặn; stale room version.
- CLEANING acceptance placement một lần; START retry/REWORK/complete không trừ sạch lần hai; insufficient kit không ghi dở.
- Báo thiếu sau placement giảm đúng DIRTY, giữ nguyên clean and room new set; nhiều báo không vượt old collected quantity; không dùng lượng dirty task khác.
- Auto-return trước/sau report/verify, ca mới đã mở, đồ bẩn đã qua giặt; giữ stock ledger và custody khớp.
- HKsup tự xác nhận báo mình/không đúng ca bị chặn. Asset missing hiện list, qty=1, duplicate active report, chỉ OM branch hợp lệ thấy hàng chờ mua; báo hỏng/luồng cũ không đổi.

Validation: read-only source inspection. Build/Test/API/DB: Not Run (không sửa source). node --check: N/A, không có module JS tạo/sửa. Không commit/push.
Unresolved: thời điểm giảm DIRTY; scope mua tài sản tới bước nào; DB đang áp dụng constraint nào; discrepancy giữa yêu cầu tự placement đồ vải và source chỉ check tồn.
