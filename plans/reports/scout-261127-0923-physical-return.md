# Khảo sát hoàn trả vật tư thực tế sau ca

Status: DONE_WITH_CONCERNS

## Kết luận

Có thể làm xác nhận nhận đủ vật tư tiêu hao sau khi ca ENDED bằng schema hiện có, không thêm trạng thái: giữ allocation OPEN/SHORT cho đến khi người được phép xác nhận thực nhận, rồi dùng SUPPLY_RETURN hiện có để ghi tăng kho và đóng allocation trong một transaction. Trạng thái UI “Chờ hoàn trả” có thể suy ra từ assignment ENDED + allocation chưa CLOSED + remaining > 0, không cần lưu mã trạng thái mới. Đây là phương án đề xuất, chưa phải quyết định người dùng.

Không dùng nguyên luồng RETURN chung: nó chỉ nhận nguồn ISSUE; cấp đầu ca và cấp bù dùng SUPPLY_ISSUE. Không tạo MATERIAL_RETURN trong RequestWorkflow: CHECK request_type hiện không có loại này.

## Bằng chứng và ràng buộc

- `src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs`: CloseEndedAllocations gọi CloseAllocation(... automatic:true). CloseAllocation giải phóng reservation, hủy refill chưa xong, gọi PostStaffSupply RETURN, tăng Returned, ghi ledger và đóng allocation. Đây chính là điểm đang biến hết giờ thành ghi nhận hoàn kho. Manual End cũng gọi cùng logic; còn tự ReturnReusable khi automatic=false.
- `src/HotelOps.Api/Compact/Services/DocumentService.Supplies.cs`: PostStaffSupply tạo inventory_documents SUPPLY_RETURN, supply_stock_documents, inventory_document_lines, stock_movements và cập nhật batch; có liên kết đầy đủ allocation -> document -> line -> ledger balance. RETURN yêu cầu Reserved=0 và quantity=Remaining. Không cần SourceDocumentId giả để liên kết hoàn đầu ca.
- `scripts/database/compact-v2/p0-supplies.sql:67`: purpose RETURN bắt buộc request_work_id NULL. Không thể gắn trực tiếp RequestWorkId vào supply_stock_documents RETURN mà không đổi constraint.
- Cùng file dòng 70: UNIQUE allocation_id, warehouse_id cho purpose RETURN. Không hỗ trợ hoàn nhiều đợt cùng kho bằng phương án giữ nguyên schema.
- Cùng file dòng 135: allocation CLOSED không thể sửa lại. Dòng 164–166: stock movement SUPPLY_RETURN bị cấm khi allocation CLOSED, phải Reserved=0 và đúng toàn bộ số dư item. Vì vậy không được đóng allocation lúc hết giờ rồi tính chuyện hoàn vật lý sau.
- `src/HotelOps.Api/Compact/Entities/Supply.cs`, `Data/HotelOpsCompactDbContext.Supplies.cs`: bảng staff_supply_allocations, staff_supply_balances, supply_reservations, staff_supply_ledger, supply_stock_documents. Trạng thái allocation chỉ OPEN/SHORT/CLOSED (CHECK trong p0-supplies.sql).
- `src/HotelOps.Api/Compact/Services/DocumentService.Inventory.cs:20` và `DocumentService.cs:207`: generic RETURN chỉ derive từ ISSUE, không SUPPLY_ISSUE; còn cần độc lập người duyệt/người post. Không mở rộng generic route để né supply provenance.
- `scripts/database/compact-v2/p0-requests.sql:25`: request types gồm GENERAL_INTERNAL_REQUEST, CONSUMABLE_REFILL_REQUEST, WAREHOUSE_REPLENISHMENT_REQUEST và các loại room/remediation. Không có material return. RequestWorkflow có AllocationId/DocumentId và dòng có DocumentLineId nhưng chỉ là khả năng cấu trúc, không chứng minh đã có workflow hoàn trả.
- `src/HotelOps.Api/Services/Inventory/StockReturnRequestWorkflow.cs` thuộc hệ cũ HotelOpsDbContext/StockDocuments, không phải Compact HotelOpsCompactDbContext; không tái sử dụng trực tiếp cho allocation của Project 2.

## Quyền và route tối thiểu

- `scripts/database/compact-v2/p0-role-migration.sql:230,237`: STOREKEEPER có STOCK_RETURN_POST và STAFF_SUPPLY_VIEW phạm vi BRANCH; HK_STAFF có STAFF_SUPPLY_VIEW OWN dòng 197. Đây là cấu hình repository, chưa kiểm tra grants thật trên DB.
- `Compact/Controllers/SuppliesController.cs`: đã có GET api/v2/supplies/allocations, allocations/{id}/history và documents/{id}; chưa có confirm-return.
- Nếu người dùng chọn thủ kho xác nhận: đề xuất thêm POST api/v2/supplies/allocations/{id}/return với row version, operation key, xác nhận số lượng hiện có; RequireRolePermission STOREKEEPER + STOCK_RETURN_POST cùng branch. Kiểm tra ca làm của người xác nhận theo quy tắc ShiftCommandAccess hiện có; không bắt nhân viên sở hữu allocation phải còn ca WORKING. Dùng khóa Workday -> StaffSupplies thống nhất với expiry và end, tải lại số dư, chỉ post đúng số dư đã xác nhận, ghi actor thực tế, close sau post.
- Nếu người dùng chọn nhân viên khai đã trả: dùng ownership + quyền hiện có nhưng đây chỉ là tuyên bố của người giao; không tự gọi đó là thủ kho đã nhận. Nếu yêu cầu vẫn là chỉ ghi tăng tồn khi thủ kho xác nhận, cần một bước thủ kho riêng. Không bịa thêm quyền staff STOCK_RETURN_POST.
- Dễ nhất không cần lưu “yêu cầu”: màn kho liệt kê allocation còn số dư của ca ENDED, thủ kho xác nhận nhận đủ. Notification có thể là thông báo hệ thống; không cần tạo RequestWorkflowEvent giả actor người.
- Không post nếu kiểm đếm thiếu/hỏng/lệch số dư. Chính sách mất mát/hoàn từng phần chưa có trong supply return hiện tại; không ghi USE giả để ép khớp. Muốn hỗ trợ phải chốt nghiệp vụ và đánh giá lại schema.

## UI và ảnh hưởng

- `Compact/Services/WorkdayService.cs:42–56` đã có pendingReconciliations dựa trên ca ENDED + allocation chưa CLOSED. Có thể tận dụng read model, nhưng không dùng canEnd/EndBlocker hiện tại như quyền thủ kho: EndBlocker kiểm tra công việc đang mở của nhân viên và End chỉ owner ATTENDANCE_RECORD.
- `frontend/src/compact/workday.tsx:118,202` đang ghi tự hoàn vật tư khi kết thúc ca; cần đổi đúng hành vi đã chốt. `frontend/src/compact/requests.tsx` chỉ có refill/replenishment forms và actions hiện hành, chưa có supply-return form.
- `Compact/Services/ReusableInventoryService.cs:61–93`: storekeeper có STOCK_ISSUE_POST và ca hợp lệ có thể move STAFF_HOLDING -> READY; staff thường chỉ được thao tác vật tư gắn công việc CLEANING/REWORK IN_PROGRESS và status IN_USE/DIRTY/DAMAGED. Đây là precedent nhận thực tế cho reusable, không thay thế consumable ledger.
- `StaffSupplyService.Reusable.cs` ReturnReusable gộp theo người và chi nhánh, không theo allocation. Tránh gắn nó vào return consumable mới một cách tự động, vì có thể động đến vật tư của ca khác.
- `docs/ui/compact-ux.md` và Change Notes đang có quyết định tự hoàn khi End/hết giờ; steering mới của người dùng phải được chốt rồi cập nhật đúng phần sở hữu, không coi text hiện tại là quyền bỏ qua xác nhận vật lý.

## Gợi ý trình tự không đổi schema

1. Hết ca: kết thúc attendance, hủy refill còn mở và giải phóng hold thật; không ghi RETURN hay tăng kho. Allocation có số dư còn OPEN/SHORT; allocation không còn số dư có thể CLOSED.
2. Kho hiển thị danh sách chờ hoàn suy ra từ dữ liệu, gồm người/ca/vật tư/số lượng còn phải giao.
3. Người xác nhận được chốt thực hiện thao tác riêng; kiểm tra branch, version, key, số lượng, reserved=0. Transaction post SUPPLY_RETURN, tăng Returned, ledger actor thật, đóng allocation. Retry không được tạo thêm chứng từ.
4. Không gọi lại hàm đóng allocation cũ từ synchronization, nếu không màn hình/read sẽ âm thầm hoàn kho trước khi nhận.

## Kiểm chứng và câu hỏi còn mở

Chỉ đọc source, entities, mappings, SQL scripts; chỉ tạo báo cáo này. Không sửa code, không chạy API/DB, không build/test. Không có JavaScript thay đổi để chạy node --check. Hai lệnh rg ban đầu dùng wildcard Windows chưa được mở rộng đã lỗi; đã đọc đúng file và tìm bằng -g sau đó.

Chưa xác minh schema/grants đang cài trên DB hoặc việc cleanup lịch sử đã post tự hoàn. Chứng từ posted và supply ledger append-only: không tự sửa hoặc đảo hồi tố dữ liệu cũ.

Chờ người dùng chốt: ai xác nhận giao nhận; chỉ nhận đủ hay cho phép lệch/hoàn từng phần; cách xử lý allocation đã tự post hoàn trước thay đổi. Phương án chỉ nhận đủ bằng thủ kho là khả thi theo source hiện tại, chưa được thực thi.
STOP: User answered at09:35; NO physicalreceipt workflow. See context-261127-0935-accept-and-return.md. Supersedes thisscoutproposal. Deduct onACCEPT, autoreturnremaining atscheduledEND, allowongoingworkfinishlater. Physicalreturnagents please report STOPPED existingedits andfinish; parent will assign latesttask.
