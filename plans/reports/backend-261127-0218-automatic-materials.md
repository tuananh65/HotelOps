# Backend automatic materials — 27/11/2026

Status: DONE_WITH_CONCERNS

## Đã triển khai
- Xóa GET/POST `/api/v2/supplies/room-assessments/{workId}` cùng service, DTO và rule kiểm đếm thủ công.
- Xóa writer `StaffSupplyService.Consume` tại completion và writer USE khi bàn giao theo số đã bổ sung thủ công.
- `Reserve` dùng đầy đủ định mức snapshot/capacity, không dùng assessment để giảm nhu cầu; giữ snapshot reservation khi chuyển người trước khi bắt đầu.
- Bỏ gọi `AllocateReusableForTask` từ Reserve để tránh tự xuất thêm kho lúc nhận/bắt đầu phòng. Initial kit/refill/return implementations không đổi.
- Kiểm tra tồn batch khả dụng kể cả reservation không đổi; loại đúng hold của chính task khỏi phép tính, không cộng hold sau khi clamp, nên batch hết hạn không được tính nhầm.
- `ConsumeAtStart` là writer USE duy nhất trong module, giữ transaction/application lock và batch accounting hiện hữu.
- Ca đã bắt đầu chưa có CONSUMED: giữ nguyên reservation nếu cùng người; báo `LEGACY_SUPPLY_RECONCILIATION_REQUIRED` nếu đổi người hoặc không có reservation; không settle, release hay giả lập USE.
- Không release reservation của task đã bắt đầu qua helper sửa classification, kể cả khi End gọi helper đó.

## File
- Sửa `src/HotelOps.Api/Compact/Services/StaffSupplyService.Reservations.cs`.
- Sửa `src/HotelOps.Api/Compact/Controllers/SuppliesController.cs`.
- Xóa `src/HotelOps.Api/Compact/Services/StaffSupplyService.Assessment.cs`.
- Xóa `src/HotelOps.Api/Compact/Services/RoomSupplyAssessmentRules.cs`.
- Xóa `src/HotelOps.Api/Compact/Contracts/RoomSupplyAssessmentContracts.cs`.

## API/method đã xóa để đồng bộ caller
- `StaffSupplyService.RoomAssessment`, `StaffSupplyService.AssessRoom`, internal `StaffSupplyService.Consume`.
- Private `AssessmentSnapshot`, `AssessmentWork`, record `MissingSupplyReport`.
- Controller `Assessment`, `Assess`; `RoomSupplyAssessmentRules.Validate`.
- DTO `RoomSupplyAssessmentLine`, `AssessRoomSupplyLine`, `AssessRoomSuppliesRequest`.

## Kiểm chứng
- `git diff --check`: Passed cho file sửa.
- Build: Failed. `dotnet build HotelOps.slnx -p:UseAppHost=false --no-restore` trả về duy nhất CS1061 tại WorkService.cs:425 do parent chưa thay caller `supplies.Consume` đã xóa; 0 warning, 1 error, 1m39s. Không có lỗi compile trong các file của worker. Tiến trình worker đã kết thúc. Parent cần build lại sau tích hợp.
- Test: Not Run bởi worker. Parent đang cập nhật và chạy suite tích hợp.
- Node syntax: không áp dụng cho source C#; không sửa JavaScript.
- Không thay dữ liệu/schema; chưa kiểm chứng SQL/API thực tế trong worker này.

## Phụ thuộc bàn giao
- Parent phải thay `WorkService` gọi `supplies.Consume` bằng validation hợp đồng START / completion và pending reconciliation; tại lần kiểm tra cuối caller cũ vẫn tồn tại.
- Parent sở hữu completion contract helper và tests. Agent incident đã bỏ dependency assessment; search source chỉ còn caller WorkService nêu trên.
- Legacy reservations cố ý giữ nên có thể tiếp tục chặn End Shift đến khi đối soát riêng; không được giả lập return/release để vượt qua.
- Không commit/push. Không còn build process thuộc worker.

