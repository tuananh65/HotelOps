# Sửa P2 — đọc định mức lịch sử không có audit snapshot

Status: DONE

Đã sửa `src/HotelOps.Api/Compact/Services/StaffSupplyService.Assessment.cs` và tạo `tests/HotelOps.Compact.Tests/HistoricalRoomAssessmentDatabaseTests.cs`.

GET RoomAssessment giữ ưu tiên snapshot SUPPLIES_CONFIRMED và result SUPPLIES_CONSUMED_AT_COMPLETION hiện có. Khi thiếu snapshot, đọc reservation CONSUMED/USE trước AssessmentSources. Dùng HasValidHistoricalConsumption, kiểm tra quantity dương trên USE, snapshot quantity/capacity hợp lệ, custody branch và work room; các reservation cùng item phải nhất quán capacity/per-guest/unit. StandardQuantity lấy capacity × per-guest của reservation; RequiredQuantity là lượng USE thực tế, shortage 0 và Confirmed/ReadOnly/Historical đều true. Zero CONSUMED không có USE trả lượng 0. Không ghi ledger, audit, tồn kho hoặc gọi availability hiện tại trong nhánh lịch sử.

## Kiểm chứng thực chạy

- `dotnet build HotelOps.slnx --artifacts-path plans/reports/norm-history-build --verbosity quiet`: Passed, 0 warning, 0 error.
- `dotnet test HotelOps.slnx --artifacts-path plans/reports/norm-history-build --no-build --logger 'console;verbosity=quiet'`: Passed 218, Skipped 16, Failed 0. SQL tests mặc định opt-in không bật trong lượt toàn solution.
- `HOTELOPS_TASK_SUPPLY_TEST` trỏ duy nhất `HotelOpsCompactWorkdayTestNormSql20261127`; chạy test project cùng artifacts path, filter FullyQualifiedName~Historical: Passed 7, Skipped 0, Failed 0. Gồm fixture SQL mới, 5 helper tests và 1 historical shift unit test.
- Fixture SQL kiểm tra partial=1, zero=0, allocation CLOSED, capacity thay đổi/room type inactive, cấu hình không còn current, classification REUSABLE; xác nhận norm gốc và quantity ledger không đổi, không audit và không stock movement mới. Thiếu USE dương bị từ chối. Sai phòng/branch kiểm tra bằng pending WorkItem trong memory vì trigger SQL vốn cấm ghi reservation sai phòng/branch; branch guard gọi private helper, không bỏ qua authorization trong code sản phẩm.
- Fixture dùng transaction Serializable, application lock, savepoint tái tạo mỗi trường hợp và rollback toàn bộ; kiểm tra ledger count sau rollback. Không truy cập database chính, không sửa schema/entities, không start/stop server, không thao tác Git mutation.

## Những lỗi đã xử lý trong quá trình kiểm thử

Fixture ban đầu vi phạm enum classification, revision configuration immutable, thiếu assessed fields của partial/zero reservation và tái dùng savepoint sau rollback. Đã sửa theo schema: REUSABLE, IsCurrent=false, usable/assessed evidence và tạo lại savepoint. Ca cố ghi sai room bị trigger từ chối nên chuyển thành pending-work guard check. Bản cuối không còn lỗi hoặc warning.

## Giới hạn và tích hợp

Không chạy HTTP/browser. Kiểm thử gọi service thật với Access và SQL clone. Không sửa Completion.cs: vì completion hiện gọi RoomAssessment trước ghi audit, kết quả mới lấy nhánh CONSUMED và có RequiredQuantity bằng lượng đã dùng, Historical=true; audit completion cũ vẫn được ưu tiên nguyên trạng. Controller cần lưu ý cách UI diễn giải cờ Historical nếu muốn phân biệt chính sách cũ với mọi consumption đã ghi nhận.

Không chạy các SQL test cũ kỳ vọng tự trả kho cuối ca (ngoài phạm vi, chính sách đang thay đổi). Không xác nhận Git diff so với HEAD: workspace không cung cấp diff repository đáng tin cậy; lệnh diff hai path bị hiểu như so sánh no-index. Node --check chỉ smoke-check một comment từ stdin; không phải kiểm tra C#, không có JS module sửa trong task. C# đã được compiler kiểm chứng.

Câu hỏi còn mở: không có trong P2; quyết định trả vật tư do controller xử lý riêng.
