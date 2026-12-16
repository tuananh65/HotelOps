# 4.2 Phòng, buồng phòng và công việc

[Mục lục SRS](../SRS_HotelOps.md). Quyền trong bảng luôn đi kèm scope và command/shift guard; không suy mọi người có quyền đọc đều được sửa.

## 4.2.1 FR-ROOM-001 — Tra cứu trạng thái, readiness và lịch sử phòng

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Lễ tân, quản lý hoặc người được cấp quyền xem phòng và tiến trình làm phòng/khắc phục. |
| Tiền điều kiện | Branch/phòng thuộc phạm vi đọc. |
| Luồng chính | 1. Lấy rooms của branch. 2. Xem operationalStatus và readiness/blockers. 3. Mở history hoặc workflow phòng để lần tới công việc liên quan theo quyền. |
| Thay thế / Ngoại lệ | Không có phòng/quyền trả lỗi; phòng bị block hoặc có công việc chưa xác nhận không được xem là sẵn sàng chỉ vì một công việc đã hoàn thành. |
| Quy tắc / Validation | Readiness là projection từ view và bằng chứng; tách trạng thái sử dụng với khả năng phục vụ. `canOperate` phụ thuộc Reception trong ca. History lấy tối đa 200 room event. |
| Dữ liệu vào → ra | branchId/roomId → room summary, version, trạng thái/readiness, lịch sử/block/workflow. |
| Quyền | `ROOM_VIEW`; service workflow kiểm thêm khả năng đọc các đối tượng liên quan. HKS không nhận ROOM_VIEW chỉ nhờ grant của chính role HKS. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: RoomService](../../src/HotelOps.Api/Compact/Services/RoomService.cs), [src: RoomService.Workflow](../../src/HotelOps.Api/Compact/Services/RoomService.Workflow.cs), [src: RoomReadinessService](../../src/HotelOps.Api/Compact/Services/RoomReadinessService.cs). |

## 4.2.2 FR-ROOM-002 — Giữ, hủy giữ, nhận, trả và chuyển phòng

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Reception cập nhật vòng đời sử dụng phòng ngay trong hệ thống. |
| Tiền điều kiện | Reception đang trong ca branch hợp lệ, có grant đúng trên role Reception; phòng active; version/key hợp lệ. |
| Luồng chính | 1. Chọn command. 2. `reserve`: phòng available/READY và readiness READY → RESERVED. 3. `check-in`: RESERVED, readiness đạt → OCCUPIED. 4. `check-out`: OCCUPIED, không có dọn/kiểm/làm lại mở → DIRTY, tăng turnover và xóa liên kết cleaning hiện tại. 5. Ghi event/audit trong transaction. |
| Thay thế / Ngoại lệ | `cancel-reservation` đưa RESERVED về READY sau kiểm readiness. `move` kiểm phòng đích khác, cùng branch, active/ready và version của cả hai; chuyển reservation khôi phục nguồn READY, chuyển occupancy làm nguồn DIRTY. Sai trạng thái, còn active room work, duplicate key/stale version bị từ chối. |
| Quy tắc / Validation | Chuyển phòng cần lý do. Check-in không đi trực tiếp từ READY; phải có RESERVED. Không có ngày đặt/giá/khách/thanh toán trong contract này. |
| Dữ liệu vào → ra | RoomActionRequest: RowVersion, OperationKey, target room/version, reason khi cần → trạng thái phòng và history được cập nhật. |
| Quyền | `ROOM_VIEW` và `ROOM_CHECKIN` cho reserve/cancel/check-in; `ROOM_CHECKOUT`; `ROOM_OCCUPANCY_MOVE`. Cần role-path RECEPTION và ca, không chỉ có permission code. |
| Trạng thái | **Đầy đủ (source)** cho lifecycle hiện có, không phải module booking đầy đủ. |
| Nguồn | [src: RoomService](../../src/HotelOps.Api/Compact/Services/RoomService.cs), [src: RoomService.Attendance](../../src/HotelOps.Api/Compact/Services/RoomService.Attendance.cs), [src: rooms.tsx](../../frontend/src/compact/rooms.tsx). |

## 4.2.3 FR-ROOM-003 — Chặn và mở chặn phòng

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người có quyền quản lý block đánh dấu phòng không thể phục vụ và mở lại sau xử lý. |
| Tiền điều kiện | Phòng active, đúng branch; quyền và version/key hợp lệ. |
| Luồng chính | 1. Gửi block với lý do và source work tùy chọn. 2. Tạo RoomBlock/event. 3. Khi unblock, kiểm toàn bộ công việc chặn. 4. Ghi ReleasedBy/ReleasedAt, event và audit. |
| Thay thế / Ngoại lệ | Source work sai phòng/branch, không còn block, hoặc công việc nguồn chưa CLOSED/CANCELLED bị từ chối. Luồng sự cố SAFETY có quy tắc riêng, không mặc nhiên giải block khi ghi kết quả sửa. |
| Quy tắc / Validation | Block không được dùng để bỏ qua readiness; unblock không thay cho kiểm tra độc lập/hoàn tất công việc. |
| Dữ liệu vào → ra | RoomActionRequest + reason/sourceWorkId → block/event và projection trạng thái. |
| Quyền | `ROOM_VIEW` + `ROOM_BLOCK_MANAGE`; vai trò thường có grant là OM, thực thi theo Access. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: RoomService](../../src/HotelOps.Api/Compact/Services/RoomService.cs), [src: WorkService.RoomIssueActions](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssueActions.cs). |

## 4.2.4 FR-HK-001 — Hàng đợi và phân công dọn phòng

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Giám sát buồng phòng xem phòng/công việc/nhân viên đủ điều kiện, tạo và giao CLEANING; nhân viên xem việc của mình. |
| Tiền điều kiện | Chi nhánh, chu kỳ phòng và người được giao còn hợp lệ; có quyền và điều kiện ca theo lệnh. |
| Luồng chính | 1. Lấy cleaning-queue/cleaning-rooms/housekeepers/creation-options. 2. Tạo CLEANING phù hợp phòng/turnover. 3. Chọn ứng viên, assign/reassign bằng command. 4. Ghi assignment, snapshot/event và notification. 5. Theo dõi history. |
| Thay thế / Ngoại lệ | Phòng không đủ điều kiện, đã có công việc xung đột, nhân viên không đủ quyền/ca, stale version hoặc trách nhiệm vật tư chưa giải quyết sẽ chặn thao tác tương ứng. Bàn giao giám sát tuân luồng chuyên biệt, không ghi đè lịch sử. |
| Quy tắc / Validation | Gắn work với branch/room/turnover; giao lại tạo lịch sử trách nhiệm. Không suy nhân viên đủ điều kiện chỉ từ tên hoặc department. |
| Dữ liệu vào → ra | Branch/filter, CreateWorkRequest, ActionRequest có userId/version/key → hàng đợi, options, work/assignment/history. |
| Quyền | Đọc `CLEANING_VIEW`; tạo/giao/hủy `CLEANING_ASSIGN`; nhận/chạy thuộc FR-HK-002. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: WorkService.Housekeeping](../../src/HotelOps.Api/Compact/Services/WorkService.Housekeeping.cs), [src: WorkService.Cleaning](../../src/HotelOps.Api/Compact/Services/WorkService.Cleaning.cs), [src: WorkService.SupervisorHandover](../../src/HotelOps.Api/Compact/Services/WorkService.SupervisorHandover.cs). |

## 4.2.5 FR-HK-002 — Thực hiện dọn/làm lại và nộp checklist vật tư cùng ảnh

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Nhân viên buồng phòng nhận việc, bắt đầu/tạm dừng/tiếp tục và gửi hoàn thành CLEANING hoặc REWORK. |
| Tiền điều kiện | Assignment ACTIVE của chính caller, công việc/chu kỳ còn hiện hành, ca và vật tư đáp ứng kiểm tra theo command. |
| Luồng chính | 1. Accept việc theo guards hiện có. 2. Start, ghi khoảng thời gian thực hiện. 3. Kiểm từng dòng vật tư, nhập lượng thực tế (cho phép0), upload ảnh gắn lần thực hiện. 4. Complete kèm attachmentIds và MaterialReport/version; trong cùng transaction ghi USE tiêu hao, chuyển đồ vải sạch vào phòng và lưu snapshot. 5. CLEANING sang PENDING_INSPECTION, REWORK sang PENDING_REINSPECTION để giám sát kiểm tra. |
| Thay thế / Ngoại lệ | Pause/resume giữ lịch sử thời gian. Thiếu ảnh, ID trùng/sai, ảnh của người/lần thực hiện khác hoặc file không còn nguyên vẹn bị chặn. Tiếp tục việc đã nhận và nhận việc mới chịu quy tắc ca khác nhau; không tự kết thúc ca HK lúc hết giờ lịch. |
| Quy tắc / Validation | Cần checklist đầy đủ/đã kiểm, lượng nguyên không âm và không vượt usable custody, version đúng; actual0 không tự tick. Cần ít nhất một ảnh; ID dương/không trùng; binding WorkId/RoomId/AssignmentId/UserId/ExecutionEventId khớp. Complete không trực tiếp đưa phòng READY; không trừ kho lần2 hoặc tự thu hồi đồ vải cũ. Retry phải cùng ảnh và material payload. |
| Dữ liệu vào → ra | command, RowVersion/OperationKey, note, AttachmentIds, MaterialReport → work status, immutable reportVersion2, ledger/movement IDs, interval/event. |
| Quyền | `CLEANING_EXECUTE`, ownership của assignment, ShiftCommandAccess và guard chuyên biệt. |
| Trạng thái | **Đã triển khai source checklist15/12; unit/mock đã kiểm, current SQL/HTTP/lifecycle còn BLOCKED**. Xem mục Y báo cáo post-integration; không suy source thành nghiệm thu. |
| Nguồn | [src: WorkService.Cleaning](../../src/HotelOps.Api/Compact/Services/WorkService.Cleaning.cs), [src: WorkService.CleaningReports](../../src/HotelOps.Api/Compact/Services/WorkService.CleaningReports.cs), [src: StaffSupplyService.Reservations](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Reservations.cs). |

## 4.2.6 FR-HK-003 — Kiểm tra giấy, kết luận và làm lại

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Giám sát ghi PASS/FAIL kiểm tra phòng; kết quả giấy vẫn tạo bằng chứng điện tử để truy vết. |
| Tiền điều kiện | Parent CLEANING ở PENDING_INSPECTION/REWORK_REQUIRED, current cleaning và turnover của phòng khớp; vấn đề phát sinh được xử lý theo guard. |
| Luồng chính | 1. Mở inspection-queue. 2. Gửi PASS/FAIL với version/key và note. 3. Kiểm inspector độc lập, rework đã nộp. 4. Tạo/cập nhật INSPECTION, kết luận và event. 5. PASS hoàn thành cleaning và reevaluate readiness; FAIL đưa parent REWORK_REQUIRED và ghi finding để làm lại. |
| Thay thế / Ngoại lệ | FAIL bắt buộc note 1–2000. Inspector từng được giao cleaning/rework bị chặn; open inspection của người khác/thiếu version/chu kỳ cũ/rework chưa nộp bị từ chối. Retry key chỉ trả lại kết quả khi payload khớp. |
| Quy tắc / Validation | PASS có finding cần quyền resolve và rework phù hợp. Không đổi OCCUPIED/RESERVED sang READY chỉ vì kiểm tra đạt; readiness do dịch vụ chuyên trách tính. |
| Dữ liệu vào → ra | PaperInspectionRequest gồm Result, RowVersion, InspectionRowVersion nếu có, OperationKey, Note → cleaning + inspection và evidence lịch sử. |
| Quyền | `INSPECTION_PERFORM`; `DEFECT_RESOLVE` khi đóng finding; kiểm độc lập và scope. |
| Trạng thái | **Đầy đủ (source)**; đường checklist điện tử cũ còn tại FR-WORK-002. |
| Nguồn | [src: WorkService.PaperInspection](../../src/HotelOps.Api/Compact/Services/WorkService.PaperInspection.cs), [src: RoomReadinessService](../../src/HotelOps.Api/Compact/Services/RoomReadinessService.cs), [src: paper-inspection.tsx](../../frontend/src/compact/paper-inspection.tsx). |

## 4.2.7 FR-WORK-001 — Tra cứu và xử lý công việc dùng chung

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người có quyền theo kind tra cứu danh sách/chi tiết/related/candidates và thao tác công việc qua API chung. |
| Tiền điều kiện | Kind/action được hỗ trợ; đối tượng đúng branch và visibility; quyền, ownership và trạng thái thỏa guard chuyên biệt. |
| Luồng chính | 1. List/detail công việc. 2. Create hoặc actions/{command}. 3. Xác định quyền theo kind/action. 4. Validate và áp dụng chuyển trạng thái, thời gian/assignment/event. 5. Trả chi tiết cập nhật. |
| Thay thế / Ngoại lệ | UNKNOWN_WORK_KIND, INVALID_WORK_TRANSITION, quyền/ownership/version sai bị từ chối. Các room-issue/request đặc thù phải đi đúng service; action generic không được bypass workflow. |
| Quy tắc / Validation | WorkRules có CLEANING, REWORK, INSPECTION, INCIDENT, MAINTENANCE, OPERATIONAL, INTERNAL_REQUEST; đây chưa phải toàn bộ state machine vì service bổ sung điều kiện. OWNER read-only; OM bị chặn mutation INCIDENT/INTERNAL_REQUEST/OPERATIONAL thông thường. |
| Dữ liệu vào → ra | Filters, CreateWorkRequest/ActionRequest → Page/detail/work record, liên kết và lịch sử. |
| Quyền | `WorkRules.Permission(kind, action)` cùng WorkService.Authorization/visibility; không có quyền WORK_ALL. |
| Trạng thái | **Một phần** đối với OPERATIONAL: engine/history còn, OM bị chặn sửa và worker không còn sinh kind này. Các kind còn lại được đặc tả riêng; không coi Task Assignment lịch sử là module đầy đủ hiện hành. |
| Nguồn | [src: WorkRules](../../src/HotelOps.Api/Compact/Services/WorkRules.cs), [src: WorkService](../../src/HotelOps.Api/Compact/Services/WorkService.cs), [src: WorkService.Authorization](../../src/HotelOps.Api/Compact/Services/WorkService.Authorization.cs). |

## 4.2.8 FR-WORK-002 — Checklist, finding và liên kết công việc

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người thực hiện/kiểm tra được phép ghi checklist snapshot, finding, resolve và liên kết công việc để giữ quan hệ nguyên nhân/khắc phục. |
| Tiền điều kiện | Work/item/finding thuộc đúng aggregate; checklist template/kind phù hợp; quyền execute/review tương ứng. |
| Luồng chính | 1. Đọc execution-checklists. 2. Attach template phù hợp vào work nếu đường nghiệp vụ cho phép. 3. Cập nhật outcome/note của item. 4. Tạo finding hoặc resolve sau khắc phục. 5. Ghi link và event/snapshot. |
| Thay thế / Ngoại lệ | Item/finding khác work, template không hợp lệ, stale version hoặc giai đoạn không cho cập nhật bị chặn. Checklist không thay ảnh bắt buộc hoặc kiểm tra độc lập trong luồng mới. |
| Quy tắc / Validation | Work giữ snapshot checklist để thay template không sửa lịch sử. Các yêu cầu checklist của maintenance chịu cấu hình/guard hiện hành, không suy mọi công việc đều phải attach checklist. |
| Dữ liệu vào → ra | item/finding IDs, outcome/note, version/key, template hoặc target work/relation → item/finding/link đã lưu. |
| Quyền | Quyền WorkRules theo kind/action; finding/resolve còn kiểm quyền inspection/defect trong WorkService. |
| Trạng thái | **Một phần** ở UI: API nối runtime, `execution-checklist-picker.tsx` không trong import closure hiện tại; không hứa một màn hình standalone cho toàn bộ API. |
| Nguồn | [src: WorkService.ExecutionChecklist](../../src/HotelOps.Api/Compact/Services/WorkService.ExecutionChecklist.cs), [src: WorkService](../../src/HotelOps.Api/Compact/Services/WorkService.cs), [src: OperationsControllers](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs). |

## 4.2.9 FR-WORK-003 — Chứng cứ đính kèm

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người có quyền với công việc/chứng từ/tài sản tải lên, tải xuống và vô hiệu chứng cứ. |
| Tiền điều kiện | Đối tượng liên quan đúng branch, quyền trên chính đối tượng, storage được cấu hình. |
| Luồng chính | 1. Gửi multipart file và owner IDs. 2. Kiểm owner/quyền, byte length và signature. 3. Ghi file/metadata SHA-256 và audit. 4. Download kiểm quyền và đọc file. 5. Invalidate ghi trạng thái/lý do theo contract. |
| Thay thế / Ngoại lệ | File rỗng/quá 10 MiB, MIME không chấp nhận, owner không hợp lệ hoặc storage thiếu bị lỗi; chứng cứ đã vô hiệu không dùng để hoàn tất. |
| Quy tắc / Validation | Nhận PNG/JPEG/PDF generic; ảnh completion phải qua kiểm ảnh/binding riêng tại FR-HK-002/FR-MT-001. OriginalName được lấy filename, storage key không phơi qua ResourceDto. |
| Dữ liệu vào → ra | branchId, workId/documentId/assetId, file → attachment metadata; attachmentId → bytes/MIME/name; invalidate → trạng thái metadata. |
| Quyền | Dẫn xuất từ owner và hành động đọc/ghi; session hợp lệ không đủ quyền tải mọi file. |
| Trạng thái | **Đầy đủ (source)**; chưa thử storage/upload/download runtime. |
| Nguồn | [src: EvidenceService](../../src/HotelOps.Api/Compact/Services/EvidenceService.cs), [src: OperationsControllers](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs). |

## Cập nhật Round Z — báo cáo đồ vải và lịch sử phòng

Checklist tách lượng sạch đặt vào phòng và lượng cũ thực nhận về DIRTY/DAMAGED. Các lựa chọn FIRST/REPLACE/ADD/RECOVER là giá trị trong DTO/báo cáo, không phải persisted state mới của phòng hay kho. FIRST không được dùng khi phòng đã có lượng IN_USE; REPLACE không được dùng khi không thu hồi; ADD và thay chênh lệch cần lý do. Chọn LEGACY yêu cầu đối soát, không tạo movement hoặc tồn mở tự động. Lượng thu hồi bị giới hạn bởi position thật sau reservations.

Báo cáo hoàn thành và Room Detail đọc reportVersion3 với lượng thu hồi thực; reportVersion2 không được suy thành đã thu hồi0. Kiểm tra FAIL/REWORK không đảo USE hoặc chuyển đồ bẩn thành sạch. REWORK ghi lượng phát sinh riêng, kể cả0. Phân quyền thực thi theo work/assignment/turnover/branch giữ nguyên. AB-D01 chuyển workspace Room Detail sang OPERATION_MANAGER + ROOM_VIEW trên toàn branch được phép; thay yêu cầu Department Head của Round Y. Các blockers Z là lịch sử; kết quả hiện tại nằm ở mục AB của báo cáo.
