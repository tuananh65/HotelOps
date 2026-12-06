# Phân ca và điều phối buồng phòng — nâng cấp FinalDB

## Nguồn và phạm vi

Chỉ dùng `FinalDB.sql` do người dùng cung cấp tại `F:/DO AN FILE/FinalDB.sql`, SHA-256 `0488C0C74E3E0456607252402DE54F2AB8EF8485B92995E5254C8CCDBED30AFA`, hoặc bản sao được kiểm chứng từ nguồn này. Không chạy lại các seed/migration V1/V2 trong tài liệu lịch sử.

Backend hiện hành là `src/HotelOps.Api/Compact`; frontend entrypoint dùng `frontend/src/compact`. Kết nối local vẫn nằm trong .NET User Secrets, không ghi tên máy hoặc thông tin đăng nhập vào cấu hình chung.

## SQL Database First

[Patch phân ca/điều phối](../../database/patches/20261206_housekeeping_dispatch.sql) bổ sung:

- `workday_assignments.first_floor_location_id`, `second_floor_location_id`: ID tầng thực tế phụ trách theo nhân viên/ca/ngày; hai FK đến `locations`.
- `work_assignments.workday_assignment_id`, `is_cross_floor_support`: ca được chọn khi giao việc và dấu giao hỗ trợ khác tầng; một FK đến lịch ca.
- Hai CHECK bảo vệ cặp tầng và provenance; ba trigger bảo vệ lịch sử mẫu ca, phạm vi tầng và provenance giao việc.

Các cột mới nullable để giữ nguyên lịch sử chưa có thông tin. Không backfill hoặc tự suy tầng từ mã phòng. Không thêm bảng, role, permission, trạng thái hoặc EF migration. Thời lượng 20/25/30 phút dùng hiệu `DueAt - PlannedStartAt`; lịch dự kiến không tự dời deadline cũ.

Schema nền vẫn là `HotelOpsCompactSchema=3.0.0`; marker bổ sung `HotelOpsHousekeepingDispatch=1.0.0`. Sau patch: 57 bảng,237 FK,119 CHECK,44 trigger. Startup SchemaGate yêu cầu marker và hợp đồng mới trước khi mở HTTP listener.

## Áp dụng

1. Xác nhận đúng môi trường và đúng nguồn FinalDB; dừng tiến trình ghi vào database mục tiêu trong cửa sổ bảo trì.
2. Tạo backup `COPY_ONLY, CHECKSUM`, chạy `RESTORE VERIFYONLY`, lưu đường dẫn và thông tin database. Rehearsal trên bản sao độc lập trước.
3. Chạy patch bằng SQLCMD với database được chỉ định tường minh. Ví dụ dưới đây dùng tên bản sao kiểm thử, không phải Production:

```powershell
sqlcmd -S localhost -E -C -d HotelOpsCompactDispatchTest202612062008 -v DatabaseName=HotelOpsCompactDispatchTest202612062008 -b -i database/patches/20261206_housekeeping_dispatch.sql
```

4. Kiểm tra catalog, FK/CHECK trusted, trigger enabled, `DBCC CHECKDB`, `DBCC CHECKCONSTRAINTS`; kiểm tra dữ liệu gốc trước/sau. Chạy lại patch phải thành công mà không thêm dữ liệu.
5. Build và chạy backend mới, kiểm tra `/health`, xác thực, API phân ca và điều phối. Không dùng binary cũ trong thư mục publish để kết luận bản mới đã chạy.

Không tự áp dụng lên Production. Rollback trong giai đoạn thử có thể bao patch trong transaction ngoài và rollback sau khi chạy. Sau khi đã vận hành, không xóa các cột mới để rollback: dừng ghi, đánh giá dữ liệu mới phát sinh và phục hồi backup cùng binary tương thích theo quyết định vận hành.

## Lịch cũ và lịch mới

Mẫu ca đã dùng giữ nguyên giờ. Lịch cũ thiếu cặp tầng vẫn được lưu và hiển thị là chưa xác định; không đủ điều kiện nhận giao phòng mới. Với lịch tương lai, tạo mẫu HK kế tiếp có giờ bắt đầu bằng giờ kết thúc mẫu trước trừ 60 phút, rồi phân cặp tầng cho từng nhân viên/ngày. Mẫu kế tiếp cũ không đáp ứng khoảng giao nhau không được dùng để tạo lịch HK mới. Một người vẫn không được phân hai ca trùng giờ.

Cặp tầng dùng thứ tự `FloorNumber` của FLOOR hoạt động trong cùng chi nhánh, ghép đôi liên tiếp và cho phép nhóm cuối một tầng. Thiếu/trùng số tầng phải sửa cấu trúc dữ liệu theo nghiệp vụ trước khi điều phối. Lịch đã ghi không đổi cặp tầng hồi tố; thay lịch tương lai bằng hủy/tạo lại theo quyền hiện hành.

Nguồn yêu cầu và tiến độ kiểm chứng: [kế hoạch](../../plans/261206-2008-housekeeping-dispatch/plan.md), [yêu cầu đầy đủ](../../plans/261206-2008-housekeeping-dispatch/requirements.md).
