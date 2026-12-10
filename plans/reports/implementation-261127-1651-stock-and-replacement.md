# Kho, nhập hàng và thay thế tài sản

## Kết quả
- Kho chi nhánh khác dùng bảng toàn màn hình cùng các cột tồn kho hiện tại, có tìm kiếm, lọc, sắp xếp và phân trang. Chỉ xem và tạo yêu cầu điều chuyển; bỏ hai nút duyệt trên tồn kho.
- OM không cần ca. Nguyên nhân lỗi là bộ lọc HTTP lấy chi nhánh cấp của chứng từ để kiểm tra ca người đề nghị; đã chuyển sang chi nhánh nhận cho tạo/sửa/gửi, giữ chi nhánh cấp cho duyệt/từ chối. Quyền dịch vụ, chủ yêu cầu và điều kiện thủ kho không đổi.
- Nhập hàng lỗi vì ASSET bị đưa vào bộ hạch toán chỉ chấp nhận CONSUMABLE. Kiểm thử SQL tái hiện `CONSUMABLE_CLASSIFICATION_REQUIRED`; đã hỗ trợ sổ số lượng ASSET riêng, không tự tạo lô/hạn/số sê-ri. Nhập một phần, chống lặp và số lượng phê duyệt vẫn được kiểm tra.
- Theo yêu cầu bổ sung, nút Thay thế nằm trên dòng tài sản đã được duyệt. Xác nhận chuyển chính hồ sơ tài sản về Tốt, giữ vị trí và lịch sử, thông báo giám sát và tạo yêu cầu kiểm tra. Không chọn thêm tài sản khác; không tự đưa phòng về sẵn sàng.

## Tệp sửa/tạo
- Frontend: `frontend/src/compact/stock.tsx`, `cross-branch-stock.tsx`, `assets.tsx`, `asset-tree.tsx`, `asset-replacement.tsx`.
- Backend: `src/HotelOps.Api/Compact/Security/ShiftCommandFilter.cs`; `Services/DocumentService.Transfers.cs`, `StockBatchAccounting.cs`, `WorkService.ReplacementInstallation.cs`.
- Tests: `tests/HotelOps.Compact.Tests/ReplenishmentReceiptDatabaseTests.cs` (mới), `Note2511MaintenanceDatabaseTests.cs`; `frontend/tests/asset-replacement-flow.test.mjs`.
- Docs: `docs/ui/compact-ux.md`; kế hoạch `plans/261127-1651-cross-branch-stock/plan.md` và báo cáo này.

## Kiểm chứng
- Backend build Passed, 0 warnings/errors. Backend suite: 308 passed, 30 SQL-dependent skipped trong lượt không cấu hình DB.
- SQL có backup, trên clone và rollback: 6 passed; sau bổ sung kiểm tra HTTP shift filter, bài replenishment chạy lại passed. Kiểm tra OM không có ca ở kho nguồn vẫn tạo yêu cầu và thêm dòng qua filter, nhập ba nhóm hàng từng phần, gửi lại không cộng trùng, hoàn tất; thay tài sản tại chỗ thành GOOD và tạo một yêu cầu HK kiểm tra.
- Frontend build Passed; hai cảnh báo PURE annotation có sẵn của SignalR. 25 frontend tests liên quan Passed.
- Edge trên ứng dụng thật: bảng kho đủ cột, không có thao tác sửa kho khác hoặc hai liên kết duyệt, mở form điều chuyển, nút Thay thế trên dòng và popup không có bộ chọn tài sản. Có ảnh kiểm chứng tại `.artifacts/stock-1651/`.
- Không ghi nhận phiếu nhập 717 hoặc thay tài sản thật. Trạng thái thực tế vẫn chờ người dùng xác nhận. Các phiên đăng nhập thử đã thu hồi, file token đã xóa.
- API chạy tại 5081 (PID được lưu `.artifacts/stock-1651/api-process.json`), Vite hiện hữu 5173 được giữ để người dùng tiếp tục. Không commit/push/deploy, không sửa schema.
- Bộ frontend toàn dự án không chạy lại; chỉ chạy tập liên quan. Lượt trước có timeout ngoài phạm vi ở định tuyến tài khoản, không tuyên bố đã sửa các timeout đó.
