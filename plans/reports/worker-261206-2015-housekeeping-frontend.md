Status: DONE_WITH_CONCERNS

Đã triển khai giao diện Compact theo hợp đồng điều phối:

- Phân cặp tầng riêng từng nhân viên/ngày, dùng ID thực và hỗ trợ nhóm tầng cuối đơn; hiển thị phạm vi lịch sử, không sửa lại lịch cũ.
- Cấu hình ca buồng phòng kế tiếp qua previousShiftId, tự tính giờ bắt đầu trước giờ kết thúc ca trước 60 phút; mẫu đã có lịch sử giữ khóa giờ/bộ phận/vai trò.
- Bảng hàng chờ theo cặp tầng, nhân viên/ca hiện tại, dự báo và lý do; hỗ trợ ngoài tầng chỉ theo khả năng server và ngoài giao ca.
- Form chọn 20/25/30 phút trước ứng viên, hiển thị bận/rảnh và giờ dự kiến; đổi phòng/thời lượng bỏ lựa chọn cũ, dùng useQuery có AbortController. Gửi isCrossFloorSupport khi tạo/phân công lại. Nhận parentWorkId cho dọn lại từ board.
- Nhân viên có mục Đang thực hiện / Công việc tiếp theo và hàng chờ tầng chỉ đọc. Giữ tab và thao tác lịch sử.
- Bổ sung thông báo tiếng Việt, giờ bắt đầu dự kiến và dấu hỗ trợ ngoài tầng trong chi tiết phân công.

File sửa: frontend/src/compact/api.ts, cleaning-queue.tsx, work.tsx, workday-assignment.tsx, workday-scheduling.ts, workday-settings.tsx, workday.tsx, workday.css.

File tạo: frontend/src/compact/cleaning-dispatch.ts, cleaning-dispatch-fields.tsx, cleaning-dispatch-board.tsx, workday-floor-pairs.ts; frontend/tests/compact-housekeeping-dispatch.test.mjs, compact-workday-floor-pairs.test.mjs.

Kiểm chứng: TypeScript passed; production build passed (SignalR có hai cảnh báo PURE annotation); node --check passed cho module TS thuần và hai file test; git diff --check passed. 13/13 test passed trong hai file mới và compact-workflow.test.mjs. Hai test trình duyệt Edge chạy thực với component thật, useQuery/api thật và HTTP fixture cô lập; không phải kiểm thử database/API thật.

Không khởi chạy server. Browser test đã đóng. Không commit/push/deploy, không sửa backend/SQL. Cần controller thực hiện ghép API/database và kiểm thử toàn ứng dụng. Không còn câu hỏi nghiệp vụ.
