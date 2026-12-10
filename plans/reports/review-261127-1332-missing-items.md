# Review backend báo thiếu đồ — 27/11/2026

Status: DONE_WITH_CONCERNS
Reviewed at: 2026-11-27 13:44 +07:00. Backend đang được chỉnh sửa đồng thời. WorkService.MissingItems.cs last write 13:39:38; StaffSupplyService.Reusable.cs 13:42:39; ShiftCommandFilter.cs 12:08:37. Kết luận chỉ áp dụng source đọc tại thời điểm này.

## Findings cần xử lý

1. **P1 — Đặt đồ tự động bỏ qua lượng đồ cũ đã được báo mất/hỏng.** `src/HotelOps.Api/Compact/Services/StaffSupplyService.Reusable.cs:28-34` lấy `Math.Min(room.Quantity,remaining)` rồi chuyển toàn bộ sang DIRTY; không trừ hoặc chặn discrepancy legacy. Luồng thủ công đã bảo vệ bằng `ReportedUnavailable` tại `ReusableInventoryService.cs:92,97,108-125`. Ví dụ IN_USE sổ sách=2, legacy MISSING=1 không CANCELLED (kể cả CLOSED), thực tế chỉ còn 1; acceptance mới vẫn ghi thu 2 DIRTY, đặt 2 sạch, rồi cuối ca có thể trả 2 vào kho. Đây là tạo hàng bẩn không có thật, đồng thời discrepancy cũ vẫn ghim trên bộ mới. Không thể coi legacy report đã CLOSED là đã sửa ledger vì source cố ý giữ reservation đó. Cần reject rõ khi gặp discrepancy legacy chưa reconcile, hoặc áp dụng cùng quy tắc lượng có thật và bảo toàn provenance; không tự suy diễn loss correction. Kiểm chứng với legacy MISSING còn OPEN/CLOSED và BROKEN chưa trả đủ trước acceptance.

2. **P1 — Duyệt mua tài sản tạo trạng thái không có đường kết thúc trong API hiện tại.** `WorkService.MissingItems.cs:70-78,95-98` sau approve-purchase chỉ thêm ASSET_PURCHASE_APPROVED, work vẫn IN_PROGRESS. Lần sau cả nhánh purchase (chỉ nhận REQUESTED) lẫn approve/reject (chỉ nhận REPORTED/REJECTED) đều từ chối. `WorkService.RoomIssueActions.cs:25-26` luôn dispatch báo missing asset vào nhánh này; generic action bị `WorkService.cs:313` chặn. `RoomService.cs:63-68` từ chối unblock khi còn room issue chưa CLOSED/CANCELLED. Vì vậy ngay cả đã mua/lắp ngoài hệ thống cũng không có đường xác minh và đóng block bằng các route hiện hữu. Contract cho phép chỉ tạo hàng chờ mua, không được giả đã nhận tài sản; không yêu cầu tự mở rộng sang purchase module, nhưng cần quyết định và hiện thực đường xử lý tiếp theo hợp lệ trước khi cho approve-purchase thành điểm cụt. Có thể coi đây là scope blocker nếu parent chỉ chấp thuận queue-only, cần báo rõ chứ không khẳng định room lifecycle hoàn tất.

3. **P1 — Báo thiếu theo lô thất bại khi nhân viên tiếp tục việc hợp lệ sau giờ ca.** `src/HotelOps.Api/Compact/Security/ShiftCommandFilter.cs:50-59` chỉ bind CleaningWorkId cho POST `/api/v2/work/room-issues` (RoomIssueCreateRequest), không có `/room-issues/batch` (RoomIssueBatchRequest). `CleaningContinuationAccess.cs:11-16` cũng không cho route batch tự đi qua. Do đó filter gọi ShiftCommandAccess.Require trước service và từ chối batch, dù same work/actor được phép báo đơn và hoàn thành. Cần bind batch cùng kiểm tra CanFinishExisting theo branch/work, không mở blanket exemption. Test cùng nhân viên/work sau ca: single và batch được phép; task khác chưa nhận/branch khác bị từ chối.

4. **P2 — Không trả capability để giám sát xử lý lại khi OM từ chối mua.** `WorkService.MissingItems.cs:78` chủ động cho approve/reject từ ASSET_PURCHASE_REJECTED, nhưng `WorkService.RoomIssues.cs:169` chỉ trả canVerifyMissingAsset cho ROOM_ISSUE_REPORTED. Consumer dựa flag mới sẽ không hiển thị hành động dù backend gửi thông báo về supervisor. Cần flag phản ánh nhánh được phép, và kiểm tra UI không dùng fallback generic không phù hợp.

## Bất biến được xác nhận bằng source

- Batch có một Atomic Serializable, supply lock trước request lock, kiểm tra room rowversion đầu batch, các dòng lỗi rollback cùng transaction. Audit parent lưu hash+result; retry cùng payload trả receipt trước stale rowversion; đổi payload bị chặn.
- New missing reusable chỉ reserve các REPLACEMENT gắn cleaning root; Trace giữ provenance khi toàn pool DIRTY trả kho và bỏ provenance khi chia pool không truy được hoặc đã giặt. Pending khóa các movement DIRTY và tự trả; verifier write-off đúng source, không trừ bộ sạch lần nữa.
- WRITE_OFF từ DIRTY kho vẫn post giảm warehouse ledger qua ReusableAccounting.Move; không dùng postWarehouse:false để giấu sai lệch.
- Verifier kiểm tra role, permission, branch, ca, độc lập với người báo/người phát hiện/người làm cleaning; OM purchase kiểm tra ASSET_MANAGE và branch. Không thấy mở generic room workflow cho OM.
- SAFETY giữ block sau close là hành vi hiện hữu, có đường RoomService unblock sau work terminal: không coi đó là lỗi permanent block của reusable.
- Không thấy thay DB schema trong các file mới rà soát. Chưa xác thực constraint DB đang triển khai.

## Kiểm chứng và giới hạn

Chỉ đọc source và diff; chỉ tạo báo cáo này, không sửa application/tests/config/Git. Build: Not Run (backend đang chỉnh đồng thời). Tests: Not Run; test ReusableIncidentTests hiện đọc được chưa cover full missing batch/Trace/API mới. API/DB: Not Run; không chạy live mutation và không đọc secret. node --check: N/A, không có JavaScript tạo/sửa trong nhiệm vụ review.

Cần parent chạy build/tests trên revision cuối và DB fixture có backup cho batch rollback/replay, write-off staff/kho, pending return/laundry, legacy discrepancy, independent verifier, same/different branch, continuation batch, OM rejection/reapproval và route kết thúc sau approve purchase.

Unresolved: hợp đồng kết thúc sau duyệt mua tài sản nếu scope chỉ là chuyển hàng chờ mua; các file có thể đã thay đổi sau mốc review.
