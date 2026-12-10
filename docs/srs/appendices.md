# 10. Phụ lục, Open Issues và giới hạn kiểm thử

[Mục lục SRS](../SRS_HotelOps.md).

## 10.1 Thuật ngữ

| Thuật ngữ | Nghĩa trong tài liệu |
|---|---|
| Compact | Runtime được Program/CompactHost và frontend main lựa chọn ở snapshot. |
| Legacy | Mã/mapping/UI cũ còn trong repo nhưng không tự trở thành capability đang được entry point phục vụ. |
| Branch | Chi nhánh/phạm vi nghiệp vụ; khác department. |
| Membership | Quan hệ user với branch/department theo loại và thời gian hiệu lực. |
| Role / permission / grant | Role là nhóm vai trò; permission là mã hành động; grant gắn permission với role và data scope. |
| ALL / BRANCH / OWN | Phạm vi Access kiểm; OWN còn cần quan hệ người tạo/người được giao/người nhận theo service. |
| RowVersion | Token concurrency của bản ghi; stale version phải bị xử lý, không âm thầm ghi đè. |
| OperationKey | Định danh thao tác/retry; ý nghĩa duplicate/replay do từng service quyết định. |
| Turnover | Chu kỳ sử dụng/làm phòng, dùng ngăn bằng chứng cũ áp dụng sang chu kỳ khác. |
| Operational status / readiness | Trạng thái sử dụng phòng khác kết quả đủ điều kiện phục vụ; không ghép thành một enum tự suy. |
| CLEANING / REWORK / INSPECTION | Dọn, làm lại, kiểm tra; cùng WorkItem nhưng khác workflow và authority. |
| Paper inspection | Ghi PASS/FAIL từ kiểm tra thực tế/giấy, vẫn có work/event/finding điện tử. |
| Room issue | Báo BROKEN/MISSING với đối tượng và ảnh hưởng READINESS/SAFETY, có domain workflow. |
| Maintenance attempt | Một lần thực hiện sửa; COMPLETED/FAIL không đồng nghĩa incident hoặc block đã đóng. |
| Allocation | Đợt cấp vật tư gắn nhân viên và ca. |
| Reservation | Lượng vật tư gắn công việc; có nhánh lịch sử và xử lý theo state, không đồng nghĩa mọi tiêu hao hiện tại chờ đến complete. |
| Refill | Cấp bổ sung vật tư cho allocation ca nhân viên. |
| Replenishment | Bổ sung hàng cho kho, có phê duyệt và receipt. |
| Inventory document | Chứng từ nghiệp vụ kho; không phải hóa đơn khách lưu trú. |
| Stock ledger / batch entry | Sổ biến động kho tổng và bút toán chi tiết theo lô. |
| Custody reusable | Trách nhiệm giữ/vị trí/trạng thái đồ tái sử dụng; tách khỏi tiêu hao. |
| FIFO / FEFO | Ưu tiên nhập trước/hết hạn trước khi chọn lô theo profile và accounting hiện có. |
| Snapshot | Bản chụp dữ liệu nghiệp vụ tại thời điểm xử lý để giữ lịch sử khi cấu hình thay đổi. |
| NFR | Ràng buộc phi chức năng có bằng chứng trong source/config; không tự tạo SLA. |
| Not Run | Chưa thực thi trong lượt đặc tả; không có nghĩa không tồn tại test. |

Nguồn định nghĩa: [Access](../../src/HotelOps.Api/Compact/Security/Access.cs), [WorkRules](../../src/HotelOps.Api/Compact/Services/WorkRules.cs), [RoomService](../../src/HotelOps.Api/Compact/Services/RoomService.cs), [StaffSupplyService](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.cs), [DocumentService](../../src/HotelOps.Api/Compact/Services/DocumentService.cs), [StockBatchAccounting](../../src/HotelOps.Api/Compact/Services/StockBatchAccounting.cs).

## 10.2 Điểm cần xác nhận

Giữ mã OI từ khảo sát để truy vết. Các mục dưới đây cần quyết định hoặc bằng chứng target trước khi dùng SRS như baseline nghiệm thu; không chặn việc mô tả trung thực source và không cấp phép sửa code/schema.

| ID | Cần xác nhận | Xử lý trong SRS / ảnh hưởng |
|---|---|---|
| OI-01 | Baseline sản phẩm nghiệm thu có bao gồm legacy không? | Hiện trạng chọn Compact vì entry point; 512 khai báo HTTP legacy và UI ngoài closure có phụ lục. Không nhận là module đang chạy. [Program](../../src/HotelOps.Api/Program.cs), [inventory](../analysis-notes/endpoint-inventory.csv). |
| OI-02 | Target DB và revision nào sẽ nghiệm thu? | SchemaGate kỳ vọng marker 3.0.0, 57/234/116/38; chưa đo live. Tài liệu cũ có số khác. [SchemaGate](../../src/HotelOps.Api/Compact/Infrastructure/SchemaGate.cs). |
| OI-03 | Chuỗi delta/seed chính thức và catalog sau ALTER của target? | Phân biệt bốn patch legacy với renderer Compact và patch refill muộn ngoài fresh chain. Chưa replay/đọc catalog vật lý cuối. [renderer](../../deployment/render-migration.mjs), [schema evidence](../analysis-notes/schema-evidence.json). |
| OI-04 | Ma trận role/grant live cần chốt? | Ma trận source là có điều kiện; P0 có tám role nền, renderer khôi phục nhân viên bảo trì. Hard guards và grant live có thể khác tên role/mô tả cũ. [ma trận](permissions.md). |
| OI-05 | OPERATIONAL/FE-11 có được tuyên bố retired trong baseline sản phẩm? | SRS đánh dấu một phần: engine/history còn, OM bị chặn mutation và worker không sinh mới. Không hứa module giao việc thông thường đầy đủ. [Authorization](../../src/HotelOps.Api/Compact/Services/WorkService.Authorization.cs), [worker](../../src/HotelOps.Api/Compact/Services/OperationsWorker.cs). |
| OI-06 | Chốt mốc nghiệp vụ ca/vật tư thay tài liệu cũ? | Code hiện hành: HK chủ động kết ca, return scheduled +5 phút, tiêu hao khi nhận việc theo luồng mới, refill mới tới thủ kho. Cần xác nhận nghiệp vụ chấp nhận các khác biệt này. [Return](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs), [Request actions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs). |
| OI-07 | Môi trường chính local/AWS, worker nào bật và workflow deploy nào hiệu lực? | Compose và launcher có khác cấu hình; CI deploy có gate feature branch. Không suy push main sẽ deploy hay worker đang chạy. [Compose](../../docker-compose.yml), [deploy workflow](../../.github/workflows/deploy.yml). |
| OI-08 | SMTP/email reset và AI provider đã được nghiệm thu tại target chưa? | Đã đặc tả config gate/fallback; chưa gửi thư/gọi provider. Cần xác nhận provider, trạng thái delivery và dữ liệu được phép gửi. [InvitationEmail](../../src/HotelOps.Api/Compact/Services/InvitationEmail.cs), [AdvisoryProvider](../../src/HotelOps.Api/Compact/Services/AdvisoryProvider.cs). |
| OI-09 | Bộ test bắt buộc và fixture SQL chuẩn của snapshot? | Solution chỉ Compact.Tests; test SQL có environment gate, harness có intercepted API. Chưa chạy build/test/API/SQL trong tác vụ docs. [solution](../../HotelOps.slnx), [test inventory](../analysis-notes/test-inventory.json). |
| OI-10 | Artifact/report nào cần bổ sung vào nguồn kiểm chứng phát hành? | Nhiều link lịch sử trỏ file local/untracked; không lấy PASS ở tên report làm kết quả snapshot hiện tại. [Khảo sát](../_analysis-notes.md). |
| OI-11 | Hỗ trợ timezone chỉ Việt Nam hay đa timezone? Tiền tệ hiển thị có cần chuẩn riêng? | Ca dùng timezone branch; expiry dùng UTC+7; browser dùng local. Chưa có multi-currency/tỷ giá hoặc accounting contract; UnitCost không chứng minh chúng. [WorkdayService](../../src/HotelOps.Api/Compact/Services/WorkdayService.cs), [InventoryLifecycleService](../../src/HotelOps.Api/Compact/Services/InventoryLifecycleService.cs), [api.ts](../../frontend/src/compact/api.ts). |
| OI-12 | ResourceDto và dynamic route có được giữ làm contract phát hành? | Đã phân rã FR/commands và ghi scalar reflection. Cần quyết định baseline API; không tự thay contract sang DTO độc lập khi chỉ viết SRS. [ApiSupport](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [endpoints](endpoints.md). |
| OI-13 | Có cần binary source và runtime acceptance trước ban hành chính thức? | 190 file binary/non-UTF8 ở khảo sát chỉ metadata/hash, chưa đọc DOCX/ảnh/backup; không có live API/SQL hay browser ứng dụng. Các preview Mermaid mới chỉ kiểm sơ đồ tài liệu. [Khảo sát](../_analysis-notes.md). |

## 10.3 Chức năng chưa có bằng chứng kiểm thử trực tiếp đầy đủ

Tất cả test trong [ma trận](traceability.md) đều **Not Run** ở lượt này. Có source test liên quan cho phần lớn FR nhưng không có căn cứ tính coverage phần trăm. Các khoảng trống dưới đây là kết quả đối chiếu hữu hạn, không tuyên bố đã chứng minh tuyệt đối không có test ở mọi file legacy.

| Nhóm | Bằng chứng còn thiếu |
|---|---|
| FR-AUTH-001 | Login/session Compact đầy đủ: token/revocation/expiry/security stamp/lockout qua HTTP. |
| FR-AUTH-005 | Invitation/forgot/setup với token hết hạn, lease/retry và email delivery thực. |
| FR-CAT-003 | Workspace options kết hợp nhiều role/membership/grant. |
| FR-ROOM-003 | Block/unblock với source work, SAFETY và concurrency hiện hành. |
| FR-AST-001 | Toàn luồng move/condition/handover/retire trên Compact DB. |
| FR-INV-004 | Kiểm kê–recount–adjustment batches với concurrent stock change. |
| FR-WORK-003 | Test ảnh/policy chưa đủ upload/download/invalidate/file failure/quyền owner. |
| FR-MT-002 | Test UI thay tài sản intercept API, chưa chứng minh transaction/follow-up và lịch sử asset. |
| FR-INV-002/005/006 | Test receipt/reusable liên quan chưa bao phủ mọi kind, reversal, FIFO/FEFO và write-off. |
| FR-REQ-005 | Claim/release và takeover handler hết điều kiện khi nhiều request đồng thời. |
| FR-INS-001/002/003 | Độ đúng aggregate và dữ liệu report toàn scope; CSV test không kiểm query SQL. |
| FR-NOT-001 / FR-ADV-001 | LongPolling delivery/reconnect và provider thật; text/math/UI policy không thay kiểm tích hợp. |

## 10.4 Nội dung lịch sử hoặc chỉ ở kế hoạch

| Nội dung | Phân loại trong SRS |
|---|---|
| Controller, DbContext và frontend legacy | Có code, **không nối runtime hiện tại**; không nhận là “Đầy đủ” của Compact. |
| 10 TSX Compact không reachable | Có component, **một phần/không nối shell** theo import closure; liệt kê ở [giao diện](interfaces.md). |
| Bỏ workday, bỏ/đổi các module theo simplification report | Đề xuất/lịch sử; workday hiện có code/runtime, không mô tả đã xóa. [report](../../HOTELOPS_SYSTEM_SIMPLIFICATION_REPORT.md). |
| SRS draft/Permission Matrix cũ và vai trò Department Head | Lịch sử/yêu cầu cần xác nhận; không tạo role/grant mới hoặc chuyển quyền Reception theo suy đoán. [Change Notes](../requirements/SRS_CHANGE_NOTES.md). |
| Booking có hồ sơ khách/ngày giá, thu chi/hóa đơn/OTA | **Chưa có bằng chứng trong Compact**; không lập FR giả hoặc gọi reserve/inventory document là booking/invoice. |
| Hỗ trợ PDF/XLSX chỉ suy từ dependency/legacy | **Chưa chứng minh trong runtime Compact**; chỉ CSV hiện có được đặc tả. |

## 10.5 Hồ sơ kiểm tra tài liệu

[validation.json](validation.json) lưu kiểm tra Bước 2 tại snapshot ban đầu; [kết quả Bước 4](../sds/validation.json) tái kiểm SRS/SDS cuối tại HEAD mới. [diagram-validation.json](diagram-validation.json) ghi parser/render Mermaid; hash của năm sơ đồ được đối chiếu lại ở Bước 4. Preview: [ngữ cảnh](diagrams/context.png), [use case](diagrams/use-cases.png), [tổ chức/quyền](diagrams/access-erd.png), [phòng/công việc](diagrams/work-erd.png), [kho/vật tư](diagrams/inventory-erd.png).

Tác vụ tài liệu không sửa C#/frontend/SQL/config: **build Not Run; test ứng dụng Not Run; API/DB Not Run**. Kiểm sơ đồ bằng browser riêng không phải browser acceptance của HotelOps. Không chạy migration, seed, deploy hoặc commit/push. [SDS](../SDS_HotelOps.md) và [kiểm tra Bước 4](../sds/quality-review.md) đã được bổ sung; Open Issues vẫn cần giải quyết khi chốt baseline nghiệm thu.
