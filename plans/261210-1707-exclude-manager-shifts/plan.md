# Không tạo/phân ca cho vai trò Quản lý vận hành

Status: Complete

## Outcome và phạm vi

Theo yêu cầu ngày 10/12/2026, bỏ OPERATION_MANAGER khỏi đối tượng được tạo/phân ca. Quản lý vận hành tiếp tục cấu hình và phân ca cho nhân viên. Không sửa quyền, schema, dữ liệu lịch sử hoặc các chỉnh sửa chưa commit từ trước; không commit/push/deploy.

## Phân công

- Backend worker: WorkdayService và kiểm thử .NET liên quan; lọc target role và chặn API bypass ở tạo ca/phân một hoặc nhiều người/ngày; giữ đường ngừng ca và lịch sử.
- Frontend worker: workday-settings.tsx, workday.tsx và kiểm thử giao diện; bỏ target role và thao tác phân mới cho mẫu OM cũ, giữ xem lịch sử và quản lý nhân viên.
- Controller: tài liệu, tích hợp, build/test, review độc lập và chạy lại runtime local để người dùng dùng bản mới.

## Acceptance

- Không có lựa chọn Quản lý vận hành trong đối tượng tạo/sửa ca.
- Không cho phân ca mới cho mẫu ca có role OPERATION_MANAGER, kể cả gọi API trực tiếp.
- Quyền SHIFT_MANAGE và luồng phân ca cho vai trò nhân viên khác không thay đổi.
- Lịch sử và đường hủy/ngừng ca đã có vẫn dùng được; không tự xóa hoặc sửa database.
- Build .NET, test .NET, build frontend và test giao diện liên quan được thực thi; báo mọi giới hạn kiểm chứng.
- Giữ nguyên sửa đổi ngày/phạm vi/cặp tầng và bỏ nút thiết lập ba ca từ yêu cầu trước.

## Rủi ro và rollback

Không mở rộng chính sách sang mọi tài khoản đa vai trò chỉ vì có thêm vai trò OM. Không thay auth infrastructure. Khi cần hoàn tác, chỉ hoàn tác diff của yêu cầu hiện tại; giữ toàn bộ thay đổi chưa commit đã có trước. Không tự thực hiện rollback dữ liệu vì lượt này không thay dữ liệu.

## Bằng chứng

Build và kiểm thử revision cuối đã hoàn tất; review độc lập không có lỗi chặn bàn giao. Xem [báo cáo tích hợp](../reports/integration-261210-1707-exclude-manager-shifts.md) để biết kết quả và giới hạn kiểm chứng SQL.
