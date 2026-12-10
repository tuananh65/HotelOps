# Bảo trì và lịch sử cấp vật tư — 27/11/2026

## Kết quả triển khai

- Trang Nhập / Xuất / Chuyển kho có danh sách vật tư đã cấp cho nhân viên, lấy từ sổ cấp phát thực tế và luân chuyển vật tư tái sử dụng. Lọc người nhận/vật tư/kho và ngày; phân trang; không tạo giao dịch xuất mới khi xem.
- Phân công bảo trì giới hạn đúng ca, chi nhánh, vai trò/bộ phận; ưu tiên người rảnh rồi số việc mở. API kiểm tra lại khi phân công.
- Chi tiết bảo trì có nhận việc, đề nghị bàn giao trước nhận việc và báo cáo ảnh. Chờ bàn giao chặn nhận/bắt đầu. Đã nhận không được đề nghị bàn giao.
- Thành công: ảnh và kết luận ghi trực tiếp, không duyệt hoàn thành qua trưởng đội. Không bỏ bước kiểm tra phòng độc lập.
- Không sửa được: ảnh và kết luận chuyển trưởng đội xác nhận thay mới, tiếp tục tới OM; không tự coi duyệt mua là đã lắp đặt.
- Bỏ giao diện/API phân tích sự cố và ghi nguyên nhân. Giữ lịch sử cũ.
- Review phát hiện sai tên sự kiện ảnh thất bại; đã đồng bộ `MAINTENANCE_UNREPAIRABLE` và thêm test render lịch sử.

## Tệp và báo cáo thành phần

- [Backend và danh sách tệp](backend-261127-1416-maintenance.md).
- [Frontend và danh sách tệp](frontend-261127-1416-maintenance.md).
- [Danh sách cấp vật tư](inventory-261127-1416-supply-list.md).
- [Rà soát độc lập](review-261127-1416-maintenance.md).
- Parent: `frontend/src/compact/room-issues.tsx`, `p0-error-messages.ts`, `cleaning-completion-report.tsx`, `frontend/tests/maintenance-photo-report.test.mjs`, `AdvisoryService.cs`, `AdvisoryContracts.cs`, `AdvisoryTests.cs`; bỏ `advisory-panel.tsx` và `IncidentAdviceText.cs`; cập nhật `docs/ui/compact-ux.md`.
- Các thay đổi có sẵn trong working tree được giữ nguyên; danh sách Git diff toàn repo gồm công việc của các lượt trước, không đại diện riêng lượt này.

## Kiểm chứng đã hoàn tất

- `dotnet build HotelOps.slnx`: Passed, 0 warnings / 0 errors.
- `npm.cmd run build`: Passed. Hai cảnh báo annotation PURE trong dependency SignalR; không có lỗi TypeScript/build.
- `node --test tests/maintenance-photo-report.test.mjs tests/compact-*.test.mjs`: 30 Passed, 0 Failed.
- Browser Edge thật: 6 vai trò Passed; API danh sách cấp có 60 dòng thực tế; tìm kiếm hoạt động; desktop/mobile kho không tràn ngang. API kỹ thuật viên chỉ trả 1 người đủ điều kiện tại thời điểm kiểm tra. Màn trưởng đội không còn hai phần bị loại bỏ; nhân viên đúng phân công có Nhận việc và Đề nghị bàn giao.
- Bài thử trình duyệt chỉ mở biểu mẫu, không nhận/gửi hoàn thành công việc thật. SQL nghiệp vụ được kiểm tra trên clone, tách khỏi thao tác của người dùng.
- Đã sao lưu database LocalDev bằng COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY trước khi tạo phiên kiểm chứng/khởi động lại API; thông tin tại `.artifacts/maintenance-runtime-1416/backup.json`.
- Đã thu hồi 6 phiên kiểm chứng và xóa tệp token. API PID40912 cổng5081; Vite PID27456 cổng5173 được giữ chạy theo yêu cầu.

## Kết quả kiểm thử cuối và giới hạn

- `dotnet test HotelOps.slnx --artifacts-path .artifacts/maintenance-integration-1416 --no-build` với hai biến cấu hình clone: **326 Passed, 7 Skipped, 0 Failed / 333**. TRX: `.artifacts/maintenance-runtime-1416/results/solution-final.trx`.
- [Năm kịch bản SQL bảo trì](test-261127-1416-maintenance.md): **5 Passed, 0 Failed, 0 Skipped**; rollback dữ liệu sau từng kịch bản.
- 7 test bị skip vì không cấu hình môi trường chuyên biệt: WorkerIntegration, MaintenanceWorker, WorkdayCandidate recovered role, AccountManagement, transfer và hai Note2511 attendance/receipt. Không coi những test này là Passed.
- Các thao tác đổi trạng thái được kiểm chứng bằng service thật + SQL clone; trình duyệt LocalDev chỉ đọc/mở biểu mẫu, không gửi kết quả giả cho công việc đang được người dùng thực hiện.
- Không đổi schema/entity/EF migration; không commit/push/deploy.
