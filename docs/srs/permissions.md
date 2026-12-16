# 9. Ma trận Role × chức năng

[Mục lục SRS](../SRS_HotelOps.md).

## 9.1 Cơ sở và ký hiệu

Ma trận mô tả **đường quyền được code/seed hỗ trợ**, không phải bản chụp quyền đang gán trên DB. Nguồn nền: [P0 target grants](../../scripts/database/compact-v2/p0-role-migration.sql), [renderer bổ sung MAINTENANCE_STAFF/MAINTENANCE_ASSIGN](../../deployment/render-migration.mjs), [v2 checklist grants](../../scripts/database/compact-v2/v2-checklist-permissions.sql), sau đó đối chiếu [Access](../../src/HotelOps.Api/Compact/Security/Access.cs) và service của từng FR. P0 từng chuyển MAINTENANCE_STAFF sang HK_STAFF; không dùng riêng script đó để kết luận nhân viên bảo trì đã bị loại khỏi snapshot này.

- **Đ**: có đường thao tác được seed/grant và service hỗ trợ, vẫn cần membership, scope, trạng thái, version, ownership và ca.
- **R**: đường đọc/giám sát; không suy quyền ghi từ quyền đọc.
- **C**: có điều kiện bổ sung hoặc phụ thuộc loại/ngữ cảnh/grant; phải xem cột ràng buộc và FR.
- **X**: có guard từ chối cụ thể cho role/thao tác này, kể cả còn grant cũ.
- **—**: chưa có đường quyền mặc định được các nguồn trên chứng minh; không có nghĩa role vĩnh viễn không thể được cấu hình thêm grant.

SA = SYS_ADMIN; OW = OWNER; OM = OPERATION_MANAGER; HS = HOUSEKEEPING_SUPERVISOR; HK = HK_STAFF; MS = MAINTENANCE_SUPERVISOR; MT = MAINTENANCE_STAFF; RC = RECEPTION; SK = STOREKEEPER. Các ô mô tả người có role tương ứng, không giả định một người có mọi role. Khi có nhiều role, hard deny vẫn có thể thắng grant từ role khác.

## 9.2 Ma trận chức năng

| Chức năng / FR | SA | OW | OM | HS | HK | MS | MT | RC | SK | Ràng buộc quyết định |
|---|---|---|---|---|---|---|---|---|---|---|
| Phiên/hồ sơ/mật khẩu bản thân — AUTH-001/002 | Đ | Đ | Đ | Đ | Đ | Đ | Đ | Đ | Đ | Session/account active; anonymous chỉ login/setup/forgot. |
| Account create/update/status/reset — AUTH-003 | Đ | — | — | — | — | — | — | — | — | USER_MANAGE toàn cục; chống khóa admin cuối; reset có xác thực lại. |
| User list/detail — AUTH-003 | R | — | C | — | — | — | — | — | — | OM có seed USER_VIEW BRANCH nhưng UserService.List/AccountManagement.Detail yêu cầu quyền với branch null; không khẳng định list account mở cho OM. Personnel là endpoint khác. |
| Membership/role/grant — AUTH-004 | Đ | — | — | — | — | — | — | — | — | USER_MANAGE/ROLE_MANAGE; SYS_ADMIN grants immutable qua API cấu hình role. |
| Invitation quản trị — AUTH-005 | Đ | — | — | — | — | — | — | — | — | USER_VIEW/USER_MANAGE; người nhận setup/forgot anonymous với token/quy tắc riêng. |
| Ghi cấu trúc khách sạn — CAT-001 | Đ | — | — | — | — | — | — | — | — | MASTER_DATA_MANAGE; đọc catalog có ROOM_VIEW hoặc quyền ghi theo spec. |
| Hàng/kho/policy catalog — CAT-002 | C | R | R | — | — | — | — | — | Đ | ITEM_MASTER_MANAGE cho ghi; quyền cấu trúc không tự bao gồm quyền item. |
| Reference/role catalog — CAT-002 | Đ | C | C | C | C | C | C | C | C | Write theo resource; permissions chỉ update active, không create. Read reference qua ROOM_VIEW/MASTER_DATA_MANAGE nên không phải mọi actor đọc được. |
| Workspace options — CAT-003 | C | C | C | C | C | C | C | C | C | Options lọc theo quyền; không phải bypass quyền branch. |
| Danh sách/lịch sử phòng — ROOM-001 | C | R | R | X | R | R | — | R | — | Access loại ROOM_VIEW từ role HS; HS dùng queue/workspace HK, không dùng grant ROOM_VIEW của HS để mở rooms. |
| Giữ/nhận/trả/chuyển phòng — ROOM-002 | — | — | — | — | — | — | — | Đ | — | Bắt buộc RECEPTION + grant của role đó + ca đang hoạt động. |
| Block/unblock phòng — ROOM-003 | — | — | Đ | — | — | — | — | — | — | ROOM_BLOCK_MANAGE, lý do và điều kiện nguồn work. |
| Phân công dọn phòng — HK-001 | — | R | R | Đ | R | — | — | — | — | CLEANING_ASSIGN cho ghi; HK đọc công việc theo visibility/ownership. |
| Thực hiện dọn/làm lại — HK-002 | — | X | — | — | Đ | — | — | — | — | CLEANING_EXECUTE + current assignee/ca; ảnh completion bắt buộc. |
| Kiểm tra/defect — HK-003, WORK-002 | — | R | R | Đ | C | C | C | — | — | INSPECTION_PERFORM/DEFECT_RESOLVE cho kết luận; HK/MS/MT chỉ phần checklist của việc được giao nếu cho phép. |
| Generic work/OPERATIONAL — WORK-001 | C | R | X | C | C | C | C | C | C | X của OM ở đây là mutation INCIDENT/IR/OPERATIONAL; đọc và các ngoại lệ domain xem hàng riêng. Worker không sinh OPERATIONAL. |
| Evidence — WORK-003 | C | R | C | C | C | C | C | C | C | Theo owner work/document/asset và quyền action; OW chỉ đọc dữ liệu có quyền. |
| Tạo báo vấn đề phòng — INC-001 | — | X | X | C | C | — | — | Đ | — | HS/HK cần execution context hợp lệ; RC cần ca. Đồ phải thuộc phòng. |
| Duyệt/kiểm khắc phục — INC-002/003 | — | R | R | Đ | C | C | C | — | C | HS duyệt/inspection; MS giao sửa; MT báo kết quả; SK vật tư. Không thay thế vai trò lẫn nhau. |
| Cấu hình loại báo phòng / recovery — INC-004 | — | X | Đ | C | — | — | — | — | — | OM chỉ cấu hình; recovery cần HS + ca và legacy OPEN chưa route/assign. |
| Thực hiện bảo trì — MT-001 | — | R | R | C | — | Đ | Đ | — | — | Role bảo trì bắt buộc; MS/MT khác quyền giao/review và current assignee. HS chỉ kiểm kết quả phòng. |
| Thay tài sản — MT-002 | — | R | Đ | C | — | Đ | C | — | — | MS đề xuất/xác nhận; OM duyệt/install theo nhánh; execute cũ có assignee guard; HS kiểm phòng sau thay. |
| Asset đọc/di chuyển/condition/retire — AST-001 | C | R | Đ | — | — | R | R | — | — | ASSET_VIEW/MANAGE/TRANSFER/RETIRE theo action. Nhận bàn giao còn kiểm người nhận nghiệp vụ. |
| Checklist template — TPL-001 | — | — | — | Đ | — | Đ | — | — | — | CHECKLIST_MANAGE bổ sung v2; giới hạn kind tại TemplateService. |
| Lịch maintenance — TPL-002 | C | C | C | C | — | C | — | — | — | PM_MANAGE theo source; P0 + renderer không chứng minh đã cấp cho mọi role cần dùng. Worker/config/UI là giới hạn riêng. |
| Đọc/lập/post chứng từ — INV-001/002 | — | R | C | C | C | C | C | — | Đ | Kind quyết định permission; REQUEST không post; MR cần requester membership/source; read cấp toàn cục không vượt hard guard transfer. |
| Điều chuyển liên branch — INV-003 | — | C | Đ | — | — | — | — | — | Đ | OM tạo/duyệt theo phía nguồn; SK xuất/nhận; không nhận permission phía đích từ branch nguồn. |
| Kiểm kê/điều chỉnh — INV-004 | — | R | C | — | — | — | — | — | Đ | STOCKTAKE_PERFORM/STOCK_ADJUST_POST; OM quyết định nhánh giảm tiêu hao theo guard, không tự post mọi adjustment. |
| Lifecycle/lô — INV-005 | — | R | Đ | — | — | — | — | — | C | OM cấu hình; SK verify lô; INVENTORY_VIEW cho đọc. |
| Reusable/custody/write-off — INV-006 | — | C | Đ | C | C | — | — | — | Đ | HK custody của mình; SK move/propose; OM quyết định; đọc theo inventory/supply scope. |
| Cấu hình định mức/minimum — SUP-001 | — | R | Đ | R | R | — | — | — | R | Save/minimum đều cần role-path OM + ROOM_SUPPLY_CONFIG; minimum thêm INVENTORY_VIEW. |
| Cấp/tiêu hao/hoàn theo ca — SUP-002/003 | — | R | R | R | C | — | — | — | R | Hệ thống ghi tự động theo action/tick, không cấp nút ghi sổ cho mọi role có quyền xem. |
| Báo cáo cấp vật tư — SUP-004 | — | R | R | R | R | — | — | — | R | STAFF_SUPPLY_VIEW: HK own; role khác scope theo grant/service. |
| Type nội bộ — REQ-001 | — | R | Đ | R | R | R | R | R | R | Ghi cần OM + IR_VIEW, không có OWNER; sender/recipient config giới hạn tạo thực tế. |
| Request thông thường — REQ-002 | — | R | X | C | C | C | C | C | C | IR_CREATE/PROCESS + type/ownership/recipient; RC không có IR_PROCESS trong seed nền. |
| Refill nhân viên — REQ-003 | — | R | C | R | Đ | — | — | — | Đ | HK tạo/cancel; SK issue; OM chỉ legacy stage được HandlerAuthority cho phép, không duyệt refill mới mặc định. |
| Replenishment kho — REQ-004 | — | R | R | — | — | — | — | — | Đ | BF04/1: SK tạo/lập kế hoạch/kiểm nhận; OM xem. Approval lịch sử vẫn cần role-path OM + REPLENISHMENT_APPROVE có thật; không cấp thêm grant. |
| Queue/claim — REQ-005 | — | R | C | C | C | C | C | C | C | IR_VIEW + visibility; claim theo queue role/ca, không phải mọi người đọc đều claim được. |
| Mẫu ca/phân ca — WD-001/002 | — | — | Đ | C | C | C | C | C | C | SHIFT_MANAGE để ghi; actor có ATTENDANCE_RECORD đọc phần mình qua ReadScope. |
| Kết ca/summary — WD-003 | C | C | C | Đ | Đ | Đ | Đ | Đ | Đ | End phải own WORKING; OM exempt command shift không có nghĩa phải/sẽ có ca mẫu. |
| Dashboard cá nhân/chuyên biệt — INS-001 | C | C | C | C | C | C | C | C | C | Endpoint-specific authority, không gán DASHBOARD_VIEW cho tất cả. |
| Owner overview/drill-down — INS-002 | — | R | — | — | — | — | — | — | — | Guard Owner và dữ liệu có quyền; không suy thêm AUDIT_VIEW từ tab tên audit. |
| Report/audit/time/ledger — INS-003 | C | C | C | C | C | C | C | C | C | REPORT_VIEW + module, AUDIT_VIEW, TASK_VIEW/own hoặc INVENTORY_VIEW tùy endpoint. P0 Owner không có AUDIT_VIEW; SA có AUDIT_VIEW nhưng không mọi report. |
| Notification — NOT-001 | C | C | C | C | C | C | C | C | C | Người nhận + Visible; quyền hiện tại của nguồn. |
| Advisory — ADV-001 | — | C | Đ | — | — | — | — | — | C | DEMAND cần INVENTORY_VIEW; TRANSFER cần OM + TRANSFER_REQUEST_CREATE. |

## 9.3 Quy tắc thực thi không thể bỏ qua

1. Permission record, role, assignment đều phải còn hiệu lực; scope ALL/BRANCH/OWN và membership phải khớp. DEPARTMENT không được tự hiểu là cấp quyền; không hard-code role ID.
2. Một số endpoint yêu cầu quyền ở branch null. Grant BRANCH không tự trở thành ALL; endpoint personnel không đồng nhất endpoint users.
3. Role-path yêu cầu grant đi qua đúng role (ví dụ RECEPTION với ROOM_CHECKIN); grant từ role khác không thay thế.
4. ShiftCommandFilter/WorkdayAuthority kiểm quyền thao tác trong ca, với ngoại lệ đọc/quản lý cụ thể. Exemption chỉ bỏ điều kiện ca, không bỏ permission.
5. OWNER read-only đối với mutation work; OM read-only INCIDENT/INTERNAL_REQUEST/OPERATIONAL thông thường. Các luồng replenishment/replacement/configuration có guard riêng được đặc tả ở từng FR.
6. Creator/assignee/handler/approver/inspector là quan hệ khác nhau. Kiểm độc lập và phiên bản dữ liệu áp dụng sau kiểm role.

[src: Access](../../src/HotelOps.Api/Compact/Security/Access.cs), [src: WorkService.Authorization](../../src/HotelOps.Api/Compact/Services/WorkService.Authorization.cs), [src: WorkdayAuthority](../../src/HotelOps.Api/Compact/Services/WorkdayAuthority.cs), [src: UserService](../../src/HotelOps.Api/Compact/Services/UserService.cs), [src: RequestWorkflowService.Actions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs).

## 9.4 Điểm cần xác nhận

OI-04 giữ mở: cần export **không chứa dữ liệu cá nhân/secret** của role/grant target hoặc chạy kiểm quyền trên fixture để chốt ma trận nghiệm thu. SRS này không seed, sửa permission hay khẳng định mọi ô Đ đã được kiểm HTTP. P0, schema-only, patch muộn và dữ liệu target có thể tạo bộ grant khác nhau.
