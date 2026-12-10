# HotelOps V3 — Post-integration correction và bàn giao

## A. Executive Summary — Tổng quan thay đổi

Baseline: **2134595ddd1c716252eca390cbc9c8f8d3feab4c**, nhánh **main**. Phạm vi: ISSUE-01–11 của yêu cầu post-integration, kế thừa Warehouse V3, Dispatch, Overnight Cycle và PMS. Không sửa SRS hoặc báo cáo V3 cũ.

Đã sửa vòng phụ thuộc V2 khiến người chưa có allocation không thể yêu cầu vật tư đầu ca; thêm lối yêu cầu cá nhân qua MATERIAL_REQUEST hiện có; đưa nhận/trả và lịch sử về tổng quan nhân viên; loại vòng lặp đọc refill-options khi nhận lỗi ca. Đã bổ sung lọc năm nhóm kho, Việt hóa tình trạng tài sản và phân biệt đăng ký tài sản với cấp đồ dùng vào phòng. Các hàm ghi kho, nhận, dùng, trả và write-off được tái sử dụng.

**Bàn giao để review/tích hợp có điều kiện; chưa đủ bằng chứng để tuyên bố toàn bộ 34 AC hoặc release E2E pass.** 21 AC PASS trong phạm vi phương pháp ghi tại K, 12 BLOCKED, 1 NOT_RUN. Hai giới hạn chính: quyền tạo yêu cầu cấp đồ nhiều phòng chưa khớp ma trận đích; chưa có fixture SQL cô lập đủ contract Dispatch + Cycle để chạy lại toàn bộ vòng đời tích hợp. Không cấp quyền, không sửa schema để vượt giới hạn.

Backend build PASS 0 warning/0 error; 404 backend tests PASS / 136 SKIP; bốn test service SQL riêng PASS trong transaction rollback; frontend build PASS với hai cảnh báo SignalR đã có; focused browser 10/10 và Compact CI 66/66 PASS. Full frontend: **3.867 PASS / 0 FAIL / 1 SKIP**; phạm vi lần sửa đơn vị cuối được ghi rõ tại K. Không khởi động backend live, không password login, không deploy. Người dùng đã yêu cầu subagent nhưng phiên không cung cấp công cụ spawn/delegate gọi được; không có kết quả subagent được tính vào bằng chứng.

## B. Business Change Matrix — Trước và sau

| Nghiệp vụ | Trước khi sửa | Sau khi sửa | Role | Module | Trạng thái |
|---|---|---|---|---|---|
| Yêu cầu đầu ca | Options cần đúng một allocation V2 đang mở | Lấy ca thực và catalog/policy branch; không cần holdings/allocation; tạo MR và submit | HK_STAFF | Requests/Documents | Mới, SQL + UI mock PASS |
| Bổ sung giữa ca | Đi qua refill legacy phụ thuộc bộ ca | Cùng MR cá nhân với Initial=false; key riêng | HK_STAFF | Requests | Sửa, SQL + UI mock PASS |
| Nhận thực tế | Có handover V3 nhưng khó tìm từ điều hướng HK | Nhúng lại handover tại Vật tư của tôi, giữ partial receipt | HK/technician sở hữu | StaffSupply | Tái sử dụng; SQL lifecycle chưa chạy lại |
| Quản lý vật tư cá nhân | Panel chủ yếu nằm ở lịch làm việc | Tổng quan HK + tab vật tư cá nhân, history theo actor | HK; technician nhận/trả | Personal UI | UI mock PASS |
| Dùng vật tư | WorkMaterialUse và ledger/batch V3 đã có | Giữ API và component đang hoạt động trong work drawer | Người được giao việc | Work/StaffSupply | Không đổi; lifecycle BLOCKED |
| Hoàn trả/cuối ca | Manual return, không auto-return | Giữ request → keeper confirm; end không nhập kho tự động | Nhân viên/keeper | StaffSupply/Workday | Không đổi; lifecycle BLOCKED |
| Yêu cầu thông thường | Dễ nhầm với chứng từ vật tư | Thêm mô tả hỗ trợ/phối hợp, giữ loại/người nhận hiện có | Người có IR_CREATE | Internal request | Copy sửa; runtime stock NOT_RUN |
| Cấp nhiều phòng | Tiêu đề chung; HK có thể thấy action nếu có MR_CREATE | Nhãn riêng, chặn HK thường ở UI và generic/bulk backend create | Supervisor/OM/keeper + quyền | Documents | Gate đã sửa; thiếu grants phù hợp |
| Kho năm nhóm | Không có lọc nhóm trên màn tồn kho | CategoryId từ quan hệ thật, lọc trước phân trang | Người có INVENTORY_VIEW | Insights/Stock | SQL projection + browser PASS |
| Tài sản đơn lẻ | “Thêm tài sản” | “Thêm tài sản cố định”; giữ code/type/branch validation | Người có ASSET_MANAGE | Assets | Đổi nhãn, không đổi service |
| Tài sản nhiều phòng | “Ghi nhận nhiều phòng” | Nhãn rõ và preview số mã đã nhập | OM được cấp quyền | Assets | UI regression PASS |
| Chi tiết phòng | GOOD bị lọt qua generic label | Dùng assetConditions, giữ FAULTY/UNDER_REPAIR, ba phần dữ liệu cũ | Người được xem phòng | Rooms | Browser mock PASS |
| Phân quyền | Refill và room request dễ lẫn | HK route riêng; Maintenance theo work; room creator role gate cộng quyền hiện có | Từng vai trò | Access/Requests/Documents | Negative SQL PASS; room creator BLOCKED |

## C. Root Cause Analysis — ISSUE-01–11

| Issue | Nguyên nhân đã kiểm tra / giới hạn | Sửa và vị trí source | Bằng chứng, ảnh hưởng |
|---|---|---|---|
| 01 | rooms.tsx gọi generic label/Badge; ui.tsx thiếu condition của asset trong khi asset-presentation.ts đã có | ui.tsx tái dùng assetConditions và thêm status inventory thực; api.ts sửa error Việt hóa và ba chuỗi lỗi mojibake | Room browser test giữ nguyên mã/tên, GOOD/FAULTY/UNDER_REPAIR đúng nhãn; không sửa enum/data |
| 02 | MATERIAL_REQUEST, DocumentService và V3 receive đã tồn tại; thiếu lối UI/service đầu ca không phụ thuộc V2 | RequestWorkflowService.RefillOptions.cs mở rộng service cũ, contracts/controller; personal-material-request.tsx | PersonalMaterialsZeroHoldingsCanRequestAndRetryWithoutIssuance PASS; không service/table song song |
| 03 | RefillOptions cũ đòi đúng một StaffSupplyAllocation mở nối WORKING duty; live user không có allocation. CreateRequest nghe compact:shift-required, tăng revision; api phát chính sự kiện này khi ACTIVE_SHIFT_REQUIRED, tạo feedback loop | Bỏ allocation predicate; WorkdayAuthority + ShiftCommandAccess + current duty. Bỏ listener phản hồi lỗi; options useQuery realtime=false, retry chủ động | SQL eligible/denials PASS; browser 400/403 phát 20 sự kiện + focus vẫn chỉ một request trước retry |
| 04 | Component nhận/trả đặt ở lịch quản lý, không phù hợp điều hướng HK | personal-materials.tsx tái dùng ShiftSupplyBalances/MaterialHandovers; mount tại housekeeping-personal/personal-overview/requests | Browser workspace xác nhận own userId, không fetch workday management |
| 05 | Quyền MR_CREATE của HK có thể mở room request; vai trò quản lý đích lại thiếu MR_CREATE và supervisor bị Access chặn ROOM_VIEW | Gate role tại RequestRoomAllocation và DocumentService.Create kể cả destination kế thừa; form cá nhân chỉ HK + IR_CREATE/MR_CREATE | Negative tests PASS. Không thêm grants; role creator room matrix còn BLOCKED |
| 06 | Thiếu giải thích khác biệt ordinary request và inventory | requests.tsx thêm hướng dẫn tại tab thường; giữ Work INTERNAL_REQUEST | Không xác định defect mutation ở ordinary workflow; chưa chạy SQL assertion riêng AC18 |
| 07 | Tên “vật tư nhiều phòng” giống yêu cầu cá nhân | documents.tsx, room-allocation.tsx đổi nhãn; backend role gate như ISSUE-05 | Target/partial-delivery UI regression PASS; positive creator cần quyết định quyền |
| 08 | Stock API không trả category identity nên UI thiếu lọc | StockRow join reference_values qua CategoryId; owner projection thêm fields; stock.tsx lọc full data trước slice | SQL 5 nhóm/30 item + mock 60 row/3 trang PASS |
| 09 | Tên đăng ký tài sản nhiều phòng chưa rõ, thiếu số lượng preview | assets.tsx/asset-bulk-registration.tsx đổi nhãn và đếm mã nhập | Không giả định lỗi service identity; giữ register-bulk/add/target/idempotency; browser regression PASS |
| 10 | Cấu trúc assets/reusable/events đã có; lỗi chính là condition label dùng chung | rooms.tsx tiêu đề rõ, ui.tsx sửa map | Test có GOOD, FAULTY, UNDER_REPAIR; empty reusable không suy từ kho; event PMS giữ nguyên |
| 11 | Đây là yêu cầu regression, không mặc định mọi module đều lỗi | Giữ dispatch/cycle/PMS/maintenance/accounting; housekeeping-personal tái dùng shiftTime để hiển thị giờ qua ngày | Unit/runtime logic + Compact PASS; full integration fixture thiếu, không lấy kết quả lịch sử thay lượt hiện tại |

**403 cụ thể:** SELECT lúc audit xác nhận Nguyễn Thu Vân có HK_STAFF, account/employment ACTIVE, membership branch/department hiệu lực và IR_CREATE/MR_CREATE/MR_VIEW; assignment 111 WORKING ngày 09/12/2026, ca 960–1500 phút, Asia/Ho_Chi_Minh. Tại thời điểm đọc 15:57 UTC, ca đang hiệu lực, started_at 15:22 UTC, nhưng allocations = 0. Đây là dữ kiện tại thời điểm audit, không cam kết ca vẫn hợp lệ ở mọi thời điểm về sau. Predicate V2 là nguyên nhân phù hợp được xác nhận từ source và dữ liệu; không kết luận cần thêm quyền cho tài khoản này. SQL test dùng người trong fixture khác, không mượn session/tài khoản live.

**Retry:** useQuery có dependency ổn định, cleanup AbortController và clear loading ở cả resolve/reject; không phải thư viện tự retry. Vòng phát sự kiện lỗi → listener revision → fetch là nguồn lặp. Form mới khóa submit đồng bộ bằng ref; network/5xx giữ payload/key, 4xx xác định cho sửa; không polling/focus/notification retry options. Đóng form sau kết quả chưa rõ có cảnh báo kiểm lịch sử; key không được lưu bền qua reload tab. Guard pending initial bảo vệ retry với key mới khi còn yêu cầu đầu ca đang mở; additional cố ý cho phép yêu cầu mới hợp lệ.

## D. Main Business Flow — Luồng hoàn chỉnh

Các sơ đồ mô tả source cuối. Chỉ các bước ghi bằng chứng tại K mới được xem là đã chạy; không coi toàn bộ D1–D15 là live smoke. Prefix API dưới đây là `/api/v2`. Nhận dạng actor lấy từ session, không lấy userId do client gửi để ghi nghiệp vụ.

### D1. Bắt đầu ca và yêu cầu đầu ca

```mermaid
flowchart LR
  A[HK có ca hiệu lực] --> B[Tổng quan cá nhân]
  B --> C[Yêu cầu vật tư đầu ca]
  C --> D[Options từ policy và catalog branch]
  D --> E[MATERIAL_REQUEST DRAFT]
  E --> F[PENDING_APPROVAL]
```

1. HK có session/account/membership/role hợp lệ, IR_CREATE + MR_CREATE, duty WORKING đã bắt đầu; ca qua ngày dùng WorkDate gốc và Covers. Vào ca không tạo INITIAL.
2. Bấm yêu cầu, chọn kho trong branch, item policy CONSUMABLE/REUSABLE đang active, quantity >0, reason hợp lệ. Số dư 0 được phép; reusable phải nguyên đơn vị.
3. POST requests/materials chạy Atomic + StaffSupplies lock; Create/Line/submit cũ; audit lưu AssignmentId/Initial; thông báo keeper. DRAFT → PENDING_APPROVAL; không allocation/holding/movement mới.
4. Sai quyền/ca 403; item/kho/quantity không hợp lệ 400; initial cùng duty còn pending 409; cùng key/payload trả documentId cũ. Dùng additional cho nhu cầu mới. Bảng tái dùng: inventory_documents/lines, document_events, audit_logs, notifications; đọc workday_assignments/shifts, memberships, policies và lifecycle.

### D2. Thủ kho duyệt và xuất vật lý

```mermaid
flowchart LR
  A[PENDING_APPROVAL] --> B{Thủ kho quyết định}
  B --> C[APPROVED đủ hoặc một phần]
  B --> D[REJECTED hoặc NEEDS_INFORMATION]
  C --> E[ISSUE DRAFT từ nguồn đã duyệt]
  E --> F[POSTED: giảm kho]
```

1. Keeper cùng branch, MR_APPROVE_L1 và STOCK_ISSUE_POST, ca hiệu lực khi command yêu cầu, khác requester. Dùng chứng từ hiện có `/documents/{id}/actions/{command}` và derive source.
2. Duyệt lượng từng line không ghi kho. Derive ISSUE rồi post; service recheck approved remainder, available stock, batch condition và source.
3. Request có thể PARTIALLY_ISSUED/FULLY_ISSUED; ISSUE POSTED tạo stock_movements/batch entries. Chưa tăng usable staff holdings. Quá approved/stock, sai owner/branch/version bị từ chối; không bypass bằng direct Move.

### D3. Nhận toàn bộ hoặc từng phần

```mermaid
flowchart LR
  A[ISSUE đã post] --> B[Vật tư chờ nhận thực tế]
  B --> C[Xác nhận lượng thực nhận]
  C --> D[Holding và batch tăng đúng lượng]
  C --> E[Phần chưa nhận vẫn outstanding]
```

1. Request owner trong branch đọc GET supplies/handovers và POST supplies/handovers/{id}/receive; cùng receipt key không credit lặp.
2. Nhận một phần, ghi lý do chênh lệch nếu có; chỉ phần nhận được dùng. Consumable dùng balances/ledger/staff_batch_balances; reusable chuyển transit sang STAFF_HOLDING qua accounting cũ.
3. Sai owner/quá issued bị chặn. Kho không trừ lần hai. UI hiển thị riêng issued/received/outstanding từ API, không suy ra từ approved.

### D4. Dọn phòng và ghi dùng thực tế

```mermaid
flowchart LR
  A[Dispatch đúng tầng và ca] --> B[Accept rồi Start]
  B --> C[IN_PROGRESS]
  C --> D[WorkMaterialUse: lượng dùng thật]
  D --> E[USE ledger và staff batch]
  E --> F[Ảnh và hoàn tất: PENDING_INSPECTION]
```

1. HK được giao CLEANING, CLEANING_EXECUTE; dispatch/provenance/floor rules không đổi. Accept/start kiểm holdings khi operational requirements yêu cầu, không tự cấp hàng.
2. POST work/{id}/actions/{command}; POST supplies/work/{id}/use chỉ được ghi trên work đang được giao, received usable holdings. Không được dùng quá số dư hoặc expired/quarantined batch.
3. USE giảm holding/batch; warehouse không đổi. Retry key giữ kết quả; additional usage có lý do/key riêng. Ảnh/completion/inspection guards giữ nguyên. Legacy reservation history trong ConsumeForAcceptance vẫn được bảo tồn; không diễn giải mọi nhánh lịch sử thành manual use mới.

### D5. Bổ sung giữa ca

```mermaid
flowchart LR
  A[HK trong ca cần thêm] --> B[Initial=false và key mới]
  B --> C[MR và keeper approval]
  C --> D[Physical ISSUE]
  D --> E[Nhận thêm thực tế]
```

1. Cùng điều kiện role/shift/item như D1, bấm Bổ sung vật tư giữa ca; không cần allocation sẵn.
2. Tạo yêu cầu mới qua requests/materials; không bị pending-initial guard, nhưng retry cùng key không duplicate. Approval/issue/receipt như D2–D3.
3. Không tác động công việc hay ca khác; nhận thêm không thay USE cũ. Table/stock effects như D1–D3. Route refills legacy được giữ để đọc/xử lý lịch sử, form mới không gọi nó.

### D6. Inspection PASS, FAIL và REWORK

```mermaid
flowchart LR
  A[PENDING_INSPECTION] --> B[Người kiểm tra có quyền]
  B --> C{Kết quả và findings}
  C --> D[PASS khi đủ readiness guards]
  C --> E[FAIL và REWORK được phân công]
  E --> F[Child work dùng thực tế riêng]
  F --> G[PENDING_REINSPECTION]
  G --> B
```

1. Giữ chức năng giấy/inspection hiện có, quyền INSPECTION_PERFORM và sự độc lập người làm/người kiểm. API work/{id}/inspection-result hoặc actions tương ứng màn hiện có, không tạo trạng thái mới.
2. FAIL không sửa USE cha; phân công/accept/start REWORK theo dispatch; USE con ghi riêng. PASS chưa đủ để bỏ các block/incident khác.
3. work_items/assignments/events và room readiness được service hiện có xử lý; chỉ USE thực làm giảm staff holdings. Chưa chạy lại toàn chuỗi trên SQL integrated fixture.

### D7. Trả một phần và kết thúc ca

```mermaid
flowchart LR
  A[Holding còn lại] --> B[Đề nghị trả]
  B --> C[Keeper xác nhận thực nhận]
  C --> D[Kho tăng đúng lượng và condition]
  A --> E[Kết thúc ca]
  E --> F[Giữ phần chưa trả]
```

1. Owner POST supplies/returns cho balance/position còn khả dụng; request không tăng kho, giữ pending/reserved theo existing service.
2. Keeper + STOCK_RETURN_POST POST supplies/returns/{id}/confirm, kiểm thực nhận và retry. Dirty/damaged/expired không biến thành READY.
3. End qua workday/assignments/{id}/end không tự sweep hàng; return/audit/ledger/batch provenance còn nguyên. Sai actor/quantity/version từ chối. Chưa SQL end-to-end lại.

### D8. Yêu cầu thông thường

```mermaid
flowchart LR
  A[Yêu cầu nội bộ: tab thường] --> B[Loại và nơi nhận đã cấu hình]
  B --> C[INTERNAL_REQUEST DRAFT]
  C --> D[Submit và xử lý theo work actions]
  D --> E[Xác nhận và lịch sử]
```

1. Actor có IR_CREATE/IR_VIEW, chọn type/recipient hiện có; dùng Work INTERNAL_REQUEST, không tạo MR qua form này.
2. Service Work giữ assignment, notification và audit; không thay danh mục request. Lỗi room/asset đi room-issues riêng.
3. Create/submit/processing của request không phải warehouse post; không thêm stock behavior. API /work và /work/{id}/actions/{command}; bảng work_items/events/assignments và cấu hình hiện có. AC18 chưa có assertion SQL mới.

### D9. Cấp reusable cho nhiều phòng

```mermaid
flowchart LR
  A[Supervisor hoặc OM hoặc keeper] --> B{MR_CREATE và ROOM_VIEW hợp lệ}
  B -->|Có| C[Room allocation add hoặc target]
  B -->|Không| X[403: cần review quyền]
  C --> D[MR riêng từng phòng]
  D --> E[Keeper approve rồi ISSUE post]
  E --> F[Reusable positions tại phòng]
```

1. Creator role gate cộng quyền cũ, employment department và branch; HK thường bị từ chối cả generic ReceivingRoomId và bulk. Current live grants chưa đáp ứng positive creator path: BLOCKED, không tự cấp quyền.
2. POST documents/room-allocation giữ REUSABLE eligibility, floor/type filters, add/target, pending-target và key retry. Không dùng fixed assets/consumable làm reusable position.
3. Target được recheck khi issue; positions chỉ tăng sau approved physical post. Không tăng personal holdings. Bảng inventory_documents/lines, room allocation audit và reusable_positions/movements cũ. Nhánh room remediation chuyên biệt giữ workflow riêng, không thay bằng generic create.

### D10. Đăng ký một tài sản cố định

```mermaid
flowchart LR
  A[OM có ASSET_MANAGE] --> B[Thêm tài sản cố định]
  B --> C[Code và type/location thật]
  C --> D[Assets và register event]
```

1. Đúng branch và quyền ASSET_MANAGE, nhập mã/tên/type/room/serial khi có dữ liệu thật; API assets hiện có.
2. AssetService kiểm code và tham chiếu, ghi assets/asset_events/audit. Không tự đặt manufacturer/purchase hoặc overwrite condition tài sản khác.
3. Duplicate/invalid scope bị chặn theo contract cũ; không item, stock_movements hoặc reusable_positions. Lượt này chỉ đổi nhãn UI, chưa execute asset mutation trên SQL.

### D11. Đăng ký tài sản cho nhiều phòng

```mermaid
flowchart LR
  A[Chọn tầng hoặc loại phòng] --> B[Chọn phòng và add/target]
  B --> C[Mã riêng từng thiết bị]
  C --> D[Preview số mã đã nhập]
  D --> E[register-bulk retry theo key]
```

1. ASSET_MANAGE + ROOM_VIEW, đúng branch; mỗi thiết bị có identity riêng, một phòng có nhiều tài sản cùng loại nếu add/target cho phép.
2. POST assets/register-bulk giữ source logic cũ, code/serial do người dùng nhập; preview đếm codes không rỗng, không tự tạo tài sản giả.
3. Conflict identity/target/payload phải được sửa theo lỗi hiện có; retry không tạo trùng. Chỉ assets/events/audit, kho không đổi. Browser regression lọc phòng/retry đã chạy; SQL registration chưa chạy lại.

### D12. Báo hỏng tài sản/đồ dùng phòng

```mermaid
flowchart LR
  A[Phòng thực tế] --> B{Loại sự cố}
  B --> C[Asset hiện có]
  B --> D[Reusable position hiện có]
  B --> E[GENERAL không object]
  C --> F[Room issue workflow]
  D --> F
  E --> F
```

1. Vai trò được báo trong branch/assignment, API work/room-issues hoặc /batch. Asset/reusable phải thực sự thuộc phòng; GENERAL dùng mô tả, không giả object.
2. Giữ route xác nhận/phân công maintenance hoặc reusable replacement; báo lỗi không tự xuất kho/đổi quantity.
3. work_items/events, assets và positions được tham chiếu; không sửa tên/mã DEMO. Invalid object/branch bị chặn bởi service cũ.

### D13. Maintenance có vật tư

```mermaid
flowchart LR
  A[Repair giao cho kỹ thuật viên] --> B[Yêu cầu tại work]
  B --> C[Keeper approve và ISSUE]
  C --> D[Technician receive]
  D --> E[USE thực tế và báo cáo sửa]
  E --> F[Trả phần dư hoặc giữ lại]
```

1. MAINTENANCE_EXECUTE và assignment hiện hành; supplies/work/{id}/requests fallback chỉ own maintenance, không mở quyền HK request hay MR tùy ý.
2. Nhận/dùng/trả qua D3/D4/D7; nhận thêm có thể làm cũ xác nhận vật tư. Kết quả sửa/ảnh/evidence theo maintenance report đang tích hợp.
3. UI kỹ thuật viên giữ hai kết quả hiện có; không tự thêm bước “trưởng đội verify” đã bị UI hiện tại bỏ. Contract service có verify/reopen legacy vẫn giữ, không diễn giải chúng thành nút mới. Kho chỉ đổi lúc issue/return, không lúc USE. Runtime lifecycle còn BLOCKED.

### D14. Maintenance không vật tư

```mermaid
flowchart LR
  A[Assigned maintenance] --> B[Accept và thực hiện]
  B --> C[Không yêu cầu vật tư nếu không cần]
  C --> D[Báo cáo kết quả và ảnh hợp lệ]
  D --> E[Trạng thái theo workflow hiện hành]
```

1. Cùng execution scope D13, không bắt tạo MR, không bắt nhận kit HK. Nếu UI hiện có cần xác nhận không dùng thì xác nhận 0.
2. Evidence/completion rules giữ nguyên; không bypass thiếu ảnh hay assignment. Asset/readiness chỉ thay theo service có sẵn, không ép GOOD.
3. work_items/work events/reports, không stock movement khi không dùng. Unit/UI regression có; full SQL scenario chưa chạy lại.

### D15. Ghi giảm reusable

```mermaid
flowchart LR
  A[Keeper đề nghị hủy] --> B[OM đúng branch quyết định]
  B --> C[REJECTED: giải phóng reserved]
  B --> D[APPROVED: chưa trừ kho]
  D --> E[Keeper khác người duyệt confirm vật lý]
  E --> F[Movement một lần và audit PHYSICALLY_CONFIRMED]
```

1. Giữ authority IR-04: OM active, session/membership/branch hợp lệ, khác proposer; không thêm ROOM_SUPPLY_CONFIG hoặc permission mới.
2. reusable-inventory/write-offs/{id}/decision; keeper + STOCK_ADJUST_POST dùng /confirm. Không đồng nhất status APPROVED với đã hủy vật lý.
3. Pending/approved reserved không được dùng cho movement xung đột; retry không giảm hai lần. Audit/positions/movements và inventory document theo service cũ. Sáu OM/keeper browser mock regressions PASS; SQL race/authorization vòng đời chưa chạy lại.

## E. Business Rules — Quy tắc

Các mã PI-BR bên dưới là **đề xuất tham chiếu trong báo cáo**, không giả định là mã BR chính thức của SRS.

| Mã đề xuất | Quy tắc / role / scope | Validation hiện có hoặc mới | Vi phạm / AC |
|---|---|---|---|
| PI-BR01 | Vào ca không auto issue; end không auto return, mọi nhân viên | WorkdayService, StaffSupplyService.Start/End; không sửa | Không phát sinh stock tự động; AC02/27 |
| PI-BR02 | HK zero holdings được request khi ca và quyền hợp lệ | PersonalMaterialAccess/Shift/Items | 403 role/ca, 400 item; AC01/08/09/14 |
| PI-BR03 | Initial pending theo actor + duty không tạo lần hai, additional được phép | Atomic lock, audit PersonalMaterialRequest | 409 INITIAL_MATERIAL_REQUEST_PENDING; AC01/07 |
| PI-BR04 | Cùng actor/key phải cùng payload, server không tin actor client | audit trước payload; session Actor | 409 IDEMPOTENCY_KEY_REUSED; AC03/10 |
| PI-BR05 | Yêu cầu/duyệt không stock; chỉ physical post đổi kho | DocumentService, approval/provenance triggers | Reject missing approval/stock/source; AC03/04/19 |
| PI-BR06 | Chỉ lượng thực nhận dùng được; không vượt received usable holdings | Receive/RecordUse, manual receipt trigger, batch accounting | Sai owner, vượt lượng/expired bị chặn; AC05/06/13/15 |
| PI-BR07 | Không duplicate stock, return thật mới tăng kho theo condition | Operation keys, ledger indexes, source checks | Conflict/retry giữ đúng delta; AC06/27/32 |
| PI-BR08 | Không cross-branch; current membership/role/session bắt buộc | Access, WorkdayAuthority, warehouse policy join | 403 hoặc item unavailable; AC09/31 |
| PI-BR09 | Asset registration không tạo inventory item/position hoặc trừ kho | AssetService, không đổi | Invalid identity/branch bị chặn; AC23/24 |
| PI-BR10 | Room allocation chỉ reusable, creator role cộng quyền; phải approve/issue | RequireRoomAllocationCreator + existing validators | 403 cho HK thường; thiếu grants vẫn chặn; AC17/19 |
| PI-BR11 | Maintenance yêu cầu vật tư chỉ trong own assigned work khi cần | MaintenanceRequestAccess/WorkMaterials | Không dùng route HK; AC14/15/16 |
| PI-BR12 | Ca qua ngày thuộc WorkDate bắt đầu, không giả reset lúc 00:00 | ShiftCommandAccess.Covers và integrated cycle | 403 ngoài cửa sổ; AC28 |
| PI-BR13 | OM decision không granting config, keeper confirm riêng | CanDecideWriteOff + STOCK_ADJUST_POST | Wrong branch/self/expired từ chối; AC32 |
| PI-BR14 | Nhóm kho từ quan hệ CategoryId; labels chỉ presentation | Insight StockRow + stock.tsx | Không tạo nhóm/item giả; AC20–22 |

## F. Role and Permission Matrix — Phân quyền

Mọi quyền dưới đây vẫn qua Access/session/account/membership và branch đang chọn. Có nút không đồng nghĩa được API cho phép. Không thay permission records.

| Chức năng | UI | Backend/quyền | Ownership / branch / ca |
|---|---|---|---|
| Initial/additional HK | HK_STAFF, không OM; IR_CREATE + MR_CREATE | PersonalMaterialAccess: cùng role và hai permissions; WorkdayAuthority + ShiftCommandAccess | Own actor, đúng branch/employment, một ca HK WORKING thực sự bao phủ Now |
| History MR cá nhân | HK có MR_VIEW/MR_CREATE/IR_CREATE | PersonalMaterialAccess + MR_VIEW; CreatedBy=actor, branch, no ReceivingRoomId | Ngoài ca vẫn đọc được; không arbitrary userId |
| Own receipt/holdings/return | HK, technician ở component tái dùng | STAFF_SUPPLY_VIEW OWN / assigned work access và receipt/return owner checks cũ | Không đọc người khác; shift gate khi mutation yêu cầu |
| Duyệt/issue/confirm return | Storekeeper request/fulfillment/return queue | MR_APPROVE_L1, STOCK_ISSUE_POST, STOCK_RETURN_POST + role; independent approval | Same branch, ca theo command; không requester tự duyệt |
| Supervisor dispatch/inspection | Màn giám sát hiện có | CLEANING_ASSIGN, INSPECTION_PERFORM và branch/assignment guards | Floor pair, three shifts, independent inspection giữ nguyên |
| Room request | Supervisor/OM/keeper và MR_CREATE + ROOM_VIEW | Role gate mới cộng hai permissions cũ + department membership | Branch/phòng hợp lệ; HK thường không được; live positive matrix chưa đủ quyền |
| OM asset register | ASSET_MANAGE, bulk thêm ROOM_VIEW | AssetService hiện có | Branch/room/type/code uniqueness; không cần HK ca |
| OM write-off decision | Requests/write-offs theo OM branch | CanDecideWriteOff, không cần ROOM_SUPPLY_CONFIG | Session/membership/role active, khác người tạo |
| Keeper physical write-off | Queue keeper | STOCK_ADJUST_POST + keeper, approved independent proposal | Khác approver, reserved/quantity guards |
| Technician maintenance | Task material request, own receive/use/return; không HK form | MAINTENANCE_EXECUTE + own active assigned MAINTENANCE; fallback hẹp | Không branch-wide MR permission mới; không bắt vật tư khi không dùng |
| Maintenance supervisor | Giữ phân công và quyền review hiện có | MAINTENANCE_ASSIGN/MAINTENANCE_REVIEW tùy action được hỗ trợ | Không nhận HK-specific rights |
| Reception/Owner/Department Head | Điều hướng đã có; không thêm personal panel nếu không HK/technician | Permissions hiện có không sửa | Owner stock response chỉ thêm category fields; PMS API-key boundary không đổi |

**Owner decision cần thiết:** live audit thấy HK có MR_CREATE nhưng supervisor/OM/keeper không có grant đó; Access còn loại HOUSEKEEPING_SUPERVISOR khỏi ROOM_VIEW. Vì vậy chỉ sửa menu hoặc cấp MR_CREATE đơn lẻ chưa chắc mở được room workflow. PL cần chốt vai trò tạo, phạm vi department/branch và chính sách ROOM_VIEW trước một task riêng. Không đề xuất SQL grant hàng loạt trong báo cáo này. Các fixture V3 cũ dùng HK thường để tạo room requests cũng cần port theo quyết định mới trước khi enable lại; không sửa fixture bằng quyền admin.

## G. UI/UX Change Summary

| Màn / đường dẫn | Trước → sau; controls và vai trò |
|---|---|
| Tổng quan cá nhân `#dashboard` của HK | Thêm Vật tư của tôi; hai nút initial/additional; nhận/trả tái dùng. Giờ kết thúc qua ngày dùng shiftTime chung |
| Tổng quan cá nhân chung | Mount PersonalMaterials; component tự giới hạn HK/technician, quản lý không nhận panel không liên quan |
| Vật tư của tôi | Own holdings/handovers/returns; request history 20/trang; requested/approved/issued từ DTO, received/used/returned/remaining qua component cũ |
| Modal đầu/bổ sung ca | Options theo ca/catalog, không allocationId; spinner kết thúc khi lỗi, thông báo Việt, Thử lại chủ động; submit lock/key |
| Yêu cầu nội bộ `#requests` | Tab thường có mô tả; tab vật tư của HK mở workspace cá nhân, keeper vẫn InventoryDocuments; monitoring của các vai trò khác giữ Documents |
| Nhiều phòng | “Yêu cầu cấp đồ dùng cho nhiều phòng”; chỉ creator roles đủ quyền thấy nút; filters/add/target không thay |
| Tồn kho `#stock` | Tất cả + năm nhóm thật: Đồ vải; Đồ dùng tiêu hao phòng; Hóa chất và dụng cụ vệ sinh; Vật tư bảo trì; Đồ dùng phòng dự phòng |
| Tài sản `#assets` | “Thêm tài sản cố định”, “Ghi nhận tài sản cho nhiều phòng”; preview số mã riêng đã nhập |
| Phòng `#rooms` / chi tiết | Tài sản cố định, Vật tư tái sử dụng trong phòng, Sự kiện phòng; nhãn condition Việt, dữ liệu thật giữ nguyên |
| Lịch `#workday` | Panel vật tư cá nhân chỉ HK/MAINTENANCE_STAFF; không mở management schedule cho HK để dùng receipt |

Category membership dùng CategoryId, không dùng mảng tên item. API trả toàn bộ eligible rows trong branch; UI chọn category → search → warehouse/low-stock → sort → slice 25/trang. Đổi nhóm/search reset page; branch/readScope reset category/page/selection. Count trên nút là số itemId phân biệt trong tập stock API của scope, không phải tổng quantity và không phải số kho vật lý. Tất cả không phải category thứ sáu. Button có mặt ở viewport 390px trong test DOM; chưa kiểm bố cục bằng screenshot hoặc thiết bị thực.

Không đổi persisted DEMO names/codes, manufacturer/serial/purchase. Unknown domain codes không được tự coi là GOOD. Localization đã kiểm các condition/status thuộc màn bị ảnh hưởng, không tuyên bố đã audit mọi chuỗi ở mọi module.

## H. API Contract Changes

| Method | Endpoint (prefix /api/v2) | Thay đổi | Role / request | Response / compatibility |
|---|---|---|---|---|
| GET | requests/refill-options?branchId | Modified: bỏ V2 allocation requirement | HK IR_CREATE + MR_CREATE + current duty | assignmentId, departmentId, shiftName, workDate, startedAt, items(itemId/name/unitId/unit/warehouseId/warehouse/classification); **allocationId bỏ** |
| POST | requests/materials | New trong controller/service hiện có | PersonalMaterialRequest: branchId, warehouseId, items[{itemId,quantity}], reason, operationKey, initial=true mặc định | {documentId, alreadyApplied}; 200; Atomic create/lines/submit/audit/notification một transaction |
| GET | requests/materials?branchId&page | New, own request history | HK + MR_VIEW và quyền cá nhân; page>=1 | items[{documentId,documentNo,status,reason,createdAt,lines}], total/page/pageSize=20; line unit/requested/approved/issued; issued quy đổi base quantity về đơn vị dòng yêu cầu; không field nhận/dùng giả |
| GET | requests/types | Modified tên và route refill entry | IR_VIEW và role condition hiện có | code CONSUMABLE_REFILL_REQUEST giữ nguyên, route=materials |
| POST | requests/refills | Unchanged legacy | CreateRefillWorkflowRequest cũ | Giữ backend legacy; frontend mới không gọi; không hứa client cũ dùng options mới vẫn tương thích |
| POST | documents và documents/room-allocation | Tightened creation authority | ReceivingRoomId trực tiếp/kế thừa của MR và bulk cần role creator + quyền cũ | DTO không đổi; HK thường nay 403 ROOM_ALLOCATION_CREATOR_REQUIRED |
| GET | insights/stock, insights/owner/stock | Additive projection | Quyền stock/owner cũ | Thêm categoryId/categoryCode/categoryName; fields lượng không đổi |
| GET/POST | supplies/handovers, handovers/{id}/receive; allocations; returns, returns/{id}/confirm | Reused, không đổi contract | Owner/keeper permissions cũ | Partial receipt/return giữ nguyên |
| GET/POST | supplies/work/{id}/materials, requests, use | Reused | Assigned CLEANING/REWORK/MAINTENANCE theo guards cũ | Không thêm actor parameter; USE không warehouse deduction |
| POST | assets/register-bulk; reusable-inventory/write-offs/{id}/decision và /confirm | Unchanged | Existing scope/identity/IR-04 | Không permission/schema mới |

Validation mới: quantity >0, precision theo SupplyMath, 1–100 items khác nhau, reusable integer, kho/item đủ policy branch, reason theo Output.Reason, key không rỗng. 400: INVALID_REQUEST_QUANTITIES, MATERIAL_ITEM_NOT_ELIGIBLE, SUPPLY_WHOLE_QUANTITY_REQUIRED. 403: PERMISSION_DENIED, REFILL_REQUESTER_REQUIRED, ACTIVE_SHIFT_REQUIRED, ROOM_ALLOCATION_CREATOR_REQUIRED. 409: INITIAL_MATERIAL_REQUEST_PENDING, IDEMPOTENCY_KEY_REUSED; các lỗi entity/version/stock cũ vẫn dùng convention hiện có. Authentication middleware trả 401 cho thiếu session; chưa kiểm HTTP mới trong lượt này.

**Compatibility:** deploy backend/frontend đồng bộ. Tất cả consumer refill-options trong frontend hiện tại đã chuyển sang component mới, nhưng external consumers chưa được kiểm; không thể giữ allocationId bắt buộc vì zero-allocation là trường hợp hợp lệ. Refills POST legacy không bị xóa. Stock fields additive; không thay maps/DI/controller class. History mới chỉ hiển thị own personal MR, management vẫn dùng list/fulfillment cũ.

## I. Database Compatibility

SELECT cuối trên `KienPC\SQL2022 / HotelOpsCompact` xác nhận **57 business tables, 237 FK, 119 checks, 44 table triggers**, **5 active categories/30 active items**, 0 FK/check disabled/untrusted, 0 table trigger disabled. Markers: CompactSchema=3.0.0, HousekeepingDispatch=1.0.0, HousekeepingCycle=1.0.0, WarehouseV2=2.0-demo. Đây là contract integrated hiện tại theo SchemaGate, không dùng counts 234/117/41 của V3 standalone cũ làm chuẩn live.

Tái dùng users/user_roles/memberships/workday_assignments/shifts, inventory_policies/items/reference_values/item_lifecycle_profiles/warehouses, inventory_documents/lines/document_events, notifications/audit_logs, supplies/ledger/batches/reusable positions. Initial context lưu JSON audit hiện có; không thêm enum/document kind/bảng/cột.

V3 nullable configuration_id, hai operation-key indexes, CK_supply_balance_nonnegative/CK_batchentry_source/CK_supply_ledger_kind, TR_supply_balance_scope/TR_supply_stock_provenance/TR_supply_manual_receipt và protections dispatch/cycle giữ nguyên. Ứng dụng đầy đủ vẫn cần integrated contract; bốn SQL test mới chỉ dùng projection/service tương thích trên clone V3 cũ `HotelOpsCompactV3Test20261205109` (41 triggers), không được xem là SchemaGate/full host PASS trên clone đó.

Database test có transaction rollback cho sessions/docs/notification/account test; không migration/seed schema hoặc permission. Không dùng database live để test mutation. Các giá trị NO dưới đây nói về **database người dùng** và thay đổi do task này; không phủ nhận các mutation rollback trong test cô lập.

```text
DATABASE_DATA_CHANGED = NO
DATABASE_SCHEMA_CHANGED = NO
DATABASE_PATCH_FILES_CHANGED = NO
DATABASE_MIGRATION_EXECUTED = NO
DATABASE_PERMISSION_DATA_CHANGED = NO
DATABASE_SEED_EXECUTED = NO
```

Đã đối chiếu SHA-256 tất cả file dưới database với snapshot hash đầu phiên: 0 khác. Patch dispatch đang modified từ trước vẫn giữ nguyên, không tính là sửa của task. Không có host live/login/SQL DML/DDL live trong quá trình thực hiện. SELECT không phải chứng minh database bị đóng băng trước hoạt động của người dùng khác.

Owner giữ trách nhiệm đổi DEMO names, chuẩn hóa codes, bổ sung asset thật cho phòng, bảo tồn IDs/conditions/history và xuất snapshot. Các việc đó **PENDING_OWNER_VERIFICATION**. Không chạm `D:\FinalDbV3.sql`; path này không tồn tại khi kiểm cuối nên không thể tái xác nhận hash cũ, không dựng file thay thế.

## J. Source Change Manifest

Danh sách sau là **toàn bộ 24 source/test files thuộc task**, cũng là danh sách tick commit thủ công cùng báo cáo này. Đường dẫn đầy đủ; không bao gồm user-owned patch.

| File path | Change type | Reason | Issue | AC |
|---|---|---|---|---|
| src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs | Modified | DTO personal request/option | 02/03 | 01/07/09 |
| src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs | Modified | GET/POST materials | 02/04 | 01/12 |
| src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs | Modified | Ca/catalog, atomic MR, pending/key guard, own history, notification | 02–05 | 01/03/07–09/13/14/31 |
| src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs | Modified | Types label/route | 02/06 | 07/17 |
| src/HotelOps.Api/Compact/Services/DocumentService.RoomAllocation.cs | Modified | Room creator role gate | 05/07 | 17/19 |
| src/HotelOps.Api/Compact/Services/DocumentService.cs | Modified | Generic direct/inherited room destination guard | 05/07 | 17/31 |
| src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs | Modified | Real category relationship projection | 08 | 20–22 |
| src/HotelOps.Api/Compact/Services/InsightService.Owner.cs | Modified | Owner stock additive category fields | 08 | 20/22 |
| frontend/src/compact/personal-material-request.tsx | Added | Initial/additional form, stable query/key/retry | 02/03/05 | 01/07/10/11/14 |
| frontend/src/compact/personal-materials.tsx | Added | Personal workspace and history | 04/05 | 12/13/17 |
| frontend/src/compact/housekeeping-personal.tsx | Modified | Mount workspace, shared overnight formatter | 04/11 | 12/28 |
| frontend/src/compact/personal-overview.tsx | Modified | Reuse personal workspace | 04 | 12 |
| frontend/src/compact/requests.tsx | Modified | Replace refill form/loop, HK workspace, ordinary explanation | 02–07 | 10–12/17/18 |
| frontend/src/compact/workday.tsx | Modified | Restrict personal panel roles | 04/05 | 12/14 |
| frontend/src/compact/api.ts | Modified | Vietnamese domain errors, mojibake corrections | 01/03 | 11/25 |
| frontend/src/compact/ui.tsx | Modified | Shared asset/inventory labels | 01/10 | 25/26 |
| frontend/src/compact/stock.tsx | Modified | Category controls before paging | 08 | 20–22 |
| frontend/src/compact/documents.tsx | Modified | Creator role visibility and title | 05/07 | 17/19 |
| frontend/src/compact/room-allocation.tsx | Modified | Room-specific title | 07 | 17/19 |
| frontend/src/compact/assets.tsx | Modified | Fixed asset action titles | 09 | 23/24 |
| frontend/src/compact/asset-bulk-registration.tsx | Modified | Explicit title/identity count preview | 09 | 24 |
| frontend/src/compact/rooms.tsx | Modified | Detail section heading | 10 | 26 |
| tests/HotelOps.Compact.Tests/V3PersonalMaterialTests.cs | Added | Four real SQL service rollback tests | 02/03/05/08 | 01/03/07–09/13/14/17/21/31 |
| frontend/tests/compact-post-integration.test.mjs | Added | Ten browser tests with mocked API | 01–05/08/10 | 10–12/14/20/22/25/26 |
| docs/HotelOps_V3_Post_Integration_Summary.md | Added | Consolidated report A–Q | 01–11 | 01–34 |

Source/test total: **4 added, 20 modified, 0 deleted, +567 / −84 lines** (gồm untracked files, không tính báo cáo). Production: 2 added + 20 modified; test: 2 added. Documentation: 1 added. Config/package/mapping/migration: 0. `git diff --check` PASS; Git có cảnh báo normalization LF→CRLF ở một số file, không phải lỗi whitespace/build.

`git diff --stat` phần tracked của task, loại patch của người dùng (untracked chưa xuất hiện trong git diff):

```text
frontend/src/compact/api.ts                                           10 lines
frontend/src/compact/asset-bulk-registration.tsx                        3
frontend/src/compact/assets.tsx                                        4
frontend/src/compact/documents.tsx                                     3
frontend/src/compact/housekeeping-personal.tsx                          5
frontend/src/compact/personal-overview.tsx                              2
frontend/src/compact/requests.tsx                                     75
frontend/src/compact/room-allocation.tsx                                2
frontend/src/compact/rooms.tsx                                         2
frontend/src/compact/stock.tsx                                        21
frontend/src/compact/ui.tsx                                           14
frontend/src/compact/workday.tsx                                       2
src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs           3
src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs       2
src/HotelOps.Api/Compact/Services/DocumentService.RoomAllocation.cs      3
src/HotelOps.Api/Compact/Services/DocumentService.cs                     2
src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs            6
src/HotelOps.Api/Compact/Services/InsightService.Owner.cs                2
src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs 113
src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs              2
20 tracked task files, 192 insertions(+), 84 deletions(-)
Untracked source/tests: 68 + 39 + 160 + 108 = 375 added lines
```

Existing user changes, không thuộc commit này: `database/patches/20261206_housekeeping_dispatch.sql`, `.impeccable/`, `docs/verification/hotelops-v3/`, `docs/deployment/HotelOps_V3_Docker_Smoke_Fix.md`. Không discard, stage, overwrite hoặc sửa các file đó. Baseline status lưu local để đối chiếu.

## K. Acceptance Test Matrix

Bằng chứng local dưới `%TEMP%\hotelops-post-integration\`, không tạo bộ artifacts lớn trong repo. Các alias: **SQL** = backend-personal-verified.log; **UNIT** = backend-full-verified.log; **UI** = frontend-final-targeted.log; **COMPACT** = frontend-compact-verified.log; **LIVE** = live-readonly-final.log; **DIFF** = đối chiếu database-start.json và git diff --check. Test source nằm ở hai file mới tại J. PASS chỉ chứng minh scenario/method được ghi, không phải mọi role/branch/HTTP path.

| AC | Requirement | Test case | Expected | Actual | Evidence | Status |
|---|---|---|---|---|---|---|
| AC01 | HK zero holdings request | PersonalMaterialsZeroHoldingsCanRequestAndRetryWithoutIssuance | Không cần allocation; MR pending | Không allocation; tạo đúng một MR, retry cùng key giữ ID | SQL | PASS |
| AC02 | Start không issue | Current integrated workday start lifecycle | Không stock delta | Source giữ; SQL fixture dispatch/cycle chưa có | UNIT skip/workday review | BLOCKED |
| AC03 | Request không stock | ZeroHoldings test + invalid warehouse test | Không movement/holding | Stock sum unchanged; không allocation; invalid request không doc | SQL | PASS |
| AC04 | Keeper approve/post | Integrated request→issue chain | Approval riêng post | Chưa chạy chain current contract | Fixture integrated thiếu | BLOCKED |
| AC05 | Receipt credit đúng | Integrated receipt/batch chain | Holding đúng lượng thực | Existing component/service giữ; chưa SQL current chain | COMPACT chỉ UI partial | BLOCKED |
| AC06 | Partial không trừ hai lần | V3 partial handover browser + SQL lifecycle | Credit thực, không double stock | Browser payload/key pass; SQL delta chưa chạy lại | COMPACT | BLOCKED |
| AC07 | Mid-shift V3 | Initial=false SQL + UI additional | MR mới hợp lệ, không stock | Doc thứ hai và context đúng; retry giữ key | SQL/UI | PASS |
| AC08 | Sửa eligible 403 | Audit predicate + ZeroHoldings options | Eligible có options | SQL options pass với no allocation; không login user live | SQL + live audit C | PASS |
| AC09 | Giữ unauthorized 403 | RejectRoleBranchAndInactiveAccount | Deny bad branch/account/role | 403; expired duty ACTIVE_SHIFT_REQUIRED | SQL | PASS |
| AC10 | Không loop | Terminal 400/403 event/focus test | 1 read trước explicit retry | 20 events + focus không fetch thêm | UI | PASS |
| AC11 | Clear loading/error Việt | Terminal400/403 test | Spinner hết, Thử lại | DOM error Việt + retry count=2 | UI | PASS |
| AC12 | Own workspace HK | HK workspace browser | Nhận/trả từ personal route | Own userId, handovers hiện; không workday admin request | UI | PASS |
| AC13 | Không đọc holdings người khác | RejectRoleBranchAndInactiveAccount bổ sung Supplies.List(other) | 403 | 403 trước đọc danh sách | SQL | PASS |
| AC14 | Technician không HK form | Maintenance role UI + POST service | Không options/submit HK | UI không fetch; service 403 cả options/request | SQL/UI | PASS |
| AC15 | Maintenance materials | Current integrated repair chain | Own work request/use/return | Source giữ; cần full SQL fixture | UNIT/UI chỉ phần logic | BLOCKED |
| AC16 | Maintenance no material | Current no-material repair chain | Không bắt kit/MR | Source giữ; chưa runtime chain | UNIT/UI logic PASS riêng | BLOCKED |
| AC17 | Personal/room riêng | SQL MR no receivingRoom + generic deny | HK không room destination | Document personal không room/sourceWork; room request 403 | SQL + UI | PASS |
| AC18 | Ordinary không stock | Dedicated SQL ordinary request delta | No movement | Chỉ đổi copy; chưa chạy assertion này | Source review không tính PASS | NOT_RUN |
| AC19 | Room approval/issue | Positive current creator/target chain | Approved physical room movement | Thiếu grants creator; không cấp/bypass | F + COMPACT target UI | BLOCKED |
| AC20 | Năm nhóm đúng | SQL stock category + browser60 rows | CategoryId đúng tập | 5 IDs/30 actual items; filter đúng nhóm mock | SQL/UI | PASS |
| AC21 | Catalog unchanged | Final SELECT + SQL projection | 5/30, không catalog write | 5/30; source/data task không chỉnh catalog | LIVE/SQL/DIFF | PASS |
| AC22 | Filter qua paging | Browser60 rows, chọn nhóm từ page2 | Page1, item cuối vẫn có | 12 rows/1page, item58 thấy, search còn1 | UI | PASS |
| AC23 | Assets không kho | Register SQL no-stock delta | No movement/item | Service không sửa; chưa mutation test lại | Existing source only | BLOCKED |
| AC24 | Bulk valid identities | Existing compact bulk browser regression | Mã thật/filter/retry giữ | Browser mock lọc/selection/key pass; không chứng minh concurrent SQL identity | COMPACT | PASS |
| AC25 | Vietnamese business labels | Condition unit + room browser | Không raw conditions | GOOD/FAULTY/UNDER_REPAIR và group summary Việt | COMPACT/UI | PASS |
| AC26 | Room data/condition | Room details browser | IDs/codes/FAULTY/repair giữ | Mã DEMO gốc, empty reusable, event gốc giữ | UI | PASS |
| AC27 | End không auto-return | Current end SQL lifecycle | Holding remains | V3 unit/structural pass riêng; SQL end chưa chạy | COMPACT + fixture limit | BLOCKED |
| AC28 | Overnight | HousekeepingOvernightRuntimeTests + scheduling UI | WorkDate gốc qua midnight/year | Boundary/start-date/runtime unit pass; không live ca mutation | UNIT/COMPACT | PASS |
| AC29 | Inspection/REWORK | Full integrated dispatch→inspection chain | Parent/child/readiness đúng | Pure transitions/UI pass; end-to-end chưa có fixture | UNIT/COMPACT | BLOCKED |
| AC30 | PMS và refresh | PmsIntegrationAccessTests + room event UI | Auth/sync/readiness đúng | Key/route unit và event display pass; external simulator sync chưa chạy | UNIT/UI | BLOCKED |
| AC31 | Cross-branch deny | SQL options other branch + foreign warehouse | Deny/no doc | 403 branch; 400 item warehouse; doc unchanged | SQL | PASS |
| AC32 | Write-off authority | OM/keeper 6 browser cases | Decision riêng physical | UI mock pass; SQL authority/race chưa chạy lại | COMPACT | BLOCKED |
| AC33 | Không production DB change | Command audit + SELECT final | Chỉ đọc live | Không host/login/DML/DDL live; tests target cô lập | LIVE + commands | PASS |
| AC34 | Không patch/schema change | SHA256 mọi database file đầu/cuối + diff | 0 task changes | 0 hash khác; user patch giữ nguyên; không migration | DIFF | PASS |

**Tổng: 34 = 21 PASS + 0 FAIL + 0 SKIPPED + 12 BLOCKED + 1 NOT_RUN.** Đây là tổng AC, không phải tổng xUnit/Node. AC BLOCKED có thể có một số test con PASS; không nâng thành PASS toàn luồng.

Lệnh đã chạy (root repo trừ frontend):

```powershell
dotnet restore HotelOps.slnx
dotnet build HotelOps.slnx --no-restore
# Test chung: không đặt các biến fixture HOTELOPS_*.
dotnet test HotelOps.slnx --no-build --logger 'console;verbosity=normal'
# Riêng test service, process-local, tuyệt đối không dùng HotelOpsCompact:
$env:HOTELOPS_V3_TEST = 'Server=KienPC\SQL2022;Database=HotelOpsCompactV3Test20261205109;Integrated Security=True;TrustServerCertificate=True'
dotnet test HotelOps.slnx --no-build --filter 'FullyQualifiedName~PersonalMaterials' --logger 'console;verbosity=normal'
Remove-Item Env:HOTELOPS_V3_TEST
# Từ frontend:
npm.cmd run build
node --test tests/compact-post-integration.test.mjs
npm.cmd run test:compact:ci
npm.cmd test
# Từ root:
git diff --check
```

| Kiểm chứng | Kết quả cuối | Evidence |
|---|---|---|
| Restore | PASS, up to date | restore.log |
| Backend build | PASS, 0 warnings/errors | build-verified.log |
| Backend full không SQL env | 540 total: 404 PASS, 136 SKIP, 0 FAIL | backend-full-verified.log |
| New isolated service SQL | 4 PASS / 0 FAIL | backend-personal-verified.log |
| Frontend build | PASS, 2 SignalR annotation warnings | frontend-build-verified.log |
| Focused browser (mock API) | 10 PASS / 0 FAIL | frontend-final-targeted.log |
| Compact CI | 66 PASS / 0 FAIL | frontend-compact-verified.log |
| Full frontend | 3.868 total: 3.867 PASS / 0 FAIL / 1 SKIP; 1.219 giây | frontend-full-verified.log |
| Live read-only contract/catalog | 57/237/119/44, 5/30, integrity protection counters 0 | live-readonly-final.log |
| HTTP/password login / manual visual / external PMS / Docker | NOT_RUN | Không host live; task không đổi deployment |

136 xUnit SKIP gồm tests có environment-conditional fixture và legacy skip; bốn personal tests nằm trong skip khi chạy full không SQL env, sau đó chạy riêng PASS. Không cộng thành “408 PASS toàn SQL” hoặc nói 136 đều đã được thay thế. Những integration tests đang có skip reason trong console log; chưa provision fixture current contract. Clone V3 cũ chỉ đủ các projection mới; clone Simulation thiếu cycle/duty phù hợp. Không chạy migration hoặc dựng fixture bằng sửa schema trái scope.

Lỗi trong quá trình làm được giữ trong log local: compile thiếu `=>` và lambda await đã sửa; SQL đầu 2 pass/1 fail do EF không translate filter sau record projection, sửa filter warehouse trước select và chạy lại pass; browser đầu lỗi locator kỳ vọng khác text/exact summary, sửa test chứ không che lỗi source; sandbox build esbuild Access denied được xử lý bằng chạy ngoài sandbox sau approval, không thay execution policy hoặc package. Không coi các lần lỗi đó là PASS; bảng trên dùng lượt cuối. Không có auto-review rejection còn tồn đọng.

Frontend có một skip: `NOT_RUN_AUTHORIZATION_REQUIRED: target provider positive admission needs mounted browser effects`, thuộc kiểm tra AuthProvider legacy cần mounted revalidation thay vì SSR. Chuỗi lý do cũ “browser startup is not authorized” trong test không phải một yêu cầu cấp phép đang chờ trong phiên này: các browser tests khác đã được chạy. Không sửa test legacy ngoài scope hoặc tính skip thành PASS; không tuyên bố nó được bao phủ hoàn toàn bởi các test Compact mới.

Phân loại đủ 136 skip theo reason thực tế của lượt backend cuối (không suy từ Counters):

| Nhóm fixture / lý do | Số skip | Cách xử lý trong task |
|---|---:|---|
| V3 isolated (`HOTELOPS_V3_TEST`) | 75 | Không đặt env trong full suite; 4 test personal mới chạy riêng pass, không gọi 71 còn lại pass |
| FinalDB-derived dispatch rollback | 21 | Chưa có fixture current contract phù hợp |
| CycleTest20261207 rollback | 15 | Không có clone được yêu cầu, không tự migrate |
| WorkdayTestAuto backed-up clone | 7 | Không provision fixture legacy trong scope này |
| V3 concurrency commit fixture | 7 | Không dùng rollback clone hoặc live thay thế môi trường multi-session riêng |
| TaskSupplies receipt fixture | 5 | Thiếu fixture receipt chuyên biệt |
| Dispatch concurrency commit fixture | 2 | Thiếu clone concurrency riêng |
| MaintenanceLead API fixture | 1 | Test-Backend.ps1 fixture riêng chưa chạy |
| WorkdayTestAccount fixture | 1 | Chưa provision account-test database |
| Worker API fixture | 1 | Test-Worker.ps1 chưa chạy trên isolated API fixture |
| Shift notice audit fixture | 1 | Không đặt HOTELOPS_SHIFT_NOTICE_TEST |

Lượt Compact CI và full frontend được khởi động trước sửa cuối việc hiển thị đơn vị lịch sử. Sau sửa này, backend build/full/SQL tests, frontend build và 10 focused browser tests đã chạy lại trên source cuối. Không diễn giải lượt suite bắt đầu sớm hơn thành một lần full suite mới sau sửa; không lặp toàn suite khi delta đã được kiểm ở test liên quan. Chưa có SQL case lượng đã xuất khác 0 với đơn vị quy đổi lịch sử; query translation và hiển thị đơn vị đã được kiểm, đây là giới hạn của test mới.

## L. Regression Impact — Ảnh hưởng các DEV

Chưa checkout hoặc kiểm các nhánh riêng của DEV khác; bảng này đánh giá source đang ở main và diff của task, không chứng nhận mọi nhánh tương thích. Mọi DEV cần review diff và phối hợp deployment frontend/backend cho options DTO mới. Không có bước merge/pull tự động.

| Module | Ảnh hưởng / interface / vùng dễ conflict | Đồng bộ cần làm và evidence | Rủi ro còn lại |
|---|---|---|---|
| Warehouse | Trực tiếp ở stock DTO category fields; post/accounting giữ nguyên | BE2 review InsightService.Inventory/Owner; SQL stock projection và browser lọc PASS | Thấp cho projection; physical chain chưa chạy lại |
| Staff Supply | Personal workspace gọi lại receipt/return APIs; không sửa service ledger | BE2 kiểm bindings, bốn SQL request tests không thay thế receipt tests | Trung bình: fixture integrated thiếu |
| Workday | Đọc duty mới bằng projection và Covers; không thay schedule mutation | BE1 review eligibility/department membership; runtime boundary unit PASS | Multi-duty ambiguity bị từ chối, không tự chọn ca |
| Dispatch | Tái sử dụng rule/WorkdayAuthority, không sửa dispatch mapping | BE1 giữ patch user-owned; dispatch evaluator và browser PASS | Chưa SQL integrated dispatch chain |
| Overnight Cycle | Dùng Covers và shiftTime có sẵn | BE1 kiểm ca qua ngày; unit tuần/năm và UI cycle PASS | Chưa HTTP qua midnight với host thật |
| Inspection | Không đổi controller/service; personal work UX vẫn theo work drawer | BE1 kiểm independent inspection với fixture có floor provenance | Lifecycle BLOCKED |
| REWORK | Không đổi child use/completion | BE1/BE2 chạy lại child USE/parent invariants sau provision test | Lifecycle BLOCKED |
| Maintenance | HK form bị chặn, task-specific fallback và receive/return giữ | BE2 kiểm kỹ thuật viên với assigned work; UI/unit quyền PASS | Repair chain có/không vật tư chưa chạy lại |
| Room Issue | Giữ GENERAL/asset/reusable và specialized remediation | Hai DEV phân biệt generic room gate với request phát sinh từ remediation | Specialized flow cần SQL regression |
| Asset Management | Đổi title/preview; shared ui labels sửa | BE2 review code/serial input và branch behavior; browser room/bulk PASS | Asset SQL mutation và concurrency chưa chạy lại |
| PMS Integration | Không thay key/auth/routes/events; room label dùng chung | BE1/Owner chạy sync trên môi trường cô lập; key/route unit PASS | External sync/readiness NOT_RUN |
| Booking Simulator | Không sửa source/config | Chủ module chạy simulator→API trên test host riêng | NOT_RUN; không dùng live để có kết quả |
| Notifications | Submit dùng cùng operationKey với notification keeper bổ sung, local dedupe theo recipient/key | BE2 review routing branch; SQL assert mỗi recipient chỉ một notice PASS | Chưa kiểm delivery browser/SignalR thật |
| Auth/authorization | Personal role + permission gates; room creator gate là restriction mới | Hai DEV chốt room creator policy; negative SQL role/branch/account/owner PASS | **Cao cho room positive path** do thiếu quyền hiện hành |
| Docker/deployment | Không Dockerfile/workflow/patch/package change; API/UI nên đi cùng release | Release owner build CI sau review; không thêm migration requirement | Docker smoke/GitHub Actions chưa chạy lượt này |
| Internal requests | Giải thích UI, không thay work API/recipient config | BE1 giữ IR types; cùng file requests.tsx dễ conflict | AC18 SQL delta chưa kiểm |

Không thay V1 generated entities, Compact mappings, SchemaGate, permission seeds, DI hoặc kiến trúc project. Shared ui.tsx/api.ts ảnh hưởng các màn khác nên đã chạy Compact CI và full frontend regression, không chỉ test form mới. Giữ các regression skip được công bố, không bật auto-kit hoặc sửa dữ liệu để làm xanh suite.

## M. Manual Demo Guide — Hướng dẫn demo thực tế

**Chưa thực hiện demo live này.** Dùng môi trường kiểm thử có đủ integrated contract và dữ liệu/role/ca hợp lệ do owner provision. Nếu chủ hệ thống tự chọn live sau review thì các thao tác sau là giao dịch thật; không xóa/reset để trả về tổng giả. Không dùng session SQL fixture để thay password login. Username/password và SQL secrets không nằm trong báo cáo.

Tiền đề: backend/frontend cùng phiên bản này; SchemaGate thành công trên contract I; accounts active, role/membership đúng branch; duty HK theo floor pairs/cycle hiện hành; keeper có ca/quyền cho physical commands. Chọn vật tư thực sự đủ tồn và batch còn dùng được; chọn phòng/work thực tế. Số 5/3/2 dưới đây chỉ là mẫu đối soát, không hardcode trong source. Với room allocation D9, dừng nếu quyền chưa được owner giải quyết.

1. **Keeper/OM có INVENTORY_VIEW → Tồn kho (`#stock`)**: bấm Tất cả, lần lượt Đồ vải, Đồ dùng tiêu hao phòng, Hóa chất và dụng cụ vệ sinh, Vật tư bảo trì, Đồ dùng phòng dự phòng. Kiểm item đúng nhóm; search trong nhóm, đổi kho/low stock, sang trang rồi đổi nhóm phải về trang 1. Ghi lượng S của item chọn.
2. **Supervisor → Lịch làm việc**: bố trí ca/tầng theo UI hiện có. **HK → Tổng quan cá nhân (`#dashboard`)**: xác nhận duty đã WORKING và nằm trong giờ ca, kể cả ca đêm thuộc ngày bắt đầu. Không giả có nút Start mới; hệ thống dùng quy trình kích hoạt/đồng bộ ca hiện có. Kiểm không có movement INITIAL do vào ca.
3. **HK → Tổng quan cá nhân → Vật tư của tôi → Yêu cầu vật tư đầu ca** khi chưa có số dư: chọn kho, item, số lượng 5, reason; gửi. Modal đóng, lịch sử có request pending. Stock còn S, usable holdings chưa tăng. Gửi lại initial khi còn pending phải báo lỗi rõ; không spinner vô hạn.
4. **Keeper → Yêu cầu nội bộ → Yêu cầu vật tư / hàng đợi cấp phát**: mở MR, duyệt 5 hoặc thử duyệt một phần theo nhu cầu thật. Kiểm stock vẫn S; HK không có quyền duyệt.
5. **Keeper → chứng từ từ MR đã duyệt**: tạo ISSUE từ nguồn approved, xác nhận post riêng. Stock S−5. Lưu MR/ISSUE IDs; không xuất vượt approved hoặc qua thao tác Move thay thế.
6. **HK → Vật tư của tôi → Vật tư chờ nhận thực tế**: nhận 3, kiểm outstanding 2; nhận thêm 2, outstanding 0. Holdings tăng 3 rồi 5; stock vẫn S−5. Ghi chú chênh lệch nếu có; retry cùng key không credit trùng.
7. **HK → Dọn phòng & làm lại (`#cleaning`)**: nhận/start công việc được supervisor giao đúng floor/duty. Giữ active-work và readiness guards, không giả tự phân công qua request vật tư.
8. **HK → chi tiết work → Vật tư thực tế sử dụng**: khai báo dùng 2, evidence/ảnh theo UI; holding 5→3, kho vẫn S−5. Submit hoàn tất để chờ kiểm tra, không tự kết luận phòng READY.
9. **HK → Vật tư của tôi → Bổ sung vật tư giữa ca**: tạo request mới 2 với lý do riêng; keeper approve/post; nhận thực tế. Holding 3→5, kho S−7. Cùng key retry không tạo MR khác; initial/additional không trở thành enum mới.
10. **Inspector/supervisor được cấp quyền → công việc/kiểm tra phòng**: ghi FAIL/finding thực, phân công REWORK. HK nhận/start work con, ghi dùng 1 trên con (holding 5→4), không ghi lại USE cha. Evidence/completion của con theo UI.
11. **Inspector độc lập → kiểm tra lại**: PASS khi thực tế đạt; giữ các incident/block/readiness còn lại, không tự sửa database để ép READY. Ghi work/inspection IDs.
12. **HK → Vật tư của tôi → Đề nghị trả**: chọn GOOD 2 từ phần còn giữ. Đề nghị không tăng kho và chưa giảm số dư đã xác nhận trả; kiểm pending/available theo response.
13. **Keeper → Nhận trả vật tư từ nhân viên → Xác nhận nhận trả**: thực nhận 2. Holding 4→2; kho S−7→S−5. Điều kiện DIRTY/DAMAGED/EXPIRED phải vào đúng trạng thái, không nhập thành READY. Retry không tăng lần nữa.
14. **HK/quy trình Workday hiện có → Kết thúc ca** sau xử lý work guards: giữ 2 còn lại; không tự trả kho. Không ép đóng ca đang có công việc mà service chưa cho kết thúc.
15. **Nhân viên có IR_CREATE → Yêu cầu nội bộ (`#requests`) → Yêu cầu thông thường**: chọn loại/người nhận đã cấu hình, submit/xử lý; không tạo ISSUE. Kiểm movement delta riêng; bước này chưa được test SQL trong task.
16. **Creator room đã được owner chốt quyền → Yêu cầu vật tư → Yêu cầu cấp đồ dùng cho nhiều phòng**: chọn reusable, lọc tầng/loại phòng, thử add/target; keeper approve/post; chỉ lúc post mới có room positions. **Hiện positive path BLOCKED bởi quyền**, không dùng tài khoản admin hoặc HK để bypass.
17. **OM → Tài sản (`#assets`) → Tài sản cố định → Thêm tài sản cố định**: nhập code thật duy nhất, type/location hợp lệ và serial nếu có; kiểm asset/event, không có warehouse item hoặc stock delta.
18. **OM → Ghi nhận tài sản cho nhiều phòng**: chọn phòng/type/add hoặc target, nhập mã riêng từng thiết bị, đối chiếu preview với số thiết bị thật. Retry an toàn theo existing bulk contract; không bịa purchase/manufacturer, không thay condition tài sản cũ.
19. **Vai trò được phép → Phòng (`#rooms`) → chi tiết → Báo sự cố**, hoặc màn Sự cố phòng hiện có: chọn asset/reusable thật hoặc GENERAL không object. Kiểm ba phần assets/reusable/events, tình trạng Hỏng/Đang sửa vẫn đúng; báo lỗi không tự stock mutation.
20. **Maintenance supervisor phân công → technician mở work MAINTENANCE**: scenario không vật tư hoàn thành với report/evidence hợp lệ mà không tạo MR; scenario cần vật tư dùng Yêu cầu vật tư cho công việc → keeper approve/post → receive/use/return. Technician không thấy initial/refill HK. Giữ các kết quả và quyền verify/reopen thực tế của UI hiện hành; không thêm bước verify giả. Kiểm stock delta riêng từng issue/return.

Bổ sung regression IR-04: keeper đề nghị hủy 1 DAMAGED, OM cùng branch khác người tạo approve; stock chưa giảm. Keeper khác người duyệt confirm thực tế, stock/position giảm đúng 1; retry không giảm tiếp. Nhánh reject riêng giải phóng reserved; OM không có nút physical confirmation hoặc cấu hình kho mới. Thực hiện trên test data hợp lệ, không đánh dấu đồ thật hỏng chỉ để có demo.

## N. SRS and Project Documentation Impact

Không sửa SRS chính thức trong task. Chưa xác nhận được authoritative Use Case IDs đủ chi tiết cho toàn bộ yêu cầu; không gán số UC giả. Có thể map ở mức feature đã được AGENTS.md xác định: **FE-04 Housekeeping, FE-05 Inspection, FE-06 Incident/Maintenance, FE-07 Asset, FE-08 Inventory, FE-09 Material Requests, FE-11 Task Assignment, FE-12 Work-Time, FE-13 Internal Requests, FE-14 Notifications, FE-15 Audit**. FE không được diễn giải là UC ID.

| Tài liệu PL cần cập nhật | Nội dung đề xuất và nguồn trong báo cáo |
|---|---|
| Main Business Flow / Activity Diagram | D1–D15; request/approval/issue/receipt/use/return là các bước riêng; không auto-kit |
| Use Case Diagram / Use Case Specification | HK initial/additional/own workspace; room creator role tách riêng; mapping UC IDs do PL xác nhận |
| Business Rules | E; key retry, initial pending/duty, policy eligibility, no stock until physical post |
| Sequence Diagram | Controller → RequestWorkflowService → Atomic/DocumentService → audit/notifications; receipt/accounting cũ |
| State Transition Diagram | Giữ MATERIAL_REQUEST states hiện có, initial/additional chỉ audit context; không thêm document kind/status |
| Role/Permission Matrix | F và blocker MR_CREATE/ROOM_VIEW; chốt supervisor/OM/keeper creator, branch/department, không grant rộng |
| API Specification | H: options response bỏ allocationId, GET/POST materials mới, stock DTO additive, room create 403 mới |
| Data Dictionary | audit JSON PersonalRequestContext và DTO category fields; không đổi persisted dictionary/enum |
| ERD | **Không cần thay ERD** cho task này; không bảng/cột/FK mới |
| Test Specification | K và hai test files; bổ sung integrated lifecycle fixture, port room-request fixtures cũ sau chốt quyền |
| Deployment Guide | Backend/frontend đồng phiên bản, không migration mới; không nhầm standalone V3 với integrated 44-trigger contract |
| User Guide | M; vị trí Vật tư của tôi, năm nhóm kho, mã tài sản thật và điều kiện pending/retry |

## O. Final Handoff — Bàn giao

Baseline và HEAD cuối đều **2134595ddd1c716252eca390cbc9c8f8d3feab4c**, nhánh main; không stage/commit/push/pull/reset hoặc đổi nhánh. Working tree giữ 20 file tracked source của task, 4 file source/test mới và một báo cáo mới; patch dispatch cùng các artifacts user-owned vẫn nguyên trạng. Không coi trạng thái dirty là lỗi cần tự dọn.

**GitHub Desktop:** tick chính xác **25 đường dẫn ở bảng J** (24 source/test + báo cáo). Không tick hàng loạt docs/verification hoặc toàn bộ Changes. Review diff chung DocumentService, RequestWorkflowService, InsightService, requests.tsx, ui.tsx và api.ts với BE1/BE2 vì đó là các điểm giao nhau. Không chỉ commit UI mà bỏ DTO/controller/service hoặc tests.

Không đưa vào commit này: `.impeccable/`, `docs/verification/hotelops-v3/`, `docs/deployment/HotelOps_V3_Docker_Smoke_Fix.md`, `database/patches/20261206_housekeeping_dispatch.sql` (tất cả user-owned từ trước); logs/temp/TRX/screenshots, secrets, session tokens, private snapshots. Quyết định commit thay đổi cũ thuộc chủ dự án, không có yêu cầu xóa chúng.

Recommended commit message:

```text
fix(hotelops): complete manual housekeeping material flow and V3 UI integration
```

Trước release, các DEV cần review/commit thủ công, chạy CI trên source được chọn, dùng database kiểm thử đã provision đủ contract I và chạy lại AC BLOCKED. Deploy frontend/backend cùng phiên bản vì options DTO đã đổi; không chạy patch mới hoặc nhập snapshot vì task không có schema change. Không khởi động current API trên clone V3 41-trigger để né SchemaGate.

Owner/PL cần chốt room creator authorization bằng một quyết định riêng; nếu phải đổi grants hoặc policy ROOM_VIEW, triển khai dưới scope được phê duyệt, không coi đây là yêu cầu cho Codex tự sửa SQL. Owner tự quản lý SSMS asset cleanup/population/snapshot, giữ IDs và audit history; chưa có bằng chứng hoàn tất.

Readiness: **code sửa lỗi trọng tâm có build và focused verification, sẵn sàng review có điều kiện; chưa sẵn sàng tuyên bố nghiệm thu tích hợp toàn bộ hoặc deploy production.** Không dùng kết quả test lịch sử Round03 thay cho current integrated runtime. Full password login, real HTTP, external PMS/Booking Simulator và Docker smoke vẫn phải được chạy trên môi trường phù hợp trước kết luận release.

## P. Changelog

| Nhóm | Thay đổi thực tế / issue / source / bằng chứng |
|---|---|
| ADDED | PersonalMaterialRequest/PersonalMaterialOption, GET/POST requests/materials, current-duty/catalog options, own history và UI workspace (02–05; contracts/controller/RefillOptions + hai component mới); SQL4/UI10 PASS |
| ADDED | Category identity trong stock DTO và năm nút nhóm thật (08; InsightService.Inventory/Owner, stock.tsx); SQL projection/UI filter PASS |
| CHANGED | Refill options không trả allocationId; consumer UI dùng assignment context (02/03); coordinated release required |
| CHANGED | Role gate room creator ở bulk/generic/inherited destination (05/07); negative SQL PASS, positive permission blocker giữ nguyên |
| CHANGED | Fixed asset titles/preview, room heading và status maps (01/09/10); Compact66 + room test PASS |
| FIXED | V2 allocation circular dependency, 403 event fetch loop, loading/error/retry state (02/03; RefillOptions/requests/personal form); SQL + terminal400/403 tests PASS |
| FIXED | Dedupe keeper notice bằng operationKey chung với submit; SQL mỗi recipient một notice PASS |
| FIXED | Query warehouse filter trước projection để EF translate; foreign warehouse/stock SQL PASS |
| REMOVED | Listener compact:shift-required trong CreateRequest; form refill V2 khỏi UI mới; personal panel không liên quan ở lịch quản lý. Không xóa refills legacy API/history hoặc helpers kế thừa |
| PRESERVED | Receipt/use/partial return/accounting, dispatch/cycle, inspection/REWORK, maintenance, PMS/Simulator, IR-04, asset identity, notification scope, current schema/grants. “Preserved” là phạm vi source giữ; coverage thực tế theo K |
| NOT IMPLEMENTED | Permission/policy thay đổi để mở room creator, owner asset data cleanup, migrations/patches/snapshots, live login/host/deploy. Integrated lifecycle retest còn thiếu fixture |

## Q. Final Status

```text
PROJECT = HotelOps
RELEASE_SCOPE = V3_POST_INTEGRATION
BASELINE_HEAD = 2134595ddd1c716252eca390cbc9c8f8d3feab4c
CURRENT_BRANCH = main
ISSUES_COMPLETED = 01,02,03,04,06,08,09,10_IMPLEMENTED_WITH_TEST_SCOPE_IN_K
ISSUES_BLOCKED = 05_ROOM_CREATOR_PERMISSIONS,07_POSITIVE_ROOM_FLOW,11_FULL_INTEGRATED_RUNTIME
INITIAL_MATERIAL_REQUEST = IMPLEMENTED_SQL_AND_MOCK_UI_PASS
MID_SHIFT_REPLENISHMENT = IMPLEMENTED_SQL_AND_MOCK_UI_PASS
REFILL_403_ROOT_CAUSE = LEGACY_OPEN_ALLOCATION_REQUIRED_BUT_V3_HAS_NO_AUTOMATIC_ALLOCATION
REFILL_403_FIX = CURRENT_DUTY_AND_BRANCH_CATALOG_NO_HOLDINGS_PREREQUISITE
INFINITE_RETRY_FIX = RESPONSE_EVENT_FETCH_LOOP_REMOVED_TERMINAL_ERRORS_STOP
PERSONAL_MATERIAL_WORKSPACE = IMPLEMENTED_REUSE_OWN_RECEIPT_RETURN_HISTORY
VIETNAMESE_LOCALIZATION = AFFECTED_ASSET_INVENTORY_ERRORS_VERIFIED
WAREHOUSE_CATEGORY_TABS = PASS_REAL_CATEGORY_RELATION_FILTER_BEFORE_PAGINATION
ROLE_AUTHORIZATION = NEGATIVE_SQL_PASS_ROOM_CREATOR_POLICY_BLOCKED
NORMAL_REQUEST_FLOW = EXISTING_SERVICE_PRESERVED_COPY_UPDATED_SQL_DELTA_NOT_RUN
MULTI_ROOM_REUSABLE_ALLOCATION = ROLE_BOUNDARY_ENFORCED_POSITIVE_PERMISSIONS_BLOCKED
FIXED_ASSET_REGISTRATION = UI_CLARIFIED_EXISTING_SERVICE_PRESERVED_SQL_RETEST_BLOCKED
ROOM_DETAILS = MOCK_BROWSER_PASS_IDENTITIES_CONDITIONS_EVENTS_PRESERVED
HOUSEKEEPING_DISPATCH_REGRESSION = UNIT_AND_MOCK_UI_PASS_FULL_SQL_BLOCKED
OVERNIGHT_CYCLE_REGRESSION = UNIT_BOUNDARIES_AND_MOCK_UI_PASS
INSPECTION_REWORK_REGRESSION = UNIT_UI_PASS_FULL_LIFECYCLE_BLOCKED
MAINTENANCE_REGRESSION = UNIT_UI_PASS_FULL_LIFECYCLE_BLOCKED
PMS_REGRESSION = ACCESS_UNIT_AND_EVENT_DISPLAY_PASS_EXTERNAL_SYNC_NOT_RUN
WRITE_OFF_AUTHORITY_REGRESSION = SIX_MOCK_BROWSER_CASES_PASS_SQL_RETEST_BLOCKED
BACKEND_BUILD = PASS_0_WARNINGS_0_ERRORS
FRONTEND_BUILD = PASS_2_EXISTING_SIGNALR_WARNINGS
BACKEND_TESTS = 404_PASS_136_SKIP_FULL_AND_4_PASS_ISOLATED_SQL
FRONTEND_TESTS = 3867_PASS_1_SKIP_FULL_66_PASS_COMPACT_10_PASS_FINAL_FOCUSED
ACCEPTANCE_TOTAL = 34
ACCEPTANCE_PASS = 21
ACCEPTANCE_FAIL = 0
ACCEPTANCE_SKIPPED = 0
ACCEPTANCE_BLOCKED = 12
ACCEPTANCE_NOT_RUN = 1
SOURCE_FILES_ADDED = 4
SOURCE_FILES_MODIFIED = 20
SOURCE_FILES_DELETED = 0
DATABASE_CHANGED = NO
DATABASE_SCHEMA_CHANGED = NO
DATABASE_PATCH_FILES_CHANGED = NO
DATABASE_PERMISSION_DATA_CHANGED = NO
OWNER_DATABASE_TASKS = PENDING_OWNER_VERIFICATION
GIT_COMMIT_CREATED = NO
GIT_PUSH_PERFORMED = NO
GITHUB_CI_STATUS = NOT_RUN
PRODUCTION_DEPLOYMENT = NOT_PERFORMED
TEAM_INTEGRATION_READINESS = READY_FOR_CONDITIONAL_REVIEW_NOT_FULL_ACCEPTANCE_OR_RELEASE
REMAINING_BLOCKERS = ROOM_CREATOR_AUTHORIZATION_DECISION_AND_CURRENT_CONTRACT_ISOLATED_SQL_FIXTURE
SUMMARY_FILE = docs/HotelOps_V3_Post_Integration_Summary.md
```

## R. FINAL INITIAL KIT / MID-SHIFT REFINEMENT — ISSUE-12–16

Ngày 10/12/2026. Kế thừa nguyên trạng A–Q; **21 PASS / 12 BLOCKED / 1 NOT_RUN tại mục L/Q là lịch sử trước refinement**, không phải kiểm chứng bộ đầu ca mới. HEAD vẫn `2134595ddd1c716252eca390cbc9c8f8d3feab4c`, branch `main`. Không stage/commit/push, không đổi nhánh. Phạm vi hiện tại chưa đủ điều kiện tuyên bố toàn bộ tích hợp READY.

### R1. Thay đổi nghiệp vụ và nguồn số lượng

| Luồng | Trước refinement | Sau refinement |
|---|---|---|
| Đầu ca | Chọn kho, vật tư, tự nhập lượng/lý do | Backend resolve kho, tính bộ cần bổ sung; bảng chỉ đọc theo dụng cụ / tiêu hao vệ sinh / tiêu hao phòng; lý do chuẩn phía server |
| Giữa ca | Cùng form danh sách dọc | Năm nhóm catalog, bảng tên–đơn vị–lượng–chọn, chọn tất cả trong nhóm, tổng hợp lựa chọn xuyên nhóm, lý do bắt buộc |
| Gửi yêu cầu | MATERIAL_REQUEST trên hạ tầng hiện có | Vẫn Create → Line → submit, audit, keeper notifications; không xuất kho, không tạo allocation hoặc holding |
| Cấp/nhận/dùng/trả | V3 manual workflow | Giữ nguyên: duyệt riêng, physical issue riêng, nhận thực tế mới usable, USE độc lập, trả phần còn lại cần keeper confirm |

Đầu ca chỉ phát sinh khi nhân viên bấm Gửi yêu cầu. Không khôi phục kit tự động khi Start, auto-use khi nhận việc hoặc auto-return khi End. Không sửa services của các bước physical receipt/use/return trong refinement.

**Catalog được SELECT trực tiếp** trên `KienPC\SQL2022 / HotelOpsCompact`: 30 items active, 5 categories active; 57 business tables, 237 FK, 119 CHECK, 44 table triggers. FK/CHECK disabled hoặc untrusted = 0; disabled triggers = 0. Các lifecycle/UOM dưới đây giống nhau ở DVBV và DVCT. Mỗi branch có một kho active; kho tầng cũ inactive. Có 0 staff balances và 0 active/current supply norms tại thời điểm đọc. Dữ liệu có thể tiếp tục thay đổi bởi ứng dụng đang chạy của người dùng; đây không phải một snapshot đóng băng.

| Material code | Tên hiện có | Lifecycle | Base / issue unit sử dụng | Quantity source | Quy tắc cuối |
|---|---|---|---|---|---|
| CL-MOP | Cây lau nhà | REUSABLE | P0-EACH / Cái | Chính sách tập trung theo yêu cầu mới; config hợp lệ nếu có | Target 1; trừ usable holdings/pipeline; không tiêu hao tự động |
| CL-CLOTH | Khăn lau | REUSABLE | P0-EACH / Cái | Như trên | Target 3; chỉ dụng cụ cá nhân, không nhập chung linen/đồ phòng |
| DEMO-ITEM-5 | Găng tay dùng một lần | CONSUMABLE | PAIR / Đôi | Chính sách đầu ca 4 đôi | Hiện 4 đôi = 4 base units; dùng theo ledger tiêu hao, phần USED không còn trong số dư để trả |
| DEMO-ITEM-2 | Dầu gội | CONSUMABLE | P0-BOTTLE / Chai | Active/current A norm hợp lệ | **BLOCKED cho kit phòng hiện tại**: A inactive; bản cũ dùng DEMO-EA không khớp chai |
| P0-FILL-BODYWASH | Sữa tắm | CONSUMABLE | P0-BOTTLE / Chai | Active/current A norm | Hiện inactive; vẫn chọn bổ sung theo nhu cầu thực tế |
| P0-FILL-TOOTHBRUSH | Bàn chải đánh răng | CONSUMABLE | P0-EACH / Cái | Active/current A norm | Hiện inactive |
| P0-FILL-TOOTHPASTE | Kem đánh răng | CONSUMABLE | P0-TUBE / Tuýp | Active/current A norm | Hiện inactive |
| DEMO-ITEM-4 | Nước suối | CONSUMABLE | P0-BOTTLE / Chai | Active/current A norm | Hiện inactive; bản lịch sử DEMO-EA không khớp chai |
| P0-FILL-TOILETPAPER | Giấy vệ sinh | CONSUMABLE | P0-ROLL / Cuộn | Active/current A norm | Hiện inactive; không tự áp dụng một cuộn/phòng khi chưa có policy theo loại việc/phòng |
| CL-BLEACH, CL-FLOOR, DEMO-ITEM-6 | Chất tẩy, nước lau sàn, nước lau kính | CONSUMABLE | LITRE / Lít | Chỉ config A hợp lệ cho lượng đầu ca | Không có config active nên không tự thêm vào bộ; vẫn có thể yêu cầu bổ sung bằng lít |

Không dùng tên vật tư hoặc category để suy lifecycle. `WorkingKit` tại `RequestWorkflowService.InitialKit.cs` tập trung duy nhất ba stable codes CL-MOP/CL-CLOTH/DEMO-ITEM-5 cùng expected lifecycle/UOM và mức 1/3/4. Đây là **chính sách ứng dụng mới theo yêu cầu**, không phải khẳng định database đã lưu các số đó. Nếu owner đổi code trong SSMS, cần review policy này; thiếu code/lifecycle/quy đổi thì hiện lỗi cấu hình cho item, không đoán theo tên. Không đổi tên/mã dữ liệu trong task.

Không thêm map code cho sáu amenities: resolve qua config ItemId và category relation thật. Toàn bộ A hiện inactive, nên không đọc snapshot lịch sử thành định mức mới. Đề xuất “mỗi khách một chai/tuýp; một cuộn mỗi phòng” **chưa được áp dụng**: contract không có policy phân biệt thay amenities theo loại CLEANING hay định mức riêng cuộn/phòng. Có đủ UOM không đồng nghĩa đã có định mức nghiệp vụ được duyệt. Chủ dự án cần chốt/cấu hình phần này; không tự bật A hoặc đổi lifecycle để làm xanh tiêu chí.

### R2. Phép tính, phạm vi và an toàn gửi

- Kho: từ options của branch có active duty của actor, policy kho/item active, base UOM active và lifecycle thật. Nếu config A active/current chỉ định duy nhất một kho phù hợp, dùng kho đó; nếu không có config, cần đúng một kho eligible. Không chọn `TOP(1)`, kho có ID nhỏ nhất hoặc mã DEMO-MAIN. Nhiều kho/không có kho → lỗi tiếng Việt và không gửi. BranchId/WarehouseId trong payload là ngữ cảnh cần server kiểm lại, không phải quyền do client cấp.
- Eligibility bổ sung: CONSUMABLE trong AMENITIES/CLEANING, hoặc đúng hai dụng cụ REUSABLE của kit trong CLEANING. Category hiện đủ năm nhóm nhưng LINEN/MAINTENANCE/ROOM_SPARE hiện không có vật tư cá nhân HK hợp lệ theo policy này; vẫn có empty state. Không mở quyền maintenance, linen cá nhân hoặc cấp đồ phòng bằng việc hiện tab.
- Công việc: query `work_assignments.workday_assignment_id` đúng duty, actor và branch; ACTIVE, chưa ended; CLEANING chưa completed/closed, status ASSIGNED/IN_PROGRESS/ON_HOLD, room/type active, turnover khớp phòng. Gom trùng theo room + turnover. Không đếm floor queue, task người khác/ca khác, inspection, REWORK hay việc hoàn tất. CLEANING accept vẫn ASSIGNED theo contract thật, không thêm trạng thái ACCEPTED cho CLEANING.
- Amenities có active A norm hợp lệ: cộng `capacity × per_guest_quantity − USE đã ghi` cho từng room/turnover, chặn âm. Dùng capacity thật; config UnitId phải bằng base unit và đúng kho, không tự quy đổi snapshot sai đơn vị. Nếu chưa có assignment, chỉ lấy `InitialQuantity` khi config đang active/current và hợp lệ. Nếu không có config, phần ROOM không xuất hiện; dụng cụ/găng tay không phụ thuộc có phòng được giao.
- Dụng cụ/găng tay: ưu tiên config A hợp lệ nếu có; nếu không, policy 1/3/4. Khi unit khác expected, chỉ chấp nhận UOM active có `BaseUnitId` trỏ trực tiếp đến base unit thật và `ConversionFactor > 0`. Không suy hai chiếc = một đôi từ tên. Hiện PAIR khớp trực tiếp nên không cần conversion.
- Thiếu hụt = `max(0, target − usable personal holdings − outstanding)`. Consumable holdings dùng lại `StockBatchAccounting.StaffAvailable`: đúng actor/branch, allocation chưa đóng, base unit khớp, batch READY, expiry hợp lệ, trừ reserved. Reusable chỉ STAFF_HOLDING của actor, không đếm DAMAGED/DIRTY/QUARANTINED/IN_TRANSIT; áp dụng shelf-life, missing custody và write-off reservations. Không cộng reusable lặp theo allocation/ca.
- Pipeline theo item/actor/branch, không chỉ yêu cầu mới nhất: PENDING_APPROVAL/NEEDS_INFORMATION lấy requested chưa xuất; APPROVED/PARTIALLY_ISSUED lấy approved chưa xuất; cộng lượng ISSUE đã post nhưng chưa nhận. Lượng nhận lấy ADDITIONAL ledger hoặc reusable RECEIPT movement theo issue line. Chuyển requested→approved→issued→received không cộng bốn lần. REJECTED/CANCELLED/closed/không thuộc allowlist không giữ phần **chưa xuất**; hàng đã post thực vẫn là transit đến khi đối soát nhận. Document contract không có deadline expiry riêng; không tự gán tuổi hết hạn theo CreatedAt.
- Pending initial cùng duty hiện ID/status thật và chặn yêu cầu đầu ca mới. Sau duyệt một phần, phần approved/unissued và transit vẫn giảm thiếu hụt; nhu cầu hợp lệ còn thiếu được tính lại. Khi đủ các dòng đã resolve, hiện “Đã đủ vật tư đầu ca.”; cảnh báo config thiếu vẫn giữ riêng, không khẳng định đã đủ amenities chưa cấu hình.
- POST giữ Atomic SERIALIZABLE + shared StaffSupplies lock; tính lại preview, so sánh **tất cả lines + KitVersion**, không tin quantity từ browser. Version gồm actor/duty, options, config revisions, assignments/capacity, holdings/pipeline và trạng thái pending. Sai/stale payload → INITIAL_KIT_CHANGED, không tự gửi lại. Lý do initial được server ghi cố định; additional vẫn kiểm lý do và quantities/precision/duplicates.
- Retry tìm audit actor/key/payload trước tính lại kit; cùng payload trả ID cũ. Network/5xx frontend giữ payload/key; 4xx rõ ràng mở lại form, có nút Tải lại vật tư. Không tự fetch lại khi 400/401/403 hay sự kiện shift-required. Double-submit được khóa đồng bộ bằng ref trước await. Không bảo đảm replay qua browser reload vì key không lưu bền qua reload; cần xem lịch sử khi kết quả chưa rõ.
- WorkDate là ngày bắt đầu ca từ database, Covers dùng múi giờ chi nhánh/overnight; frontend hiển thị dd/MM/yyyy không tạo lại ngày bằng browser clock.

### R3. UI và API

Form đầu ca bỏ đoạn giải thích dài, selector kho/branch, checkbox, input quantity và reason. Chỉ hiện ca/ngày gốc/số phòng, section có vật tư cần cấp, lượng/base unit, trạng thái pending và cảnh báo thực. Bộ đầu ca đủ hoặc pending không gửi được. Form bổ sung giữ reason, năm nhóm, bảng compact; qty CONSUMABLE bước **0.0001** theo `SupplyMath.ValidQuantity`, reusable bước 1. Chỉ lượng của item được chọn mới được validate/gửi; bỏ chọn giữ draft khi chuyển tab nhưng item đó không vào payload. Submit thành công xóa selection/qty/reason.

`inventory-categories.ts` tách đúng display map đã có của Stock để hai nơi dùng chung; không hardcode item names/numeric category IDs. Tabs dùng ID từ reference_values; labels map code chỉ để dịch. Header checkbox 18px có accessible label, indeterminate, disabled khi empty; select-all chỉ tác động các rows trong category hiện tại. CSS riêng override selector input tổng quát vốn có width=100%/min-height=44px. Đã kiểm kích thước row, mobile không tràn ngang và xem screenshot thật tại `additional-mobile.png` (API mock, không E2E live).

| Endpoint | Contract mới / tương thích |
|---|---|
| GET /api/v2/requests/refill-options?branchId=…&initial=true | Thêm warehouseId/branchId resolved, categories, metadata code/UOM/category trên items và kit {lines,version,assignedRooms,warnings,pendingDocumentId,pendingStatus}. `initial=false` mặc định chỉ options, không đọc query dispatch của kit |
| POST /api/v2/requests/materials | Giữ endpoint/DTO cũ, thêm KitVersion optional trong DTO nhưng **bắt buộc đúng preview khi Initial=true**; initial Items phải bằng server result. Initial client cũ tự nhập lượng không có version sẽ 409, cần deploy frontend/backend cùng nhau |
| GET /api/v2/requests/materials | Own history và đơn vị requested/approved/issued giữ nguyên |

Giữ IR_CREATE + MR_CREATE, HK_STAFF, session/account/employment/membership/duty và branch guards; Maintenance không dùng route này, vẫn có request theo repair work. Không thêm permission/grant, actor client, controller/route mới, DI service mới hoặc EF mappings. File InitialKit là partial của service hiện có. Nhãn lỗi kho, stale kit, covered kit được thêm vào api.ts; HTTP 400 validation /403 authorization /409 current-state conflict giữ nguyên ý nghĩa. Foreign warehouse nay trả MATERIAL_WAREHOUSE_CHANGED 409 thay generic item 400 vì server resolve kho trước kiểm items.

### R4. Kiểm chứng thực tế và giới hạn

Evidence local: `%TEMP%\hotelops-kit-refinement\`; không thêm screenshots/logs/TRX vào commit. Những đường dẫn sau là bằng chứng lượt này, không tái đếm lịch sử thành lượt mới:

| Kiểm tra | Kết quả | Evidence / phạm vi |
|---|---|---|
| dotnet restore HotelOps.slnx | PASS; restore artifact path có NU1900 | restore.log, restore-final.log; vulnerability endpoint NuGet không truy cập được, không tắt audit |
| dotnet build HotelOps.slnx mặc định | FAILED vì exe đang được ứng dụng người dùng giữ | build-second.log: MSB3026/3027/3021; không dừng host của owner |
| Build final cùng solution ra artifacts path riêng | PASS, 0 errors / 2 NU1900 warnings | backend-build-verified.log; không thay csproj/config/dependency |
| Focused backend + SQL rollback | **26 PASS / 1 SKIP / 0 FAIL** | backend-focused-final.log; 21 policy tests + 5 SQL service tests trên HotelOpsCompactV3Test20261205109 |
| Backend toàn solution final | **425 PASS / 138 SKIP / 0 FAIL**, total 563 | backend-full-verified.log, SQL env không bật cho full suite; 5 SQL tests ở lượt riêng trên không biến 138 skips thành pass |
| npm.cmd run build final | PASS, 2 SignalR PURE annotation warnings | frontend-build-final.log |
| Browser focused | **14 PASS / 0 FAIL** | frontend-focused.log; initial read-only/retry/pending, category cross-selection, select-all/indeterminate, reset, mobile, existing stock/room/role checks |
| npm.cmd run test:compact:ci sau source cuối | **70 PASS / 0 FAIL** | compact-verified.log; giữ dispatch/cycle/maintenance/PMS/asset/write-off UI regressions; mock API, không gọi đó là full SQL/browser E2E |
| git diff --check | PASS | Không lỗi whitespace; Git vẫn báo thông tin LF→CRLF cho một số file đã có |
| Database files | **0 hash changes so đầu refinement** | database-start.json; cả hai patches giữ byte hash, kể cả dispatch patch modified từ trước |

Test mới `PersonalMaterialsOutstandingDoesNotDoubleCountPartialApprovalAndPostedIssue` chạy thật trên clone rollback: request 6 → approve 4 không movement → post 2; pipeline vẫn 4 (=2 approved chưa xuất +2 transit), không thành 6+4+2. Bốn bài SQL cũ cập nhật contract bổ sung; thêm empty/zero/duplicate/precision rejection và category eligibility. Không gọi đó là test employee receipt/usage/return mới.

`PersonalKitAuthoritativePreviewRejectsTamperingAndReplaysWithoutStock` đã viết, **SKIP**: chỉ được bật khi HOTELOPS_V3_KIT_TEST và HOTELOPS_V3_TEST cùng trỏ clone được phép, có marker Cycle1.0.0. Open giữ target guard test-prefix và transaction rollback; không provision schema. Các clone V3 …5109/Smoke03 thiếu Dispatch/Cycle; SimulationTest có Dispatch nhưng thiếu Cycle và 0 items/duties/policies. Không restore/migrate/tạo fixture để lách giới hạn. Do vậy query assignments, cấu hình/holdings thực và POST bộ đầu ca mới **chưa được thực thi trên fixture đủ contract**.

21 policy tests kiểm công thức thiếu hụt, requested-vs-approved/closed/expired allowlist, warehouse ambiguity và lifecycle/role eligibility; không thay thế SQL joins hoặc concurrency. Unit/runtime overnight và các UI integrated tests vẫn chạy trong full/Compact. Chưa chạy live login, HTTP host mới, actual consumption, partial receipt/return, new kit concurrency, full dispatch→inspection→REWORK, maintenance E2E, external Booking Simulator, hoặc physical OM/keeper disposal trong lượt refinement.

Lịch sử lỗi được giữ: build-first.log có 2 compiler errors do BaseQty nullable (đã sửa coalesce); frontend-build-first.log bị sandbox/esbuild access denied (chạy lại ngoài sandbox); frontend-focused-first.log 4 pass/6 fail do fixture đếm CSS asset request như API khi thêm stylesheet thật (tách resource requests, không đổi quyền); backend-focused.log 25 pass/1 fail vì clock duty lịch sử trước SQL CreatedAt vi phạm CK_inventory_documents_posting (fixture chuyển clock thực trước post, không đổi CHECK/source). Các lượt final ở bảng là kết quả chạy lại sau sửa, không xóa artifact lỗi.

### R5. Acceptance hiện tại — đúng 70 tiêu chí

PASS chỉ trong phương pháp ghi dưới đây. AC01/03 từng PASS với initial form tự nhập cũ; bộ initial mới cần fixture nên **hiện BLOCKED**, không xóa lịch sử A–Q. Các blockers cũ không được đổi thành PASS chỉ vì build xanh. Policy unit / mock browser được ghi rõ, không nhận là lifecycle SQL.

| AC | Tiêu chí | Kết quả | Bằng chứng / giới hạn |
|---|---|---|---|
| AC01 | Initial zero holdings | BLOCKED | Initial preview/POST mới chưa có fixture current; lịch sử cũ PASS giữ ở L |
| AC02 | Start không issue | BLOCKED | Current SQL lifecycle fixture thiếu |
| AC03 | Request không stock | BLOCKED | Additional SQL PASS; initial mới chưa thực thi |
| AC04 | Keeper approve/post integrated | BLOCKED | Partial V3 service test PASS; full dispatch/cycle chain chưa chạy |
| AC05 | Employee receipt | BLOCKED | Chưa chạy current SQL chain |
| AC06 | Partial/no double stock | BLOCKED | UI regression PASS; full receipt SQL chưa chạy |
| AC07 | Additional V3 | PASS | 5 SQL tests + browser additional |
| AC08 | Eligible 403 sửa đúng | PASS | Zero-holdings SQL options, không allocation prerequisite |
| AC09 | Unauthorized 403 | PASS | Role/branch/account/duty SQL tests |
| AC10 | Không loop | PASS | 400/403, 20 events + focus; một read trước retry |
| AC11 | Loading/error Việt | PASS | Focused browser |
| AC12 | Own workspace | PASS | Browser holdings/handovers/history |
| AC13 | Other-user holdings deny | PASS | SQL Supplies.List other user 403 |
| AC14 | Technician không HK form | PASS | UI no fetch + service 403 |
| AC15 | Maintenance có vật tư | BLOCKED | Current lifecycle fixture thiếu |
| AC16 | Maintenance không vật tư | BLOCKED | Chưa runtime chain; code giữ |
| AC17 | Personal/room tách | PASS | SQL personal/no ReceivingRoom + room deny |
| AC18 | Ordinary request no stock | NOT_RUN | Không sửa flow, chưa SQL assertion |
| AC19 | Room allocation authority | BLOCKED | Chưa có approved MR_CREATE/ROOM_VIEW decision |
| AC20 | Năm nhóm đúng | PASS | SELECT 5/30 + SQL options/category + Stock browser |
| AC21 | Catalog unchanged | PASS | Read-only SELECT và task scope |
| AC22 | Stock filters/paging | PASS | 60-row browser regression |
| AC23 | Asset no-stock SQL | BLOCKED | Chưa chạy lại mutation |
| AC24 | Bulk identities UI | PASS | Compact component tests, không concurrency SQL |
| AC25 | Vietnamese labels | PASS | Browser status/conditions/categories |
| AC26 | Room data display | PASS | Browser identities/conditions/events |
| AC27 | End no-auto-return SQL | BLOCKED | Source/UI regression giữ; full SQL thiếu |
| AC28 | Overnight runtime | PASS | Existing overnight runtime unit + Compact; không live ca |
| AC29 | Inspection/REWORK E2E | BLOCKED | Fixture current thiếu |
| AC30 | PMS/Booking E2E | BLOCKED | Unit/event UI chỉ phạm vi hẹp |
| AC31 | Branch/warehouse deny | PASS | SQL 403 branch /409 resolved warehouse, no document |
| AC32 | OM/keeper SQL disposal | BLOCKED | Compact UI pass; SQL full chưa chạy |
| AC33 | Không live mutation | PASS | Chỉ SELECT; không start/login live |
| AC34 | Không schema/patch changes | PASS | Database file hash 0 khác |
| AC35 | Bỏ giải thích dư | PASS | Browser initial/additional, code review UI |
| AC36 | Không selector branch/kho | PASS | Browser combobox count 0 |
| AC37 | Resolve kho authoritative | PASS | SQL unique warehouse options + resolver policy tests |
| AC38 | Kho ambiguous/unavailable | PASS | Resolver conflict tests, no fallback ID; terminal error UI |
| AC39 | Mixed initial kit | BLOCKED | Policy/SELECT đúng tools+gloves; initial SQL current chưa chạy |
| AC40 | Read-only initial UI | PASS | Không qty/checkbox/reason controls |
| AC41 | Backend validates initial | BLOCKED | Implemented; tamper/stale SQL test SKIP |
| AC42 | Zero holdings có thể request | PASS | Additional SQL không allocation/holdings; initial giới hạn ở AC39/41 |
| AC43 | Usable holdings reduce kit | BLOCKED | Công thức unit PASS; joins current holdings chưa chạy |
| AC44 | Covered holdings không cấp thừa | BLOCKED | Unit/covered UI PASS; current SQL chưa chạy |
| AC45 | Outstanding không cộng trùng | PASS | SQL requested6→approved4→posted2, pipeline4; receipt state chưa kiểm lại |
| AC46 | Initial no stock/holdings | BLOCKED | POST initial test SKIP |
| AC47 | Năm category tabs | PASS | Actual category DTO + browser five labels |
| AC48 | Group/eligibility filters | PASS | SQL catalog subset, policy lifecycle tests, browser per-ID grouping |
| AC49 | Table alignment | PASS | Actual CSS browser 44px rows/18px checkbox, mobile screenshot |
| AC50 | Select-all current only | PASS | Cross-category browser payload |
| AC51 | Indeterminate | PASS | DOM property assertion |
| AC52 | Selections/qty qua tab | PASS | 0.125 Lít giữ sau đổi tab, item khác không đổi |
| AC53 | Combined summary | PASS | 3 selected → bỏ current category còn 1 |
| AC54 | Only selected payload | PASS | Browser payload chỉ Dầu gội 2 |
| AC55 | Invalid quantity/duplicates | PASS | SQL empty/zero/duplicate/precision/fractional reusable deny |
| AC56 | Submit lock/idempotency | PASS | SQL same-key replay/different-payload reject + UI uncertain retry; chưa race multi-session |
| AC57 | Terminal403 no loop | PASS | Focused/Compact terminal event test |
| AC58 | Overnight original date | PASS | Runtime unit + 08/12/2026 browser format; không browser clock identity |
| AC59 | Integrated manual lifecycle | BLOCKED | Current receipt/use/return fixture thiếu |
| AC60 | No DB/schema/patch/permission changes | PASS | Task command scope + hashes |
| AC61 | MOP/CLOTH lifecycle/UOM | PASS | Live SELECT REUSABLE/P0-EACH + policy eligibility |
| AC62 | Glove lifecycle/UOM | PASS | Live CONSUMABLE/PAIR; SQL request/approve/post glove units; initial calculation chưa SQL |
| AC63 | Initial room amenities | BLOCKED | Tất cả A inactive; không mặc định full replacement |
| AC64 | Assignment/norm quantities | BLOCKED | Active norms thiếu, query integration chưa chạy |
| AC65 | Exclude invalid assignments | BLOCKED | Query implemented; current fixture/test chưa chạy |
| AC66 | No-assignment initial | BLOCKED | Tools/gloves policy không cần phòng; initial SQL chưa chạy |
| AC67 | Initial vs actual use độc lập | BLOCKED | Source paths tách; initial runtime chưa thực thi |
| AC68 | Không consume reusable | BLOCKED | Lifecycle source giữ; chưa runtime current chain |
| AC69 | Used gloves không returned usable | BLOCKED | Existing remaining/USED guard giữ; chưa current consumed-glove return test |
| AC70 | Giữ 30/5 | PASS | Live SELECT, SQL catalog test, không catalog write |

### R6. Danh sách tick GitHub Desktop — 29 files

Tổng matrix R5: **70 = 42 PASS + 27 BLOCKED + 1 NOT_RUN; 0 FAIL, 0 SKIPPED acceptance**. Test SKIP được quy thành BLOCKED ở các tiêu chí cần fixture, không thành PASS. A–Q vẫn giữ riêng lịch sử 21/12/1.

**28 source/test + báo cáo này.** Không tick toàn bộ working tree. 24 source/test từ task trước được giữ; refinement sửa lại 8 trong số đó và thêm 4 file. A–Q mô tả lịch sử; danh sách này là bản hợp nhất hiện tại.

Files từ post-integration, **được sửa tiếp** trong refinement (8):

```text
src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs
src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs
frontend/src/compact/api.ts
frontend/src/compact/stock.tsx
frontend/src/compact/personal-material-request.tsx
tests/HotelOps.Compact.Tests/V3PersonalMaterialTests.cs
frontend/tests/compact-post-integration.test.mjs
```

Files mới của refinement (4):

```text
src/HotelOps.Api/Compact/Services/RequestWorkflowService.InitialKit.cs
frontend/src/compact/inventory-categories.ts
frontend/src/compact/personal-material-request.css
tests/HotelOps.Compact.Tests/PersonalKitPolicyTests.cs
```

Files còn lại của post-integration được giữ (16):

```text
src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs
src/HotelOps.Api/Compact/Services/DocumentService.RoomAllocation.cs
src/HotelOps.Api/Compact/Services/DocumentService.cs
src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs
src/HotelOps.Api/Compact/Services/InsightService.Owner.cs
frontend/src/compact/personal-materials.tsx
frontend/src/compact/housekeeping-personal.tsx
frontend/src/compact/personal-overview.tsx
frontend/src/compact/requests.tsx
frontend/src/compact/workday.tsx
frontend/src/compact/ui.tsx
frontend/src/compact/documents.tsx
frontend/src/compact/room-allocation.tsx
frontend/src/compact/assets.tsx
frontend/src/compact/asset-bulk-registration.tsx
frontend/src/compact/rooms.tsx
```

Report (1): `docs/HotelOps_V3_Post_Integration_Summary.md`.

Không thuộc commit này: user-owned `database/patches/20261206_housekeeping_dispatch.sql` (modified từ trước, hash giữ nguyên); `.impeccable/`, `docs/verification/hotelops-v3/`, `docs/deployment/HotelOps_V3_Docker_Smoke_Fix.md`, artifacts trong TEMP, output build/screenshots. Không xóa/discard các file đó. Không có thay đổi patch cycle, permission seeds, generated entities/mappings hoặc snapshot. `D:\FinalDbV3.sql` không tồn tại khi kiểm tại máy này; không tạo lại, không khẳng định đã kiểm SHA-256 file vắng mặt.

Commit message gợi ý, **chưa stage/commit**: `fix(hotelops): refine initial housekeeping kit and category-based material requests`.

### R7. Demo thủ công sau review và blockers

1. Owner dùng backend/frontend build mới cùng nhau trên môi trường được chọn, tài khoản HK đúng branch và ca hợp lệ. Task này không khởi động host live. Giữ ca qua đêm theo ngày bắt đầu thật.
2. Tổng quan cá nhân → **Vật tư của tôi → Yêu cầu vật tư đầu ca**. Kiểm ca/ngày/số phòng; không selector kho, input lượng/lý do. Với catalog hiện tại và không có holding/pipeline, expected tools 1 cây lau +3 khăn lau, gloves 4 đôi. Đây là expected chưa phải live PASS. Thiếu/đổi code/UOM/lifecycle phải có cảnh báo, không dùng record thay thế.
3. Amenities chỉ hiện khi config active hợp lệ; hiện dữ liệu còn thiếu thì đọc cảnh báo và dùng bổ sung theo công việc. Không bật lại A lịch sử hoặc sửa unit để vượt guard. Nếu owner cần policy mặc định theo loại dọn/phòng, phải chốt quantity policy trước.
4. Bấm Gửi; kiểm MATERIAL_REQUEST/PENDING_APPROVAL và lý do chuẩn. Keeper duyệt đủ/một phần → tạo ISSUE → post vật lý. Approval không trừ kho. HK vào chờ nhận thực tế, nhận phần đã bàn giao; kiểm remainder/transit. Mở lại initial: pending/status hoặc lượng thiếu phải theo dữ liệu hiện tại.
5. **Bổ sung vật tư giữa ca**: chọn nhóm vệ sinh, chọn một item và quantity; header indeterminate; chọn tất cả nhóm; sang amenities chọn thêm; quay lại kiểm lượng cũ và summary. LINEN/MAINTENANCE/ROOM_SPARE có thể empty là đúng phạm vi HK. Bỏ nhóm hiện tại không làm mất item nhóm khác.
6. Nhập lý do, gửi; xác minh chỉ dòng đã chọn. Form sau thành công trống selection. Nếu lỗi mạng, retry cùng payload/key; không sửa payload mập mờ hoặc gửi mới liên tục. Nếu 403, xử lý ca/quyền thật và bấm Thử lại, không cấp admin/grant để thử.
7. Keeper approve/post, HK receive rồi mới RecordUse tại công việc được giao. Dụng cụ reusable không tự bị consume. Găng đã USE không còn trong remaining để trả GOOD; chỉ trả phần unused đủ điều kiện qua keeper confirm. End giữ số dư còn lại, không auto-return.
8. Chạy riêng current-contract isolated lifecycle trước khi đánh dấu integration ready: initial preview/recalculate/tamper/replay, all holdings conditions, approval/partial issue/partial receipt, assignment changes, real consumption/return, race. Không dùng clone 41-trigger để giả vờ đã kiểm Dispatch/Cycle.

**Blockers thực tế:** (1) thiếu active room norms và policy thay amenities theo loại việc/phòng, không tự áp dụng proposed defaults; (2) không có isolated fixture đủ V3/Dispatch/Cycle với dữ liệu, nên bộ đầu ca mới mới build/unit/UI-verified, chưa SQL lifecycle-verified; (3) room creator MR_CREATE/ROOM_VIEW decision của vòng trước vẫn chưa chốt, không cấp grants; (4) full maintenance/inspection/PMS/OM physical regressions còn giới hạn theo matrix. NuGet NU1900 và hai SignalR warnings giữ nguyên báo cáo. Không có auto-review rejection cần owner phê duyệt. Không có subagent nào được spawn trong lượt refinement.

### R8. Trạng thái bàn giao refinement

```text
BASELINE_HEAD = 2134595ddd1c716252eca390cbc9c8f8d3feab4c
INITIAL_KIT_IMPLEMENTED = CORE_IMPLEMENTED_ROOM_NORMS_BLOCKED_CURRENT_SQL_NOT_VERIFIED
REUSABLE_KIT_ITEMS = CL-MOP_TARGET_1_CL-CLOTH_TARGET_3_BASE_EACH
CLEANING_CONSUMABLE_ITEMS = DEMO-ITEM-5_TARGET_4_PAIR_NO_UNCONFIGURED_CHEMICALS
ROOM_CONSUMABLE_ITEMS = SIX_CATALOG_ITEMS_VERIFIED_INITIAL_NORMS_INACTIVE
GLOVE_LIFECYCLE = CONSUMABLE_VERIFIED_SELECT
GLOVE_BASE_UNIT = PAIR
GLOVE_QUANTITY_RULE = TARGET_4_PAIRS_EQUALS_4_CURRENT_BASE_UNITS_MINUS_COVERAGE
INITIAL_KIT_QUANTITY_SOURCE = ACTIVE_VALID_CONFIGURATION_ELSE_CENTRAL_WORKING_KIT_POLICY
ROOM_NORM_CALCULATION = IMPLEMENTED_ACTIVE_A_CAPACITY_MINUS_RECORDED_USE_SQL_BLOCKED
NO_ASSIGNMENT_BEHAVIOR = TOOLS_GLOVES_POLICY_CONFIGURED_ALLOWANCE_ONLY_NO_FABRICATED_ROOM
EXISTING_HOLDINGS_DEDUCTION = IMPLEMENTED_REUSES_USABLE_BATCH_AND_POSITION_RULES_SQL_BLOCKED
OUTSTANDING_DEMAND_HANDLING = PASS_SQL_PENDING_APPROVED_PARTIAL_POST_NO_DOUBLE_COUNT_RECEIPT_NOT_RETESTED
INITIAL_DUPLICATE_PROTECTION = IMPLEMENTED_PENDING_GUARD_VERSION_KEY_FULL_INITIAL_SQL_SKIPPED
WAREHOUSE_RESOLUTION = SERVER_VALIDATED_SINGLE_CONFIGURED_OR_SINGLE_ELIGIBLE_AMBIGUITY_REJECTED
BRANCH_WAREHOUSE_SELECTORS_REMOVED = YES_BROWSER_VERIFIED
REDUNDANT_TEXT_REMOVED = YES
INITIAL_QUANTITIES_READ_ONLY = YES_BROWSER_VERIFIED
MID_SHIFT_CATEGORY_TABS = FIVE_EXISTING_CATEGORIES
MID_SHIFT_TABLE_LAYOUT = PASS_BROWSER_CSS_MOBILE
SELECT_ALL_CURRENT_CATEGORY = PASS_BROWSER
INDETERMINATE_CHECKBOX = PASS_BROWSER
CROSS_CATEGORY_SELECTION = PASS_BROWSER
REFILL_403_REGRESSION = PASS_SQL_ELIGIBLE_AND_DENIALS
INFINITE_RETRY_REGRESSION = PASS_BROWSER_TERMINAL_400_403
HOUSEKEEPING_DISPATCH_REGRESSION = UNIT_UI_PASS_FULL_SQL_BLOCKED
OVERNIGHT_CYCLE_REGRESSION = UNIT_UI_PASS_FULL_SQL_BLOCKED
MAINTENANCE_REGRESSION = UNIT_UI_PASS_CURRENT_END_TO_END_BLOCKED
BACKEND_BUILD = PASS_ISOLATED_ARTIFACTS_2_NU1900_WARNINGS_DEFAULT_OUTPUT_LOCKED_BY_OWNER_HOST
BACKEND_TESTS = 425_PASS_138_SKIP_0_FAIL_FULL_AND_26_PASS_1_SKIP_FOCUSED
FRONTEND_BUILD = PASS_2_EXISTING_SIGNALR_WARNINGS
FRONTEND_TESTS = 14_PASS_FOCUSED_FULL_NPM_TEST_NOT_RERUN
COMPACT_CI = 70_PASS_0_FAIL_AFTER_FINAL_SOURCE
ACCEPTANCE_TOTAL = 70
ACCEPTANCE_PASS = 42
ACCEPTANCE_FAIL = 0
ACCEPTANCE_BLOCKED = 27
ACCEPTANCE_SKIPPED = 0
ACCEPTANCE_NOT_RUN = 1
REMAINING_BLOCKERS = ROOM_NORMS_CURRENT_SQL_FIXTURE_ROOM_CREATOR_AUTHORIZATION_AND_UNVERIFIED_LIFECYCLES
DATABASE_CHANGED = NO_BY_CODEX_LIVE_SELECT_ONLY_ISOLATED_TESTS_ROLLED_BACK
DATABASE_SCHEMA_CHANGED = NO
DATABASE_PATCH_FILES_CHANGED = NO_BY_THIS_TASK_USER_OWNED_DIFF_PRESERVED
DATABASE_PERMISSION_DATA_CHANGED = NO
GIT_STAGE_PERFORMED = NO
GIT_COMMIT_CREATED = NO
GIT_PUSH_PERFORMED = NO
SUMMARY_UPDATED = YES_A_Q_PRESERVED_R_ADDED
SUMMARY_FILE = docs/HotelOps_V3_Post_Integration_Summary.md
FINAL_COMMIT_FILE_COUNT = 29
DEPLOYMENT_PERFORMED = NO
OVERALL_READINESS = PARTIAL_IMPLEMENTATION_VERIFIED_NOT_FULL_INTEGRATION_ACCEPTANCE
```


## S. FINAL FIXED INITIAL KIT AND EXPANDED MID-SHIFT REQUEST

Ngày 10/12/2026. ISSUE-17–28; tiếp tục working tree trên main, HEAD 2134595ddd1c716252eca390cbc9c8f8d3feab4c. A–R giữ nguyên như bằng chứng lịch sử. S thay thế các kết luận về định mức đầu ca và tập vật tư giữa ca của R; không biến kết quả lịch sử thành kiểm thử source cuối.

### S1. Owner business decisions

Bộ đầu ca có chín mục tiêu cố định cho mỗi nhân viên đủ quyền và đang trong ca. Không phụ thuộc phòng, khách, sức chứa, tầng, turnover, số việc hoặc cấu hình A. Chỉ trừ usable holdings và pipeline hợp lệ; chỉ tạo yêu cầu khi nhân viên bấm gửi. Bổ sung mở tập 24 món ngoài bảo trì nhưng tách PERSONAL, LINEN và ROOM bằng lifecycle/catalog thật. Đây là nhãn routing trong API/audit, không phải loại chứng từ hay trạng thái database mới.

Đồ vải dùng yêu cầu phối hợp nội bộ, chưa ghi nhận bàn giao/giặt/luân chuyển. Đồ phòng reusable cũng dùng yêu cầu phối hợp có phòng thật thuộc công việc được giao; không bỏ qua creator gate của room allocation. RM-SLIPPER là consumable. Giữ toàn bộ giới hạn chỉ đọc live, không grant/migration/seed/patch. **ROOM_NORM_REQUIREMENT = SUPERSEDED_BY_OWNER_FIXED_KIT_DECISION**, không phải đã bật cấu hình A.

### S2. Final fixed initial kit

| Mã thực | Tên thực | Lifecycle | Base unit | Target |
|---|---|---|---|---:|
| CL-MOP | Cây lau nhà | REUSABLE | P0-EACH / Cái | 1 |
| CL-CLOTH | Khăn lau | REUSABLE | P0-EACH / Cái | 3 |
| DEMO-ITEM-5 | Găng tay dùng một lần | CONSUMABLE | PAIR / Đôi | 4 |
| DEMO-ITEM-2 | Dầu gội | CONSUMABLE | P0-BOTTLE / Chai | 10 |
| P0-FILL-BODYWASH | Sữa tắm | CONSUMABLE | P0-BOTTLE / Chai | 10 |
| P0-FILL-TOOTHBRUSH | Bàn chải đánh răng | CONSUMABLE | P0-EACH / Cái | 10 |
| P0-FILL-TOOTHPASTE | Kem đánh răng | CONSUMABLE | P0-TUBE / Tuýp | 10 |
| DEMO-ITEM-4 | Nước suối | CONSUMABLE | P0-BOTTLE / Chai | 10 |
| P0-FILL-TOILETPAPER | Giấy vệ sinh | CONSUMABLE | P0-ROLL / Cuộn | 5 |

WorkingKit duy nhất tại RequestWorkflowService.InitialKit.cs lưu policy 1/3/4/10/10/10/10/10/5. Backend resolve code, lifecycle, base UOM và warehouse policy đang hoạt động. Thiếu/sai item, lifecycle hoặc UOM: cảnh báo tiếng Việt; POST initial bị chặn, UI không gọi đó là covered. Không substitute tên tương tự. Không lấy InitialQuantity/PerGuestQuantity từ A và không đổi bất kỳ record cấu hình nào. Không tự thêm hóa chất, linen, room equipment hoặc maintenance vào initial.

Required = max(0, Target − HeldUsable − Outstanding). Consumable tái dùng StaffAvailable: actor/branch, allocation chưa đóng, unit, READY batch, expiry và reserved. Reusable chỉ STAFF_HOLDING đúng actor/branch, loại shelf-life quá hạn, missing custody và write-off reserved; không cộng lại theo allocation. DIRTY/DAMAGED/QUARANTINED/IN_TRANSIT không được coi là usable. Pipeline giữ requested chưa xuất ở pending/needs-information, approved chưa xuất ở approved/partial, cộng posted chưa nhận; trừ ADDITIONAL/RECEIPT thực. Rejected/cancelled/closed không giữ phần chưa xuất; transit đã post vẫn cần đối soát.

SQL test mới trên clone V3 đã xác nhận đủ chín target với 0 active norms và 0 active assignments của actor, preview/tamper/stale/key/pending, không stock hoặc holding mới. Bộ kit không query WorkAssignments/Rooms/RoomTypes/SupplyConfigurations nữa. KitVersion gồm actor/branch/duty, metadata chín món, các dòng shortage và pending thực; không chứa assignments/capacity/config A. Thay đổi assignment không phải đầu vào version theo source; chưa thực thi scenario đổi assignment trên fixture integrated. Holdings joins cho các tình trạng bất thường và toàn chuỗi receipt/use/return vẫn chưa được kiểm lại đầy đủ.

### S3. Final additional request workflow và 30-item routing matrix

SELECT live trên cả DVBV/DVCT xác nhận cùng lifecycle/UOM, 30 active items, 5 categories và mỗi item có policy ở kho active. SQL options service trên clone trả **24 rows: 13 PERSONAL + 6 LINEN + 5 ROOM; 0 MAINTENANCE**. Đây là số item có đường khởi tạo theo policy, không phải 24 bài physical fulfillment pass. PERSONAL vẫn cần kho duy nhất; LINEN/ROOM cần người nhận đang trong ca, ROOM cần công việc/phòng đúng scope. Khi cấu hình loại IR riêng tồn tại, form này chặn coordination và chỉ sang Yêu cầu thông thường để giữ validation loại/người nhận; live hiện có 0 IR_TYPE records.

**HK_REQUESTABLE_INTENT_COUNT = 24 theo catalog/routing; 11 coordination chưa có SQL positive execution. HK_FULLY_SUPPORTED_FULFILLMENT_COUNT = 13 theo contract vật tư cá nhân hiện có; chưa chứng nhận 13 full lifecycle trên source cuối.** Không cộng 11 request-intent thành physical fulfillment.

| Material code | Tên Việt thực | Category | Lifecycle | Base unit | HK requestable | Purpose | Endpoint/workflow | Physical fulfillment | Room context | Status/blocker |
|---|---|---|---|---|---|---|---|---|---|---|
| DEMO-ITEM-2 | Dầu gội | AMENITIES | CONSUMABLE | P0-BOTTLE / Chai | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| DEMO-ITEM-4 | Nước suối | AMENITIES | CONSUMABLE | P0-BOTTLE / Chai | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| P0-FILL-BODYWASH | Sữa tắm | AMENITIES | CONSUMABLE | P0-BOTTLE / Chai | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| P0-FILL-TOILETPAPER | Giấy vệ sinh | AMENITIES | CONSUMABLE | P0-ROLL / Cuộn | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| P0-FILL-TOOTHBRUSH | Bàn chải đánh răng | AMENITIES | CONSUMABLE | P0-EACH / Cái | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| P0-FILL-TOOTHPASTE | Kem đánh răng | AMENITIES | CONSUMABLE | P0-TUBE / Tuýp | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| CL-BLEACH | Chất tẩy | CLEANING | CONSUMABLE | LITRE / Lít | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| CL-CLOTH | Khăn lau | CLEANING | REUSABLE | P0-EACH / Cái | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt STAFF_HOLDING → manual return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| CL-FLOOR | Nước lau sàn | CLEANING | CONSUMABLE | LITRE / Lít | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| CL-MOP | Cây lau nhà | CLEANING | REUSABLE | P0-EACH / Cái | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt STAFF_HOLDING → manual return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| DEMO-ITEM-5 | Găng tay dùng một lần | CLEANING | CONSUMABLE | PAIR / Đôi | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| DEMO-ITEM-6 | Nước lau kính | CLEANING | CONSUMABLE | LITRE / Lít | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| DEMO-ITEM-3 | Khăn tắm | LINEN | REUSABLE | P0-EACH / Cái | Có điều kiện | LINEN | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Không tại bước yêu cầu | 6 options; tạo intent integrated SKIP, laundry ngoài scope |
| LIN-BLANKET | Chăn | LINEN | REUSABLE | P0-EACH / Cái | Có điều kiện | LINEN | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Không tại bước yêu cầu | 6 options; tạo intent integrated SKIP, laundry ngoài scope |
| LIN-PILLOW | Gối | LINEN | REUSABLE | P0-EACH / Cái | Có điều kiện | LINEN | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Không tại bước yêu cầu | 6 options; tạo intent integrated SKIP, laundry ngoài scope |
| LIN-PILLOWCASE | Vỏ gối | LINEN | REUSABLE | P0-EACH / Cái | Có điều kiện | LINEN | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Không tại bước yêu cầu | 6 options; tạo intent integrated SKIP, laundry ngoài scope |
| LIN-SHEET | Ga giường | LINEN | REUSABLE | P0-EACH / Cái | Có điều kiện | LINEN | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Không tại bước yêu cầu | 6 options; tạo intent integrated SKIP, laundry ngoài scope |
| P0-FILL-FACETOWEL | Khăn mặt | LINEN | REUSABLE | P0-EACH / Cái | Có điều kiện | LINEN | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Không tại bước yêu cầu | 6 options; tạo intent integrated SKIP, laundry ngoài scope |
| MT-AA | Pin AA | MAINTENANCE | CONSUMABLE | CELL / Viên | Không | RESTRICTED | Own assigned maintenance work | Luồng maintenance cũ | Không tại bước yêu cầu | SQL denial PASS |
| MT-AAA | Pin AAA | MAINTENANCE | CONSUMABLE | CELL / Viên | Không | RESTRICTED | Own assigned maintenance work | Luồng maintenance cũ | Không tại bước yêu cầu | SQL denial PASS |
| MT-BULB | Bóng đèn | MAINTENANCE | CONSUMABLE | P0-EACH / Cái | Không | RESTRICTED | Own assigned maintenance work | Luồng maintenance cũ | Không tại bước yêu cầu | SQL denial PASS |
| MT-ELECTRIC | Phụ kiện điện | MAINTENANCE | CONSUMABLE | P0-EACH / Cái | Không | RESTRICTED | Own assigned maintenance work | Luồng maintenance cũ | Không tại bước yêu cầu | SQL denial PASS |
| MT-FITTING | Phụ kiện vòi nước | MAINTENANCE | CONSUMABLE | P0-EACH / Cái | Không | RESTRICTED | Own assigned maintenance work | Luồng maintenance cũ | Không tại bước yêu cầu | SQL denial PASS |
| MT-REMOTE | Remote | MAINTENANCE | REUSABLE | P0-EACH / Cái | Không | RESTRICTED | Own assigned maintenance work | Luồng maintenance cũ | Không tại bước yêu cầu | SQL denial PASS |
| RM-DRYER | Máy sấy tóc | ROOM_SPARE | REUSABLE | P0-EACH / Cái | Có điều kiện | ROOM | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Bắt buộc own active work/current turnover | 5 options; intent integrated SKIP; fulfillment cần authority riêng |
| RM-SLIPPER | Dép dùng một lần | ROOM_SPARE | CONSUMABLE | PAIR / Đôi | Có điều kiện | PERSONAL | POST requests/materials → MATERIAL_REQUEST | Keeper ISSUE → receipt → actual USE → unused return | Không tại bước yêu cầu | Request SQL/policy PASS; full lifecycle retest BLOCKED |
| TEST-DURABLE-BIN | Thùng rác | ROOM_SPARE | REUSABLE | P0-EACH / Cái | Có điều kiện | ROOM | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Bắt buộc own active work/current turnover | 5 options; intent integrated SKIP; fulfillment cần authority riêng |
| TEST-DURABLE-GLASS | Ly uống nước | ROOM_SPARE | REUSABLE | P0-EACH / Cái | Có điều kiện | ROOM | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Bắt buộc own active work/current turnover | 5 options; intent integrated SKIP; fulfillment cần authority riêng |
| TEST-DURABLE-HANGER | Móc áo | ROOM_SPARE | REUSABLE | P0-EACH / Cái | Có điều kiện | ROOM | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Bắt buộc own active work/current turnover | 5 options; intent integrated SKIP; fulfillment cần authority riêng |
| TEST-DURABLE-KETTLE | Ấm siêu tốc | ROOM_SPARE | REUSABLE | P0-EACH / Cái | Có điều kiện | ROOM | POST requests/materials → INTERNAL_REQUEST | Chỉ intent, không physical movement | Bắt buộc own active work/current turnover | 5 options; intent integrated SKIP; fulfillment cần authority riêng |

### S4. Linen workflow

Audit đã đọc WorkService.Create/Act, ApplyInternalRequestType, InternalRequestVisibility, RequestWorkflows, reusable receipt/positions/movements, room issue/remediation và accounting. Không có contract laundry đầy đủ trong phạm vi đã kiểm. Current generic INTERNAL_REQUEST cho phép requester gửi người nhận IR_PROCESS hợp lệ khi branch chưa cấu hình IR_TYPE. Luồng mới tái dùng Create → submit, người nhận STOREKEEPER đang trong ca, không tự gán warehouse/destination. Tên, số lượng, đơn vị ghi trong description; item IDs/quantities/purpose ghi JSON audit WorkItem hiện có. Không thêm RequestWorkflow kind hoặc ledger song song.

Yêu cầu có trạng thái pending acceptance của WorkService, thông báo WORK_ASSIGNED và hiện tại Yêu cầu nội bộ/Yêu cầu thông thường. Hoàn tất một yêu cầu phối hợp không chứng minh đã xuất hàng hay giặt xong. Không tạo ISSUE, USE, staff consumable balance, reusable position, laundry state hoặc thay total owned. Không coi số yêu cầu là số linen sạch có sẵn. Nếu thực tế bàn giao/giặt đang được quản lý ngoài ledger, hệ thống này chỉ ghi nhu cầu phối hợp; người vận hành vẫn phải đối soát quy trình kho hiện có, không cập nhật availability bằng việc đóng IR.

Bàn giao vật lý, dirty collection, laundry và đưa clean trở lại available chưa được triển khai thành workflow mới. Damage/missing/write-off tiếp tục dùng incident và disposal đã có. **Tạo LINEN intent thành công cũng chưa được execute SQL trên fixture current**, test integrated giữ SKIP, không lấy mock UI làm bằng chứng.

### S5. Room spare workflow

RM-SLIPPER được SELECT xác nhận CONSUMABLE/PAIR và test tạo personal MR không ReceivingRoomId, không movement. Năm món reusable đi ROOM coordination, không vào MR cá nhân/holding. Server yêu cầu RoomWorkId; query ACTIVE assignment đúng actor/branch, chưa ended, CLEANING/REWORK còn hoạt động, phòng active/current turnover. Không nhận roomId tùy ý hoặc mở quyền theo cả tầng. UI chỉ chọn trong kết quả scope này; POST kiểm lại cùng predicate.

Người nhận phải là HOUSEKEEPING_SUPERVISOR đang trong ca, active role/account/membership và IR_PROCESS. Yêu cầu chỉ xin cấp/thay thế; không tạo incident giả, không ghi nhãn đã hỏng khi chưa xác minh. Sau phối hợp, giám sát xử lý báo sự cố thật qua room issue/replacement/remediation hoặc authorized room allocation. Luồng replacement hiện có dùng approve/ISSUE/recovery/inspection khi đủ điều kiện; không tự chuyển coordination thành MR, không tự fulfill. Creator gate supervisor/OM/keeper + MR_CREATE/ROOM_VIEW giữ nguyên, blocker quyền nhiều phòng còn nguyên. Không thêm quyền cho HK hoặc OM.

### S6. UI changes

Initial chỉ hiện ba section có shortage >0, tên/lượng cần cấp/đơn vị, ca và ngày dd/MM/yyyy. Bỏ assignedRooms và warning định mức A. Không dropdown kho/branch, input quantity, checkbox hay manual reason. Thiếu cấu hình kit không cho submit/không hiện covered. Reason chuẩn do server ghi.

Additional giữ năm tabs và số item đã chọn theo nhóm; maintenance có khóa và “Dành cho bộ phận bảo trì.”, không có item selectable. Table giữ CSS compact, checkbox 18px, decimal 0.0001 cho consumable và integer reusable. Select-all chỉ selectable rows hiện tại, giữ indeterminate/cross-category quantities; blocked rows có lý do. Summary gắn purpose. LINEN mở selector thủ kho; ROOM mở selector work/phòng và giám sát. Khi thiếu người trong ca hoặc work hợp lệ, không gửi. Không có general branch/warehouse selector. Sau reload catalog, lựa chọn đã mất khả dụng vẫn hiển thị bằng metadata đã xem, có nút Bỏ; chặn gửi đến khi sửa, không âm thầm mất draft hoặc quantity của món còn lại.

Một POST chứa toàn bộ lựa chọn, server tự chia nhóm trong Atomic. Network/5xx giữ payload/key và khóa sửa; retry nhận cùng toàn bộ groups. 4xx rõ ràng giữ selections để sửa và cho explicit reload. Response có work groups được giữ ở màn kết quả với ID thực và nhắc chưa bàn giao; không gọi callback đóng form trước khi người dùng đọc. Không báo partial success: all-or-none theo transaction; kiểm chứng runtime rollback mixed còn BLOCKED. Không lưu key bền qua reload, cần kiểm lịch sử nếu đóng/reload khi kết quả chưa rõ. Terminal 400/403 không tạo fetch loop.

### S7. Backend và API contract

Prefix /api/v2. Giữ routes GET requests/refill-options và POST/GET requests/materials; không DI service/controller mới. Controller truyền WorkService có sẵn bằng FromServices, tránh circular constructor dependency (WorkService vốn dùng RequestWorkflowService). Partial MaterialCoordination mới nằm trong service cũ.

| Contract | Thay đổi cuối |
|---|---|
| GET refill-options?branchId&initial=true | items fixed9 + kit fixed9; bỏ AssignedRooms; không đọc room/legacy A; warning cấu hình thật |
| GET refill-options?branchId&initial=false | 24 options với purpose/selectable/blockedReason, categories, coordination rooms/recipients; không claim physical availability |
| POST requests/materials | Thêm RoomWorkId/LinenRecipientId/RoomRecipientId nullable; routing từ catalog/lifecycle server; Initial vẫn KitVersion + exact lines |
| Response POST | documentId nullable, groups[{purpose,id,resource}], atomic=true, alreadyApplied; PERSONAL dùng document, LINEN/ROOM dùng work |
| GET requests/materials | History MR cá nhân giữ nguyên; coordination history ở requests/work hiện có |

Cùng actor/key khác payload →409. Replay audit trước tính shortage/current room; session/role/branch vẫn kiểm. Active duty bắt buộc cho request mới. Outer Atomic Serializable + StaffSupplies lock bao toàn bộ nested Create/Line/submit/Work.Create/Act và audit/notifications. Mỗi group có ID thật; không commit độc lập giữa groups. Existing Atomic tái dùng transaction khi đã có. Không nuốt exception hoặc catch để giả thành công. Test rollback integrated/concurrent chưa chạy, do đó transaction semantics từ source không được đếm là SQL race pass.

Validation tất cả items trước tạo: quantity/precision/duplicate, actual lifecycle, category, maintenance deny, personal warehouse; coordination config/recipient/room validation trước mutations. Personal-only vẫn dùng interface cũ, documentId vẫn có giá trị. Request chỉ coordination không tạo warehouse assignment; ambiguity kho làm personal rows unavailable nhưng không tự cấm coordination. Initial chỉ resolve warehouse từ9món để việc mở rộng additional không gây ambiguity từ món ngoài kit; bắt buộc kho duy nhất theo policy, không đọc A để chọn kho. Không chọn lowest ID/TOP(1).

Backend/frontend phải deploy cùng phiên bản: bỏ assignedRooms, additional option metadata thay đổi, POST có thể trả documentId=null và groups. External consumers chưa audit; client cũ gửi initial thiếu KitVersion vẫn 409. Không mở quyền qua client purpose vì payload không nhận purpose. Các lỗi mới được Việt hóa.

Kiểm tra API chứng từ tổng quát phát hiện đường gọi trực tiếp DocumentService.Line/submit có thể bỏ qua classifier của requests/materials. Đã dùng chung PersonalStockRequestEligible tại cả thêm/sửa dòng và submit MATERIAL_REQUEST của HK. Sáu món bảo trì, sáu linen và năm đồ phòng reusable không được gửi thành MR cá nhân; room destination vẫn cần creator authority. Kỹ thuật viên có đồng thời vai trò HK giữ ngoại lệ hẹp cho MAINTENANCE đang được giao và quyền MAINTENANCE_EXECUTE. SQL regression kiểm cả 17 item bị từ chối ở Line và draft có sẵn dòng sai bị từ chối khi submit; không thay permission hoặc physical accounting. Ngoại lệ dual-role chỉ được review source, chưa có SQL case riêng.

### S8. Database compatibility

Live chỉ SELECT: 57 business tables /237 FK /119 CHECK /44 table triggers; 0 disabled/untrusted, 30 active items/5 categories, 0 active/current norms. Catalog lifecycle/UOM cả hai branch khớp ma trận. Không INSERT/UPDATE/DDL/login/host startup live. Hash toàn bộ database files so đầu S: 0 thay đổi; patch dispatch user-owned giữ nguyên. Không migrate/restore/seed fixture. Clone …5110 cũng chỉ V3, thiếu dispatch column; không dùng nó để chứng nhận integrated.

SQL tests ghi trong transaction rollback trên HotelOpsCompactV3Test20261205109; đây không phải mutation database người dùng. Test kiểm item inactive chỉ đổi tạm fixture và khôi phục trong transaction rollback; không sửa catalog live. Không sửa snapshot hoặc lifecycle/permissions. Owner SSMS cleanup/configuration vẫn là trách nhiệm owner; không tuyên bố đã hoàn tất. Kiểm cuối S: D:\FinalDbV3.sql vẫn không tồn tại; không sửa/tạo lại và không thể xác nhận SHA-256 của file vắng mặt. Cả 10 file database được theo dõi từ đầu S giữ nguyên hash.

### S9. Acceptance matrix AC01–AC94

Evidence local tại %TEMP%\hotelops-fixed-kit\. SQL = backend-focused-routing-verified.log (service rollback V3-only); UNIT = backend-full-routing-verified.log; UI = frontend-focused-verified.log (API mock); CI = compact-verified.log; FULL = frontend-full.log; SELECT = live-readonly.log + catalog-routing-readonly.log + routing-rows.txt; HASH = database-start.json đối chiếu cuối. PASS chỉ trong phương pháp ghi. BLOCKED/NOT_RUN không tính pass; skip test không đổi thành pass. AC39/63/64/65/66 được viết lại theo owner fixed kit; các tiêu chí R về A/capacity là superseded, không đánh dấu chúng đã được triển khai.

| AC | Requirement hiện tại | Phương pháp / expected | Actual / giới hạn | Evidence | Status |
|---|---|---|---|---|---|
| AC01 | Initial fixed9 zero holdings | Kiểm trong phạm vi evidence; kết quả như requirement | SQL preview/create no assignments, no A; đủ 9 targets | SQL | PASS |
| AC02 | Start không issue | Cần runtime/authority tương ứng | Current SQL lifecycle fixture thiếu | Source + fixture limit | BLOCKED |
| AC03 | Request không stock | Kiểm trong phạm vi evidence; kết quả như requirement | SQL initial/additional no stock hoặc allocation mới | SQL | PASS |
| AC04 | Keeper approve/post integrated | Cần runtime/authority tương ứng | Partial V3 service test PASS; full dispatch/cycle chain chưa chạy | Source + fixture limit | BLOCKED |
| AC05 | Employee receipt | Cần runtime/authority tương ứng | Chưa chạy current SQL chain | Source + fixture limit | BLOCKED |
| AC06 | Partial/no double stock | Cần runtime/authority tương ứng | UI regression PASS; full receipt SQL chưa chạy | Source + fixture limit | BLOCKED |
| AC07 | Additional V3 | Kiểm trong phạm vi evidence; kết quả như requirement | 5 SQL tests + browser additional | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC08 | Eligible 403 sửa đúng | Kiểm trong phạm vi evidence; kết quả như requirement | Zero-holdings SQL options, không allocation prerequisite | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC09 | Unauthorized 403 | Kiểm trong phạm vi evidence; kết quả như requirement | Role/branch/account/duty SQL tests | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC10 | Không loop | Kiểm trong phạm vi evidence; kết quả như requirement | 400/403, 20 events + focus; một read trước retry | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC11 | Loading/error Việt | Kiểm trong phạm vi evidence; kết quả như requirement | Focused browser | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC12 | Own workspace | Kiểm trong phạm vi evidence; kết quả như requirement | Browser holdings/handovers/history | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC13 | Other-user holdings deny | Kiểm trong phạm vi evidence; kết quả như requirement | SQL Supplies.List other user 403 | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC14 | Technician không HK form | Kiểm trong phạm vi evidence; kết quả như requirement | UI no fetch + service 403 | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC15 | Maintenance có vật tư | Cần runtime/authority tương ứng | Current lifecycle fixture thiếu | Source + fixture limit | BLOCKED |
| AC16 | Maintenance không vật tư | Cần runtime/authority tương ứng | Chưa runtime chain; code giữ | Source + fixture limit | BLOCKED |
| AC17 | Personal/room tách | Kiểm trong phạm vi evidence; kết quả như requirement | SQL personal/no ReceivingRoom + room deny | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC18 | Ordinary request no stock | Cần runtime/authority tương ứng | Không sửa flow, chưa SQL assertion | Source + fixture limit | NOT_RUN |
| AC19 | Room allocation authority | Cần runtime/authority tương ứng | Chưa có approved MR_CREATE/ROOM_VIEW decision | Source + fixture limit | BLOCKED |
| AC20 | Năm nhóm đúng | Kiểm trong phạm vi evidence; kết quả như requirement | SELECT 5/30 + SQL options/category + Stock browser | SELECT/HASH/SQL | PASS |
| AC21 | Catalog unchanged | Kiểm trong phạm vi evidence; kết quả như requirement | Read-only SELECT và task scope | SELECT/HASH/SQL | PASS |
| AC22 | Stock filters/paging | Kiểm trong phạm vi evidence; kết quả như requirement | 60-row browser regression | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC23 | Asset no-stock SQL | Cần runtime/authority tương ứng | Chưa chạy lại mutation | Source + fixture limit | BLOCKED |
| AC24 | Bulk identities UI | Kiểm trong phạm vi evidence; kết quả như requirement | Compact component tests, không concurrency SQL | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC25 | Vietnamese labels | Kiểm trong phạm vi evidence; kết quả như requirement | Browser status/conditions/categories | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC26 | Room data display | Kiểm trong phạm vi evidence; kết quả như requirement | Browser identities/conditions/events | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC27 | End no-auto-return SQL | Cần runtime/authority tương ứng | Source/UI regression giữ; full SQL thiếu | Source + fixture limit | BLOCKED |
| AC28 | Overnight runtime | Kiểm trong phạm vi evidence; kết quả như requirement | Existing overnight runtime unit + Compact; không live ca | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC29 | Inspection/REWORK E2E | Cần runtime/authority tương ứng | Fixture current thiếu | Source + fixture limit | BLOCKED |
| AC30 | PMS/Booking E2E | Cần runtime/authority tương ứng | Unit/event UI chỉ phạm vi hẹp | Source + fixture limit | BLOCKED |
| AC31 | Branch/warehouse deny | Kiểm trong phạm vi evidence; kết quả như requirement | SQL 403 branch /409 resolved warehouse, no document | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC32 | OM/keeper SQL disposal | Cần runtime/authority tương ứng | Compact UI pass; SQL full chưa chạy | Source + fixture limit | BLOCKED |
| AC33 | Không live mutation | Kiểm trong phạm vi evidence; kết quả như requirement | Chỉ SELECT; không start/login live | SELECT/HASH/SQL | PASS |
| AC34 | Không schema/patch changes | Kiểm trong phạm vi evidence; kết quả như requirement | Database file hash 0 khác | SELECT/HASH/SQL | PASS |
| AC35 | Bỏ giải thích dư | Kiểm trong phạm vi evidence; kết quả như requirement | Browser initial/additional, code review UI | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC36 | Không selector branch/kho | Kiểm trong phạm vi evidence; kết quả như requirement | Browser combobox count 0 | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC37 | Resolve kho authoritative | Kiểm trong phạm vi evidence; kết quả như requirement | SQL unique warehouse options + resolver policy tests | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC38 | Kho ambiguous/unavailable | Kiểm trong phạm vi evidence; kết quả như requirement | Resolver conflict tests, no fallback ID; terminal error UI | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC39 | Initial tools + cleaning + six amenities | Kiểm trong phạm vi evidence; kết quả như requirement | SQL 9 lines theo policy thực | SQL | PASS |
| AC40 | Read-only initial UI | Kiểm trong phạm vi evidence; kết quả như requirement | Không qty/checkbox/reason controls | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC41 | Server validates initial fixed targets | Kiểm trong phạm vi evidence; kết quả như requirement | SQL stale/tampered quantity 409, replay/pending | SQL | PASS |
| AC42 | Zero holdings có thể request | Kiểm trong phạm vi evidence; kết quả như requirement | Additional SQL không allocation/holdings; initial giới hạn ở AC39/41 | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC43 | Usable holdings reduce kit | Cần runtime/authority tương ứng | Công thức unit PASS; joins current holdings chưa chạy | Source + fixture limit | BLOCKED |
| AC44 | Covered holdings không cấp thừa | Cần runtime/authority tương ứng | Unit/covered UI PASS; current SQL chưa chạy | Source + fixture limit | BLOCKED |
| AC45 | Outstanding không cộng trùng | Kiểm trong phạm vi evidence; kết quả như requirement | SQL requested6→approved4→posted2, pipeline4; receipt state chưa kiểm lại | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC46 | Initial no stock/holdings | Kiểm trong phạm vi evidence; kết quả như requirement | SQL counts trước/sau không đổi | SQL | PASS |
| AC47 | Năm category tabs | Kiểm trong phạm vi evidence; kết quả như requirement | Actual category DTO + browser five labels | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC48 | Group/eligibility filters | Kiểm trong phạm vi evidence; kết quả như requirement | SQL catalog subset, policy lifecycle tests, browser per-ID grouping | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC49 | Table alignment | Kiểm trong phạm vi evidence; kết quả như requirement | Actual CSS browser 44px rows/18px checkbox, mobile screenshot | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC50 | Select-all current only | Kiểm trong phạm vi evidence; kết quả như requirement | Cross-category browser payload | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC51 | Indeterminate | Kiểm trong phạm vi evidence; kết quả như requirement | DOM property assertion | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC52 | Selections/qty qua tab | Kiểm trong phạm vi evidence; kết quả như requirement | 0.125 Lít giữ sau đổi tab, item khác không đổi | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC53 | Combined summary | Kiểm trong phạm vi evidence; kết quả như requirement | 3 selected → bỏ current category còn 1 | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC54 | Only selected payload | Kiểm trong phạm vi evidence; kết quả như requirement | Browser payload chỉ Dầu gội 2 | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC55 | Invalid quantity/duplicates | Kiểm trong phạm vi evidence; kết quả như requirement | SQL empty/zero/duplicate/precision/fractional reusable deny | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC56 | Submit lock/idempotency | Kiểm trong phạm vi evidence; kết quả như requirement | SQL same-key replay/different-payload reject + UI uncertain retry; chưa race multi-session | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC57 | Terminal403 no loop | Kiểm trong phạm vi evidence; kết quả như requirement | Focused/Compact terminal event test | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC58 | Overnight original date | Kiểm trong phạm vi evidence; kết quả như requirement | Runtime unit + 08/12/2026 browser format; không browser clock identity | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC59 | Integrated manual lifecycle | Cần runtime/authority tương ứng | Current receipt/use/return fixture thiếu | Source + fixture limit | BLOCKED |
| AC60 | No DB/schema/patch/permission changes | Kiểm trong phạm vi evidence; kết quả như requirement | Task command scope + hashes | SELECT/HASH/SQL | PASS |
| AC61 | MOP/CLOTH lifecycle/UOM | Kiểm trong phạm vi evidence; kết quả như requirement | Live SELECT REUSABLE/P0-EACH + policy eligibility | SELECT/HASH/SQL | PASS |
| AC62 | Glove lifecycle/UOM | Kiểm trong phạm vi evidence; kết quả như requirement | Live CONSUMABLE/PAIR; SQL request/approve/post glove units; initial calculation chưa SQL | SQL/UNIT/UI/CI (phạm vi mô tả) | PASS |
| AC63 | Sáu room consumables trong fixed kit | Kiểm trong phạm vi evidence; kết quả như requirement | SQL đủ 6 mã thực, không đọc A | SQL | PASS |
| AC64 | Target khớp policy fixed9 | Kiểm trong phạm vi evidence; kết quả như requirement | SQL 1/3/4/10/10/10/10/10/5 | SQL | PASS |
| AC65 | Không phụ thuộc assignments/capacity/floor/A | Cần runtime/authority tương ứng | Source bỏ query; SQL zero assignments PASS; chưa đổi assignments integrated | Source + fixture limit | BLOCKED |
| AC66 | Zero assignments vẫn tạo kit9 | Kiểm trong phạm vi evidence; kết quả như requirement | SQL actor có 0 active assignments và tạo MR thành công | SQL | PASS |
| AC67 | Initial vs actual use độc lập | Cần runtime/authority tương ứng | Source paths tách; initial runtime chưa thực thi | Source + fixture limit | BLOCKED |
| AC68 | Không consume reusable | Cần runtime/authority tương ứng | Lifecycle source giữ; chưa runtime current chain | Source + fixture limit | BLOCKED |
| AC69 | Used gloves không returned usable | Cần runtime/authority tương ứng | Existing remaining/USED guard giữ; chưa current consumed-glove return test | Source + fixture limit | BLOCKED |
| AC70 | Giữ 30/5 | Kiểm trong phạm vi evidence; kết quả như requirement | Live SELECT, SQL catalog test, không catalog write | SELECT/HASH/SQL | PASS |
| AC71 | Nine codes/lifecycle/UOM resolve | Kiểm trong phạm vi evidence; kết quả như requirement | SELECT + SQL fixed9 | SQL/SELECT | PASS |
| AC72 | Không cần active Group A | Kiểm trong phạm vi evidence; kết quả như requirement | SQL 0 active/current norms, request đủ9 | SQL | PASS |
| AC73 | Assignment change không đổi KitVersion | Cần runtime/authority tương ứng | Source không query assignments; chưa SQL mutation assignment current | Source/fixture | BLOCKED |
| AC74 | Missing/incompatible kit rõ lỗi | Kiểm trong phạm vi evidence; kết quả như requirement | SQL inactive CL-MOP warning; UI missing không covered/submit; UOM check source | SQL/UI | PASS |
| AC75 | 24 non-maintenance requestable targets | Kiểm trong phạm vi evidence; kết quả như requirement | SQL options24 =13PERSONAL/6LINEN/5ROOM; không phải24 fulfill pass | SQL | PASS |
| AC76 | Cả6 maintenance bị deny | Kiểm trong phạm vi evidence; kết quả như requirement | SQL iterate6 item IDs, không document mới | SQL | PASS |
| AC77 | Backend enforce maintenance | Cả personal endpoint và generic document phải từ chối | POST direct6 bị MATERIAL_ITEM_NOT_ELIGIBLE; generic Line chặn17 item ngoài personal, submit chặn draft sai | SQL | PASS |
| AC78 | Linen request intent6 | Cần runtime/authority tương ứng | 6 options; integrated Create/submit test SKIP | SQL options/fixture | BLOCKED |
| AC79 | Linen không falsely consume | Cần runtime/authority tương ứng | Code chỉ Work.Create/Act; positive SQL intent chưa execute | Source/fixture | BLOCKED |
| AC80 | Không fabrications linen positions/laundry | Cần runtime/authority tương ứng | Không source tạo position/state; positive SQL chưa execute | Source/fixture | BLOCKED |
| AC81 | RM-SLIPPER đúng consumable route | Kiểm trong phạm vi evidence; kết quả như requirement | SELECT PAIR/CONSUMABLE; SQL personal MR không room/stock | SQL/SELECT | PASS |
| AC82 | Room reusable dùng coordination hợp lệ | Cần runtime/authority tương ứng | Code có; positive current SQL test SKIP | Source/UI/fixture | BLOCKED |
| AC83 | Room reusable không vào personal holding | Cần runtime/authority tương ứng | Classifier tách ROOM, MR chỉ PERSONAL; positive mixed SQL chưa chạy | UNIT/Source | BLOCKED |
| AC84 | Authorized room context | Cần runtime/authority tương ứng | UI bắt chọn own work; server predicate+recipient; current SQL positive/negative chưa chạy | UI/Source/fixture | BLOCKED |
| AC85 | Không bypass room allocation | Kiểm trong phạm vi evidence; kết quả như requirement | Existing SQL HK direct ReceivingRoomId denied; role gate giữ | SQL | PASS |
| AC86 | Mixed grouping đúng purpose | Kiểm trong phạm vi evidence; kết quả như requirement | Policy classifier UNIT + mixed UI3groups; backend routing read | UNIT/UI | PASS |
| AC87 | Mixed outcome đúng success/failure | Cần runtime/authority tương ứng | UI atomic retry/result PASS; actual mixed transaction SQL chưa execute | UI/fixture | BLOCKED |
| AC88 | Retry không duplicate successful groups | Cần runtime/authority tương ứng | UI same payload/key3groups PASS; SQL personal replay PASS; mixed SQL SKIP | SQL/UI/fixture | BLOCKED |
| AC89 | Select-all loại maintenance/disabled | Kiểm trong phạm vi evidence; kết quả như requirement | Browser disabled row/maintenance excluded, chọn current only | UI | PASS |
| AC90 | Cross-category quantities/context giữ | Kiểm trong phạm vi evidence; kết quả như requirement | Browser selection/qty qua tab và bổ sung room/recipient context | UI | PASS |
| AC91 | Expanded catalog không thay initial9 | Kiểm trong phạm vi evidence; kết quả như requirement | SQL options24, initial9 fixed; không lấy additional làm initial | SQL | PASS |
| AC92 | Manual lifecycle invariants | Cần runtime/authority tương ứng | Partial approve/post SQL PASS; full integrated receipt/use/return chưa chạy | SQL subset/fixture | BLOCKED |
| AC93 | Maintenance task-specific giữ | Kiểm trong phạm vi evidence; kết quả như requirement | Source unchanged; unit/Compact regression, không claim SQL full chain | UNIT/CI | PASS |
| AC94 | Không live/schema/patch/grant/lifecycle changes | Kiểm trong phạm vi evidence; kết quả như requirement | Command scope + database hash0 + SELECT | HASH/SELECT | PASS |

**94 = 64 PASS + 29 BLOCKED + 1 NOT_RUN; 0 FAIL.** Đây là AC, không phải tổng tests.


### S10. Regression impact

| Module | Ảnh hưởng cuối / giới hạn |
|---|---|
| Warehouse | Chỉ thay lựa chọn/khởi tạo MR; post/batch/stock protections không sửa. SQL partial approval/post giữ pipeline không cộng trùng; full lifecycle chưa chạy lại |
| Staff supplies | Tái dùng usable holdings và transit; không sửa receipt/use/return. Initial SQL có no-stock assertion; mixed intent chưa runtime current |
| Dispatch / floors | Không sửa scheduling/assignment/trigger; initial không query dispatch. ROOM chỉ đọc actual assigned work; positive integrated scope test SKIP |
| Overnight Cycle | Giữ WorkDate và Covers, không dùng browser clock. Full unit/Compact có regression; chưa host test qua midnight |
| Inspection / REWORK / readiness | Không sửa workflow; reusable coordination không tự đặt room READY hay tạo incident. Full chain còn fixture blocker |
| Maintenance | Backend chặn6item ở HK route, không đổi work-specific request/execute. Unit/Compact giữ; SQL current có/không vật tư chưa chạy |
| Assets / room allocation | Không đổi AssetService hoặc generic creator gates từ vòng trước; room requests không masquerade personal MR. Positive creator permission blocker giữ |
| Notifications | PERSONAL giữ keeper queue; coordination dùng WORK_ASSIGNED theo WorkService cho recipient thực. Chưa kiểm SignalR/browser delivery thật |
| PMS / Booking Simulator | Không sửa source/config. Unit và room event UI pass theo suite; external sync E2E NOT_RUN |
| Authorization | HK + IR_CREATE/MR_CREATE/session/membership/active duty giữ; recipient phải active/on-duty đúng role/branch/IR_PROCESS, không self. Room context kiểm server |
| Deployment | Không patch/dependency/SchemaGate đổi. API/UI phải cùng version; external consumers cần review groups nullable documentId và removal AssignedRooms |

Không sửa WorkService, accounting, V1 entities hoặc Compact mappings. Tham số WorkService từ controller chỉ để gọi service cũ trong transaction chung. Source review không thay thế SQL mixed rollback/race. Không spawn subagent: phiên chỉ có wait_agent, không có công cụ spawn/delegate gọi được; không ghi bằng chứng audit agent giả.

### S11. Exact consolidated GitHub Desktop manifest — 30 files

Tick đúng **30 đường dẫn dưới đây: 29 source/test + báo cáo**. So R có thêm đúng một production partial MaterialCoordination. Source cuối vẫn gồm các thay đổi tích hợp trước, không commit riêng UI bỏ API/test. Nhãn “giữ” nghĩa không sửa thêm trong S, không phải file đã committed.

| Path | Nguồn / thay đổi S |
|---|---|
| src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs | Post-integration + R, sửa S: bỏ AssignedRooms; context/group result |
| src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs | Post-integration + R, sửa S: FromServices WorkService |
| src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs | Post-integration + R, sửa S: options/routing/atomic/replay |
| src/HotelOps.Api/Compact/Services/RequestWorkflowService.InitialKit.cs | Mới ở R, sửa S: fixed9; bỏ room/A |
| src/HotelOps.Api/Compact/Services/RequestWorkflowService.MaterialCoordination.cs | Mới ở S: purposes, scope, recipients, reusable intent |
| src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs | Post-integration giữ |
| src/HotelOps.Api/Compact/Services/DocumentService.RoomAllocation.cs | Post-integration giữ creator gate |
| src/HotelOps.Api/Compact/Services/DocumentService.cs | Giữ generic/inherited creator gate; S thêm personal eligibility ở Line và submit, tránh bypass routing |
| src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs | Post-integration giữ categories |
| src/HotelOps.Api/Compact/Services/InsightService.Owner.cs | Post-integration giữ categories |
| frontend/src/compact/personal-material-request.tsx | Mới post-integration, sửa R/S: fixed kit và mixed context/results |
| frontend/src/compact/personal-material-request.css | Mới R, giữ S |
| frontend/src/compact/inventory-categories.ts | Mới R, giữ shared category labels |
| frontend/src/compact/personal-materials.tsx | Mới post-integration, giữ S |
| frontend/src/compact/housekeeping-personal.tsx | Post-integration giữ |
| frontend/src/compact/personal-overview.tsx | Post-integration giữ |
| frontend/src/compact/requests.tsx | Post-integration giữ |
| frontend/src/compact/workday.tsx | Post-integration giữ |
| frontend/src/compact/api.ts | Post-integration + R, sửa S: error Việt |
| frontend/src/compact/ui.tsx | Post-integration giữ labels |
| frontend/src/compact/stock.tsx | Post-integration + R, giữ S |
| frontend/src/compact/documents.tsx | Post-integration giữ |
| frontend/src/compact/room-allocation.tsx | Post-integration giữ |
| frontend/src/compact/assets.tsx | Post-integration giữ |
| frontend/src/compact/asset-bulk-registration.tsx | Post-integration giữ |
| frontend/src/compact/rooms.tsx | Post-integration giữ |
| tests/HotelOps.Compact.Tests/V3PersonalMaterialTests.cs | Mới post-integration, sửa R/S: fixed9 SQL, maintenance6, generic17/submit deny, slipper, integrated skip |
| tests/HotelOps.Compact.Tests/PersonalKitPolicyTests.cs | Mới R, sửa S: lifecycle routing/unit |
| frontend/tests/compact-post-integration.test.mjs | Mới post-integration, sửa R/S: fixed-kit errors, mixed grouping/retry |
| docs/HotelOps_V3_Post_Integration_Summary.md | Báo cáo duy nhất; giữ A–R, thêm S |

Không tick user-owned database/patches/20261206_housekeeping_dispatch.sql, .impeccable/, docs/verification/hotelops-v3/, docs/deployment/HotelOps_V3_Docker_Smoke_Fix.md; không tick TEMP/logs/screenshots/TRX/build/secrets. Không delete/discard các file đó. Đối chiếu status đầu S và cuối, không có file source ngoài manifest. Không đổi branch/HEAD, index không có staged changes.

Commit message gợi ý (chưa stage/commit):

~~~text
fix(hotelops): finalize fixed housekeeping kit and lifecycle-aware material requests
~~~

### S12. Manual demo guide

Dùng môi trường đủ V3+Dispatch+Cycle, backend/frontend cùng build, accounts/role/ca hợp lệ. Những bước dưới là **hướng dẫn chưa chạy live**, không yêu cầu khởi động live để có evidence. Fixture integrated hiện chưa có; không giả sessions/password hoặc grant để bypass. Không lấy số lượng demo thay sự kiện thực tế.

| Bước | Vai trò / thao tác | Kết quả phải thấy / giới hạn |
|---:|---|---|
| 1 | HK trong ca WORKING đúng branch, có membership/quyền thật | WorkDate gốc, kể cả ca đêm; không auto issue |
| 2 | HK → Tổng quan → Vật tư của tôi | Own holdings/receipt/history, không workday manager |
| 3 | HK → Yêu cầu vật tư đầu ca | Modal read-only |
| 4 | Xem9món khi chưa có holdings/pipeline | 1 cây lau,3khăn,4đôi găng,5amenities×10,giấy5; chỉ shortage>0 |
| 5 | Kiểm khi A vẫn inactive | Kit không báo thiếu room norm; không activate A |
| 6 | Kiểm trước khi được giao phòng | Cùng targets; không đếm phòng/sức chứa |
| 7 | Gửi initial | MR pending, server reason; stock/holdings chưa đổi; repeated initial pending bị chặn |
| 8 | Keeper duyệt đủ/một phần | Chỉ approved quantity; chưa movement |
| 9 | Keeper derive ISSUE rồi post | Stock giảm đúng lượng; giữ batch/provenance |
| 10 | HK xác nhận actual receipt từng phần | Chỉ phần nhận usable, transit remainder; không trừ kho lần2 |
| 11 | HK nhận/start công việc được giao | Dispatch/continuation/ảnh guards giữ; current SQL full chain BLOCKED |
| 12 | HK mở Bổ sung vật tư giữa ca | Năm nhóm, lý do bắt buộc |
| 13 | Chọn amenities | PERSONAL, decimal rules theo base |
| 14 | Chọn hóa chất | PERSONAL; cho lít thập phân |
| 15 | Chọn cây lau/khăn lau | PERSONAL reusable, integer; không USE tiêu hao |
| 16 | Chọn linen | LINEN coordination; chọn thủ kho đang trong ca; chưa physical handover |
| 17 | Chọn room spare | Slipper PERSONAL; reusable ROOM cần work/phòng và giám sát thật |
| 18 | Mở maintenance | Khóa, thông báo đúng; không chọn/gửi item bảo trì |
| 19 | Select-all current | Không chọn blocked/maintenance/nhóm khác; indeterminate |
| 20 | Chuyển nhóm rồi quay lại | Quantity/checkbox và summary giữ nguyên |
| 21 | Review summary purposes | PERSONAL / LINEN / ROOM riêng; biết nhóm nào chỉ phối hợp |
| 22 | Gửi hỗn hợp | Một giao dịch all-or-none; lỗi không báo success; actual mixed SQL còn BLOCKED |
| 23 | Keeper/giám sát mở Yêu cầu nội bộ | MR ở queue vật tư; coordination ở Yêu cầu thông thường theo recipient; IDs thực |
| 24 | Bàn giao theo workflow được hỗ trợ | PERSONAL actual receipt; LINEN/ROOM IR chỉ intent, bàn giao/circulation chưa implement |
| 25 | HK ghi actual USE tại own work | Giảm usable consumable; không lấy target initial làm USE; kho không trừ lần2 |
| 26 | Kiểm reusable tools | Không consume vì hoàn tất phòng; giữ custody/manual return |
| 27 | Kiểm linen | Submit/complete coordination không tạo stock/USE; không tự tăng clean availability |
| 28 | HK đề nghị trả phần unused | Request không tự nhập kho; không trả găng đã USED |
| 29 | Keeper xác nhận return thật | Kho/condition/ledger cùng nguồn, partial/retry guards |
| 30 | Kết thúc ca đúng work guards | Giữ phần còn lại, không auto return |

Từ coordination đồ phòng, giám sát phải xác minh tình huống thật rồi dùng room issue/replacement hoặc authorized allocation hiện có. Không ép báo hỏng để có đường xuất; thiếu MR_CREATE/ROOM_VIEW theo ma trận hiện tại thì dừng, không cho HK tạo room MR. Toàn bộ positive mixed/physical sequence trên current contract cần fixture/authority trước nghiệm thu; bốn bước kit/request/deny được SQL service kiểm riêng không thay full demo.

### S13. Remaining blockers và kết quả kiểm chứng

- **ROOM_NORM_REQUIREMENT = SUPERSEDED_BY_OWNER_FIXED_KIT_DECISION**; không còn coi A inactive là blocker kit.
- Current fixture V3-only …5109 chạy được request/preview/pipeline; thiếu Dispatch/Cycle để chạy integrated initial/context/mixed transaction và physical lifecycle. …5110 kiểm metadata cũng thiếu dispatch. Hai bài integrated giữ SKIP; không provision schema, không bypass marker/SchemaGate.
- 11 món coordination có source/UI/options, nhưng positive SQL tạo/gửi/mixed rollback chưa execute. LINEN laundry/circulation/physical handover không có workflow hoàn chỉnh trong scope; ROOM coordination không tự fulfill hoặc auto-create incident. Không gọi 24món fully operational.
- Creator authority MR_CREATE/ROOM_VIEW của room allocation vẫn chưa được owner chốt; không grant. Initial fixed kit không giải quyết blocker này.
- Password login, host/API HTTP mới, concurrent initial/mixed race, complete maintenance/inspection/REWORK/OM disposal, external PMS/Simulator và Docker không được chạy trong S. Không tính unit/UI mock thành E2E.
- API compatibility: deploy UI/API cùng version, review external consumers; idempotency key chưa bền qua browser reload. Future IR_TYPE configuration chặn shortcut coordination thay vì bỏ validation.

Giới hạn fixture cụ thể: current WorkService.Create(INTERNAL_REQUEST, AssigneeUserId) ghi WorkAssignment; mapping hiện có chứa workday_assignment_id và is_cross_floor_support. Clone V3-only thiếu các cột Dispatch này. Vì vậy không thể coi positive coordination trên clone đó là kiểm chứng current contract; không bỏ mapping, không sửa schema/marker để chạy test.

| Kiểm chứng thực thi | Kết quả | Evidence tại %TEMP%\hotelops-fixed-kit\ |
|---|---|---|
| Restore | PASS; lượt đầu có 2 NU1900 do không truy cập vulnerability endpoint | restore.log; không tắt NuGet audit |
| dotnet build HotelOps.slnx trên source cuối | PASS, 0 warning / 0 error | build-routing-verified.log |
| Backend toàn solution, không bật SQL env | 574 total: **432 PASS / 142 SKIP / 0 FAIL** | backend-full-routing-verified.log |
| Focused backend + SQL rollback | 38 total: **36 PASS / 2 SKIP / 0 FAIL** | backend-focused-routing-verified.log |
| Phân rã focused | **28 policy tests + 8 SQL service tests PASS**; 2 integrated tests SKIP | Cùng log; SQL chỉ clone …5109, rollback |
| npm.cmd run build sau UI cuối | PASS; 2 cảnh báo SignalR PURE annotation có sẵn | frontend-build-verified.log |
| Browser focused sau UI cuối | **17 PASS / 0 FAIL** | frontend-focused-verified.log; API mock |
| Compact CI sau UI cuối | **73 PASS / 0 FAIL** | compact-verified.log; không phải HTTP/SQL E2E |
| Full frontend | 3.874 total: **3.873 PASS / 1 SKIP / 0 FAIL** | frontend-full.log; 1.435,7 giây |
| git diff --check | PASS; chỉ thông tin normalization LF→CRLF | Kiểm sau source/report cuối |
| Database files | **10 files, 0 hash thay đổi** | database-start.json đối chiếu cuối; cả patch user-owned được giữ |
| Database live, password login, API host, Docker, external PMS | Không thực thi mutation/login/host/smoke | Live chỉ SELECT; không gọi đó là runtime PASS |

Full frontend được khởi động trước sửa cuối giữ lựa chọn mất khả dụng khi catalog refresh và test thứ 17. Sau delta đó đã chạy lại build, focused17 và Compact73; không diễn giải full suite thành lượt bắt đầu sau source cuối. Một frontend skip vẫn là test AuthProvider legacy cần mounted authorization revalidation đã công bố ở K, không phải một yêu cầu cấp phép đang chờ. Trong full backend, 8 SQL tests mới/chỉnh sửa cũng bị skip vì không bật env; đã chạy riêng PASS, không cộng thành 440 PASS toàn solution hoặc biến 142 skip thành pass. Hai focused skip là initial integration và mixed coordination, cần fixture current đầy đủ.

Lệnh kiểm chứng (root trừ các lệnh frontend):

~~~powershell
dotnet build HotelOps.slnx
dotnet test HotelOps.slnx --no-build --no-restore --logger 'console;verbosity=normal'
# Biến chỉ ở process kiểm thử; test tự kiểm prefix database và rollback.
$env:HOTELOPS_V3_TEST = 'Server=KienPC\SQL2022;Database=HotelOpsCompactV3Test20261205109;Integrated Security=True;TrustServerCertificate=True'
dotnet test HotelOps.slnx --no-build --no-restore --filter 'FullyQualifiedName~PersonalMaterials|FullyQualifiedName~PersonalKit' --logger 'console;verbosity=normal'
Remove-Item Env:HOTELOPS_V3_TEST
# Từ frontend:
npm.cmd run build
node --test tests/compact-post-integration.test.mjs
npm.cmd run test:compact:ci
npm.cmd test
# Từ root:
git diff --check
~~~

Lỗi trong quá trình làm được giữ nguyên evidence: backend-focused-verified.log có 34 PASS / 1 FAIL / 2 SKIP, lỗi SQL `Incorrect syntax near ')'` ở bài pipeline khi đọc AdditionalMaterialOptions. Chạy riêng backend-pipeline-diagnostic.log và các lượt focused sau đó đều PASS, gồm lượt cuối 36/2; **chưa xác định nguyên nhân lần lỗi không tái hiện**, không khẳng định đã sửa root cause. Build-routing-first.log có CS7036 vì test mới thiếu UnitCost/SourceLineId; đã bổ sung đúng tham số nullable và chạy lại build/full/focused. Frontend lượt đầu lỗi assertion còn kỳ vọng nhãn maintenance cũ; đã sửa expectation theo UI mới và chạy lại. Lượt build frontend trong sandbox không chạy được esbuild; build ngoài sandbox được duyệt đã PASS, không đổi execution policy/dependency. Script chuẩn bị gặp Python không có và Node syntax error trước ghi file; chuyển sang Node/PowerShell UTF-8, không coi các lệnh lỗi là PASS. Không có auto-review rejection tồn đọng.

Đối chiếu cuối: main / 2134595ddd1c716252eca390cbc9c8f8d3feab4c; index không có staged files. Working tree gồm đúng manifest S11 và các thay đổi owner đã có; không xóa/discard artifacts. Không sửa SRS, shared config, permissions, database patch hoặc snapshots. Số liệu AC cuối **94 = 64 PASS + 29 BLOCKED + 1 NOT_RUN, 0 FAIL** chỉ đúng trong phương pháp ở S9. Readiness là review có điều kiện, chưa phải nghiệm thu full integration/release.

~~~text
PROJECT = HotelOps
BASELINE_HEAD = 2134595ddd1c716252eca390cbc9c8f8d3feab4c
CURRENT_BRANCH = main
INITIAL_KIT_POLICY = FIXED_NINE_ITEM_STANDARD_KIT
INITIAL_KIT_IMPLEMENTED = PASS_V3_SERVICE_SQL_AND_MOCK_UI_CURRENT_INTEGRATION_BLOCKED
REUSABLE_KIT_ITEMS = CL-MOP_1_CL-CLOTH_3
CLEANING_CONSUMABLE_ITEMS = DEMO-ITEM-5_4_PAIRS
ROOM_CONSUMABLE_ITEMS = SHAMPOO_BODYWASH_TOOTHBRUSH_TOOTHPASTE_WATER_10_EACH_TOILETPAPER_5
GLOVE_LIFECYCLE = CONSUMABLE
GLOVE_BASE_UNIT = PAIR
ROOM_ASSIGNMENT_DEPENDENCY_REMOVED = YES_INITIAL_ONLY
LEGACY_GROUP_A_DEPENDENCY_REMOVED = YES_INITIAL_POLICY_AND_WAREHOUSE_RESOLUTION
ROOM_NORM_REQUIREMENT = SUPERSEDED_BY_OWNER_FIXED_KIT_DECISION
ZERO_ASSIGNMENT_INITIAL_REQUEST = PASS_SQL_FIXED9
HOLDINGS_DEDUCTION = IMPLEMENTED_UNIT_PASS_FULL_CONDITION_SQL_BLOCKED
OUTSTANDING_DEMAND_DEDUCTION = PASS_SQL_PARTIAL_APPROVAL_POST_NO_DOUBLE_COUNT_RECEIPT_RETEST_BLOCKED
INITIAL_DUPLICATE_PROTECTION = PASS_SQL_KEY_REPLAY_PENDING_GUARD_RACE_NOT_RUN
INITIAL_SERVER_VALIDATION = PASS_SQL_TAMPER_STALE_AND_READONLY_UI
INITIAL_READ_ONLY_UI = PASS_MOCK_BROWSER
TARGET_HK_REQUESTABLE_ITEMS = 24
HK_REQUESTABLE_INTENT_COUNT = 24_CATALOG_ROUTING_11_COORDINATION_POSITIVE_SQL_NOT_VERIFIED
HK_FULLY_SUPPORTED_FULFILLMENT_COUNT = 13_EXISTING_PERSONAL_CONTRACT_FULL_LIFECYCLE_RETEST_BLOCKED
LINEN_REQUESTABLE_ITEMS = 6_COORDINATION_INTENT
AMENITIES_REQUESTABLE_ITEMS = 6_PERSONAL
CLEANING_REQUESTABLE_ITEMS = 6_PERSONAL
ROOM_SPARE_REQUESTABLE_ITEMS = 6_ONE_PERSONAL_FIVE_COORDINATION
MAINTENANCE_REQUESTABLE_ITEMS = 0
MAINTENANCE_BACKEND_RESTRICTION = PASS_SQL_PERSONAL_ENDPOINT_GENERIC_LINE_AND_SUBMIT
LINEN_REQUEST_WORKFLOW = EXISTING_INTERNAL_REQUEST_IMPLEMENTED_POSITIVE_SQL_BLOCKED
LINEN_PHYSICAL_HANDOVER = NOT_IMPLEMENTED_AS_NEW_WORKFLOW
LINEN_CIRCULATION = UNSUPPORTED_FULL_LAUNDRY_CONTRACT
LINEN_CONSUMPTION_PREVENTION = NO_STOCK_USE_IN_INTENT_SOURCE_POSITIVE_SQL_BLOCKED
ROOM_SPARE_CONSUMABLE_WORKFLOW = RM-SLIPPER_PERSONAL_MR_SQL_PASS
ROOM_SPARE_REUSABLE_WORKFLOW = ROOM_COORDINATION_IMPLEMENTED_POSITIVE_SQL_BLOCKED
ROOM_REPLACEMENT_AUTHORIZATION = EXISTING_GUARDS_PRESERVED_CREATOR_PERMISSION_DECISION_PENDING
MIXED_SELECTION_ROUTING = IMPLEMENTED_PERSONAL_LINEN_ROOM_UNIT_AND_UI_PASS
MIXED_SUBMISSION_ATOMICITY = SINGLE_EXISTING_TRANSACTION_SOURCE_VERIFIED_SQL_ROLLBACK_RACE_BLOCKED
PARTIAL_SUCCESS_HANDLING = ALL_OR_NONE_NO_FALSE_SUCCESS_MOCK_UI_PASS
DUPLICATE_REQUEST_PROTECTION = PERSONAL_SQL_PASS_MIXED_UI_PASS_MIXED_SQL_BLOCKED
MID_SHIFT_CATEGORY_TABS = FIVE_MAINTENANCE_LOCKED
SELECT_ALL_CURRENT_CATEGORY = PASS_BROWSER
INDETERMINATE_CHECKBOX = PASS_BROWSER
CROSS_CATEGORY_SELECTION = PASS_BROWSER_INCLUDING_REMOVED_ITEM_AFTER_REFRESH
WAREHOUSE_RESOLUTION = AUTHORITATIVE_SINGLE_ELIGIBLE_FIXED9_INITIAL_NO_A
REFILL_403_REGRESSION = PASS_SQL_ELIGIBLE_AND_NEGATIVE_CASES
INFINITE_RETRY_REGRESSION = PASS_BROWSER_TERMINAL_ERRORS
HOUSEKEEPING_DISPATCH_REGRESSION = UNIT_UI_PASS_FULL_SQL_BLOCKED
OVERNIGHT_CYCLE_REGRESSION = UNIT_UI_PASS_FULL_SQL_BLOCKED
INSPECTION_REWORK_REGRESSION = UNIT_UI_PASS_FULL_SQL_BLOCKED
MAINTENANCE_REGRESSION = UNIT_UI_PASS_FULL_SQL_BLOCKED
WAREHOUSE_V3_LIFECYCLE_REGRESSION = REQUEST_PARTIAL_APPROVAL_POST_SQL_PASS_FULL_CHAIN_BLOCKED
PMS_REGRESSION = UNIT_UI_PASS_EXTERNAL_SYNC_NOT_RUN
BACKEND_BUILD = PASS_0_WARNINGS_0_ERRORS_FINAL
BACKEND_TESTS = 432_PASS_142_SKIP_0_FAIL
BACKEND_FOCUSED_TESTS = 36_PASS_2_SKIP_0_FAIL
ISOLATED_SQL_TESTS = 8_PASS_ROLLBACK_V3_ONLY
FRONTEND_BUILD = PASS_2_EXISTING_SIGNALR_WARNINGS
FRONTEND_FOCUSED_TESTS = 17_PASS_0_FAIL
FRONTEND_FULL_TESTS = 3873_PASS_1_SKIP_0_FAIL_STARTED_BEFORE_FINAL_UI_DELTA
COMPACT_CI = 73_PASS_0_FAIL_AFTER_FINAL_UI
ACCEPTANCE_TOTAL = 94
ACCEPTANCE_PASS = 64
ACCEPTANCE_FAIL = 0
ACCEPTANCE_BLOCKED = 29
ACCEPTANCE_NOT_RUN = 1
INTEGRATED_SQL_VERIFICATION = BLOCKED_MISSING_AUTHORIZED_CURRENT_CONTRACT_FIXTURE
REMAINING_BLOCKERS = CURRENT_SQL_FIXTURE_COORDINATION_AND_PHYSICAL_LIFECYCLES_ROOM_CREATOR_AUTHORITY_UNREPRODUCED_SQL_FAILURE
DATABASE_CHANGED = NO
DATABASE_SCHEMA_CHANGED = NO
DATABASE_PATCH_FILES_CHANGED = NO
DATABASE_PERMISSION_DATA_CHANGED = NO
DATABASE_LIFECYCLE_DATA_CHANGED = NO
SUPPLY_CONFIGURATIONS_CHANGED = NO
GIT_STAGE_PERFORMED = NO
GIT_COMMIT_CREATED = NO
GIT_PUSH_PERFORMED = NO
SUMMARY_UPDATED = YES_A_R_PRESERVED_S1_S13_ADDED
SUMMARY_FILE = docs/HotelOps_V3_Post_Integration_Summary.md
FINAL_COMMIT_FILE_COUNT = 30
OVERALL_READINESS = CONDITIONAL_REVIEW_NOT_FULL_INTEGRATION_ACCEPTANCE_OR_RELEASE
~~~


## T. DIRECT STOREKEEPER APPROVAL AND ROOM SUPPLY AUTHORIZATION

Ngày 10/12/2026. ISSUE-29–35, theo quyết định owner trong attachment RESOLVE ROOM SUPPLY REQUEST AUTHORIZATION AND DIRECT STOREKEEPER APPROVAL. Tiếp tục working tree main/2134595ddd1c716252eca390cbc9c8f8d3feab4c theo yêu cầu trực tiếp; không đổi nhánh/stage/commit. A–S giữ nguyên lịch sử, gồm các blockers và tổng tests tại thời điểm đó. T thay thế ROOM coordination bắt buộc qua supervisor ở S, không thay fixed9 hoặc biến bằng chứng cũ thành kiểm thử mới.

### T1. Quyết định cuối và mức hoàn tất

HK yêu cầu đồ phòng reusable cho đúng công việc/phòng được giao trực tiếp đến hàng đợi thủ kho bằng MATERIAL_REQUEST có ReceivingRoomId. Không chọn giám sát, không cần giám sát/OM duyệt trung gian. Supervisor và OM được tạo yêu cầu cho một hoặc nhiều phòng bằng capability chuyên biệt, không cần cấp MR_CREATE hay mở ROOM_VIEW tổng quát. Thủ kho độc lập duyệt đủ/một phần/từ chối, rồi physical ISSUE riêng; request/approval không tăng room position. LINEN gồm 6 món tiếp tục INTERNAL_REQUEST đến keeper, chỉ coordination.

**Tạo yêu cầu của quản lý, duyệt của thủ kho và xuất đồ vào phòng đã chạy SQL service rollback và UI mock. BLOCKER 02 chưa đóng hoàn toàn:** HK assigned-room positive và mixed/linen integrated còn SKIP do thiếu fixture Dispatch/Cycle. Không tuyên bố nghiệm thu full integration/release. Tổng AC mới **94 = 65 PASS + 28 BLOCKED + 1 NOT_RUN, 0 FAIL**, PASS chỉ theo phương pháp dưới đây. So S chỉ AC19 được nâng trong phạm vi SQL quản lý đã ghi; không nâng HK positive bằng phép suy diễn từ cùng accounting.

### T2. Root cause và authorization audit

Evidence: %TEMP%/hotelops-direct-storekeeper/permission-readonly.log; SELECT live, không ghi. HK có MR_CREATE/MR_VIEW/IR_CREATE/ROOM_VIEW; supervisor có CLEANING_ASSIGN và grant ROOM_VIEW nhưng Access.Allows cố ý loại HOUSEKEEPING_SUPERVISOR khỏi ROOM_VIEW, đồng thời thiếu MR_CREATE/MR_VIEW. OM có MR_VIEW/ROOM_VIEW nhưng thiếu MR_CREATE. Keeper có MR_VIEW/MR_APPROVE_L1/MR_FULFILL/STOCK_ISSUE_POST nhưng thiếu MR_CREATE. Những grants được đọc đều BRANCH; hai branch có48 active rooms mỗi branch, Room.DepartmentId thuộc HK. Đây là snapshot lúc đọc, không cam kết dữ liệu bất biến.

Gate cũ role+MR_CREATE+ROOM_VIEW vừa chặn manager hợp lệ vừa không thể dùng làm quyền HK own-work. Chỉ sửa menu hoặc cấp MR_CREATE đơn lẻ không giải quyết supervisor ROOM_VIEW. HasRole không tự xác minh session/account; capability mới kết hợp role đang hiệu lực với Access.Allows/Require trên quyền hiện có, membership và scope từ database. Không sửa Access, auth middleware, global policy hoặc permission records. NotificationService nhận cùng capability CLEANING_ASSIGN và department scope cho giám sát đọc thông báo MR; không mở thông báo ngoài bộ phận khi thiếu MR_VIEW.

| Vai trò / chức năng | Capability thực tế | Scope và kiểm tra |
|---|---|---|
| HK initial/additional PERSONAL gồm 13 món | HK_STAFF+IR_CREATE+MR_CREATE, session/account/branch/employment/duty cũ | Own actor; fixed9/personal eligibility không đổi |
| HK ROOM gồm 5 món | Cùng quyền HK, endpoint chuyên biệt lấy RoomWorkId; private CreateCore capability | ACTIVE own CLEANING/REWORK, chưa ended/completed/closed, room active/current turnover, workday_assignment_id đúng duty, shift HK cùng department, Covers thời gian thực |
| HK generic/bulk room | Không có capability từ payload | Direct ReceivingRoomId, inherited room, bulk, arbitrary room bị từ chối; không issue/approve/position mutation |
| Supervisor room create/read | HOUSEKEEPING_SUPERVISOR+CLEANING_ASSIGN qua Access | Active branch/employment; room.DepartmentId thuộc department employment; write qua Access.Require giữ command shift policy |
| OM room create/read | OPERATION_MANAGER+MR_VIEW qua Access | Branch active/membership; tạo yêu cầu còn cần department employment của requester; không mở generic MR không room |
| Hàng đợi thủ kho/approve/fulfill | Independent STOREKEEPER cùng branch, MR_APPROVE_L1/STOCK_ISSUE_POST và MR_FULFILL eligibility | Không chọn arbitrary account; account/role/membership hiệu lực; warehouse thuộc branch/policy. Queue có thể chờ ca; command approve/post vẫn kiểm ca theo filter/Access |
| LINEN recipient | STOREKEEPER active/on-duty+IR_PROCESS, không self | User chọn trong eligible recipients; nếu IR_TYPE đã cấu hình thì dùng flow thường, không bỏ validation |
| HK history | MR_VIEW và CreatedBy=actor | List/detail/history own only, kể cả grant hiện tại BRANCH |
| Supervisor history | Capability trên, department+branch | Room docs theo department của room; personal docs theo department chứng từ |
| OM history | Capability trên | Branch |
| Keeper history | STOREKEEPER+MR_VIEW | SourceWarehouseId thuộc branch; contract hiện không có grant warehouse-assignment riêng |

**DATABASE_PERMISSION_CHANGE_REQUIRED=NO cho implementation này.** Không có SQL grant đề xuất cần chạy; không permission code/schema/status/document kind mới. Nếu owner thu hồi anchor permissions sau này, capability bị từ chối; không fallback admin. Existing maintenance request/read fallback, OM write-off và keeper disposal giữ authority cũ.

### T3. Luồng và physical fulfillment

1. HK chọn ROOM gồm 5 món trong bổ sung → UI tải GET requests/materials/rooms chỉ khi cần → chọn work/phòng trong phạm vi thật. Server kiểm lại assignment/duty/turnover/warehouse, không tin roomId/purpose/actor do client tự đặt. Không lấy cả tầng làm scope.
2. Trong outer Atomic Serializable+StaffSupplies lock, PERSONAL tạo MR riêng không ReceivingRoomId; ROOM tạo MR riêng có room/sourceWork; LINEN gọi Work.Create→submit. Validate tất cả groups trước mutation; exception không bị nuốt. Audit PersonalMaterialRequest lưu payload/key/groups; AssignedRoomSupply lưu provenance cho đúng HK document.
3. Marker AssignedRoomSupply chỉ được ghi từ private server path. Line/submit/cancel của own HK room document kiểm marker và actual scope; generic Create không nhận capability. Manager room paths kiểm scope ở Create/direct/inherited, Line, submit và bulk. Derive ISSUE vẫn qua quyền keeper/source-approved; không tạo quyền MR generic mới. WorkService.ActDocument giữ wrapper hiện có, không có MR_CREATE bổ sung chặn manager submit.
4. Hàng đợi thủ kho được resolve từ role/permissions/account/branch hợp lệ, loại requester. Thiếu authority → MATERIAL_STOREKEEPER_UNAVAILABLE409, thông báo Việt. Room submit dùng notification PENDING_APPROVAL hiện có, recipients bị giới hạn vào queue hợp lệ; personal dùng services hiện có. Không thêm supervisor approval hoặc notification schema. SQL kiểm1 notification cho keeper được chọn, không kiểm delivery SignalR thật.
5. Keeper approve đủ hoặc lượng từng line, reject có reason hoặc request-information theo action cũ. APPROVED chưa xuất kho. Derive ISSUE rồi post kiểm approved remainder, warehouse/policy, quantity, stock/batch, provenance và separation-of-duties. SQL test room request 3 → approve 2 → post 1:room IN_USE tăng 1, movement tăng 1, staff balance không tăng; retry post bị từ chối và không thêm movement.
6. Supervisor/OM dùng form room allocation với danh sách scope từ backend; chọn1 hoặc nhiều phòng. Add/target, current positions, pending-target, key/payload, stock validation giữ. SQL chạy single/multiple add+replay của cả hai role; target được regression unit/mock/source, chưa concurrent target SQL.
7. Cấp reusable mới không tự tháo thiết bị cũ, không tạo incident giả, không ghi USE tiêu hao. Room replacement/recovery/remediation/write-off giữ workflow chuyên biệt; luồng HK mới không bypass chúng.

Fixed9 vẫn 1 cây lau/3 khăn/4 đôi găng/5 amenities×10/giấy5, trừ usable holdings/pipeline. InitialKit.cs không sửa trong T; không query normA/roomcount/capacity và không auto issue/end-return. Tập bổ sung vẫn24 options:PERSONAL gồm 13 món,LINEN gồm 6 món,ROOM gồm 5 món;6 maintenance bị loại. ROOM physical accounting có service hiện có nhưng không gọi cả24 món fully verified.

### T4. Lịch sử và LINEN

MaterialHistory đọc inventory_documents/lines, stock_movements, ledgers, reusable_movements, document_events và actual user/timestamps. Hiển thị requested/approved/issued/outstanding, requester/approver/issuer/reason/phòng/kho/bộ phận, actual receipts nếu personal. Room received=null; không suy receipt từ approved hoặc post. Lượng xuất thực tế quy đổi về đơn vị request; receipt/return event quantities ghi rõ đơn vị cơ sở. Nhãn sự kiện xử lý mã viết hoa đang lưu.

Returns trên balance/custody có thể gom nhiều lần cấp: trình bày riêng “Hoàn trả từ số dư chung, có thể gồm nhiều yêu cầu”, không trừ chúng như return riêng của một MR. Reusable return dùng RECOVERY từ staff position sang warehouse, không dùng enum RETURN giả. Query mới đã chạy cho document history nhưng scenario actual receipt/return khác 0 chưa chạy lại; không coi empty result là xác minh đầy đủ provenance của pooled return.

LINEN tên/mã/quantity/unit/reason và recipient vẫn được ghi description/audit của INTERNAL_REQUEST. Người nhận xử lý bằng Work actions, lịch sử ở Yêu cầu thông thường. Completion chỉ hoàn tất coordination, không warehouse ISSUE/USE/holding/clean availability hoặc bằng chứng giặt/bàn giao vật lý. Positive LINEN/mixed SQL vẫn cần integrated fixture; không thêm module laundry.

### T5. API, UI và tương thích

Prefix /api/v2; controller chỉ chuyển HTTP vào services hiện có. Hai partial DocumentService mới, không service DI/project/mapping mới.

| Endpoint / màn | Thay đổi |
|---|---|
| GET requests/refill-options | Additional giữ categories24; ROOM không phụ thuộc IR_TYPE, LINEN vẫn giữ cấu hình/recipient guard; không trả supervisor recipients |
| GET requests/materials/rooms | Mới: own active assigned work/room DTO cho HK; query riêng tránh ép initial/options đọc Dispatch |
| POST requests/materials | RoomWorkId cho ROOM; bỏ RoomRecipientId; PERSONAL/ROOM thành2 documentgroups riêng, LINEN=work; atomic=true/key replay giữ |
| GET requests/materials | Own scoped history có cả room MR; không chỉ personal/no-room như S |
| GET documents/room-allocation/options | Mới: rooms/departments/location/type/items/warehouses trong capability; item code/baseUnitId cho line editor; không mở general room/catalog endpoint |
| POST documents, lines, actions, room-allocation | Áp dụng capability và item/scope checks nhất quán; generic HK room vẫn403 |
| GET documents/material-history | Mới:20/trang, scope theo bảng T2; GET documents/list/detail cũng dùng scope tương ứng |
| requests/app/documents | Supervisor được vào tab yêu cầu vật tư bằng CLEANING_ASSIGN, OM bằng quyền hiện có; room creator button dùng capability, generic create vẫn kiểm quyền cũ |
| Personal form | Năm tabs,maintenance khóa,selection/qty/reason/key giữ; ROOM chỉ chọn work/phòng, không supervisor; kết quả ROOM=document |
| Shared history component | Dùng ở workspace HK và manager document list; mở lịch sử mới fetch; retries explicit |

Deploy UI/API cùng phiên bản. RoomRecipientId/roomRecipients không còn trong contract mới; unknown JSON field từ client cũ không cấp quyền, nhưng consumer cần review. ROOM resource đổi từ work→document; documentId là first document group, consumers nên đọc groups. Không lưu operationKey bền qua browser reload; đóng/reload lúc kết quả chưa rõ vẫn cần kiểm lịch sử. Không chạy deploy/HTTP host/live password login trong T.

### T6. Kiểm thử và bằng chứng

Evidence local tại %TEMP%/hotelops-direct-storekeeper/, không commit logs/screenshots/TRX. Build/unit/mock/SQL service là các phương pháp khác nhau. Không dùng API mock như E2E.

| Lượt | Kết quả / evidence |
|---|---|
| Backend build trên source cuối | PASS, 0 warning / 0 error; build-notifications-final.log |
| Backend full sau build cuối, không SQL env | 581 total: 432 PASS / 149 SKIP / 0 FAIL; backend-full-notifications-final.log |
| Focused backend từ DLL sau build cuối | 48 total: 45 PASS / 3 SKIP / 0 FAIL; backend-focused-notifications-final.log, sau build cuối |
| Frontend build source cuối | PASS; 2 SignalR PURE annotation warnings cũ; frontend-build-final.log |
| Focused browser | 20 PASS / 0 FAIL; frontend-focused-source-final.log sau UI cuối |
| Compact sau UI cuối | 76 PASS / 0 FAIL; compact-corrected.log |
| Full frontend source cuối | 3.878 total: 3.877 PASS / 1 SKIP / 0 FAIL, 1.370,6 giây; frontend-full-source-final.log, bắt đầu sau UI cuối |
| Live SELECT | 58 sys.tables gồm sysdiagrams, tức57 business tables;237 FK/119 CHECK/44 table triggers;0 disabled/untrusted;30 items/5 categories; live-contract-final.log/live-tables-final.log |
| Database file integrity | 10 files, 0 hash khác snapshot đầu T; database-start.json/database-final.json; D:/FinalDbV3.sql vẫn không tồn tại |
| Git diff --check | PASS sau source/report; diff-check-final.log; LF→CRLF là warning normalization |

Focused đã chạy 28 policy tests + 3 RoomSupplyAssessment hiện có + 14 SQL service tests PASS. Cả hai manager đọc được thông báo MR do mình tạo qua Inbox thực; assertion chạy trong SQL rollback sau delta NotificationService. Ba integrated SKIP:PersonalKitAuthoritativePreview…,PersonalMaterialsMixedCoordination…,RoomSupplyAssignedHk…. Clone …5109 thiếu work_assignments.workday_assignment_id/is_cross_floor_support và Cycle; không provision/restore/migrate/marker bypass. Test HK positive đã viết nhưng không được tính pass. Full backend 149 SKIP bao gồm 14 SQL đã chạy riêng và 3 integrated; không cộng SQL riêng vào 432 hoặc biến toàn bộ 149 SKIP thành PASS.

Lịch sử lỗi giữ nguyên: build-tests.log CS4034 vì await trong lambda test không async (đã sửa); frontend-build-first.log duplicate hasRoom/hasLinen (đã sửa); frontend-focused-first.log kỳ vọng text history cũ (đã cập nhật); frontend-focused-final.log và compact-final.log phát hiện button room còn gate cũ, đã sửa production. backend-focused-source-final.log: 44 PASS/1 FAIL/3 SKIP vì assertion đòi DOCUMENT_SUBMIT trong khi service lưu PENDING_APPROVAL và NotificationService dedupe recipient/key; đã giữ type đúng, giới hạn room recipients từ queue và sửa assertion. Không gọi các lượt lỗi đó PASS.

Lỗi SQL lịch sử S “Incorrect syntax near ')'” tại AdditionalMaterialOptions chưa tái hiện. RoomSupplyCatalogSqlDiagnosticAndRepeatedOptions ghi ToQueryString thực (JOIN policies/warehouse/item/UOM/category/lifecycle, classification IN với 2 values), execute COUNT 30 và options ba lần. Các lượt pipeline hiện tại cũng chạy lại. Không đủ chứng cứ quy nguyên nhân cho empty IN/EF cache; **SQL_INTERMITTENT_ERROR=NOT_REPRODUCED_ROOT_CAUSE_UNCONFIRMED**. Không thay global EF options để che lỗi.

Full frontend có một SKIP legacy: NOT_RUN_AUTHORIZATION_REQUIRED: target provider positive admission needs mounted browser effects. Đây là test AuthProvider cần mounted revalidation, không phải approval đang chờ; không tính SKIP thành PASS. Lượt frontend-full.log trước UI cuối có 3.874 PASS / 1 SKIP, chỉ giữ lịch sử; bảng trên dùng lượt mới. Cả 21 frontend files trong manifest có LastWriteTime trước lúc lượt full cuối bắt đầu, hash cuối giữ nguyên (frontend-source-final.json).

Không có kiểm thử HTTP/password login mới, concurrency multi-session, physical personal receipt/use/return/end, full inspection/REWORK/maintenance/OM disposal, external PMS/Booking Simulator hoặc Docker trong T. Không spawn subagent: không có callable spawn/delegate trong bộ tool hiện tại; không tính agent review giả. Không có current screenshot visual review; screenshot mobile của R là bằng chứng cũ.


Lệnh đã chạy (root trừ frontend), biến SQL chỉ tồn tại trong process kiểm thử và test tự kiểm target prefix/rollback:

~~~powershell
dotnet build HotelOps.slnx
dotnet test HotelOps.slnx --no-build --no-restore --logger 'console;verbosity=normal'
$env:HOTELOPS_V3_TEST = 'Server=KienPC\SQL2022;Database=HotelOpsCompactV3Test20261205109;Integrated Security=True;TrustServerCertificate=True'
dotnet test HotelOps.slnx --no-build --no-restore --filter 'FullyQualifiedName~PersonalMaterials|FullyQualifiedName~PersonalKit|FullyQualifiedName~RoomSupply' --logger 'console;verbosity=normal'
Remove-Item Env:HOTELOPS_V3_TEST
# Từ frontend:
npm.cmd run build
node --test tests/compact-post-integration.test.mjs
npm.cmd run test:compact:ci
npm.cmd test
# Từ root:
git diff --check
~~~

### T7. Acceptance matrix AC01–AC94

Các hàng “Kế thừa S9” giữ nguyên giới hạn/method lịch sử; build/full regression T không tự nâng chúng thành current SQL E2E. SQL mới nêu rõ ở các hàng thay đổi. AC82 thay ROOM→supervisor IR bằng HK→keeper roomMR theo owner; AC19 là manager creation/physical scope đã chạy. Không tăng tổng AC.

| AC | Requirement hiện tại | Status | Evidence / giới hạn |
|---|---|---|---|
| AC01 | Initial fixed9 zero holdings | PASS | SQL: preview/tamper/replay/pending với 9 targets và 0 assignments; không phải full lifecycle. |
| AC02 | Start không issue | BLOCKED | Kế thừa S9: Current SQL lifecycle fixture thiếu; Source + fixture limit |
| AC03 | Request không stock | PASS | Kế thừa S9: SQL initial/additional no stock hoặc allocation mới; SQL |
| AC04 | Keeper approve/post integrated | BLOCKED | Kế thừa S9: Partial V3 service test PASS; full dispatch/cycle chain chưa chạy; Source + fixture limit |
| AC05 | Employee receipt | BLOCKED | Kế thừa S9: Chưa chạy current SQL chain; Source + fixture limit |
| AC06 | Partial/no double stock | BLOCKED | Kế thừa S9: UI regression PASS; full receipt SQL chưa chạy; Source + fixture limit |
| AC07 | Additional V3 | PASS | Kế thừa S9: 5 SQL tests + browser additional; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC08 | Eligible 403 sửa đúng | PASS | Kế thừa S9: Zero-holdings SQL options, không allocation prerequisite; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC09 | Unauthorized 403 | PASS | Kế thừa S9: Role/branch/account/duty SQL tests; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC10 | Không loop | PASS | Kế thừa S9: 400/403, 20 events + focus; một read trước retry; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC11 | Loading/error Việt | PASS | Kế thừa S9: Focused browser; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC12 | Own workspace | PASS | Kế thừa S9: Browser holdings/handovers/history; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC13 | Other-user holdings deny | PASS | Kế thừa S9: SQL Supplies.List other user 403; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC14 | Technician không HK form | PASS | Kế thừa S9: UI no fetch + service 403; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC15 | Maintenance có vật tư | BLOCKED | Kế thừa S9: Current lifecycle fixture thiếu; Source + fixture limit |
| AC16 | Maintenance không vật tư | BLOCKED | Kế thừa S9: Chưa runtime chain; code giữ; Source + fixture limit |
| AC17 | Personal/room tách | PASS | Kế thừa S9: SQL personal/no ReceivingRoom + room deny; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC18 | Ordinary request no stock | NOT_RUN | Kế thừa S9: Không sửa flow, chưa SQL assertion; Source + fixture limit |
| AC19 | Supervisor/OM tạo room request và thủ kho physical issue | PASS | SQL: cả hai vai trò tạo single/multiple add không MR_CREATE; keeper full/partial/reject; post một phần tăng room IN_USE, không staff balance; UI scoped options không ROOM_VIEW. Target guard giữ source/Compact, chưa race target SQL. |
| AC20 | Năm nhóm đúng | PASS | Kế thừa S9: SELECT 5/30 + SQL options/category + Stock browser; SELECT/HASH/SQL |
| AC21 | Catalog unchanged | PASS | Kế thừa S9: Read-only SELECT và task scope; SELECT/HASH/SQL |
| AC22 | Stock filters/paging | PASS | Kế thừa S9: 60-row browser regression; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC23 | Asset no-stock SQL | BLOCKED | Kế thừa S9: Chưa chạy lại mutation; Source + fixture limit |
| AC24 | Bulk identities UI | PASS | Kế thừa S9: Compact component tests, không concurrency SQL; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC25 | Vietnamese labels | PASS | Kế thừa S9: Browser status/conditions/categories; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC26 | Room data display | PASS | Kế thừa S9: Browser identities/conditions/events; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC27 | End no-auto-return SQL | BLOCKED | Kế thừa S9: Source/UI regression giữ; full SQL thiếu; Source + fixture limit |
| AC28 | Overnight runtime | PASS | Kế thừa S9: Existing overnight runtime unit + Compact; không live ca; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC29 | Inspection/REWORK E2E | BLOCKED | Kế thừa S9: Fixture current thiếu; Source + fixture limit |
| AC30 | PMS/Booking E2E | BLOCKED | Kế thừa S9: Unit/event UI chỉ phạm vi hẹp; Source + fixture limit |
| AC31 | Branch/warehouse/department scope deny | PASS | SQL personal foreign branch/warehouse; supervisor other branch và room DepartmentId=null bị 403. Không chứng nhận mọi tổ hợp scope. |
| AC32 | OM/keeper SQL disposal | BLOCKED | Kế thừa S9: Compact UI pass; SQL full chưa chạy; Source + fixture limit |
| AC33 | Không live mutation | PASS | Kế thừa S9: Chỉ SELECT; không start/login live; SELECT/HASH/SQL |
| AC34 | Không schema/patch changes | PASS | Kế thừa S9: Database file hash 0 khác; SELECT/HASH/SQL |
| AC35 | Bỏ giải thích dư | PASS | Kế thừa S9: Browser initial/additional, code review UI; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC36 | Không selector branch/kho | PASS | Kế thừa S9: Browser combobox count 0; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC37 | Resolve kho authoritative | PASS | Kế thừa S9: SQL unique warehouse options + resolver policy tests; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC38 | Kho ambiguous/unavailable | PASS | Kế thừa S9: Resolver conflict tests, no fallback ID; terminal error UI; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC39 | Initial tools + cleaning + six amenities | PASS | Kế thừa S9: SQL 9 lines theo policy thực; SQL |
| AC40 | Read-only initial UI | PASS | Kế thừa S9: Không qty/checkbox/reason controls; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC41 | Server validates initial fixed targets | PASS | Kế thừa S9: SQL stale/tampered quantity 409, replay/pending; SQL |
| AC42 | Zero holdings có thể request | PASS | Kế thừa S9: Additional SQL không allocation/holdings; initial giới hạn ở AC39/41; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC43 | Usable holdings reduce kit | BLOCKED | Kế thừa S9: Công thức unit PASS; joins current holdings chưa chạy; Source + fixture limit |
| AC44 | Covered holdings không cấp thừa | BLOCKED | Kế thừa S9: Unit/covered UI PASS; current SQL chưa chạy; Source + fixture limit |
| AC45 | Outstanding không cộng trùng | PASS | SQL requested6→approved4→ posted 2 giữ pipeline 4; receipt retest vẫn thiếu. |
| AC46 | Initial no stock/holdings | PASS | Kế thừa S9: SQL counts trước/sau không đổi; SQL |
| AC47 | Năm category tabs | PASS | Kế thừa S9: Actual category DTO + browser five labels; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC48 | Group/eligibility filters | PASS | Kế thừa S9: SQL catalog subset, policy lifecycle tests, browser per-ID grouping; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC49 | Table alignment | PASS | Kế thừa S9: Actual CSS browser 44px rows/18px checkbox, mobile screenshot; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC50 | Select-all current only | PASS | Kế thừa S9: Cross-category browser payload; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC51 | Indeterminate | PASS | Kế thừa S9: DOM property assertion; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC52 | Selections/qty qua tab | PASS | Kế thừa S9: 0.125 Lít giữ sau đổi tab, item khác không đổi; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC53 | Combined summary | PASS | Kế thừa S9: 3 selected → bỏ current category còn 1; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC54 | Only selected payload | PASS | Kế thừa S9: Browser payload chỉ Dầu gội 2; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC55 | Invalid quantity/duplicates | PASS | Kế thừa S9: SQL empty/zero/duplicate/precision/fractional reusable deny; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC56 | Submit lock/idempotency | PASS | Kế thừa S9: SQL same-key replay/different-payload reject + UI uncertain retry; chưa race multi-session; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC57 | Terminal403 no loop | PASS | Kế thừa S9: Focused/Compact terminal event test; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC58 | Overnight original date | PASS | Kế thừa S9: Runtime unit + 08/12/2026 browser format; không browser clock identity; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC59 | Integrated manual lifecycle | BLOCKED | Kế thừa S9: Current receipt/use/return fixture thiếu; Source + fixture limit |
| AC60 | No DB/schema/patch/permission changes | PASS | Kế thừa S9: Task command scope + hashes; SELECT/HASH/SQL |
| AC61 | MOP/CLOTH lifecycle/UOM | PASS | Kế thừa S9: Live SELECT REUSABLE/P0-EACH + policy eligibility; SELECT/HASH/SQL |
| AC62 | Glove lifecycle/UOM | PASS | Kế thừa S9: Live CONSUMABLE/PAIR; SQL request/approve/post glove units; initial calculation chưa SQL; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC63 | Sáu room consumables trong fixed kit | PASS | Kế thừa S9: SQL đủ 6 mã thực, không đọc A; SQL |
| AC64 | Target khớp policy fixed9 | PASS | Kế thừa S9: SQL 1/3/4/10/10/10/10/10/5; SQL |
| AC65 | Initial không phụ thuộc assignment/capacity/A | BLOCKED | Fixed9 zero-assignment SQL PASS; scenario thay assignment trên integrated fixture chưa chạy. |
| AC66 | Zero assignments vẫn tạo kit9 | PASS | Kế thừa S9: SQL actor có 0 active assignments và tạo MR thành công; SQL |
| AC67 | Initial vs actual use độc lập | BLOCKED | Kế thừa S9: Source paths tách; fixed9 request SQL đã chạy; actual use/current integrated lifecycle chưa chạy; Source + fixture limit |
| AC68 | Không consume reusable | BLOCKED | Kế thừa S9: Lifecycle source giữ; chưa runtime current chain; Source + fixture limit |
| AC69 | Used gloves không returned usable | BLOCKED | Kế thừa S9: Existing remaining/USED guard giữ; chưa current consumed-glove return test; Source + fixture limit |
| AC70 | Giữ 30/5 | PASS | Kế thừa S9: Live SELECT, SQL catalog test, không catalog write; SELECT/HASH/SQL |
| AC71 | Nine codes/lifecycle/UOM resolve | PASS | Kế thừa S9: SELECT + SQL fixed9; SQL/SELECT |
| AC72 | Không cần active Group A | PASS | Kế thừa S9: SQL 0 active/current norms, request đủ9; SQL |
| AC73 | Đổi assignment không đổi KitVersion | BLOCKED | InitialKit không sửa; current assignment mutation test vẫn cần fixture Dispatch/Cycle. |
| AC74 | Missing/incompatible kit rõ lỗi | PASS | Kế thừa S9: SQL inactive CL-MOP warning; UI missing không covered/submit; UOM check source; SQL/UI |
| AC75 | 24 non-maintenance options | PASS | SQL options24:13 PERSONAL+6 LINEN+5 ROOM; ROOM là document, không còn IR cho supervisor; không đồng nghĩa24 full lifecycle. |
| AC76 | Cả6 maintenance bị deny | PASS | Kế thừa S9: SQL iterate6 item IDs, không document mới; SQL |
| AC77 | Chặn maintenance và generic personal bypass | PASS | SQL chặn 6 maintenance ở requests; generic personal Line 17 và submit sai; thêm MT-REMOTE bị chặn ở manager room Line/options. HK specialized ROOM gồm 5 món chỉ cho own work, positive current SQL chưa chạy. |
| AC78 | Linen6 gửi trực tiếp keeper qua INTERNAL_REQUEST | BLOCKED | Options/recipient validation và UI giữ; positive Work.Create/submit integrated SKIP. |
| AC79 | Linen intent không tiêu hao | BLOCKED | Source không ISSUE/USE; positive current SQL intent chưa chạy. |
| AC80 | Linen không tạo inventory/laundry giả | BLOCKED | Không thêm physical handover/laundry; positive SQL intent cần fixture current. |
| AC81 | RM-SLIPPER đúng consumable route | PASS | Kế thừa S9: SELECT PAIR/CONSUMABLE; SQL personal MR không room/stock; SQL/SELECT |
| AC82 | HK own-work ROOM gồm 5 món tạo MR trực tiếp keeper | BLOCKED | Source/UI group ROOM=document, không selector supervisor; bài positive AssignedHk SKIP vì fixture thiếu Dispatch/Cycle. |
| AC83 | ROOM không vào personal holdings | BLOCKED | Manager room physical SQL tăng room IN_USE và giữ staff balance; chưa chạy end-to-end HK assigned-room nên không nâng toàn tiêu chí. |
| AC84 | HK room context theo assignment/duty/turnover | BLOCKED | Server kiểm join actual assignment; scalar unrelated/missing context deny và UI PASS; positive joins/current scope SQL chưa chạy. |
| AC85 | HK không bypass generic/inherited/bulk/issue/history | PASS | SQL chặn generic direct/inherited/bulk, ISSUE create, approve request người khác và đọc history người khác; manager scope deny. HK self-approve/derive/post giữ source guards, chưa kiểm positive assigned-room chain. Không cho client tự bật capability. |
| AC86 | Mixed PERSONAL/LINEN/ROOM đúng workflow | PASS | Policy+browser:PERSONAL document, ROOM document, LINEN work; IDs/purpose riêng, không supervisor recipient. Chỉ unit/mock. |
| AC87 | Mixed all-or-none, không false success | BLOCKED | Một outer Atomic/lock; mock errors/retry PASS; actual mixed rollback current SQL SKIP. |
| AC88 | Mixed replay không tạo duplicate | BLOCKED | Personal/bulk SQL replay PASS, mixed same payload/key mock PASS; multi-session/mixed SQL chưa chạy. |
| AC89 | Select-all loại maintenance/disabled | PASS | Kế thừa S9: Browser disabled row/maintenance excluded, chọn current only; UI |
| AC90 | Selections/quantity/room context giữ | PASS | Focused browser+Compact:cross-category, authoritative room/work, no roomRecipientId; uncertain retry khóa payload/key. |
| AC91 | Expanded catalog không thay initial9 | PASS | Kế thừa S9: SQL options24, initial9 fixed; không lấy additional làm initial; SQL |
| AC92 | Manual lifecycle invariants | BLOCKED | SQL personal request/partial approval/post và manager room post; full personal receipt/use/return/end current fixture chưa chạy. |
| AC93 | Maintenance task-specific giữ | PASS | Kế thừa S9: Source unchanged; unit/Compact regression, không claim SQL full chain; UNIT/CI |
| AC94 | Không live/schema/patch/grant/lifecycle mutation | PASS | Live SELECT metadata/catalog;10 database file hashes0khác; SQL mutation chỉ rollback clone, không host/login application. |

**94 = 65 PASS + 28 BLOCKED + 1 NOT_RUN; 0 FAIL.** AC PASS không có nghĩa mọi role/branch/HTTP/concurrency scenario đã chạy.

### T8. Source change manifest và GitHub Desktop

Tick chính xác **39 files = 38 source/test + 1 report** dưới đây. So với S thêm 4 file mới (RoomSupplyAccess,MaterialHistory,material-request-history,V3RoomSupplyAuthorizationTests) và sửa thêm 5 tracked files (OperationsControllers, app, NotificationService, hai round02 tests). Các file từ S chưa sửa thêm vẫn thuộc consolidated change, không bỏ chúng khỏi commit. Không chỉ commit UI.

- src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs
- src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs
- src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs
- src/HotelOps.Api/Compact/Services/RequestWorkflowService.InitialKit.cs
- src/HotelOps.Api/Compact/Services/RequestWorkflowService.MaterialCoordination.cs
- src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs
- src/HotelOps.Api/Compact/Services/DocumentService.RoomAllocation.cs
- src/HotelOps.Api/Compact/Services/DocumentService.cs
- src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs
- src/HotelOps.Api/Compact/Services/InsightService.Owner.cs
- frontend/src/compact/personal-material-request.tsx
- frontend/src/compact/personal-material-request.css
- frontend/src/compact/inventory-categories.ts
- frontend/src/compact/personal-materials.tsx
- frontend/src/compact/housekeeping-personal.tsx
- frontend/src/compact/personal-overview.tsx
- frontend/src/compact/requests.tsx
- frontend/src/compact/workday.tsx
- frontend/src/compact/api.ts
- frontend/src/compact/ui.tsx
- frontend/src/compact/stock.tsx
- frontend/src/compact/documents.tsx
- frontend/src/compact/room-allocation.tsx
- frontend/src/compact/assets.tsx
- frontend/src/compact/asset-bulk-registration.tsx
- frontend/src/compact/rooms.tsx
- tests/HotelOps.Compact.Tests/V3PersonalMaterialTests.cs
- tests/HotelOps.Compact.Tests/PersonalKitPolicyTests.cs
- frontend/tests/compact-post-integration.test.mjs
- docs/HotelOps_V3_Post_Integration_Summary.md
- src/HotelOps.Api/Compact/Services/DocumentService.RoomSupplyAccess.cs
- src/HotelOps.Api/Compact/Services/DocumentService.MaterialHistory.cs
- frontend/src/compact/material-request-history.tsx
- tests/HotelOps.Compact.Tests/V3RoomSupplyAuthorizationTests.cs
- src/HotelOps.Api/Compact/Services/NotificationService.cs
- src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs
- frontend/src/compact/app.tsx
- frontend/tests/compact-v3-round02-room.test.mjs
- frontend/tests/compact-v3-round02-materials.test.mjs

Không tick database/patches/20261206_housekeeping_dispatch.sql, .impeccable/, docs/verification/hotelops-v3/, docs/deployment/HotelOps_V3_Docker_Smoke_Fix.md; đây là user-owned thay đổi trước task. Không xóa/discard chúng. Không tick TEMP/logs/TRX/build/screenshots/secrets/snapshot. Không sửa SRS, Access, shared config/mapping/generated entities/database patches. InitialKit.cs trong manifest là thay đổi kế thừa R/S, không phải policy sửa trong T.

Commit message gợi ý, chưa stage/commit:

~~~text
fix(hotelops): authorize scoped room supplies and direct storekeeper requests
~~~

### T9. Demo và blockers còn lại

Demo sau review dùng môi trường đã được owner provision đủ V3+Dispatch+Cycle; các bước sau là hướng dẫn, chưa live smoke trong T:

1. HK trong ca hợp lệ mở bổ sung, chọn PERSONAL, LINEN và ROOM; chọn thủ kho cho LINEN và công việc được giao cho ROOM. Không còn selector giám sát; giữ lựa chọn và số lượng qua các tab.
2. Gửi một lần: hai MR với đích riêng và một IR. Request chưa thay stock, holdings hoặc room positions; kết quả trả ID thật, lỗi mạng giữ payload/key để retry.
3. Keeper xem hai MR trong queue, duyệt đủ/một phần hoặc từ chối có lý do. Giám sát/OM không phải bước duyệt trung gian.
4. Keeper derive rồi post ISSUE phòng đúng approved remainder; đối soát movement và room IN_USE. Không tăng personal holding, không tự thu hồi đồ cũ. PERSONAL vẫn cần actual receipt rồi use/return riêng.
5. Supervisor/OM chọn một hoặc nhiều phòng từ form scoped; giám sát không thấy ngoài department, OM không thấy khác branch. Không cần general MR_CREATE/ROOM_VIEW.
6. HK xem own history; supervisor theo department; OM theo branch; keeper theo warehouse/branch. Kiểm actual approver, issuer, rejection, issued và outstanding. ROOM không hiện personal receipt giả.
7. LINEN được xử lý ở Yêu cầu thông thường. Completion chỉ là kết quả phối hợp, không thay clean stock hoặc laundry state.
8. Chạy HK positive, mixed rollback/race và full personal lifecycle trên fixture current trước nghiệm thu. Không cấp grants/sửa schema hoặc bỏ trigger guards để chạy.

Blockers: (a) thiếu current-contract isolated fixture cho HK scope joins, LINEN/mixed và full manual lifecycle; (b) chưa real HTTP, concurrent race và pooled return history với dữ liệu trả thực; (c) lỗi SQL lịch sử không tái hiện nhưng root cause chưa biết. Gate grant cũ được thay bằng capability và manager SQL PASS, **không gọi BLOCKER 02 fully resolved khi HK positive chưa verified**. Không yêu cầu owner chạy SQL cấp quyền. Owner cleanup assets và snapshot vẫn thuộc trách nhiệm owner, chưa có bằng chứng hoàn tất.

~~~text
PROJECT = HotelOps
RELEASE_SCOPE = DIRECT_STOREKEEPER_ROOM_SUPPLY_AUTHORIZATION
BASELINE_HEAD = 2134595ddd1c716252eca390cbc9c8f8d3feab4c
CURRENT_BRANCH = main
DIRECT_STOREKEEPER_ROUTING = IMPLEMENTED_ROOM_MANAGER_SQL_AND_MOCK_UI_PASS_HK_INTEGRATED_BLOCKED
MANDATORY_SUPERVISOR_APPROVAL_REMOVED = YES_ROOM_REQUEST_SOURCE_AND_UI
SPECIALIZED_AUTHORIZATION_IMPLEMENTED = YES_NO_GLOBAL_GRANTS
ROOM_CREATOR_AUTHORIZATION_BLOCKER = MANAGER_PATH_SQL_PASS_HK_POSITIVE_CURRENT_FIXTURE_BLOCKED
FIXED_INITIAL_KIT_POLICY_CHANGED = NO
MIXED_TRANSACTION_VERIFICATION = SOURCE_ATOMIC_MOCK_PASS_CURRENT_SQL_BLOCKED
SQL_INTERMITTENT_ERROR = NOT_REPRODUCED_ROOT_CAUSE_UNCONFIRMED
BACKEND_BUILD = PASS_0_WARNINGS_0_ERRORS
BACKEND_TESTS = 432_PASS_149_SKIP_0_FAIL
BACKEND_FOCUSED_TESTS = 45_PASS_3_SKIP_0_FAIL
ISOLATED_SQL_TESTS = 14_PASS_ROLLBACK_V3_ONLY
FRONTEND_BUILD = PASS_2_EXISTING_SIGNALR_WARNINGS
FRONTEND_FOCUSED_TESTS = 20_PASS_0_FAIL
FRONTEND_FULL_TESTS = 3877_PASS_1_SKIP_0_FAIL_AFTER_FINAL_UI
COMPACT_CI = 76_PASS_0_FAIL_AFTER_FINAL_UI
DATABASE_PERMISSION_CHANGE_REQUIRED = NO
DATABASE_CHANGED = NO
DATABASE_SCHEMA_CHANGED = NO
DATABASE_PATCH_FILES_CHANGED = NO
DATABASE_PERMISSION_DATA_CHANGED = NO
GIT_STAGE_PERFORMED = NO
GIT_COMMIT_CREATED = NO
GIT_PUSH_PERFORMED = NO
ACCEPTANCE_TOTAL = 94
ACCEPTANCE_PASS = 65
ACCEPTANCE_FAIL = 0
ACCEPTANCE_BLOCKED = 28
ACCEPTANCE_NOT_RUN = 1
SUMMARY_UPDATED = YES_A_S_PRESERVED_T_ADDED
FINAL_COMMIT_FILE_COUNT = 39
REMAINING_BLOCKERS = CURRENT_SQL_FIXTURE_HK_LINEN_MIXED_FULL_LIFECYCLES_HTTP_RACE_POOLED_RETURN_HISTORY_UNCONFIRMED_SQL_ROOT_CAUSE
OVERALL_READINESS = CONDITIONAL_REVIEW_NOT_FULL_INTEGRATION_ACCEPTANCE_OR_RELEASE
~~~


## U. SIMPLIFIED FIXED ASSET REGISTRATION AND DYNAMIC ASSET TYPES

Ngày 10/12/2026, ISSUE-36–45. Tiếp tục working tree theo attachment của owner, main / 2134595ddd1c716252eca390cbc9c8f8d3feab4c. Giữ A–T nguyên byte như lịch sử; các kết quả của U không được gán ngược vào lượt T. Không stage/commit/push/đổi nhánh hoặc deploy.

### U1. Owner business decisions

Một nút **+ Thêm tài sản cố định** mở modal **Thêm tài sản cố định**, có Một phòng / Nhiều phòng. Backend sinh mã, gợi ý tên theo loại và phòng, resolve bộ phận từ quan hệ phòng hợp lệ; mặc định GOOD. Bulk dùng số lượng với add/target, preview trước và xác nhận riêng. Mỗi thiết bị vẫn là một Asset có ID và mã riêng. Loại tài sản được đọc động, không allowlist bốn loại và không special-case Đèn ngủ.

Đăng ký thiết bị đã có/lắp đặt không phải mua, nhập hay xuất kho. Không seed Đèn ngủ, không tạo demo assets trên live. Phần quản lý loại chỉ cho phép authority catalog hiện có: **OM theo branch chưa có quyền tạo loại toàn cục**. Implementation cho SYS_ADMIN hợp lệ đã được SQL service kiểm; quyết định cấp capability hẹp cho OM vẫn cần owner review.

### U2. Existing contract audit

SELECT thực tế (live-audit.log; live-contract-utf8.log, tại %TEMP%/hotelops-assets/): DVBV có **48 phòng active, 192 tài sản active**; DVCT có 48 phòng active, 0 tài sản active. Bốn ASSET_TYPE active: DEMO-AC / Điều hòa, DEMO-REFRIGERATOR / Tủ lạnh, DEMO-FAN / Quạt, DEMO-TV / Tivi. Đây là dữ kiện lúc đọc, không phải dữ liệu hardcode hay cam kết bất biến. Không có active room thiếu DepartmentId trong lần SELECT.

| Contract thực tế | Source / phạm vi |
|---|---|
| Asset | Compact/Entities/Asset.cs và Compact/Data/HotelOpsCompactDbContext.cs; assets.asset_id PK, asset_code varchar(60) UNIQUE toàn hệ thống; không chỉ unique theo branch |
| Name / optional | Name nvarchar(200); SerialNumber nvarchar(100), PurchasedOn, WarrantyUntil nullable. Không có cột manufacturer/model hoặc description tài sản. Không thêm trường giả |
| Type | reference_values, Kind=ASSET_TYPE, Code varchar(60), Name nvarchar(150), IsActive/RowVersion; UNIQUE(kind,code); global, không BranchId. Không có description riêng cho type |
| Type FK | AssetTypeId + AssetTypeKind=ASSET_TYPE; bảo vệ kind hiện có giữ nguyên |
| Serial | Không có unique index serial trong metadata live; legacy bulk service đã chặn trùng serial toàn assets. Luồng mới giữ kiểm tra này dưới khóa chung |
| Initial condition | Form single Catalog cũ cho GOOD/FAIR/POOR/FAULTY/UNDER_REPAIR/LOST. Modal mới giữ cả sáu, mặc định GOOD; bulk thủ công legacy vẫn giữ contract bốn condition của nó |
| Room / department | Room.DepartmentId nullable; department phải active cùng BranchId. RoomIds thật, active cùng branch, ROOM_VIEW. Không chọn department đầu tiên |
| Single cũ | POST catalog/assets, ASSET_MANAGE theo branch, Atomic + audit CREATE; mã explicit vẫn dùng được. Khóa đăng ký, mã tự sinh khi bỏ trống và code immutable được bổ sung vào cùng service |
| Bulk cũ | POST assets/register-bulk; ASSET_MANAGE + ROOM_VIEW, tối đa100 rooms/100 assets, danh sách mã/serial, target đếm mọi Asset.IsActive đúng room/type, không xét condition |
| History | AssetEvents REGISTER hiện có, AuditLogs; AssetService.Detail, RoomService.History, Work.AssetId/incident/maintenance tham chiếu ID thật |
| Constraints | 57 business tables,237 FK,119 CHECK,44 table triggers. Không thay schema/index/trigger/marker/mapping |

CatalogService.SaveCore đã có MASTER_DATA_MANAGE toàn cục cho references; comment ngoại lệ ITEM_MASTER_MANAGE chỉ áp dụng inventory items, không được dùng để mở ASSET_TYPE. ASSET_MANAGE không suy ra quyền quản lý mọi reference kind.

### U3. Dynamic asset type management

GET assets/types trả mọi ASSET_TYPE, kể cả inactive để đọc lịch sử, cùng canManage từ Access.Allows(MASTER_DATA_MANAGE, branchId=null). Số tài sản tham chiếu chỉ tính trong branch có ASSET_VIEW, gồm cả inactive assets; global catalog admin không có quyền đọc assets nhận null cho count. Nút Loại tài sản tại trang tài sản mở bảng mã/tên/trạng thái/count. Form đăng ký chỉ dùng active types.

Tạo/sửa/kích hoạt/ngừng dùng tái sử dụng POST/PUT catalog/references. Chỉ người có global MASTER_DATA_MANAGE được ghi; không endpoint bypass, permission mới hay grant. Tên trim + Unicode NFC + gom whitespace, so sánh không phân biệt hoa thường trong cùng kind. Code bắt buộc, uppercase, 1–60 ký tự A–Z/0–9/_/-, ký tự đầu chữ hoặc số. Kind ASSET_TYPE được canonicalize cả khi client gửi chữ thường để không bỏ qua validator trên database collation không phân biệt case. Unique index vẫn là chốt cuối. Khóa transaction HotelOps.AssetTypes serialize catalog writes; generic reference API cùng validation cho ASSET_TYPE.

Không đổi code type đã lưu; tên được sửa theo RowVersion. Không destructive delete. Ngừng dùng bị từ chối nếu bất kỳ asset đang tham chiếu, kể cả asset inactive; các DependencyGuard cũ vẫn giữ. Không tự deactive. Dữ liệu lịch sử vốn tham chiếu loại inactive vẫn được đọc qua ID/type name; không đưa loại đó vào registration selector.

+ Loại mới chỉ hiện khi backend trả canManage=true. Gợi ý DN từ Đèn ngủ bằng chữ cái đầu, người dùng được sửa trước lưu. Thành công refresh types, chọn ID thật mới, giữ phòng/tên manual/các draft khác. Hủy đăng ký sau đó không xóa type đã lưu. SQL đã tạo type thử trong transaction rollback bằng SYS_ADMIN thực của fixture, không grant, không tạo record live. Tên/code thử không nằm trong persisted database sau test.

### U4. Single asset registration

Chọn loại, phòng và tình trạng; tên mặc định [Tên loại] phòng [Mã phòng], manual override không bị thay khi đổi phòng/type. Có nút Dùng tên gợi ý. Backend tự sinh cùng tên khi Name=null; Name explicit được kiểm trim/nonempty/200 ký tự. Các optional chưa biết gửi null; không tạo serial/manufacturer/purchase date giả.

Thông tin bổ sung chứa số sê-ri/ngày mua/hết bảo hành và đường Tài sản ngoài phòng. Đường ngoài phòng giữ location hợp lệ hoặc Chưa bố trí, yêu cầu department thực; không xóa khả năng đăng ký non-room. Room.DepartmentId active đúng branch được ưu tiên; thiếu/không hợp lệ thì UI hiện fallback selector từ departments active của branch và server yêu cầu chọn hợp lệ. Không suy Housekeeping hay chọn TOP(1).

Xem trước trả tên/type/room/department/condition/mã dự kiến; mã nằm trong dòng mở rộng của preview. Lưu tài sản mới thực hiện mutation. Hủy/đóng không ghi asset. Condition chỉ áp dụng asset mới, không đổi asset cũ. AssetCode trở thành immutable ở generic editor, move/condition/name không sinh lại mã.

### U5. Bulk asset registration

Nhiều phòng dùng một type và condition, quantity nguyên1–100, tối đa100 selected rooms và100 asset mới toàn batch. Floor filter đi quan hệ location cha thực; room type và search code lọc trước select-all. Selected rooms giữ qua đổi filter, có danh sách bỏ riêng từng phòng. Không nhập từng mã/serial và không tạo một row quantity thay nhiều physical units.

Add: mỗi phòng thêm Quantity. Target: max(0,Quantity − số asset active cùng branch/room/type), **kể cả FAULTY/UNDER_REPAIR/LOST còn active**. Không giảm/deactivate asset khi đang trên target. Preview trả existing/add/after, tên/mã, department từng phòng và totals selected/need/covered/new. Phòng đủ hiện zero; toàn batch đủ hiện “Các phòng đã đủ số lượng tài sản mục tiêu.” và khóa xác nhận. Sai room/type/department/quantity trả business error trước mutation; không bỏ qua dòng lỗi.

Preview không giữ chỗ. Confirm tính lại toàn plan; đổi existing count, code candidate, metadata/name/department hoặc payload khiến Version khác → ASSET_PREVIEW_CHANGED409. Không tự tăng số đăng ký so với phần người dùng đã xem. Có Quay lại sửa lựa chọn; 4xx xác định giữ draft và yêu cầu preview lại. Network/5xx giữ nguyên toàn payload/version/key, khóa sửa, chỉ retry cùng yêu cầu. Khóa ref đồng bộ chặn double-click. Key không lưu bền qua reload; khi đóng lúc kết quả chưa rõ phải kiểm danh sách trước khi tạo yêu cầu mới.

### U6. Asset identity generation

AssetIdentity.cs là helper trong service hiện hữu, không DI/project/bảng mới. Format **TS-[branch]-P[room]-[type]-[sequence]**; non-room dùng LOC thay P[room]. Segments lấy actual Code, uppercase A–Z/0–9/hyphen; segment ASCII hợp lệ dài≤12 giữ nguyên. Segment khác chuẩn/dài hơn dùng prefix≤5 cộng6hex SHA256 của code gốc, deterministic; tổng mã luôn≤60. Sequence ít nhất2digits, tối đa10digits.

Ví dụ type mới DN tại DVBV/phòng101 có thể cho TS-DVBV-P101-DN-01 nếu chưa dùng. Existing DEMO-AC tạo prefix DEMO-AC, không tự map thành DH; các mã lịch sử TS-DVBV-P101-DH-01 giữ nguyên. Không đổi catalog codes để giống demo. DEMO-REFRIGERATOR dài dùng prefix+hash theo quy tắc trên. Phần phòng là vị trí lúc đăng ký, không đổi sau move.

Generator đọc tất cả assets có prefix, cả inactive/transferred/retired, lấy suffix số lớn nhất rồi tăng; không active count+1. Global UX_assets_asset_code giữ nguyên. Catalog/manual tạo và sửa assets, legacy register-bulk và register mới cùng khóa HotelOps.AssetRegistration trong transaction. Legacy bulk giữ nguyên đoạn applock cùng resource; gọi Catalog cũng giữ cùng lock. Preview chỉ đọc không reserve. Confirm giữ Atomic Serializable, validate toàn plan, tạo qua CatalogService, ghi REGISTER từng ID, audit batch và commit chung. Unique/deadlock violations vẫn thành409 qua middleware hiện có, không nuốt lỗi/retry âm thầm.

SQL rollback đã kiểm code khác sau deactivation và rời phòng, replay cùng key, payload khác bị409, stale preview, từng asset ID/code riêng và lịch sử cũ giữ. **Chưa execute concurrent registration nhiều connection hoặc fault injection giữa lần ghi thứ hai và commit**; khóa/source review không được gọi là race PASS. Không có fixture concurrency commit được cấp cho lượt này.

### U7. API contract

Prefix /api/v2. DTO mới AssetRegistrationPlan, ConfirmAssetRegistration, AssetRegistrationPreview/Row. Controllers chỉ chuyển tiếp vào AssetService/CatalogService hiện có; không trả EF entities.

| Method / path | Contract / authority |
|---|---|
| GET assets/types?branchId | ASSET_VIEW/ASSET_MANAGE tại branch hoặc global MASTER_DATA_MANAGE; items{id/code/name/isActive/rowVersion/branch assetCount}, canManage, scope=GLOBAL |
| GET assets/registration-options?branchId | ASSET_MANAGE; departments/locations active cùng branch; rooms/types chỉ khi có ROOM_VIEW |
| POST assets/registration-preview | AssetRegistrationPlan{branchId,assetTypeId,roomIds,quantity,target,condition,name?,departmentId?,locationId?,serialNumber?,purchasedOn?,warrantyUntil?}; read-only preview, không reserve |
| POST assets/register | {plan,version,operationKey}; ASSET_MANAGE + ROOM_VIEW khi có room; exact preview recheck; {assetIds,assetCodes,alreadyApplied} |
| GET assets | Additive AssetTypeId cho filter loại; projection khác giữ |
| POST/PUT catalog/references | Giữ API global authority; validation ASSET_TYPE mới, immutable code, normalized duplicates, referenced deactivation guard |
| POST/PUT catalog/assets | Manual code vẫn được nhận; code bỏ trống dùng generator chung. Existing code đổi nay409; new registration kiểm active type/room/location/department/serial/condition |
| POST assets/register-bulk | Legacy contract explicit identities/add-target giữ, SQL regression đã chạy; UI mới dùng register/preview |

400 validation (quantity, type, condition, department, selection);403 authority/session/branch;409 stale preview/key/code/serial conflicts. Key replay tìm audit AutomaticAssetRegistration cùng actor/key trước recalculation, nhưng recheck quyền branch/ROOM_VIEW. Same key different request409. Types create duplicate returns409; lỗi Việt hóa trong api.ts. Real HTTP/password login/middleware flow không được chạy trên live; kiểm routes/DTO qua source và services trên SQL fixture. Deploy UI/API đồng bộ; external clients cần review các validation mới, không tự deploy trong task.

### U8. Authorization

| Actor | Capability cuối |
|---|---|
| OM hiện tại | ASSET_MANAGE BRANCH + ROOM_VIEW; registration trong branch active/membership/session hiện có; đọc type catalog, không tạo type |
| Global catalog admin | MASTER_DATA_MANAGE với global assignment và DataScope ALL; ghi ASSET_TYPE qua catalog chung, không mặc nhiên có quyền đăng ký assets |
| HK / technician | Không được cấp ASSET_MANAGE; viewing/incident/maintenance rights cũ giữ; registration endpoint kiểm permission trước dữ liệu |
| Owner monitoring | ASSET_VIEW/insights theo quyền cũ; không được mở writes từ read scope |

Live grant chỉ SYS_ADMIN có MASTER_DATA_MANAGE ALL; OM không có. **Owner demo A bằng OM đang BLOCKED_BY_GLOBAL_CATALOG_AUTHORITY**. Đề xuất tối thiểu để owner quyết định: capability ghi riêng ASSET_TYPE cho OM, ghi rõ ảnh hưởng catalog toàn hệ thống và audit trách nhiệm; không cấp MASTER_DATA_MANAGE ALL hay quyền mọi reference kind. Đây chỉ là đề xuất chưa thực hiện, không SQL grant script và không âm thầm suy quyền ASSET_MANAGE. Hệ thống hiện tại dùng SYS_ADMIN hợp lệ tạo type, OM dùng type đó để đăng ký. Không thay quyền room supply đã chốt ở T.

### U9. Database compatibility

Live chỉ SELECT qua sqlcmd Integrated Security; lần trong sandbox thất bại SSL/security package, lần đọc ngoài sandbox được duyệt thành công. Không API host/login/mutation/seed/restore/DDL live. Metadata/mappings/entities giữ nguyên. Collation SQL_Latin1_General_CP1_CI_AS;0FK/CHECK disabled/untrusted và0table triggers disabled. Markers CompactSchema3.0.0, Dispatch1.0.0, Cycle1.0.0, WarehouseV2 2.0-demo giữ; catalog live30items/5ITEM_CATEGORY active (live-integrity-final.log).10 database files so snapshot đầu U không khác SHA256, kể cả user-owned dispatch patch. D:/FinalDbV3.sql không tồn tại; không tạo lại hoặc khẳng định hash file vắng mặt.

SQL mutation tests chỉ HotelOpsCompactV3Test20261205109, prefix guard hiện có, tất cả transaction rollback; tạo sessions test bằng user/role thực, không cấp quyền. Tests type/asset/query không cần WorkAssignment Dispatch nên chạy được trên V3 clone; không dùng đó để tuyên bố SchemaGate hay integrated host PASS. So sánh JSON toàn rows của inventory_items/documents, stock_movements/batches/batch_entries, staff allocations/balances/ledger/batch_balances, reusable_positions/movements và ITEM_CATEGORY trước/sau type/registration. Không warehouse delta, không thêm MR/item/reusable position. Asset cũ được đối chiếu toàn record, ID/code/condition/history không bị viết lại.

DATABASE_CHANGED=NO, DATABASE_SCHEMA_CHANGED=NO, DATABASE_PATCH_FILES_CHANGED=NO, DATABASE_PERMISSION_DATA_CHANGED=NO, EXISTING_ASSET_DATA_CHANGED_BY_CODEX=NO nói về live/owner data; không phủ nhận mutations đã rollback trong fixture. SELECT không chứng minh người dùng khác không đang thao tác live.

### U10. Acceptance matrix AC01–AC120

Giữ nguyên bảng T7 AC01–AC94 và phạm vi phương pháp của nó: **65 PASS /28 BLOCKED /1 NOT_RUN**. AC23 lịch sử vẫn BLOCKED trong bảng T; SQL mới của U nằm ở AC120, không viết lại lịch sử. Alias SQL=%TEMP%/hotelops-assets/backend-focused-kind-final.log, UI=frontend-focused-source-final.log, CI=compact-source-final.log. HTTP/runtime/concurrency chưa chạy không được thay bằng mock.

| AC | Requirement | Status | Evidence / giới hạn |
|---|---|---|---|
| AC95 | Một primary registration action | PASS | UI asset page chỉ có một + Thêm tài sản cố định |
| AC96 | Một phòng/Nhiều phòng | PASS | UI mode switch, draft/filters |
| AC97 | Active types authoritative | PASS | SQL Types/preview; UI loại inactive khỏi selector |
| AC98 | Authorized operator tạo type | BLOCKED | SYS_ADMIN global SQL PASS; intended branch OM thiếu MASTER_DATA_MANAGE global, không bypass |
| AC99 | Duplicate/invalid types denied | PASS | SQL code/name normalized, empty/invalid code, lowercase kind validation |
| AC100 | Unauthorized type creation denied | PASS | OM branch403 tại catalog; UI không inline create |
| AC101 | New type selected, draft giữ | PASS | UI mock POST type → refresh → chọn ID thật, giữ room/manual name; không tính SQL browser E2E |
| AC102 | Type alone không asset/item | PASS | SQL counts + inventory row snapshots unchanged |
| AC103 | Default asset name | PASS | SQL và UI type/room, manual override không mất |
| AC104 | Backend unique generated code | PASS | SQL actual register/default preview; global index; concurrency riêng AC115 |
| AC105 | Department authoritative | PASS | SQL Room.DepartmentId active cùng branch |
| AC106 | Missing department không arbitrary | PASS | SQL null relation error; fallback explicit; non-room actual location/department |
| AC107 | GOOD default, condition choices giữ | PASS | SQL default GOOD; UI/source sáu choices của single cũ, không condition mới |
| AC108 | Không fabricate optional metadata | PASS | SQL null serial/purchase/warranty; UI collapsed; schema không manufacturer/model |
| AC109 | Bulk add đúng quantity | PASS | SQL ba phòng×2, asset/event riêng |
| AC110 | Target chỉ shortage | PASS | SQL preview và actual target confirm; re-preview zero |
| AC111 | Đủ/trên target không thêm | PASS | SQL existing FAULTY vẫn tính, zero/covered; UI khóa confirm |
| AC112 | Select-all/filter persistence | PASS | UI floor/type/current select-all, hidden selection giữ |
| AC113 | Preview row/totals không mutation | PASS | SQL counts/snapshots; UI no writes trước confirm |
| AC114 | Individual identity/code | PASS | SQL từng ID/code, distinct codes cho batch target; manual API regression giữ |
| AC115 | Concurrent/repeated no duplicate | BLOCKED | SQL replay/payload-conflict/historical collision PASS; concurrent multi-session chưa có fixture được phép |
| AC116 | Cross-branch/unauthorized registration | PASS | SQL HK403, room foreign/invalid selection bị từ chối trước asset mutation |
| AC117 | Actual REGISTER/audit provenance | PASS | SQL asset event actor/key/condition/room, Audit Asset CREATE và batch receipt |
| AC118 | Existing identity/condition/history giữ | PASS | SQL đối chiếu original asset records và immutable code; live chỉ SELECT |
| AC119 | Dynamic type downstream maintenance | BLOCKED | SQL dynamic type → asset → room detail PASS; generic incident/maintenance source giữ, full dynamic-type repair chain chưa execute |
| AC120 | No inventory/stock/holdings/reusable mutation | PASS | SQL JSON row snapshots11tables + ITEM_CATEGORY trước/sau; không chỉ count |

**U:26 =23 PASS +3 BLOCKED +0 NOT_RUN +0 FAIL. Consolidated:120 =88 PASS +31 BLOCKED +1 NOT_RUN +0 FAIL.** PASS theo scenario/method ghi, không phải release/E2E acceptance. Demo OM type không được gọi fully supported chỉ vì global admin test PASS.

### U11. Regression impact và verification

Asset/CatalogService cùng infrastructure có thay đổi hạn chế theo yêu cầu owner: khóa/validation chỉ tác động asset và ASSET_TYPE; mọi writes references dùng chung catalog lock để chặn duplicate names. Không sửa Access, mappings, DI/config, WorkService, Maintenance, room readiness, Warehouse/StaffSupply accounting, Dispatch/Cycle hoặc PMS. Existing generic asset clients vẫn dùng explicit codes; update code đã lưu nay bị chặn. Các DEV review CatalogService chung và OperationsControllers; không đổi module ownership.

Fixed9, additional24, direct keeper, HK room gate, supervisor/OM allocation, generic bypass prevention, LINEN/mixed và history giữ source. Focused hồi quy SQL/policy45 PASS/3 SKIP của T đã chạy lại; ba skip integrated vẫn cần fixture. Unit/Compact regression giữ incident/maintenance/write-off/room/PMS theo suite, không suy diễn external E2E.

| Kiểm chứng | Kết quả / evidence |
|---|---|
| Restore | PASS, restore.log |
| Backend build cuối | PASS0warning/0error, build-kind-final.log |
| Backend full cuối | 588total:432 PASS/156 SKIP/0 FAIL, backend-full-kind-final.log |
| Backend focused cuối | 56total:53 PASS/3 SKIP/0 FAIL, backend-focused-kind-final.log |
| Phân rã focused |31 policy/assessment +22 SQL service PASS;22SQL=14 hồi quy vật tư+8 tài sản (7 mới+1 legacy) |
| Frontend build sau delta cuối | PASS;2 cảnh báo SignalR PURE annotation có sẵn; frontend-build-source-final.log |
| Focused browser sau delta cuối | 9 PASS/0 FAIL; API mock, frontend-focused-source-final.log |
| Compact CI sau delta cuối | 83 PASS/0 FAIL; API mock/unit, compact-source-final.log |
| Full frontend | 3.885 total: **3.884 PASS /1 SKIP /0 FAIL**; 1.479,54 giây; frontend-full.log; khởi động trước delta refresh asset-type filter |
| Database files |10files,0hash changes; database-start.json/database-final.json |
| HTTP/password login/concurrency/deployment | NOT_RUN; không dùng live mutation để tạo evidence |

Full frontend bắt đầu trước sửa cuối refresh type filter trong assets.tsx; đối chiếu hash xác nhận đây là file frontend duy nhất đổi sau snapshot khởi chạy. Build/focused/Compact chạy lại sau delta đó. Không diễn giải suite bắt đầu trước delta thành full suite bắt đầu trên source cuối. Một AuthProvider legacy skip vẫn không được chuyển thành PASS. Full backend không bật HOTELOPS_V3_TEST;22 SQL focused riêng không được cộng vào432full hoặc biến156skip thành PASS.

Lịch sử lỗi giữ trong TEMP: build-tests.log/build-sql.log thiếu tham số RoomReadinessService trong test (đã sửa); backend-focused-first.log7PASS/1FAIL vì test đọc assetTypeId thay AssetTypeId của serialization service, đã sửa assertion và chạy lại. frontend-focused-first.log lỗi fixture đọc stylesheet không tồn tại; dừng đúng process trees do lượt test này tạo sau kiểm command line, không dừng owner host/browser. frontend-diagnostic.log/compact-first.log lỗi exact labels; bổ sung aria-label cho selects và chạy lại PASS. frontend-build-first.log sandbox esbuild Access denied; build ngoài sandbox được duyệt. build-conditions.log4MSB3026 do build trùng lúc test giữ DLL, lượt cuối không warnings. build-snapshot.log EF1002 do query interpolation tên bảng hardcoded, đổi sang danh sách SQL literals; không tắt analyzer. Đã xem ảnh mock ở390px: registration-mobile.png và registration-preview-mobile.png trong TEMP; form một cột, preview cuộn trong vùng bảng, không screenshot live. Các thao tác chuẩn bị script có một lỗi đường dẫn frontend/frontend, không ghi file; không coi lệnh lỗi là PASS. Hai test UI mã nhập tay cũ đã được port/thay bằng suite modal mới có9scenarios, không xóa backend legacy manual registration regression.

### U12. Manual demo guide

Chưa chạy các thao tác này trên live. Dùng test environment đủ contract, tài khoản/branch/membership/session hợp lệ; không xóa192asset hiện có để chuẩn bị demo. Demo minh họa Đèn ngủ phải tương ứng thiết bị thực khi owner thao tác production.

1. **Demo A:** OM mở Tài sản → Loại tài sản: hiện xem catalog, không có tạo vì thiếu global authority. Dừng bước tạo với OM. SYS_ADMIN có quyền toàn cục dùng cấu hình References hiện có, chọn ASSET_TYPE, nhập Đèn ngủ/DN nếu chưa tồn tại; không seed. Khi owner chốt capability OM riêng mới có thể demo tạo trực tiếp bằng OM. Xác minh type active nhưng asset/item/stock chưa tăng.
2. **Demo B:** OM → + Thêm tài sản cố định → Một phòng → chọn type đã tạo, chọn101 nếu đúng branch/scope. Kiểm tên gợi ý, GOOD, department và optional để trống khi chưa biết. Xem trước → mở mã dự kiến → Lưu tài sản. Kiểm code/ID thật trong kết quả, danh sách/room detail/REGISTER/audit. Nếu có409, đọc lỗi và preview lại; không tự retry payload khác.
3. **Demo C:** Nhiều phòng → Đèn ngủ → floor1 → chọn eligible rooms → Bổ sung đến số lượng mục tiêu2. Đối chiếu existing/add/after từng phòng và tổng, xác nhận khi đúng thiết bị thực. Re-preview cùng target phải zero nếu đã đủ; không đăng ký lại khi lỗi mạng chưa rõ. Nếu sáu phòng trước đó zero, riêng101 đã thêm1 ở B thì C dự kiến11, cuối12; đây là ví dụ, chưa phải live result.
4. **Demo D:** Room detail tìm ID/code/name/type/condition. Dùng incident/maintenance hiện có trên test data được phép; không case Đèn ngủ riêng, không tạo incident tự động hoặc ép GOOD. Nếu sửa cần MT-BULB, kỹ thuật viên dùng task-specific material request cũ; asset registration không tạo item/ISSUE/USE. Full chain này còn blocker runtime ở AC119.

### U13. Exact consolidated commit manifest

**50 files =49 source/test +1 report.** Giữ39paths từ T; U thêm8files mới và sửa3tracked files chưa thuộc manifest T. Trong39paths cũ có6paths được sửa tiếp (gồm báo cáo).

| Path | Phân loại U |
|---|---|
| docs/HotelOps_V3_Post_Integration_Summary.md | A–T, sửa tiếp U |
| frontend/src/compact/api.ts | A–T, sửa tiếp U |
| frontend/src/compact/app.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/asset-bulk-registration.tsx | A–T, sửa tiếp U |
| frontend/src/compact/asset-registration.css | Production mới U |
| frontend/src/compact/asset-types.tsx | Production mới U |
| frontend/src/compact/assets.tsx | A–T, sửa tiếp U |
| frontend/src/compact/documents.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/housekeeping-personal.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/inventory-categories.ts | A–T giữ nguyên trong U |
| frontend/src/compact/material-request-history.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/personal-material-request.css | A–T giữ nguyên trong U |
| frontend/src/compact/personal-material-request.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/personal-materials.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/personal-overview.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/requests.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/room-allocation.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/rooms.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/stock.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/ui.tsx | A–T giữ nguyên trong U |
| frontend/src/compact/workday.tsx | A–T giữ nguyên trong U |
| frontend/tests/compact-assets-registration.test.mjs | Test mới U |
| frontend/tests/compact-post-integration.test.mjs | A–T giữ nguyên trong U |
| frontend/tests/compact-v3-bulk.test.mjs | Tracked, lần đầu thêm vào manifest ở U |
| frontend/tests/compact-v3-round02-materials.test.mjs | A–T giữ nguyên trong U |
| frontend/tests/compact-v3-round02-room.test.mjs | A–T, sửa tiếp U |
| src/HotelOps.Api/Compact/Contracts/AssetRegistrationPlan.cs | Production mới U |
| src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs | A–T, sửa tiếp U |
| src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/AssetIdentity.cs | Production mới U |
| src/HotelOps.Api/Compact/Services/AssetService.AutomaticRegistration.cs | Production mới U |
| src/HotelOps.Api/Compact/Services/AssetService.cs | Tracked, lần đầu thêm vào manifest ở U |
| src/HotelOps.Api/Compact/Services/CatalogService.AssetTypes.cs | Production mới U |
| src/HotelOps.Api/Compact/Services/CatalogService.cs | Tracked, lần đầu thêm vào manifest ở U |
| src/HotelOps.Api/Compact/Services/DocumentService.MaterialHistory.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/DocumentService.RoomAllocation.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/DocumentService.RoomSupplyAccess.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/DocumentService.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/InsightService.Owner.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/NotificationService.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/RequestWorkflowService.InitialKit.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/RequestWorkflowService.MaterialCoordination.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs | A–T giữ nguyên trong U |
| src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs | A–T giữ nguyên trong U |
| tests/HotelOps.Compact.Tests/PersonalKitPolicyTests.cs | A–T giữ nguyên trong U |
| tests/HotelOps.Compact.Tests/V3AssetRegistrationTests.cs | Test mới U |
| tests/HotelOps.Compact.Tests/V3PersonalMaterialTests.cs | A–T giữ nguyên trong U |
| tests/HotelOps.Compact.Tests/V3RoomSupplyAuthorizationTests.cs | A–T giữ nguyên trong U |

Không tick user-owned database/patches/20261206_housekeeping_dispatch.sql, .impeccable/, docs/verification/hotelops-v3/, docs/deployment/HotelOps_V3_Docker_Smoke_Fix.md hoặc TEMP/logs/TRX/screenshots/build/secrets. Không xóa/discard chúng. Không sửa SRS/V3 summary cũ. Commit message gợi ý, chưa stage/commit:

~~~text
feat(hotelops): simplify asset registration and finalize material workflows
~~~

### U14. Remaining blockers and readiness

- OM type creation: global catalog authority thiếu, không grant/bypass. Existing global admin path được implement/SQL-tested; intended OM demo A chưa đủ quyền.
- Concurrent code generation/multi-session replay và rollback fault injection chưa chạy; current rollback fixture không thay thế concurrency commit fixture.
- Dynamic-type asset room display SQL PASS; full incident→maintenance→condition/history chain chưa chạy, không đổi business rules để làm xanh.
- Giữ nguyên integrated V3+Dispatch+Cycle fixture blockers của T: HK own-work positive, mixed/LINEN, full personal receipt/use/return/end, inspection/REWORK, external PMS/Simulator, HTTP login và physical disposal chưa được chứng nhận.
- Lỗi SQL intermittent lịch sử S/T không tái hiện trong focused U; root cause vẫn chưa xác nhận, không nói đã sửa.
- Không có callable spawn/delegate được dùng trong lượt U và user mới không yêu cầu delegation; không có evidence subagent. Không có auto-review rejection tồn đọng.
- Backend/UI cần cùng version; key chưa bền qua reload. Không deploy/commit/push. Readiness: **review có điều kiện, chưa full integration acceptance/release**.

Trạng thái hợp nhất A–U; PASS chỉ đúng trong phương pháp kiểm chứng ở U10/U11. Các trường NO về database nói về dữ liệu live/owner; SQL fixture có mutation đã rollback.

~~~text
PROJECT = HotelOps
BASELINE_HEAD = 2134595ddd1c716252eca390cbc9c8f8d3feab4c
CURRENT_BRANCH = main
ASSET_TYPE_CATALOG_CONTRACT = GLOBAL_REFERENCE_VALUES_ASSET_TYPE_EXISTING_SCHEMA
DYNAMIC_ASSET_TYPE_MANAGEMENT = IMPLEMENTED_SQL_AND_MOCK_UI_VERIFIED
ASSET_TYPE_CREATION_AUTHORIZATION = EXISTING_GLOBAL_MASTER_DATA_MANAGE_OM_BLOCKED
ASSET_TYPE_DUPLICATE_PROTECTION = NORMALIZED_CODE_NAME_SQL_PASS
INLINE_ASSET_TYPE_CREATION = IMPLEMENTED_AUTHORIZED_GLOBAL_ADMIN_ONLY_MOCK_UI_PASS
NEW_ASSET_TYPE_DEMO_SUPPORTED = GLOBAL_ADMIN_CREATES_TYPE_OM_REGISTERS_ASSET_OM_TYPE_CREATION_BLOCKED
UNIFIED_ASSET_REGISTRATION_UI = PASS_MOCK_BROWSER_SINGLE_AND_BULK
SINGLE_ROOM_REGISTRATION = PASS_SQL_ROLLBACK_AND_MOCK_UI
MULTIPLE_ROOM_REGISTRATION = PASS_SQL_ROLLBACK_AND_MOCK_UI
AUTOMATIC_ASSET_NAME = TYPE_AND_ROOM_WITH_MANUAL_OVERRIDE_SQL_UI_PASS
AUTOMATIC_ASSET_CODE = SERVER_GENERATED_SQL_PASS
ASSET_CODE_FORMAT = TS_BRANCH_PROOM_TYPE_SEQUENCE_NONROOM_LOC_NORMALIZED_SEGMENTS
HISTORICAL_CODE_COLLISION_PROTECTION = MAX_RETAINED_SUFFIX_INCLUDING_INACTIVE_MOVED_SQL_PASS
CONCURRENT_CODE_GENERATION_VERIFICATION = NOT_RUN_SHARED_LOCK_AND_UNIQUE_INDEX_SOURCE_REVIEW_ONLY
EXISTING_ASSET_IDENTITIES_PRESERVED = SQL_RECORD_COMPARISON_PASS_LIVE_UNCHANGED_BY_TASK
AUTOMATIC_DEPARTMENT_RESOLUTION = ROOM_ACTIVE_BRANCH_DEPARTMENT_ELSE_EXPLICIT_VALID_FALLBACK
DEFAULT_INITIAL_CONDITION = GOOD_SIX_EXISTING_CHOICES_PRESERVED
OPTIONAL_METADATA_COLLAPSED = PASS_MOCK_UI_UNKNOWN_VALUES_NULL_SQL_PASS
BULK_ADD_MODE = PASS_SQL_AND_MOCK_UI
BULK_TARGET_MODE = PASS_SQL_AND_MOCK_UI_COUNTS_ALL_ACTIVE_CONDITIONS
BULK_ROOM_FILTERS = FLOOR_ROOM_TYPE_SEARCH_PASS_MOCK_UI
BULK_SELECT_ALL = CURRENT_FILTER_ONLY_SELECTION_PERSISTENCE_PASS_MOCK_UI
BULK_PREVIEW = READ_ONLY_ROWS_TOTALS_CODES_STALE_RECHECK_SQL_UI_PASS
BULK_IDEMPOTENCY = SQL_REPLAY_PAYLOAD_CONFLICT_PASS_CONCURRENT_RACE_NOT_RUN
BULK_ATOMICITY = EXISTING_SERIALIZABLE_TRANSACTION_MID_WRITE_FAULT_INJECTION_NOT_RUN
ASSET_EVENT_HISTORY = REGISTER_PER_ASSET_SQL_PASS
ASSET_AUDIT_PROVENANCE = CATALOG_AND_BATCH_ACTOR_KEY_SQL_PASS
ROOM_DETAIL_REGRESSION = DYNAMIC_TYPE_SQL_DISPLAY_PASS
ASSET_INCIDENT_REGRESSION = EXISTING_UNIT_UI_REGRESSION_DYNAMIC_TYPE_FULL_CHAIN_NOT_RUN
MAINTENANCE_REGRESSION = UNIT_UI_PASS_DYNAMIC_ASSET_FULL_CHAIN_BLOCKED
WAREHOUSE_STOCK_IMPACT = NONE
INVENTORY_CATALOG_IMPACT = NONE
FIXED_INITIAL_KIT_REGRESSION = FOCUSED_SQL_POLICY_AND_COMPACT_PASS_FULL_LIFECYCLE_BLOCKED
MID_SHIFT_REQUEST_REGRESSION = FOCUSED_SQL_POLICY_AND_COMPACT_PASS_MIXED_INTEGRATION_BLOCKED
DIRECT_STOREKEEPER_REGRESSION = T_FOCUSED_SQL_POLICY_AND_COMPACT_RERUN_PASS_SCOPE_PRESERVED
ROOM_SUPPLY_AUTHORIZATION_REGRESSION = T_FOCUSED_SQL_POLICY_AND_COMPACT_RERUN_PASS_SCOPE_PRESERVED
BACKEND_BUILD = PASS_0_WARNINGS_0_ERRORS
BACKEND_TESTS = 432_PASS_156_SKIP_0_FAIL
BACKEND_FOCUSED_TESTS = 53_PASS_3_SKIP_0_FAIL
ISOLATED_SQL_TESTS = 22_PASS_ROLLBACK_14_MATERIAL_8_ASSET
FRONTEND_BUILD = PASS_2_EXISTING_SIGNALR_WARNINGS
FRONTEND_FOCUSED_TESTS = 9_PASS_0_FAIL_MOCK_API
FRONTEND_FULL_TESTS = 3884_PASS_1_SKIP_0_FAIL_STARTED_BEFORE_FINAL_ASSET_TYPE_REFRESH_DELTA
COMPACT_CI = 83_PASS_0_FAIL_AFTER_FINAL_SOURCE
ACCEPTANCE_TOTAL = 120
ACCEPTANCE_PASS = 88
ACCEPTANCE_FAIL = 0
ACCEPTANCE_BLOCKED = 31
ACCEPTANCE_NOT_RUN = 1
DATABASE_PERMISSION_CHANGE_REQUIRED = OWNER_DECISION_REQUIRED_FOR_OM_TYPE_CREATION_NO_GRANT_APPLIED
DATABASE_CHANGED = NO
DATABASE_SCHEMA_CHANGED = NO
DATABASE_PATCH_FILES_CHANGED = NO
DATABASE_PERMISSION_DATA_CHANGED = NO
EXISTING_ASSET_DATA_CHANGED_BY_CODEX = NO
GIT_STAGE_PERFORMED = NO
GIT_COMMIT_CREATED = NO
GIT_PUSH_PERFORMED = NO
SUMMARY_UPDATED = YES_A_T_BYTE_PRESERVED_U1_U14_ADDED
SUMMARY_FILE = docs/HotelOps_V3_Post_Integration_Summary.md
FINAL_COMMIT_FILE_COUNT = 50
REMAINING_BLOCKERS = OM_GLOBAL_TYPE_AUTHORITY_CONCURRENCY_CURRENT_INTEGRATED_FIXTURE_DYNAMIC_ASSET_FULL_MAINTENANCE_CHAIN_HISTORICAL_UNREPRODUCED_SQL_FAILURE
OVERALL_READINESS = CONDITIONAL_REVIEW_NOT_FULL_INTEGRATION_ACCEPTANCE_OR_RELEASE
~~~


## V. SRS ASSET AUTHORIZATION ALIGNMENT

Ngày 10/12/2026. Điều chỉnh tài liệu/nghiệm thu theo quyết định owner về UC-064, UC-065 và Permission Matrix 4.4; không thay production code hoặc tests. A–U giữ nguyên như lịch sử. **V thay thế kỳ vọng AC98, đề xuất mở quyền OM và kết luận blocker quyền loại tài sản tại U1/U8/U10/U12/U14.** Đề xuất capability riêng cho OM tạo loại đã bị rút; OM bị từ chối thao tác này là hành vi đúng, không phải blocker.

### V1. Căn cứ và quyền cuối cùng

Owner xác nhận Report 3: UC-064 trang132, UC-065 trang140 và mục4.4. Đã đối chiếu các mục tương ứng trong [SRS trong repo](requirements/HotelOps_SRS_DRAFT.md#616-uc-064-manage-operational-reference-data), [UC-065](requirements/HotelOps_SRS_DRAFT.md#71-uc-065-register-assetequipment) và [Permission Matrix](requirements/HotelOps_SRS_DRAFT.md#44-permission-matrix), cùng SRS_CHANGE_NOTES.md. Số trang132/140 là tham chiếu owner cung cấp, không phải kết quả đọc lại PDF Report3. Bản draft trong repo mô tả reference data chung nhưng không liệt kê rõ asset types ở đoạn UC-064; việc áp dụng UC-064 cho ASSET_TYPE theo xác nhận owner trong task này. Chú thích draft chưa approved trong repo không phủ định quyết định actor/scope cụ thể đã được owner chốt; không mở rộng quyết định này sang các quyền khác hoặc thay UX đăng ký đã duyệt tại U.

| Phạm vi SRS | Actor / quyền hiện hữu | Hành vi cuối |
|---|---|---|
| UC-064; Hotel Master Data Create/Edit/Deactivate, mục4.4 | Administrator / SYS_ADMIN; MASTER_DATA_MANAGE toàn cục | Tạo/sửa/ngừng loại ASSET_TYPE qua catalog; giữ validation, RowVersion và bảo vệ loại đang được tham chiếu |
| UC-065; Asset Register/Update/Retire, mục4.4 | Operations Manager / OPERATION_MANAGER trong branch được giao | Đọc/chọn loại active; đăng ký một/nhiều phòng bằng ASSET_MANAGE, ROOM_VIEW khi cần; các quyền cập nhật/retire hiện hữu giữ nguyên |
| OM đối với ASSET_TYPE toàn cục | Không có MASTER_DATA_MANAGE toàn cục | Không tạo/sửa/ngừng loại; không cấp grant và không xây capability riêng |
| HK Staff / actor không đủ quyền | Không có quyền đăng ký tài sản | Backend từ chối; UI không cấp quyền qua việc hiện dữ liệu |
| Administrator đối với đăng ký tài sản | MASTER_DATA_MANAGE không suy ra ASSET_MANAGE | Không tự có quyền vận hành; vẫn phải qua kiểm tra capability/branch độc lập |

Đối chiếu source: CatalogService phân biệt references (global MASTER_DATA_MANAGE) và assets (branch ASSET_MANAGE); SaveCore kiểm quyền trước mọi create/update. AssetService.Types chỉ dùng canManage để báo quyền catalog; RegistrationOptions/PreviewRegistration/RegisterAutomatic đều kiểm ASSET_MANAGE riêng. Access.Allows truy vấn đúng permission code, session/account/role/membership/scope, không có bypass SYS_ADMIN. ShiftCommandAccess miễn một số ca cho quản lý/admin không cấp thêm permission, vì Access.Require đã kiểm permission trước. Không phát hiện lệch authority cần sửa production.

### V2. Chín yêu cầu kiểm chứng và phạm vi evidence

Tái sử dụng %TEMP%/hotelops-assets/backend-focused-kind-final.log của U: 53 PASS/3 SKIP, trong đó22 SQL rollback gồm14 vật tư và8 tài sản. Đã đối chiếu49source/test với source-final-hashes.json: không đổi. SQL chạy trên HotelOpsCompactV3Test20261205109 trong transaction rollback; đây là evidence cũ còn áp dụng, **không phải lượt SQL mới của V**. live-audit.log là SELECT tại U, không phải audit grants live mới.

| # | Yêu cầu | Kết quả thực tế / phương pháp |
|---:|---|---|
| 1 | Administrator tạo loại hợp lệ | SQL PASS: AssetTypesGlobalAuthorityDynamicTypeAndRegistrationNoInventory dùng GlobalCatalogLogin chọn SYS_ADMIN thực, kiểm MASTER_DATA_MANAGE, gọi CatalogService.Save references; không grant |
| 2 | OM chọn loại active vừa tạo | SQL PASS cùng test: chuyển sang OPERATION_MANAGER, dùng ID type mới để preview/đăng ký thành công. UI selector có active filter; chưa HTTP/browser E2E giữa hai tài khoản |
| 3 | OM đăng ký một/nhiều phòng | SQL PASS: AssetAutomaticSinglePreviewIdentityHistoryAndNoInventoryChanges và AssetAutomaticBulkAddTargetCountsFaultyAndAboveTarget; giữ add/target/preview |
| 4 | OM không tạo/sửa/ngừng loại global | Create SQL403 và canManage=false trong test ở dòng1; UI mock denial PASS. Update/deactivate dùng cùng SaveCore/global gate và UI canManage: source verified, chưa có SQL/HTTP negative riêng cho hai action này |
| 5 | Vai trò không đủ quyền bị chặn | SQL PASS: AssetAutomaticRejectsInvalidCrossBranchAndUnauthorizedBeforeMutation kiểm HK preview403, asset count không đổi; không diễn giải thành mọi role/endpoint đã chạy |
| 6 | Branch restrictions | SQL PASS cùng test: foreign room bị từ chối; source kiểm ASSET_MANAGE theo branch và active room/department/location cùng branch. Không nhận đó là full HTTP ma trận mọi branch |
| 7 | Tạo type không tạo physical asset | SQL PASS ở dòng1: asset count và snapshot inventory không đổi sau tạo type |
| 8 | Đăng ký asset không đổi inventory balances | SQL PASS: so sánh toàn rows11inventory/ledger/balance/reusable tables và ITEM_CATEGORY trước/sau; không chỉ count |
| 9 | Admin không tự có quyền asset registration | Source verified: không có suy quyền/bypass trong Access hoặc các service đăng ký. SELECT grants của U chỉ có SYS_ADMIN MASTER_DATA_MANAGE ALL, ASSET_MANAGE BRANCH thuộc OM. Chưa execute SQL/HTTP riêng admin-only gọi register và nhận403; không gọi đó là runtime PASS |

Test component inline ở U dùng canManage=true do mock cấp (fixture auth ghi OM); đây chỉ là kiểm tra component refresh/giữ draft theo flag, **không chứng minh OM được quyền tạo loại** hoặc admin có quyền đăng ký. Luồng thật theo SRS là Administrator quản lý catalog riêng, sau đó OM đăng ký. Không cần thay source/test để cấp quyền giả cho demo.

### V3. Hiệu chỉnh acceptance, vẫn120tiêu chí

| AC | Kỳ vọng áp dụng từ V | Trạng thái / evidence |
|---|---|---|
| AC98 | Authorized Administrator can create a valid new asset type through the existing reference catalog workflow. | **PASS** theo SQL SYS_ADMIN tại V2.1; thay BLOCKED do kỳ vọng OM cũ ở U. Không phát sinh test hoặc quyền mới |
| AC100 | Ngăn actor không đủ quyền tạo loại; bao gồm OM không có global catalog authority | **PASS giữ nguyên**: OM create403 SQL + UI denial; giới hạn update/deactivate ở V2.4 |
| AC97/AC101 | Loại active authoritative; refresh/giữ draft theo canManage hợp lệ | PASS giữ phương pháp U; không diễn giải component canManage=true thành OM grant. OM dùng type do Administrator tạo |
| AC109/AC110/AC116 | OM bulk add/target trong branch; HK/foreign-room denial | PASS giữ nguyên SQL U |
| AC115 | Concurrent code generation/repeated requests | BLOCKED giữ nguyên: replay đã PASS, concurrency nhiều session chưa execute |
| AC119 | Dynamic type downstream incident/maintenance | BLOCKED giữ nguyên: full chain chưa execute |

AC01–94 giữ65 PASS/28 BLOCKED/1 NOT_RUN theo T. AC95–120 nay **26 =24 PASS +2 BLOCKED +0 NOT_RUN +0 FAIL**. Tổng hiện hành **120 =89 PASS +30 BLOCKED +1 NOT_RUN +0 FAIL**. Chỉ AC98 chuyển trạng thái do sửa actor nghiệm thu; bảng và88/31/1 tại U là lịch sử. Không tăng tổng criteria, không đổi skip test thành pass. Các quyền update/retire nêu trong SRS không được coi là đã chạy một regression SQL mới trong V.

### V4. Demo cuối và blockers còn lại

1. Administrator có quyền toàn cục mở Reference Catalog, tạo ASSET_TYPE Đèn ngủ/DN nếu chưa tồn tại và thông tin hợp lệ. Chỉ tạo type, không asset hoặc stock. Giữ validation duplicate/deactivation của U.
2. OM trong branch được giao tải danh mục, chọn type active vừa tạo, đăng ký một phòng qua preview/xác nhận. OM không có thao tác tạo/sửa/ngừng loại.
3. OM dùng cùng type ở Nhiều phòng, chọn phòng và add/target, kiểm shortage/totals rồi xác nhận; mỗi thiết bị có ID/code riêng. Target đã đủ không thêm tài sản.
4. Kiểm asset/event/audit/room detail và inventory không đổi. Administrator-only/HK không được dùng quyền catalog để đăng ký asset. Đây là hướng dẫn demo, **chưa thực hiện live hoặc HTTP E2E trong V**.

Không còn blocker OM thiếu quyền tạo loại và không còn permission-change request. Giữ concurrency/multi-session, fault injection giữa batch, full dynamic-type incident/maintenance, fixture integrated V3+Dispatch+Cycle và các physical/mixed/LINEN/receipt/use/return/end/inspection/REWORK/PMS/disposal giới hạn của T/U. Lỗi SQL intermittent lịch sử S/T chưa rõ nguyên nhân vẫn giữ. Hai negative runtime riêng (OM update/deactivate type và admin-only register) chưa execute như V2; không thêm AC thứ121 hoặc đổi chúng thành một blocker cấp quyền.

### V5. Exact consolidated commit manifest và kiểm tra thay đổi

**V chỉ sửa docs/HotelOps_V3_Post_Integration_Summary.md;0 production/test files mới hoặc sửa. Manifest A–V giữ đúng50files =49source/test +1report tại U13**, đối chiếu git status và danh sách bên dưới. Không stage/commit/push, không đổi branch/HEAD. Owner-owned dispatch patch, .impeccable/, docs/verification/hotelops-v3/ và docs/deployment/HotelOps_V3_Docker_Smoke_Fix.md không thuộc manifest; giữ nguyên. Không đưa TEMP/logs/build/screenshots/secrets vào commit.

~~~text
docs/HotelOps_V3_Post_Integration_Summary.md
frontend/src/compact/api.ts
frontend/src/compact/app.tsx
frontend/src/compact/asset-bulk-registration.tsx
frontend/src/compact/asset-registration.css
frontend/src/compact/assets.tsx
frontend/src/compact/asset-types.tsx
frontend/src/compact/documents.tsx
frontend/src/compact/housekeeping-personal.tsx
frontend/src/compact/inventory-categories.ts
frontend/src/compact/material-request-history.tsx
frontend/src/compact/personal-material-request.css
frontend/src/compact/personal-material-request.tsx
frontend/src/compact/personal-materials.tsx
frontend/src/compact/personal-overview.tsx
frontend/src/compact/requests.tsx
frontend/src/compact/room-allocation.tsx
frontend/src/compact/rooms.tsx
frontend/src/compact/stock.tsx
frontend/src/compact/ui.tsx
frontend/src/compact/workday.tsx
frontend/tests/compact-assets-registration.test.mjs
frontend/tests/compact-post-integration.test.mjs
frontend/tests/compact-v3-bulk.test.mjs
frontend/tests/compact-v3-round02-materials.test.mjs
frontend/tests/compact-v3-round02-room.test.mjs
src/HotelOps.Api/Compact/Contracts/AssetRegistrationPlan.cs
src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs
src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs
src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs
src/HotelOps.Api/Compact/Services/AssetIdentity.cs
src/HotelOps.Api/Compact/Services/AssetService.AutomaticRegistration.cs
src/HotelOps.Api/Compact/Services/AssetService.cs
src/HotelOps.Api/Compact/Services/CatalogService.AssetTypes.cs
src/HotelOps.Api/Compact/Services/CatalogService.cs
src/HotelOps.Api/Compact/Services/DocumentService.cs
src/HotelOps.Api/Compact/Services/DocumentService.MaterialHistory.cs
src/HotelOps.Api/Compact/Services/DocumentService.RoomAllocation.cs
src/HotelOps.Api/Compact/Services/DocumentService.RoomSupplyAccess.cs
src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs
src/HotelOps.Api/Compact/Services/InsightService.Owner.cs
src/HotelOps.Api/Compact/Services/NotificationService.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.InitialKit.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.MaterialCoordination.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs
tests/HotelOps.Compact.Tests/PersonalKitPolicyTests.cs
tests/HotelOps.Compact.Tests/V3AssetRegistrationTests.cs
tests/HotelOps.Compact.Tests/V3PersonalMaterialTests.cs
tests/HotelOps.Compact.Tests/V3RoomSupplyAuthorizationTests.cs
~~~

V không chạy lại build, SQL, browser hoặc full suite vì không đổi source/test; tái sử dụng kết quả và giới hạn source của U11, không ghi nhận PASS mới. Backend U build0warning/0error; full432PASS/156SKIP; focused53PASS/3SKIP; frontend build2cảnh báo SignalR có sẵn; focused9PASS; Compact83PASS; full3884PASS/1SKIP bắt đầu trước delta refresh đã mô tả ở U. Kiểm tra V gồm nguồn SRS/source/evidence, hash, số AC, manifest và git diff --check. Không kết nối/mutate database live, không sửa schema/patch/permissions/SRS. Readiness vẫn review có điều kiện, chưa full integration/release.

~~~text
ASSET_AUTHORIZATION_ALIGNMENT = SRS_UC064_UC065_PERMISSION_MATRIX_4_4
DOCUMENTATION_VERIFICATION = PASS_A_U_BYTE_IDENTICAL_49_SOURCE_TEST_HASHES_UNCHANGED_10_DATABASE_HASHES_UNCHANGED_MANIFEST_50_DIFF_CHECK_PASS
ASSET_TYPE_CREATION_AUTHORIZATION = SYS_ADMIN_EXISTING_GLOBAL_MASTER_DATA_MANAGE
OM_ASSET_TYPE_CREATION = DENIED_BY_DESIGN_NOT_A_BLOCKER
OM_SPECIALIZED_TYPE_CAPABILITY_PROPOSAL = WITHDRAWN
ADMIN_OPERATIONAL_ASSET_AUTHORITY = NOT_IMPLICIT_SOURCE_VERIFIED_DEDICATED_RUNTIME_NOT_RUN
AC98 = PASS_REASSESSED_FROM_U_SYS_ADMIN_SQL_EVIDENCE
AC100 = PASS_EXISTING_OM_CREATE_DENIAL_EVIDENCE
ACCEPTANCE_TOTAL = 120
ACCEPTANCE_PASS = 89
ACCEPTANCE_BLOCKED = 30
ACCEPTANCE_NOT_RUN = 1
ACCEPTANCE_FAIL = 0
DATABASE_PERMISSION_CHANGE_REQUIRED = NO
DATABASE_CHANGED = NO
DATABASE_SCHEMA_CHANGED = NO
DATABASE_PATCH_FILES_CHANGED = NO
DATABASE_PERMISSION_DATA_CHANGED = NO
PRODUCTION_CODE_CHANGED_IN_V = NO
TEST_CODE_CHANGED_IN_V = NO
NEW_BUILD_OR_RUNTIME_TESTS_EXECUTED_IN_V = NO
FINAL_COMMIT_FILE_COUNT = 50
GIT_STAGE_PERFORMED = NO
GIT_COMMIT_CREATED = NO
GIT_PUSH_PERFORMED = NO
SUMMARY_UPDATED = YES_A_U_PRESERVED_V_ADDED
OVERALL_READINESS = CONDITIONAL_REVIEW_NOT_FULL_INTEGRATION_ACCEPTANCE_OR_RELEASE
~~~


## W. FINAL SYSTEM AUDIT AND CURRENT DATABASE VERIFICATION

Ngày 10/12/2026. Audit theo hai attachment PROJECT LEADER về current database và BF01–BF20. Main / 2134595ddd1c716252eca390cbc9c8f8d3feab4c. **A–V giữ nguyên byte; W là kết luận hiện hành.** W chỉ cập nhật báo cáo, không sửa production/test/SRS/schema/patch/quyền hoặc phát triển tính năng mới.

### W1. Executive summary

Đã rà soát 50 file hợp nhất cùng các dependency ngoài manifest, đối chiếu SRS và quyết định A–V; thực thi SELECT metadata/catalog/quyền/đối soát trên HotelOpsCompact và các suite an toàn ở W8. Contract thực khớp 57 business tables /237 FK /119 CHECK /44 table triggers. Không phát hiện sai lệch trong tập kiểm tra integrity đã chạy; không suy rộng sang mọi nghiệp vụ.

**120 AC =90 PASS +29 BLOCKED +1 NOT_RUN, 0 FAIL.** Chỉ AC23 nâng so với V: SQL U đã so toàn rows của11 bảng inventory/ledger/custody và ITEM_CATEGORY trước/sau đăng ký asset; 49 source/test còn khớp hash U. Đây là tái đánh giá evidence, không phải SQL mới. AC98/AC100 giữ PASS theo SYS_ADMIN quản lý ASSET_TYPE; OM bị từ chối là đúng SRS.

**0 rollback SQL mới**: clone HotelOpsCompactV3Test20261205109 hiện không mở được. SELECT sys.databases chỉ thấy hai database truy cập được HotelOpsCompact và HotelOpsCompactSimulationTest; cả hai không được fixture V3 chấp nhận. Không đổi guard/connection/marker để né điều kiện. Live có đủ contract không tự trở thành fixture được phép. Không committed mutations, password login, HTTP writes, external PMS, worker, Docker hoặc deploy.

20/20 BF SOURCE_REVIEW, 20 có bằng chứng từng phần, **0 full E2E verified**; cả20 còn phần E2E BLOCKED. “Partially verified20” và “E2E blocked20” là hai thuộc tính của cùng20 luồng, không cộng thành40. P0–P3 confirmed defect mới=0 trong phạm vi đã kiểm, không phải chứng nhận hệ thống không lỗi. W11/W12 ghi chính xác giới hạn và điều kiện còn thiếu.

Evidence W ở %TEMP%/hotelops-final-audit/. Historical evidence giữ đường dẫn S/T/U, không đổi tên thành lượt mới. Build/test thực tế ở W8; readiness ở W14.

### W2. SRS compliance

Đã đọc AGENTS.md; docs/requirements/HotelOps_SRS_DRAFT.md (Main Business Flow, use cases liên quan, Permission Matrix4.4, BR); SRS_CHANGE_NOTES.md; HotelOps_V3_Summary.md; A–V và hai attachment owner. Trang132/140 Report3 là tham chiếu owner xác nhận; audit dùng SRS trong repo, không tuyên bố đọc lại PDF chưa được cung cấp. BF-01…BF-06 của SRS khác BF01…BF20 của audit; BF không tăng AC.

| Nguồn / xung đột | Quyết định áp dụng và kết quả |
| --- | --- |
| UC-064/UC-065/matrix4.4/V | SYS_ADMIN global MASTER_DATA_MANAGE quản lý ASSET_TYPE; OM ASSET_MANAGE trong branch đăng ký vật lý. Không implicit admin operational authority; không mở OM type capability |
| SRS BF03/BF06 dùng Department Head lịch sử | Giữ quyết định cụ thể A–T về HK own work, supervisor department, OM branch, keeper độc lập. Không tự cấp quyền Department Head/Reception ngoài scope |
| Change Notes/flow cũ auto-kit/return, room norm | S/T fixed9 và V3 manual issue/receipt/use/return ưu tiên: start không auto issue, end không auto return, initial không phụ thuộc active A/capacity/assignment |
| UC-065 manual code, brand/model/photo, tình trạng/vị trí ban đầu cũ | U đã duyệt auto code/name, modal single/bulk, GOOD default, non-room path và optional fields theo schema. V chỉ chốt actor, không rút UX U; không thêm field/schema giả |
| Asset identity theo branch ở mô tả SRS so với global unique asset_code/GBR086 hiện có | Giữ global uniqueness/historical collision guard U; ghi khác biệt tài liệu, không hạ unique scope |
| Dynamic types | Đọc active reference thật, không hardcode bốn loại/Đèn ngủ; inactive đọc lịch sử; catalog write giữ version/duplicate/dependency guards |
| ROOM ở S so với T | ROOM5 nay MR có room/sourceWork trực tiếp keeper; không supervisor IR/intermediate approval. LINEN6 vẫn coordination IR, không physical fulfillment |
| PMS/Booking | Machine API-key scheme và stay/readiness guards hiện hữu; không suy staff membership hoặc bịa branch allowlist theo key; external E2E chưa chạy |
| SRS draft/pending chung | Owner decisions cụ thể A–V ưu tiên trong scope; không tự giải quyết quyền chưa chốt ở module khác |

Source đã đọc phù hợp quyết định A–V trong phạm vi này; chưa đủ runtime để tuyên bố toàn SRS compliant E2E. Không sửa SRS.

### W3. Main Business Flow review — BF01–BF20

Ghép các bảng theo BF ID để có đủ traceability. Normal/alternative/exception là đường đã rà source; executed evidence tách riêng. Source services dưới đây nằm tại src/HotelOps.Api/Compact/Services trừ đường dẫn khác được nêu.

| BF / requirement | Actor, tiền đề, trigger | Normal / states / postcondition | Alternative / exception |
| --- | --- | --- | --- |
| BF01 Workday; FE-12, V3/S/T | Manager phân lịch; employee active/member/duty đúng branch; lập lịch/start/end | Assignment→WORKING/StartedAt→work/continuation hợp lệ→ENDED; WorkDate gốc qua đêm, giữ custody | Ca thiếu/hết hạn/cross-branch/work chưa giải quyết chặn; 960–1500 thuộc ngày bắt đầu; không auto INITIAL/return |
| BF02 Fixed9; S1/S2/T3 | HK+IR_CREATE/MR_CREATE/current duty, keeper độc lập; bấm initial | Preview shortage9→MR pending→approve→ISSUE POSTED→actual receive→USE→unused return→keeper confirm→end | Zero holdings/no rooms/no A vẫn được; usable/pipeline giảm shortage; covered/pending/stale/tamper/key conflict chặn; damaged/quarantine/expired/insufficient không usable; reusable không consume |
| BF03 Additional24; S3/T3 | HK scope/duty hợp lệ; chọn nhóm/quantity/reason | PERSONAL13 MR→keeper→issue→receive/use/return; LINEN6 BF04; ROOM5 BF05; IDs/history riêng | Five tabs/select-all current/cross-selection; maintenance6 và generic bypass denied; precision/fractional reusable/duplicate invalid chặn; retry không thành nhu cầu mới |
| BF04 Linen; S4/T4 | HK, keeper IR_PROCESS active/on-duty cùng branch; chọn linen/recipient | INTERNAL_REQUEST→submit/accept/process/complete→requester history/closure; chỉ phối hợp | Self/missing recipient hoặc IR_TYPE yêu cầu flow riêng chặn; không ISSUE/USE/holding/clean-stock/laundry; complete không chứng minh bàn giao |
| BF05 HK ROOM; T2/T3 | HK own active CLEANING/REWORK, duty/department/room/current turnover; chọn work thật | Private path→room MR SourceWork/ReceivingRoom→keeper approve→physical ISSUE→room IN_USE/history | Arbitrary/other-user/stale work/turnover/cross-branch/generic/inherited/bulk/direct issue/self-approval denied; không supervisor step/personal credit |
| BF06 Supervisor room; T | HOUSEKEEPING_SUPERVISOR+CLEANING_ASSIGN, employment department/branch; chọn scoped rooms | Single/bulk add hoặc target→MR→keeper→physical post approved remainder/target→room position | Không broad MR_CREATE/ROOM_VIEW; foreign department/branch denied; pending/covered target không cấp thừa; missing keeper/policy chặn |
| BF07 OM room; T | OPERATION_MANAGER+MR_VIEW branch, department requester hợp lệ; chọn room | Cùng physical path BF06 theo branch, không general MR_CREATE | Cross-branch/invalid room/item/session denied; target recheck, giữ separation-of-duties |
| BF08 Mixed; S7/T3 | HK đủ điều kiện cả3purpose; gửi một payload/key | Validate all→outer Atomic/lock→PERSONAL MR +ROOM MR +LINEN Work→audit/replay all groups | Bất kỳ group fail phải rollback all; không partial success; 5xx giữ key/payload; khác payload409; reload chưa bền key; multi-session cần kiểm |
| BF09 Dispatch; FE-04/11, Cycle | Supervisor/HK đủ role/duty/floor/capacity; assign→accept/start | Provenance/turnover đúng→ASSIGNED/IN_PROGRESS→actual use/ảnh/complete→PENDING_INSPECTION | Wrong floor/ca/branch, stale room, concurrent slot, active work, thiếu received materials/evidence chặn; accept không tự cấp |
| BF10 Inspection PASS; FE-05 | Inspector độc lập có quyền, current turnover/evidence; gửi inspection | Pending→PASS khi đủ guards; history và readiness tính theo dữ liệu | Không tự bỏ unrelated block/incident hoặc overwrite OCCUPIED/RESERVED; self-inspection/missing evidence/stale denied |
| BF11 FAIL/REWORK; FE-05/04 | Inspector findings thực; supervisor/HK scope hiện hành | FAIL note/findings→REWORK child assigned→accept/start/use riêng→reinspect→PASS | Child chưa submit không PASS; không lặp USE parent; thiếu assignment/evidence/sai actor/turnover chặn |
| BF12 Maintenance no material; FE-06 | Assigned technician+MAINTENANCE_EXECUTE; nhận/thực hiện repair | Accept/start→execution-bound photos/report→result; actual asset condition/audit, incident/readiness riêng | Không bắt HK kit/MR; unrepairable giữ incident/block, không ép GOOD/READY; old photos/sai actor denied |
| BF13 Maintenance material; FE-06/V3 | Own assigned repair, keeper độc lập; request vật tư thực cần | Work-specific MR→approve/post→receive→USE→material confirmation/report→unused return/confirm | Ngoài work/vượt received/expired denied; receipt mới làm cũ confirmation; reusable không consumable; không broad MR quyền |
| BF14 Ordinary IR; FE-13/T4 | IR_CREATE, configured type/recipient hợp lệ; tạo yêu cầu | DRAFT→submit/PENDING_ACCEPTANCE→accept→IN_PROGRESS→COMPLETED→requester verify/CLOSED | Reject/cancel theo transitions; missing type/recipient/reason/scope denied; OM/OWNER read-only không tự create; complete không ISSUE |
| BF15 Write-off; IR-04 | Keeper proposer, OM khác proposer, keeper confirm khác approver cùng branch; proposal | Reservation→APPROVED chưa movement→physical confirm→PHYSICALLY_CONFIRMED/movement/audit một lần | Reject giải phóng reserved; self/branch/session/overqty/repeat denied; approval không là disposal vật lý |
| BF16 Types; UC-064/V | SYS_ADMIN global MASTER_DATA_MANAGE; catalog create/update/deactivate | Normalized validation→reference/audit; OM select active; type không tạo asset | OM/HK denied; duplicate/invalid/immutable code/stale version/referenced deactivate chặn; admin không tự ASSET_MANAGE |
| BF17 Single asset; UC-065/U/V | OM ASSET_MANAGE branch+ROOM_VIEW room path, active type; unified modal | Room/department/name/code resolve, GOOD→preview→confirm→Asset/REGISTER/audit, unknown optional=null | Manual name/other condition/nonroom/fallback department; HK/foreign-room/invalid/stale denied; global code unique/immutable; không stock |
| BF18 Bulk asset; UC-065/U/V | OM cùng scope, rooms/type thật, add/target/qty | Filter/select→read-only exact preview→confirm→individual Asset/REGISTER +batch audit; key replay | Target counts all active kể cả FAULTY; covered/above không thêm; stale/key conflict/invalid rejected; race/fault chưa chứng nhận |
| BF19 New type→repair; UC-064/065+FE-06 | Admin type→OM asset→authorized reporter/supervisor/technician | Type→register→room detail→real incident→assigned repair→evidence/result→condition/history | Không special-case type/incident giả; foreign asset/room denied; unrepairable giữ block, không đổi tài sản khác |
| BF20 PMS; approved integration/V3 | External API key, valid stay/room/version; sync/check-in/out/move | Machine auth→stay/room transition→readiness/events/audit; replay guarded | Invalid key401/stale conflict, same-branch move guard; giữ housekeeping/incident blocks; system actor không giả staff |

| BF | Database effects / authorization | Notifications / audit / user history | SOURCE_REVIEW dependency |
| --- | --- | --- | --- |
| BF01 | workday/assignments/events; command scope; không stock tự động | Workday audit/shift notices; original date/duty UI | WorkdayService.Action/Cycle, ShiftExpiry, StaffSupplyService.End, WorkdayAuthority/ShiftCommandAccess |
| BF02 | MR trước; stock lúc post/confirm return; actual received/USE ledger-batch-custody theo actor | Keeper notice/PersonalMaterialRequest audit; issued/received/outstanding thật, pooled returns tách riêng | InitialKit/RefillOptions, DocumentService, StaffSupplyService.Receipt/WorkUse/ManualReturn, StockBatchAccounting |
| BF03 | Server catalog/policy/lifecycle route; generic Line/submit guards | Group IDs/audit; material history vs ordinary work history | MaterialCoordination, DocumentService, personal-material-request, MaterialHistory |
| BF04 | WorkItem/assignment/events/audit/notification, không vật lý | WORK_ASSIGNED actual recipient; completion/history theo Work | WorkService.Create/Act/InternalRequestConfig/Authorization, WorkRules, MaterialCoordination |
| BF05 | Private AssignedRoomSupply marker+actual assignment/duty; room post không staff | Keeper PENDING_APPROVAL/provenance; room received=null, không giả receipt | RoomSupplyAccess, MaterialCoordination, RoomAllocation, MaterialHistory, DocumentService post |
| BF06 | Access CLEANING_ASSIGN+department/employment; target recheck | Scoped supervisor Inbox, keeper approval, actual document history | RoomSupplyAccess/RoomAllocation, NotificationService, DocumentService |
| BF07 | Access OM+MR_VIEW branch, active session/member | Branch history/actor/approver/issuer thật | Cùng BF06, Security/Access.cs, MaterialHistory |
| BF08 | Atomic Serializable reuse same transaction/DbContext +StaffSupplies lock | Audit key/groups và nested notifications cùng transaction; delivery chưa kiểm | Infrastructure/ApiSupport.cs, RefillOptions/MaterialCoordination, WorkService/NotificationService |
| BF09 | work/assignments/events; floor/turnover/provenance, USE riêng | Assignment/complete notices, timeline/performer | WorkService.Dispatch/Housekeeping/Authorization, WorkRules, WorkUse |
| BF10 | Inspection/findings, readiness view, inspector independence | Inspection/room events; không xóa incident authority | WorkService.PaperInspection, RoomReadinessService, RoomService.History |
| BF11 | Child work/events/assignment/material ledger riêng | REWORK/inspection notices, parent-child history | PaperInspection, Dispatch/Housekeeping, WorkUse |
| BF12 | Report/evidence/asset condition/audit, không stock nếu no-material | Repair/incident handoff/history; không direct block release | WorkService.MaintenanceReports/MaintenanceOutcome, RoomReadinessService |
| BF13 | Work MR, physical stock/batch/staff ledger, owner checks | Latest receipt/material confirmation và report/history | StaffSupplyService.WorkMaterials/Receipt/WorkUse/ManualReturn, MaintenanceReports |
| BF14 | Work/events/assignments/audit/notifications, normal IR branch không stock calls | Recipient xử lý/requester closure/history | WorkService.Create/Act/Authorization/InternalRequestConfig, WorkRules |
| BF15 | Reserved/positions/movements/doc/audit, independent actors | Proposal/decision/physical history và queue riêng | ReusableInventoryService Propose/Decide/Confirm, ReusableAccounting, Access |
| BF16 | reference_values/audit, AssetTypes lock, global permission | Catalog RowVersion/audit; count chỉ scope ASSET_VIEW, catalog-only count=null | CatalogService.SaveCore/AssetTypes, AssetService.Types, Access, asset-types.tsx |
| BF17 | assets/events/audit, không inventory tables, global code index | REGISTER actor/room/condition/key; Detail/room history, không bịa notification mới | AutomaticRegistration, AssetIdentity, CatalogService assets, assets.tsx |
| BF18 | Cùng BF17 atomic, exact plan hash actor/scope, registration lock | REGISTER từng asset/batch audit; identity/condition cũ giữ | AutomaticRegistration, AssetRegistrationPlan, asset-bulk-registration.tsx |
| BF19 | Type/asset rồi actual work/report/asset events; room scope thật | U SQL dynamic name trong room detail; repair events chưa full chain | AssetService.Detail, RoomService.History, room issues/MaintenanceOutcome |
| BF20 | Stay/room/events/audit, machine boundary | PMS events/refresh, human actor=null; không suy delivery | PmsApiKeyAuthentication/PmsController, RoomService.Pms/RoomReadinessService, Simulator contract |

Evidence labels: SOURCE_REVIEW=đọc code; UNIT_TEST=logic/structural tests; UI_MOCK=browser/component có API mock; SQL_ROLLBACK=service mutation trong fixture transaction; SQL_COMMITTED=multi-session commits; HTTP_INTEGRATION=host/API/SQL thật; BROWSER_E2E=browser→API→SQL thật. A là SELECT, không SQL_ROLLBACK. U-SQL là backend-focused-kind-final.log lịch sử U với22 SQL PASS, source còn khớp hash. W-UNIT/UI là logs W8. **Mọi BF dưới có SOURCE_REVIEW; SQL_COMMITTED/HTTP_INTEGRATION/BROWSER_E2E đều NOT_RUN trong W.** Không dùng status dữ liệu owner làm test vừa execute.

| BF | Actual executed steps / UNIT_TEST / UI_MOCK | SQL evidence | Related AC | Final verification / exact blocker |
| --- | --- | --- | --- | --- |
| BF01 | W-UNIT overnight/scheduling boundaries; W-UI workday/cycle | A duty/assignment consistency; 0new rollback | 02, 27, 28, 58 | PARTIAL; B1 start→work→end/continuation/custody current runtime |
| BF02 | W-UNIT fixed9/math; W-UI read-only/pending/error/retry | U-SQL fixed9/noA/noassignments/tamper/stale/replay/pending/no-stock; partial approval/post pipeline4 | 01–06, 39–46, 59, 61–74, 91–92 | PARTIAL; B1 unusual holdings/receipt/use/return/end/assignment changes; B3 race |
| BF03 | W-UNIT classifier; W-UI5tabs/select-all/qty/key | U-SQL options24, maintenance6/generic17/submit denied, additional quantity/replay/branch | 07–14, 20–22, 31, 47–57, 75–77, 81, 89–93 | PARTIAL; B1 personal physical chain; B2/B3 othergroups |
| BF04 | W-UNIT routing; W-UI recipients/context/mock result | U-SQL6options/negative guards; positive integrated SKIP | 18, 78–80, 86–88 | PARTIAL; B2 actual IR create→complete/history/no-stock snapshots |
| BF05 | W-UI own selector/ROOM=document/no supervisor | U-SQL generic/inherited/bulk/issue/history denial; AssignedHk SKIP | 17, 77, 82–85, 90 | PARTIAL; B2 positive actual joins/duty/turnover→physical room chain |
| BF06 | W-UI scoped options/add/target/retry, UNIT assessment | U-SQL manager single/bulk add/replay/scope deny; keeper full/partial/reject/post1→room IN_USE/no staff; Inbox | 19, 31, 77, 85 | PARTIAL; B3 target race/current HTTP/real delivery |
| BF07 | W-UI OM branch options; same relevant rule tests | U-SQL OM single/bulk without MR_CREATE, keeper physical; source branch | 19, 31, 85 | PARTIAL; B3 complete OM session/queue/target/physical E2E |
| BF08 | W-UNIT classifier; W-UI mixed3groups/key/error | Personal/bulk replay SQL U; mixed integrated SKIP | 86–88, 90 | PARTIAL; B2/B3 mixed all-or-none rollback/fault/multi-session |
| BF09 | W-UNIT dispatch time/capacity/eligibility; W-UI work | A actual work/provenance consistency; dispatch SQL SKIP | 02, 04, 59, 65, 73, 92 | PARTIAL; B1/B3 assignment→accept/start/use/completion/slotrace |
| BF10 | W-UNIT transitions/readiness; W-UI inspection | A existing events only; no new inspection mutation | 29 | PARTIAL; B1 independent PASS/current readiness with otherblocks |
| BF11 | W-UNIT REWORK guards; W-UI relevant work regression | No new FAIL→childUSE→reinspection SQL | 29, 67, 92 | PARTIAL; B1 parent/child actual quantity/history chain |
| BF12 | W-UNIT maintenance/evidence rules; W-UI outcomes | A closed repair is owner data, not test; integrated SQL SKIP | 16, 93, 119 | PARTIAL; B1/B4 no-material report/evidence/result/current readiness |
| BF13 | W-UNIT material confirmation; W-UI work materials | U-SQL technician denied HK route only; own repair fullchain absent | 14, 15, 59, 93, 119 | PARTIAL; B1/B4 repair request→physical lifecycle→report |
| BF14 | W-UNIT transitions/access; W-UI ordinary request/config | A completed IR not dedicated delta test; stock assertion absent | 18 | PARTIAL; B2 AC18 NOT_RUN, source no-stock calls insufficient |
| BF15 | W-UNIT relevant rules; W-UI OM/keeper6cases | No new write-off SQL; A custody only | 32 | PARTIAL; B1/B3 independent actors/partial/condition/replay/race |
| BF16 | W-UI catalog/duplicate/canManage; source global gate | U-SQL SYS_ADMIN create, duplicate/invalid/inactive/immutable, OM create403, type noasset/stock | 97–102, 116, 120 | PARTIAL; B4/B5 OMupdate/deactivate and admin-only register dedicated runtime; real sessions |
| BF17 | W-UI single/manual/nonroom/optional/preview | U-SQL identity/history/no-stock/department/fallback/HK/foreign-room/stale/immutable | 23, 95–108, 113–120 | PARTIAL; B4/B5 real transport/login/browser/downstream repair |
| BF18 | W-UI filters/add/target/select-all/preview/retry | U-SQL3rooms×2/target/countFAULTY/covered/identity/replay/no-stock | 23–24, 109–118, 120 | PARTIAL; B3 code/target concurrency/mid-write fault/E2E |
| BF19 | W-UI dynamic selector/room; W-UNIT generic repair rules | U-SQL type→OMasset→room detail/no-stock; repair not run | 98, 102, 117, 119–120 | PARTIAL; B4 dynamic type→incident→repair→condition/history |
| BF20 | W-UNIT PMS auth/route; W-UI PMS events | A contract only; no external sync | 30 | PARTIAL; B5 actual host/key/Simulator/stay/checkin/out/move/replay/readiness |

B1–B5 ở W11. UNIT/UI chỉ từng rule/component, không khẳng định tất cả normal/alternative/exception đã chạy. SQL U từng phần không phải E2E W.

### W4. Authorization review

Access kiểm session/account, active roles/grants, membership/scope và command shift. HasRole không tự cấp authority; SYS_ADMIN không bypass mọi permission. Server lấy actor session và route/purpose từ policy, không tin client tự cấp capability.

| Boundary | Positive evidence | Negative evidence / giới hạn |
| --- | --- | --- |
| HK initial/PERSONAL | U-SQL noallocation/current duty/request/replay; W-UI ownworkspace | U-SQL bad role/account/branch/duty/warehouse denied, maintenance6/generic17 denied |
| HK ROOM | Source private marker+actual duty/assignment/turnover; W-UI selector | U-SQL direct/inherited/bulk/issue/other-history denied; positive current joins SKIP |
| Supervisor room | U-SQL CLEANING_ASSIGN department single/bulk/Inbox | U-SQL wrongdepartment/branch/session denied; no general ROOM_VIEW |
| OM room | U-SQL MR_VIEW branch noMR_CREATE single/bulk | No extra generic/catalog capability; source scopes remain |
| Keeper | U-SQL full/partial/reject/post/no personal credit | Self-approve/expired-session denied; HK current chain/race absent |
| Technician | SOURCE_REVIEW ownrepair+MAINTENANCE_EXECUTE; UNIT/UI | U-SQL HKform denied; dual-role exception source-only |
| SYS_ADMIN type / OM asset | U-SQL admin type, OMselect/register; A actual grants; V preserved | OMtypecreate/HKpreview403 SQL; OMupdate/deactivate and admin-only register dedicated runtime NOT_RUN |
| PMS | UNIT scheme/key/route, source fixed-time compare/key minimum | Not staff membership; external auth/state matrix NOT_RUN |

Đã review atomic/replay/scope revalidation, inactive types, immutable codes, negative item routing, precision/version, notification/history visibility. Không phải penetration test toàn attack surface. **Inbox GET ghi DeliveredAt**, không coi mọi GET là CLASS A; W không gọi live Inbox/login. SELECT grants không sửa permissions.

### W5. Database contract và integrity

A-SELECT: metadata.log, readonly-contract.log, reconciliation.log; query texts cùng tên .sql. Không xuất password/session secrets. Owner export không là restore drill hoặc clone được admit.

| Kiểm tra | Kết quả |
| --- | --- |
| Tables / FK / CHECK / triggers | 57 business (58 gồm sysdiagrams) /237 /119 /44; disabled/untrusted FK/CHECK0, disabled trigger0 |
| Markers | Schema3.0.0; Dispatch1.0.0; Cycle1.0.0; WarehouseV2=2.0-demo |
| Required columns | work_assignments.workday_assignment_id và is_cross_floor_support tồn tại, phù hợp mapping |
| Catalog/policies | 5 active categories/30 active items; 60 branch policy/lifecycle rows; lifecycle/UOM SELECT thật |
| Scope | Mỗi branch1 active warehouse/48 active rooms; room thiếu department0, policy/warehouse mismatch0, asset-room mismatch0 |
| Asset | 192 records snapshot; actual types/conditions/IDs; global asset_code unique index tồn tại |
| Warehouse/custody | 60 movements net9560; 32 batches7200; 28 reusable positions2360; query từng branch/warehouse/item trả0 mismatch |
| Staff | allocations/balances/ledger/batchbalances hiện0; negative0/mismatch0 trên tập rỗng không kiểm chứng USE/return |
| Duty/work | 23duties:5WORKING/16ENDED/2CANCELLED; 4works.0work-assignment branch mismatch, 0ACTIVE có ended_at, 0WORKING thiếu started_at |
| Index/provenance | Unique asset_code, notification recipient/key, ledger operation/source/use, stock line/warehouse/reversal tồn tại; không là concurrency PASS |
| Database files | 10 files, SHA256 không đổi so đầu W; kể cả dispatch patch owner-owned |
| Before/after full-row fingerprint | 28 bảng: counts/full-row SHA256 giữ nguyên; identity counters/sequence output không đổi. Trước 2026-12-10 10:29:34.6880396 UTC; sau 2026-12-10 10:56:51.8647810 UTC. HotelOpsCompact-before.log/after.log, 0 delta sau loại timestamp. Metadata đầu/cuối cùng tables/markers/selected column types, 0 delta (metadata-final.log) |

Reconciliation kho loại WRITTEN_OFF/LEGACY_REVIEW theo query lưu; không cộng fixed assets vào inventory. Tổng7200+2360=9560 chỉ hỗ trợ, kiểm chính theo từng item. Dữ liệu chủ yếu RECEIPT POSTED, không staff holdings; không suy zero mismatch thành mọi issue/expiry/reservation/return case đúng.

Fingerprint full-row JSON theo PK +SHA256; so counts/content/identity/sequence, không chỉ counts. Chỉ kết luận trong bảng/thời điểm đã đo, không database đóng băng trước owner activity. W không DML; không tự cleanup bất kỳ thay đổi phát sinh.

### W6. Database test safety classification

| Class | Điều kiện / quyết định W |
| --- | --- |
| A READ_ONLY | Đã SELECT metadata/markers/catalog/permissions/custody/fingerprints và EF SELECT lịch sử; không live API side-effect |
| B ROLLBACK_CONTAINED | Guard admit target, same transaction/DbContext, always rollback, no independent commit/background/external effects.Đã đọc fixture/Atomic/Dispose; 0new SQL executed vì target không đạt |
| C COMMITTED_MUTATION | Concurrent sessions, worker, HTTP/browser writes, PMS, persistent lifecycle.Không chạy; cần admitted fixture+owner decision riêng theo W12 |
| D DESTRUCTIVE_OR_SCHEMA_MUTATION | Restore/reset/seed replacement/schema/grant/patch/trigger/SchemaGate change cấm; không thực hiện |

Rollback có thể vẫn tăng identity/sequence và không đảo external effects. Atomic service ngoài fixture sẽ commit; gọi service live không tự là B. Không gọi test an toàn chỉ vì tên Rollback; không sửa guard/marker/server name. Test seed/grant chỉ thuộc fixture được admit, không thực hiện trên live.

| Fixture | Guard thực / nguyên nhân BLOCKED |
| --- | --- |
| V3 HOTELOPS_V3_TEST | V3Test numeric hoặc exact DispatchTest202612062008; Serializable+Dispose rollback. …5109 không mở được; HotelOpsCompact/SimulationTest không match |
| Integrated kit/mixed/HK ROOM | V3_KIT_TEST=V3_TEST cùng target V3 admit, current Dispatch/Cycle marker/columns; live đủschema nhưng sai target, 3 tests SKIP |
| Dispatch rollback | DataSource localhost, IntegratedSecurity; DispatchTest202612062008 hoặc CycleTest20261207; không target đúng |
| Cycle | Exact HotelOpsCompactCycleTest20261207, Cycle/Dispatch connections trùng; không provision |
| Auto/norm/task/account | WorkdayTestAuto/Norm numeric hoặc NormSql20261127; TaskSupply exact NormSql20261127; Account WorkdayTestAccount+số; clone/receipt fixture chưa có |
| Maintenance/missing/workdaycandidate | Exact V3Test20261204 hoặc DispatchTest202612062008, IntegratedSecurity theo fixture; không target |
| Shift notice | WorkdayTestAudit prefix; không clone |
| V3 races | V3Test numeric hoặc DispatchTest20261206200802; loại V3Test20261204/ordinary Dispatch…2008; commit multi-session thuộc C |
| Dispatch races | DispatchTest20261206200802 hoặc CycleTest20261207; explicit committed fixture, C |
| API workers | HotelOpsCompactApiTest +12hex; commits qua scopes/ticks, C; không start worker |

Tên ở bảng trên có prefix HotelOpsCompact; exact regex/source ở fixture-guards.txt, skip reasons ở W8. Environment gates đã scrub process-local cho full backend, không sửa shared/user configuration. available-databases.log không chứng minh clone bị xóa vĩnh viễn, không tự repair login.

### W7. Source/security findings và cross-module impact

**Confirmed defects mới trong phạm vi: P0=0, P1=0, P2=0, P3=0.** Các dòng dưới là risk/verification gaps, không đếm thành lỗi tái hiện.

| ID / mức risk | Finding / xử lý |
| --- | --- |
| W-R01/P1 | Current HK joins/LINEN/mixed/full physical lifecycle thiếu runtime; schema đủ không thay fixture; B1/B2 |
| W-R02/P1 | Concurrency code/target/post/receipt/dispatch và batch mid-write atomicity chưa execute; lock/Serializable/index không thay multi-session evidence; B3 |
| W-R03/P2 | Historical Incorrect syntax near ')' ở AdditionalMaterialOptions chưa rõ cause; W exact EF SELECT chạy3 lần thành công, IN có2 values; không kết luận emptyIN/cache hoặc sửa global EF |
| W-R04/P2 | UI/API options KitVersion/groups/nullable documentId/removal assignedRooms/roomRecipient thay đổi; external consumers chưa audit; deploy cùng version |
| W-R05/P2 | Key không bền qua reload; pooled-return history chưa actual return khác0; giữ uncertain retry/history guidance |
| W-R06/P2 | Persisted notifications/visibility có U SQL nhưng chưa SignalR delivery; Inbox GET ghi DeliveredAt, không read-only |
| W-R07/P3 | Hai SignalR annotation warnings và legacy AuthProvider frontend skip giữ nguyên, không tắt test/audit |
| W-R08/P2 | Dynamic type registration/display SQL PASS, incident→repair chain chưa verified; AC119 BLOCKED |

| Dependency ngoài manifest / DEV | Cross-module review / giới hạn |
| --- | --- |
| BE1 Workday/Dispatch/Cycle | Floor/duty/turnover provenance, original WorkDate, three-shift cycle, continuation giữ; InitialKit bỏA/assignment.HK ROOM cần current columns; UNIT/UI không thay SQL |
| BE1 Inspection/REWORK/readiness | Independent inspector/findings/childsubmitted/otherblocks/stay occupancy giữ; fullchain chưa chạy |
| BE2 Warehouse/StaffSupply/Reusable | Approved remainder, batch available, actual receipt, reserved/writeoff/manualreturn giữ.Personal ISSUE reversal bị USE_STAFF_RETURN_CONFIRMATION chặn, không flag nhầm pipeline thiếu reversal filter |
| BE2 Asset/Incident/Maintenance | Global type vs branch asset, actual IDs/execution photos/material confirmation/handoff; U dynamicdisplay SQL, downstream thiếu |
| Shared Auth/Notification/Audit | Access/Atomic cùng transaction/session actor/scoped visibility/local dedupe; không implicitadmin; runtime negatives riêng ở W4 |
| API/frontend | Same-version DTO, terminal error cleanup/abort/stale response/uncertain retry; W mock regression, external transport chưa test |
| PMS/Simulator | API-key/stay/version/replay/readiness/systemaudit; UNIT/UI only, external E2E chưa chạy |
| Deployment | Đọc docker-compose IMAGE_TAG/secrets/volumes/worker/autoend settings, không resolve/in secrets hoặc host/deploy; autoend/background effects không tự thuộc B |

Không checkout các nhánh DEV khác; không chứng nhận mọi nhánh tương thích. Không xác nhận breaking defect mới trong source đã đọc. Không sửa accounting/WorkService/mappings/generated entities/common infrastructure để làm xanh tests.

### W8. Executed test evidence

Các kết quả dưới đây là lượt W trên source hiện tại; không sửa source/test giữa các suite. Full frontend chạy xong mới chạy focused và Compact để không chạy chồng browser suites. Evidence ở %TEMP%/hotelops-final-audit/; exit files lưu mã thoát thực.

| Kiểm chứng | Actual result | Evidence / phương pháp |
| --- | --- | --- |
| Restore | PASS | restore.log/restore.exit=0 |
| Backend build | PASS, 0 warnings/0 errors | build.log/build.exit=0; dotnet build HotelOps.slnx |
| Backend full | 588 total:432 PASS, 156 SKIP, 0 FAIL | backend-full.log/exit=0; solution API+Compact.Tests, SQL environment gates không bật |
| SQL rollback mới | 0 executed; BLOCKED_EXISTING_FIXTURE_GUARD | Clone …5109 không mở được; available-databases.log, fixture-guards.txt; không chuyển sang HotelOpsCompact |
| SQL historical source applicability | 49 source/test hashes khớp U, 0 mismatch | historical-source-check.txt, source-final-hashes.json của U; 22 SQL PASS lịch sử U không cộng vào432W |
| Current read-only | PASS trong query scope W5 | metadata/readonly-contract/reconciliation logs; SELECT không HTTP hoặc service mutation |
| Historical EF SELECT diagnostic | PASS3 lần read-only, không tái hiện lỗi | historical-ef-select.sql/log, exact SQL trích T; không service rerun hoặc root-cause fix |
| Frontend build | PASS, 2 SignalR PURE annotation warnings có sẵn | frontend-build.log/exit=0; không tắt warning/dependency change |
| Full frontend | 3885 total:3884 PASS, 1 SKIP, 0 FAIL; 1263.6 giây | frontend-full.log/exit=0; khởi động sau source hiện tại |
| Focused browser | 29 PASS, 0 SKIP, 0 FAIL | frontend-focused.log/exit=0; 20post-integration+9assets, UI_MOCK |
| Compact CI | 83 PASS, 0 SKIP, 0 FAIL; 113.2 giây | compact.log/compact.exit; UI_MOCK/contract regressions, không E2E SQL |
| A–V/source/database/manifest/diff | PASS:A–V byte-identical, 49 source/test không đổi, 10database hashes không đổi, manifest50, indexempty, diffcheck | validation-final.json, database/source baseline hashes, git diff --check |
| HTTP login/mutation, BROWSER_E2E, PMS, workers, Docker | NOT_RUN | CLASS C chưa thực thi; không host live, không lấy mock thành E2E |

Các nhóm UNIT_TEST thực tế dưới đây trích backend-full.log để truy vết W3; đây là subset của 432 PASS, không tổng cộng thêm hoặc full lifecycle SQL:

| Test class (HotelOps.Compact.Tests) | PASS | BF / scope |
| --- | ---: | --- |
| PersonalKitPolicyTests | 28 | BF02/03/08: formula, warehouse resolution, catalog/lifecycle routing |
| HousekeepingDispatchEvaluatorTests | 24 | BF09: eligibility/capacity/time rules |
| HousekeepingOvernightRuntimeTests | 14 | BF01/09: date/duty/overnight boundary |
| HousekeepingSchedulingTests | 15 | BF01/09: scheduling rules |
| HousekeepingShiftClosureTests | 7 | BF01: closure logic, không mutation end-to-end |
| CleaningContinuationPolicyTests | 16 | BF01/09: continuation guards |
| CleaningPhotoValidationTests | 10 | BF09: evidence validation |
| ShiftCommandPolicyTests / ShiftExpiryTests | 21 /20 | BF01 và mutation command restrictions |
| MaintenanceWorkflowPolicyTests | 16 | BF12/13: handover/acceptance/evidence/photo-set/retry rules |
| SupplyLifecycleGuardTests / SupplyMathTests | 14 /8 | BF02/03/13/15: lifecycle/quantity guards |
| ReusableShelfLifeTests / MissingDirtyProvenanceTests | 8 /6 | BF02/03/15: reusable condition/provenance rules |
| RoomSupplyAssessmentTests | 3 | BF05–07: actual observation/null and no assessment write route |
| NotificationTextTests / TransferNotificationVisibilityTests | 3 /13 | Thông báo/visibility logic, không delivery network |
| PmsIntegrationAccessTests | 9 | BF20: auth/scheme/route/key rules, không external Simulator |

Frontend skip thực: NOT_RUN_AUTHORIZATION_REQUIRED: target provider positive admission needs mounted browser effects. Test AuthProvider legacy cần mounted revalidation; không phải approval đang chờ, không đổi SKIP thành PASS. Build warnings là hai annotation ở @microsoft/signalr/dist/esm/Utils.js; không compile error.

Lệnh suite đã chạy từ root (frontend commands chạy trong frontend); fixture gates được bỏ chỉ trong process kiểm thử, không thay shared config:

~~~powershell
dotnet restore HotelOps.slnx
dotnet build HotelOps.slnx --no-restore
dotnet test HotelOps.slnx --no-build --no-restore --logger 'console;verbosity=normal'
npm.cmd run build
npm.cmd test
node --test tests/compact-post-integration.test.mjs tests/compact-assets-registration.test.mjs
npm.cmd run test:compact:ci
git diff --check
~~~

Không có bài SQL B/C được “chạy thử cho fail guard”. Guard được đọc trước; full suite tự SKIP khi thiếu env. Historical failed SQL log S vẫn giữ: PersonalMaterialsOutstandingDoesNotDoubleCountPartialApprovalAndPostedIssue lỗi Incorrect syntax near ')' khi AdditionalMaterialOptions. Exact EF query T có classification IN('CONSUMABLE','REUSABLE'); W chạy SELECT3 lần trên current DB thành công. **NOT_REPRODUCED_ROOT_CAUSE_UNCONFIRMED**, không suy emptyIN/cache/race là nguyên nhân. Connection đến clone lịch sử thất bại là infrastructure evidence, không regression nghiệp vụ. Lệnh ghi draft W ban đầu vượt giới hạn CreateProcess Windows206 trước khi tạo file; chuyển ghi temp từng phần, không source/data mutation. Một wrapper validation redirect stderr trả exit1 dù script in kết quả PASS; log giữ các cảnh báo Git LF→CRLF. Đã capture Git stderr riêng và chạy lại với explicit process exit0; không lấy exit1 làm lượt validation thành công. Không có auto-review rejection tồn đọng. Không xóa log lỗi lịch sử.

**156 backend SKIP: exact test names và reasons** dưới đây lấy trực tiếp backend-full.log qua backend-skips.json, không suy từ counters. Các tên có prefix HotelOps.Compact.Tests. Group reason là nguyên văn runtime. Không gọi92V3 skips đã pass vì U chỉ chạy subset22 SQL; 3integrated vẫn chưa chạy. Legacy fixtures có kỳ vọng lịch sử cần review theo V3 manual rules trước khi enable, không chạy mù hoặc sửa quyền để xanh.

| Runtime reason | SKIP count |
| --- | ---: |
| Requires an isolated HotelOpsCompactWorkdayTestAccount database. | 1 |
| Run Test-Backend.ps1 -MaintenanceLead against an isolated API fixture. | 1 |
| Requires isolated HotelOpsCompactV3Test database; never production. | 92 |
| Run Test-Worker.ps1 against an isolated API fixture database. | 1 |
| Requires an isolated TaskSupplies clone with the owner-approved receipt fixture. | 5 |
| Requires a backed-up, isolated audit clone via HOTELOPS_SHIFT_NOTICE_TEST. | 1 |
| Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone. | 7 |
| Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. | 15 |
| Requires the authorized FinalDB-derived dispatch rollback clone. | 21 |
| Requires the dedicated dispatch concurrency clone; uniquely tagged fixtures are committed. | 2 |
| Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency. | 7 |
| Requires an explicitly isolated V3 + Dispatch + Cycle baseline; set both test connections to that fixture. No schema provisioning. | 3 |

<details>
<summary>1 tests — Requires an isolated HotelOpsCompactWorkdayTestAccount database.</summary>

~~~text
HotelOps.Compact.Tests.AccountManagementTests.ManagementAndResetPreserveSecurityAndRollbackOnEmailFailure
~~~

</details>

<details>
<summary>1 tests — Run Test-Backend.ps1 -MaintenanceLead against an isolated API fixture.</summary>

~~~text
HotelOps.Compact.Tests.MaintenanceWorkerTests.LeadPlanCreatesOneMaintenanceOccurrenceAcrossRepeatedTicks
~~~

</details>

<details>
<summary>92 tests — Requires isolated HotelOpsCompactV3Test database; never production.</summary>

~~~text
HotelOps.Compact.Tests.InternalRequestConfigurationDatabaseTests.ConfigurationPersistsRoutingAndRejectsWrongDepartmentOrMissingDescription
HotelOps.Compact.Tests.MaintenanceExecutionDatabaseTests.RealPhotosGateBothOutcomesAndFailureRoutesThroughLeadToManager
HotelOps.Compact.Tests.MaintenanceExecutionDatabaseTests.ShiftEligibilityIdleOrderAndSupervisorHandoverAreEnforcedInSql
HotelOps.Compact.Tests.MissingAssetClosureTests.PassedAssetInspectionRetainsExplicitSafetyHold
HotelOps.Compact.Tests.MissingAssetClosureTests.PurchaseRejectionDeliveryReinspectionAndClosureUseActualRegisteredAssets
HotelOps.Compact.Tests.MissingItemsDatabaseTests.PendingReportProtectsDirtyAndConfirmedCorrectionLeavesCleanAndOtherTaskUntouched
HotelOps.Compact.Tests.MissingItemsDatabaseTests.WholeDirtyHandoverPreservesSourceButPartialTransferMakesRemainderUnreportable
HotelOps.Compact.Tests.Note2511DatabaseTests.ReceiptPostsOnceRejectsStaleVersionAndRollsBackFixture
HotelOps.Compact.Tests.Note2511DatabaseTests.SixOperationalRolesRequireActualCurrentBranchAttendance
HotelOps.Compact.Tests.Note2511MaintenanceDatabaseTests.FailedRepairStaysReadableAndManagerReplacementRequestsRoomInspection
HotelOps.Compact.Tests.Note2511MaintenanceDatabaseTests.MaintenanceHandoverBlocksAcceptanceAndAssignmentRechecksCurrentShift
HotelOps.Compact.Tests.Note2511MaintenanceDatabaseTests.SuccessfulRepairQueuesHousekeepingInspectionWithoutReleasingRoom
HotelOps.Compact.Tests.Note2511TransferDatabaseTests.SourceManagerApprovesAndPartialReceiptKeepsShortageInTransit
HotelOps.Compact.Tests.SupervisorHandoverDatabaseTests.PendingSupervisorRequestBlocksAcceptanceStartAndLegacyHandoverWithoutConsumption
HotelOps.Compact.Tests.V3IntegrationTests.ActualReceivedUseDeductsHoldingOnceWithoutWarehouseMovement
HotelOps.Compact.Tests.V3IntegrationTests.AssetAutomaticBulkAddTargetCountsFaultyAndAboveTarget
HotelOps.Compact.Tests.V3IntegrationTests.AssetAutomaticDepartmentsManualNameAndNonRoomLocation
HotelOps.Compact.Tests.V3IntegrationTests.AssetAutomaticHistoryStalePreviewAndImmutableCode
HotelOps.Compact.Tests.V3IntegrationTests.AssetAutomaticRejectsInvalidCrossBranchAndUnauthorizedBeforeMutation
HotelOps.Compact.Tests.V3IntegrationTests.AssetAutomaticSinglePreviewIdentityHistoryAndNoInventoryChanges
HotelOps.Compact.Tests.V3IntegrationTests.AssetTypesDuplicateNormalizedInvalidImmutableAndInactive
HotelOps.Compact.Tests.V3IntegrationTests.AssetTypesGlobalAuthorityDynamicTypeAndRegistrationNoInventory
HotelOps.Compact.Tests.V3IntegrationTests.BaselinePreservesFiveActiveCategoriesThirtyItemsAndSeparateAssets
HotelOps.Compact.Tests.V3IntegrationTests.BulkAssetRegistrationPreservesIdentitiesAndCreatesNoStock
HotelOps.Compact.Tests.V3IntegrationTests.BulkMultipleRoomsPartialDeliveryRetryAndRemainingIssuePreserveExactQuantities
HotelOps.Compact.Tests.V3IntegrationTests.BulkRoomTargetRequestsReuseDocumentsAndRetryWithoutMovement
HotelOps.Compact.Tests.V3IntegrationTests.CleaningMaterialAcceptanceWithNoConfiguredNormDoesNotCreateInitialAllocation
HotelOps.Compact.Tests.V3IntegrationTests.CrossBranchRoomAllocationRejected
HotelOps.Compact.Tests.V3IntegrationTests.DamagedPartialReturnKeepsReadyWarehouseQuantityUnchanged
HotelOps.Compact.Tests.V3IntegrationTests.DifferentEmployeeCannotReceiveOrUseAnotherEmployeesMaterials
HotelOps.Compact.Tests.V3IntegrationTests.DirectIssueAgainstPendingRequestCannotPostOrMoveStock
HotelOps.Compact.Tests.V3IntegrationTests.DirectIssueOverApprovedQuantityIsRejectedByDatabaseWithoutStockDelta
HotelOps.Compact.Tests.V3IntegrationTests.DirectIssueSplitLinesCannotExceedApprovalInAggregate
HotelOps.Compact.Tests.V3IntegrationTests.DirectIssueWithoutSourceCannotPostOrMoveStock
HotelOps.Compact.Tests.V3IntegrationTests.DirectWarehouseToRoomReusableMoveRequiresApprovedRequest
HotelOps.Compact.Tests.V3IntegrationTests.EmployeeCannotApproveAndStorekeeperCanRejectWithoutStockMovement
HotelOps.Compact.Tests.V3IntegrationTests.ExecutionCleaningActualMaterialsPhotoAndIndependentInspection
HotelOps.Compact.Tests.V3IntegrationTests.ExecutionMaintenanceReceivedMaterialsUsedOnceAndRemainderReturned
HotelOps.Compact.Tests.V3IntegrationTests.ExecutionMaintenanceWithoutMaterialsRequiresPhotoAndMovesNoStock
HotelOps.Compact.Tests.V3IntegrationTests.ExpiredHeldBatchCannotBeConsumedAndPartialReturnRemainsExpired
HotelOps.Compact.Tests.V3IntegrationTests.ExpiredWarehouseBatchesCannotBeIssuedDespitePositivePhysicalStock
HotelOps.Compact.Tests.V3IntegrationTests.FullApprovalRejectsOverIssueAndEmployeeCannotPost
HotelOps.Compact.Tests.V3IntegrationTests.GeneralRoomIssueBatchUsesExistingIncidentWorkflowWithoutObjectOrStock
HotelOps.Compact.Tests.V3IntegrationTests.IssueCannotExceedWarehouseStock
HotelOps.Compact.Tests.V3IntegrationTests.LegacyNoAuditConsumptionUsesExistingInactiveSnapshotAndRejectsMissingUse
HotelOps.Compact.Tests.V3IntegrationTests.MaintenanceFailedIndependentInspectionReopensActualRepairAndAcceptsAdditionalUse
HotelOps.Compact.Tests.V3IntegrationTests.ManualPartialReceiptCreditsOnlyAcceptedBatchesAndRetryDoesNotMoveStock
HotelOps.Compact.Tests.V3IntegrationTests.ManualPartialReturnRequiresStorekeeperAndPreservesRemainingHoldings
HotelOps.Compact.Tests.V3IntegrationTests.ManualReusableReceiptKeepsOutstandingInTransit
HotelOps.Compact.Tests.V3IntegrationTests.OutOfShiftStorekeeperCannotConfirmManualReturn
HotelOps.Compact.Tests.V3IntegrationTests.PartialReturnAcrossTwoActualReceiptBatchesPreservesOriginAndLedger
HotelOps.Compact.Tests.V3IntegrationTests.PartialReusableReturnRequiresPhysicalStorekeeperConfirmationAndKeepsDirtySeparate
HotelOps.Compact.Tests.V3IntegrationTests.PersonalKitFixedNineTargetsWithoutNormsOrAssignmentsValidateAndReplay
HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsGenericDocumentCannotBypassLifecycleRouting
HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsOutstandingDoesNotDoubleCountPartialApprovalAndPostedIssue
HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsRejectForeignWarehouseAndFractionalReusableAndPreserveCatalog
HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsRejectRoleBranchAndInactiveAccountWithoutRelaxingAccess
HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsRequireCurrentDutyAndRejectRoomDestinationForOrdinaryStaff
HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsRoutingRejectsMaintenanceAndInvalidCoordinationWithoutDocuments
HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsZeroHoldingsCanRequestAdditionalAndRetryWithoutIssuance
HotelOps.Compact.Tests.V3IntegrationTests.QuarantinedHeldBatchCannotBeUsedForCleaning
HotelOps.Compact.Tests.V3IntegrationTests.ReceiptDraftDoesNotMoveStockUntilStorekeeperPosts
HotelOps.Compact.Tests.V3IntegrationTests.RequestPartialApprovalAndPhysicalRoomIssueAreSeparateAndIdempotent
HotelOps.Compact.Tests.V3IntegrationTests.ReusableCustodyAppearsOnceAcrossTwoManuallyReceivedShiftAllocations
HotelOps.Compact.Tests.V3IntegrationTests.ReusableReplacementRequiresApprovalAndPhysicalIssueBeforeRecoveryAndInspection
HotelOps.Compact.Tests.V3IntegrationTests.ReworkActualUseIsSeparateFromParentAndRetrySafe
HotelOps.Compact.Tests.V3IntegrationTests.RoomHistoryReadsActualFixedAssetsAndReusablePositions
HotelOps.Compact.Tests.V3IntegrationTests.RoomReportsUseActualAssetsWithoutSupplyConfigurationAndReusableRoomPositions
HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyCatalogSqlDiagnosticAndRepeatedOptions
HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyHkCannotGenericBulkInheritApproveOrIssueAndOnlyReadsOwn
HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyKeeperCannotSelfApproveAndExpiredSessionCannotUseCapability
HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyKeeperFullPartialRejectPhysicalRoomAndHistory
HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyManagersCreateSingleAndMultipleWithoutGeneralGrants
HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplySupervisorScopeAndGenericLinesAreRevalidated
HotelOps.Compact.Tests.V3IntegrationTests.ShiftFilterHandoverUsesDocumentBranchDespiteCrossBranchWorkIdCollision
HotelOps.Compact.Tests.V3IntegrationTests.ShiftFilterReturnUsesRequestedAuditBranchDespiteCrossBranchWorkIdCollision
HotelOps.Compact.Tests.V3IntegrationTests.StartedCleaningCanConfirmZeroUseAfterShiftButCannotRequestNewMaterials
HotelOps.Compact.Tests.V3IntegrationTests.StartedReworkCanRecordActualUseAfterShiftAndBeIndependentlyInspected
HotelOps.Compact.Tests.V3IntegrationTests.TargetQuantityRecheckedAtPostingAfterAnotherRoomDelivery
HotelOps.Compact.Tests.V3IntegrationTests.V3ActualConsumptionHistorySurvivesRoomCapacityChangeAndRemainsReadOnly
HotelOps.Compact.Tests.V3IntegrationTests.V3ManualReusableReturnsSegregateConditionsReservePendingDisposalAndKeepNewReceipts
HotelOps.Compact.Tests.V3IntegrationTests.V3MissingBatchUsesActualIssuedRoomCustodyAndIndependentVerification
HotelOps.Compact.Tests.V3IntegrationTests.V3PreviouslyStartedCleaningUsesActualCurrentHoldingsAndPreservesOtherWorkHistory
HotelOps.Compact.Tests.V3IntegrationTests.WorkdayStartsWithoutAllocationAndRepeatedSynchronizationNeverMovesStock
HotelOps.Compact.Tests.V3IntegrationTests.WriteOffBranchOmApprovesWithoutConfigurationPermissionOrStockMovement
HotelOps.Compact.Tests.V3IntegrationTests.WriteOffDecisionRejectsOtherRolesAndOtherBranchOm
HotelOps.Compact.Tests.V3IntegrationTests.WriteOffDecisionRequiresActiveSessionRoleMembershipAccountAndBranch
HotelOps.Compact.Tests.V3IntegrationTests.WriteOffHistoricalDecisionMovementCannotBePostedAgain
HotelOps.Compact.Tests.V3IntegrationTests.WriteOffOmApprovalReservesQuantityAndOnlyKeeperPhysicallyPostsOnce
HotelOps.Compact.Tests.V3IntegrationTests.WriteOffOmCannotApproveOwnProposal
HotelOps.Compact.Tests.V3IntegrationTests.WriteOffOmRejectionReleasesReservationAndCannotBePhysicallyPosted
HotelOps.Compact.Tests.WorkdayCandidateTests.RecoveredMaintenanceStaffCanJoinRemainingShiftWithoutBackdatingTheirRoles
~~~

</details>

<details>
<summary>1 tests — Run Test-Worker.ps1 against an isolated API fixture database.</summary>

~~~text
HotelOps.Compact.Tests.WorkerIntegrationTests.RecurrenceAndLowStockAreCommittedOnceAcrossRepeatedTicks
~~~

</details>

<details>
<summary>5 tests — Requires an isolated TaskSupplies clone with the owner-approved receipt fixture.</summary>

~~~text
HotelOps.Compact.Tests.HistoricalRoomAssessmentDatabaseTests.HistoricalConsumptionWithoutAuditUsesOriginalNormAfterLiveConfigurationChanges
HotelOps.Compact.Tests.MissingItemsWorkflowDatabaseTests.ActualServicesPlaceOnceBatchAtomicallyVerifyAndRouteMissingAssets
HotelOps.Compact.Tests.Note2511DatabaseTests.ConsumableRefillRejectsPartialIssueAndRecordsFullIssueOnce
HotelOps.Compact.Tests.ReplenishmentReceiptDatabaseTests.ApprovedMixedReplenishmentReceivesOnceWithoutClassifyingAssetsAsConsumables
HotelOps.Compact.Tests.TaskSupplyDatabaseTests.AcceptanceConsumesFullNormOnceAndCompletionAfterShiftDoesNotChargeAgain
~~~

</details>

<details>
<summary>1 tests — Requires a backed-up, isolated audit clone via HOTELOPS_SHIFT_NOTICE_TEST.</summary>

~~~text
HotelOps.Compact.Tests.ShiftAccessNoticeDatabaseTests.OldShiftAndPendingReturnAreExplainedWithoutChangingCommandAuthorization
~~~

</details>

<details>
<summary>7 tests — Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone.</summary>

~~~text
HotelOps.Compact.Tests.AcceptedRecoveryDatabaseTests.RecoveryIsAtomicPreservesHistoryAndReturnsOnlyUnusedCurrentCustody
HotelOps.Compact.Tests.AutomaticReturnDatabaseTests.EndedShiftReturnsCanonicalRemainderAndRetryPostsNothing
HotelOps.Compact.Tests.AutomaticReusableReturnDatabaseTests.ReturnsCleanDirtyDamagedAndPendingApprovalWithoutSweepingNewerCustody
HotelOps.Compact.Tests.AutomaticShiftDatabaseTests.InitialKitShortageIssuesNothingAndKeepsSnapshotForRefill
HotelOps.Compact.Tests.AutomaticShiftDatabaseTests.ScheduledStaffWaitForOldCustodyBeforeNewShiftAndOperateWithoutCheckIn
HotelOps.Compact.Tests.AutomaticShiftDatabaseTests.StaleInitialKitUnitDoesNotAbortShiftSynchronizationOrIssuePartialStock
HotelOps.Compact.Tests.LegacyCleaningShiftDatabaseTests.CurrentShiftConsumesFullNormForPreviouslyStartedCleaningAndPreservesHistory
~~~

</details>

<details>
<summary>15 tests — Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone.</summary>

~~~text
HotelOps.Compact.Tests.CycleDatabaseTests.CancelledOvernightDutyDoesNotBlockNextMorningAndCannotBeReactivatedOverIt
HotelOps.Compact.Tests.CycleDatabaseTests.CapacityFailureOnLaterShiftLeavesWholeCycleUnchanged
HotelOps.Compact.Tests.CycleDatabaseTests.ChangedSnapshotAndStaffPermissionCannotReplaceCycle
HotelOps.Compact.Tests.CycleDatabaseTests.ExpiredInactiveTemplateStillAllowsExplicitAttendanceClosure
HotelOps.Compact.Tests.CycleDatabaseTests.FutureOrCurrentHistoricalAssignmentBlocksRetirementAtomically
HotelOps.Compact.Tests.CycleDatabaseTests.HousekeepingFifthNineHourDutyStillRequiresWeeklyAcknowledgement
HotelOps.Compact.Tests.CycleDatabaseTests.HousekeepingSupervisorRetainsDailyWarning
HotelOps.Compact.Tests.CycleDatabaseTests.InvalidHandoverOrCountCannotPartiallyChangeConfiguration
HotelOps.Compact.Tests.CycleDatabaseTests.NineHourHousekeepingDutyNeedsNoDailyAcknowledgementAndCountsStartDay
HotelOps.Compact.Tests.CycleDatabaseTests.OvernightCollisionIsExcludedByCandidatesAndRejectedByAssignInBothDirections
HotelOps.Compact.Tests.CycleDatabaseTests.PreviousDayDutyAt0030CanExecuteAndDispatchAndStopsAtOne
HotelOps.Compact.Tests.CycleDatabaseTests.ReplacementIsCompleteIdempotentAndPreservesAllFiveHistoricalAssignments
HotelOps.Compact.Tests.CycleDatabaseTests.SqlTriggerRejectsOvernightCollisionInBothDirections
HotelOps.Compact.Tests.CycleTimezoneDatabaseTests.SqlGuardResolvesSupportedNamesAndStillDetectsOvernightConflicts
HotelOps.Compact.Tests.HousekeepingRosterDatabaseTests.PersonnelRosterRetainsPreviousDateForOvernightDuty
~~~

</details>

<details>
<summary>21 tests — Requires the authorized FinalDB-derived dispatch rollback clone.</summary>

~~~text
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.AcceptedNextWorkBlocksThirdButForecastStillProjectsSequentialQueue
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.AssistanceRequiresForecastOverloadAndPersistsOriginalDuty
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.DispatchPersistsScheduleAndShiftProvenanceAndRejectsDuplicateTurnover
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.FutureShiftDoesNotDispatchUntilStartedAndSameEmployeeCannotOverlap
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.OverdueWorkBlocksNewAssignmentWithoutMovingItsDeadline
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.PendingInspectionDoesNotConsumeCleaningSlotAndHistoricalDeadlineIsUnchanged
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.ReassignmentAndCancellationReleaseSlotsUsingPersistedAssignments
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.RevokedRoleExpiredMembershipAndInactiveAccountAreExcludedFromSqlCandidates
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.SixtyMinuteOverlapBlocksCrossFloorSupportEvenWhenPairIsOverloaded
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.SqlSnapshotAt0020UsesCurrentFinish0030AndOvernightCutoff0050
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.WorkdayRequiresCanonicalBranchFloorPairBeforeSavingDuty
HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.WrongFloorAndForeignRoomAreRejectedAndPersonalBoardContainsOnlyOwnPairAndStaff
HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.LegacyPersonalWorkKeepsIdsWithoutInventingFloorProvenance
HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.OvertimeSupportWorkKeepsOriginalDutyPairRatherThanSupportedRoomFloor
HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.PersonalBoardKeepsOvertimeCurrentAndAcceptedNextWithOnlyRecordedFloorScope
HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.ReassignmentForecastUsesSelectedDurationAndCountsTargetExactlyOnce
HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.ReassignmentRetainsQueueArrivalAndDoesNotRequeueOtherAssignments
HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.ReassignmentSupportIsRejectedDuringOverlapOnReadAndWrite
HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.StaleSupportReassignmentIsRejectedAfterOriginalPairBecomesAvailable
HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.SupportReassignmentUsesHypotheticalTargetAndPersistsNewProvenance
HotelOps.Compact.Tests.HousekeepingRetiredTemplateRuntimeTests.RetiredExpiredDutyAllowsExistingWorkToPauseAndResumeButNeverNewDispatch
~~~

</details>

<details>
<summary>2 tests — Requires the dedicated dispatch concurrency clone; uniquely tagged fixtures are committed.</summary>

~~~text
HotelOps.Compact.Tests.HousekeepingDispatchConcurrencyTests.SimultaneousAssignmentsCannotSpendSameStaffNextSlotAndRemainingTimeTwice
HotelOps.Compact.Tests.HousekeepingDispatchConcurrencyTests.SimultaneousSupervisorsCannotAssignSameRoomTurnoverTwice
~~~

</details>

<details>
<summary>7 tests — Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency.</summary>

~~~text
HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentApprovedIssuesCannotOversellWarehouse
HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentDistinctIssuesCannotSpendSameApprovedQuantityTwice
HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentDuplicateIssuePostsCannotExceedApprovedQuantity
HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentDuplicateReceiptPostsCreditWarehouseExactlyOnce
HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentEmployeeReceiptWithSameKeyCreditsHoldingExactlyOnce
HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentRoomTargetPhysicalIssuesCannotExceedTarget
HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentRoomTargetRequestsCreateOnlyOnePendingAllocation
~~~

</details>

<details>
<summary>3 tests — Requires an explicitly isolated V3 + Dispatch + Cycle baseline; set both test connections to that fixture. No schema provisioning.</summary>

~~~text
HotelOps.Compact.Tests.V3IntegrationTests.PersonalKitAuthoritativePreviewRejectsTamperingAndReplaysWithoutStock
HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsMixedCoordinationPreservesInventoryAndReplaysAllGroups
HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyAssignedHkCreatesSeparateRoomDocumentDirectKeeperAndReplays
~~~

</details>


### W9. Verified defect corrections và AC23 reassessment

**Production defects fixed=0; production/test files changed trong W=0.** Chưa có defect tái hiện đủ bằng chứng để sửa; không thêm behavior, grant hoặc refactor chỉ để tăng PASS. W sửa một thiếu sót đánh giá evidence: AC23 no-stock đã được U thực thi nhưng matrix kế thừa T vẫn BLOCKED.

Các test thực sự PASS trong %TEMP%/hotelops-assets/backend-focused-kind-final.log:

- AssetAutomaticSinglePreviewIdentityHistoryAndNoInventoryChanges: preview không write; register tạo asset/event/audit thật; replay/payload conflict; stock snapshot không đổi; original assets đối chiếu full JSON.
- AssetAutomaticBulkAddTargetCountsFaultyAndAboveTarget: add3 phòng×2, target/countFAULTY, covered; full inventory snapshots trước/sau không đổi.
- AssetTypesGlobalAuthorityDynamicTypeAndRegistrationNoInventory: OMcreate403; SYS_ADMIN thật tạo type, không asset/stock; OM đăng ký theo IDtype mới, room detail hiện type; inventory snapshots không đổi.

AssetInventorySnapshot tại tests/HotelOps.Compact.Tests/V3AssetRegistrationTests.cs đọc toàn rows của inventory_items, inventory_documents, stock_movements, stock_batches, stock_batch_entries, staff_supply_allocations, staff_supply_balances, staff_supply_ledger, staff_batch_balances, reusable_positions, reusable_movements và ITEM_CATEGORY. Không chỉ row count. Đây là SQL_ROLLBACK U, source49/49 còn khớp, đủ AC23/AC120 trong phạm vi service SQL; không chứng minh full HTTP/concurrency/maintenance. Vẫn giữ AC115/AC119 BLOCKED.

### W10. Final acceptance matrix AC01–AC120

**120=90 PASS+29 BLOCKED+1NOT_RUN, 0 FAIL.** T7 là nền AC01–94, U10 là nền95–120, V sửa actor AC98/AC100; W chỉ nâng AC23. Các PASS giữ phương pháp lịch sử được nêu trong evidence; W full UNIT/UI regression không tự biến thành SQL mới hoặc E2E. Bảng BF ở W3 phân biệt method cho từng workflow. SOURCE_REVIEW và A-SELECT hỗ trợ kiểm tra an toàn/current contract, không đủ thay runtime còn thiếu.

| AC | Requirement hiện hành | BF | Status | Evidence / exact remaining limitation |
| --- | --- | --- | --- | --- |
| AC01 | Initial fixed9 zero holdings | BF02 | PASS | T/S historical evidence: SQL: preview/tamper/replay/pending với 9 targets và 0 assignments; không phải full lifecycle. |
| AC02 | Start không issue | BF01, BF02, BF09 | BLOCKED | B1:Chưa current SQL start→work; assert không stock/initial khi start.BF01/02/09. |
| AC03 | Request không stock | BF02 | PASS | T/S historical evidence: SQL initial/additional no stock hoặc allocation mới; SQL |
| AC04 | Keeper approve/post integrated | BF02, BF09 | BLOCKED | B1/B3:Partial approve/post service SQL U PASS; thiếu full integrated request→issue chain và concurrency. |
| AC05 | Employee receipt | BF02 | BLOCKED | B1:Actual employee receipt trên current contract, chỉ nhận đúng issued/owner/batch; không SQL mới. |
| AC06 | Partial/no double stock | BF02 | BLOCKED | B1/B3:Partial receipt/transit/no double stock delta và samekey multi-session chưa current SQL. |
| AC07 | Additional V3 | BF03 | PASS | T/S historical evidence: 5 SQL tests + browser additional; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC08 | Eligible 403 sửa đúng | BF03 | PASS | T/S historical evidence: Zero-holdings SQL options, không allocation prerequisite; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC09 | Unauthorized 403 | BF03 | PASS | T/S historical evidence: Role/branch/account/duty SQL tests; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC10 | Không loop | BF03 | PASS | T/S historical evidence: 400/403, 20 events + focus; một read trước retry; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC11 | Loading/error Việt | BF03 | PASS | T/S historical evidence: Focused browser; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC12 | Own workspace | BF03 | PASS | T/S historical evidence: Browser holdings/handovers/history; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC13 | Other-user holdings deny | BF03 | PASS | T/S historical evidence: SQL Supplies.List other user 403; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC14 | Technician không HK form | BF03, BF13 | PASS | T/S historical evidence: UI no fetch + service 403; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC15 | Maintenance có vật tư | BF13 | BLOCKED | B1/B4:Assigned repair request→issue→actual receipt/use/return→report toàn chuỗi chưa chạy. |
| AC16 | Maintenance không vật tư | BF12 | BLOCKED | B1/B4:No-material repair execution/evidence/result/readiness SQL chain chưa chạy. |
| AC17 | Personal/room tách | BF05 | PASS | T/S historical evidence: SQL personal/no ReceivingRoom + room deny; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC18 | Ordinary request no stock | BF04, BF14 | NOT_RUN | B2:Ordinary IR create→submit→process→complete trước/sau inventory documents/movements/holdings chưa execute.W chỉ SELECT existing COMPLETED record và source review, không PASS. |
| AC19 | Supervisor/OM tạo room request và thủ kho physical issue | BF06, BF07 | PASS | T/S historical evidence: SQL: cả hai vai trò tạo single/multiple add không MR_CREATE; keeper full/partial/reject; post một phần tăng room IN_USE, không staff balance; UI scoped options không ROOM_VIEW. Target guard giữ source/Compact, chưa race target SQL. |
| AC20 | Năm nhóm đúng | BF03 | PASS | T/S historical evidence: SELECT 5/30 + SQL options/category + Stock browser; SELECT/HASH/SQL |
| AC21 | Catalog unchanged | BF03 | PASS | T/S historical evidence: Read-only SELECT và task scope; SELECT/HASH/SQL |
| AC22 | Stock filters/paging | BF03 | PASS | T/S historical evidence: 60-row browser regression; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC23 | Đăng ký tài sản không đổi inventory/stock | BF17, BF18 | PASS | SQL_ROLLBACK U: single, bulk, dynamic-type tests so full rows11 tables+ITEM_CATEGORY; source49/49khớp.W tái đánh giá evidence, không SQL mới; W9. |
| AC24 | Bulk identities UI | BF18 | PASS | T/S historical evidence: Compact component tests, không concurrency SQL; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC25 | Vietnamese labels | BF01–20 | PASS | T/S historical evidence: Browser status/conditions/categories; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC26 | Room data display | BF19, BF20 | PASS | T/S historical evidence: Browser identities/conditions/events; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC27 | End no-auto-return SQL | BF01 | BLOCKED | B1:Current end/continuation guards và remaining holdings không tự return chưa SQL lifecycle. |
| AC28 | Overnight runtime | BF01 | PASS | T/S historical evidence: Existing overnight runtime unit + Compact; không live ca; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC29 | Inspection/REWORK E2E | BF10, BF11 | BLOCKED | B1:Cleaning→independent inspection PASS/FAIL→REWORK child→reinspect/readiness chưa integrated SQL/E2E. |
| AC30 | PMS/Booking E2E | BF20 | BLOCKED | B5:PMS/Booking external APIkey/real transport/stay transitions/readiness/replay chưa chạy; UNIT/UI only. |
| AC31 | Branch/warehouse/department scope deny | BF03, BF06, BF07 | PASS | T/S historical evidence: SQL personal foreign branch/warehouse; supervisor other branch và room DepartmentId=null bị 403. Không chứng nhận mọi tổ hợp scope. |
| AC32 | OM/keeper SQL disposal | BF15 | BLOCKED | B1/B3:Independent keeper→OM→physical confirm, condition/reservation/replay/race chưa current SQL. |
| AC33 | Không live mutation | BF01–20 | PASS | T/S historical evidence: Chỉ SELECT; không start/login live; SELECT/HASH/SQL |
| AC34 | Không schema/patch changes | BF01–20 | PASS | T/S historical evidence: Database file hash 0 khác; SELECT/HASH/SQL |
| AC35 | Bỏ giải thích dư | BF03 | PASS | T/S historical evidence: Browser initial/additional, code review UI; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC36 | Không selector branch/kho | BF03 | PASS | T/S historical evidence: Browser combobox count 0; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC37 | Resolve kho authoritative | BF03 | PASS | T/S historical evidence: SQL unique warehouse options + resolver policy tests; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC38 | Kho ambiguous/unavailable | BF03 | PASS | T/S historical evidence: Resolver conflict tests, no fallback ID; terminal error UI; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC39 | Initial tools + cleaning + six amenities | BF02 | PASS | T/S historical evidence: SQL 9 lines theo policy thực; SQL |
| AC40 | Read-only initial UI | BF02 | PASS | T/S historical evidence: Không qty/checkbox/reason controls; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC41 | Server validates initial fixed targets | BF02 | PASS | T/S historical evidence: SQL stale/tampered quantity 409, replay/pending; SQL |
| AC42 | Zero holdings có thể request | BF02 | PASS | T/S historical evidence: Additional SQL không allocation/holdings; initial giới hạn ở AC39/41; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC43 | Usable holdings reduce kit | BF02 | BLOCKED | B1:Formula UNIT PASS; actual usable vs damaged/expired/quarantined/reserved holdings joins chưa đủ SQL. |
| AC44 | Covered holdings không cấp thừa | BF02 | BLOCKED | B1:Covered UNIT/UI PASS; actual current holdings/pipeline đủ khiến no additional issuance chưa SQL đầy đủ. |
| AC45 | Outstanding không cộng trùng | BF02 | PASS | T/S historical evidence: SQL requested6→approved4→ posted 2 giữ pipeline 4; receipt retest vẫn thiếu. |
| AC46 | Initial no stock/holdings | BF02 | PASS | T/S historical evidence: SQL counts trước/sau không đổi; SQL |
| AC47 | Năm category tabs | BF03 | PASS | T/S historical evidence: Actual category DTO + browser five labels; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC48 | Group/eligibility filters | BF03 | PASS | T/S historical evidence: SQL catalog subset, policy lifecycle tests, browser per-ID grouping; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC49 | Table alignment | BF03 | PASS | T/S historical evidence: Actual CSS browser 44px rows/18px checkbox, mobile screenshot; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC50 | Select-all current only | BF03 | PASS | T/S historical evidence: Cross-category browser payload; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC51 | Indeterminate | BF03 | PASS | T/S historical evidence: DOM property assertion; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC52 | Selections/qty qua tab | BF03 | PASS | T/S historical evidence: 0.125 Lít giữ sau đổi tab, item khác không đổi; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC53 | Combined summary | BF03 | PASS | T/S historical evidence: 3 selected → bỏ current category còn 1; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC54 | Only selected payload | BF03 | PASS | T/S historical evidence: Browser payload chỉ Dầu gội 2; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC55 | Invalid quantity/duplicates | BF03 | PASS | T/S historical evidence: SQL empty/zero/duplicate/precision/fractional reusable deny; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC56 | Submit lock/idempotency | BF03 | PASS | T/S historical evidence: SQL same-key replay/different-payload reject + UI uncertain retry; chưa race multi-session; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC57 | Terminal403 no loop | BF03 | PASS | T/S historical evidence: Focused/Compact terminal event test; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC58 | Overnight original date | BF01 | PASS | T/S historical evidence: Runtime unit + 08/12/2026 browser format; không browser clock identity; SQL/UNIT/UI/CI (phạm vi mô tả) |
| AC59 | Integrated manual lifecycle | BF02, BF09, BF13 | BLOCKED | B1:Full current manual receive→use→partialreturn→confirm→end thiếu admitted fixture. |
| AC60 | No DB/schema/patch/permission changes | BF01–20 | PASS | T/S historical evidence: Task command scope + hashes; SELECT/HASH/SQL |
| AC61 | MOP/CLOTH lifecycle/UOM | BF02 | PASS | T/S historical evidence: Live SELECT REUSABLE/P0-EACH + policy eligibility; SELECT/HASH/SQL |
| AC62 | Glove lifecycle/UOM | BF02 | PASS | Historical SELECT CONSUMABLE/PAIR; SQL_ROLLBACK U request/approve/post và fixed9 preview đúng4đôi.W không chạy SQL mutation mới. |
| AC63 | Sáu room consumables trong fixed kit | BF02 | PASS | T/S historical evidence: SQL đủ 6 mã thực, không đọc A; SQL |
| AC64 | Target khớp policy fixed9 | BF02 | PASS | T/S historical evidence: SQL 1/3/4/10/10/10/10/10/5; SQL |
| AC65 | Initial không phụ thuộc assignment/capacity/A | BF02, BF09 | BLOCKED | B1:Fixed9 zeroassignment SQL U PASS; thay assignment/capacity/floor trên integrated fixture và so kit chưa chạy. |
| AC66 | Zero assignments vẫn tạo kit9 | BF02 | PASS | T/S historical evidence: SQL actor có 0 active assignments và tạo MR thành công; SQL |
| AC67 | Initial vs actual use độc lập | BF02, BF11 | BLOCKED | B1:Initial request SQL U PASS; actual use provenance/count độc lập initial trong integrated lifecycle chưa chạy. |
| AC68 | Không consume reusable | BF02 | BLOCKED | B1:Reusable classifier/source guards giữ; actual current tool custody qua completion/use/return chưa SQL chain. |
| AC69 | Used gloves không returned usable | BF02 | BLOCKED | B1:Consumed gloves actual USE→attempt return USED vs unused condition/remainder chưa current SQL. |
| AC70 | Giữ 30/5 | BF02 | PASS | T/S historical evidence: Live SELECT, SQL catalog test, không catalog write; SELECT/HASH/SQL |
| AC71 | Nine codes/lifecycle/UOM resolve | BF02 | PASS | T/S historical evidence: SELECT + SQL fixed9; SQL/SELECT |
| AC72 | Không cần active Group A | BF02 | PASS | T/S historical evidence: SQL 0 active/current norms, request đủ9; SQL |
| AC73 | Đổi assignment không đổi KitVersion | BF02, BF09 | BLOCKED | B1:Source initial không query assignment; SQL mutation current assignment→KitVersion unchanged chưa chạy. |
| AC74 | Missing/incompatible kit rõ lỗi | BF02 | PASS | T/S historical evidence: SQL inactive CL-MOP warning; UI missing không covered/submit; UOM check source; SQL/UI |
| AC75 | 24 non-maintenance options | BF03 | PASS | T/S historical evidence: SQL options24:13 PERSONAL+6 LINEN+5 ROOM; ROOM là document, không còn IR cho supervisor; không đồng nghĩa24 full lifecycle. |
| AC76 | Cả6 maintenance bị deny | BF03 | PASS | T/S historical evidence: SQL iterate6 item IDs, không document mới; SQL |
| AC77 | Chặn maintenance và generic personal bypass | BF03, BF05, BF06 | PASS | T/S historical evidence: SQL chặn 6 maintenance ở requests; generic personal Line 17 và submit sai; thêm MT-REMOTE bị chặn ở manager room Line/options. HK specialized ROOM gồm 5 món chỉ cho own work, positive current SQL chưa chạy. |
| AC78 | Linen6 gửi trực tiếp keeper qua INTERNAL_REQUEST | BF04 | BLOCKED | B2:Linen6 options/negative validation PASS U; actual IR create/submit/recipient/process/complete chưa integrated SQL. |
| AC79 | Linen intent không tiêu hao | BF04 | BLOCKED | B2:Linen positive completion before/after stock/USE delta chưa SQL, source no-stock không thay assertion. |
| AC80 | Linen không tạo inventory/laundry giả | BF04 | BLOCKED | B2:Linen positive before/after holdings/reusable/clean availability/laundry invariants chưa SQL. |
| AC81 | RM-SLIPPER đúng consumable route | BF03 | PASS | T/S historical evidence: SELECT PAIR/CONSUMABLE; SQL personal MR không room/stock; SQL/SELECT |
| AC82 | HK own-work ROOM gồm 5 món tạo MR trực tiếp keeper | BF05 | BLOCKED | B2:AssignedHk positive test SKIP; own current work→ROOM MR→keeper→physical room chain chưa chạy. |
| AC83 | ROOM không vào personal holdings | BF05 | BLOCKED | B2:Manager room SQL no staff PASS U; HK assigned-room full chain chưa kiểm personal holding invariant. |
| AC84 | HK room context theo assignment/duty/turnover | BF05 | BLOCKED | B2:Current positive/negative assignment+duty+department+turnover joins còn thiếu; UI/source không là runtime. |
| AC85 | HK không bypass generic/inherited/bulk/issue/history | BF05, BF06, BF07 | PASS | T/S historical evidence: SQL chặn generic direct/inherited/bulk, ISSUE create, approve request người khác và đọc history người khác; manager scope deny. HK self-approve/derive/post giữ source guards, chưa kiểm positive assigned-room chain. Không cho client tự bật capability. |
| AC86 | Mixed PERSONAL/LINEN/ROOM đúng workflow | BF04, BF08 | PASS | T/S historical evidence: Policy+browser:PERSONAL document, ROOM document, LINEN work; IDs/purpose riêng, không supervisor recipient. Chỉ unit/mock. |
| AC87 | Mixed all-or-none, không false success | BF04, BF08 | BLOCKED | B2/B3:Mixed integrated test SKIP; actual all-or-none rollback/midwrite failure chưa execute; mock/source insufficient. |
| AC88 | Mixed replay không tạo duplicate | BF04, BF08 | BLOCKED | B2/B3:Personal/bulk replay SQL U PASS; actual mixed replay/multi-session chưa execute. |
| AC89 | Select-all loại maintenance/disabled | BF03 | PASS | T/S historical evidence: Browser disabled row/maintenance excluded, chọn current only; UI |
| AC90 | Selections/quantity/room context giữ | BF03, BF05, BF08 | PASS | T/S historical evidence: Focused browser+Compact:cross-category, authoritative room/work, no roomRecipientId; uncertain retry khóa payload/key. |
| AC91 | Expanded catalog không thay initial9 | BF02, BF03 | PASS | T/S historical evidence: SQL options24, initial9 fixed; không lấy additional làm initial; SQL |
| AC92 | Manual lifecycle invariants | BF02, BF03, BF09, BF11 | BLOCKED | B1/B3:Request/partial approve/post/manager room post SQL U only; full physical receipt/use/return/end thiếu. |
| AC93 | Maintenance task-specific giữ | BF03, BF12, BF13 | PASS | T/S historical evidence: Source unchanged; unit/Compact regression, không claim SQL full chain; UNIT/CI |
| AC94 | Không live/schema/patch/grant/lifecycle mutation | BF01–20 | PASS | T/S historical evidence: Live SELECT metadata/catalog; 10 database file hashes0khác; SQL mutation chỉ rollback clone, không host/login application. |
| AC95 | Một primary registration action | BF17 | PASS | U historical evidence: UI asset page chỉ có một + Thêm tài sản cố định |
| AC96 | Một phòng/Nhiều phòng | BF17 | PASS | U historical evidence: UI mode switch, draft/filters |
| AC97 | Active types authoritative | BF16, BF17 | PASS | U historical evidence: SQL Types/preview; UI loại inactive khỏi selector |
| AC98 | Authorized Administrator can create a valid new asset type through the existing reference catalog workflow. | BF16, BF17, BF19 | PASS | SQL_ROLLBACK U actual SYS_ADMIN/global MASTER_DATA_MANAGE; V correction giữ, không OM capability.W4/W9. |
| AC99 | Duplicate/invalid types denied | BF16, BF17 | PASS | U historical evidence: SQL code/name normalized, empty/invalid code, lowercase kind validation |
| AC100 | Ngăn actor không đủ quyền tạo ASSET_TYPE, bao gồm OM thiếu global catalog authority | BF16, BF17 | PASS | SQL_ROLLBACK U OM create403+UI_MOCK denial; update/deactivate source-only, không claim new runtime.W4. |
| AC101 | New type selected, draft giữ | BF16, BF17 | PASS | UI_MOCK canManage=true:save type→refresh→select actual ID/giữdraft; không chứng minh OM được global quyền.Admin catalog→OMselect là luồng thật V; chưa browserE2E. |
| AC102 | Type alone không asset/item | BF16, BF17, BF19 | PASS | U historical evidence: SQL counts + inventory row snapshots unchanged |
| AC103 | Default asset name | BF17 | PASS | U historical evidence: SQL và UI type/room, manual override không mất |
| AC104 | Backend unique generated code | BF17 | PASS | U historical evidence: SQL actual register/default preview; global index; concurrency riêng AC115 |
| AC105 | Department authoritative | BF17 | PASS | U historical evidence: SQL Room.DepartmentId active cùng branch |
| AC106 | Missing department không arbitrary | BF17 | PASS | U historical evidence: SQL null relation error; fallback explicit; non-room actual location/department |
| AC107 | GOOD default, condition choices giữ | BF17 | PASS | U historical evidence: SQL default GOOD; UI/source sáu choices của single cũ, không condition mới |
| AC108 | Không fabricate optional metadata | BF17 | PASS | U historical evidence: SQL null serial/purchase/warranty; UI collapsed; schema không manufacturer/model |
| AC109 | Bulk add đúng quantity | BF18 | PASS | U historical evidence: SQL ba phòng×2, asset/event riêng |
| AC110 | Target chỉ shortage | BF18 | PASS | U historical evidence: SQL preview và actual target confirm; re-preview zero |
| AC111 | Đủ/trên target không thêm | BF18 | PASS | U historical evidence: SQL existing FAULTY vẫn tính, zero/covered; UI khóa confirm |
| AC112 | Select-all/filter persistence | BF18 | PASS | U historical evidence: UI floor/type/current select-all, hidden selection giữ |
| AC113 | Preview row/totals không mutation | BF17, BF18 | PASS | U historical evidence: SQL counts/snapshots; UI no writes trước confirm |
| AC114 | Individual identity/code | BF17, BF18 | PASS | U historical evidence: SQL từng ID/code, distinct codes cho batch target; manual API regression giữ |
| AC115 | Concurrent/repeated no duplicate | BF17, BF18 | BLOCKED | B3:Sequential replay/payload conflict/historical collisions SQL U PASS; concurrent generated-code/target/multi-session chưa run. |
| AC116 | Cross-branch/unauthorized registration | BF16, BF17, BF18 | PASS | U historical evidence: SQL HK403, room foreign/invalid selection bị từ chối trước asset mutation |
| AC117 | Actual REGISTER/audit provenance | BF17, BF18, BF19 | PASS | U historical evidence: SQL asset event actor/key/condition/room, Audit Asset CREATE và batch receipt |
| AC118 | Existing identity/condition/history giữ | BF17, BF18 | PASS | U historical evidence: SQL đối chiếu original asset records và immutable code; live chỉ SELECT |
| AC119 | Dynamic type downstream maintenance | BF12, BF13, BF17, BF19 | BLOCKED | B4:U type→asset→roomdetail SQL PASS; dynamic-type incident→assigned repair→condition/history chưa integrated. |
| AC120 | No inventory/stock/holdings/reusable mutation | BF16, BF17, BF18, BF19 | PASS | U historical evidence: SQL JSON row snapshots11 tables + ITEM_CATEGORY trước/sau; không chỉ count |


AC18 NOT_RUN giữ nguyên: current ordinary IR record COMPLETED và source không stock calls chưa là before/after assertion. AC98 authorized Administrator catalog creation PASS; AC100 unauthorized creation, bao gồm OM không global authority, PASS. Runtime OM update/deactivate và admin-only physical-register denial chưa execute riêng; không tạo AC121 hoặc coi thiếu quyền OM là blocker.

### W11. Remaining blockers và exact causes

| Blocker | Exact missing evidence / related flows | AC còn thiếu |
| --- | --- | --- |
| B1 Current physical/integrated fixture | Live schema đủ nhưng target bị guards loại; clone lịch sử không mở được.Thiếu current start/end, conditions holdings, receipt/use/return, dispatch/inspection/REWORK/repair/disposal SQL.BF01–03, 09–13, 15 | 02, 04, 05, 06, 15, 16, 27, 29, 32, 43, 44, 59, 65, 67, 68, 69, 73, 92 |
| B2 Current coordination/HK/mixed fixture | WorkAssignment current columns/markers cần admitted target; positive HK ownroom joins, LINEN create→complete/no-stock, mixed transaction/replay chưa execute.BF04/05/08/14 | 78, 79, 80, 82, 83, 84, 87, 88; 18NOT_RUN |
| B3 Multi-session / fault-injection | Existing races commit, new asset race/mid-write cases chưa có executed current scenario.Cần dedicated fixture+authorization, state observers.BF02/06–09/15/18 | 115; overlap04, 06, 32, 87, 88, 92 không cộng lại |
| B4 Dynamic asset downstream / authorization runtime | U chỉ type→asset→roomdetail, thiếu incident→repair→condition/history.BF16–19; dedicated OM update/deactivate/admin-onlyregister negatives source-only | 119; không reopen98/100 hoặc thêm criteria |
| B5 HTTP/browser/external environment | Không real login/current API transaction/SignalR/PMS/Simulator/Docker; read-only SQL không thay transport.BF20 và E2E toàn bộ | 30; E2E gaps không tự thêm AC |
| B6 Diagnostic unresolved | Historical intermittent SQL chưa tái hiện/cause; exact SELECT3 lần PASS không giải thích lần fail | Không thêm AC; giữ risk riêng |

Exact29 BLOCKED: **AC02, AC04, AC05, AC06, AC15, AC16, AC27, AC29, AC30, AC32, AC43, AC44, AC59, AC65, AC67, AC68, AC69, AC73, AC78, AC79, AC80, AC82, AC83, AC84, AC87, AC88, AC92, AC115, AC119**. NOT_RUN:AC18. Current contract không còn là “thiếu cột live”; vấn đề là admitted fixture và execution evidence.Không còn blocker OM global type authority hoặc yêu cầu grant MR_CREATE/ROOM_VIEW cho manager path đã xử lý T.

### W12. Tests requiring committed mutations or isolated fixtures

W đã hoàn thành các kiểm tra được phép thực hiện. Các bước dưới là điều kiện cho lượt nghiệm thu tiếp, **chưa được chạy**, không đề nghị bỏ guard hoặc tự tạo schema. Owner decision riêng cho CLASS C không tự làm target hiện tại hợp lệ; vẫn phải đạt guard hiện hữu. Không yêu cầu permission để hoàn thành phần report này.

| Existing committed test / class | Mutation thực / điều kiện |
| --- | --- |
| ConcurrentDistinctIssuesCannotSpendSameApprovedQuantityTwice | Approved source+distinct ISSUE/post từ sessions riêng; dedicated V3 concurrency target, stock/remainder observers |
| ConcurrentApprovedIssuesCannotOversellWarehouse | Approved issues tranh cùng warehouse balance, batch/provenance; committed setup+concurrent post |
| ConcurrentDuplicateIssuePostsCannotExceedApprovedQuantity | Cùng issue/post/retry across sessions; movement/source guards |
| ConcurrentDuplicateReceiptPostsCreditWarehouseExactlyOnce | Receipt doc/post concurrent, warehouse stock/batch entries credit một lần |
| ConcurrentEmployeeReceiptWithSameKeyCreditsHoldingExactlyOnce | Actual staff receipt/holding/ledger across sessions; không dùng current owner holdings |
| ConcurrentRoomTargetRequestsCreateOnlyOnePendingAllocation | Target MR concurrent, pending target/audit; isolated V3 race fixture |
| ConcurrentRoomTargetPhysicalIssuesCannotExceedTarget | Approved room ISSUE races, room reusable positions/target; committed source setup |
| SimultaneousSupervisorsCannotAssignSameRoomTurnoverTwice | Dispatch fixture committed branch/users/duties/assignments; dedicated dispatch race target |
| SimultaneousAssignmentsCannotSpendSameStaffNextSlotAndRemainingTimeTwice | Concurrent assignment/capacity/slot; full Dispatch/Cycle provenance |
| RecurrenceAndLowStockAreCommittedOnceAcrossRepeatedTicks | Worker repeated ticks commit work/notifications; isolated API fixture, suppress external effects, explicit host control |
| LeadPlanCreatesOneMaintenanceOccurrenceAcrossRepeatedTicks | Maintenance worker committed plans/occurrences across scopes; API fixture, not live background service |

Các tên trên là test hiện có, không fabricated.Không đủ cấp connection env để chạy:phải review exact target regex/source, backup/recovery posture, fixture data/seed/permissions, transaction/commit boundaries, cleanup authorized và external effects trước.

| Missing scenario / B hoặc C | Điều kiện tiếp theo |
| --- | --- |
| PersonalKitAuthoritativePreviewRejectsTamperingAndReplaysWithoutStock; PersonalMaterialsMixedCoordinationPreservesInventoryAndReplaysAllGroups; RoomSupplyAssignedHkCreatesSeparateRoomDocumentDirectKeeperAndReplays | B khi exact V3+Dispatch+Cycle fixture guards admit, cùng rollback transaction, không external effects; 3test hiện SKIP |
| Full initial/additional/maintenance/inspection/REWORK/write-off; ordinary IR no-stock | B chỉ khi existing admitted rollback fixture có đủ actors/duties/catalog/provenance và mọi writes cùng transaction.Nếu real HTTP/host/worker hoặc independent commits thì C, không gọi là B |
| Asset generated-code/target races, concurrent mixed replay, mid-write batch fault | Chưa có executed current dedicated result; không bịa method name.Kiểm branch/type/rooms, independent connections, committed preconditions; mid-write failure phải assert all tables rollback |
| OM catalog update/deactivate denied; catalog-only admin physical register denied | Dedicated runtime negative fixture scenarios còn thiếu; giữ SRS authority, không grant để tạo happy path |
| Full browser→API→SQL +PMS/Simulator | C:explicit host/base URL/ports/accounts/keys/allowed mutations, workers/autoend controls, external delivery boundaries, môi trường đúng guards.Không dùng password/session từ database để giả login |
| Notification/pooled return provenance | Actual recipient delivery và return quantities khác0 cần fixture; Inbox read có DeliveredAt mutation, phân loại theo behavior |

Không restore/export/schema/permission/seed replacement trong W. File export owner không chứng minh rollback safety hoặc restore đã thử.

### W13. Exact consolidated commit manifest

**50 files=49 source/test+1report**, W chỉ thay report.Không source correction thêm file nên count không tăng.Đối chiếu manifest U, V, current status và hash.Bảng dưới là danh sách tick thủ công sau review, không stage đã thực hiện.

~~~text
docs/HotelOps_V3_Post_Integration_Summary.md
frontend/src/compact/api.ts
frontend/src/compact/app.tsx
frontend/src/compact/asset-bulk-registration.tsx
frontend/src/compact/asset-registration.css
frontend/src/compact/asset-types.tsx
frontend/src/compact/assets.tsx
frontend/src/compact/documents.tsx
frontend/src/compact/housekeeping-personal.tsx
frontend/src/compact/inventory-categories.ts
frontend/src/compact/material-request-history.tsx
frontend/src/compact/personal-material-request.css
frontend/src/compact/personal-material-request.tsx
frontend/src/compact/personal-materials.tsx
frontend/src/compact/personal-overview.tsx
frontend/src/compact/requests.tsx
frontend/src/compact/room-allocation.tsx
frontend/src/compact/rooms.tsx
frontend/src/compact/stock.tsx
frontend/src/compact/ui.tsx
frontend/src/compact/workday.tsx
frontend/tests/compact-assets-registration.test.mjs
frontend/tests/compact-post-integration.test.mjs
frontend/tests/compact-v3-bulk.test.mjs
frontend/tests/compact-v3-round02-materials.test.mjs
frontend/tests/compact-v3-round02-room.test.mjs
src/HotelOps.Api/Compact/Contracts/AssetRegistrationPlan.cs
src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs
src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs
src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs
src/HotelOps.Api/Compact/Services/AssetIdentity.cs
src/HotelOps.Api/Compact/Services/AssetService.AutomaticRegistration.cs
src/HotelOps.Api/Compact/Services/AssetService.cs
src/HotelOps.Api/Compact/Services/CatalogService.AssetTypes.cs
src/HotelOps.Api/Compact/Services/CatalogService.cs
src/HotelOps.Api/Compact/Services/DocumentService.MaterialHistory.cs
src/HotelOps.Api/Compact/Services/DocumentService.RoomAllocation.cs
src/HotelOps.Api/Compact/Services/DocumentService.RoomSupplyAccess.cs
src/HotelOps.Api/Compact/Services/DocumentService.cs
src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs
src/HotelOps.Api/Compact/Services/InsightService.Owner.cs
src/HotelOps.Api/Compact/Services/NotificationService.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.InitialKit.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.MaterialCoordination.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs
tests/HotelOps.Compact.Tests/PersonalKitPolicyTests.cs
tests/HotelOps.Compact.Tests/V3AssetRegistrationTests.cs
tests/HotelOps.Compact.Tests/V3PersonalMaterialTests.cs
tests/HotelOps.Compact.Tests/V3RoomSupplyAuthorizationTests.cs
~~~

Không tick owner changes:database/patches/20261206_housekeeping_dispatch.sql,.impeccable/, docs/verification/hotelops-v3/, docs/deployment/HotelOps_V3_Docker_Smoke_Fix.md; không tick TEMP/logs/TRX/screenshots/build/secrets/snapshot.Không xóa/discard các file này.W không sửa SRS hoặc HotelOps_V3_Summary.md.

Đối chiếu cuối:HEAD/branch không đổi, index không staged files; A–V prefix byte-identical; 49 source/test giữ hash đầu W và U; 10database files giữ hash đầu W. Chỉ report trong manifest thay đổi ở lượt W; owner changes và untracked artifacts được giữ. git diff --check và kiểm whitespace của phần W (report untracked) PASS. Evidence:validation-final.json.

### W14. Release readiness decision

| Gate | Quyết định / lý do |
| --- | --- |
| Commit review | CONDITIONAL_REVIEW:50 files có build/regression và manifest chính xác; review BE1/BE2/API compatibility, giữ blockers được công bố.Không tự stage/commit |
| Full integration acceptance | NOT_READY:29AC BLOCKED+AC18 NOT_RUN, 0BF fullE2E; read-only current DB/historical SQL không thay thiếu physical/mixed/dispatch/repair/notification evidence |
| Release/deploy | NOT_READY:chưa current HTTP/browser/external PMS/concurrency/fault/full lifecycle; không Docker/CI/deploy smoke.Không tuyên bố production-ready từ build xanh |

Owner quyết định môi trường/CLASS C ở lượt riêng; giữ guards.Sau được phép, thực thi missing scenarios đúng W11/W12 và cập nhật bằng chứng thực, kết hợp UI/API cùng version.No permission change required cho authority đã chốt V/T.

### W15. Manual demo guide — chưa thực thi live

Dùng môi trường đủ current contract **và** được guard/owner cho phép; backend/frontend cùng build, tài khoản/role/membership/duty thật, stock/batch hợp lệ.Không lấy current live làm demo mutation mặc định, không giả credential hoặc ép trạng thái/incident/grants.Chuẩn bị ledger/identity trước và đối chiếu sau từng bước.

| Bước / BF | Demo và expected kiểm tra |
| --- | --- |
| 1/BF01 | Manager schedule/assign actual duty; HK vào ca qua ngày giữ WorkDate, start không stock; invalid/expired context denied |
| 2/BF02 | HK zeroholdings preview fixed9:1mop, 3cloth, 4pair gloves, 5amenities×10, toiletpaper5; no A/no rooms vẫn được; pending/stale/tamper/covered guard |
| 3/BF02/03 | Submit no stock→keeper partial/fullapprove no stock→derive/post actual issue giảm kho→partial receive tăng usable đúng lượng, không giảm kho lần2 |
| 4/BF09 | Supervisor dispatch đúng floor/duty/turnover; HK accept/start/USE received consumable thật+ảnh; reusable custody không consume; overqty/expired denied |
| 5/BF10/11 | Inspector độc lập PASS hoặc FAIL findings→REWORK child→childUSE riêng→reinspect; không PASS child chưa submit/không tự release unrelated roomblocks |
| 6/BF03 | Five tabs/current select-all/indeterminate/crossselection/decimal/reason; maintenance6 và generic endpoint bypass denied; additional không initial pending semantics |
| 7/BF04 | LINEN6→keeper IR→accept/process/complete/history; không ISSUE/USE/cleanstock/laundry/physical handover giả |
| 8/BF05 | HK assigned room chọnROOM5→keeper MR directly→approve/post→roomIN_USE; foreign/stale/other-work/genericbulk/selfapproval denied, no personal credit |
| 9/BF06/07 | Supervisor single/multiple department scope và OM branch scope; add/target/pending/covered; keeper post remainder, không extra general grants |
| 10/BF08 | Mixed PERSONAL MR+ROOM MR+LINEN Work; IDs/history riêng, one transaction; simulate error/key retry chỉ trong fixture được phép; all-or-none assertions |
| 11/BF12/13 | Assigned technician no-material report/evidence; separate with-material request/issue/receive/use/confirm/return/report; success/unrepairable giữ correct incident/readiness |
| 12/BF14 | Ordinary IR configured recipient→submit/accept/process/complete/requester verify; assert no stock/item/holding deltas, không chỉ đọc completed record |
| 13/BF02/01 | Request unused return no stock→keeper actual partialconfirm đúng condition→end khi workguards cho; unused remain, no auto-return, used gloves không trả usable |
| 14/BF15 | Keeper propose damaged→independent OM approve/no movement→different keeper physical confirm once; reject giải phóng reserved; self/overqty denied |
| 15/BF16 | Administrator tạo hợp lệ ASSET_TYPE, duplicate/immutable/deactivate-in-use guards; OM không create/update/deactivate; type alone không physical asset |
| 16/BF17 | OM chọn newly active type→single preview→confirm; default name/code/GOOD, optional null/manual override/nonroom; HK/admin-only không suy catalog authority để register |
| 17/BF18 | OM filters/select-all, bulkadd/target/covered/FAULTYcount→preview→confirm; eachID/code/REGISTER; replay once; concurrency riêng CLASS C không giả single retry là race |
| 18/BF19 | Asset newtype hiển thị room→real incident→assignedrepair→photos/report→actual condition/history; no fake incident/good/stock mutation |
| 19/BF20 | Authorized isolated APIkey+Simulator sync/stay/checkin/out/move/version/replay/invalid key; readiness giữ housekeeping/incident blocks |
| 20/All | Đối chiếu actual actor/time/audit/recipient visibility/delivery/history/pooledreturn/stock/custody; negative scopes và before/after content, không chỉ count; chỉ nâng AC có evidence |

~~~text
PROJECT = HotelOps
AUDIT_DATABASE = HotelOpsCompact
DATABASE_CONTRACT_VERIFIED = PASS_57_237_119_44_MARKERS_COLUMNS_ENABLED
READ_ONLY_AUDIT = PASS_WITH_QUERY_SCOPE_LIMITS
ROLLBACK_TESTS_EXECUTED = 0_BLOCKED_EXISTING_FIXTURE_GUARD
COMMITTED_MUTATION_TESTS_EXECUTED = NO
FIXTURE_GUARDS_PRESERVED = YES
SRS_COMPLIANCE = SOURCE_ALIGNED_APPROVED_A_V_RUNTIME_PARTIAL
MAIN_BUSINESS_FLOW_REVIEW = 20_REVIEWED_NO_FULL_E2E_CERTIFICATION
AUTHORIZATION_REVIEW = SOURCE_AND_HISTORICAL_SQL_CURRENT_RUNTIME_PARTIAL
BUSINESS_FLOW_TOTAL = 20
BUSINESS_FLOWS_SOURCE_REVIEWED = 20
BUSINESS_FLOWS_FULL_E2E_VERIFIED = 0
BUSINESS_FLOWS_PARTIALLY_VERIFIED = 20
BUSINESS_FLOWS_BLOCKED = 20_E2E_SUBSETS_OVERLAP_PARTIAL
NORMAL_FLOW_COVERAGE = SOURCE_20_PARTIAL_EXECUTION
ALTERNATIVE_FLOW_COVERAGE = SOURCE_20_SELECTED_UNIT_UI_HISTORICAL_SQL
EXCEPTION_FLOW_COVERAGE = SOURCE_20_SELECTED_NEGATIVES_RACE_UNVERIFIED
CROSS_MODULE_REGRESSION = UNIT_UI_PASS_CURRENT_SQL_HTTP_E2E_BLOCKED
AUTHORIZATION_POSITIVE_NEGATIVE_VERIFICATION = HISTORICAL_SQL_SUBSETS_PASS_DEDICATED_GAPS_W4
DATA_INTEGRITY_VERIFICATION = READONLY_RECONCILIATION_AND_28_TABLE_HASHES_PASS
NOTIFICATION_VERIFICATION = PERSISTED_VISIBILITY_HISTORICAL_SQL_REAL_DELIVERY_NOT_RUN
HISTORY_VERIFICATION = HISTORICAL_SQL_UI_SUBSETS_POOLED_RETURN_AND_REPAIR_CHAIN_PENDING
P0_FINDINGS = 0
P1_FINDINGS = 0
P2_FINDINGS = 0
P3_FINDINGS = 0
FINDING_COUNT_SCOPE = CONFIRMED_DEFECTS_REVIEWED_SCOPE_ONLY_RISKS_SEPARATE_W7
VERIFIED_DEFECTS_FIXED = 0
AC23_EVIDENCE_REASSESSMENT = PASS_U_SQL_11_TABLES_AND_CATEGORY_SNAPSHOTS_SOURCE_UNCHANGED
AC98 = PASS_AUTHORIZED_SYS_ADMIN_CATALOG
AC100 = PASS_UNAUTHORIZED_OM_TYPE_CREATION_DENIED
BACKEND_BUILD = PASS_0_WARNINGS_0_ERRORS
BACKEND_TESTS = 432_PASS_156_SKIP_0_FAIL
SQL_TESTS = 0_NEW_ROLLBACK_22_U_HISTORICAL_NOT_RECOUNTED
FRONTEND_BUILD = PASS_2_EXISTING_SIGNALR_WARNINGS
FRONTEND_FULL_TESTS = 3884_PASS_1_SKIP_0_FAIL_CURRENT_SOURCE
FRONTEND_FOCUSED_TESTS = 29_PASS_0_FAIL_UI_MOCK
COMPACT_CI = 83_PASS_0_FAIL_UI_MOCK
ACCEPTANCE_TOTAL = 120
ACCEPTANCE_PASS = 90
ACCEPTANCE_FAIL = 0
ACCEPTANCE_BLOCKED = 29
ACCEPTANCE_NOT_RUN = 1
EXACT_REMAINING_BLOCKED_AC = AC02,AC04,AC05,AC06,AC15,AC16,AC27,AC29,AC30,AC32,AC43,AC44,AC59,AC65,AC67,AC68,AC69,AC73,AC78,AC79,AC80,AC82,AC83,AC84,AC87,AC88,AC92,AC115,AC119
NOT_RUN_AC = AC18
TESTS_REQUIRING_ISOLATED_FIXTURE = W8_156_SKIP_NAMES_AND_W12_CURRENT_CONTRACT_SCENARIOS
TESTS_REQUIRING_OWNER_MUTATION_AUTHORIZATION = W12_CLASS_C_CONCURRENCY_HTTP_WORKERS_PMS_PERSISTENT_WRITES
SQL_INTERMITTENT_ERROR = NOT_REPRODUCED_ROOT_CAUSE_UNCONFIRMED
DATABASE_PERSISTENT_MUTATION_DETECTED = NO_IN_28_TABLE_HASHES_IDENTITY_SEQUENCE_OBSERVATION_WINDOW_NOT_WHOLE_DB_PROOF
DATABASE_SCHEMA_CHANGED = NO
DATABASE_PATCH_FILES_CHANGED = NO
DATABASE_PERMISSION_DATA_CHANGED = NO
DATABASE_DML_EXECUTED_IN_W = NO
DATABASE_FILES_HASH_CHANGED = 0
PRODUCTION_TEST_FILES_CHANGED_IN_W = 0
GIT_STAGE_PERFORMED = NO
GIT_COMMIT_CREATED = NO
GIT_PUSH_PERFORMED = NO
SUMMARY_UPDATED = YES_A_V_BYTE_PRESERVED_W1_W15_ADDED
SUMMARY_FILE = docs/HotelOps_V3_Post_Integration_Summary.md
FINAL_COMMIT_FILE_COUNT = 50
COMMIT_READINESS = CONDITIONAL_REVIEW
INTEGRATION_READINESS = NOT_READY
RELEASE_READINESS = NOT_READY
~~~


## X. MAIN BRANCH MERGE AND TWO-DEVELOPER INTEGRATION VERIFICATION

Ngày 10/12/2026. Theo attachment MAIN BRANCH INTEGRATION và quyết định trực tiếp tiếp theo về GBR-012. A–W được giữ nguyên byte; kết quả X thuộc source hợp nhất, không ghi ngược vào lịch sử. Evidence local: `%TEMP%/hotelops-main-integration/`. Không có agent phụ được sử dụng trong lượt này.

### X1. Executive summary

Đã thực hiện `git merge --no-ff --no-commit 2239f8a6` trực tiếp trên main. Có một content conflict trong requests.tsx; đã giải quyết và stage. Năm file chồng lấn khác tự merge được nhưng vẫn được kiểm semantic. Giữ local fixed9/manual materials/assets và incoming Dispatch/floor support/manager shift exclusion/validation. Không commit, push hoặc deploy.

Owner đã trả lời rõ: **“Phê duyệt thay GBR-012: lý do không rỗng (1–2000 ký tự); owner tự cập nhật constraint SQL sau review.”** Giữ incoming Output.Reason; đồng bộ form bổ sung local còn minLength=10 và thông báo lỗi tiếng Việt. Không thay mật khẩu, mã định danh, giới hạn tên, số lượng, quyền hoặc trạng thái vì quyết định này.

Merge đã hoàn tất các kiểm tra khả dụng tại X11 và sẵn sàng cho owner review/commit; **integration/release chưa READY**. Database hiện vẫn yêu cầu 10 ký tự ở request_workflow_events reject/rework/fail. Các short review reasons có thể qua frontend/backend rồi bị SQL từ chối; không tính chúng PASS. Chưa có fixture được phép cho full current lifecycle hoặc concurrent writes. 120 AC vẫn đánh giá theo phương pháp cụ thể tại X13, không suy build/UI mock thành SQL/E2E.

### X2. Git identities và recovery

| Mốc | Định danh thực tế |
| --- | --- |
| BASE | 2134595ddd1c716252eca390cbc9c8f8d3feab4c |
| LOCAL / HEAD | aeca531476f06557cfdb9bcdfbd8e7f77dd5db96 |
| REMOTE / origin/main / MERGE_HEAD | 2239f8a641f3ed31fb2853ea7954287144fc9364 |
| Branch | main |
| Recovery branch | recovery/main-before-integration-aeca5314 → aeca531476f06557cfdb9bcdfbd8e7f77dd5db96 |
| Remote verification | git ls-remote origin refs/heads/main trả đúng 2239f8a6; không fetch/pull/rebase/squash |

Local commit có đúng 50 files. Incoming delta BASE→REMOTE có 980 paths; merge index không giới hạn vào manifest 50 cũ. 173 file ngoài phạm vi được ghi hash trước merge, không có path cản merge; không stash/move/discard chúng. Recovery branch được tạo theo authorization của attachment. Sandbox không cho ghi .git ở lượt đầu; retry ngoài sandbox được duyệt, không có auto-review rejection tồn đọng.

Cycle a8fabb3f ở local và 411b148d ở incoming có cùng stable patch-id `0942367da731502df7caf7cf5520e8de59b9f9a0`. Commit hashes khác không phải hai implementation khác. Không chạy lại SQL patch hoặc nhân đôi workflow. Incoming history vẫn là merge parent, bao gồm các records/documentation commit.

### X3. Actual conflict inventory và resolutions

| File | BASE | LOCAL | REMOTE | Kết quả hợp nhất / ảnh hưởng |
| --- | --- | --- | --- | --- |
| frontend/src/compact/requests.tsx — content conflict duy nhất | Form refill legacy, hướng dẫn reason10 | PersonalMaterials/PersonalMaterialRequest, fixed9, mixed, scoped history, explicit retry; refill listener đã bỏ | Cùng form cũ nhưng đổi hướng dẫn reason không rỗng | Giữ kiến trúc local; không khôi phục biến/refill branch đã bỏ. Mô tả “Kho nhận, vật tư, số lượng dương và lý do yêu cầu.”; giữ incoming validation ở phần còn tồn tại. Không đổi HTTP DTO/quyền/schema |
| frontend/src/compact/app.tsx — auto merge | Navigation cũ | Materials capability cho supervisor, asset catalog navigation | useVietnameseValidation tại App | Giữ cả menu/capability và hook; không mở quyền từ UI |
| frontend/src/compact/assets.tsx — auto merge | Luồng asset cũ | Unified automatic single/bulk, types, preview | Bỏ minLength ở action reason | Giữ toàn bộ registration local; áp dụng short reason cho action form. Global types/branch registration authority không đổi |
| frontend/src/compact/documents.tsx — auto merge | Generic MR UI | Scoped room create/history, direct keeper | Reason form bớt minLength | Giữ capability/room options/history và validation mới; required theo command vẫn giữ |
| frontend/src/compact/rooms.tsx — auto merge | Room detail generic labels | Asset/inventory labels Việt, ba phần dữ liệu | Reason form bớt minLength | Giữ cả status display và form validation; persisted conditions không đổi |
| frontend/src/compact/workday.tsx — auto merge | Lịch/ca hiện có | Personal supply panel chỉ HK/maintenance | OM role target chỉ lịch sử; chặn form phân công mới; short reason | Giữ personal panel, role gate của target và lịch sử. Không biến OM thành HK vì dùng chung màn |

Các source/backend/API files local ngoài sáu overlap được giữ theo diff Git. Đã kiểm incoming contracts, ApiSupport, Dispatch evaluator/service, Workday scheduling/service, frontend shared validators và tests; không chỉ resolve marker rồi dừng.

### X4. Local business preservation

Fixed9 vẫn CL-MOP1, CL-CLOTH3, găng4đôi, dầu gội/sữa tắm/bàn chải/kem đánh răng/nước suối mỗi món10, giấy5. InitialKit không query room count/capacity/A; trừ usable holdings/pipeline, exact KitVersion/pending/key guards. Start không tự xuất, end không tự trả. 24 additional options vẫn PERSONAL13/LINEN6/ROOM5, maintenance6 bị loại, catalog30/5 chỉ đọc.

PERSONAL và ROOM tạo MR riêng; LINEN tạo INTERNAL_REQUEST tới keeper; outer Atomic/StaffSupplies lock và audit/key replay giữ. Full/partial approval và physical issue là hai bước; personal chỉ tăng usable sau actual receipt, room tăng position qua post chứ không staff holding. USE/unused return/keeper confirmation, batch/custody/provenance/history không bị thay bằng legacy refill. Không supervisor/OM intermediate approval mới. LINEN completion vẫn chỉ coordination, không chứng nhận hàng sạch hoặc laundry.

Giữ unified fixed asset modal, single/bulk add/target, dynamic active types, suggested/manual names, generated global-unique codes/history collision guard, preview/confirm, real room/department, GOOD mặc định/optional metadata, code immutable, events/audit và no-inventory accounting. Asset backend core và Access không đổi so local commit. UC-064 admin catalog và UC-065 OM branch asset giữ theo V; không cấp global authority cho OM, không tự cấp operational asset authority cho admin. AC23/98/100 không mở lại thành blocker quyền.

Local-only production/tests không bị xem như remote deletions. X14 liệt kê đủ manifest local để owner đối chiếu; source review W được tái sử dụng cho phần byte/content không đổi, còn changed dependency Output.Reason/Dispatch/Workday được rà lại trong X.

### X5. Incoming business preservation

Dispatch giữ floor owner mặc định, lựa chọn hỗ trợ khác tầng có chủ đích, eligibility cùng branch/department/ca/quyền và thời gian còn đủ trước 10 phút bàn giao. Hỗ trợ chỉ khi idle hoặc đúng một local job đang chạy; unfinished support ở duty/branch khác vẫn chiếm slot; unstarted/held/stale/unknown floor không được xem là idle hợp lệ. Giữ 20/25/30 phút, actual assignment provenance và tải công việc. Incoming cho xét hỗ trợ trong overlap, không khôi phục restriction cũ chỉ hỗ trợ khi overload ngoài overlap.

Workday giữ mandatory explicit floor pair, không tự chọn cặp duy nhất, không trùng cặp theo ngày, xóa selection đã bỏ employee/date. OPERATION_MANAGER không là **role target** cho mẫu/phân ca mới ở cả server và UI; lịch sử/cancel/end hợp lệ vẫn tồn tại. Người đa vai trò vẫn có thể nhận ca bằng vai trò employee hợp lệ; không suy thành cấm mọi user có thêm role OM. Giữ ba ca overlap và WorkDate gốc.

Incoming account/name/title/room-issue/reference required/max validation và thông báo Việt được giữ; password/token lengths không đổi. Shared hook dịch native validation, chặn whitespace required, giải phóng lỗi cũ khi input/constraints đổi; không thay backend authorization. Các tests/docs incoming được giữ. Không chạy scripts reset/ready/cleanup lịch sử.

### X6. Vietnamese localization và correction thực tế

Status display local (`ui.tsx`/asset presentation/category mapping) và form validation incoming là hai lớp độc lập. GOOD/FAULTY/UNDER_REPAIR và các nhãn hiện có vẫn theo source; không sửa persisted enums hoặc mã API.

Hai semantic mismatches được sửa trong một nhóm validation integration:

| Defect | Root cause / before | Sửa cuối | Evidence |
| --- | --- | --- | --- |
| X-VAL-01, BF03/04/05/08 | personal-material-request.tsx là local-only nên incoming không bỏ minLength10; browser còn chặn X dù server đã nhận | Bỏ minLength ở lý do bổ sung, giữ required/max2000, quantity/key/role/context guards | Test mới thực hiện whitespace→không POST, X→POST, error400→sửa Hủy→POST; UI_MOCK |
| X-VAL-02, các action dùng Output.Reason | Backend giữ legacy error code REASON_REQUIRES_10_TO_2000_CHARACTERS để tương thích; Compact thiếu message cho code này | Thêm thông báo Việt “Vui lòng nhập lý do không rỗng, tối đa 2.000 ký tự.” vào api.ts; không đổi API code | Cùng test nhận server400 và assert message; UNIT TextValidation vẫn kiểm max/blank/password |

Test fixture local mount chính hook useVietnameseValidation mà App sử dụng, nên regression kiểm sự kết hợp hai phía. Không bỏ assertion hoặc xóa test để làm xanh. Hai mismatch này được phát hiện bằng source contract analysis; không gọi chúng là lỗi SQL đã tái hiện. Không xác định P0/P1 source defect mới ngoài database compatibility blocker đã công bố.

### X7. Semantic integration: floor support, assigned-room và personal workspace

WorkService.Create/assign gọi RequireDispatchAssignee; incoming EvaluateSupportLoad quyết định candidate dựa trên tải thực. Assignment lưu WorkdayAssignmentId và IsCrossFloorSupport. Trigger TR_work_assignment_dispatch_scope giữ provenance immutable, kiểm actor/branch/duty/role và tương quan room floor với flag support; constraint/triggers đang enabled/trusted.

DocumentService.AssignedSupplyRooms chỉ nhận ACTIVE own assignment chưa ended, CLEANING/REWORK chưa complete/close, branch/department/duty HK WORKING thực đã bắt đầu, template active, Covers giờ ca và room active/current turnover. Không query toàn tầng làm quyền yêu cầu; không có predicate “room phải thuộc primary floor” loại assignment support hợp lệ. RequireAssignedSupplyDocument còn kiểm private audit marker; generic/inherited/bulk HK không được bật capability qua payload. Không chạy lại eligibility của việc giao mới để phủ nhận assignment support đang thực hiện.

SELECT current có 1 active assignment, 0 active support, 0 duty/branch/actor mismatch. **Không có support data không chứng minh positive support material request**: BF05/AC82/83/84 tiếp tục BLOCKED cho SQL integrated. Unit evaluator và UI candidate/payload đã chạy; trigger/query review là SOURCE_REVIEW, không SQL fulfillment.

Workday và personal supplies dùng authority hiện hữu, panel chỉ HK/technician; OM target exclusion không xóa panel của employee. App/requests còn route/tab scoped supervisor, keeper fulfillment, HK own history. Options personal vẫn realtime=false/explicit retry, không phục hồi shift-required feedback loop. Incoming dispatch refresh riêng không phải retry loop của personal options.

### X8. Database compatibility — read-only

SELECT lúc 12:02:52 UTC ngày10/12/2026 trên HotelOpsCompact: 57 business tables/237 FK/119 CHECK/44 table triggers; Schema3.0.0, Dispatch1.0.0, Cycle1.0.0, WarehouseV2=2.0-demo. Disabled/untrusted FK/CHECK=0; disabled table triggers=0. Current catalog30 active items/5 categories. Các quan hệ/mapping/SchemaGate/schema patch/deployment files không thay bởi incoming delta. User-owned dispatch patch ngoài index được giữ nguyên hash; không đưa hardcoded local target vào triển khai chung.

Đã kiểm cả scripts/database ngoài database/: incoming có allow-short-request-reasons.sql, chỉ là script để owner review, chưa thực thi. Fresh installer scripts/database/compact-v2/p0-requests.sql còn >=10. deployment/render-migration.mjs không include script mới; workflow không tự chạy nó. SchemaGate kiểm counts/markers/trust và một số định nghĩa cụ thể, **không kiểm definition CK_request_event_rejection_reason**. Vì vậy metadata gate tương thích không đồng nghĩa short reasons tương thích.

Chỉ hai database HotelOpsCompact và HotelOpsCompactSimulationTest đọc được theo HAS_DBACCESS; không dùng chúng thay V3/Dispatch/Cycle test fixture. Không đổi env guards/mappings/markers để bật SQL tests. Test suite chạy không có HOTELOPS_* fixture variables. Không SQL_ROLLBACK/SQL_COMMITTED/HTTP business mutation mới. Vite test riêng dùng mọi API mock, không start backend/login ứng dụng thật.

Historical EF SELECT trong AdditionalMaterialOptions được chạy đọc lại thành công; lỗi `Incorrect syntax near ')'` không tái hiện. Giữ **NOT_REPRODUCED_ROOT_CAUSE_UNCONFIRMED**, không gọi đây là service test hay root-cause fix. Current source không đổi global EF settings.

### X9. Short-reason validation: quyết định và SQL handoff

BASE/LOCAL Output.Reason: trim, 10–2000; nhiều Compact form minLength10. REMOTE: trim, >0–2000, bỏ non-password minlength; name/title giữ required và maxima, password/token không thay. Original SRS GBR-012 quy định ≥10 cho cancellation/rejection/reversal/reopen/deactivation/manual override, không áp cho mọi name/title. Incoming reconciled SRS là source-derived, journal tự ghi không phải durable authority. Vì vậy đã hỏi chính xác, không tự suy owner phê duyệt1ký tự. Owner nay đã phê duyệt thay GBR-012 như X1; lựa chọn cuối là **trimmed nonblank 1–2000** cho Output.Reason, cùng các validation field-specific còn lại.

Table: dbo.request_workflow_events. Constraint: CK_request_event_rejection_reason. Definition live:

```sql
(NOT ([action]='fail' OR [action]='rework' OR [action]='reject')
 OR len(ltrim(rtrim(isnull([reason],N'')))) >= (10))
```

is_disabled=0,is_not_trusted=0; SELECT có0existing events vi phạm mức1. RecordDomainTransition và RequestWorkflowService rejection ghi bảng này; các specialized room remediation/maintenance/reinspection và request actions phải xét action thực. Không suy mọi inspection paper FAIL đều ghi action fail trong bảng này; paper inspection note1–2000 đã có contract riêng. Inventory document events không phải cùng constraint. Runtime short reason1–9 ở những đường ghi request event tương ứng còn **BLOCKED_DATABASE_CONTRACT**.

Owner thực hiện thủ công sau khi xác nhận backup/recovery có thể khôi phục của đúng target (export schema+data đã có phải được owner kiểm khả năng khôi phục; Codex không tạo/verify/restore backup). Dừng writer theo quy trình vận hành của owner trong cửa sổ cập nhật. Chạy preflight đọc:

```sql
SELECT DB_NAME() AS target_database;
SELECT name, definition, is_disabled, is_not_trusted
FROM sys.check_constraints
WHERE parent_object_id=OBJECT_ID(N'dbo.request_workflow_events')
  AND name=N'CK_request_event_rejection_reason';
SELECT COUNT(*) AS invalid_for_new_contract
FROM dbo.request_workflow_events
WHERE action IN ('reject','rework','fail')
  AND LEN(LTRIM(RTRIM(ISNULL(reason,N''))))<1;
SELECT COUNT(*) AS events_before FROM dbo.request_workflow_events;
```

Chỉ khi đúng database, constraint enabled/trusted và invalid_for_new_contract=0, owner mới chạy đoạn sau trong SSMS. Đây là **hướng dẫn chưa thực thi**; không đổi file patch trong repo:

```sql
USE [HotelOpsCompact];
IF DB_NAME()<>N'HotelOpsCompact' THROW 51000,N'Sai database đích.',1;
SET XACT_ABORT ON;
BEGIN TRY
  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id=OBJECT_ID(N'dbo.request_workflow_events')
      AND name=N'CK_request_event_rejection_reason'
      AND is_disabled=0 AND is_not_trusted=0)
    THROW 51000,N'Constraint chưa đúng trạng thái đã review.',1;
  ALTER TABLE dbo.request_workflow_events
    DROP CONSTRAINT CK_request_event_rejection_reason;
  ALTER TABLE dbo.request_workflow_events WITH CHECK
    ADD CONSTRAINT CK_request_event_rejection_reason CHECK (
      action NOT IN ('reject','rework','fail')
      OR LEN(LTRIM(RTRIM(ISNULL(reason,N''))))>=1);
  ALTER TABLE dbo.request_workflow_events
    CHECK CONSTRAINT CK_request_event_rejection_reason;
  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;
```

Sau cập nhật: chạy lại preflight, xác minh definition>=1, is_disabled=0 và is_not_trusted=0, event count/snapshot giữ nguyên, 119 CHECK, 237 FK, 44 table triggers; không disable constraints. Regression thực tế phải gồm trim/blank/1/9/10/2000/2001, rollback/no partial event, permissions, đúng action/state trên fixture được owner provision. Không coi metadata đổi là full lifecycle PASS.

Deploy/fresh install: backend/frontend đồng phiên bản; mọi target mới được dựng từ installer hiện tại vẫn cần bước manual constraint này trước nhận traffic. Script incoming tồn tại không có nghĩa tự áp dụng. Không tự sửa shared deployment hoặc SQL patches trong task này. Muốn rollback về10: trước tiên SELECT các reject/rework/fail có trimmed length1–9; nếu có, không được WITH NOCHECK, xóa hay đệm lý do để lách. Owner phải quyết định khôi phục backup/policy với bảo toàn dữ liệu. Nếu không có dữ liệu mới vi phạm, owner có thể thay lại constraint trong transaction với WITH CHECK>=10; phối hợp rollback validation UI/API. Không rollback chỉ app để che khác biệt contract.

### X10. Documentation reconciliation

| Nguồn / mâu thuẫn thật | Quyết định áp dụng |
| --- | --- |
| Original Report3/HotelOps_SRS_DRAFT GBR-012≥10 vs incoming helper nonblank | Owner trả lời mới supersedes trong scope Compact; không tự coi journal là approval; X9 |
| docs/SRS_HotelOps.md tự ghi đặc tả source-derived, chưa customer-approved; docs/srs inventory FR-SUP-001/002/003 và FR-REQ-003 còn legacy A/auto issue/auto consume/delayed auto return/allocation refill | Giữ docs incoming như lịch sử/reconciliation; current WarehouseV3+S/T owner fixed9/manual receipt/use/return/directkeeper là authority. Không đưa legacy automation trở lại source |
| docs/ui/compact-ux.md ghi restriction support ngoài overlap/overload từ06/12 vs incoming10/12 support rules | Attachment hiện tại yêu cầu giữ incoming Dispatch; apply current support evaluator, ghi rõ supersession ở X5/X7 |
| docs/srs maintenance/assets mô tả catalog/asset cũ vs U/V | Giữ U/V modal/preview/dynamic types, UC-064 global admin/UC-065 branch OM; không thêm grants |
| Original SRS/Change Notes có role/pending revisions lịch sử | Current explicit scope/capability và code authorization đã review thắng phần draft xung đột; không invent UC/status/permissions |
| Incoming SDS/implementation records | Dùng để đối chiếu architecture/endpoints, không dùng historical test counts hoặc data mutations làm evidence lượt X; không chạy scripts theo journal |

Không sửa nghiệp vụ trong SRS chính thức hoặc ghi đè A–W. Đã xử lý 2.464 lỗi whitespace do diff-check báo trong 52 documents/artifacts incoming; Markdown hard breaks được biểu diễn bằng backslash khi cần, không đổi nghiệp vụ. Các script lịch sử trong danh sách này chỉ đổi khoảng trắng/EOF, không thực thi. Manifest tại X14 phân biệt các normalization với source integration.

### X11. Regression results trên source cuối

| Kiểm chứng | Kết quả | Evidence / phương pháp |
| --- | --- | --- |
| dotnet restore HotelOps.slnx | PASS | restore.log; dependencies up-to-date |
| dotnet build HotelOps.slnx | PASS,0warning/0error | build-final.log |
| Full backend | 635total: 467PASS/168SKIP/0FAIL | backend-full-final.log; no fixture environment |
| Focused backend | 132total: 96PASS/36SKIP/0FAIL | backend-focused-final.log; Dispatch/roles/text/kit/material/room/assets/access/contracts |
| New SQL mutation tests | NOT_RUN | No admitted isolated fixture; no redirects/grants/schema changes |
| Frontend build | PASS,2existing SignalR annotation warnings | frontend-build-final.log |
| Full frontend | 3888total: 3887PASS/1SKIP/0FAIL | frontend-full.log; final source hashes unchanged |
| Focused browser | 52PASS/0FAIL | frontend-focused-final.log; nine requested test files + new test within existing file |
| Vietnamese validation script | PASS | frontend-validation-final.log; local Vite5198, every API intercepted |
| Compact CI | 86PASS/0FAIL | compact-verified.log; earlier compact-final85PASS/1CANCELLED timeout retained, not PASS |
| Deployment unit tests | 16PASS/0FAIL | deployment-tests.log; pure renderer/tests; no scripts applied |
| Current DB SELECT | PASS metadata; short reason mismatch retained | database-contract.log; database-dispatch-catalog.log; SchemaGate metadata SELECT returns1 |
| Historical EF SELECT | PASS read-only; root cause unconfirmed | historical-ef-select.log; not service execution |
| Git checks | PASS | No unresolved index stages; diff checks; 173 owner hashes; A–W preserved; rechecked after staging report |

Evidence labels: SOURCE_REVIEW = so source/contracts, UNIT_TEST = pure/query translation/runtime unit không database connection, UI_MOCK = browser/DOM với intercepted API, SQL_ROLLBACK/SQL_COMMITTED = không chạy mới, HTTP_INTEGRATION/BROWSER_E2E = không chạy business chain mới. Frontend build vẫn hai SignalR PURE annotation warnings cũ. Full backend conditional skip không thành PASS; SQL lịch sử S/T/U chỉ tham chiếu khi source/contract còn áp dụng.

Lượt first frontend build bị sandbox/esbuild Access denied, retry ngoài sandbox PASS; không đổi package/config/execution policy. Lượt full frontend đầu bị chủ động dừng sau owner chốt policy và source cuối thay đổi; không tính hoàn tất, log output cuối dùng lượt mới. taskkill cây process test riêng trả128 do vài child đã tự kết thúc, root test đã dừng; không dừng host owner. Không có validation failure bị giấu thành PASS. Lỗi shell đọc wildcard PowerShell được sửa bằng glob rg/lệnh đúng; không liên quan code production. Diff-check đầu fail do imported whitespace, được sửa và kiểm lại, không tắt whitespace checks.

Lượt Compact trước có 85 PASS, 0 FAIL và 1 CANCELLED do bài rendered Dispatch vượt timeout 60 giây. Bài đó đã PASS trong focused suite; chạy lại nguyên lệnh Compact trên cùng source đạt 86 PASS, 0 FAIL, 0 CANCELLED. Giữ cả log lỗi `compact-final.log` và log chạy lại `compact-verified.log`; không tăng timeout, bỏ test hoặc kết luận chắc chắn nguyên nhân là tải máy.

168 backend skips được phân loại theo reason thực tế:

| Reason thực tế | Số |
| --- | --- |
| Requires isolated HotelOpsCompactV3Test database; never production. | 92 |
| Run Test-Worker.ps1 against an isolated API fixture database. | 1 |
| Requires the authorized FinalDB-derived dispatch rollback clone. | 31 |
| Requires an isolated TaskSupplies clone with the owner-approved receipt fixture. | 5 |
| Requires a backed-up, isolated audit clone via HOTELOPS_SHIFT_NOTICE_TEST. | 1 |
| Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone. | 7 |
| Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. | 15 |
| Requires the dedicated dispatch concurrency clone; uniquely tagged fixtures are committed. | 4 |
| Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency. | 7 |
| Requires an explicitly isolated V3 + Dispatch + Cycle baseline; set both test connections to that fixture. No schema provisioning. | 3 |
| Run Test-Backend.ps1 -MaintenanceLead against an isolated API fixture. | 1 |
| Requires an isolated HotelOpsCompactWorkdayTestAccount database. | 1 |

<details><summary>Đủ tên và lý do 168 skipped tests của lượt X</summary>

| Test | Skip reason |
| --- | --- |
| HotelOps.Compact.Tests.WorkdayCandidateTests.RecoveredMaintenanceStaffCanJoinRemainingShiftWithoutBackdatingTheirRoles | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.WorkerIntegrationTests.RecurrenceAndLowStockAreCommittedOnceAcrossRepeatedTicks | Run Test-Worker.ps1 against an isolated API fixture database. |
| HotelOps.Compact.Tests.WorkdayTargetRoleDatabaseTests.ManagerGrantDoesNotPreventAssignmentThroughEmployeeRole | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.WorkdayTargetRoleDatabaseTests.LegacyManagerTemplateRejectsSingleAndBatchAssignmentsButRetainsHistoryAndCancellation | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.WorkdayTargetRoleDatabaseTests.ManagerMayConfigureStaffButCannotCreateOrReactivateManagerTemplate | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.TaskSupplyDatabaseTests.AcceptanceConsumesFullNormOnceAndCompletionAfterShiftDoesNotChargeAgain | Requires an isolated TaskSupplies clone with the owner-approved receipt fixture. |
| HotelOps.Compact.Tests.SupervisorHandoverDatabaseTests.PendingSupervisorRequestBlocksAcceptanceStartAndLegacyHandoverWithoutConsumption | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.ShiftAccessNoticeDatabaseTests.OldShiftAndPendingReturnAreExplainedWithoutChangingCommandAuthorization | Requires a backed-up, isolated audit clone via HOTELOPS_SHIFT_NOTICE_TEST. |
| HotelOps.Compact.Tests.ReplenishmentReceiptDatabaseTests.ApprovedMixedReplenishmentReceivesOnceWithoutClassifyingAssetsAsConsumables | Requires an isolated TaskSupplies clone with the owner-approved receipt fixture. |
| HotelOps.Compact.Tests.Note2511TransferDatabaseTests.SourceManagerApprovesAndPartialReceiptKeepsShortageInTransit | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.Note2511MaintenanceDatabaseTests.SuccessfulRepairQueuesHousekeepingInspectionWithoutReleasingRoom | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.Note2511MaintenanceDatabaseTests.MaintenanceHandoverBlocksAcceptanceAndAssignmentRechecksCurrentShift | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.Note2511MaintenanceDatabaseTests.FailedRepairStaysReadableAndManagerReplacementRequestsRoomInspection | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.Note2511DatabaseTests.SixOperationalRolesRequireActualCurrentBranchAttendance | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.Note2511DatabaseTests.ReceiptPostsOnceRejectsStaleVersionAndRollsBackFixture | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.Note2511DatabaseTests.ConsumableRefillRejectsPartialIssueAndRecordsFullIssueOnce | Requires an isolated TaskSupplies clone with the owner-approved receipt fixture. |
| HotelOps.Compact.Tests.MissingItemsWorkflowDatabaseTests.ActualServicesPlaceOnceBatchAtomicallyVerifyAndRouteMissingAssets | Requires an isolated TaskSupplies clone with the owner-approved receipt fixture. |
| HotelOps.Compact.Tests.MissingItemsDatabaseTests.WholeDirtyHandoverPreservesSourceButPartialTransferMakesRemainderUnreportable | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.MissingItemsDatabaseTests.PendingReportProtectsDirtyAndConfirmedCorrectionLeavesCleanAndOtherTaskUntouched | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.MissingAssetClosureTests.PurchaseRejectionDeliveryReinspectionAndClosureUseActualRegisteredAssets | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.MissingAssetClosureTests.PassedAssetInspectionRetainsExplicitSafetyHold | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.MaintenanceExecutionDatabaseTests.RealPhotosGateBothOutcomesAndFailureRoutesThroughLeadToManager | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.MaintenanceExecutionDatabaseTests.ShiftEligibilityIdleOrderAndSupervisorHandoverAreEnforcedInSql | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.LegacyCleaningShiftDatabaseTests.CurrentShiftConsumesFullNormForPreviouslyStartedCleaningAndPreservesHistory | Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone. |
| HotelOps.Compact.Tests.InternalRequestConfigurationDatabaseTests.ConfigurationPersistsRoutingAndRejectsWrongDepartmentOrMissingDescription | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.HousekeepingRosterDatabaseTests.PersonnelRosterRetainsPreviousDateForOvernightDuty | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.HousekeepingRetiredTemplateRuntimeTests.RetiredExpiredDutyAllowsExistingWorkToPauseAndResumeButNeverNewDispatch | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchSupportTests.LocalUnstartedAndAcceptedWorkMustStartBeforeSupportAndOnlyOneSupportFits | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchSupportTests.EveryUnfinishedSupportStateBlocksAnotherAndCompletionReleasesIt | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchSupportTests.HeldLocalJobAndUnresolvedOtherFloorJobCannotQualifyAsRunningLocalWork | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchSupportTests.CancellationAndReassignmentAwayReleaseSupportCapacity | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchSupportTests.PendingSupportReworkBlocksAnotherButRunningLocalReworkQualifies | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchSupportTests.StaleCandidateCannotReassignSecondSupportAndReportsSelectedEmployeesBlocker | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchSupportTests.SupportFromPreviousDutyStillBlocksAfterCurrentFloorPairChanges | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.ReassignmentForecastUsesSelectedDurationAndCountsTargetExactlyOnce | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.ReassignmentSupportIsAllowedDuringOverlapOnReadAndWrite | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.SupportReassignmentUsesHypotheticalTargetAndPersistsNewProvenance | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.PersonalBoardKeepsOvertimeCurrentAndAcceptedNextWithOnlyRecordedFloorScope | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.LegacyPersonalWorkKeepsIdsWithoutInventingFloorProvenance | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.ManualSupportReassignmentRemainsAllowedAfterOriginalPairBecomesAvailable | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.ReassignmentRetainsQueueArrivalAndDoesNotRequeueOtherAssignments | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchReviewTests.OvertimeSupportWorkKeepsOriginalDutyPairRatherThanSupportedRoomFloor | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.AcceptedNextWorkBlocksThirdButForecastStillProjectsSequentialQueue | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.ReassignmentAndCancellationReleaseSlotsUsingPersistedAssignments | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.RevokedRoleExpiredMembershipAndInactiveAccountAreExcludedFromSqlCandidates | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.PendingInspectionDoesNotConsumeCleaningSlotAndHistoricalDeadlineIsUnchanged | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.WrongFloorAndForeignRoomAreRejectedAndPersonalBoardContainsOnlyOwnPairAndStaff | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.SqlSnapshotAt0020UsesCurrentFinish0030AndOvernightCutoff0050 | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.WorkdayRequiresCanonicalBranchFloorPairBeforeSavingDuty | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.SixtyMinuteOverlapAllowsManualSupportWithEligibleHelper | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.ManualAssistanceAllowsAvailableLocalPairAndPersistsOriginalDuty | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.FutureShiftDoesNotDispatchUntilStartedAndSameEmployeeCannotOverlap | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.OverdueWorkBlocksNewAssignmentWithoutMovingItsDeadline | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchDatabaseTests.DispatchPersistsScheduleAndShiftProvenanceAndRejectsDuplicateTurnover | Requires the authorized FinalDB-derived dispatch rollback clone. |
| HotelOps.Compact.Tests.HousekeepingDispatchConcurrencyTests.SimultaneousSupportAssignmentsCannotSpendSingleSupportSlotTwice | Requires the dedicated dispatch concurrency clone; uniquely tagged fixtures are committed. |
| HotelOps.Compact.Tests.HousekeepingDispatchConcurrencyTests.SimultaneousSupportReassignmentsCannotSpendSingleSupportSlotTwice | Requires the dedicated dispatch concurrency clone; uniquely tagged fixtures are committed. |
| HotelOps.Compact.Tests.HousekeepingDispatchConcurrencyTests.SimultaneousAssignmentsCannotSpendSameStaffNextSlotAndRemainingTimeTwice | Requires the dedicated dispatch concurrency clone; uniquely tagged fixtures are committed. |
| HotelOps.Compact.Tests.HousekeepingDispatchConcurrencyTests.SimultaneousSupervisorsCannotAssignSameRoomTurnoverTwice | Requires the dedicated dispatch concurrency clone; uniquely tagged fixtures are committed. |
| HotelOps.Compact.Tests.HistoricalRoomAssessmentDatabaseTests.HistoricalConsumptionWithoutAuditUsesOriginalNormAfterLiveConfigurationChanges | Requires an isolated TaskSupplies clone with the owner-approved receipt fixture. |
| HotelOps.Compact.Tests.CycleTimezoneDatabaseTests.SqlGuardResolvesSupportedNamesAndStillDetectsOvernightConflicts | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.ExpiredInactiveTemplateStillAllowsExplicitAttendanceClosure | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.HousekeepingFifthNineHourDutyStillRequiresWeeklyAcknowledgement | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.CancelledOvernightDutyDoesNotBlockNextMorningAndCannotBeReactivatedOverIt | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.PreviousDayDutyAt0030CanExecuteAndDispatchAndStopsAtOne | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.HousekeepingSupervisorRetainsDailyWarning | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.NineHourHousekeepingDutyNeedsNoDailyAcknowledgementAndCountsStartDay | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.ChangedSnapshotAndStaffPermissionCannotReplaceCycle | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.FutureOrCurrentHistoricalAssignmentBlocksRetirementAtomically | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.OvernightCollisionIsExcludedByCandidatesAndRejectedByAssignInBothDirections | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.SqlTriggerRejectsOvernightCollisionInBothDirections | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.CapacityFailureOnLaterShiftLeavesWholeCycleUnchanged | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.InvalidHandoverOrCountCannotPartiallyChangeConfiguration | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.CycleDatabaseTests.ReplacementIsCompleteIdempotentAndPreservesAllFiveHistoricalAssignments | Requires the authorized HotelOpsCompactCycleTest20261207 rollback clone. |
| HotelOps.Compact.Tests.AutomaticShiftDatabaseTests.InitialKitShortageIssuesNothingAndKeepsSnapshotForRefill | Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone. |
| HotelOps.Compact.Tests.AutomaticShiftDatabaseTests.StaleInitialKitUnitDoesNotAbortShiftSynchronizationOrIssuePartialStock | Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone. |
| HotelOps.Compact.Tests.AutomaticShiftDatabaseTests.ScheduledStaffWaitForOldCustodyBeforeNewShiftAndOperateWithoutCheckIn | Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone. |
| HotelOps.Compact.Tests.V3IntegrationTests.AssetAutomaticRejectsInvalidCrossBranchAndUnauthorizedBeforeMutation | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.V3PreviouslyStartedCleaningUsesActualCurrentHoldingsAndPreservesOtherWorkHistory | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.DirectWarehouseToRoomReusableMoveRequiresApprovedRequest | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.WriteOffBranchOmApprovesWithoutConfigurationPermissionOrStockMovement | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.PartialReusableReturnRequiresPhysicalStorekeeperConfirmationAndKeepsDirtySeparate | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.AssetAutomaticHistoryStalePreviewAndImmutableCode | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.StartedReworkCanRecordActualUseAfterShiftAndBeIndependentlyInspected | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.WriteOffOmCannotApproveOwnProposal | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.DirectIssueWithoutSourceCannotPostOrMoveStock | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.RoomHistoryReadsActualFixedAssetsAndReusablePositions | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.V3ActualConsumptionHistorySurvivesRoomCapacityChangeAndRemainsReadOnly | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.BulkMultipleRoomsPartialDeliveryRetryAndRemainingIssuePreserveExactQuantities | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.WriteOffDecisionRequiresActiveSessionRoleMembershipAccountAndBranch | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.TargetQuantityRecheckedAtPostingAfterAnotherRoomDelivery | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.DirectIssueAgainstPendingRequestCannotPostOrMoveStock | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.WriteOffOmRejectionReleasesReservationAndCannotBePhysicallyPosted | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ShiftFilterHandoverUsesDocumentBranchDespiteCrossBranchWorkIdCollision | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ExecutionMaintenanceReceivedMaterialsUsedOnceAndRemainderReturned | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.BulkAssetRegistrationPreservesIdentitiesAndCreatesNoStock | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyKeeperFullPartialRejectPhysicalRoomAndHistory | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ManualPartialReceiptCreditsOnlyAcceptedBatchesAndRetryDoesNotMoveStock | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentEmployeeReceiptWithSameKeyCreditsHoldingExactlyOnce | Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency. |
| HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyCatalogSqlDiagnosticAndRepeatedOptions | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.WriteOffOmApprovalReservesQuantityAndOnlyKeeperPhysicallyPostsOnce | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ExpiredWarehouseBatchesCannotBeIssuedDespitePositivePhysicalStock | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsOutstandingDoesNotDoubleCountPartialApprovalAndPostedIssue | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.WriteOffDecisionRejectsOtherRolesAndOtherBranchOm | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.RequestPartialApprovalAndPhysicalRoomIssueAreSeparateAndIdempotent | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.FullApprovalRejectsOverIssueAndEmployeeCannotPost | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsGenericDocumentCannotBypassLifecycleRouting | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ManualReusableReceiptKeepsOutstandingInTransit | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ManualPartialReturnRequiresStorekeeperAndPreservesRemainingHoldings | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.WriteOffHistoricalDecisionMovementCannotBePostedAgain | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.AssetAutomaticBulkAddTargetCountsFaultyAndAboveTarget | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentDuplicateIssuePostsCannotExceedApprovedQuantity | Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency. |
| HotelOps.Compact.Tests.V3IntegrationTests.BaselinePreservesFiveActiveCategoriesThirtyItemsAndSeparateAssets | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.QuarantinedHeldBatchCannotBeUsedForCleaning | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.BulkRoomTargetRequestsReuseDocumentsAndRetryWithoutMovement | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.PersonalKitFixedNineTargetsWithoutNormsOrAssignmentsValidateAndReplay | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplySupervisorScopeAndGenericLinesAreRevalidated | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.DirectIssueSplitLinesCannotExceedApprovalInAggregate | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsRejectForeignWarehouseAndFractionalReusableAndPreserveCatalog | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.StartedCleaningCanConfirmZeroUseAfterShiftButCannotRequestNewMaterials | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.AssetAutomaticSinglePreviewIdentityHistoryAndNoInventoryChanges | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsRequireCurrentDutyAndRejectRoomDestinationForOrdinaryStaff | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.OutOfShiftStorekeeperCannotConfirmManualReturn | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ReceiptDraftDoesNotMoveStockUntilStorekeeperPosts | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ExpiredHeldBatchCannotBeConsumedAndPartialReturnRemainsExpired | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ExecutionCleaningActualMaterialsPhotoAndIndependentInspection | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentDuplicateReceiptPostsCreditWarehouseExactlyOnce | Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency. |
| HotelOps.Compact.Tests.V3IntegrationTests.MaintenanceFailedIndependentInspectionReopensActualRepairAndAcceptsAdditionalUse | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsMixedCoordinationPreservesInventoryAndReplaysAllGroups | Requires an explicitly isolated V3 + Dispatch + Cycle baseline; set both test connections to that fixture. No schema provisioning. |
| HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyManagersCreateSingleAndMultipleWithoutGeneralGrants | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyKeeperCannotSelfApproveAndExpiredSessionCannotUseCapability | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.AssetAutomaticDepartmentsManualNameAndNonRoomLocation | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ReworkActualUseIsSeparateFromParentAndRetrySafe | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.AssetTypesDuplicateNormalizedInvalidImmutableAndInactive | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.RoomReportsUseActualAssetsWithoutSupplyConfigurationAndReusableRoomPositions | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsRoutingRejectsMaintenanceAndInvalidCoordinationWithoutDocuments | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ReusableReplacementRequiresApprovalAndPhysicalIssueBeforeRecoveryAndInspection | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentDistinctIssuesCannotSpendSameApprovedQuantityTwice | Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency. |
| HotelOps.Compact.Tests.V3IntegrationTests.ReusableCustodyAppearsOnceAcrossTwoManuallyReceivedShiftAllocations | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.CrossBranchRoomAllocationRejected | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyHkCannotGenericBulkInheritApproveOrIssueAndOnlyReadsOwn | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ShiftFilterReturnUsesRequestedAuditBranchDespiteCrossBranchWorkIdCollision | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.GeneralRoomIssueBatchUsesExistingIncidentWorkflowWithoutObjectOrStock | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.LegacyNoAuditConsumptionUsesExistingInactiveSnapshotAndRejectsMissingUse | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.RoomSupplyAssignedHkCreatesSeparateRoomDocumentDirectKeeperAndReplays | Requires an explicitly isolated V3 + Dispatch + Cycle baseline; set both test connections to that fixture. No schema provisioning. |
| HotelOps.Compact.Tests.V3IntegrationTests.ActualReceivedUseDeductsHoldingOnceWithoutWarehouseMovement | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.CleaningMaterialAcceptanceWithNoConfiguredNormDoesNotCreateInitialAllocation | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.V3MissingBatchUsesActualIssuedRoomCustodyAndIndependentVerification | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.WorkdayStartsWithoutAllocationAndRepeatedSynchronizationNeverMovesStock | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.EmployeeCannotApproveAndStorekeeperCanRejectWithoutStockMovement | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.V3ManualReusableReturnsSegregateConditionsReservePendingDisposalAndKeepNewReceipts | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.AssetTypesGlobalAuthorityDynamicTypeAndRegistrationNoInventory | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.PartialReturnAcrossTwoActualReceiptBatchesPreservesOriginAndLedger | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ExecutionMaintenanceWithoutMaterialsRequiresPhotoAndMovesNoStock | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentRoomTargetRequestsCreateOnlyOnePendingAllocation | Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency. |
| HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentRoomTargetPhysicalIssuesCannotExceedTarget | Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency. |
| HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsRejectRoleBranchAndInactiveAccountWithoutRelaxingAccess | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.DifferentEmployeeCannotReceiveOrUseAnotherEmployeesMaterials | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.ConcurrentApprovedIssuesCannotOversellWarehouse | Requires a dedicated, disposable isolated V3 SQL copy; these tests COMMIT for multi-session concurrency. |
| HotelOps.Compact.Tests.V3IntegrationTests.DirectIssueOverApprovedQuantityIsRejectedByDatabaseWithoutStockDelta | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.IssueCannotExceedWarehouseStock | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.PersonalKitAuthoritativePreviewRejectsTamperingAndReplaysWithoutStock | Requires an explicitly isolated V3 + Dispatch + Cycle baseline; set both test connections to that fixture. No schema provisioning. |
| HotelOps.Compact.Tests.V3IntegrationTests.PersonalMaterialsZeroHoldingsCanRequestAdditionalAndRetryWithoutIssuance | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.V3IntegrationTests.DamagedPartialReturnKeepsReadyWarehouseQuantityUnchanged | Requires isolated HotelOpsCompactV3Test database; never production. |
| HotelOps.Compact.Tests.AutomaticReusableReturnDatabaseTests.ReturnsCleanDirtyDamagedAndPendingApprovalWithoutSweepingNewerCustody | Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone. |
| HotelOps.Compact.Tests.AutomaticReturnDatabaseTests.EndedShiftReturnsCanonicalRemainderAndRetryPostsNothing | Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone. |
| HotelOps.Compact.Tests.AcceptedRecoveryDatabaseTests.RecoveryIsAtomicPreservesHistoryAndReturnsOnlyUnusedCurrentCustody | Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone. |
| HotelOps.Compact.Tests.MaintenanceWorkerTests.LeadPlanCreatesOneMaintenanceOccurrenceAcrossRepeatedTicks | Run Test-Backend.ps1 -MaintenanceLead against an isolated API fixture. |
| HotelOps.Compact.Tests.AccountManagementTests.ManagementAndResetPreserveSecurityAndRollbackOnEmailFailure | Requires an isolated HotelOpsCompactWorkdayTestAccount database. |

</details>

Một frontend skip AuthProvider vẫn cần mounted authorization revalidation; text legacy “NOT_RUN_AUTHORIZATION_REQUIRED” không phải quyền đang chờ. Các tests browser khác đã chạy. Không cộng focused/Compact vào full total vì có overlap.

### X12. Business flow matrix BF01–BF20

W3 vẫn chứa normal/alternative/exception, actor/state/effects/audit của20BF. Bảng sau đối chiếu source hiện tại và dependencies merge; không tăng số BF hoặc coi validation group là BF21. Mọi workflow giữ wrong actor/branch/state/version/quantity/evidence/stock/transaction/retry guards theo contract thực; concurrency chỉ ghi verified nếu thật sự chạy.

| BF | Flow | Changed source / preservation review | Executed / applicable evidence | Remaining limitation |
| --- | --- | --- | --- | --- |
| BF01 | Workday / Overnight | Workday scheduling/service và floor UI mới; manual supply Start/End không đổi | UNIT_TEST: target role/overnight; UI_MOCK: cycle/floor/manager | Current start→work→end/retained holdings SQL; new manager API SQL skipped |
| BF02 | Fixed initial kit | InitialKit/ledger/accounting không đổi; source review version/pipeline/holdings | UNIT_TEST: PersonalKitPolicy; UI_MOCK: read-only9/pending/tamper/error; SQL_ROLLBACK historical S/T/U | Current condition joins/full issue→receive→use→return; concurrency |
| BF03 | Additional24 | Minlength local và message đồng bộ; backend classifier/stock guards giữ | UI_MOCK current includes short/blank reason, categories/key/retry; UNIT_TEST classifier | Full current personal lifecycle SQL; service historic evidence không là rerun |
| BF04 | Linen coordination | MaterialCoordination/Work APIs không đổi ngoài shared reason; không inventory calls | SOURCE_REVIEW + UI_MOCK mixed/recipient; SQL tests skipped | Positive creation→completion/no-stock assertion |
| BF05 | HK assigned-room | Actual assignment/duty/turnover predicate giữ; trace incoming support authorization + SQL trigger metadata | SOURCE_REVIEW; UI_MOCK own room/context; SQL_READONLY one active assignment, zero support | Authorized cross-floor support→room MR→post positive SQL, stale/foreign variants |
| BF06 | Supervisor room | Scoped CLEANING_ASSIGN/department capability, direct keeper, target guards không đổi | UI_MOCK scoped options/progress; SQL_ROLLBACK historical manager path | Current full target/concurrent/HTTP chain; short review action SQL where applicable |
| BF07 | OM room | MR_VIEW branch capability; no generic MR grants | UI_MOCK room progress + SOURCE_REVIEW; SQL_ROLLBACK historical manager path | Current full target/concurrent/HTTP chain |
| BF08 | Mixed groups | Same Atomic transaction/lock, IDs, private room marker, LINEN work; reason input now nonblank | UI_MOCK groups/uncertain retry/rollback error; UNIT_TEST purposes | Actual multi-group rollback/replay/concurrency SQL |
| BF09 | Dispatch | Incoming EvaluateSupportLoad, selected candidate, provenance/floor owner kept | UNIT_TEST evaluator/support load; UI_MOCK owner/support/overlap/refresh | SQL support execution/assignment races skipped; full chain |
| BF10 | Inspection PASS | Inspection/readiness code unchanged; independent actor/turnover/remaining findings checked in source | UNIT_TEST rules + UI_MOCK Compact regression, historical review applicability | Current independent PASS/readiness E2E |
| BF11 | Inspection FAIL/REWORK | Parent/child/USE retained; shared reason new policy; distinguish paper vs request event | UNIT_TEST reason/rules; UI_MOCK dynamic required note | Full child rework/reinspection; request-event short reason DB mismatch |
| BF12 | Maintenance no materials | Assigned execution/report/attachments/no kit requirement unchanged | SOURCE_REVIEW + existing UNIT_TEST/UI_MOCK regression | Incident→repair result→condition/readiness current SQL/E2E |
| BF13 | Maintenance with materials | Work-specific request, actual receipt/use/unused return/confirmation unchanged | SOURCE_REVIEW + UNIT_TEST/UI_MOCK materials/retry | Current physical chain/evidence/condition; short review event mismatch |
| BF14 | Ordinary IR | Work create/process/complete/history unchanged; required text/recipient retained | SOURCE_REVIEW + UI_MOCK validation; no current stock delta assertion | AC18 NOT_RUN; positive SQL no-stock and terminal flow |
| BF15 | Write-off/disposal | Keeper proposal→OM decision→independent physical confirm; reservation/accounting unchanged | SOURCE_REVIEW + UI_MOCK OM/keeper rules; historical evidence scoped | Current approval/physical confirm/reject SQL and races |
| BF16 | Dynamic asset types | Global admin only; immutable code/duplicate/type dependencies unchanged | UI_MOCK current admin/OM controls; UNIT_TEST; SQL_ROLLBACK U historical | Full HTTP/concurrent catalog lifecycle; no new runtime OM update/deactivate |
| BF17 | Single asset | Local preview/auto code/name/department/events unchanged; incoming action reason retained | UI_MOCK current; SQL_ROLLBACK U identity/no-stock historical, AC23 applicable | HTTP/SQL new target; concurrent code and downstream repair |
| BF18 | Bulk asset | Local filters/add/target/identity/preview/idempotency retained | UI_MOCK current bulk/retry; SQL_ROLLBACK U historical | Multi-session target/code race and HTTP final chain |
| BF19 | New type→repair | No type allowlist; real asset IDs through incident/repair; unchanged service core | SOURCE_REVIEW + U partial SQL catalog→asset; current UI_MOCK registration | AC119 full dynamic-type incident→repair→history current chain |
| BF20 | PMS/Booking | PMS auth/key/room events/turnover source unchanged; existing app hook coexists | SOURCE_REVIEW + UNIT_TEST access/contracts + UI_MOCK refresh | External simulator/API/browser sync not run |

**20 source reviewed/reconciled,20 partially verified,0 full E2E;20 còn thiếu ít nhất một đoạn end-to-end.** “Partially” và “blocked E2E” chồng lấn, không phải40flows. BF04/05/08 thiếu SQL positive; BF19/20 thiếu downstream/external chain; phần còn lại thiếu current physical/HTTP/concurrency theo W/X. New short-reason SQL blocker áp dụng ở event actions tương ứng, không thành AC121.

### X13. Acceptance matrix AC01–AC120

| AC | Requirement | Previous W | Merge impact / evidence applicability / new verification | Final X | Remaining limitation / historical evidence |
| --- | --- | --- | --- | --- | --- |
| AC01 | Initial fixed9 zero holdings | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL: preview/tamper/replay/pending với 9 targets và 0 assignments; không phải full lifecycle. Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC02 | Start không issue | BLOCKED | BF01, BF02, BF09; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Chưa current SQL start→work; assert không stock/initial khi start.BF01/02/09. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC03 | Request không stock | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL initial/additional no stock hoặc allocation mới; SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC04 | Keeper approve/post integrated | BLOCKED | BF02, BF09; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1/B3:Partial approve/post service SQL U PASS; thiếu full integrated request→issue chain và concurrency. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC05 | Employee receipt | BLOCKED | BF02; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Actual employee receipt trên current contract, chỉ nhận đúng issued/owner/batch; không SQL mới. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC06 | Partial/no double stock | BLOCKED | BF02; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1/B3:Partial receipt/transit/no double stock delta và samekey multi-session chưa current SQL. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC07 | Additional V3 | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: 5 SQL tests + browser additional; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC08 | Eligible 403 sửa đúng | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Zero-holdings SQL options, không allocation prerequisite; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC09 | Unauthorized 403 | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Role/branch/account/duty SQL tests; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC10 | Không loop | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: 400/403, 20 events + focus; một read trước retry; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC11 | Loading/error Việt | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Focused browser; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC12 | Own workspace | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Browser holdings/handovers/history; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC13 | Other-user holdings deny | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL Supplies.List other user 403; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC14 | Technician không HK form | PASS | BF03, BF13; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: UI no fetch + service 403; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC15 | Maintenance có vật tư | BLOCKED | BF13; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1/B4:Assigned repair request→issue→actual receipt/use/return→report toàn chuỗi chưa chạy. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC16 | Maintenance không vật tư | BLOCKED | BF12; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1/B4:No-material repair execution/evidence/result/readiness SQL chain chưa chạy. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC17 | Personal/room tách | PASS | BF05; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL personal/no ReceivingRoom + room deny; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC18 | Ordinary request no stock | NOT_RUN | BF04, BF14; SOURCE_REVIEW Work unchanged; no runtime stock assertion | NOT_RUN | B2:Ordinary IR create→submit→process→complete trước/sau inventory documents/movements/holdings chưa execute.W chỉ SELECT existing COMPLETED record và source review, không PASS. Không nâng; AC18 còn thiếu before/after stock. |
| AC19 | Supervisor/OM tạo room request và thủ kho physical issue | PASS | BF06, BF07; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL: cả hai vai trò tạo single/multiple add không MR_CREATE; keeper full/partial/reject; post một phần tăng room IN_USE, không staff balance; UI scoped options không ROOM_VIEW. Target guard giữ source/Compact, chưa race target SQL. Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC20 | Năm nhóm đúng | PASS | BF03; SOURCE_REVIEW + SQL_READONLY metadata/catalog và Git integrity; historical evidence scoped | PASS | T/S historical evidence: SELECT 5/30 + SQL options/category + Stock browser; SELECT/HASH/SQL SELECT không đóng băng database hoặc thay lifecycle SQL. |
| AC21 | Catalog unchanged | PASS | BF03; SOURCE_REVIEW + SQL_READONLY metadata/catalog và Git integrity; historical evidence scoped | PASS | T/S historical evidence: Read-only SELECT và task scope; SELECT/HASH/SQL SELECT không đóng băng database hoặc thay lifecycle SQL. |
| AC22 | Stock filters/paging | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: 60-row browser regression; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC23 | Đăng ký tài sản không đổi inventory/stock | PASS | BF17, BF18; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | SQL_ROLLBACK U: single, bulk, dynamic-type tests so full rows11 tables+ITEM_CATEGORY; source49/49khớp.W tái đánh giá evidence, không SQL mới; W9. Không nâng thành HTTP/concurrent/full repair. |
| AC24 | Bulk identities UI | PASS | BF18; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Compact component tests, không concurrency SQL; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC25 | Vietnamese labels | PASS | BF01–20; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Browser status/conditions/categories; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC26 | Room data display | PASS | BF19, BF20; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Browser identities/conditions/events; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC27 | End no-auto-return SQL | BLOCKED | BF01; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Current end/continuation guards và remaining holdings không tự return chưa SQL lifecycle. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC28 | Overnight runtime | PASS | BF01; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Existing overnight runtime unit + Compact; không live ca; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC29 | Inspection/REWORK E2E | BLOCKED | BF10, BF11; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Cleaning→independent inspection PASS/FAIL→REWORK child→reinspect/readiness chưa integrated SQL/E2E. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC30 | PMS/Booking E2E | BLOCKED | BF20; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B5:PMS/Booking external APIkey/real transport/stay transitions/readiness/replay chưa chạy; UNIT/UI only. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC31 | Branch/warehouse/department scope deny | PASS | BF03, BF06, BF07; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL personal foreign branch/warehouse; supervisor other branch và room DepartmentId=null bị 403. Không chứng nhận mọi tổ hợp scope. Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC32 | OM/keeper SQL disposal | BLOCKED | BF15; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1/B3:Independent keeper→OM→physical confirm, condition/reservation/replay/race chưa current SQL. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC33 | Không live mutation | PASS | BF01–20; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Chỉ SELECT; không start/login live; SELECT/HASH/SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC34 | Không schema/patch changes | PASS | BF01–20; SOURCE_REVIEW + SQL_READONLY metadata/catalog và Git integrity; historical evidence scoped | PASS | T/S historical evidence: Database file hash 0 khác; SELECT/HASH/SQL SELECT không đóng băng database hoặc thay lifecycle SQL. |
| AC35 | Bỏ giải thích dư | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Browser initial/additional, code review UI; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC36 | Không selector branch/kho | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Browser combobox count 0; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC37 | Resolve kho authoritative | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL unique warehouse options + resolver policy tests; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC38 | Kho ambiguous/unavailable | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Resolver conflict tests, no fallback ID; terminal error UI; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC39 | Initial tools + cleaning + six amenities | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL 9 lines theo policy thực; SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC40 | Read-only initial UI | PASS | BF02; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Không qty/checkbox/reason controls; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC41 | Server validates initial fixed targets | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL stale/tampered quantity 409, replay/pending; SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC42 | Zero holdings có thể request | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Additional SQL không allocation/holdings; initial giới hạn ở AC39/41; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC43 | Usable holdings reduce kit | BLOCKED | BF02; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Formula UNIT PASS; actual usable vs damaged/expired/quarantined/reserved holdings joins chưa đủ SQL. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC44 | Covered holdings không cấp thừa | BLOCKED | BF02; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Covered UNIT/UI PASS; actual current holdings/pipeline đủ khiến no additional issuance chưa SQL đầy đủ. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC45 | Outstanding không cộng trùng | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL requested6→approved4→ posted 2 giữ pipeline 4; receipt retest vẫn thiếu. Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC46 | Initial no stock/holdings | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL counts trước/sau không đổi; SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC47 | Năm category tabs | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Actual category DTO + browser five labels; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC48 | Group/eligibility filters | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL catalog subset, policy lifecycle tests, browser per-ID grouping; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC49 | Table alignment | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Actual CSS browser 44px rows/18px checkbox, mobile screenshot; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC50 | Select-all current only | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Cross-category browser payload; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC51 | Indeterminate | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: DOM property assertion; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC52 | Selections/qty qua tab | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: 0.125 Lít giữ sau đổi tab, item khác không đổi; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC53 | Combined summary | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: 3 selected → bỏ current category còn 1; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC54 | Only selected payload | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Browser payload chỉ Dầu gội 2; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC55 | Invalid quantity/duplicates | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL empty/zero/duplicate/precision/fractional reusable deny; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC56 | Submit lock/idempotency | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL same-key replay/different-payload reject + UI uncertain retry; chưa race multi-session; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC57 | Terminal403 no loop | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Focused/Compact terminal event test; SQL/UNIT/UI/CI (phạm vi mô tả) Mock API; không SQL/E2E. |
| AC58 | Overnight original date | PASS | BF01; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Runtime unit + 08/12/2026 browser format; không browser clock identity; SQL/UNIT/UI/CI (phạm vi mô tả) Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC59 | Integrated manual lifecycle | BLOCKED | BF02, BF09, BF13; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Full current manual receive→use→partialreturn→confirm→end thiếu admitted fixture. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC60 | No DB/schema/patch/permission changes | PASS | BF01–20; SOURCE_REVIEW + SQL_READONLY metadata/catalog và Git integrity; historical evidence scoped | PASS | T/S historical evidence: Task command scope + hashes; SELECT/HASH/SQL SELECT không đóng băng database hoặc thay lifecycle SQL. |
| AC61 | MOP/CLOTH lifecycle/UOM | PASS | BF02; SOURCE_REVIEW + SQL_READONLY metadata/catalog và Git integrity; historical evidence scoped | PASS | T/S historical evidence: Live SELECT REUSABLE/P0-EACH + policy eligibility; SELECT/HASH/SQL SELECT không đóng băng database hoặc thay lifecycle SQL. |
| AC62 | Glove lifecycle/UOM | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | Historical SELECT CONSUMABLE/PAIR; SQL_ROLLBACK U request/approve/post và fixed9 preview đúng4đôi.W không chạy SQL mutation mới. Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC63 | Sáu room consumables trong fixed kit | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL đủ 6 mã thực, không đọc A; SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC64 | Target khớp policy fixed9 | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL 1/3/4/10/10/10/10/10/5; SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC65 | Initial không phụ thuộc assignment/capacity/A | BLOCKED | BF02, BF09; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Fixed9 zeroassignment SQL U PASS; thay assignment/capacity/floor trên integrated fixture và so kit chưa chạy. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC66 | Zero assignments vẫn tạo kit9 | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL actor có 0 active assignments và tạo MR thành công; SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC67 | Initial vs actual use độc lập | BLOCKED | BF02, BF11; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Initial request SQL U PASS; actual use provenance/count độc lập initial trong integrated lifecycle chưa chạy. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC68 | Không consume reusable | BLOCKED | BF02; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Reusable classifier/source guards giữ; actual current tool custody qua completion/use/return chưa SQL chain. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC69 | Used gloves không returned usable | BLOCKED | BF02; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Consumed gloves actual USE→attempt return USED vs unused condition/remainder chưa current SQL. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC70 | Giữ 30/5 | PASS | BF02; SOURCE_REVIEW + SQL_READONLY metadata/catalog và Git integrity; historical evidence scoped | PASS | T/S historical evidence: Live SELECT, SQL catalog test, không catalog write; SELECT/HASH/SQL SELECT không đóng băng database hoặc thay lifecycle SQL. |
| AC71 | Nine codes/lifecycle/UOM resolve | PASS | BF02; SOURCE_REVIEW + SQL_READONLY metadata/catalog và Git integrity; historical evidence scoped | PASS | T/S historical evidence: SELECT + SQL fixed9; SQL/SELECT SELECT không đóng băng database hoặc thay lifecycle SQL. |
| AC72 | Không cần active Group A | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL 0 active/current norms, request đủ9; SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC73 | Đổi assignment không đổi KitVersion | BLOCKED | BF02, BF09; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1:Source initial không query assignment; SQL mutation current assignment→KitVersion unchanged chưa chạy. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC74 | Missing/incompatible kit rõ lỗi | PASS | BF02; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL inactive CL-MOP warning; UI missing không covered/submit; UOM check source; SQL/UI Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC75 | 24 non-maintenance options | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL options24:13 PERSONAL+6 LINEN+5 ROOM; ROOM là document, không còn IR cho supervisor; không đồng nghĩa24 full lifecycle. Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC76 | Cả6 maintenance bị deny | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL iterate6 item IDs, không document mới; SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC77 | Chặn maintenance và generic personal bypass | PASS | BF03, BF05, BF06; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL chặn 6 maintenance ở requests; generic personal Line 17 và submit sai; thêm MT-REMOTE bị chặn ở manager room Line/options. HK specialized ROOM gồm 5 món chỉ cho own work, positive current SQL chưa chạy. Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC78 | Linen6 gửi trực tiếp keeper qua INTERNAL_REQUEST | BLOCKED | BF04; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B2:Linen6 options/negative validation PASS U; actual IR create/submit/recipient/process/complete chưa integrated SQL. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC79 | Linen intent không tiêu hao | BLOCKED | BF04; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B2:Linen positive completion before/after stock/USE delta chưa SQL, source no-stock không thay assertion. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC80 | Linen không tạo inventory/laundry giả | BLOCKED | BF04; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B2:Linen positive before/after holdings/reusable/clean availability/laundry invariants chưa SQL. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC81 | RM-SLIPPER đúng consumable route | PASS | BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SELECT PAIR/CONSUMABLE; SQL personal MR không room/stock; SQL/SELECT Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC82 | HK own-work ROOM gồm 5 món tạo MR trực tiếp keeper | BLOCKED | BF05; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B2:AssignedHk positive test SKIP; own current work→ROOM MR→keeper→physical room chain chưa chạy. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC83 | ROOM không vào personal holdings | BLOCKED | BF05; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B2:Manager room SQL no staff PASS U; HK assigned-room full chain chưa kiểm personal holding invariant. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC84 | HK room context theo assignment/duty/turnover | BLOCKED | BF05; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B2:Current positive/negative assignment+duty+department+turnover joins còn thiếu; UI/source không là runtime. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC85 | HK không bypass generic/inherited/bulk/issue/history | PASS | BF05, BF06, BF07; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL chặn generic direct/inherited/bulk, ISSUE create, approve request người khác và đọc history người khác; manager scope deny. HK self-approve/derive/post giữ source guards, chưa kiểm positive assigned-room chain. Không cho client tự bật capability. Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC86 | Mixed PERSONAL/LINEN/ROOM đúng workflow | PASS | BF04, BF08; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Policy+browser:PERSONAL document, ROOM document, LINEN work; IDs/purpose riêng, không supervisor recipient. Chỉ unit/mock. Mock API; không SQL/E2E. |
| AC87 | Mixed all-or-none, không false success | BLOCKED | BF04, BF08; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B2/B3:Mixed integrated test SKIP; actual all-or-none rollback/midwrite failure chưa execute; mock/source insufficient. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC88 | Mixed replay không tạo duplicate | BLOCKED | BF04, BF08; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B2/B3:Personal/bulk replay SQL U PASS; actual mixed replay/multi-session chưa execute. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC89 | Select-all loại maintenance/disabled | PASS | BF03; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Browser disabled row/maintenance excluded, chọn current only; UI Mock API; không SQL/E2E. |
| AC90 | Selections/quantity/room context giữ | PASS | BF03, BF05, BF08; UI_MOCK current focused/Compact; lý do ngắn/blank/message được test mới | PASS | T/S historical evidence: Focused browser+Compact:cross-category, authoritative room/work, no roomRecipientId; uncertain retry khóa payload/key. Mock API; không SQL/E2E. |
| AC91 | Expanded catalog không thay initial9 | PASS | BF02, BF03; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: SQL options24, initial9 fixed; không lấy additional làm initial; SQL Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC92 | Manual lifecycle invariants | BLOCKED | BF02, BF03, BF09, BF11; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B1/B3:Request/partial approve/post/manager room post SQL U only; full physical receipt/use/return/end thiếu. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC93 | Maintenance task-specific giữ | PASS | BF03, BF12, BF13; UNIT_TEST/UI_MOCK current ở BF liên quan + SOURCE_REVIEW; SQL_ROLLBACK S/T/U historical còn đúng scenario | PASS | T/S historical evidence: Source unchanged; unit/Compact regression, không claim SQL full chain; UNIT/CI Shared reason changed; không suy short1–9 SQL PASS, không có SQL mới. |
| AC94 | Không live/schema/patch/grant/lifecycle mutation | PASS | BF01–20; SOURCE_REVIEW + SQL_READONLY metadata/catalog và Git integrity; historical evidence scoped | PASS | T/S historical evidence: Live SELECT metadata/catalog; 10 database file hashes0khác; SQL mutation chỉ rollback clone, không host/login application. SELECT không đóng băng database hoặc thay lifecycle SQL. |
| AC95 | Một primary registration action | PASS | BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: UI asset page chỉ có một + Thêm tài sản cố định Không nâng thành HTTP/concurrent/full repair. |
| AC96 | Một phòng/Nhiều phòng | PASS | BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: UI mode switch, draft/filters Không nâng thành HTTP/concurrent/full repair. |
| AC97 | Active types authoritative | PASS | BF16, BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL Types/preview; UI loại inactive khỏi selector Không nâng thành HTTP/concurrent/full repair. |
| AC98 | Authorized Administrator can create a valid new asset type through the existing reference catalog workflow. | PASS | BF16, BF17, BF19; UI_MOCK current authority; SOURCE_REVIEW Catalog/Access unchanged; SQL_ROLLBACK U historical | PASS | SQL_ROLLBACK U actual SYS_ADMIN/global MASTER_DATA_MANAGE; V correction giữ, không OM capability.W4/W9. Không cấp OM/global quyền; không có SQL mới. |
| AC99 | Duplicate/invalid types denied | PASS | BF16, BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL code/name normalized, empty/invalid code, lowercase kind validation Không nâng thành HTTP/concurrent/full repair. |
| AC100 | Ngăn actor không đủ quyền tạo ASSET_TYPE, bao gồm OM thiếu global catalog authority | PASS | BF16, BF17; UI_MOCK current authority; SOURCE_REVIEW Catalog/Access unchanged; SQL_ROLLBACK U historical | PASS | SQL_ROLLBACK U OM create403+UI_MOCK denial; update/deactivate source-only, không claim new runtime.W4. Không cấp OM/global quyền; không có SQL mới. |
| AC101 | New type selected, draft giữ | PASS | BF16, BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | UI_MOCK canManage=true:save type→refresh→select actual ID/giữdraft; không chứng minh OM được global quyền.Admin catalog→OMselect là luồng thật V; chưa browserE2E. Không nâng thành HTTP/concurrent/full repair. |
| AC102 | Type alone không asset/item | PASS | BF16, BF17, BF19; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL counts + inventory row snapshots unchanged Không nâng thành HTTP/concurrent/full repair. |
| AC103 | Default asset name | PASS | BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL và UI type/room, manual override không mất Không nâng thành HTTP/concurrent/full repair. |
| AC104 | Backend unique generated code | PASS | BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL actual register/default preview; global index; concurrency riêng AC115 Không nâng thành HTTP/concurrent/full repair. |
| AC105 | Department authoritative | PASS | BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL Room.DepartmentId active cùng branch Không nâng thành HTTP/concurrent/full repair. |
| AC106 | Missing department không arbitrary | PASS | BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL null relation error; fallback explicit; non-room actual location/department Không nâng thành HTTP/concurrent/full repair. |
| AC107 | GOOD default, condition choices giữ | PASS | BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL default GOOD; UI/source sáu choices của single cũ, không condition mới Không nâng thành HTTP/concurrent/full repair. |
| AC108 | Không fabricate optional metadata | PASS | BF17; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL null serial/purchase/warranty; UI collapsed; schema không manufacturer/model Không nâng thành HTTP/concurrent/full repair. |
| AC109 | Bulk add đúng quantity | PASS | BF18; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL ba phòng×2, asset/event riêng Không nâng thành HTTP/concurrent/full repair. |
| AC110 | Target chỉ shortage | PASS | BF18; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL preview và actual target confirm; re-preview zero Không nâng thành HTTP/concurrent/full repair. |
| AC111 | Đủ/trên target không thêm | PASS | BF18; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL existing FAULTY vẫn tính, zero/covered; UI khóa confirm Không nâng thành HTTP/concurrent/full repair. |
| AC112 | Select-all/filter persistence | PASS | BF18; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: UI floor/type/current select-all, hidden selection giữ Không nâng thành HTTP/concurrent/full repair. |
| AC113 | Preview row/totals không mutation | PASS | BF17, BF18; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL counts/snapshots; UI no writes trước confirm Không nâng thành HTTP/concurrent/full repair. |
| AC114 | Individual identity/code | PASS | BF17, BF18; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL từng ID/code, distinct codes cho batch target; manual API regression giữ Không nâng thành HTTP/concurrent/full repair. |
| AC115 | Concurrent/repeated no duplicate | BLOCKED | BF17, BF18; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B3:Sequential replay/payload conflict/historical collisions SQL U PASS; concurrent generated-code/target/multi-session chưa run. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC116 | Cross-branch/unauthorized registration | PASS | BF16, BF17, BF18; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL HK403, room foreign/invalid selection bị từ chối trước asset mutation Không nâng thành HTTP/concurrent/full repair. |
| AC117 | Actual REGISTER/audit provenance | PASS | BF17, BF18, BF19; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL asset event actor/key/condition/room, Audit Asset CREATE và batch receipt Không nâng thành HTTP/concurrent/full repair. |
| AC118 | Existing identity/condition/history giữ | PASS | BF17, BF18; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL đối chiếu original asset records và immutable code; live chỉ SELECT Không nâng thành HTTP/concurrent/full repair. |
| AC119 | Dynamic type downstream maintenance | BLOCKED | BF12, BF13, BF17, BF19; SOURCE_REVIEW dependencies + UNIT_TEST/UI_MOCK khi có trong BF; SQL test vẫn SKIP | BLOCKED | B4:U type→asset→roomdetail SQL PASS; dynamic-type incident→assigned repair→condition/history chưa integrated. Giữ blocker W; thêm short-review DB mismatch khi action ghi request event. |
| AC120 | No inventory/stock/holdings/reusable mutation | PASS | BF16, BF17, BF18, BF19; UI_MOCK assets current; SOURCE_REVIEW backend identity/registration unchanged; SQL_ROLLBACK U historical | PASS | U historical evidence: SQL JSON row snapshots11 tables + ITEM_CATEGORY trước/sau; không chỉ count Không nâng thành HTTP/concurrent/full repair. |

**120 = 90 PASS + 29 BLOCKED + 1 NOT_RUN + 0 FAIL.** Không tăng total; PASS có giới hạn method như bảng, không phải mọi normal/alternative/exception đã chạy.

Giữ evidence AC23 từ U whole-row snapshots11inventorytables+ITEM_CATEGORY vì asset registration backend core không đổi; shared reason chỉ ảnh hưởng action workflows khác, không thêm inventory call vào registration. AC98/100 admin catalog/OM deny vẫn theo U/V và current UI/authority review; không gọi OM update/deactivate/admin-only register đã có SQL mới. Changed form reason được test mới, không suy lịch sử short reason PASS. AC18 vẫn NOT_RUN: không có ordinary IR before/after stock runtime assertion mới.

### X14. Merge commit inventory và Git integrity

Final index **984paths = 980incoming paths + 3integration source/test paths (api.ts, personal-material-request.tsx, compact-post-integration.test.mjs) + report**. 52whitespace normalizations và requests.tsx conflict đã nằm trong980incoming, không cộng lặp. Recovery/main/HEAD/MERGE_HEAD đúng; 173owner files hash-identical/outside index. Không deletion. Source frontend cuối 864files giữ hash từ trước lượt full-final.

50local files đã committed ở aeca5314, không phải danh sách cần tick lại như working tree cũ:

<details><summary>Exact local implementation manifest:50paths</summary>

```text
docs/HotelOps_V3_Post_Integration_Summary.md
frontend/src/compact/api.ts
frontend/src/compact/app.tsx
frontend/src/compact/asset-bulk-registration.tsx
frontend/src/compact/asset-registration.css
frontend/src/compact/asset-types.tsx
frontend/src/compact/assets.tsx
frontend/src/compact/documents.tsx
frontend/src/compact/housekeeping-personal.tsx
frontend/src/compact/inventory-categories.ts
frontend/src/compact/material-request-history.tsx
frontend/src/compact/personal-material-request.css
frontend/src/compact/personal-material-request.tsx
frontend/src/compact/personal-materials.tsx
frontend/src/compact/personal-overview.tsx
frontend/src/compact/requests.tsx
frontend/src/compact/room-allocation.tsx
frontend/src/compact/rooms.tsx
frontend/src/compact/stock.tsx
frontend/src/compact/ui.tsx
frontend/src/compact/workday.tsx
frontend/tests/compact-assets-registration.test.mjs
frontend/tests/compact-post-integration.test.mjs
frontend/tests/compact-v3-bulk.test.mjs
frontend/tests/compact-v3-round02-materials.test.mjs
frontend/tests/compact-v3-round02-room.test.mjs
src/HotelOps.Api/Compact/Contracts/AssetRegistrationPlan.cs
src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs
src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs
src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs
src/HotelOps.Api/Compact/Services/AssetIdentity.cs
src/HotelOps.Api/Compact/Services/AssetService.AutomaticRegistration.cs
src/HotelOps.Api/Compact/Services/AssetService.cs
src/HotelOps.Api/Compact/Services/CatalogService.AssetTypes.cs
src/HotelOps.Api/Compact/Services/CatalogService.cs
src/HotelOps.Api/Compact/Services/DocumentService.MaterialHistory.cs
src/HotelOps.Api/Compact/Services/DocumentService.RoomAllocation.cs
src/HotelOps.Api/Compact/Services/DocumentService.RoomSupplyAccess.cs
src/HotelOps.Api/Compact/Services/DocumentService.cs
src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs
src/HotelOps.Api/Compact/Services/InsightService.Owner.cs
src/HotelOps.Api/Compact/Services/NotificationService.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.InitialKit.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.MaterialCoordination.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs
src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs
tests/HotelOps.Compact.Tests/PersonalKitPolicyTests.cs
tests/HotelOps.Compact.Tests/V3AssetRegistrationTests.cs
tests/HotelOps.Compact.Tests/V3PersonalMaterialTests.cs
tests/HotelOps.Compact.Tests/V3RoomSupplyAuthorizationTests.cs
```

</details>

52incoming files chỉ sửa whitespace để diff-check pass:

<details><summary>Exact whitespace normalization paths</summary>

```text
docs/reconciled-output/Report-3_Software Requirement Specification.docx.md
docs/reconciled-output/Report-4_Software Design Specification.docx.md
docs/reconciled-output/Report-5.0_Test_Documentation_Completed.docx.md
docs/sds/api.md
docs/sds/architecture.md
docs/sds/lifecycles.md
docs/sds/operations.md
docs/sds/risks.md
docs/sds/security.md
docs/sds/sequences.md
docs/sds/testing.md
docs/srs/endpoints.md
docs/srs/screen-inventory.md
docs/srs/traceability.md
output/audit/intermediate/Report-3_Software Requirement Specification.docx.md
output/audit/intermediate/Report-4_Software Design Specification.docx.md
output/audit/intermediate/Report-5.0_Test_Documentation_Completed.docx.md
output/audit/source-audit/frontend-traceability.csv
output/audit/source-audit/input-Report-3_Software Requirement Specification.docx.md
output/audit/source-audit/input-Report-4_Software Design Specification.docx.md
output/audit/source-audit/input-Report-5.0_Test_Documentation_Completed.docx.md
output/audit/source-audit/test-document-findings.csv
plans/261127-1049-srs-revision/extract-docx.py
plans/261127-1049-srs-revision/extract-images.py
plans/261127-1049-srs-revision/paragraphs.txt
plans/261127-1049-srs-revision/review-maps.py
plans/261127-1049-srs-revision/revised-paragraphs.txt
plans/261127-1049-srs-revision/update-diagrams.py
plans/261127-2210-source-output-audit/api-inventory.py
plans/261127-2210-source-output-audit/compile-findings.py
plans/261127-2210-source-output-audit/extract-binary-docs.py
plans/261127-2210-source-output-audit/frontend-traceability.csv
plans/261127-2210-source-output-audit/input-Report-3_Software Requirement Specification.docx.md
plans/261127-2210-source-output-audit/input-Report-4_Software Design Specification.docx.md
plans/261127-2210-source-output-audit/input-Report-5.0_Test_Documentation_Completed.docx.md
plans/261127-2210-source-output-audit/test-document-findings.csv
plans/261127-2210-source-output-audit/trace-tests.py
plans/261127-2210-source-output-audit/write-test-review.py
plans/261128-0007-output-reconciliation/reconcile-srs.cjs
plans/261129-2311-ready-rooms-no-log/original-readiness-view.sql
plans/261130-project-audit/plan.md
plans/261201-room-material-request/plan.md
plans/261208-1327-booking-aws-configuration/plan.md
plans/reports/backend-261127-0218-automatic-materials.md
plans/reports/backend-261127-1257-handover.md
plans/reports/database-261129-2302-reset-development-history.md
plans/reports/frontend-261127-0211-remove-material-verification.md
plans/reports/implementation-261201-room-material-request.md
plans/reports/review-261127-1459-stock-requests.md
plans/reports/source-261127-1043-linked-srs.txt
plans/reports/test-261130-1440-structure-back.md
plans/reports/test-261130-project-audit.md
```

</details>

Merge index chứa incoming changes, conflict resolutions,3additional source/test fixes và report; giữ toàn bộ legitimate automatically staged incoming. Không unstage incoming docs/scripts chỉ vì không thuộc50local files. Không stage173ownerfiles; owner dispatch patch vẫn unstaged. No accidental file deletions; local-only files còn đủ. Scan signature GitHub/AWS/OpenAI/private-key trên staged text không tìm thấy credential signature; không phải bảo đảm tuyệt đối mọi binary/historical document không chứa dữ liệu nhạy cảm. Owner vẫn cần review nội dung incoming khi commit.

<details><summary>Exact final staged merge inventory, status và path</summary>

```text
A	docs/_analysis-notes.md
A	docs/analysis-notes/code-index.json
A	docs/analysis-notes/document-index.csv
A	docs/analysis-notes/endpoint-inventory.csv
A	docs/analysis-notes/endpoints.md
A	docs/analysis-notes/entity-inventory.csv
A	docs/analysis-notes/frontend-inventory.json
A	docs/analysis-notes/schema-evidence.json
A	docs/analysis-notes/source-inventory.csv
A	docs/analysis-notes/survey-summary.json
A	docs/analysis-notes/test-inventory.json
A	docs/analysis-notes/validation.json
A	docs/coordination/hotelops-subagents.md
M	docs/database/README.md
M	docs/deployment/local-development-production.md
M	docs/HotelOps_V3_Post_Integration_Summary.md
A	docs/reconciled-output/README.md
A	docs/reconciled-output/Report-3_Software Requirement Specification.docx.md
A	docs/reconciled-output/Report-4_Software Design Specification.docx.md
A	docs/reconciled-output/Report-5.0_Test_Documentation_Completed.docx.md
A	docs/reconciled-output/Report-5.1_Unit_Test_Completed.xlsx
A	docs/reconciled-output/Report-5.2_Integration_Test_Completed.xlsx
A	docs/reconciled-output/Report-5.3_System_Test_FRs_Completed.xlsx
A	docs/reconciled-output/Report-5.4_System_Test_NFRs_Completed.xlsx
A	docs/reconciled-output/sds-diagrams/sds-image2.png
A	docs/reconciled-output/sds-diagrams/sds-image2.svg
A	docs/reconciled-output/sds-diagrams/sds-image3.png
A	docs/reconciled-output/sds-diagrams/sds-image3.svg
A	docs/reconciled-output/sds-diagrams/sds-image42.png
A	docs/reconciled-output/sds-diagrams/sds-image42.svg
A	docs/reconciled-output/sds-diagrams/sds-image44.png
A	docs/reconciled-output/sds-diagrams/sds-image44.svg
A	docs/reconciled-output/sds-diagrams/sds-image46.png
A	docs/reconciled-output/sds-diagrams/sds-image46.svg
A	docs/reconciled-output/sds-diagrams/sds-image50.png
A	docs/reconciled-output/sds-diagrams/sds-image50.svg
A	docs/reconciled-output/sds-diagrams/sds-image51.png
A	docs/reconciled-output/sds-diagrams/sds-image51.svg
A	docs/reconciled-output/sds-diagrams/sds-image55.png
A	docs/reconciled-output/sds-diagrams/sds-image55.svg
A	docs/reconciled-output/sds-diagrams/sds-image65.png
A	docs/reconciled-output/sds-diagrams/sds-image65.svg
A	docs/reconciled-output/sds-diagrams/sds-image67.png
A	docs/reconciled-output/sds-diagrams/sds-image67.svg
A	docs/reconciled-output/sds-diagrams/sds-image68.png
A	docs/reconciled-output/sds-diagrams/sds-image68.svg
A	docs/reconciled-output/sds-diagrams/sds-image69.png
A	docs/reconciled-output/sds-diagrams/sds-image69.svg
A	docs/reconciled-output/srs-diagrams/bf02-maintenance-resolution.png
A	docs/reconciled-output/srs-diagrams/bf02-maintenance-resolution.svg
A	docs/reconciled-output/srs-diagrams/bf03-supply-lifecycle.png
A	docs/reconciled-output/srs-diagrams/bf03-supply-lifecycle.svg
A	docs/reconciled-output/srs-diagrams/srs-image14.png
A	docs/reconciled-output/srs-diagrams/srs-image14.svg
A	docs/reconciled-output/srs-diagrams/srs-image22.png
A	docs/reconciled-output/srs-diagrams/srs-image22.svg
A	docs/reconciled-output/srs-diagrams/srs-image23.png
A	docs/reconciled-output/srs-diagrams/srs-image23.svg
A	docs/reconciled-output/srs-diagrams/srs-image3.png
A	docs/reconciled-output/srs-diagrams/srs-image3.svg
A	docs/SDS_HotelOps.md
A	docs/sds/api-accounts.md
A	docs/sds/api-contracts-1.md
A	docs/sds/api-contracts-2.md
A	docs/sds/api-contracts-3.md
A	docs/sds/api-errors.md
A	docs/sds/api-insights-workday.md
A	docs/sds/api-inventory.md
A	docs/sds/api-legacy-1.md
A	docs/sds/api-legacy-2.md
A	docs/sds/api-legacy-3.md
A	docs/sds/api-work.md
A	docs/sds/api.md
A	docs/sds/appendices.md
A	docs/sds/architecture.md
A	docs/sds/backend.md
A	docs/sds/database-access.md
A	docs/sds/database-core.md
A	docs/sds/database-index.md
A	docs/sds/database-legacy-created.md
A	docs/sds/database-legacy-referenced-1.md
A	docs/sds/database-legacy-referenced-2.md
A	docs/sds/database-legacy-referenced-3.md
A	docs/sds/database-lifecycle.md
A	docs/sds/database-objects.md
A	docs/sds/database-stock.md
A	docs/sds/database-supplies.md
A	docs/sds/database-templates-assets.md
A	docs/sds/database-work.md
A	docs/sds/database-workday-requests.md
A	docs/sds/database.md
A	docs/sds/diagram-validation.json
A	docs/sds/diagrams/architecture-1.png
A	docs/sds/diagrams/architecture-2.png
A	docs/sds/diagrams/database-1.png
A	docs/sds/diagrams/database-2.png
A	docs/sds/diagrams/lifecycles-1.png
A	docs/sds/diagrams/lifecycles-2.png
A	docs/sds/diagrams/lifecycles-3.png
A	docs/sds/diagrams/lifecycles-4.png
A	docs/sds/diagrams/modules-1.png
A	docs/sds/diagrams/sequences-1.png
A	docs/sds/diagrams/sequences-2.png
A	docs/sds/diagrams/sequences-3.png
A	docs/sds/diagrams/sequences-4.png
A	docs/sds/diagrams/sequences-5.png
A	docs/sds/frontend.md
A	docs/sds/lifecycles.md
A	docs/sds/modules.md
A	docs/sds/operations.md
A	docs/sds/quality-review.md
A	docs/sds/risks.md
A	docs/sds/security.md
A	docs/sds/sequences.md
A	docs/sds/source-catalog.json
A	docs/sds/testing.md
A	docs/sds/traceability.json
A	docs/sds/traceability.md
A	docs/sds/validation.json
A	docs/SRS_HotelOps.md
A	docs/srs-revised/HotelOps-SRS-Revised-2026-11-27.docx
A	docs/srs-revised/HotelOps-SRS-Revised-2026-11-27.pdf
A	docs/srs/accounts-and-catalog.md
A	docs/srs/appendices.md
A	docs/srs/diagram-validation.json
A	docs/srs/diagrams/access-erd.png
A	docs/srs/diagrams/context.png
A	docs/srs/diagrams/inventory-erd.png
A	docs/srs/diagrams/use-cases.png
A	docs/srs/diagrams/work-erd.png
A	docs/srs/endpoints.md
A	docs/srs/interfaces.md
A	docs/srs/inventory-and-requests.md
A	docs/srs/logical-data.md
A	docs/srs/maintenance-and-assets.md
A	docs/srs/permissions.md
A	docs/srs/rooms-and-housekeeping.md
A	docs/srs/screen-inventory.md
A	docs/srs/traceability.json
A	docs/srs/traceability.md
A	docs/srs/validation.json
A	docs/srs/workday-and-insights.md
A	docs/testing/implementation-gaps.md
M	docs/ui/compact-ux.md
M	docs/user-guide/6-workflows-data-preparation.md
M	docs/user-guide/6-workflows-test-data.md
M	docs/user-guide/6-workflows.md
A	docs/user-guide/compact-current.md
M	docs/user-guide/demo-su-co-bao-tri-va-vat-tu.md
M	docs/user-guide/Huong-dan-demo-HotelOps.docx
M	docs/user-guide/Kich-ban-6-luong-don-khach-buoi-chieu.docx
M	docs/user-guide/kich-ban-6-luong-don-khach-buoi-chieu.md
M	docs/user-guide/Test-6-luong-tung-buoc.docx
M	docs/user-guide/test-6-luong-tung-buoc.md
M	frontend/src/compact/account-management.tsx
M	frontend/src/compact/api.ts
M	frontend/src/compact/app.tsx
M	frontend/src/compact/assets.tsx
M	frontend/src/compact/auth.tsx
M	frontend/src/compact/cleaning-completion-report.tsx
M	frontend/src/compact/cleaning-dispatch-board.tsx
M	frontend/src/compact/cleaning-dispatch-fields.tsx
M	frontend/src/compact/cleaning-dispatch.ts
M	frontend/src/compact/cleaning-incidents.tsx
M	frontend/src/compact/cleaning-supply-reconciliation.tsx
M	frontend/src/compact/documents.tsx
M	frontend/src/compact/form-validation.ts
M	frontend/src/compact/internal-settings.tsx
M	frontend/src/compact/inventory-document-form.tsx
M	frontend/src/compact/personal-material-request.tsx
M	frontend/src/compact/requests.tsx
M	frontend/src/compact/reset-password-form.tsx
M	frontend/src/compact/room-issues.tsx
M	frontend/src/compact/rooms.tsx
M	frontend/src/compact/transfers.tsx
M	frontend/src/compact/work.tsx
M	frontend/src/compact/workday-assignment.tsx
M	frontend/src/compact/workday-floor-pairs.ts
M	frontend/src/compact/workday-scheduling.ts
M	frontend/src/compact/workday-settings.tsx
M	frontend/src/compact/workday.tsx
M	frontend/tests/compact-housekeeping-dispatch.test.mjs
M	frontend/tests/compact-post-integration.test.mjs
A	frontend/tests/compact-text-validation.mjs
M	frontend/tests/compact-workday-cycle.test.mjs
M	frontend/tests/compact-workday-floor-pairs.test.mjs
A	frontend/tests/compact-workday-manager-target.test.mjs
A	frontend/tests/fixtures/compact-validation.html
A	frontend/tests/fixtures/compact-validation.tsx
A	output/audit/07_CHANGE_LOG.md
A	output/audit/08_FINAL_VERIFICATION.md
A	output/audit/Document_Update_Summary.docx
A	output/audit/docx-change-ledger.json
A	output/audit/docx-excluded-process-notes.json
A	output/audit/docx-package-verification.json
A	output/audit/docx-unresolved-mapping.json
A	output/audit/final-delivery-manifest.json
A	output/audit/final-package-checks.json
A	output/audit/intermediate-read-manifest.json
A	output/audit/intermediate/README.md
A	output/audit/intermediate/Report-3_Software Requirement Specification.docx.md
A	output/audit/intermediate/Report-4_Software Design Specification.docx.md
A	output/audit/intermediate/Report-5.0_Test_Documentation_Completed.docx.md
A	output/audit/master-image-map.json
A	output/audit/master-summary.json
A	output/audit/office-verification.json
A	output/audit/reconciliation/07_CHANGE_LOG.md
A	output/audit/reconciliation/07-test-changes-01.md
A	output/audit/reconciliation/07-test-changes-02.md
A	output/audit/reconciliation/07-test-changes-03.md
A	output/audit/reconciliation/07-test-changes-04.md
A	output/audit/reconciliation/07-test-changes-05.md
A	output/audit/reconciliation/07-test-changes-06.md
A	output/audit/reconciliation/07-test-changes-07.md
A	output/audit/reconciliation/08_FINAL_VERIFICATION.md
A	output/audit/reconciliation/artifact-checks.json
A	output/audit/reconciliation/delivery-acceptance.md
A	output/audit/reconciliation/delivery-manifest.json
A	output/audit/reconciliation/final-artifact-checks.json
A	output/audit/reconciliation/final-artifact-links.json
A	output/audit/reconciliation/final-diagram-followup.json
A	output/audit/reconciliation/final-diagram-followup.md
A	output/audit/reconciliation/final-diagram-verification.json
A	output/audit/reconciliation/final-diagram-verification.md
A	output/audit/reconciliation/final-independent-corrections-review.json
A	output/audit/reconciliation/final-independent-corrections-review.md
A	output/audit/reconciliation/final-independent-tests-review.json
A	output/audit/reconciliation/final-independent-tests-review.md
A	output/audit/reconciliation/final-reference-verification.json
A	output/audit/reconciliation/final-reference-verification.md
A	output/audit/reconciliation/final-test-reference-corrections.json
A	output/audit/reconciliation/finding-disposition.json
A	output/audit/reconciliation/guide-changes.json
A	output/audit/reconciliation/guide-changes.md
A	output/audit/reconciliation/guide-routing-corrections.json
A	output/audit/reconciliation/independent-remaining-diagrams.json
A	output/audit/reconciliation/independent-remaining-diagrams.md
A	output/audit/reconciliation/independent-srs-sds-review.json
A	output/audit/reconciliation/independent-srs-sds-review.md
A	output/audit/reconciliation/independent-tests-repository-review.json
A	output/audit/reconciliation/independent-tests-repository-review.md
A	output/audit/reconciliation/manifest-corrections.json
A	output/audit/reconciliation/plan.md
A	output/audit/reconciliation/reaudit-corrections.json
A	output/audit/reconciliation/reaudit-corrections.md
A	output/audit/reconciliation/reconciliation-validation.json
A	output/audit/reconciliation/remaining-diagram-corrections.json
A	output/audit/reconciliation/repository-changes.json
A	output/audit/reconciliation/sds-changes.json
A	output/audit/reconciliation/sds-changes.md
A	output/audit/reconciliation/srs-changes.json
A	output/audit/reconciliation/srs-changes.md
A	output/audit/reconciliation/test-changes.json
A	output/audit/reconciliation/test-changes.md
A	output/audit/Report-3_Software Requirement Specification (1)-master-inventory.json
A	output/audit/Report-3_Software Requirement Specification-content-map.json
A	output/audit/Report-3_Software Requirement Specification-master-inventory.json
A	output/audit/Report-4_Software Design Specification-content-map.json
A	output/audit/Report-4_Software Design Specification-master-inventory.json
A	output/audit/Report-5.0_Test_Documentation_Completed-content-map.json
A	output/audit/Report-5.0_Test_Documentation_Completed-master-inventory.json
A	output/audit/source-audit/01_SOURCE_CODE_AUDIT.md
A	output/audit/source-audit/02_OUTPUT_GAP_ANALYSIS.md
A	output/audit/source-audit/03_TRACEABILITY_MATRIX.md
A	output/audit/source-audit/04_SOURCE_CODE_ISSUES.md
A	output/audit/source-audit/05_UPDATE_PLAN.md
A	output/audit/source-audit/06_AUDIT_SUMMARY.md
A	output/audit/source-audit/api-inventory.csv
A	output/audit/source-audit/audit-findings.csv
A	output/audit/source-audit/audit-findings.json
A	output/audit/source-audit/audit-validation.json
A	output/audit/source-audit/backend-final-coverage.csv
A	output/audit/source-audit/backend-final-review.md
A	output/audit/source-audit/binary-extraction.json
A	output/audit/source-audit/binary-output-list.json
A	output/audit/source-audit/business-coverage.csv
A	output/audit/source-audit/business-review.md
A	output/audit/source-audit/business-traceability.csv
A	output/audit/source-audit/consolidated-coverage.csv
A	output/audit/source-audit/contracts-final-coverage.csv
A	output/audit/source-audit/contracts-final-review.md
A	output/audit/source-audit/data-coverage.csv
A	output/audit/source-audit/data-review.md
A	output/audit/source-audit/data-traceability.csv
A	output/audit/source-audit/docs-final-coverage.csv
A	output/audit/source-audit/docs-final-review.md
A	output/audit/source-audit/embedded-images.json
A	output/audit/source-audit/excluded-private.csv
A	output/audit/source-audit/external-inputs.json
A	output/audit/source-audit/file-inventory.csv
A	output/audit/source-audit/finding-counts.json
A	output/audit/source-audit/frontend-coverage.csv
A	output/audit/source-audit/frontend-review.md
A	output/audit/source-audit/frontend-traceability.csv
A	output/audit/source-audit/historical-result-counts.json
A	output/audit/source-audit/input-Report-3_Software Requirement Specification.docx.md
A	output/audit/source-audit/input-Report-4_Software Design Specification.docx.md
A	output/audit/source-audit/input-Report-5.0_Test_Documentation_Completed.docx.md
A	output/audit/source-audit/inventory-summary.json
A	output/audit/source-audit/inventory-ui-coverage.csv
A	output/audit/source-audit/inventory-ui-review.md
A	output/audit/source-audit/output-inventory.csv
A	output/audit/source-audit/output-review-status.csv
A	output/audit/source-audit/output-review-summary.json
A	output/audit/source-audit/parent-followup-coverage.csv
A	output/audit/source-audit/parent-followup-review.md
A	output/audit/source-audit/plan.md
A	output/audit/source-audit/platform-coverage.csv
A	output/audit/source-audit/platform-review.md
A	output/audit/source-audit/platform-traceability.csv
A	output/audit/source-audit/source-inventory.csv
A	output/audit/source-audit/test-case-traceability.csv
A	output/audit/source-audit/test-cases.json
A	output/audit/source-audit/test-document-findings.csv
A	output/audit/source-audit/test-document-findings.json
A	output/audit/source-audit/test-document-review.md
A	output/audit/source-audit/test-workbook-metadata.json
A	output/audit/source-audit/ui-completion-coverage.csv
A	output/audit/source-audit/ui-completion-review.md
A	output/audit/source-audit/ui-final-coverage.csv
A	output/audit/source-audit/ui-final-review.md
A	output/audit/source-audit/work-ui-coverage.csv
A	output/audit/source-audit/work-ui-review.md
A	output/audit/source-audit/workbook-summary.json
A	output/audit/source-audit/workflow-completion-coverage.csv
A	output/audit/source-audit/workflow-completion-review.md
A	output/audit/word-open-verification.json
A	output/diagram_sources/bf02-maintenance-resolution.png
A	output/diagram_sources/bf02-maintenance-resolution.svg
A	output/diagram_sources/bf03-supply-lifecycle.png
A	output/diagram_sources/bf03-supply-lifecycle.svg
A	output/diagram_sources/sds-image2.png
A	output/diagram_sources/sds-image2.svg
A	output/diagram_sources/sds-image3.png
A	output/diagram_sources/sds-image3.svg
A	output/diagram_sources/sds-image42.png
A	output/diagram_sources/sds-image42.svg
A	output/diagram_sources/sds-image44.png
A	output/diagram_sources/sds-image44.svg
A	output/diagram_sources/sds-image46.png
A	output/diagram_sources/sds-image46.svg
A	output/diagram_sources/sds-image50.png
A	output/diagram_sources/sds-image50.svg
A	output/diagram_sources/sds-image51.png
A	output/diagram_sources/sds-image51.svg
A	output/diagram_sources/sds-image55.png
A	output/diagram_sources/sds-image55.svg
A	output/diagram_sources/sds-image65.png
A	output/diagram_sources/sds-image65.svg
A	output/diagram_sources/sds-image67.png
A	output/diagram_sources/sds-image67.svg
A	output/diagram_sources/sds-image68.png
A	output/diagram_sources/sds-image68.svg
A	output/diagram_sources/sds-image69.png
A	output/diagram_sources/sds-image69.svg
A	output/diagram_sources/srs-image14.png
A	output/diagram_sources/srs-image14.svg
A	output/diagram_sources/srs-image22.png
A	output/diagram_sources/srs-image22.svg
A	output/diagram_sources/srs-image23.png
A	output/diagram_sources/srs-image23.svg
A	output/diagram_sources/srs-image3.png
A	output/diagram_sources/srs-image3.svg
A	output/final/Report-3_Software Requirement Specification.docx
A	output/final/Report-4_Software Design Specification.docx
A	output/final/Report-5.0_Test_Documentation_Completed.docx
A	output/final/Report-5.1_Unit_Test_Completed.xlsx
A	output/final/Report-5.2_Integration_Test_Completed.xlsx
A	output/final/Report-5.3_System_Test_FRs_Completed.xlsx
A	output/final/Report-5.4_System_Test_NFRs_Completed.xlsx
A	output/scripts/correct-remaining-diagrams.py
A	output/scripts/finalize-document-delivery.py
A	output/scripts/finalize-srs.cjs
A	output/scripts/inspect-content-differences.py
A	output/scripts/inspect-master-documents.py
A	output/scripts/inspect-office-windows.ps1
A	output/scripts/map-document-content.py
A	output/scripts/map-master-images.py
A	output/scripts/render-srs-diagrams.py
A	output/scripts/render-word-documents.ps1
A	output/scripts/sds-diagrams.py
A	output/scripts/update-master-documents.py
A	output/scripts/validate-docx-packages.py
A	output/scripts/verify-excel.ps1
A	output/scripts/verify-final-delivery.py
A	output/scripts/verify-summary-open.ps1
A	output/scripts/verify-word-open.ps1
A	plans/261126-2329-auto-shifts/plan.md
A	plans/261126-2358-cleaning-start/plan.md
A	plans/261127-0025-cleaning-bf03/plan.md
A	plans/261127-0218-remove-manual-materials/plan.md
A	plans/261127-0244-simplified-materials/plan.md
A	plans/261127-0907-norm-material-lifecycle/plan.md
A	plans/261127-1049-srs-revision/all-replacements.json
A	plans/261127-1049-srs-revision/build-revised-docx.py
A	plans/261127-1049-srs-revision/build-rules-replacements.cjs
A	plans/261127-1049-srs-revision/build-uc-map.cjs
A	plans/261127-1049-srs-revision/diagram-replacements.json
A	plans/261127-1049-srs-revision/diagrams/bf01-revised.png
A	plans/261127-1049-srs-revision/diagrams/bf03-revised.png
A	plans/261127-1049-srs-revision/diagrams/bf05-revised.png
A	plans/261127-1049-srs-revision/diagrams/contact.png
A	plans/261127-1049-srs-revision/diagrams/image11-revised.png
A	plans/261127-1049-srs-revision/diagrams/image11.png
A	plans/261127-1049-srs-revision/diagrams/image19.png
A	plans/261127-1049-srs-revision/diagrams/image44.png
A	plans/261127-1049-srs-revision/diagrams/image48-revised.png
A	plans/261127-1049-srs-revision/diagrams/image48.png
A	plans/261127-1049-srs-revision/diagrams/image49.png
A	plans/261127-1049-srs-revision/diagrams/image50-revised.png
A	plans/261127-1049-srs-revision/diagrams/image50.png
A	plans/261127-1049-srs-revision/diagrams/image51.png
A	plans/261127-1049-srs-revision/diagrams/image52-revised.png
A	plans/261127-1049-srs-revision/diagrams/image52.png
A	plans/261127-1049-srs-revision/diagrams/image57.png
A	plans/261127-1049-srs-revision/diagrams/image6-revised.png
A	plans/261127-1049-srs-revision/diagrams/image6.png
A	plans/261127-1049-srs-revision/diagrams/image7-revised.png
A	plans/261127-1049-srs-revision/diagrams/image7.png
A	plans/261127-1049-srs-revision/diagrams/image8-revised.png
A	plans/261127-1049-srs-revision/diagrams/image8.png
A	plans/261127-1049-srs-revision/diagrams/image9-revised.png
A	plans/261127-1049-srs-revision/diagrams/image9.png
A	plans/261127-1049-srs-revision/diagrams/rId11.png
A	plans/261127-1049-srs-revision/diagrams/rId13.png
A	plans/261127-1049-srs-revision/diagrams/rId15.png
A	plans/261127-1049-srs-revision/extract-docx.py
A	plans/261127-1049-srs-revision/extract-images.py
A	plans/261127-1049-srs-revision/finalize-word.ps1
A	plans/261127-1049-srs-revision/inspect-artifact.py
A	plans/261127-1049-srs-revision/inspect-pdf.py
A	plans/261127-1049-srs-revision/merge-revisions.py
A	plans/261127-1049-srs-revision/paragraphs.json
A	plans/261127-1049-srs-revision/paragraphs.txt
A	plans/261127-1049-srs-revision/pdf-validation.json
A	plans/261127-1049-srs-revision/render-word.ps1
A	plans/261127-1049-srs-revision/review-maps.py
A	plans/261127-1049-srs-revision/revised-paragraphs.txt
A	plans/261127-1049-srs-revision/rules-replacements.json
A	plans/261127-1049-srs-revision/uc-replacements.json
A	plans/261127-1049-srs-revision/update-diagrams.py
A	plans/261127-1049-srs-revision/validate-final.py
A	plans/261127-1049-srs-revision/validation.json
A	plans/261127-1152-housekeeping-materials/integration-notes.md
A	plans/261127-1152-housekeeping-materials/plan.md
A	plans/261127-1152-housekeeping-materials/reusable-incident-contract.md
A	plans/261127-1222-cleaning-photos/plan.md
A	plans/261127-1257-operations-ux/plan.md
A	plans/261127-1326-request-and-missing-items/plan.md
A	plans/261127-1416-maintenance-and-supply/plan.md
A	plans/261127-1446-simple-maintenance-report/plan.md
A	plans/261127-1459-stock-documents-requests/plan.md
A	plans/261127-1614-maintenance-replacement/plan.md
A	plans/261127-1651-cross-branch-stock/plan.md
A	plans/261127-2210-source-output-audit/01_SOURCE_CODE_AUDIT.md
A	plans/261127-2210-source-output-audit/02_OUTPUT_GAP_ANALYSIS.md
A	plans/261127-2210-source-output-audit/03_TRACEABILITY_MATRIX.md
A	plans/261127-2210-source-output-audit/04_SOURCE_CODE_ISSUES.md
A	plans/261127-2210-source-output-audit/05_UPDATE_PLAN.md
A	plans/261127-2210-source-output-audit/06_AUDIT_SUMMARY.md
A	plans/261127-2210-source-output-audit/analyze-test-cases.py
A	plans/261127-2210-source-output-audit/api-inventory.csv
A	plans/261127-2210-source-output-audit/api-inventory.py
A	plans/261127-2210-source-output-audit/audit-findings.csv
A	plans/261127-2210-source-output-audit/audit-findings.json
A	plans/261127-2210-source-output-audit/audit-validation.json
A	plans/261127-2210-source-output-audit/backend-final-coverage.csv
A	plans/261127-2210-source-output-audit/backend-final-review.md
A	plans/261127-2210-source-output-audit/binary-extraction.json
A	plans/261127-2210-source-output-audit/binary-output-list.json
A	plans/261127-2210-source-output-audit/business-coverage.csv
A	plans/261127-2210-source-output-audit/business-review.md
A	plans/261127-2210-source-output-audit/business-traceability.csv
A	plans/261127-2210-source-output-audit/check-inventory.py
A	plans/261127-2210-source-output-audit/compare-routes.py
A	plans/261127-2210-source-output-audit/compile-findings.py
A	plans/261127-2210-source-output-audit/consolidate-audit.py
A	plans/261127-2210-source-output-audit/consolidated-coverage.csv
A	plans/261127-2210-source-output-audit/contracts-final-coverage.csv
A	plans/261127-2210-source-output-audit/contracts-final-review.md
A	plans/261127-2210-source-output-audit/data-coverage.csv
A	plans/261127-2210-source-output-audit/data-review.md
A	plans/261127-2210-source-output-audit/data-traceability.csv
A	plans/261127-2210-source-output-audit/diagrams/sds-contact-0.jpg
A	plans/261127-2210-source-output-audit/diagrams/sds-contact-1.jpg
A	plans/261127-2210-source-output-audit/diagrams/sds-contact-2.jpg
A	plans/261127-2210-source-output-audit/diagrams/sds-contact-3.jpg
A	plans/261127-2210-source-output-audit/diagrams/sds-contact-4.jpg
A	plans/261127-2210-source-output-audit/diagrams/sds-contact-5.jpg
A	plans/261127-2210-source-output-audit/diagrams/sds-image1.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image10.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image11.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image12.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image13.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image14.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image15.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image16.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image17.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image18.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image19.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image2.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image20.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image21.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image22.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image23.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image24.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image25.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image26.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image27.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image28.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image29.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image3.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image30.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image31.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image32.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image33.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image34.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image35.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image36.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image37.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image38.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image39.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image4.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image40.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image41.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image42.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image43.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image44.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image45.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image46.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image47.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image48.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image49.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image5.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image50.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image51.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image52.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image53.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image54.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image55.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image56.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image57.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image58.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image59.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image6.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image60.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image61.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image62.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image63.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image64.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image65.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image66.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image67.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image68.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image69.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image7.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image70.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image71.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image8.png
A	plans/261127-2210-source-output-audit/diagrams/sds-image9.png
A	plans/261127-2210-source-output-audit/diagrams/srs-contact-0.jpg
A	plans/261127-2210-source-output-audit/diagrams/srs-contact-1.jpg
A	plans/261127-2210-source-output-audit/diagrams/srs-contact-2.jpg
A	plans/261127-2210-source-output-audit/diagrams/srs-contact-3.jpg
A	plans/261127-2210-source-output-audit/diagrams/srs-contact-4.jpg
A	plans/261127-2210-source-output-audit/diagrams/srs-image1.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image10.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image11.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image12.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image13.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image14.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image15.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image16.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image17.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image18.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image19.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image2.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image20.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image21.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image22.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image23.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image24.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image25.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image26.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image27.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image28.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image29.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image3.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image30.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image31.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image32.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image33.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image34.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image35.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image36.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image37.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image38.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image39.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image4.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image40.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image41.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image42.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image43.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image44.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image45.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image46.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image47.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image48.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image49.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image5.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image50.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image51.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image52.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image53.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image54.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image55.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image56.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image57.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image58.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image6.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image7.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image8.png
A	plans/261127-2210-source-output-audit/diagrams/srs-image9.png
A	plans/261127-2210-source-output-audit/docs-final-coverage.csv
A	plans/261127-2210-source-output-audit/docs-final-review.md
A	plans/261127-2210-source-output-audit/embedded-images.json
A	plans/261127-2210-source-output-audit/excluded-private.csv
A	plans/261127-2210-source-output-audit/external-inputs.json
A	plans/261127-2210-source-output-audit/extract-binary-docs.py
A	plans/261127-2210-source-output-audit/extract-images.py
A	plans/261127-2210-source-output-audit/file-inventory.csv
A	plans/261127-2210-source-output-audit/finding-counts.json
A	plans/261127-2210-source-output-audit/frontend-coverage.csv
A	plans/261127-2210-source-output-audit/frontend-review.md
A	plans/261127-2210-source-output-audit/frontend-traceability.csv
A	plans/261127-2210-source-output-audit/git-changes.txt
A	plans/261127-2210-source-output-audit/historical-result-counts.json
A	plans/261127-2210-source-output-audit/input-Report-3_Software Requirement Specification.docx.md
A	plans/261127-2210-source-output-audit/input-Report-4_Software Design Specification.docx.md
A	plans/261127-2210-source-output-audit/input-Report-5.0_Test_Documentation_Completed.docx.md
A	plans/261127-2210-source-output-audit/inspect-trace.py
A	plans/261127-2210-source-output-audit/inventory-summary.json
A	plans/261127-2210-source-output-audit/inventory-ui-coverage.csv
A	plans/261127-2210-source-output-audit/inventory-ui-review.md
A	plans/261127-2210-source-output-audit/inventory.py
A	plans/261127-2210-source-output-audit/output-inventory.csv
A	plans/261127-2210-source-output-audit/output-review-status.csv
A	plans/261127-2210-source-output-audit/output-review-summary.json
A	plans/261127-2210-source-output-audit/parent-followup-coverage.csv
A	plans/261127-2210-source-output-audit/parent-followup-review.md
A	plans/261127-2210-source-output-audit/plan.md
A	plans/261127-2210-source-output-audit/platform-coverage.csv
A	plans/261127-2210-source-output-audit/platform-review.md
A	plans/261127-2210-source-output-audit/platform-traceability.csv
A	plans/261127-2210-source-output-audit/read-workbooks.py
A	plans/261127-2210-source-output-audit/reconcile-workbooks.py
A	plans/261127-2210-source-output-audit/sample-tests.py
A	plans/261127-2210-source-output-audit/source-inventory.csv
A	plans/261127-2210-source-output-audit/test-case-candidates.txt
A	plans/261127-2210-source-output-audit/test-case-traceability.csv
A	plans/261127-2210-source-output-audit/test-cases.json
A	plans/261127-2210-source-output-audit/test-document-findings.csv
A	plans/261127-2210-source-output-audit/test-document-findings.json
A	plans/261127-2210-source-output-audit/test-document-review.md
A	plans/261127-2210-source-output-audit/test-workbook-metadata.json
A	plans/261127-2210-source-output-audit/trace-tests.py
A	plans/261127-2210-source-output-audit/ui-completion-coverage.csv
A	plans/261127-2210-source-output-audit/ui-completion-review.md
A	plans/261127-2210-source-output-audit/ui-final-coverage.csv
A	plans/261127-2210-source-output-audit/ui-final-review.md
A	plans/261127-2210-source-output-audit/validate-audit.py
A	plans/261127-2210-source-output-audit/work-ui-coverage.csv
A	plans/261127-2210-source-output-audit/work-ui-review.md
A	plans/261127-2210-source-output-audit/workbook-preview.py
A	plans/261127-2210-source-output-audit/workbook-summary.json
A	plans/261127-2210-source-output-audit/workflow-completion-coverage.csv
A	plans/261127-2210-source-output-audit/workflow-completion-review.md
A	plans/261127-2210-source-output-audit/write-test-review.py
A	plans/261128-0007-output-reconciliation/07_CHANGE_LOG.md
A	plans/261128-0007-output-reconciliation/07-test-changes-01.md
A	plans/261128-0007-output-reconciliation/07-test-changes-02.md
A	plans/261128-0007-output-reconciliation/07-test-changes-03.md
A	plans/261128-0007-output-reconciliation/07-test-changes-04.md
A	plans/261128-0007-output-reconciliation/07-test-changes-05.md
A	plans/261128-0007-output-reconciliation/07-test-changes-06.md
A	plans/261128-0007-output-reconciliation/07-test-changes-07.md
A	plans/261128-0007-output-reconciliation/08_FINAL_VERIFICATION.md
A	plans/261128-0007-output-reconciliation/artifact-checks.json
A	plans/261128-0007-output-reconciliation/check-final-links.py
A	plans/261128-0007-output-reconciliation/correct-guide-routing.py
A	plans/261128-0007-output-reconciliation/correct-remaining-diagrams.py
A	plans/261128-0007-output-reconciliation/delivery-acceptance.md
A	plans/261128-0007-output-reconciliation/delivery-manifest.json
A	plans/261128-0007-output-reconciliation/diagram-review/sds-image42-zoom.png
A	plans/261128-0007-output-reconciliation/diagram-review/sds-image42.png
A	plans/261128-0007-output-reconciliation/diagram-review/sds-image44-zoom.png
A	plans/261128-0007-output-reconciliation/diagram-review/sds-image44.png
A	plans/261128-0007-output-reconciliation/diagram-review/sds-image46-zoom.png
A	plans/261128-0007-output-reconciliation/diagram-review/sds-image46.png
A	plans/261128-0007-output-reconciliation/diagram-review/sds-image50.png
A	plans/261128-0007-output-reconciliation/diagram-review/sds-image51-zoom.png
A	plans/261128-0007-output-reconciliation/diagram-review/sds-image51.png
A	plans/261128-0007-output-reconciliation/diagram-review/srs-image22.png
A	plans/261128-0007-output-reconciliation/diagram-review/srs-image23.png
A	plans/261128-0007-output-reconciliation/diagram-review/srs-image25.png
A	plans/261128-0007-output-reconciliation/diagram-review/srs-image3.png
A	plans/261128-0007-output-reconciliation/final-artifact-checks.json
A	plans/261128-0007-output-reconciliation/final-artifact-links.json
A	plans/261128-0007-output-reconciliation/final-diagram-followup.json
A	plans/261128-0007-output-reconciliation/final-diagram-followup.md
A	plans/261128-0007-output-reconciliation/final-diagram-verification.json
A	plans/261128-0007-output-reconciliation/final-diagram-verification.md
A	plans/261128-0007-output-reconciliation/final-independent-corrections-review.json
A	plans/261128-0007-output-reconciliation/final-independent-corrections-review.md
A	plans/261128-0007-output-reconciliation/final-independent-tests-review.json
A	plans/261128-0007-output-reconciliation/final-independent-tests-review.md
A	plans/261128-0007-output-reconciliation/final-reference-verification.json
A	plans/261128-0007-output-reconciliation/final-reference-verification.md
A	plans/261128-0007-output-reconciliation/final-test-reference-corrections.json
A	plans/261128-0007-output-reconciliation/finalize-manifests.py
A	plans/261128-0007-output-reconciliation/finalize-srs.cjs
A	plans/261128-0007-output-reconciliation/finding-disposition.json
A	plans/261128-0007-output-reconciliation/fix-final-test-references.py
A	plans/261128-0007-output-reconciliation/fix-reaudit.py
A	plans/261128-0007-output-reconciliation/guide-changes.json
A	plans/261128-0007-output-reconciliation/guide-changes.md
A	plans/261128-0007-output-reconciliation/guide-routing-corrections.json
A	plans/261128-0007-output-reconciliation/independent-remaining-diagrams.json
A	plans/261128-0007-output-reconciliation/independent-remaining-diagrams.md
A	plans/261128-0007-output-reconciliation/independent-srs-sds-review.json
A	plans/261128-0007-output-reconciliation/independent-srs-sds-review.md
A	plans/261128-0007-output-reconciliation/independent-tests-repository-review.json
A	plans/261128-0007-output-reconciliation/independent-tests-repository-review.md
A	plans/261128-0007-output-reconciliation/manifest-corrections.json
A	plans/261128-0007-output-reconciliation/normalize-change-ledgers.py
A	plans/261128-0007-output-reconciliation/original-image14.png
A	plans/261128-0007-output-reconciliation/original-image68.png
A	plans/261128-0007-output-reconciliation/plan.md
A	plans/261128-0007-output-reconciliation/reaudit-corrections.json
A	plans/261128-0007-output-reconciliation/reaudit-corrections.md
A	plans/261128-0007-output-reconciliation/reconcile-guides.py
A	plans/261128-0007-output-reconciliation/reconcile-sds.py
A	plans/261128-0007-output-reconciliation/reconcile-srs.cjs
A	plans/261128-0007-output-reconciliation/reconciliation-validation.json
A	plans/261128-0007-output-reconciliation/remaining-diagram-corrections.json
A	plans/261128-0007-output-reconciliation/render-srs-diagrams.py
A	plans/261128-0007-output-reconciliation/repository-changes.json
A	plans/261128-0007-output-reconciliation/sds-changes.json
A	plans/261128-0007-output-reconciliation/sds-changes.md
A	plans/261128-0007-output-reconciliation/sds-diagrams.py
A	plans/261128-0007-output-reconciliation/srs-changes.json
A	plans/261128-0007-output-reconciliation/srs-changes.md
A	plans/261128-0007-output-reconciliation/test-changes.json
A	plans/261128-0007-output-reconciliation/test-changes.md
A	plans/261128-0007-output-reconciliation/test-edit.py
A	plans/261128-0007-output-reconciliation/test-formula-validate.py
A	plans/261128-0007-output-reconciliation/test-reconcile.py
A	plans/261128-0007-output-reconciliation/test-report-edit.py
A	plans/261128-0007-output-reconciliation/test-specifications.py
A	plans/261128-0007-output-reconciliation/test-validate.mjs
A	plans/261128-0007-output-reconciliation/update-repository-docs.py
A	plans/261128-0007-output-reconciliation/validate-guides.cjs
A	plans/261128-0007-output-reconciliation/validate-reaudit.cjs
A	plans/261128-0007-output-reconciliation/validate-sds.cjs
A	plans/261128-0007-output-reconciliation/verify-reconciliation.py
A	plans/261128-0007-output-reconciliation/write-delivery-reports.py
A	plans/261128-0007-output-reconciliation/write-final-verification.py
A	plans/261128-0142-original-docx-update/plan.md
A	plans/261129-2302-reset-development-history/applied.json
A	plans/261129-2302-reset-development-history/invoke-reset.ps1
A	plans/261129-2302-reset-development-history/plan.md
A	plans/261129-2302-reset-development-history/reset-history.sql
A	plans/261129-2302-reset-development-history/rollback-trial.json
A	plans/261129-2302-reset-development-history/verification.json
A	plans/261129-2311-ready-rooms-no-log/applied.json
A	plans/261129-2311-ready-rooms-no-log/backup.json
A	plans/261129-2311-ready-rooms-no-log/invoke-ready.ps1
A	plans/261129-2311-ready-rooms-no-log/original-readiness-view.sql
A	plans/261129-2311-ready-rooms-no-log/ready-rooms.sql
A	plans/261129-2311-ready-rooms-no-log/rollback-trial.json
A	plans/261130-1020-audit-fixes/plan.md
A	plans/261130-project-audit/commands.md
A	plans/261130-project-audit/plan.md
A	plans/261201-room-material-request/plan.md
A	plans/261208-1327-booking-aws-configuration/plan.md
A	plans/261208-1416-housekeeping-hours-reset/plan.md
A	plans/261210-1707-exclude-manager-shifts/plan.md
A	plans/261210-1720-vietnamese-text-validation/plan.md
A	plans/261210-1737-housekeeping-support/plan.md
A	plans/journals/2026-11-27-cleaning-bf03-implementation-and-verification.md
A	plans/journals/2026-11-27-cleaning-photo-screen.md
A	plans/journals/2026-11-27-housekeeping-overtime-materials.md
A	plans/journals/2026-11-27-maintenance-and-staff-supplies.md
A	plans/journals/2026-11-27-request-and-missing-items.md
A	plans/journals/2026-11-27-simple-maintenance-report.md
A	plans/journals/2026-11-27-stock-requests.md
A	plans/journals/2026-11-30-audit-fixes-verified-and-pushed-to-main.md
A	plans/journals/2026-11-30-fix-personal-overview-card-layout.md
A	plans/journals/2026-11-30-room-supply-requests-and-warehouse-confirmation.md
A	plans/journals/2026-11-30-simplify-admin-email-reset-form.md
A	plans/journals/2026-12-08-booking-aws-integration-configuration.md
A	plans/journals/2026-12-08-housekeeping-daily-hours-policy-and-test-schedule-cleanup.md
A	plans/journals/2026-12-10-exclude-operation-manager-shift-targets.md
A	plans/journals/2026-12-10-housekeeping-support-dispatch.md
A	plans/journals/2026-12-10-vietnamese-text-validation-and-short-reasons.md
A	plans/reports/261127-housekeeping-materials-integration.md
A	plans/reports/audit-261127-0211-legacy-materials.md
A	plans/reports/backend-261127-0218-automatic-materials.md
A	plans/reports/backend-261127-0226-simplified-materials.md
A	plans/reports/backend-261127-0907-norm-completion.md
A	plans/reports/backend-261127-0907-shift-return-refill.md
A	plans/reports/backend-261127-0923-physical-return.md
A	plans/reports/backend-261127-0935-automatic-return.md
A	plans/reports/backend-261127-0935-overtime-access.md
A	plans/reports/backend-261127-1257-handover.md
A	plans/reports/backend-261127-1332-contract.md
A	plans/reports/backend-261127-1332-missing-items.md
A	plans/reports/backend-261127-1332-review-fix-contract.md
A	plans/reports/backend-261127-1416-maintenance-contract.md
A	plans/reports/backend-261127-1416-maintenance.md
A	plans/reports/backend-261127-1446-simple-report.md
A	plans/reports/backend-261210-1720-vietnamese-text-validation.md
A	plans/reports/backend-261210-1737-housekeeping-support.md
A	plans/reports/browser-261127-0244-simplified-materials.md
A	plans/reports/browser-261127-0255-material-final.md
A	plans/reports/browser-261127-0935-overtime.md
A	plans/reports/comparison-261127-1043-srs-material-logic.md
A	plans/reports/config-261208-1327-booking-aws.md
A	plans/reports/context-261127-0907-integration.md
A	plans/reports/context-261127-0907-live-materials.md
A	plans/reports/context-261127-0935-accept-and-return.md
A	plans/reports/database-261129-2302-reset-development-history.md
A	plans/reports/database-261129-2311-ready-rooms-no-log.md
A	plans/reports/database-261130-2135-delete-employee-427.md
A	plans/reports/database-261201-0151-production-catalog-rehearsal.md
A	plans/reports/database-261201-inventory-catalog-cleanup.md
A	plans/reports/default-261127-0028-cleaning-photos-frontend.md
A	plans/reports/default-261127-0036-bf03-materials.md
A	plans/reports/default-261127-0106-bf03-browser-integration.md
A	plans/reports/default-261127-1153-shift-closure-backend.md
A	plans/reports/default-261127-1153-supply-lifecycle.md
A	plans/reports/default-261127-1157-frontend-material-delivery.md
A	plans/reports/default-261127-1206-reusable-incidents-ui.md
A	plans/reports/default-261201-0323-room-supply-backend.md
A	plans/reports/default-261201-0331-room-supply-sql-tests.md
A	plans/reports/delete-empty-demo-locations-result.json
A	plans/reports/delete-empty-demo-locations.ps1
A	plans/reports/delete-ninth-floors-result.json
A	plans/reports/delete-ninth-floors.ps1
A	plans/reports/delete-test-basement-locations-result.json
A	plans/reports/delete-test-basement-locations.ps1
A	plans/reports/deployment-261130-0916-local-production-restore.md
A	plans/reports/deployment-261201-0103-aws-main.md
A	plans/reports/dispatch-sql-progress.md
A	plans/reports/document-261127-1049-revised-srs.md
A	plans/reports/documents-261127-1459-staff-issues.md
A	plans/reports/final-cleaning-integration.md
A	plans/reports/final-cleaning-review.md
A	plans/reports/final-material-review.md
A	plans/reports/finish-asset-closure.md
A	plans/reports/fix-261127-0923-historical-norm.md
A	plans/reports/fix-261127-0935-reusable-return.md
A	plans/reports/fix-261127-1332-missing-items-review.md
A	plans/reports/fix-261130-0000-maintenance-room-issue-status.md
A	plans/reports/fix-261130-0901-sandbox-recovery.md
A	plans/reports/fix-261130-1020-audit-fixes.md
A	plans/reports/fix-261201-0054-personal-overview-layout.md
A	plans/reports/fix-261208-1416-housekeeping-hours-reset.md
A	plans/reports/frontend-261127-0211-remove-material-verification.md
A	plans/reports/frontend-261127-0226-simplified-materials.md
A	plans/reports/frontend-261127-0907-norm-materials.md
A	plans/reports/frontend-261127-0923-physical-return.md
A	plans/reports/frontend-261127-0935-acceptance.md
A	plans/reports/frontend-261127-1222-cleaning-photos.md
A	plans/reports/frontend-261127-1257-requests.md
A	plans/reports/frontend-261127-1326-requests.md
A	plans/reports/frontend-261127-1416-maintenance.md
A	plans/reports/frontend-261130-0030-batch-status-order.md
A	plans/reports/frontend-261130-0039-structure-button-spacing.md
A	plans/reports/frontend-261130-0052-location-create-form.md
A	plans/reports/frontend-261130-0101-floor-sequence.md
A	plans/reports/frontend-261130-0108-floor-areas.md
A	plans/reports/frontend-261130-2157-admin-email-reset-ui.md
A	plans/reports/frontend-261130-inventory-button-colors.md
A	plans/reports/frontend-261130-stock-verification-popup.md
A	plans/reports/frontend-261130-update-toast-empty-areas.md
A	plans/reports/frontend-261210-1653-shift-assignment.md
A	plans/reports/frontend-261210-1707-exclude-manager-shifts.md
A	plans/reports/frontend-261210-1720-vietnamese-text-validation.md
A	plans/reports/frontend-261210-1737-housekeeping-support.md
A	plans/reports/git-261130-1440-audit-fixes-main.md
A	plans/reports/git-261130-push-main.md
A	plans/reports/git-261206-2102-housekeeping-main.md
A	plans/reports/implementation-261126-2329-auto-shifts.md
A	plans/reports/implementation-261127-0955-material-lifecycle.md
A	plans/reports/implementation-261127-1222-cleaning-photos.md
A	plans/reports/implementation-261127-1332-request-and-missing-items.md
A	plans/reports/implementation-261127-1416-maintenance-and-supply.md
A	plans/reports/implementation-261127-1446-simple-maintenance-report.md
A	plans/reports/implementation-261127-1506-stock-requests.md
A	plans/reports/implementation-261127-1520-maintenance-detail.md
A	plans/reports/implementation-261127-1535-room-report-types.md
A	plans/reports/implementation-261127-1614-maintenance-replacement.md
A	plans/reports/implementation-261127-1651-stock-and-replacement.md
A	plans/reports/implementation-261127-1709-asset-floors.md
A	plans/reports/implementation-261127-cleaning-bf03.md
A	plans/reports/implementation-261127-simplified-materials.md
A	plans/reports/implementation-261130-0129-remove-test-basements.md
A	plans/reports/implementation-261130-remove-demo-back-buttons.md
A	plans/reports/implementation-261201-room-material-request.md
A	plans/reports/incident-261127-0218-material-compat.md
A	plans/reports/incident-261127-0244-simplified-materials.md
A	plans/reports/integration-261210-1707-exclude-manager-shifts.md
A	plans/reports/integration-261210-1720-vietnamese-text-validation.md
A	plans/reports/integration-261210-1737-housekeeping-support.md
A	plans/reports/inventory-261127-1416-supply-list.md
A	plans/reports/inventory-catalog-cleanup-development.txt
A	plans/reports/inventory-catalog-cleanup-rehearsal.txt
A	plans/reports/inventory-catalog-cleanup.sql
A	plans/reports/inventory-catalog-clone-apply.sql
A	plans/reports/inventory-catalog-production-rehearsal.sql
A	plans/reports/kit-preflight-fix.md
A	plans/reports/legacy-shift-fix.md
A	plans/reports/maintenance-current-review.md
A	plans/reports/norm-source-after.csv
A	plans/reports/norm-source-before.csv
A	plans/reports/operations-ux-current.md
A	plans/reports/regression-policy-fixtures.md
A	plans/reports/requests-261127-1459-config.md
A	plans/reports/return-verification.md
A	plans/reports/review-261127-0244-simplified-materials.md
A	plans/reports/review-261127-0259-material-final.md
A	plans/reports/review-261127-0907-norm-return.md
A	plans/reports/review-261127-0923-norm-completion.md
A	plans/reports/review-261127-0935-acceptance.md
A	plans/reports/review-261127-1031-material-logic.md
A	plans/reports/review-261127-1332-missing-items.md
A	plans/reports/review-261127-1332-requests-ui.md
A	plans/reports/review-261127-1416-maintenance.md
A	plans/reports/review-261127-1446-simple-report.md
A	plans/reports/review-261127-1459-stock-requests.md
A	plans/reports/review-261130-1221-audit-fixes.md
A	plans/reports/reviewer-261126-2259-hotelops-subagents.md
A	plans/reports/rework-verification.md
A	plans/reports/room-supply-backend-contract.md
A	plans/reports/room-supply-frontend-contract.md
A	plans/reports/scheduling-progress.md
A	plans/reports/scout-261126-2259-hotelops-subagents.md
A	plans/reports/scout-261127-0923-physical-return.md
A	plans/reports/scout-261127-1326-missing-materials.md
A	plans/reports/source-261127-1043-linked-srs.txt
A	plans/reports/stock-261127-1459-availability.md
A	plans/reports/test-261127-0218-automatic-materials.md
A	plans/reports/test-261127-0226-simplified-materials.md
A	plans/reports/test-261127-0244-simplified-materials.md
A	plans/reports/test-261127-0907-norm-executed.md
A	plans/reports/test-261127-0907-norm-lifecycle.md
A	plans/reports/test-261127-1332-missing-items.md
A	plans/reports/test-261127-1416-maintenance.md
A	plans/reports/test-261130-1221-internal-requests.md
A	plans/reports/test-261130-1221-shared-host.md
A	plans/reports/test-261130-1221-shift-plan.md
A	plans/reports/test-261130-1440-structure-back.md
A	plans/reports/test-261130-project-audit.md
A	plans/reports/tests-261127-0935-acceptance.md
A	plans/reports/tests-261127-0935-recovery-return.md
A	scripts/database/allow-short-request-reasons.sql
M	src/HotelOps.Api/Compact/Contracts/AccountManagement.cs
M	src/HotelOps.Api/Compact/Contracts/AccountRequests.cs
M	src/HotelOps.Api/Compact/Contracts/Common.cs
M	src/HotelOps.Api/Compact/Contracts/InternalRequestTypeRequest.cs
M	src/HotelOps.Api/Compact/Contracts/RoomIssueRequests.cs
M	src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs
M	src/HotelOps.Api/Compact/Services/HousekeepingDispatchEvaluator.cs
M	src/HotelOps.Api/Compact/Services/WorkdayService.cs
M	src/HotelOps.Api/Compact/Services/WorkdayService.Scheduling.cs
M	src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs
M	tests/HotelOps.Compact.Tests/HousekeepingDispatchConcurrencyTests.cs
M	tests/HotelOps.Compact.Tests/HousekeepingDispatchDatabaseTests.cs
M	tests/HotelOps.Compact.Tests/HousekeepingDispatchEvaluatorTests.cs
M	tests/HotelOps.Compact.Tests/HousekeepingDispatchReviewTests.cs
A	tests/HotelOps.Compact.Tests/HousekeepingDispatchSupportTests.cs
A	tests/HotelOps.Compact.Tests/TextValidationTests.cs
A	tests/HotelOps.Compact.Tests/WorkdayTargetRoleTests.cs
```

</details>

### X15. Remaining blockers

1. **Database contract**: owner chưa áp dụng reason>=1; không runtime-pass short review reason ở bảng event. SchemaGate counts không phát hiện mismatch; fresh installs cần manual step X9.
2. **Current isolated fixture**: không có admitted V3+Dispatch+Cycle target truy cập được; HK assigned-room/support positive, LINEN intent/no-stock, mixed rollback/replay và full receipt/use/return/end chưa chạy mới. Không tự restore/seed/grant/DDL.
3. **Concurrency/HTTP/E2E**: race tests có COMMIT hoặc fixture riêng; không chạy lên database đọc-only. Asset generation/target concurrent, pooled-return provenance và end-to-end dynamic type→repair còn thiếu. Không external PMS/Booking Simulator/Docker smoke mới.
4. **Historical SQL intermittent**: SELECT pass, lỗi ')' chưa tái hiện và root cause chưa xác định.
5. **Documentation/runtime**: incoming source-derived docs còn các flow legacy; X10 ghi precedence để không dùng chúng triển khai ngược owner decisions. Không coi20partialBF/90ACpass(method-limited) là full acceptance.

Exact BLOCKED29: **AC02, AC04, AC05, AC06, AC15, AC16, AC27, AC29, AC30, AC32, AC43, AC44, AC59, AC65, AC67, AC68, AC69, AC73, AC78, AC79, AC80, AC82, AC83, AC84, AC87, AC88, AC92, AC115, AC119**. NOT_RUN: **AC18**. Không thêm blockers này vào tổngAC thành tiêu chí mới.

### X16. Final owner handoff

Owner review staged merge trong GitHub Desktop/CLI, không tick toàn bộ Changes. X14 là manifest merge hiện tại;173files ngoài index giữ nguyên. main/HEAD phải còn aeca5314, MERGE_HEAD2239f8a6, recovery reference tồn tại, index không conflict. Không `git add -A`, không stash/reset/clean để “dọn”.

Manual completion sau review:

```powershell
git status --short
git diff --name-only --diff-filter=U
git diff --cached --check
git diff --cached --stat
git rev-parse HEAD MERGE_HEAD
git commit -m "merge: integrate housekeeping dispatch with V3 materials and assets"
# Owner quyết định push sau review và kiểm tra remote chưa có thay đổi mới:
git push origin main
```

Nếu remote đã tiến sau2239f8a6, owner xử lý lịch sử mới bằng quy trình merge phù hợp; không force push. Sau push, kiểm CI đúng merge commit, không dùng kết quả X thay GitHub Actions. Trước deploy owner thực hiện SQL handoff X9 trên đúng target và fixture current, chạy affected short review actions và các AC còn BLOCKED. Deploy UI/API cùng phiên bản (KitVersion/groups/nullable documentId/room context); không tự áp legacy scripts. Code merge có thể review/commit trong trạng thái database action pending, nhưng không gọi release READY trước khi contract/runtime được kiểm.

```text
PROJECT = HotelOps
CURRENT_BRANCH = main
LOCAL_HEAD = aeca531476f06557cfdb9bcdfbd8e7f77dd5db96
REMOTE_HEAD = 2239f8a641f3ed31fb2853ea7954287144fc9364
MERGE_BASE = 2134595ddd1c716252eca390cbc9c8f8d3feab4c
RECOVERY_BRANCH = recovery/main-before-integration-aeca5314
MERGE_EXECUTED = YES_NO_FF_NO_COMMIT
MERGE_HEAD = 2239f8a641f3ed31fb2853ea7954287144fc9364
ACTUAL_CONFLICT_COUNT = 1
ACTUAL_CONFLICT_FILES = frontend/src/compact/requests.tsx
CONFLICTS_RESOLVED = YES
UNRESOLVED_CONFLICTS = 0
SEMANTIC_CONFLICTS_FOUND = 2
SEMANTIC_CONFLICTS_FIXED = 2
LOCAL_IMPLEMENTATION_PRESERVED = YES_50_FILES_AND_CURRENT_BUSINESS_RULES
REMOTE_IMPLEMENTATION_PRESERVED = YES_980_PATHS_WITH_RECONCILED_OVERLAPS
LOCAL_PRODUCT_STATUS_VIETNAMESE_PRESERVED = YES
REMOTE_VIETNAMESE_VALIDATION_PRESERVED = YES
PERSISTED_STATUS_CODES_CHANGED = NO
FIXED_INITIAL_KIT_REGRESSION = UNIT_UI_PASS_CURRENT_FULL_SQL_BLOCKED
MID_SHIFT_REQUEST_REGRESSION = UNIT_UI_PASS_SHORT_REASON_INTEGRATION_FIXED
DIRECT_STOREKEEPER_REGRESSION = SOURCE_UI_PASS_HISTORICAL_MANAGER_SQL_CURRENT_E2E_BLOCKED
ROOM_SUPPLY_AUTHORIZATION_REGRESSION = SOURCE_UI_PASS_CURRENT_HK_SQL_BLOCKED
LINEN_COORDINATION_REGRESSION = SOURCE_UI_PASS_POSITIVE_SQL_BLOCKED
MIXED_REQUEST_REGRESSION = UNIT_UI_PASS_CURRENT_SQL_ROLLBACK_RACE_BLOCKED
WAREHOUSE_V3_REGRESSION = SOURCE_UNIT_UI_PASS_FULL_CURRENT_SQL_BLOCKED
HK_FLOOR_OWNERSHIP_REGRESSION = UNIT_UI_PASS_SQL_SKIPPED
HK_CROSS_FLOOR_SUPPORT_REGRESSION = UNIT_UI_PASS_SQL_SKIPPED
HK_ASSIGNED_ROOM_REQUEST_COMPATIBILITY = SOURCE_PREDICATE_AND_TRIGGER_REVIEW_POSITIVE_SUPPORT_SQL_BLOCKED
WORKDAY_FLOOR_SELECTION_REGRESSION = UNIT_UI_PASS
WORKDAY_MANAGER_TARGET_REGRESSION = UNIT_UI_PASS_SQL_SKIPPED
OVERNIGHT_CYCLE_REGRESSION = PATCH_EQUIVALENT_UNIT_UI_PASS
ASSET_TYPE_AUTHORIZATION_REGRESSION = U_V_EVIDENCE_APPLICABLE_CURRENT_UI_PASS
SINGLE_ASSET_REGISTRATION_REGRESSION = CURRENT_UI_PASS_HISTORICAL_SQL_APPLICABLE
BULK_ASSET_REGISTRATION_REGRESSION = CURRENT_UI_PASS_HISTORICAL_SQL_APPLICABLE_RACE_BLOCKED
ASSET_HISTORY_REGRESSION = CURRENT_UI_PASS_HISTORICAL_SQL_APPLICABLE
INSPECTION_REWORK_REGRESSION = UNIT_UI_PASS_E2E_BLOCKED
MAINTENANCE_REGRESSION = UNIT_UI_PASS_E2E_BLOCKED
PMS_REGRESSION = UNIT_UI_PASS_EXTERNAL_E2E_NOT_RUN
CURRENT_REASON_CONSTRAINT = TRIMMED_MIN_10_ENABLED_TRUSTED
INCOMING_SHORT_REASON_POLICY = OWNER_APPROVED_TRIMMED_NONBLANK_1_TO_2000
SRS_REASON_LENGTH_REQUIREMENT = GBR_012_SUPERSEDED_BY_EXPLICIT_OWNER_REPLY_FOR_COMPACT_SCOPE
FRONTEND_BACKEND_VALIDATION_CONSISTENCY = PASS_CURRENT_UNIT_UI
DATABASE_UPDATE_REQUIRED = YES_MANUAL_CONSTRAINT_BY_OWNER
DATABASE_UPDATE_OWNER_INSTRUCTIONS = X9_PREFLIGHT_BACKUP_MANUAL_SQL_POSTCHECK_ROLLBACK
DATABASE_CONTRACT_VERIFIED = METADATA_PASS_SHORT_REVIEW_REASONS_INCOMPATIBLE
SCHEMA_GATE_COMPATIBILITY = METADATA_SELECT_PASS_DOES_NOT_CHECK_REASON_DEFINITION
DOCUMENTATION_CONFLICTS = RECONCILED_X10_LEGACY_AUTOMATION_NOT_REINTRODUCED
BACKEND_BUILD = PASS_0_WARNINGS_0_ERRORS
BACKEND_TESTS = 467_PASS_168_SKIP_0_FAIL
BACKEND_FOCUSED_TESTS = 96_PASS_36_SKIP_0_FAIL
SQL_TESTS = NO_NEW_MUTATION_TESTS_READ_ONLY_SELECT_PASS
FRONTEND_BUILD = PASS_2_EXISTING_SIGNALR_WARNINGS
FRONTEND_FULL_TESTS = 3887_PASS_1_SKIP_0_FAIL
FRONTEND_FOCUSED_TESTS = 52_PASS_0_FAIL_PLUS_VALIDATION_SCRIPT_PASS
COMPACT_CI = 86_PASS_0_FAIL_FINAL_RETRY_EARLIER_TIMEOUT_RETAINED
BUSINESS_FLOW_TOTAL = 20
BUSINESS_FLOWS_SOURCE_REVIEWED = 20
BUSINESS_FLOWS_FULL_E2E_VERIFIED = 0
BUSINESS_FLOWS_PARTIALLY_VERIFIED = 20
BUSINESS_FLOWS_BLOCKED = 20_FULL_E2E_OVERLAPS_PARTIAL_COUNT
ACCEPTANCE_TOTAL = 120
ACCEPTANCE_PASS = 90
ACCEPTANCE_FAIL = 0
ACCEPTANCE_BLOCKED = 29
ACCEPTANCE_NOT_RUN = 1
EXACT_REMAINING_BLOCKED_AC = AC02,AC04,AC05,AC06,AC15,AC16,AC27,AC29,AC30,AC32,AC43,AC44,AC59,AC65,AC67,AC68,AC69,AC73,AC78,AC79,AC80,AC82,AC83,AC84,AC87,AC88,AC92,AC115,AC119
P0_FINDINGS = 0
P1_FINDINGS = 1_OPEN_DATABASE_REASON_CONTRACT_MISMATCH
VERIFIED_INTEGRATION_DEFECTS_FIXED = 2
UNRELATED_FILES_INCLUDED_IN_MERGE = NO
DATABASE_CHANGED = NO_BY_CODEX
DATABASE_SCHEMA_CHANGED = NO
DATABASE_PATCH_FILES_CHANGED_BY_CODEX = NO
DATABASE_PERMISSION_CHANGED = NO
FIXTURE_GUARDS_PRESERVED = YES
SHORT_REASON_SQL_EXECUTED = NO
GIT_COMMIT_CREATED = NO
GIT_PUSH_PERFORMED = NO
SUMMARY_UPDATED = YES_A_W_BYTE_PRESERVED_X1_X16_APPENDED
FINAL_MERGE_STAGED_FILE_COUNT = 984
UNRELATED_UNSTAGED_FILES_PRESERVED = YES_173_FILES_HASH_IDENTICAL
MERGE_READY_FOR_OWNER_COMMIT = YES_CONDITIONAL_CODE_REVIEW_DATABASE_ACTION_PENDING
INTEGRATION_READINESS = NOT_READY_FULL_CURRENT_RUNTIME_BLOCKED
RELEASE_READINESS = NOT_READY
OWNER_NEXT_ACTION = REVIEW_COMMIT_MERGE_MANUAL_DB_X9_PROVISION_FIXTURE_RETEST_PUSH_CI_DEPLOY_WHEN_ACCEPTED
```
