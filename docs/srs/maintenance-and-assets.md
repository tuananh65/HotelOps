# 4.3 Sự cố, bảo trì và tài sản

[Mục lục SRS](../SRS_HotelOps.md). Các stage dưới đây thuộc workflow chuyên biệt; không thay bằng một sơ đồ WorkRules chung.

## 4.3.1 FR-INC-001 — Báo hỏng hoặc thiếu đồ trong phòng

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Reception trong ca hoặc người đang thực hiện công việc buồng phòng hợp lệ báo BROKEN/MISSING cho đối tượng trong phòng. |
| Tiền điều kiện | Type/impact active, phòng đúng branch; caller có ngữ cảnh báo cáo được phép. |
| Luồng chính | 1. Đọc room-issue-types và room-issue-objects. 2. Chọn đối tượng/loại/mức ảnh hưởng, nhập mô tả/số lượng nếu cần. 3. Gửi một báo cáo hoặc batch. 4. Tạo work/event/domain request và block theo ảnh hưởng. 5. Theo dõi list/detail. |
| Thay thế / Ngoại lệ | OM bị chặn tạo báo cáo; Reception ngoài ca hoặc người không có execution context bị từ chối. Đồ không thuộc phòng, số lượng không hợp lệ hoặc báo trùng chịu guard chuyên biệt. |
| Quy tắc / Validation | Mức READINESS/SAFETY không phải enum tự do. Đối tượng và số lượng dựa catalog/snapshot/custody, không được tự khai tài sản bất kỳ. Batch phải qua cùng kiểm tra từng báo cáo trong service. |
| Dữ liệu vào → ra | room/work context, category, impact, asset/item, quantity/note, version/key theo contract → workId, trạng thái và chi tiết báo cáo. |
| Quyền | `IR_CREATE`/quyền incident tương ứng và role/context guard; đọc list/detail theo visibility, không chỉ branchId từ client. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: WorkService.RoomIssues](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssues.cs), [src: WorkService.RoomIssueConfig](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssueConfig.cs), [src: RoomIssueQuantityRules](../../src/HotelOps.Api/Compact/Services/RoomIssueQuantityRules.cs). |

## 4.3.2 FR-INC-002 — Xác nhận vấn đề và chuyển khắc phục

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Giám sát buồng phòng xác nhận/từ chối; trưởng đội bảo trì giao sửa hỏng; người phụ trách vật tư xử lý thiếu đồ. |
| Tiền điều kiện | Báo cáo ở đúng stage, chưa kết thúc, version/key đúng; người quyết định có quyền và tính độc lập khi gắn cleaning. |
| Luồng chính | 1. Xem báo cáo. 2. Approve/reject với note. 3. BROKEN chuyển yêu cầu sửa; trưởng đội chọn maintenance staff và tạo repair. 4. MISSING tạo yêu cầu vật tư nguồn liên kết; thủ kho thực hiện chứng từ phù hợp. 5. Ghi event/queue của domain request. |
| Thay thế / Ngoại lệ | `create-repair` hiện chặn ExternalRepair, yêu cầu nhân viên bảo trì phù hợp và không tự giao cho supervisor; nhánh code external tương thích không chứng minh còn được phép đi qua. Thiếu đồ sau kiểm tra thất bại cần lượng còn thiếu cụ thể, không tự xuất lại toàn bộ. |
| Quy tắc / Validation | Một repair đang mở chặn tạo trùng; item phải khớp đối tượng bị thiếu. Không dùng generic internal-request action để bỏ qua stage và duyệt độc lập. |
| Dữ liệu vào → ra | command, work/version/key, note, technician hoặc item/unit/quantity/warehouse → stage mới, repair/document liên kết, request event. |
| Quyền | Supervisor guard buồng phòng; `MAINTENANCE_ASSIGN` qua MAINTENANCE_SUPERVISOR để create-repair; vật tư theo FR-INV-002. |
| Trạng thái | **Đầy đủ (source)** cho luồng hiện hành; tương thích cũ được giới hạn theo stage. |
| Nguồn | [src: WorkService.RoomIssueActions](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssueActions.cs), [src: WorkService.RoomIssueMaterials](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssueMaterials.cs), [src: WorkService.MissingItems](../../src/HotelOps.Api/Compact/Services/WorkService.MissingItems.cs). |

## 4.3.3 FR-INC-003 — Kiểm tra khắc phục và phục hồi readiness

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Giám sát buồng phòng kiểm tra độc lập sau sửa/cấp bù; người xử lý ghi bằng chứng đã khắc phục. |
| Tiền điều kiện | Đúng stage PENDING_REINSPECTION/domain inspection; repair/material có bằng chứng đủ; version work/phòng đúng khi kết luận đạt. |
| Luồng chính | 1. Hoàn thành repair hoặc xác nhận material delivered. 2. Chuyển hàng đợi kiểm tra. 3. Inspection-pass kiểm bằng chứng và tính độc lập, đóng việc liên quan theo guard. 4. Reevaluate readiness và cập nhật cleaning liên quan nếu đủ điều kiện. |
| Thay thế / Ngoại lệ | Inspection-fail yêu cầu note, trả về khắc phục, lưu snapshot kết quả cũ trước khi reset checklist/thực hiện lại. Thiếu room version, repair chưa đạt hoặc vật tư chưa được giao thì không pass. |
| Quy tắc / Validation | Người từng thực hiện repair không tự kiểm độc lập. SAFETY không tự mở block như trường hợp thường. Kết quả sửa thành công không tự biến phòng OCCUPIED/RESERVED thành READY. |
| Dữ liệu vào → ra | room-issue action, note, work/room rowversion, operation key, documentId khi cần → event, work status, readiness và request queue. |
| Quyền | HKS/supervisor guard + `INSPECTION_PERFORM`; report-remedy vật tư cần quyền thủ kho/nguồn hợp lệ. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: WorkService.RoomIssueActions](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssueActions.cs), [src: WorkService.RemediationInspection](../../src/HotelOps.Api/Compact/Services/WorkService.RemediationInspection.cs), [src: RoomReadinessService](../../src/HotelOps.Api/Compact/Services/RoomReadinessService.cs). |

## 4.3.4 FR-INC-004 — Cấu hình và khôi phục báo cáo phòng

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | OM cấu hình loại báo cáo; actor có thẩm quyền xử lý recovery cho báo cáo cũ và xem nhu cầu mua bù tài sản thiếu. |
| Tiền điều kiện | Đúng branch, role/grant và version; recovery áp dụng đối tượng lịch sử đáp ứng guard, không phải lệnh reset tùy ý. |
| Luồng chính | 1. Đọc/sửa room-issue-type gồm tên, mô tả, impacts, required note, active. 2. Đọc missing-asset-purchases. 3. Khi có báo cáo legacy đủ điều kiện, dùng recover để bổ sung chuỗi bằng chứng/workflow. 4. Ghi audit/event. |
| Thay thế / Ngoại lệ | Type khác BROKEN/MISSING, trùng tên, impacts thiếu READINESS/SAFETY hoặc version sai bị chặn; báo cáo không thuộc recovery path không được phục hồi tùy tiện. |
| Quy tắc / Validation | Hai impact code cố định; label có thể cấu hình, active type phải có impact khả dụng. Cấu hình tên không tạo loại workflow mới. Recovery không được coi là API sửa lịch sử tự do. |
| Dữ liệu vào → ra | RoomIssueTypeRequest; recovery request theo controller → type/version hoặc báo cáo đã bổ sung bằng chứng; danh sách mua bù. |
| Quyền | Ghi type cần role-path OM + `ROOM_SUPPLY_CONFIG`; recovery cần supervisor guard buồng phòng, ca HKS và không có role OWNER. Missing-asset query theo guard chuyên biệt của WorkService. |
| Trạng thái | **Một phần**: recovery là đường tương thích cho dữ liệu cũ; chưa có bằng chứng mọi màn hình điều hướng tới nó. |
| Nguồn | [src: WorkService.RoomIssueConfig](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssueConfig.cs), [src: WorkService.RoomIssueRecovery](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssueRecovery.cs), [src: WorkService.MissingItems](../../src/HotelOps.Api/Compact/Services/WorkService.MissingItems.cs). |

## 4.3.5 FR-MT-001 — Nhận, thực hiện và báo kết quả bảo trì

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Trưởng đội quản lý maintenance-inbox/technicians; nhân viên bảo trì nhận việc được giao và báo kết quả có ảnh. |
| Tiền điều kiện | Work MAINTENANCE đúng branch, assignment hợp lệ, caller có role bảo trì; current shift theo command. |
| Luồng chính | 1. Tạo/giao maintenance từ incident hoặc workflow được phép. 2. Nhân viên accept: bắt đầu IN_PROGRESS theo chính sách bảo trì. 3. Thực hiện, pause/resume nếu cần. 4. Upload ảnh và complete thành công. 5. Ghi PASS, condition phù hợp, chuyển incident sang chờ kiểm tra; HKS xác nhận độc lập. |
| Thay thế / Ngoại lệ | `unrepairable` yêu cầu lý do và ảnh, đặt work COMPLETED/FAIL, asset FAULTY, đóng lần thực hiện nhưng giữ incident/block/readiness; kích hoạt xử lý thay thế. Handover chỉ ở giai đoạn được phép trước nhận. Ảnh sai binding hoặc không phải current assignee bị từ chối. |
| Quy tắc / Validation | Completion ảnh có ít nhất một ID dương/không trùng, cùng người/assignment/execution, file nguyên vẹn. Role MAINTENANCE_SUPERVISOR hoặc MAINTENANCE_STAFF bắt buộc cho mutation; grant từ role khác không đủ. Thành công sửa không tự gỡ block phòng. |
| Dữ liệu vào → ra | create/maintenance/action request, technician, version/key, reason/attachmentIds → work/report snapshot, event, asset condition, hàng đợi kiểm tra. |
| Quyền | `MAINTENANCE_VIEW/ASSIGN/EXECUTE/REVIEW` theo thao tác, role-path/ownership và ca. OM/Owner chỉ theo dõi ở luồng thông thường. |
| Trạng thái | **Đầy đủ (source)** cho nội bộ; các nhánh external/legacy không được coi là quy trình chính đang mở. |
| Nguồn | [src: WorkService.Maintenance](../../src/HotelOps.Api/Compact/Services/WorkService.Maintenance.cs), [src: WorkService.MaintenanceOutcome](../../src/HotelOps.Api/Compact/Services/WorkService.MaintenanceOutcome.cs), [src: WorkService.MaintenanceReports](../../src/HotelOps.Api/Compact/Services/WorkService.MaintenanceReports.cs), [src: WorkService.MaintenanceHandover](../../src/HotelOps.Api/Compact/Services/WorkService.MaintenanceHandover.cs). |

## 4.3.6 FR-MT-002 — Đề xuất, duyệt và ghi nhận thay tài sản

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Trưởng đội đề xuất thay sau không sửa được; OM quyết định và ghi nhận thay/lắp; actor thực hiện hợp lệ xử lý đường cài đặt tương ứng. |
| Tiền điều kiện | Maintenance gắn asset; có kết quả không sửa được và stage đúng; dữ liệu vị trí/tài sản chưa thay đổi xung đột. |
| Luồng chính | 1. Xem replacement queue/detail. 2. Supervisor propose kèm reason/plan, chuyển xác nhận. 3. OM approve với độc lập người đề xuất/xác nhận. 4. Install theo nhánh hợp lệ: đối chiếu asset/vị trí/type, ghi asset events và follow-up khi cần. 5. Giữ kiểm tra phòng sau thay. |
| Thay thế / Ngoại lệ | Reject cần lý do; nhánh confirm cho REPLACEMENT_PROPOSED kiểm người xác nhận khác. Sai stage, asset inactive/retired, loại khác, vị trí thay đổi hoặc còn work xung đột bị chặn. Retry install OM kiểm payload trước trả lại. |
| Quy tắc / Validation | Nhánh OM hỗ trợ `ReplacementAssetId` null để ghi nhận thay tại cùng danh tính asset hiện có; không tự tạo asset mới. Nhánh thực hiện cũ yêu cầu asset thay đã đúng vị trí và reconciliation asset cũ. Approval không tương đương đã lắp, không xóa incident ban đầu. |
| Dữ liệu vào → ra | command propose/confirm/approve/reject/install, RowVersion/OperationKey, Reason/Plan/ReplacementAssetId → replacement state, work/version, follow-up khi nhánh tạo. |
| Quyền | Supervisor + `MAINTENANCE_REVIEW` và ca cho đề xuất/xác nhận; OM + `ASSET_MANAGE` cho duyệt/nhánh install quản lý; nhánh execution kiểm current assignee. |
| Trạng thái | **Đầy đủ (source)** cho các nhánh được guard cho phép; chưa kiểm runtime thay tài sản. |
| Nguồn | [src: WorkService.Replacement](../../src/HotelOps.Api/Compact/Services/WorkService.Replacement.cs), [src: WorkService.ReplacementInstallation](../../src/HotelOps.Api/Compact/Services/WorkService.ReplacementInstallation.cs), [src: WorkService.ReplacementFollowup](../../src/HotelOps.Api/Compact/Services/WorkService.ReplacementFollowup.cs). |

## 4.3.7 FR-AST-001 — Tra cứu và quản lý vòng đời tài sản

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Quản lý tài sản xem cây phòng/vị trí/tầng, lịch sử, chuyển vị trí, condition, bàn giao người giữ và retire. |
| Tiền điều kiện | Asset active/đúng branch, version/key/reason hợp lệ; caller có quyền thao tác. |
| Luồng chính | 1. List/detail asset. 2. `move` chọn room hoặc location. 3. `condition` thay trạng thái được phép. 4. `handover` đề nghị người giữ khác; người nhận accept/reject. 5. `retire` vô hiệu có lý do nếu không còn việc mở. 6. Ghi AssetEvent/audit. |
| Thay thế / Ngoại lệ | Chọn đồng thời room và location, người giữ không đủ điều kiện, bàn giao đang pending, tự nhận sai người hoặc retire khi còn việc mở bị chặn. Từ FAULTY/UNDER_REPAIR về tốt cần repair đã xác minh theo guard. |
| Quy tắc / Validation | Condition được hỗ trợ: GOOD/FAIR/POOR/FAULTY/UNDER_REPAIR/LOST. Accept/reject đòi capability người nhận nghiệp vụ; read grant toàn cục OWNER/SYS_ADMIN không tự thành quyền nhận tài sản. |
| Dữ liệu vào → ra | assetId, command, room/location/user/condition, version/key/reason → asset và history; detail lọc công việc/PM theo quyền bổ sung. |
| Quyền | `ASSET_VIEW`, `ASSET_MANAGE`, `ASSET_TRANSFER`, `ASSET_RETIRE` tùy action; kiểm người nhận và scope. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: AssetService](../../src/HotelOps.Api/Compact/Services/AssetService.cs), [src: assets.tsx](../../frontend/src/compact/assets.tsx), [src: asset-tree.tsx](../../frontend/src/compact/asset-tree.tsx). |

## 4.3.8 FR-TPL-001 — Phiên bản checklist

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người có quyền checklist tạo và xem checklist theo kind/chi nhánh; người thực hiện sử dụng snapshot. |
| Tiền điều kiện | Kind được role/permission cho phép; branch hợp lệ. |
| Luồng chính | 1. List/detail template. 2. Gửi code/name/kind/items. 3. Tạo version tiếp theo theo code/branch. 4. Công việc snapshot nội dung khi áp dụng. |
| Thay thế / Ngoại lệ | Danh sách rỗng/quá 200 item, description rỗng hoặc weight âm bị từ chối; kind không được quản lý không xuất hiện như option được phép. |
| Quy tắc / Validation | Mỗi version giữ lịch sử; thay cấu hình không thay checklist snapshot của công việc đã có. Không suy mẫu inspection paper bắt buộc checklist điện tử. |
| Dữ liệu vào → ra | ChecklistCreateRequest và templateId → template/version/items. |
| Quyền | `CHECKLIST_MANAGE` cùng guard kind/role trong TemplateService. |
| Trạng thái | **Đầy đủ (source)**; quyền seed bổ sung tại v2, không chỉ P0. |
| Nguồn | [src: TemplateService](../../src/HotelOps.Api/Compact/Services/TemplateService.cs), [src: v2-checklist-permissions.sql](../../scripts/database/compact-v2/v2-checklist-permissions.sql), [src: housekeeping-checklists.tsx](../../frontend/src/compact/housekeeping-checklists.tsx). |

## 4.3.9 FR-TPL-002 — Lịch bảo trì định kỳ

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Actor có quyền cấu hình lịch và worker tạo việc bảo trì định kỳ khi được bật. |
| Tiền điều kiện | Template hợp lệ, kind/scope/asset và schedule thỏa validation; worker được cấu hình chạy. |
| Luồng chính | 1. Xem/tạo/cập nhật/disable schedule template. 2. Worker kiểm lịch đến hạn, dùng application lock. 3. Tạo MAINTENANCE và bằng chứng tương ứng, tránh sinh lặp trong điều kiện đã kiểm. |
| Thay thế / Ngoại lệ | Template inactive/không đến hạn không sinh việc; lỗi cấu hình/quyền/version bị từ chối. Worker disabled thì không có sinh tự động dù template tồn tại. |
| Quy tắc / Validation | OperationsWorker hiện chỉ sinh MAINTENANCE, không sinh OPERATIONAL. `WorkerEnabled` và `CleaningOverdueEnabled` là cấu hình riêng. Chu kỳ kiểm worker 30 giây không phải SLA tạo việc. |
| Dữ liệu vào → ra | TemplateRequest/update/version → work template; tick nội bộ → maintenance/event. |
| Quyền | `PM_MANAGE` cho maintenance schedules; các nhánh TASK_MANAGE còn trong template service phải đọc cùng hạn chế OPERATIONAL. |
| Trạng thái | **Một phần**: API/worker tồn tại nhưng cấu hình deployment và UI schedule không thống nhất đường mở; `maintenance-plans.tsx` không reachable từ main. |
| Nguồn | [src: TemplateService](../../src/HotelOps.Api/Compact/Services/TemplateService.cs), [src: OperationsWorker](../../src/HotelOps.Api/Compact/Services/OperationsWorker.cs), [src: docker-compose.yml](../../docker-compose.yml). |
