# Phiếu vật tư của thủ kho

Phạm vi gồm duyệt phiếu đầu ca của nhân viên buồng phòng và tạo phiếu nhập kho tại chi nhánh. Giữ nguyên phân quyền, cấu trúc cơ sở dữ liệu và bước nhân viên kiểm đếm khi nhận.

1. Xác thực nguồn phiếu và kho. Cho phép bổ sung vật tư hợp lệ khi duyệt. Chờ lưu phiếu đã duyệt để cấp sau. Khi cấp một phần, chỉ ghi sổ số thực cấp và cho phép cấp tiếp phần thiếu.
2. Hiển thị sáu cột, người nhận, trạng thái và hàng thao tác trên màn hình thủ kho. Nhập kho thủ công hoặc từ Excel trong một giao dịch và một phiếu.
3. Kiểm tra quyền, tồn kho, gửi lại, lỗi giữa giao dịch, hiển thị trên điện thoại và nhập Excel. Chạy build, test, rà soát thay đổi và khởi động lại API local sau kiểm thử theo xác nhận của người dùng.

## Kết quả kiểm tra

- Build .NET và frontend đạt. Toàn bộ solution có 549 bài đạt, 275 bài bỏ qua theo điều kiện môi trường. Bộ kiểm thử tập trung có 12 bài đạt, 3 bài cần cơ sở dữ liệu riêng đã đạt trong lượt kiểm thử đồng thời trước đó.
- 61 bài kiểm thử frontend đạt. Kiểm thử Edge riêng xác nhận luồng lưu, ghi sổ và hủy phiếu nháp cũ từ danh sách. Trình duyệt dùng phản hồi API mô phỏng. Dịch vụ được kiểm thử trên SQL Server cô lập.
- Sau khi khởi động lại, API trả 200 cho kiểm tra sức khỏe và 401 cho hai yêu cầu POST chưa đăng nhập. Chưa thực hiện giao dịch qua HTTP bằng tài khoản thủ kho thật.

## Tệp tạo hoặc sửa

- [compact-ux.md](../../docs/ui/compact-ux.md)
- [package-lock.json](../../frontend/package-lock.json)
- [package.json](../../frontend/package.json)
- [documents.tsx](../../frontend/src/compact/documents.tsx)
- [initial-issue.css](../../frontend/src/compact/initial-issue.css)
- [initial-issue.tsx](../../frontend/src/compact/initial-issue.tsx)
- [inventory-document-form.tsx](../../frontend/src/compact/inventory-document-form.tsx)
- [inventory-documents.tsx](../../frontend/src/compact/inventory-documents.tsx)
- [material-request-inbox.ts](../../frontend/src/compact/material-request-inbox.ts)
- [receipt-create-form.tsx](../../frontend/src/compact/receipt-create-form.tsx)
- [receipt-excel.ts](../../frontend/src/compact/receipt-excel.ts)
- [receipt-lines.ts](../../frontend/src/compact/receipt-lines.ts)
- [receipt-material-checklist.tsx](../../frontend/src/compact/receipt-material-checklist.tsx)
- [receipt-material-picker.tsx](../../frontend/src/compact/receipt-material-picker.tsx)
- [receipt-materials.css](../../frontend/src/compact/receipt-materials.css)
- [compact-hk15-materials.test.mjs](../../frontend/tests/compact-hk15-materials.test.mjs)
- [receipt-form-browser.test.mjs](../../frontend/tests/receipt-form-browser.test.mjs)
- [receipt-import.test.mjs](../../frontend/tests/receipt-import.test.mjs)
- [storekeeper-document-ux.mjs](../../frontend/tests/storekeeper-document-ux.mjs)
- [plan.md](plan.md)
- [ReceiptContracts.cs](../../src/HotelOps.Api/Compact/Contracts/ReceiptContracts.cs)
- [SupplyContracts.cs](../../src/HotelOps.Api/Compact/Contracts/SupplyContracts.cs)
- [OperationsControllers.cs](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs)
- [DocumentService.InitialIssue.cs](../../src/HotelOps.Api/Compact/Services/DocumentService.InitialIssue.cs)
- [DocumentService.Inventory.cs](../../src/HotelOps.Api/Compact/Services/DocumentService.Inventory.cs)
- [DocumentService.LinenSupply.cs](../../src/HotelOps.Api/Compact/Services/DocumentService.LinenSupply.cs)
- [DocumentService.PersonalFulfillment.cs](../../src/HotelOps.Api/Compact/Services/DocumentService.PersonalFulfillment.cs)
- [DocumentService.Receipt.cs](../../src/HotelOps.Api/Compact/Services/DocumentService.Receipt.cs)
- [RequestWorkflowService.RefillOptions.cs](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs)
- [V3DirectReceiptTests.cs](../../tests/HotelOps.Compact.Tests/V3DirectReceiptTests.cs)
- [V3PersonalIssueTests.cs](../../tests/HotelOps.Compact.Tests/V3PersonalIssueTests.cs)
