# Rà soát bổ sung controller, hợp đồng và bộ lọc Compact

Status: DONE_WITH_CONCERNS

## Phạm vi và phương pháp

Đã đọc plan.md, đối chiếu consolidated-coverage.csv và liệt kê file thực tế trong Compact/Controllers, Contracts, Infrastructure, Security cùng file .cs tại gốc Compact. Đọc đầy đủ và đánh giá ngữ nghĩa tất cả file chưa có READ_FULL/FULL_READ; đọc lại CompactHost.cs, ApiSupport.cs, Access.cs và OperationsControllers.cs để đối chiếu luồng. Danh sách chính xác và SHA-256 nằm trong contracts-final-coverage.csv. NOT_READ_THIS_PASS chỉ file đã được reviewer trước đọc đầy đủ, không phải khoảng trống mới. Không thay đổi mã nguồn, cấu hình hoặc dữ liệu.

## Kết luận

Không xác nhận thêm lỗi bảo mật hay sai ánh xạ controller/DTO trong phần bổ sung này. Kết luận chỉ áp dụng cho review tĩnh; không đồng nghĩa mọi endpoint đã được chạy hoặc mọi nhánh nghiệp vụ đã đúng. Không đánh giá lại tính phê duyệt nghiệp vụ của từng permission trong SRS/SDS.

## Bằng chứng đã kiểm tra

- CatalogController.cs:7-12 có ApiController/Authorize, chuyển resource, id, branchId và body sang CatalogService. InventoryDraftController.cs:8-15 dùng hai route riêng dưới documents; không trùng route tổng quát trong OperationsControllers.cs. InventoryLifecycleController.cs:6-13 và ReusableInventoryController.cs:6-15 phân biệt danh sách, hồ sơ, batch, vị trí và quyết định hủy; mọi action truyền CancellationToken.
- StaffIssuesController.cs:7-22 dùng literal staff-issues/documents và khóa chuỗi; route documents/{id:long} của controller chung không bắt các literal này. SuppliesController.cs:7-17 trả DTO cụ thể cho configuration/allocation/history/assessment và chuyển kiểm tra nghiệp vụ sang service.
- WorkspaceController.cs:18-35 kiểm tra quyền trước khi lấy options, lọc branch và trạng thái active cho departments/rooms/assets/warehouses/checklists. References và inventory items là danh mục dùng chung trong triển khai hiện tại. Query có AsNoTracking và CancellationToken; không kết luận rò rỉ dữ liệu chỉ vì options chứa danh mục dùng chung.
- Contracts/Common.cs:8-55 chứa request chung và ResourceDto. AdvisoryContracts.cs:4-6 kiểm tra branch, loại yêu cầu và khoảng ngày; PaperInspectionRequest.cs:5-9 giới hạn PASS/FAIL; BatchAdjustmentContracts.cs:4-5 giới hạn số dòng 1..200; ExecutionChecklistContracts.cs:3 kiểm tra ID dương; ReplacementContracts.cs:4-5 giới hạn lý do/kế hoạch. Đã đọc toàn bộ các DTO còn lại, gồm DTO kết quả attendance/insights/directory/supply và request room issue/workday/lifecycle.
- Thiếu annotation không tự chứng minh thiếu validation. Đối chiếu DocumentService.Draft.cs:9-33: kiểm tra rowversion, trạng thái chứng từ, độ dài header, danh sách 1..100 không trùng và item đang active. Đối chiếu có chọn đoạn InventoryLifecycleService.cs:19-29, SupplyConfigurationService.cs:25-37, ReusableInventoryService.cs:57-70: service kiểm tra enum, lượng, chủ thể, địa điểm và quyền. Những service chỉ đọc đoạn không được nâng thành full coverage.
- CatalogWriteRequest.Fields không mặc nhiên cho phép mass assignment: CatalogService.cs:16-28 định nghĩa allowlist resource/field; :61-85 kiểm tra quyền, loại JSON object, branch, rowversion, field được phép, nullability và độ dài. Chỉ đọc dòng 1-100 của service này.
- ShiftCommandAccess.cs:9-16 phân loại write nghiệp vụ bằng verb và tiền tố route, loại cấu hình request type; :18-24 xử lý ca qua nửa đêm theo timezone branch; :27-49 kiểm tra account, branch, ca đang làm, role, employment và permission của ca. Ngoại lệ OWNER/SYS_ADMIN/OPERATION_MANAGER bỏ điều kiện check-in, không tự cấp permission nghiệp vụ.
- ShiftCommandFilter.cs:18-19 đồng bộ trạng thái ca trước action đã xác thực; :25-43 lấy branch từ bản ghi sở hữu; :48-59 xử lý nhánh nguồn/đích của transfer request; :61-74 kiểm tra continuation. Access.cs:32-37 vẫn kiểm tra permission và ca bên trong đường service. Filter riêng lẻ không đủ để chứng minh quyền toàn workflow.
- CleaningContinuationAccess.cs:42-85 yêu cầu CLEANING_EXECUTE, HK_STAFF, assignment đã nhận, START event, bằng chứng vật tư, employment và ca từng bao phủ thời điểm bắt đầu; :97-106 có đường handover trước acceptance. Đây là ngoại lệ có điều kiện, không phải bỏ qua auth chung.
- Bootstrap.cs:10-29 lấy thông tin từ configuration, yêu cầu identity store trống, transaction Serializable, hash mật khẩu, chỉ cấp bốn quyền quản trị và ghi audit. PermissionCatalog.cs:2-6 chỉ là catalog, không cấp quyền vận hành. Không chạy bootstrap.
- ApiSupport.cs:30-34 loại PasswordHash/SecurityStamp/TokenHash/StorageKey/ProtectedToken/PasswordFingerprint khỏi ResourceDto; :35-45 kiểm tra rowversion 8 byte, lý do và operation key; :83-94 phân loại lỗi concurrency/SQL, trả mã lỗi và traceId thay vì exception nội bộ. ResourceDto vẫn phụ thuộc tên thuộc tính entity qua reflection: đây là đặc điểm hợp đồng hiện hành, không phải bằng chứng lộ bí mật đã xảy ra.
- CompactHost.cs:59-63 đăng ký authentication và global filter; :87-97 đặt error middleware/auth/authorization; :123-127 chỉ giữ controller namespace Compact. Root Compact chỉ có CompactHost.cs; file đã full read từ vòng trước và đã được đọc lại lần này.

## Giới hạn và kiểm chứng

Build: Not Run trong lượt này, theo phân công không chạy lại build đã hoàn tất của phiên chính. Test: Not Run. API/DB: không gọi endpoint, không mở kết nối SQL hay ghi dữ liệu. Không tái hiện runtime cho lỗi đầu vào, SQL translation, ca qua DST, casing route hoặc phân quyền nhiều vai trò. Không xác nhận API contract đã độc lập hoàn toàn với entity bởi phần lớn endpoint dùng object/ResourceDto.

Coverage mới đầy đủ cho nhóm được giao; các file đã full read trước và không đọc lại được ghi NOT_READ_THIS_PASS với nguồn cũ trong CSV. Service phụ chỉ được đối chiếu đoạn hoặc một file hỗ trợ, không đại diện cho audit toàn bộ service. Chỉ tạo hai file báo cáo được giao; không sửa consolidated coverage do thuộc quyền điều phối.

Câu hỏi chưa giải quyết: không có câu hỏi cản trở review tĩnh; xác nhận runtime vẫn thuộc kiểm chứng tích hợp của phiên chính.
