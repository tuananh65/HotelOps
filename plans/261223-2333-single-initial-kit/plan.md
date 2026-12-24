# Một phiếu vật tư đầu ca

Phạm vi FE-09, tạo một phiếu theo định mức đã xác minh của ca, kể cả khi chỉ thiếu đồ vải. Giữ luồng bổ sung giữa ca, chứng từ cũ và quyền của từng vai trò.

- [x] Tạo một chứng từ, kiểm tra nguồn và hạn mức đồ vải, bảo vệ thao tác gửi lại.
- [x] Hiển thị một danh sách và một biên nhận đầu ca.
- [x] Kiểm tra tạo, duyệt, xuất, thực nhận trên dữ liệu thử nghiệm biệt lập, chạy build và kiểm thử giao diện.

## Kiểm chứng

Build Release và frontend đạt. Bộ backend mặc định có 539 bài đạt và 256 bài bỏ qua do điều kiện môi trường. Chạy riêng 8 bài tích hợp SQL có rollback, cả 8 đạt. Cả hai đường duyệt và xuất đều trả một phiếu yêu cầu, một phiếu xuất với 12 dòng. Sau khi nhận, cả 12 dòng đạt định mức và số còn thiếu bằng 0. Có 89 bài giao diện đạt. API Debug local đang giữ DLL cũ tại thời điểm kiểm thử. Vite cảnh báo về chú thích trong SignalR. Kiểm thử SQL gọi trực tiếp dịch vụ, chưa chạy xuyên suốt qua HTTP.

## Tệp liên quan

- `src/HotelOps.Api/Compact/Services/` — `RequestWorkflowService.RefillOptions.cs`, `DocumentService.LinenSupply.cs`, `DocumentService.Inventory.cs`
- `frontend/src/compact/personal-material-request.tsx`
- `tests/HotelOps.Compact.Tests/` — `V3PersonalMaterialTests.cs`, `V3PersonalIssueTests.cs`, `V3RoundAANormFixture.cs`, `V3RoundABIntegrationTests.cs`
- `frontend/tests/` — `compact-hk15-materials.test.mjs`, `compact-operations-ui.test.mjs`, `round-ab-browser.mjs`
- `docs/ui/compact-ux.md` và `plans/261223-2333-single-initial-kit/plan.md`
