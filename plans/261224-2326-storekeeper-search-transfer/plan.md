# Tìm kiếm và chuyển kho của thủ kho

- [x] Kiểm tra hai kho, dữ liệu mã vật tư và điều kiện phê duyệt. Danh sách chỉ lấy kho thuộc chi nhánh hiện tại. Từ khóa ngắn khớp mã kỹ thuật và nhiều ô chưa chuẩn hóa d/đ.
- [x] Kiểm tra từ khóa có dấu, không dấu, mã đầy đủ, kết quả trước phân trang.
- [x] Hiện kho nhận liên chi nhánh, chỉ chuyển theo đề nghị đã duyệt đúng cặp kho còn lượng chuyển.
- [x] Kiểm tra SQL Server, trình duyệt, build và API.

## Kiểm chứng

- Build .NET Debug và Release thành công, 0 cảnh báo. Vite build thành công, cảnh báo về chú thích SignalR và kích thước gói ExcelJS. Git báo quy đổi LF sang CRLF khi ghi lại một số tệp.
- Bộ chuẩn .NET đạt 549, bỏ qua 275. Nhóm kiểm thử nhập kho, chuyển kho và truy vấn gồm 17 ca đạt khi bật SQL Server thử nghiệm. Frontend đạt 63/63 và kịch bản thao tác chứng từ Edge đạt. Hai ca tìm kiếm và chuyển kho chạy lại thành công sau rà soát.
- API local cổng 5081 trả trạng thái ok và HTTP 401 khi gọi danh sách kho nhận ẩn danh. Kiểm thử dịch vụ trên SQL Server xác nhận quyền chi nhánh, duyệt và lượng còn chuyển. Edge dùng phản hồi API mô phỏng. Dữ liệu local có hai kho hoạt động, chưa có đề nghị chuyển kho để chạy trọn luồng trên giao diện thật.
- Hai kiểm thử SQL mở rộng thất bại. `KeeperApprovalIssuesOnceAndUpdatesRequestAndEmployeeBalance` tìm bản ghi số dư ngay khi xuất ở dòng 69, trước khi nhân viên xác nhận nhận hàng. `RealPhotosGateBothOutcomesAndFailureRoutesThroughLeadToManager` giới hạn hai bộ dữ liệu cũ, một bộ thiếu cột phân tầng và bộ kia bị quy tắc ca buồng phòng chồng nhau 60 phút chặn.

## Tệp tạo hoặc cập nhật

- `docs/ui/compact-ux.md`
- `plans/261224-2326-storekeeper-search-transfer/plan.md`
- `frontend/src/compact/catalog.tsx`
- `frontend/src/compact/document-actions.css`
- `frontend/src/compact/inventory-document-form.tsx`
- `frontend/src/compact/inventory-documents.tsx`
- `frontend/src/compact/inventory-lifecycle.tsx`
- `frontend/src/compact/inventory-search.ts`
- `frontend/src/compact/receipt-lines.ts`
- `frontend/src/compact/receipt-material-checklist.tsx`
- `frontend/src/compact/requests.tsx`
- `frontend/src/compact/stock.tsx`
- `frontend/src/compact/stocktake-items.tsx`
- `frontend/src/compact/transfer-create-form.tsx`
- `frontend/src/compact/transfers.tsx`
- `frontend/tests/compact-hk15-materials.test.mjs`
- `src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs`
- `src/HotelOps.Api/Compact/Services/DocumentService.cs`
- `src/HotelOps.Api/Compact/Services/DocumentService.Transfers.cs`
- `src/HotelOps.Api/Compact/Services/DocumentService.StaffIssues.cs`
- `src/HotelOps.Api/Compact/Services/InventoryLifecycleService.cs`
- `src/HotelOps.Api/Compact/Services/InventorySearch.cs`
- `tests/HotelOps.Compact.Tests/Note2511TransferDatabaseTests.cs`
