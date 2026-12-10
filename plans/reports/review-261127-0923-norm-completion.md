# Rà soát hoàn tất theo đầy đủ định mức

Status: DONE_WITH_CONCERNS

Phạm vi: StaffSupplyService.Completion/Assessment/Reservations, WorkService, RoomSupplyAssessmentContracts, SuppliesController, room-material-verification, cleaning-completion-report, các chỗ tích hợp trong work.tsx và TaskSupplyDatabaseTests. Không đánh giá quy trình trả vật tư cuối ca đang chờ quyết định.

## Phát hiện

### P1 — Giao lại việc có reservation cũ khiến người mới không thể hoàn tất

- `src/HotelOps.Api/Compact/Services/WorkService.cs:352` (nhánh assign), `:378` (handover-accept): thay assignment mà không giải phóng các reservation RESERVED. Tìm toàn bộ WorkService*.cs chỉ thấy `supplies.Release` ở nhánh cancel (:414).
- `src/HotelOps.Api/Compact/Services/StaffSupplyService.Completion.cs:27`: mọi RESERVED đều phải thuộc actor hiện tại; bước này diễn ra trước khi lựa chọn vật tư của người mới và trước bước release reservation (:74).
- Tình huống: việc CLEANING từ chính sách cũ còn RESERVED thuộc A; giám sát giao lại B đang có ca hợp lệ và đủ vật tư. B bắt đầu, tải ảnh hợp lệ, hoàn tất sẽ bị SUPPLY_CUSTODY_MISMATCH dù số dư của B đủ. Không có endpoint reconciliation/confirm để gỡ trong luồng mới.
- Sửa tối thiểu: trong thao tác giao lại/bàn giao đã được cho phép, giải phóng RESERVED của người cũ trong cùng transaction (giữ nguyên CONSUMED/USE), hoặc có bước chuyển tiếp tương đương an toàn trước khi kiểm tra custody hoàn tất. Bổ sung kiểm thử legacy RESERVED A → assign B → complete, assert chỉ B tiêu hao và hold A được giải phóng.
- Kết luận dựa trên đường gọi nguồn; chưa chạy tình huống SQL này.

### P2 — Lịch sử USE không có confirmation snapshot hiển thị thành nhu cầu mới

- `src/HotelOps.Api/Compact/Services/StaffSupplyService.Completion.cs:41`: HasValidHistoricalConsumption cho phép giữ nguyên các dòng CONSUMED/USE khớp nhau (kể cả quantity 0), không top-up, đúng quyết định người dùng.
- `src/HotelOps.Api/Compact/Services/StaffSupplyService.Assessment.cs:50-72`: RoomAssessment chỉ đọc snapshot SUPPLIES_CONFIRMED hoặc SUPPLIES_CONSUMED_AT_COMPLETION; thiếu cả hai thì bỏ qua cùng bằng chứng lịch sử, lấy allocation/cấu hình/capacity hiện tại và tính standard-consumed.
- Ví dụ hợp lệ được code completion chấp nhận: reservation CONSUMED=1, USE=1, không confirmation snapshot; cấu hình hiện tại yêu cầu 2. GET trả confirmed=false, required=1. UI báo còn cần dùng/thiếu và yêu cầu refill dù completion không tiêu hao thêm. Sau đổi cấu hình/phân loại, lịch sử có thể đổi số hoặc biến mất; room type inactive còn gây lỗi capacity thay vì đọc lịch sử.
- Sửa tối thiểu: trước AssessmentSources, dựng assessment lịch sử từ reservation snapshot và USE đã kiểm tra hợp lệ; confirmed/readOnly/historical=true, số đã ghi nhận lấy đúng ledger. Không cập nhật USE hoặc top-up. Kiểm thử partial/zero historical không audit, đổi capacity/config/classification, hết allocation.
- Kết luận dựa trên đường gọi nguồn và 5 unit tests xác nhận helper chấp nhận các trường hợp tương ứng.

## Các điểm đã đối chiếu

- WorkService vẫn gọi ValidateCleaningCompletionReport trước ghi tiêu hao. Helper kiểm tra trạng thái IN_PROGRESS, assignment, ảnh đúng execution/actor/branch, bản ghi upload và file lưu thực tế.
- Replay operation key kiểm tra EventType, Reason và tập attachment IDs trước trả kết quả cũ. Nhánh start/resume kiểm tra active timer trước tự accept.
- Chỉ CLEANING gọi ValidateForCompletion; REWORK không trừ bộ vật tư lần nữa.
- Atomic dùng cùng transaction Serializable; nested Run không tự commit. Khóa StaffSupplies bao bọc complete và các thao tác assignment liên quan.
- Định mức ca lấy PerGuestQuantity đã snapshot trên balance; định mức sau completion mới được lưu vào audit result, GET đọc lại snapshot. Capacity phải >0; SupplyMath.Required kiểm tra quantity phù hợp decimal.
- Kiểm tra khả dụng đi qua StockBatchAccounting.StaffAvailable, không lấy Remaining đơn thuần. TaskSupplyDatabaseTests có ca batch EXPIRED và injected audit failure; không thực thi SQL test trong lượt này.

## Kiểm chứng và giới hạn

- Đã chạy `dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --no-build --filter FullyQualifiedName~HistoricalSupplyEvidenceTests --verbosity quiet`: Passed 5, Failed 0, Skipped 0. Đây là binary hiện có (--no-build), không xác nhận một build mới của toàn bộ nguồn.
- Build: Not Run (review-only, không sửa C#). SQL/API/browser: Not Run trong lượt review. Kết quả API concurrent/6 phòng/refill/UI do controller cung cấp không được trình bày như kiểm chứng trực tiếp của reviewer.
- node --check: không áp dụng, không tạo/sửa module JavaScript; các file frontend trong phạm vi là TSX.
- Không thể đối chiếu HEAD vì git báo workspace không là repository; đọc metadata .git bị hook chặn. Vì vậy không khẳng định toàn bộ ~260 dòng khôi phục tương đương HEAD; chỉ xác nhận các guard nhìn thấy trong nguồn hiện tại.
- Không sửa mã, không chạy mutation SQL, không start/stop process. Chỉ tạo báo cáo này.

Câu hỏi còn mở: người xác nhận trả vật tư cuối ca do controller tiếp tục hỏi người dùng; không thuộc phát hiện/phạm vi đánh giá trên.
