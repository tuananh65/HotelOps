# Yêu cầu nội bộ và báo thiếu đồ — đang kiểm chứng

## Kết quả giao diện

- Gộp lối vào yêu cầu vật tư thành tab trong Yêu cầu nội bộ, giữ URL cũ và phân quyền chứng từ.
- Đổi Tất cả / Đã gửi / Cần xử lý; giải thích người tạo khác trạng thái hoàn thành, nhận xử lý khác ghi xuất kho.
- Thông báo dùng Chi tiết; sửa đường mở đề xuất thay tài sản. Nút công việc hai hàng, báo sự cố cam, ảnh xanh dương, hoàn thành xanh; không bàn giao sau nhận.
- Form báo thiếu chọn nhiều dòng, chia vật tư thay thế và tài sản; integer quantities, tài sản một đơn vị, không mất form khi lỗi mạng. Bổ sung giao diện xác minh, OM duyệt và ghi nhận tài sản thực tế theo hợp đồng backend.

## Quyết định nghiệp vụ

Người dùng xác nhận giám sát xác minh trước khi giảm đồ cũ bị thiếu. Không trừ đồ sạch lần hai. Backend truy nguồn đồ cũ theo movement của công việc; không mượn số dư của ca hoặc phòng khác. Chứng từ cũ được giữ. Dữ liệu chưa có đồ vải IN_USE/REPLACEMENT không được tự phát sinh đồ bẩn giả để cho phép báo mất.

Tài sản thiếu sau xác minh chuyển hàng chờ OM mua bổ sung. Duyệt mua không phải nhận hàng. Bước ghi nhận tài sản đã đăng ký/bố trí thực tế và kiểm tra độc lập được bổ sung để tránh điểm cụt.

Parent bổ sung guard cấp ca kế tiếp khi DIRTY ca trước còn pending report. Worker bỏ qua riêng ca đó để việc xác minh và các nhân viên khác vẫn hoạt động; không làm toàn bộ đồng bộ ca rollback.

## Kiểm chứng đã thực hiện

- Frontend build Passed; hai cảnh báo PURE annotation hiện hữu của SignalR.
- `npm.cmd run test:compact:ci`: 23 Passed.
- Browser dữ liệu thật: HK Staff, HK Supervisor, Maintenance Supervisor, Storekeeper Passed; desktop và 390px, không tràn ngang; legacy fulfillment redirect; nhãn hàng đợi; nút hai hàng; không bàn giao đã nhận; chọn nhóm báo thiếu; thông báo Chi tiết. Không gửi nghiệp vụ từ browser.
- API đọc loại báo cáo và đồ phòng: 200. API backend mới chờ cập nhật runtime và kiểm chứng cuối.
- SQL service/provenance và backend build/tests do các sub-agent kiểm chứng; chờ báo cáo kết thúc để ghi số cuối cùng.
- Backup live COPY_ONLY/CHECKSUM và RESTORE VERIFYONLY Passed: `HotelOps-before-missing-items-20261127-1332.bak` trong thư mục backup SQL Server mặc định. Chỉ tạo phiên kiểm thử tạm trên live, không sửa công việc người dùng.

## Các file giao diện thuộc lượt này

`frontend/src/compact/app.tsx`, `requests.tsx`, `requests.css`, `insights.tsx`, `work.tsx`, `task-ux.css`, `room-issues.tsx`, `room-issue-report-form.tsx`, `room-issue-detail.css`, `use-domain-requests.ts`, `p0-error-messages.ts`. Backend và test inventory theo báo cáo backend/review-fix cùng mốc 1332.

## Lỗi gặp trong quá trình kiểm chứng

- JSX thiếu dấu đóng trong lần ghép form đầu: đã sửa, build Passed.
- Bộ chọn browser nhầm link Báo sự cố thành button và exact-label select: sửa harness theo DOM thực, 4 vai trò Passed.
- Query đọc SQL ban đầu dùng sai tên cột assignment: đọc EF mapping, sửa thành assignee_user_id/assignment_status, query Passed; không có mutation.
- Git read bị ownership check: dùng `git -c safe.directory=F:/Hotelops2` cho lệnh đọc, không sửa global Git config.
- CLI `ak` và `agent-browser` không có trong PATH. Áp dụng hướng dẫn skill đã đọc bằng công cụ native và Playwright của dự án; không báo đã chạy CLI. Journal sẽ lưu local, không publish.

## Kết quả tích hợp cuối

- `dotnet build HotelOps.slnx`: Passed, 0 warnings/errors. API đã chạy lại trên 5081, PID 42556; Vite 5173 PID 27456 được giữ nguyên.
- `dotnet test HotelOps.slnx --artifacts-path .artifacts/integrated-missing-items`: **306 Passed, 0 Failed, 9 Skipped**. Hai environment SQL TASK_SUPPLY_TEST/AUTO_SHIFT_TEST trỏ clone NormSql20261127; 9 test khác cần môi trường riêng chưa chạy. TRX: `.artifacts/integrated-missing-items/results/final.trx`.
- Regression mới chứng minh thiếu dòng reusable thứ hai không đổi position/quantity/movement hoặc tạo dấu placement; báo thiếu pending chặn bộ ca sau. Đã chuyển placement sau toàn bộ preflight tiêu hao và kiểm đủ toàn bộ reusable trước mutation. Guard dữ liệu cũ tính cả BROKEN đã đóng nhưng chưa thu đủ đồ hỏng.
- SQL workflows xác minh batch/replay, supervisor độc lập, không trừ sạch lần hai, trả DIRTY kho và ghi giảm đúng ledger, OM nhận tài sản → kiểm tra không đạt/giao lại/đạt, không mở phòng sớm. Báo cáo chi tiết: [backend](backend-261127-1332-missing-items.md), [SQL custody](test-261127-1332-missing-items.md), [asset closure](finish-asset-closure.md), [fixtures theo chính sách](regression-policy-fixtures.md).
- Browser runtime mới: **5/5 vai trò Passed**, gồm OM; kiểm tra API mới có danh sách tài sản thật, tab vật tư, deep link, nhãn hàng đợi, thông báo Chi tiết, hai hàng thao tác, mobile 390px. Chỉ đọc và mở biểu mẫu; không tạo nghiệp vụ trên live. Kết quả `.artifacts/request-merge-runtime/browser-results.json`.
- Backup live và clone đều COPY_ONLY/CHECKSUM + RESTORE VERIFYONLY Passed; không sửa schema/generated entities. Dữ liệu nghiệp vụ thử nghiệm chỉ ở clone và rollback.
- Frontend compact tests 23/23 Passed; build Passed với hai cảnh báo annotation PURE từ SignalR hiện hữu. Các chỉnh cuối chỉ bổ sung lỗi dễ hiểu, giữ nhóm báo hỏng cũ và căn checkbox ngang.
- Các test hoàn trả hiện kiểm kế toán/deadline trên fixture attendance đã ENDED; không coi đó là bằng chứng E2E cho toàn bộ kết thúc ca. Không thay đổi điều kiện kết thúc ca trong lượt này.

Không commit/push. Báo cáo này chỉ nhận các thay đổi đã nêu; working tree có nhiều thay đổi trước lượt này được giữ nguyên.

Kiểm tra kết thúc: build frontend cuối Passed; browser chạy lại 5/5 Passed sau căn checkbox; diff --check các file tích hợp Passed. Tất cả phiên đăng nhập kiểm thử đã được thu hồi, file token tạm đã xóa. Hai server trên là tiến trình được giữ để người dùng tiếp tục chạy dự án; không còn tiến trình kiểm thử của lượt này đang chờ.
