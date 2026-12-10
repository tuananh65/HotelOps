# Kho, chứng từ cấp vật tư và cấu hình yêu cầu

## Kết quả

Ba mặt hàng Xà phòng (211), Găng tay (215), Dung dịch vệ sinh (216) có tồn sổ 100 mỗi kho nhưng chưa phân loại, chính sách hạn UNKNOWN và không có lô. Khả dụng 0 phản ánh đúng dữ liệu. Theo quyết định tiếp theo của người dùng, đã tạm ngừng cả ba bằng `is_active=0`, có audit và transaction; không xóa chứng từ hoặc ghi thêm nhập/xuất. Tổng tồn mỗi mặt hàng trên hai kho vẫn 200. Backup COPY_ONLY/CHECKSUM đã RESTORE VERIFYONLY trước cập nhật; bằng chứng tại `.artifacts/stock-requests-runtime-1459/backup.json` và `deactivation-results.json`.

**Cấp vật tư** nằm trong loại chứng từ của bảng Nhập/Xuất/Chuyển kho, dùng chung tìm kiếm, lọc và phân trang. Kiểm tra HTTP thực: 60 dòng lịch sử giữ đủ trong 14 nhóm, có chi tiết số thực cấp. Nhóm theo chứng từ/operation nguồn, người nhận và kho. Một yêu cầu có nhiều chứng từ xuất vẫn có nhiều nhóm, không gộp giả mã chứng từ.

Thủ kho không còn menu Danh mục vật tư và không mở được bằng URL trực tiếp. Danh mục dùng cho bộ chọn nghiệp vụ vẫn có; OM giữ quyền quản lý hiện hữu.

OM cấu hình tại **Cấu hình → Yêu cầu nội bộ**: vai trò và bộ phận gửi, nơi nhận theo vai trò hoặc bộ phận/người cụ thể, hướng dẫn và mô tả bắt buộc. Form tạo phân biệt yêu cầu thông thường với bổ sung vật tư, nêu tuyến xử lý và trường cần nhập. Các luồng vật tư chuyên biệt giữ quy tắc riêng. Cấu hình lưu trong JSON hiện có, không đổi schema hoặc quyền.

## Tệp chính

- Giao diện: `app.tsx`, `stock.tsx`, `inventory-documents.tsx`, `requests.tsx`, `internal-settings.tsx`, `internal-settings.css`, `request-recipient-fields.tsx`, `work.tsx`, `api.ts` trong `frontend/src/compact/`.
- Backend: `InsightService.Inventory.cs`, `DocumentService.StaffIssues.cs`, `WorkService.InternalRequestConfig.cs`, `StaffIssuesController.cs`, `InternalRequestTypeRequest.cs` trong `src/HotelOps.Api/Compact/`.
- Tests: `StaffIssueDocumentQueryTests.cs`, `InternalRequestConfigurationDatabaseTests.cs`, `frontend/tests/compact-request-config.test.mjs`.
- Tài liệu: `docs/ui/compact-ux.md`, kế hoạch và báo cáo phần việc trong `plans/`.

## Kiểm chứng

- Build backend: Passed, 0 warning/error. Build frontend: Passed; hai cảnh báo annotation PURE của dependency SignalR đã có từ trước.
- Frontend: 33 tests Passed; test cấu hình chạy lại Passed sau nối required vào mô tả.
- Backend toàn bộ với các biến môi trường clone phù hợp: **330 Passed, 7 Skipped, 0 Failed / 337**. Bảy test bỏ qua cần fixture riêng cho worker/maintenance worker, khôi phục quyền phân ca, account management, transfer, attendance và receipt. Kết quả: `.artifacts/stock-requests-runtime-1459/tests/solution-final.trx`.
- SQL cấu hình: Passed trên clone đã sao lưu, transaction rollback. Xác nhận lưu cấu hình, loại bị ẩn khi sai bộ phận, chặn gửi sai bộ phận/nơi nhận/thiếu mô tả, cho phép yêu cầu hợp lệ. Hai lần đầu fixture bị lỗi accessor đăng nhập và chọn tài khoản không hoạt động; đã sửa fixture, không sửa/hạ quyền sản phẩm.
- Browser/HTTP thực: Passed cho thủ kho và OM; đã xem ảnh màn tồn, chứng từ và cấu hình. Không gửi giao dịch nghiệp vụ giả vào database đang dùng. Phiên tạm đã thu hồi.
- Review độc lập không phát hiện lỗi bảo mật hoặc mất dòng trong phạm vi đã đọc. Required động trên mô tả đã bổ sung sau review.
- API chạy lại cổng 5081, PID 16508; Vite giữ cổng 5173, PID 27456. Không tạo tiến trình trùng, commit hoặc push.

## Giới hạn

Chưa ghi cấu hình loại yêu cầu mới vào database người dùng vì chưa có danh sách loại và định tuyến cụ thể do OM chọn; chức năng lưu đã kiểm chứng trên clone. Ba vật tư đang tạm ngừng, chưa được đối soát để mở cấp lại. Khôi phục sau này cần xác nhận phân loại và lô thực tế.
