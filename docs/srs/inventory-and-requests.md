# 4.4 Kho, vật tư và yêu cầu

[Mục lục SRS](../SRS_HotelOps.md). Phân biệt inventory document, cấp vật tư theo ca và request workflow. Cùng một nhu cầu có thể liên kết cả ba; không được ghi sổ hai lần bằng cách gọi các đường độc lập.

## 4.4.1 FR-INV-001 — Lập và tra cứu chứng từ kho

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người có quyền lập/đọc chứng từ, thêm/sửa dòng và chuẩn bị phiếu nhập. |
| Tiền điều kiện | Kind được DocumentService hỗ trợ; branch/warehouse/item/unit/source hợp lệ; quyền theo kind/action. |
| Luồng chính | 1. List/detail có filter loại/trạng thái/từ khóa/ngày. 2. Create header. 3. Thêm/sửa lines hoặc receipt-draft. 4. Kiểm version, số lượng/đơn vị và nguồn. 5. Lưu draft cùng lịch sử. |
| Thay thế / Ngoại lệ | Dòng chỉ sửa ở trạng thái cho phép và khi chưa ApprovedBy. Không create REPLENISHMENT bằng đường generic; dùng FR-REQ-004. REUSABLE_ISSUE/RETURN chỉ đọc ở API này, mutation đi custody. |
| Quy tắc / Validation | Quantity > 0, UnitCost/CountedQty nếu có không âm; unit là base unit hoặc conversion thuộc item, factor > 0; sourceLine phải thuộc sourceDocument và đúng item. Không dùng unit cost để suy module tiền tệ/kế toán. |
| Dữ liệu vào → ra | kind/branch/filter; CreateDocumentRequest, DocumentLineRequest, receipt draft → document/lines/page/totals/history. |
| Quyền | Đọc `MR_VIEW`, `REPLENISHMENT_VIEW` hoặc `INVENTORY_VIEW`; ghi theo kind: MR_CREATE, STOCK_RECEIPT_POST, STOCK_ISSUE_POST, STOCKTAKE_PERFORM…; xem bảng quyền. |
| Trạng thái | **Đầy đủ (source)** trong kind whitelist. |
| Nguồn | [src: DocumentService](../../src/HotelOps.Api/Compact/Services/DocumentService.cs), [src: DocumentService.Draft](../../src/HotelOps.Api/Compact/Services/DocumentService.Draft.cs), [src: InventoryDraftController](../../src/HotelOps.Api/Compact/Controllers/InventoryDraftController.cs). |

## 4.4.2 FR-INV-002 — Duyệt yêu cầu vật tư và ghi sổ kho

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người lập gửi MATERIAL_REQUEST; thủ kho/người có quyền duyệt và post phiếu nhập/xuất/hoàn/điều chỉnh/đảo tương ứng. |
| Tiền điều kiện | Document/lines hợp lệ; version/key đúng; source và approval đáp ứng kind cụ thể. |
| Luồng chính | 1. Submit yêu cầu → PENDING_APPROVAL. 2. Approve/reject/request-information tùy state. 3. Derive hoặc lập phiếu đủ nguồn. 4. Post kiểm toàn bộ dòng, quyền và tồn. 5. Ghi stock movements/batch accounting/event trong transaction; cập nhật fulfillment. |
| Thay thế / Ngoại lệ | Material request không phải phiếu để post trực tiếp. Phiếu đã post không sửa/hủy như draft; reversal có điều kiện. Thiếu tồn, vượt approved/source quantity, sai version/key hoặc thiếu approval độc lập làm transaction thất bại. |
| Quy tắc / Validation | Approver khác creator; RETURN/ADJUSTMENT/REVERSAL cần approvedBy khác người post. ISSUE liên kết approved MATERIAL_REQUEST và STOREKEEPER + MR_FULFILL. Không cho tồn âm; stock movement dùng base quantity. Cancel/close chỉ ở trạng thái/loại cho phép, bắt buộc reason. |
| Dữ liệu vào → ra | ActionRequest command/RowVersion/OperationKey/reason/approvedLines; derive request → document, movement và totals/remaining. |
| Quyền | `MR_APPROVE_L1` qua STOREKEEPER; `MR_FULFILL`; `STOCK_RECEIPT_POST/ISSUE_POST/RETURN_POST/ADJUST_POST/REVERSE` theo kind. Source room remediation còn có guard riêng. |
| Trạng thái | **Đầy đủ (source)**; không phải mọi tổ hợp kind × command đều hợp lệ. |
| Nguồn | [src: DocumentService](../../src/HotelOps.Api/Compact/Services/DocumentService.cs), [src: DocumentService.Inventory](../../src/HotelOps.Api/Compact/Services/DocumentService.Inventory.cs), [src: DocumentService.RoomRemediation](../../src/HotelOps.Api/Compact/Services/DocumentService.RoomRemediation.cs), [src: StockBatchAccounting](../../src/HotelOps.Api/Compact/Services/StockBatchAccounting.cs). |

## 4.4.3 FR-INV-003 — Đề nghị và điều chuyển liên chi nhánh

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | OM lập/duyệt đề nghị; thủ kho bên nguồn xuất và bên đích nhận hàng; người có quyền theo dõi tồn liên chi nhánh. |
| Tiền điều kiện | Nguồn/đích khác nhau, kho và hàng hoạt động, quyền tại phía tương ứng; tồn/approved quantity đủ. |
| Luồng chính | 1. Lấy transfer-catalog. 2. Tạo/gửi TRANSFER_REQUEST. 3. Quản lý phía nguồn duyệt độc lập. 4. Thủ kho post TRANSFER. 5. Phía đích lập/post TRANSFER_RECEIPT theo lượng thực nhận. 6. Theo dõi còn trên đường và lịch sử. |
| Thay thế / Ngoại lệ | Nhận từng phần giữ lượng thiếu đang chuyển; không tự đánh dấu đã nhận đủ. Không hủy đề nghị sau khi đã xuất. Cross-branch reversal qua đường generic bị chặn. |
| Quy tắc / Validation | Kiểm role OM/STOREKEEPER ở query/action và quyền từng phía, không dựa chỉ vào INVENTORY_VIEW toàn cục. Lượng approved phải có ít nhất một dòng > 0 và qua kiểm tồn; receipt phải liên kết nguồn. |
| Dữ liệu vào → ra | Source/destination branch/warehouse, lines, versions/keys, receipt quantities → request/transfer/receipt và projection in-transit/shortage. |
| Quyền | `TRANSFER_REQUEST_CREATE/APPROVE`, `STOCK_TRANSFER_POST`, `INVENTORY_VIEW` cùng role và branch guard. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: DocumentService.Transfers](../../src/HotelOps.Api/Compact/Services/DocumentService.Transfers.cs), [src: TransferStatusProjection](../../src/HotelOps.Api/Compact/Services/TransferStatusProjection.cs), [src: transfers.tsx](../../frontend/src/compact/transfers.tsx). |

## 4.4.4 FR-INV-004 — Kiểm kê và điều chỉnh theo lô

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Thủ kho lập kiểm kê, ghi đếm và tạo điều chỉnh; người đủ quyền khác duyệt theo quy tắc độc lập. |
| Tiền điều kiện | STOCKTAKE đang IN_PROGRESS, kho hợp lệ; dữ liệu item/count đầy đủ; quyền tương ứng. |
| Luồng chính | 1. Thêm stocktake-items/snapshot expected. 2. Ghi CountedQty. 3. Count → COUNTED. 4. Derive adjustment theo chênh lệch. 5. Chọn adjustment-batches nếu cần. 6. Duyệt và post theo FR-INV-002. |
| Thay thế / Ngoại lệ | Thiếu count, item lặp trong kiểm kê, lô không hợp lệ hoặc chênh lệch không khớp bị chặn. Tồn thay đổi sau snapshot yêu cầu kiểm đếm lại. Dòng đã điều chỉnh không được điều chỉnh lặp. |
| Quy tắc / Validation | Quantity điều chỉnh bằng trị tuyệt đối chênh lệch; approved adjustment phải đủ toàn bộ lượng. Không dùng phiếu điều chỉnh để xuất hàng ngoài quy trình. |
| Dữ liệu vào → ra | warehouse/item/count, stocktake/version/key, batch selection → stocktake lines, adjustment document, ledger/batch entries. |
| Quyền | `STOCKTAKE_PERFORM`, `STOCK_ADJUST_POST`; thêm role-path riêng với điều chỉnh tiêu hao theo service. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: DocumentService.Draft](../../src/HotelOps.Api/Compact/Services/DocumentService.Draft.cs), [src: DocumentService.BatchAdjustment](../../src/HotelOps.Api/Compact/Services/DocumentService.BatchAdjustment.cs), [src: DocumentService](../../src/HotelOps.Api/Compact/Services/DocumentService.cs). |

## 4.4.5 FR-INV-005 — Phân loại vòng đời và theo dõi lô

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | OM cấu hình lifecycle item; thủ kho kiểm metadata lô; người đọc kho xem tồn/expiry/lịch sử. |
| Tiền điều kiện | Item/branch/lô tồn tại, quyền đúng; thay cấu hình không phá dữ liệu đang sử dụng theo guard. |
| Luồng chính | 1. Đọc/sửa profile. 2. Nhập hàng tạo batch theo metadata cần thiết. 3. Xem batch/history. 4. Thủ kho verify metadata với reason/version. 5. Xuất/hoàn qua accounting cập nhật batch entries và staff batch balance. |
| Thay thế / Ngoại lệ | Thiếu metadata, classification không hợp lệ, lô hết hạn/không khả dụng hoặc thay profile xung đột chịu validation tại service. Không coi quantity UI tự tính là nguồn tồn chính thức. |
| Quy tắc / Validation | Phân loại CONSUMABLE/REUSABLE/ASSET; FIFO/FEFO trong StockBatchAccounting tùy profile. Expiry dùng ngày UTC+7 trong query hiện tại, không tự đồng bộ mọi timezone. |
| Dữ liệu vào → ra | ItemLifecycleRequest, batchId/metadata/version/reason, filters → profiles, batches, history/quantities. |
| Quyền | Configure role-path OM + `ROOM_SUPPLY_CONFIG`; đọc `INVENTORY_VIEW` hoặc cấu hình theo endpoint; verify STOREKEEPER + INVENTORY_VIEW. |
| Trạng thái | **Đầy đủ (source)**; timezone là Open Issue. |
| Nguồn | [src: InventoryLifecycleService](../../src/HotelOps.Api/Compact/Services/InventoryLifecycleService.cs), [src: StockBatchAccounting](../../src/HotelOps.Api/Compact/Services/StockBatchAccounting.cs), [src: ExpiryWarningPolicy](../../src/HotelOps.Api/Compact/Services/ExpiryWarningPolicy.cs). |

## 4.4.6 FR-INV-006 — Custody đồ tái sử dụng và đề nghị hủy

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Thủ kho/nhân viên đủ điều kiện theo dõi vị trí/số lượng đồ reusable, di chuyển custody và đề xuất hủy; OM quyết định. |
| Tiền điều kiện | Position thuộc branch/caller được phép, quantity/state/đích hợp lệ, rowversion/key theo request. |
| Luồng chính | 1. Xem positions/destinations/history. 2. Move theo destination/state được service cho phép. 3. Với đồ cần loại bỏ, propose write-off. 4. OM xem đề nghị và quyết định. 5. Ghi reusable movements/write-off và số lượng tương ứng. |
| Thay thế / Ngoại lệ | Nhân viên chỉ thao tác custody của mình theo role/cleaning context; lượng vượt khả dụng, đích sai hoặc đề nghị đã quyết định bị chặn. Mất/hỏng có provenance riêng, không giả hoàn đủ về kho. |
| Quy tắc / Validation | Custody reusable tách khỏi ledger tiêu hao; không post REUSABLE_ISSUE/RETURN qua generic document command. Kiểm độc lập/trạng thái theo proposal và movement; lịch sử giữ lại sau quyết định. |
| Dữ liệu vào → ra | positionId, move/write-off request, quantity/destination/state/reason/version/key; decision → positions/movement/proposal/status. |
| Quyền | STOREKEEPER + `STOCK_ISSUE_POST` cho nghiệp vụ kho; HK_STAFF + `CLEANING_EXECUTE` trong nhánh cá nhân; OM + `ROOM_SUPPLY_CONFIG` cho decision. Đọc own/broad theo service. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: ReusableInventoryService](../../src/HotelOps.Api/Compact/Services/ReusableInventoryService.cs), [src: ReusableAccounting](../../src/HotelOps.Api/Compact/Services/ReusableAccounting.cs), [src: ReusableMissingCustody](../../src/HotelOps.Api/Compact/Services/ReusableMissingCustody.cs). |

## 4.4.7 FR-SUP-001 — Cấu hình cấp đầu ca, định mức phòng và tồn tối thiểu

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | OM cấu hình nhóm vật tư/định mức; người được quyền tại nhánh cập nhật ngưỡng tồn tối thiểu theo endpoint. |
| Tiền điều kiện | Item hoặc asset đúng loại/branch, kho hoạt động, lifecycle phù hợp, version hợp lệ. |
| Luồng chính | 1. Đọc configuration/minimum. 2. Nhập nhóm, lượng đầu ca, lượng theo khách, unit/kho và active. 3. Validate và lưu. 4. Dùng snapshot cho ca/công việc mới; tính minimum và cảnh báo theo cấu hình. |
| Thay thế / Ngoại lệ | Chọn cả item/asset hoặc không chọn; unit khác base; số lượng âm/không hợp lệ; asset đặt sai nhóm; thiếu một warehouse active bị chặn. |
| Quy tắc / Validation | Nhóm A/B/C; asset thuộc C và không có warehouse/unit/minimum tồn. A active yêu cầu InitialQuantity và PerGuestQuantity > 0. B chỉ auto issue đầu ca cho reusable phù hợp; không cấp fill như nhóm A. Required = room capacity × perGuestQuantity, không dùng hồ sơ khách chưa tồn tại. |
| Dữ liệu vào → ra | SaveSupplyConfigurationRequest, SaveStockMinimumRequest với version cấu hình/policy → configuration/minimum hiện tại. |
| Quyền | Save configuration và SaveMinimum đều cần role-path OM + `ROOM_SUPPLY_CONFIG`; SaveMinimum kiểm thêm `INVENTORY_VIEW`. Đọc configuration chấp nhận quyền cấu hình hoặc `STAFF_SUPPLY_VIEW` theo scope; đọc minimum cần `INVENTORY_VIEW`. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: SupplyConfigurationService](../../src/HotelOps.Api/Compact/Services/SupplyConfigurationService.cs), [src: supply-configuration.tsx](../../frontend/src/compact/supply-configuration.tsx). |

## 4.4.8 FR-SUP-002 — Cấp đầu ca và ghi nhận vật tư theo công việc

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Hệ thống cấp theo ca HK và ghi nhận vật tư khi nhân viên nhận công việc; nhân viên/giám sát xem số dư và đánh giá phòng. |
| Tiền điều kiện | Ca HK WORKING hợp lệ, allocation chưa đóng, cấu hình/lô/kho đáp ứng; work/assignment hiện tại. |
| Luồng chính | 1. Đồng bộ bắt đầu ca tạo allocation/snapshot, cấp đầu ca trong transaction theo cấu hình. 2. Khi accept cleaning, kiểm số dư và định mức công việc. 3. Ghi nhận tiêu hao tại acceptance theo luồng hiện hành, lưu bằng chứng/snapshot. 4. Khi complete/reassign/recovery, xử lý reservation và provenance theo state để không ghi trùng. |
| Thay thế / Ngoại lệ | Thiếu tồn/lô, allocation cũ chưa đóng, thiếu configuration hoặc dữ liệu lịch sử không khớp bị chặn/ghi shortage theo nhánh. Retry không được ghi tiêu hao lần nữa. Dữ liệu cũ còn RESERVED đi nhánh tương thích, không suy mọi work hiện hành chỉ reserve đến lúc complete. |
| Quy tắc / Validation | Lịch sử giữ lượng/định mức tại thời điểm nghiệp vụ; đổi norm hiện tại không sửa assessment cũ. Consumable và reusable theo hai accounting riêng. Không yêu cầu nhân viên nhập lại từng vật tư trong completion mới. |
| Dữ liệu vào → ra | Tick/assignment và accept/complete command → allocation/balance/ledger/reservation/batch/custody evidence; room-assessment đọc snapshot. |
| Quyền | System transaction hoặc caller `CLEANING_EXECUTE` với ownership/ca; xem `STAFF_SUPPLY_VIEW` theo own/branch. |
| Trạng thái | **Đầy đủ (source)**; tự động hóa chỉ chạy khi worker hoặc đường đồng bộ hiện hành được gọi. |
| Nguồn | [src: StaffSupplyService](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.cs), [src: StaffSupplyService.Reservations](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Reservations.cs), [src: StaffSupplyService.Completion](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Completion.cs), [src: StaffSupplyService.Assessment](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Assessment.cs). |

## 4.4.9 FR-SUP-003 — Hoàn vật tư sau kết thúc ca

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Nhân viên HK chủ động kết thúc ca; hệ thống lập lịch hoàn lượng còn lại và đóng allocation. |
| Tiền điều kiện | Ca đã bắt đầu và kết thúc đúng luồng, allocation chưa đóng; trách nhiệm công việc/ảnh/vật tư được giải quyết theo guard. |
| Luồng chính | 1. End shift qua FR-WD-003. 2. Ghi sự kiện lịch hoàn. 3. Sau mốc scheduledAt + 5 phút, đường đồng bộ return xử lý. 4. Giải phóng reservation còn phù hợp, hoàn consumable/reusable đúng provenance, ghi chứng từ/ledger. 5. Đóng allocation và xử lý request refill còn treo. |
| Thay thế / Ngoại lệ | Worker chạy muộn thì hoàn muộn hơn mốc, không cam kết đúng 5 phút tuyệt đối. Chạy lặp không được tạo movement trùng. Có mismatch số dư/reservation thì không giả đóng thành công. |
| Quy tắc / Validation | HK WORKING không tự kết thúc chỉ vì hết giờ lịch. Không mô tả hoàn tức thời khi bấm end. Reusable mất/hỏng không được đếm như đồ sạch hoàn kho; recovery đã nhận giữ bằng chứng. |
| Dữ liệu vào → ra | shift end/version/key; clock tick → scheduled return/audit, inventory/supply/reusable movements, CLOSED allocation. |
| Quyền | End ca bản thân theo ATTENDANCE_RECORD; return là luồng hệ thống có transaction/lock, không có API public tùy ý hoàn thay. |
| Trạng thái | **Đầy đủ (source)**; chưa xác nhận worker đang chạy tại target. |
| Nguồn | [src: StaffSupplyService.Return](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs), [src: StaffSupplyService.Reusable](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Reusable.cs), [src: ShiftExpiryService](../../src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs), [src: StaffSupplyService.AcceptedRecovery](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.AcceptedRecovery.cs). |

## 4.4.10 FR-SUP-004 — Tra cứu vật tư nhân viên và chứng từ cấp/hoàn

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Nhân viên xem allocation của mình; giám sát/thủ kho/quản lý có quyền theo dõi số dư, lịch sử và chứng từ nghiệp vụ. |
| Tiền điều kiện | Quyền đọc own/branch phù hợp; allocation/work/document nguồn nhìn thấy được. |
| Luồng chính | 1. Đọc allocations và history. 2. Mở supply document hoặc room-assessment. 3. Tại documents/staff-issues, xem danh sách/nhóm chứng từ và chi tiết theo key. 4. Đối chiếu cấp, tiêu hao, hoàn và số dư từ evidence. |
| Thay thế / Ngoại lệ | Không có quyền hoặc key/ID không tồn tại trả lỗi; dữ liệu lịch sử thiếu bằng chứng không được thay bằng định mức hiện tại. |
| Quy tắc / Validation | Chứng từ nhân viên có projection từ nhiều nguồn; không tạo thêm stock movement khi xem. Inventory documents và supply documents có định danh khác nhau. |
| Dữ liệu vào → ra | branch/allocation/work/document/key/filter → balances, lines/history, quantities và nguồn chứng từ. |
| Quyền | `STAFF_SUPPLY_VIEW` và scope; document aggregation kiểm authority tại DocumentService.StaffIssues. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: StaffSupplyService](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.cs), [src: StaffSupplyService.Assessment](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Assessment.cs), [src: DocumentService.StaffIssues](../../src/HotelOps.Api/Compact/Services/DocumentService.StaffIssues.cs). |

## 4.4.11 FR-REQ-001 — Cấu hình và lựa chọn loại yêu cầu nội bộ

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Actor cấu hình quản lý type nội bộ; người tạo lấy các type được phép dùng trong ngữ cảnh/branch. |
| Tiền điều kiện | Quyền cấu hình hoặc IR_VIEW/IR_CREATE phù hợp; type và branch tồn tại/active. |
| Luồng chính | 1. Đọc work/internal-request-types hoặc requests/types. 2. Tạo/sửa type nội bộ bằng config endpoint. 3. UI lấy schema/options của type phù hợp để lập yêu cầu. |
| Thay thế / Ngoại lệ | Type/config không hợp lệ, trùng hoặc stale version bị chặn theo InternalRequestConfig. OM không có quyền tạo request thông thường chỉ nhờ được xem type. |
| Quy tắc / Validation | `requests/types` trả CONSUMABLE_REFILL_REQUEST cho HK đủ quyền và WAREHOUSE_REPLENISHMENT_REQUEST cho STOREKEEPER đủ quyền; không hiển thị mọi workflow cho mọi actor. Room-issue types cấu hình riêng ở FR-INC-004. |
| Dữ liệu vào → ra | branch, InternalRequestType request/version → type definitions/options theo role. |
| Quyền | Ghi type nội bộ cần role-path OM + `IR_VIEW` và không thuộc actor OWNER read-only; `IR_VIEW`, `IR_CREATE`, `REPLENISHMENT_CREATE` theo loại khi đọc lựa chọn. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: WorkService.InternalRequestConfig](../../src/HotelOps.Api/Compact/Services/WorkService.InternalRequestConfig.cs), [src: RequestWorkflowService](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs). |

## 4.4.12 FR-REQ-002 — Yêu cầu nội bộ thông thường

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người yêu cầu và người xử lý đủ quyền tạo, chuyển, nhận, thực hiện và xác nhận INTERNAL_REQUEST thông thường. |
| Tiền điều kiện | Loại yêu cầu hợp lệ, thông tin phòng/department/người nhận phù hợp, caller có quyền và không thuộc role bị chặn mutation. |
| Luồng chính | 1. Create DRAFT. 2. Submit → SUBMITTED. 3. Route → PENDING_ACCEPTANCE. 4. Accept → ACCEPTED; start → IN_PROGRESS. 5. Complete → COMPLETED; verify → CLOSED. 6. Lưu assignment/event/interval theo service. |
| Thay thế / Ngoại lệ | Reject tại pending acceptance, reopen completed/closed hoặc cancel theo state/permission. Domain refill/replenishment/room-issue phải qua workflow chuyên biệt; generic action không tự thay cho duyệt/nhận kho. |
| Quy tắc / Validation | WorkRules chỉ là transition nền; WorkService thêm type/visibility, người tạo/người xử lý và quyền verify. OWNER và OM bị chặn mutation thông thường dù có grant cũ. |
| Dữ liệu vào → ra | CreateWorkRequest Kind=INTERNAL_REQUEST và ActionRequest → work/assignment/event, domain projection khi có. |
| Quyền | `IR_VIEW`, `IR_CREATE`, `IR_PROCESS`, `IR_OVERDUE_HANDLE` theo action + guard; không cấp role mới từ SRS cũ. |
| Trạng thái | **Đầy đủ (source)** trong phạm vi action service cho phép. |
| Nguồn | [src: WorkRules](../../src/HotelOps.Api/Compact/Services/WorkRules.cs), [src: WorkService](../../src/HotelOps.Api/Compact/Services/WorkService.cs), [src: WorkService.RequestVisibility](../../src/HotelOps.Api/Compact/Services/WorkService.RequestVisibility.cs), [src: InternalRequestVisibility](../../src/HotelOps.Api/Compact/Services/InternalRequestVisibility.cs). |

## 4.4.13 FR-REQ-003 — Bổ sung vật tư cho ca nhân viên

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | HK_STAFF xin cấp thêm từ allocation đang hoạt động; thủ kho nhận xử lý và cấp đủ yêu cầu. |
| Tiền điều kiện | Allocation của chính caller, ca WORKING và còn trong cửa sổ được phép xin; snapshot có item, không còn refill mở. |
| Luồng chính | 1. Lấy refill-options. 2. Gửi allocationId/items/reason/key. 3. Tạo request **PENDING_STOREKEEPER**. 4. Thủ kho claim và issue đủ mọi dòng trong một transaction. 5. Ghi số lượng cấp, đóng FULFILLED/work CLOSED. |
| Thay thế / Ngoại lệ | Người tạo HK có thể cancel khi còn mở theo guard; thủ kho có thể reject có reason. Sai item/số lẻ/lượng thiếu, cấp một phần, hết ca hoặc request mở trùng bị chặn. Trạng thái PENDING_SUPERVISOR/PENDING_OPERATIONS_MANAGER còn có nhánh tương thích, không phải tuyến bắt buộc cho refill mới. |
| Quy tắc / Validation | 1–100 item duy nhất, lượng dương/hợp lệ/nguyên; item thuộc snapshot và classification CONSUMABLE hoặc REUSABLE. Issue xác nhận đúng số lượng yêu cầu, không giảm từng dòng. Idempotency cùng key phải cùng payload. |
| Dữ liệu vào → ra | CreateRefillWorkflowRequest; Request action/approvedItems/version/key → request detail, cấp vật tư, event/status. |
| Quyền | HK_STAFF + `IR_CREATE` own, không có role OM; thủ kho theo HandlerAuthority/queue/ca và quyền cấp. |
| Trạng thái | **Đầy đủ (source)**; tuyến trực tiếp này thay mô tả cũ phải qua OM cho mọi refill. |
| Nguồn | [src: RequestWorkflowService.Actions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs), [src: RequestWorkflowService.RefillOptions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.RefillOptions.cs), [src: StaffSupplyService.RefillRouting](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.RefillRouting.cs). |

## 4.4.14 FR-REQ-004 — BF-04 bổ sung hàng cho kho và giao hàng

Quyết định owner AC-D01 ngày 16/12/2026 thay yêu cầu OM duyệt đối với hồ sơ mới. Actor: **Storekeeper / System**. Duyệt MATERIAL_REQUEST vẫn là nghiệp vụ riêng, không bị loại bỏ.

| Thuộc tính | Đặc tả |
|---|---|
| Trigger | Tồn khả dụng dưới mức tối thiểu hoặc thiếu để đáp ứng nhu cầu vật tư đã duyệt; LowStockService giữ cảnh báo theo available thực. Không tự tạo yêu cầu/nhập kho. |
| Tiền điều kiện | STOREKEEPER active, session/membership/branch/kho và ca hợp lệ; quyền cùng role path, handler/queue/version/key hợp lệ. |
| Luồng chính | Tạo với supplier/source, items, lượng và lý do → kiểm yêu cầu tương tự → liên kết rõ hoặc tạo nhu cầu độc lập → PENDING_STOREKEEPER → kế hoạch ngày/lượng giao → PENDING_RECEIPT → kiểm từng chuyến giao → post lượng chấp nhận → giữ thiếu hoặc FULFILLED/Work CLOSED. |
| Lượng | Requested bất biến. Remaining=max(0,requested−received). 10 → nhận 3/4/3 còn 7/3/0. Giao 12 có thể nhận 10/từ chối 2; nhận 12 cần AcceptExcess và lý do. Không sửa approved/requested để hợp thức hóa hàng dư. |
| Kiểm hàng | Lưu mã chuyến, supplier, item yêu cầu/thực giao, delivered/accepted/rejected, condition, lý do, receiver/time. Wrong/damaged/expired/dirty/unverified không được accepted. Rejection có event bền vững dù không tạo receipt. |
| Accounting | Create/plan/rejected không tăng kho. Accepted tạo RECEIPT/lines/movements/accounting trong cùng transaction với decision/audit/notification. Consumable vào QUARANTINED, cần verify; reusable chỉ GOOD đã kiểm vào READY. Không tự tạo fixed assets. |
| Nhu cầu trùng | Candidate cùng branch/kho/item còn outstanding. RequirementKey khác OperationKey; nguồn MR phải thực sự approved/còn thiếu. Link không tăng requested và không tự gộp nhu cầu độc lập; key nguồn đã liên kết không được liên kết lại. |
| Chuyến giao trùng | Identity gồm branch+kho+supplier chuẩn hóa+mã chuyến, độc lập actor/HTTP key. Một mã chuyến chỉ ghi một quyết định trên một yêu cầu trong scope này; không dùng lại mã để tách cùng chuyến qua nhiều requests. |
| Quyền | Create/plan: STOREKEEPER+REPLENISHMENT_CREATE; receive: STOREKEEPER+REPLENISHMENT_RECEIVE+STOCK_RECEIPT_POST. OM chỉ đọc theo visibility hiện có, không là bước duyệt trung gian; không thêm grant. |
| Ngoại lệ | Stale version/changed replay/claim sai bị chặn. Outstanding giữ mở; không thêm quyền đóng thiếu/cancel BF04. Cần owner quyết định riêng nếu muốn miễn phần còn lại. |
| Tương thích | BF04_CREATED có Version=BF04/1 phân biệt hồ sơ mới. Hồ sơ không marker giữ approval/reject/receipt cũ; không tự migrate pending OM hoặc sửa người duyệt lịch sử. Không suy version từ ApprovedBy NULL. |
| Contract triển khai | Cần patch 20261216_bf04_replenishment.sql và API/UI đồng phiên bản; SchemaGate từ chối contract cũ. Primary chưa được agent patch. |
| Nguồn/kiểm chứng | [Request workflow](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Replenishment.cs), [accounting adapter](../../src/HotelOps.Api/Compact/Services/DocumentService.Bf04.cs), [SQL patch](../../database/patches/20261216_bf04_replenishment.sql). Kết quả thực thi và giới hạn tại mục AC của báo cáo hợp nhất. |

## 4.4.15 FR-REQ-005 — Hàng đợi, nhận trách nhiệm và truy vết yêu cầu

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người tạo, người xử lý và người quản lý có quyền xem request theo queue và claim/release trách nhiệm. |
| Tiền điều kiện | `IR_VIEW`, visibility của request và role queue phù hợp; handler còn đủ điều kiện/ca. |
| Luồng chính | 1. Lọc mine/action/progress/completed/rejected/all. 2. Đọc detail/history/lines. 3. Claim để nhận hoặc release. 4. Thực hiện command domain đúng stage. 5. Lưu queue role, handler, actor role, correlation và version trong request event. |
| Thay thế / Ngoại lệ | Người khác đang claim hợp lệ thì không chiếm; stale claim chỉ được nhận lại khi HandlerAuthority cho phép. Domain ngoài refill/replenishment chỉ claim/release ở endpoint chung; còn quyết định phải qua domain service. |
| Quy tắc / Validation | OM action queue chỉ nhận loại được code cho phép; có quyền đọc rộng không có nghĩa sửa mọi request. OperationKey/payload hash ngăn retry khác nội dung. |
| Dữ liệu vào → ra | branch/queue/search/page, id, action/version/key → Page<RequestWorkflowSummary>, detail, event/handler/status. |
| Quyền | `IR_VIEW` + visibility; mutation theo HandlerAuthority, queue role, quyền domain và ca. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: RequestWorkflowService](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs), [src: RequestWorkflowService.Actions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs), [src: RequestWorkflowService.Domain](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Domain.cs), [src: RequestWorkflowVisibility](../../src/HotelOps.Api/Compact/Services/RequestWorkflowVisibility.cs). |
