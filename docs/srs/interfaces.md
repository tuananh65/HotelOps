# 5. Giao diện người dùng và tích hợp

[Mục lục SRS](../SRS_HotelOps.md).

## 5.1 Điều hướng và danh sách màn hình

Entry point import Compact. Shell dùng `location.hash`, sự kiện hashchange, React state/Auth Context và lazy/Suspense. Một route có workspace khác nhau theo role; aliases, hidden routes và fallback nằm trong app.tsx. Đây không phải shell React Router dù dependency có trong package.json.

[src: main.tsx](../../frontend/src/main.tsx), [src: app.tsx](../../frontend/src/compact/app.tsx), [src: auth.tsx](../../frontend/src/compact/auth.tsx).

Mã Sxx là mã truy vết tài liệu, không phải mã route trong ứng dụng. Các file dưới đây thuộc frontend/src/compact. Họ API/FR ở cấp workspace, không khẳng định mỗi component trực tiếp gọi mọi endpoint của FR.

| ID | Route/ngữ cảnh | Nguồn màn hình/component | FR | Ghi chú |
|---|---|---|---|---|
| S01 | Đăng nhập/đổi mật khẩu bắt buộc | [auth.tsx](../../frontend/src/compact/auth.tsx) | FR-AUTH-001, FR-AUTH-002 | Trước shell; session tạm có gate |
| S02 | Quên mật khẩu / #setup-password | [forgot-password.tsx](../../frontend/src/compact/forgot-password.tsx), [setup-password.tsx](../../frontend/src/compact/setup-password.tsx) | FR-AUTH-005 | Luồng anonymous theo token |
| S03 | Dialog hồ sơ cá nhân | [personal-profile.tsx](../../frontend/src/compact/personal-profile.tsx) | FR-AUTH-002 | Menu tài khoản |
| S04 | Dashboard quản trị | [management.tsx](../../frontend/src/compact/management.tsx), [management-details.tsx](../../frontend/src/compact/management-details.tsx) | FR-INS-001, FR-AUTH-003, FR-CAT-001 | Theo quyền quản trị |
| S05 | Dashboard/quản lý vận hành | [operations-workspace.tsx](../../frontend/src/compact/operations-workspace.tsx), [operations-action-center.tsx](../../frontend/src/compact/operations-action-center.tsx) | FR-INS-001, FR-REQ-005 | Theo role OM; action có guard |
| S06 | Dashboard nhân viên buồng phòng | [housekeeping-personal.tsx](../../frontend/src/compact/housekeeping-personal.tsx), [shift-supply-balances.tsx](../../frontend/src/compact/shift-supply-balances.tsx) | FR-INS-001, FR-SUP-004 | Công việc/vật tư cá nhân |
| S07 | Dashboard giám sát buồng phòng | [housekeeping-workspace.tsx](../../frontend/src/compact/housekeeping-workspace.tsx), [housekeeping-overview.tsx](../../frontend/src/compact/housekeeping-overview.tsx) | FR-INS-001, FR-HK-001 | Hàng đợi theo vai trò |
| S08 | Tổng quan bảo trì | [maintenance-overview.tsx](../../frontend/src/compact/maintenance-overview.tsx) | FR-INS-001, FR-MT-001 | Workspace kỹ thuật |
| S09 | Dashboard kho | [inventory-dashboard.tsx](../../frontend/src/compact/inventory-dashboard.tsx) | FR-INS-001, FR-INV-005 | Vai trò/quyền kho |
| S10 | Tổng quan cá nhân/lễ tân | [attendance-summary.tsx](../../frontend/src/compact/attendance-summary.tsx), [personal-overview.tsx](../../frontend/src/compact/personal-overview.tsx) | FR-WD-003, FR-INS-001 | Summary theo actor |
| S11 | Owner workspace/rooms/work/technical/resources/reports/audit | [owner-workspace.tsx](../../frontend/src/compact/owner-workspace.tsx), [owner-overview.tsx](../../frontend/src/compact/owner-overview.tsx), [owner-reports.tsx](../../frontend/src/compact/owner-reports.tsx) | FR-INS-002, FR-INS-003 | Tabs và drill-down chỉ đọc |
| S12 | #rooms | [rooms.tsx](../../frontend/src/compact/rooms.tsx) | FR-ROOM-001, FR-ROOM-002, FR-ROOM-003 | Lịch sử/lifecycle là dialog |
| S13 | #workday / nhân sự phân ca | [workday.tsx](../../frontend/src/compact/workday.tsx), [workday-assignment.tsx](../../frontend/src/compact/workday-assignment.tsx), [workday-settings.tsx](../../frontend/src/compact/workday-settings.tsx), [scheduling-staff.tsx](../../frontend/src/compact/scheduling-staff.tsx) | FR-WD-001, FR-WD-002, FR-WD-003 | Tuần/tháng/form, không đếm tab thành route |
| S14 | #cleaning và lịch sử cá nhân | [cleaning-personal.tsx](../../frontend/src/compact/cleaning-personal.tsx), [cleaning-completion-report.tsx](../../frontend/src/compact/cleaning-completion-report.tsx) | FR-HK-002, FR-WORK-003, FR-SUP-002 | Ảnh completion và detail |
| S15 | #work cho giám sát buồng phòng | [housekeeping-workspace.tsx](../../frontend/src/compact/housekeeping-workspace.tsx), [cleaning-queue.tsx](../../frontend/src/compact/cleaning-queue.tsx), [cleaning-rooms.tsx](../../frontend/src/compact/cleaning-rooms.tsx), [housekeeping-history.tsx](../../frontend/src/compact/housekeeping-history.tsx) | FR-HK-001, FR-HK-003 | Route chung đổi component theo role |
| S16 | Dialog kiểm tra | [paper-inspection.tsx](../../frontend/src/compact/paper-inspection.tsx) | FR-HK-003, FR-INC-003 | Mở từ công việc/queue |
| S17 | #work bảo trì, detail/báo cáo kết quả | [maintenance-workspace.tsx](../../frontend/src/compact/maintenance-workspace.tsx), [work.tsx](../../frontend/src/compact/work.tsx), [maintenance-result-report.tsx](../../frontend/src/compact/maintenance-result-report.tsx) | FR-MT-001, FR-WORK-001, FR-WORK-003 | Nhân viên và supervisor khác thao tác |
| S18 | #work generic | [work.tsx](../../frontend/src/compact/work.tsx), [workflow.ts](../../frontend/src/compact/workflow.ts) | FR-WORK-001, FR-WORK-002, FR-REQ-002 | Generic không có nghĩa mọi kind mở cho mọi role |
| S19 | #requests | [requests.tsx](../../frontend/src/compact/requests.tsx), [use-domain-requests.ts](../../frontend/src/compact/use-domain-requests.ts) | FR-REQ-001, FR-REQ-002, FR-REQ-003, FR-REQ-004, FR-REQ-005 | Hàng đợi/yêu cầu/lịch sử |
| S20 | #room-issues | [room-issues.tsx](../../frontend/src/compact/room-issues.tsx), [room-issue-report-form.tsx](../../frontend/src/compact/room-issue-report-form.tsx) | FR-INC-001, FR-INC-002, FR-INC-003, FR-INC-004 | Báo hỏng/thiếu và xử lý theo stage |
| S21 | #assets và dialog thay thế | [assets.tsx](../../frontend/src/compact/assets.tsx), [asset-tree.tsx](../../frontend/src/compact/asset-tree.tsx), [asset-replacement.tsx](../../frontend/src/compact/asset-replacement.tsx) | FR-AST-001, FR-MT-002 | Cây vị trí/tầng/phòng và history |
| S22 | #stock | [stock.tsx](../../frontend/src/compact/stock.tsx), [inventory-lifecycle.tsx](../../frontend/src/compact/inventory-lifecycle.tsx), [reusable-inventory.tsx](../../frontend/src/compact/reusable-inventory.tsx), [cross-branch-stock.tsx](../../frontend/src/compact/cross-branch-stock.tsx) | FR-INV-003, FR-INV-005, FR-INV-006 | Tồn/lô/reusable/liên chi nhánh; advisory API không có thao tác tại màn này |
| S23 | #transactions / #stocktaking / chứng từ | [inventory-documents.tsx](../../frontend/src/compact/inventory-documents.tsx), [inventory-document-form.tsx](../../frontend/src/compact/inventory-document-form.tsx), [stocktake-items.tsx](../../frontend/src/compact/stocktake-items.tsx), [batch-adjustment.tsx](../../frontend/src/compact/batch-adjustment.tsx), [transfers.tsx](../../frontend/src/compact/transfers.tsx) | FR-INV-001, FR-INV-002, FR-INV-003, FR-INV-004 | Tab/form theo loại phiếu |
| S24 | #documents | [documents.tsx](../../frontend/src/compact/documents.tsx) | FR-SUP-004 | Chứng từ cấp/hoàn nhân viên |
| S25 | #catalog | [hotel-workspace.tsx](../../frontend/src/compact/hotel-workspace.tsx), [structure-tree.tsx](../../frontend/src/compact/structure-tree.tsx), [branch-tree.tsx](../../frontend/src/compact/branch-tree.tsx) | FR-CAT-001, FR-CAT-003 | Quản lý cấu trúc |
| S26 | #settings / #supplies | [catalog.tsx](../../frontend/src/compact/catalog.tsx), [catalog-specs.ts](../../frontend/src/compact/catalog-specs.ts) | FR-CAT-002 | Generic catalog theo whitelist |
| S27 | #configuration / #internal-settings | [operations-configuration.tsx](../../frontend/src/compact/operations-configuration.tsx), [internal-settings.tsx](../../frontend/src/compact/internal-settings.tsx), [templates.tsx](../../frontend/src/compact/templates.tsx), [housekeeping-checklists.tsx](../../frontend/src/compact/housekeeping-checklists.tsx) | FR-REQ-001, FR-INC-004, FR-TPL-001, FR-TPL-002 | Cấu hình theo role; schedule API không đồng nghĩa mọi form reachable |
| S28 | #supply-config | [supply-configuration.tsx](../../frontend/src/compact/supply-configuration.tsx) | FR-SUP-001, FR-INV-005 | Định mức/lifecycle/minimum |
| S29 | #users | [admin.tsx](../../frontend/src/compact/admin.tsx), [account-management.tsx](../../frontend/src/compact/account-management.tsx), [account-invitations.tsx](../../frontend/src/compact/account-invitations.tsx), [role-permissions.tsx](../../frontend/src/compact/role-permissions.tsx), [reset-password-form.tsx](../../frontend/src/compact/reset-password-form.tsx) | FR-AUTH-003, FR-AUTH-004, FR-AUTH-005 | Account detail/dialog và grant |
| S30 | #reports / #audit | [insights.tsx](../../frontend/src/compact/insights.tsx), [report-csv.ts](../../frontend/src/compact/report-csv.ts) | FR-INS-003 | Bảng và CSV client |
| S31 | Bell/popup thông báo | [insights.tsx](../../frontend/src/compact/insights.tsx), [notification-realtime.tsx](../../frontend/src/compact/notification-realtime.tsx), [alert-popup.tsx](../../frontend/src/compact/alert-popup.tsx) | FR-NOT-001 | Global shell, không route riêng cho mỗi popup |
| S32 | Dialog kết ca/command guard | [shift-close.tsx](../../frontend/src/compact/shift-close.tsx), [shift-command-guard.tsx](../../frontend/src/compact/shift-command-guard.tsx) | FR-WD-003, FR-SUP-003 | Thao tác own shift |

Danh sách mọi module TSX, kể cả legacy và component con, nằm trong [screen-inventory.md](screen-inventory.md). Bao phủ file không đồng nghĩa từng file là một màn hình. Các file không nối entry point được đánh dấu; không mô tả là màn hình người dùng hiện mở được.

## 5.2 Quy ước tương tác và design

| Yêu cầu giao diện hiện trạng | Đối chiếu nguồn |
|---|---|
| Menu/nút theo role và permission; branch selector không cấp quyền. Server có thể từ chối command dù UI trước đó cho phép. | [app.tsx](../../frontend/src/compact/app.tsx), [shift-command-guard.tsx](../../frontend/src/compact/shift-command-guard.tsx) |
| Form/dialog cho thao tác có version/key; lỗi chuyển sang thông báo tiếng Việt. Dữ liệu chưa tải/không có quyền/rỗng cần phản ánh trạng thái của request, không tự tạo dữ liệu. | [api.ts](../../frontend/src/compact/api.ts), [ui.tsx](../../frontend/src/compact/ui.tsx) |
| Auth giữ token trong sessionStorage; fetch thêm Bearer, xử lý 401 bằng xóa phiên/phát sự kiện; base URL /api/v2. Không coi browser storage là nơi quản lý grant đáng tin. | [auth.tsx](../../frontend/src/compact/auth.tsx), [api.ts](../../frontend/src/compact/api.ts) |
| DESIGN.md định hướng Cacao: nâu/kem, system-ui/Segoe UI, bảng/form vận hành và responsive. Mô tả NavLink/navigation API của DESIGN thuộc bối cảnh shell cũ; Compact dùng hash/role navigation của app.tsx. | [DESIGN.md](../../DESIGN.md), [app.tsx](../../frontend/src/compact/app.tsx) |
| CSS Compact và task-ux cùng Compact UX sở hữu hành vi hiện tại: màn hình phục vụ công việc, bảng/dialog, bố cục co giãn, nhãn trạng thái. Không ép kích thước rail/inspector của DESIGN lên Compact khi CSS khác. | [compact.css](../../frontend/src/compact/compact.css), [task-ux.css](../../frontend/src/compact/task-ux.css), [Compact UX](../ui/compact-ux.md) |
| Hiển thị vi-VN; timestamp thiếu offset được api helper hiểu UTC rồi format theo giờ browser. Không có bằng chứng chọn ngôn ngữ/tiền tệ đa quốc gia. | [api.ts](../../frontend/src/compact/api.ts) |
| Ảnh báo hoàn tất và kết quả bảo trì là thành phần của form công việc, gắn đúng lần thực hiện; không chỉ là album chung. | [cleaning-completion-report.tsx](../../frontend/src/compact/cleaning-completion-report.tsx), [maintenance-result-report.tsx](../../frontend/src/compact/maintenance-result-report.tsx) |

## 5.3 Giao diện API và tích hợp

| Giao diện | Hành vi/giới hạn hiện tại | Nguồn |
|---|---|---|
| Web ↔ HTTP API | JSON tại /api/v2; multipart cho evidence, file bytes khi download. Có typed DTO nhưng nhiều response là ResourceDto(Type, Fields) từ scalar reflection, loại credential/storage-key. Không khẳng định contract đã độc lập hoàn toàn với entity. | [ApiSupport](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [contracts](../../src/HotelOps.Api/Compact/Contracts), [endpoints](endpoints.md) |
| API errors | type/title/status/traceId; thường 400 validation, 401 session, 403 quyền, 404 tài nguyên, 409 trạng thái/version/concurrency; status cụ thể do service/middleware. Không coi mọi lỗi đều 400. | [ErrorMiddleware](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs) |
| SignalR notification | /api/v2/realtime/notifications, LongPolling, reconnect; unread polling REST 30 giây. Auth/visibility vẫn kiểm server. | [CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs), [notification-realtime.tsx](../../frontend/src/compact/notification-realtime.tsx) |
| Email | Invitation worker dùng sender cấu hình; SMTP và đường reset mail theo provider được DI/config chọn. Live delivery/TLS và trạng thái retry có guard. Chưa gửi email trong lượt đặc tả. | [InvitationEmail](../../src/HotelOps.Api/Compact/Services/InvitationEmail.cs), [InvitationDeliveryWorker](../../src/HotelOps.Api/Compact/Services/InvitationDeliveryWorker.cs), [PasswordResetEmail](../../src/HotelOps.Api/Compact/Services/PasswordResetEmail.cs), [CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs) |
| AI advisory | ConfiguredAdvisoryProvider gọi OpenAI Responses API khi được cấu hình; chỉ trả lời tư vấn. Deterministic fallback khi không khả dụng theo provider. Không chạy nghiệp vụ qua AI tools. | [AdvisoryProvider](../../src/HotelOps.Api/Compact/Services/AdvisoryProvider.cs) |
| SQL/evidence storage | EF SQL Server và file evidence là phụ thuộc nội bộ; cần schema gate/volume/config đúng. SRS không xác nhận tài khoản, secret hoặc dữ liệu target. | [CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs), [EvidenceService](../../src/HotelOps.Api/Compact/Services/EvidenceService.cs) |
| Health/OpenAPI | /health sau startup gate; OpenAPI chỉ Development. Không tính framework-generated route vào 164 controller routes. | [CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs) |
| CSV | Xuất tại frontend; chỉ dựa dữ liệu đã query và quyền. PDF/XLSX ở legacy/dependency chưa là năng lực Compact được chứng minh. | [report-csv.ts](../../frontend/src/compact/report-csv.ts) |

## 5.4 Phần không nối vào shell

Mười file Compact không xuất hiện trong literal import closure Bước 1: branch-metrics.tsx, cleaning-supply-reconciliation.tsx, execution-checklist-picker.tsx, housekeeping-review-queue.tsx, housekeeping-staff.tsx, maintenance-personal.tsx, maintenance-plans.tsx, operations-settings.tsx, room-material-verification.tsx, weekly-calendar.tsx. Đối chiếu [frontend-inventory.json](../analysis-notes/frontend-inventory.json); không suy số file thành số màn hình. Legacy TSX ngoài closure được liệt kê toàn bộ ở phụ lục UI; chưa viết FR hứa mở được các màn hình đó.


<!-- Record of Changes: 28/11/2026; FE-D02; bỏ ánh xạ advisory khỏi S22, không xóa backend advisory. -->
