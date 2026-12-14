# Đề xuất SQL vòng đời vật tư theo ca — 14/12/2026

Status: DONE_WITH_CONCERNS

## Phạm vi và file

- `database/patches/20261214_shift_material_lifecycle.sql`: bản vá 4 guard, preflight chỉ đọc mặc định qua tham số, apply/rollback có transaction và kiểm tra định nghĩa.
- `plans/261214-2106-shift-material-lifecycle/reports/sql-preimages.json`: định nghĩa thực tế trước thay đổi, chỉ metadata, không chứa credentials hoặc dữ liệu nghiệp vụ.
- `plans/261214-2106-shift-material-lifecycle/reports/sql-postimages.json`: định nghĩa đề xuất để review/parse độc lập.
- Báo cáo này là đề xuất và bằng chứng kiểm tra; chưa chạy apply hoặc rollback.

Database được đọc: `HotelOpsCompactWorkdayTestLocalDev_20261126`. Kết nối dùng cấu hình User Secrets hiện hữu, không xuất connection string. Sandbox ban đầu báo lỗi SSPI; lần đọc có quyền mạng phù hợp đã thành công. Không sửa kết nối, tài khoản hoặc dữ liệu.

## Phát hiện từ schema thực tế

Không có trigger tên `tr_v3_supply_ledger` trong tập trigger ledger hiện tại. Guard thực tế chặn USE không work là `TR_supply_manual_receipt` cùng `CK_supply_ledger_kind`.

`tr_warehouse_v2_authority` chặn HK post chứng từ, và `tr_warehouse_v2_movement` độc lập chặn HK ghi movement. Vì thế chỉ sửa authority vẫn khiến transaction trả kho thất bại. Đề xuất sửa ngoại lệ hẹp ở cả hai, giữ nguyên nguyên văn phần kiểm tra material approval, approved request line, giới hạn approved quantity, và nonnegative stock; giữ nguyên các trigger provenance/immutable/quantity khác.

## Điều kiện USE không work

CHECK cho phép quantity dương, kind USE và work_id/reservation_id/document_line_id đều NULL. Trigger bổ sung yêu cầu:

- Balance thuộc allocation của chính actor_user_id; allocation chưa CLOSED và closed_at NULL.
- Item được phân loại CONSUMABLE tại branch allocation.
- Allocation liên kết assignment của đúng user, status WORKING, started_at có giá trị, ended_at NULL.
- Shift cùng branch, role HK_STAFF active. Assignment đã WORKING và started_at không nằm trong tương lai vẫn được xử lý vật tư khi template đã retired; service `ActiveShift(...allowFinishing:true)` tiếp tục kiểm tra scheduled end theo múi giờ chi nhánh.
- User account_status/employment_status ACTIVE, chưa deleted; user có role HK_STAFF thật tại đúng branch, assigned_at đã có hiệu lực, chưa revoked/hết hạn.

Luồng USE gắn work giữ nguyên kiểm tra work, trạng thái, người được phân công và branch. Không tự tạo work giả để ghi dùng cá nhân. Cumulative balance, batch consumption, idempotency và transaction tiếp tục thuộc service cùng các guard hiện tại; patch không thay thế accounting.

## Hợp đồng code bắt buộc cho trả vật tư

Trước PostStaffSupply RETURN, trong cùng transaction và trước khi cập nhật assignment sang ENDED, persist audit bằng SaveChangesAsync:

- EntityType = `StaffSupplyAllocation`.
- EntityKey = allocation.AllocationId.ToString() (chuỗi thập phân chuẩn).
- Action = `SHIFT_RETURN_REQUESTED`.
- BranchId = allocation.BranchId.
- ActorUserId = allocation.UserId = actor thật đang kết ca.
- OperationKey = cùng key ghi trong `supply_stock_documents.operation_key`.

Khi post SUPPLY_RETURN hoặc REUSABLE_RETURN, allocation chưa CLOSED, assignment vẫn WORKING. CreatedBy và PostedBy của chứng từ phải là allocation.UserId; StockMovement.CreatedBy cũng là user đó. Không dùng assignment.CreatedBy, không mượn quyền thủ kho. Template đã retired không cản trở chủ assignment WORKING tự hoàn vật tư khi kết ca.

Chứng từ cần status POSTED, posted_at có giá trị; destination warehouse khớp supply_stock_documents.warehouse_id; destination branch khớp allocation branch. SourceWarehouseId, SourceDocumentId, SourceWorkId, ReceivingRoomId và SupplyStockDocument.RequestWorkId phải NULL. Provenance sd.purpose RETURN. Guard movement còn đối chiếu branch/item/warehouse, quantity dương đúng line.base_qty và reversal NULL.

Audit + document + stock movement + batch entries + ledger RETURN + cập nhật balance + CLOSED allocation + ENDED assignment phải commit/rollback cùng nhau. Chỉ đánh dấu allocation CLOSED sau khi movement/ledger hoàn tất. Consumable dùng key kết ca; mỗi lượt trả reusable dùng movementKey riêng và persist audit SHIFT_RETURN_REQUESTED tương ứng trước khi post. Unique index return hiện hữu bảo vệ từng allocation/warehouse/key.

Với REUSABLE_RETURN, cả authority và movement guard yêu cầu reusable movement đã persist và liên kết đúng DocumentLineId: cùng operation key với supply_stock_documents, actor là allocation owner, đúng branch/item/quantity dương bằng line.base_qty, kind HANDOVER và WorkId NULL. Source thuộc đúng user, không warehouse/room, status STAFF_HOLDING/DIRTY/DAMAGED; destination thuộc đúng warehouse cùng branch/item, không user/room, status READY/DIRTY/DAMAGED. Authority kiểm tra mọi line và từ chối chứng từ rỗng; movement kiểm tra đúng line đang cộng kho. Không kiểm tra source.quantity >= movement.quantity tại lúc post vì service đã lưu dịch chuyển custody, source có thể bằng 0. Giữ nguyên guard physical quantity, nonnegative stock và approved issue.

Metadata thực tế xác nhận branch dùng `Asia/Ho_Chi_Minh`, nhưng SQL Server `sys.time_zone_info` không chứa tên IANA này. Vì vậy SQL giữ ranh giới existing WORKING ownership cho USE và return thay vì tự bịa phép đổi múi giờ. Service vẫn yêu cầu template active hoặc scheduled end đã qua cho personal USE; không thay điều kiện active khi cấp mới. Đây là phân chia kiểm tra có chủ đích, không phải xác nhận SQL đã áp dụng đầy đủ quy tắc thời gian của service.

Storekeeper branch vẫn được phép post theo guard cũ; ngoại lệ không tạo quyền HK cho chứng từ khác, không thay đổi permission records.

## Hợp đồng thủ kho cấp ngay vật tư cá nhân

Postimage `TR_supply_manual_receipt` chỉ mở rộng điều kiện actor cho ADDITIONAL; toàn bộ preimages và guard chống nhận quá số lượng/credit trùng được giữ nguyên. Nhân viên là chủ allocation vẫn nhận theo đường cũ.

Ngoại lệ thủ kho yêu cầu đồng thời:

- Actor ledger chính là `ISSUE.posted_by`; ISSUE có status POSTED, posted_at, không có receiving_room_id/source_work_id.
- Actor có role STOREKEEPER active tại branch allocation, assigned_at đã hiệu lực, chưa revoked/hết hạn; account và employment ACTIVE, chưa deleted.
- Nguồn MATERIAL_REQUEST thuộc allocation.user_id, có approved_by/approved_at, trạng thái được phép xuất như guard hiện hữu, cùng branch và source warehouse với ISSUE; không có receiving_room_id/source_work_id.
- Allocation chưa CLOSED, closed_at NULL; branch, item và warehouse vẫn khớp receipt như guard cũ.
- Audit đã persist: entity_type PersonalMaterialRequest, action REQUESTED, entity_key là request.document_id, actor_user_id=request.created_by, branch_id=request.branch_id. `after_json.AssignmentId` phải chuyển được thành bigint và bằng allocation.assignment_id. JSON lỗi/thiếu/sai ca không mở ngoại lệ; CASE + ISJSON + TRY_CONVERT xử lý fail-closed.

Không sửa role/permission records, không dùng actor giả. Đây là điều kiện bổ sung cho ledger consumable; reusable vẫn qua guard/accounting riêng. Kiểm tra ca HK đang làm và credit nguyên lượng issue thuộc service; transaction issue + stock + receipt + audit phải atomic.

## Điểm tích hợp còn cần xử lý/kiểm chứng

1. Đã bổ sung ngoại lệ hẹp cho thủ kho ghi ADDITIONAL khi post ISSUE cá nhân, theo hợp đồng bên dưới. Service phải persist provenance trước khi credit và giữ actor thủ kho thật. Đường nhân viên tự nhận tiếp tục dùng điều kiện cũ; không mở quyền thủ kho nhận hộ các yêu cầu generic, bảo trì hoặc cấp phòng.
2. Automatic return sau ENDED không thỏa ngoại lệ mới; yêu cầu hiện tại là HK tự kết ca. Những đường tự kết ca HK/CloseEndedAllocations cũ cần được vô hiệu hóa hoặc không gọi với HK theo quyết định sản phẩm. Không làm suy yếu guard để phục vụ đường đó.
3. Luồng reusable đi qua ReusableAccounting.PostPhysical, ghi SupplyStockDocument Purpose RETURN và DocumentLineId trước post; guard đã khớp hợp đồng này. ReturnReusable dùng ReservedWriteOffs để chỉ dời proposal pending/unposted approved; lịch sử write-off đã thực hiện giữ nguyên. Chưa kiểm chứng luồng reusable, receipt, usage, return hoặc retry bằng ghi DB.
4. Kiểm tra user/role ACTIVE vẫn là điều kiện đóng; nếu muốn nhân viên bị thu hồi role/ngừng hoạt động vẫn tự trả đồ phải có quyết định nghiệp vụ riêng. Template retired được phép hoàn custody của assignment WORKING; thủ kho vẫn giữ quyền cũ.

## Preflight, áp dụng và rollback sau khi được duyệt

SQLCMD yêu cầu DatabaseName khớp DB hiện tại và tên bắt đầu HotelOpsCompact. Tham số ApplyChanges=0, RollbackChanges=0 chỉ đọc; không DDL. ApplyChanges=1, RollbackChanges=0 áp dụng; RollbackChanges=1 khôi phục preimages.

Trước apply/rollback: xác nhận đúng target, dừng API/worker có thể ghi, chụp FULL BACKUP WITH CHECKSUM bằng quy trình repository được duyệt, chạy RESTORE VERIFYONLY và thử restore trên clone cô lập. Lưu tên backup/timestamp/target ngoài báo cáo công khai nếu có thông tin vận hành nhạy cảm. Các preimages JSON không thay thế backup dữ liệu.

Script yêu cầu Compact V3, tất cả check/FK trusted, trigger enabled; 4 định nghĩa phải đồng nhất hoàn toàn ở trước hoặc sau patch. Sai khác/partial state bị từ chối trước mutation. Có application lock cho hai lần chạy patch đồng thời; lock không thay thế việc dừng ứng dụng. DDL chạy trong transaction, postimage được kiểm chứng trước commit; lỗi sẽ rollback. Chạy lại khi đã đúng target trả ALREADY_PRESENT, không ghi lại guard.

Rollback schema trước khi có USE không work: chạy script với ApplyChanges=1 RollbackChanges=1 sau duyệt và backup. Nếu đã có lịch sử USE không work, script từ chối rollback CHECK cũ để không phá append-only history. Khi đó giữ guard mới và sửa tiến về trước; nếu cần full restore phải có quyết định rõ ràng về downtime và dữ liệu phát sinh sau backup. Không xóa ledger, disable CHECK, hoặc sửa work_id giả để rollback.

## Kiểm chứng

- Live read-only preflight: Passed, `PREFLIGHT_ONLY`, `guards_written=0`; đã chạy lại sau khi bổ sung reusable và retired-template finishing.
- SQL Server PARSEONLY cho CHECK và ba trigger đề xuất: Passed cả 4 với postimages cuối cùng.
- Static comparison: tất cả preimages khớp bản chụp; guard material approval/issue và hai đoạn chống over-receipt/credit trùng giữ nguyên. Postimages JSON được tái sinh từ đúng SQL patch.
- Build: Not Run — không sửa C#.
- Tests/API/DML/actual apply/actual rollback: Not Run — chưa có quyền apply/fixture ghi DB trong task này.
- Cần kiểm tra apply/rollback trên clone được duyệt, gồm canonical CHECK postimage, multi-row insert, wrong actor/branch, missing audit/key, ENDED/CLOSED, non-consumable USE, quantity không hợp lệ, issue/approval safeguards, reusable và retry.

Summary: Đã hoàn tất đề xuất SQL cho USE cá nhân, tự hoàn consumable/reusable, template retired và thủ kho cấp ngay vật tư cá nhân; giữ nguyên preimages, chưa áp dụng DB.
Concerns: Chưa kiểm chứng ghi DB/endpoint, apply/rollback hoặc concurrency. Cần test receipt với sai/mất provenance, sai AssignmentId, JSON lỗi, sai poster/branch/warehouse, role chưa hiệu lực/đã revoke/hết hạn, owner receive regression và over-receipt trên clone được duyệt. Reusable cần test source đã về 0, liên kết line/key/actor sai, chứng từ nhiều line, write-off lịch sử + pending relocation, retired-template personal USE/manual end và retry. Không phát hiện thêm blocker trong metadata/check/trigger hiện tại; PARSEONLY chỉ chứng minh cú pháp, chưa chứng minh hành vi runtime.
