# Báo cáo sửa bảo trì và thay tài sản

## Kết quả
- Ẩn mã công việc tự sinh và tên ảnh GUID khỏi nội dung hiển thị.
- Sửa kiểm tra quyền đọc: nhân viên có phân công đã hoàn thành vẫn xem được kết quả sửa chữa của mình. Không mở quyền đọc chung.
- OM duyệt thay mới không cần lý do; từ chối vẫn cần lý do. Sau duyệt chuyển tới Tài sản.
- OM chọn thiết bị và xác nhận đã thay thực tế; cập nhật vị trí, lưu lịch sử, thông báo giám sát và tạo yêu cầu kiểm tra lại. Không tự đưa phòng về sẵn sàng. Xác nhận lặp không tạo yêu cầu trùng.
- Giữ kết quả FAIL của lần sửa ban đầu, ghi lần thay thành công riêng. Không sửa schema hoặc xóa lịch sử.

## Tệp trong phạm vi
- Frontend: `frontend/src/compact/work.tsx`, `cleaning-completion-report.tsx`, `asset-replacement.tsx`, `assets.tsx`.
- Backend trong `src/HotelOps.Api/Compact/`: `Contracts/ReplacementContracts.cs`; `Services/RequestWorkflowVisibility.cs`, `RequestWorkflowService.cs`, `RequestWorkflowService.Domain.cs`, `WorkService.Replacement.cs`, `WorkService.ReplacementInstallation.cs` (mới), `WorkService.ReplacementFollowup.cs`, `WorkService.MaintenanceOutcome.cs`.
- Tests: `frontend/tests/asset-replacement-flow.test.mjs` (mới), `tests/HotelOps.Compact.Tests/MaintenanceExecutionDatabaseTests.cs`, `Note2511MaintenanceDatabaseTests.cs`.
- Tài liệu: `docs/ui/compact-ux.md`, kế hoạch `plans/261127-1614-maintenance-replacement/plan.md`, báo cáo này.

## Kiểm chứng
- `dotnet build HotelOps.slnx`: Passed, 0 warnings/errors.
- `dotnet test HotelOps.slnx --no-build`: 308 passed, 29 skipped vì chưa bật cấu hình SQL cho lượt toàn bộ.
- SQL trên DB clone, có backup đã xác minh và rollback dữ liệu test: 5 passed, 0 skipped. Kiểm tra đọc kết quả thất bại, duyệt không lý do, thay tài sản, thông báo đúng giám sát, tạo một yêu cầu kiểm tra, giữ trạng thái phòng và chống lặp.
- Frontend build: Passed; 2 cảnh báo PURE annotation có sẵn từ SignalR.
- Frontend liên quan: 25 passed (`asset-replacement-flow.test.mjs` và `compact-*.test.mjs`).
- `npm test` toàn dự án: chưa đạt; timeout ở `invalid route ID 0/-1 cannot GET or PATCH` thuộc kiểm thử định tuyến tài khoản. Đã dừng runner, không sửa module ngoài phạm vi. Không tuyên bố toàn bộ frontend tests đạt.
- Trình duyệt Edge trên ứng dụng thật: API đọc work và replacement trả 200, hiển thị kết quả thất bại không alert quyền, danh sách không GUID, OM mở được xác nhận thay tại Assets. Không thực hiện thay tài sản thật để kiểm thử.
- API đã chạy lại ở 5081 với cấu hình Development; Vite hiện hữu 5173 được giữ. Phiên đăng nhập kiểm thử đã thu hồi và file token đã xóa.
- Không commit/push/deploy. Các thay đổi có sẵn ngoài phạm vi được giữ nguyên.
