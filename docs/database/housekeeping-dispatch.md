# Phân ca và điều phối buồng phòng — nâng cấp FinalDB

## Cập nhật 26/12/2026 cho ca bảo trì

Sau bản vá ca 8 giờ ngày 19/12, thử trên bản sao độc lập. Sao lưu DB đích bằng `COPY_ONLY, CHECKSUM`, kiểm tra bằng `RESTORE VERIFYONLY` rồi chạy [bản vá cặp tầng bảo trì](../../database/patches/20261226_maintenance_floor_pairs.sql) bằng SQLCMD với `-b -d` và tên DB đích. Kiểm tra trigger `TR_workday_floor_scope` đang bật và có quy tắc `MAINTENANCE_STAFF`. Có thể chạy lại bản vá.

Trigger dùng hai cột tầng hiện có cho lịch bảo trì mới và kiểm tra trùng trong cùng ca, cùng ngày. Chu kỳ ca 8 giờ chỉ áp dụng cho buồng phòng. Lịch bảo trì cũ thiếu tầng vẫn dùng được, trưởng đội giao việc thủ công khi thiếu người phụ trách. Để tự giao theo tầng cho lịch chưa bắt đầu, hủy lịch đó rồi lập lại với cặp tầng tương ứng.

## Cập nhật 19/12/2026 cho DB đã có chu kỳ buồng phòng

Với bản FinalDB_1 đã có marker `HotelOpsHousekeepingCycle=1.0.0`, sao lưu bằng `COPY_ONLY, CHECKSUM`, kiểm tra `RESTORE VERIFYONLY`, rồi chạy riêng [bản vá ca 8 giờ](../../database/patches/20261219_housekeeping_eight_hour_shifts.sql) bằng SQLCMD với `-b -d` và tên DB đích. Thử trên bản sao trước khi cập nhật DB local. Các bước cài đặt bên dưới mô tả nền lịch sử có 44 trigger. Bản FinalDB_1 có 45 trigger nên dùng trực tiếp bản vá mới.

Bản vá cập nhật hai trigger `TR_workday_shift_definition` và `TR_workday_floor_scope`. Mỗi nhóm HK_STAFF đang dùng mẫu ca chuyển sang các khoảng phút (0,480), (480,960), (960,1440). Bản vá ưu tiên dùng lại mẫu đã có và ghi thay đổi vào audit. Nếu có lịch PLANNED hoặc WORKING của mẫu sắp ngừng từ hai ngày trước theo UTC trở đi, giao dịch dừng để kiểm tra. Giữ nguyên lịch trực và phân tầng cũ.

Đối chiếu ba mẫu mỗi nhóm, thời lượng 480 phút, số lịch trực và trạng thái trigger. Kiểm tra `DBCC CHECKDB`, `DBCC CHECKCONSTRAINTS` và `/health`. Chạy lại bản vá trên bản sao đã cập nhật phải trả `changed_templates = 0`. Xem [luồng nhận phòng và hỗ trợ](../ui/compact-ux.md).

## Nguồn và phạm vi của bản nâng cấp 06–07/12/2026

Chỉ dùng `FinalDB.sql` do người dùng cung cấp tại `F:/DO AN FILE/FinalDB.sql`, SHA-256 `0488C0C74E3E0456607252402DE54F2AB8EF8485B92995E5254C8CCDBED30AFA`, hoặc bản sao được kiểm chứng từ nguồn này. Không chạy lại các seed/migration V1/V2 trong tài liệu lịch sử.

Backend hiện hành là `src/HotelOps.Api/Compact`; frontend entrypoint dùng `frontend/src/compact`. Kết nối local vẫn nằm trong .NET User Secrets, không ghi tên máy hoặc thông tin đăng nhập vào cấu hình chung.

## SQL Database First

[Patch phân ca/điều phối](../../database/patches/20261206_housekeeping_dispatch.sql) bổ sung:

- `workday_assignments.first_floor_location_id`, `second_floor_location_id`: ID tầng thực tế phụ trách theo nhân viên/ca/ngày; hai FK đến `locations`.
- `work_assignments.workday_assignment_id`, `is_cross_floor_support`: ca được chọn khi giao việc và dấu giao hỗ trợ khác tầng; một FK đến lịch ca.
- Hai CHECK bảo vệ cặp tầng và provenance; ba trigger bảo vệ lịch sử mẫu ca, phạm vi tầng và provenance giao việc.

Các cột mới nullable để giữ nguyên lịch sử chưa có thông tin. Không backfill hoặc tự suy tầng từ mã phòng. Không thêm bảng, role, permission, trạng thái hoặc EF migration. Thời lượng 20/25/30 phút dùng hiệu `DueAt - PlannedStartAt`; lịch dự kiến không tự dời deadline cũ.

Schema nền vẫn là `HotelOpsCompactSchema=3.0.0`; marker bổ sung `HotelOpsHousekeepingDispatch=1.0.0`. [Delta ca qua đêm](../../database/patches/20261207_housekeeping_cycle.sql) bổ sung marker `HotelOpsHousekeepingCycle=1.0.0`, thay CHECK giờ và hai trigger, không thêm bảng/cột hoặc sửa dữ liệu nghiệp vụ. Sau hai patch: 57 bảng,237 FK,119 CHECK,44 trigger. Startup SchemaGate yêu cầu marker và CHECK mới trước khi mở HTTP listener.

`start_minute` nằm trong 0–1439; `end_minute` lớn hơn giờ bắt đầu và không quá 24 giờ kể từ bắt đầu. Mẫu HK mới dùng ba khoảng `(0,540)`, `(480,1020)`, `(960,1500)`. `work_date` luôn là ngày bắt đầu. Trigger chống trùng dùng khoảng thời gian tuyệt đối qua ngày/chi nhánh, giữ cặp tầng và lịch sử bất biến. Múi giờ SQL nhận tên Windows/UTC và 598 tên IANA/alias từ Unicode CLDR 48. Nguồn và license nằm trong `database/timezones/`; kiểm tra tái sinh offline bằng `node deployment/generate-cycle-timezones.mjs --check`. Tên chưa có trong snapshot hoặc Windows zone chưa cài trên máy SQL bị từ chối rõ ràng, không tự suy thành UTC.

## Áp dụng

1. Xác nhận đúng môi trường và đúng nguồn FinalDB; dừng tiến trình ghi vào database mục tiêu trong cửa sổ bảo trì.
2. Tạo backup `COPY_ONLY, CHECKSUM`, chạy `RESTORE VERIFYONLY`, lưu đường dẫn và thông tin database. Rehearsal trên bản sao độc lập trước.
3. Chạy patch bằng SQLCMD với database được chỉ định tường minh. Ví dụ dưới đây dùng tên bản sao kiểm thử, không phải Production:

```powershell
sqlcmd -S localhost -E -C -d HotelOpsCompactDispatchTest202612062008 -v DatabaseName=HotelOpsCompactDispatchTest202612062008 -b -i database/patches/20261206_housekeeping_dispatch.sql
sqlcmd -S localhost -E -C -d HotelOpsCompactDispatchTest202612062008 -v DatabaseName=HotelOpsCompactDispatchTest202612062008 -b -i database/patches/20261207_housekeeping_cycle.sql
```

4. Kiểm tra catalog, FK/CHECK trusted, trigger enabled, `DBCC CHECKDB`, `DBCC CHECKCONSTRAINTS`; kiểm tra dữ liệu gốc trước/sau. Chạy lại patch phải thành công mà không thêm dữ liệu.
5. Build và chạy backend mới, kiểm tra `/health`, xác thực, API phân ca và điều phối. Không dùng binary cũ trong thư mục publish để kết luận bản mới đã chạy.

Không chạy lại trực tiếp delta dispatch cũ sau khi đã có marker cycle vì định nghĩa trigger đã nâng cấp. `deployment/render-migration.mjs housekeeping <database>` nhận biết marker, bỏ qua delta dispatch đã đóng băng và xác minh delta cycle khi chạy lặp. Patch schema không tự đổi mẫu ca; cấu hình nguyên bộ bằng API/UI sau nâng cấp.

Không tự áp dụng lên Production. Rollback trong giai đoạn thử có thể bao patch trong transaction ngoài và rollback sau khi chạy. Sau khi đã vận hành, không xóa các cột mới để rollback: dừng ghi, đánh giá dữ liệu mới phát sinh và phục hồi backup cùng binary tương thích theo quyết định vận hành.

## Lịch cũ và lịch mới

Mẫu ca đã dùng giữ nguyên giờ. Lịch cũ thiếu cặp tầng vẫn được lưu và hiển thị là chưa xác định; không đủ điều kiện nhận giao phòng mới. Thiết lập cả ba mẫu HK trong một transaction, rồi phân cặp tầng cho từng nhân viên/ngày. Các mẫu cũ chỉ được ngừng dùng nếu mọi lịch PLANNED/WORKING đã hết khung giờ; các bản ghi lịch sử không đổi và vẫn có đường kết ca/xử lý công việc cũ. Một người không được phân hai ca trùng giờ, kể cả ca cuối ngày trước với ca đầu ngày sau.

Cặp tầng dùng thứ tự `FloorNumber` của FLOOR hoạt động trong cùng chi nhánh, ghép đôi liên tiếp và cho phép nhóm cuối một tầng. Thiếu/trùng số tầng phải sửa cấu trúc dữ liệu theo nghiệp vụ trước khi điều phối. Lịch đã ghi không đổi cặp tầng hồi tố; thay lịch tương lai bằng hủy/tạo lại theo quyền hiện hành.

Nguồn yêu cầu và tiến độ kiểm chứng: [kế hoạch](../../plans/261206-2008-housekeeping-dispatch/plan.md), [yêu cầu đầy đủ](../../plans/261206-2008-housekeeping-dispatch/requirements.md).
