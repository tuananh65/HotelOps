# Chu kỳ ba ca buồng phòng

Ngày 07/12/2026. Trạng thái: hoàn tất và đã xác minh trên Development.

## Kết quả và phạm vi

- Ba ca 00:00–09:00, 08:00–17:00, 16:00–01:00 hôm sau; ba giao ca đúng 60 phút, phủ 24 giờ.
- WorkDate là ngày bắt đầu; EndMinute cuối bằng 1500. Giữ quy ước giờ công theo ngày bắt đầu và cảnh báo 8h/ngày, 40h/tuần.
- Cấu hình nguyên bộ, phân ca, quyền nhận việc và điều phối hoạt động qua nửa đêm; chống trùng nhân viên ở hai ngày liền nhau.
- Chỉ FinalDB-derived Development/test. Giữ nguyên lịch sử, không tự phân nhân viên, không sửa quyền/role khác, không push/deploy Production.
- Ca cũ đã hết khung giờ có thể được ngừng dùng trong thao tác chuyển bộ; không đóng/hủy/chuyển các assignment WORKING cũ. Ca còn trong giờ hoặc tương lai chặn chuyển.

## Bằng chứng ban đầu

Development có 8 mẫu HK active tại hai chi nhánh, 5 assignment lịch sử (3 WORKING, 2 CANCELLED) ngày 29–30/11. CHECK chặn kết thúc sau 1440; trigger và query trùng lịch chỉ so cùng ngày. Không sửa generated entities.

## Phân công

- Scheduling worker: WorkdayService partials, DTO/controller, tests phân ca.
- Runtime worker: WorkService cleaning/dispatch, tests điều phối.
- Frontend worker: Compact workday/config/time picker, tests giao diện.
- Controller: SQL delta, renderer/SchemaGate, backup/rehearsal/apply, tích hợp và tài liệu.

## Tiến độ / điều kiện nghiệm thu

- [x] Ba scout đọc code, catalog và UI; báo cáo trong plans/reports/scout-261207-1309-cycle-*.md.
- [x] Source + schema triển khai đầy đủ, lưu cả bộ nguyên tử, giữ lịch sử.
- [x] Backup mới + rehearsal trên clone FinalDB; patch lặp an toàn, CHECK/FK trusted, DBCC.
- [x] Tests midnight/year/week, cycle, conflict, runtime; build solution + frontend.
- [x] Independent review và sửa findings có bằng chứng.
- [x] Development có đúng 3 mẫu HK mỗi scope; API/UI xác minh và runtime chạy lại.
- [x] Summary/tài liệu/journal, công bố giới hạn staffing thực tế.

## Rủi ro và khôi phục

Backup COPY_ONLY/CHECKSUM/VERIFYONLY trước thay DB; dừng runtime thuộc phiên này khi đổi schema. Patch transaction rollback khi lỗi; không reset dữ liệu. Không thay giờ mẫu đã dùng. Nếu cần khôi phục sau khi vận hành, đánh giá các dữ liệu mới trước khi restore; không tự xóa schema/history.

## Bàn giao

Xem [tổng kết và bằng chứng](../reports/summary-261207-1309-housekeeping-cycle.md). Giới hạn: chưa phân nhân viên thực tế; 96 SQL tests tùy chọn chưa chạy; live HTTP chỉ kiểm tra health/auth/proxy, nghiệp vụ xác minh qua service + SQL và frontend fixture.
