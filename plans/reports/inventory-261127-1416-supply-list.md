# Danh sách cấp vật tư — 27/11/2026

Status: DONE_WITH_CONCERNS

## Đã triển khai

- `frontend/src/compact/inventory-documents.tsx`: thêm danh sách “Vật tư đã cấp cho nhân viên” tại #transactions, gồm ngày cấp, người nhận, vật tư, số lượng/đơn vị thực cấp, loại cấp, kho xuất. Tìm người nhận/vật tư/kho; lọc khoảng ngày; phân trang 25 dòng; làm mới và trạng thái lỗi/rỗng.
- `src/HotelOps.Api/Compact/Controllers/StaffIssuesController.cs`: GET `/api/v2/documents/staff-issues`, xác thực bắt buộc.
- `src/HotelOps.Api/Compact/Services/DocumentService.StaffIssues.cs`: truy vấn chỉ đọc, bắt buộc INVENTORY_VIEW theo branchId, không mở quyền OWN thành toàn chi nhánh. Đọc INITIAL/ADDITIONAL từ staff_supply_ledger và HANDOVER kho → nhân viên từ reusable_movements. Không đọc yêu cầu chưa cấp hoặc số dư hiện tại làm lịch sử. Loại sổ cấp có DocumentLineId đã ghi HANDOVER để tránh đếm hai nguồn cùng một lần cấp. Lọc và phân trang tại SQL.

Không sửa schema, mappings, phân quyền, bookkeeping, dữ liệu hoặc runtime. Không commit/push.

## Kiểm chứng

- `npm.cmd --prefix frontend run typecheck`: Passed.
- Transpile TSX bằng TypeScript rồi `node --check --input-type=module`: Passed.
- `dotnet build HotelOps.slnx --no-restore -v quiet`: Failed, lỗi ngoài phạm vi `WorkService.MaintenanceHandover.cs(46,77)` CS1503 CancellationToken → long?.
- `dotnet test HotelOps.slnx --no-restore -v quiet`: Failed trước khi chạy test, lỗi ngoài phạm vi `WorkService.Investigation.cs(9,45)` CS0246 IncidentInvestigationRequest.
- Backend đang được agent khác cập nhật đồng thời; không sửa các lỗi ngoài phạm vi.
- API/database và render browser: chưa chạy thực tế. Cần xác minh LINQ Concat SQL translation và kết quả thật sau khi backend tích hợp build được; chưa tuyên bố runtime đã đạt.

## Điểm tích hợp cần kiểm tra

Endpoint mới không cần đăng ký DI vì dùng DocumentService có sẵn. Phạm vi nhãn reusable hiện là “Vật tư tái sử dụng” (bao gồm đầu ca/bổ sung/bàn giao khác); không suy đoán loại cấp từ reason tự do. Báo cáo này thay thế trạng thái BLOCKED trước đó: exec hoạt động khi dùng require_escalated, không cần thay sandbox.
