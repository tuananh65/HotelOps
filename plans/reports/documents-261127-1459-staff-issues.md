# Cấp vật tư trong chứng từ kho

Hợp đồng: cùng lựa chọn loại chứng từ, tìm kiếm, bộ lọc ngày, bảng, phân trang và dialog; loại Cấp vật tư chỉ đọc. Nhóm sự kiện cấp thực tế theo DocumentLine → chứng từ nguồn; khi không có chứng từ dùng OperationKey nguồn, cùng người nhận và kho. Không tạo chứng từ/tồn kho/schema mới. Giữ endpoint lịch sử cũ.

## Hoàn tất triển khai

- Thêm lựa chọn `Cấp vật tư` (khóa trình bày `STAFF_ISSUE`, không thêm enum/schema) vào dropdown giao dịch kho. Dùng chung tìm kiếm, bộ lọc ngày/trạng thái, sắp xếp, bảng, phân trang và dialog. Loại này chỉ đọc, không có tạo/duyệt/ghi sổ.
- Xóa section và component lịch sử cấp riêng. Dialog thể hiện người nhận, kho xuất, tất cả dòng vật tư, số thực cấp, đơn vị, loại cấp và thời điểm.
- Nhóm theo `DocumentLineId → InventoryDocument` có `PostedAt`; nếu không có chứng từ thì nhóm theo `OperationKey` thực có. Khóa nhóm còn gồm ID người nhận và kho; không nhóm theo thời điểm hoặc tên hiển thị. Chứng từ có mã thật; sự kiện thiếu chứng từ hiển thị `Lần cấp <OperationKey>` để không bịa mã chứng từ.
- Loại trùng giữa ledger và HANDOVER, chỉ đọc lượng dương INITIAL/ADDITIONAL/HANDOVER, áp dụng branch và INVENTORY_VIEW. Tìm theo một mặt hàng không làm mất các dòng còn lại của nhóm.
- Giữ nguyên endpoint và chữ ký service lịch sử cũ. Bổ sung GET `api/v2/documents/staff-issues/documents` và GET `api/v2/documents/staff-issues/documents/{key}?branchId=...`. Key dạng `d<documentId>:<recipientId>:<warehouseId>` hoặc `o<operationKey>:<recipientId>:<warehouseId>`; detail kiểm tra quyền và scope lại.

## Tệp đã sửa/tạo trong phần được giao

- `frontend/src/compact/inventory-documents.tsx`
- `src/HotelOps.Api/Compact/Services/DocumentService.StaffIssues.cs`
- `src/HotelOps.Api/Compact/Controllers/StaffIssuesController.cs`
- `tests/HotelOps.Compact.Tests/StaffIssueDocumentQueryTests.cs`
- Báo cáo này.

Không sửa stock/nav/request, generated entity, mapping, quyền hoặc schema. Không commit/push/restart và không ghi DB. Giữ phần dirty có sẵn; báo cáo diff Git có thể không hiển thị việc xóa section lịch sử vì section đó là thay đổi chưa commit trước phiên này.

## Kiểm chứng

- Build: **Passed** — `dotnet build HotelOps.slnx --artifacts-path .artifacts/issues-1459 -p:NuGetAudit=false`, 0 warning, 0 error. Lần đầu dùng `--no-restore` thiếu assets ở output riêng; đã restore và build lại thành công.
- Tests: **Passed** — `dotnet test HotelOps.slnx --artifacts-path .artifacts/issues-1459 --no-restore --filter FullyQualifiedName~StaffIssueDocumentQueryTests`, 2/2. Kiểm tra EF Core dịch UNION ALL, GROUP BY, chống trùng, branch và posted predicate sang SQL Server mà không mở kết nối.
- TypeScript: **Passed** — `npm.cmd exec -- tsc -b --pretty false` trong frontend.
- Syntax: **Passed** — transpile module TSX bằng TypeScript rồi `node --check .artifacts/issues-1459/inventory-documents.mjs`.
- `git diff --check` các tệp thuộc phần này: **Passed**.
- Đã review route GET, dữ liệu response, phân trang theo nhóm, quyền chi nhánh, lỗi key (400), không tìm thấy (404) và không có đường ghi từ UI mới.
- Chưa chạy HTTP/browser trên ứng dụng đang chạy hoặc đọc DB thật; chưa xác minh kết quả dữ liệu runtime. Không chạy DB integration tests vì phần giao việc cấm ghi DB; test hiện có có dựng dữ liệu/transaction dù rollback.

## Điều phối

Parent cập nhật nhỏ docs/ui/compact-ux.md nếu cần trong phạm vi tài liệu do parent quản lý: lịch sử cấp xuất hiện trong loại Cấp vật tư tại bảng chứng từ chung. Không cần migration/deploy script. Không còn câu hỏi nghiệp vụ chưa giải quyết.
