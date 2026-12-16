# HotelOps — Software Design Specification (SDS)

| Phiên bản | Ngày | Tác giả | Mã nguồn đối chiếu |
|---|---|---|---|
| v1.0 | 27/11/2026 — Asia/Bangkok | Codex – sinh tự động từ mã nguồn | main — `ef653aae11d6ece87f7cf7a197d972babb8c97a7` |

Đặc tả thiết kế **hiện trạng suy ra từ source**, phục vụ BA, developer, QA và vận hành. Cấu trúc theo các góc nhìn kiến trúc/thiết kế mà người dùng yêu cầu; không tuyên bố chứng nhận ISO/IEC/IEEE 42010 hoặc IEEE 1016. Những lựa chọn không có quyết định kiến trúc trong repo được ghi là quan sát hoặc điểm cần xác nhận, không gán lý do giả.

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Kiến trúc tổng thể](sds/architecture.md)
3. [Backend, pipeline và concurrency](sds/backend.md)
4. [Thiết kế API](sds/api.md)
5. [Cơ sở dữ liệu vật lý](sds/database.md)
6. [Thiết kế module](sds/modules.md), [tuần tự](sds/sequences.md), [vòng đời](sds/lifecycles.md)
7. [Thiết kế frontend](sds/frontend.md)
8. [Bảo mật](sds/security.md)
9. [Triển khai và vận hành](sds/operations.md)
10. [Kiểm thử](sds/testing.md)
11. [Truy vết SRS → SDS](sds/traceability.md)
12. [Nợ kỹ thuật và rủi ro](sds/risks.md)
13. [Cấu hình, thuật ngữ, Open Issues](sds/appendices.md)
14. [Bước 4 — kiểm tra chất lượng SRS/SDS](sds/quality-review.md)

## 1. Giới thiệu

### 1.1 Phạm vi và baseline

Khảo sát bắt đầu từ `189630a`. Trong Bước 4, HEAD chuyển sang `ef653aa`: chỉ CI thêm cài Chromium và một test frontend bỏ đường dẫn Edge riêng Windows. Đã đọc diff và cập nhật baseline SRS/SDS; inventory Bước 1 giữ snapshot lịch sử ban đầu. Không nhận commit này là thay đổi do tác vụ viết tài liệu tạo ra.

Runtime được `Program.cs` chọn là **Compact**, dùng `HotelOpsCompactDbContext`; web bắt đầu tại `main.tsx → compact/app.tsx`. Backend là một project ASP.NET Core, không phải một hệ microservices hay solution Clean Architecture nhiều project. Chỉ các controller trong namespace Compact được đăng ký. [src: Program](../src/HotelOps.Api/Program.cs), [src: CompactHost](../src/HotelOps.Api/Compact/CompactHost.cs), [src: frontend entry](../frontend/src/main.tsx).

SDS giải thích cách thực hiện **49 FR và 18 NFR** của [SRS](SRS_HotelOps.md). Phạm vi source: 164 route template đang hoạt động, 57 table + 6 view map bởi Compact; có phụ lục 512 khai báo HTTP legacy. API `/health`, OpenAPI development và SignalR transport được ghi riêng. Số lượng này là kiểm kê code, không phải kết quả gọi API hoặc đếm object trên SQL Server live.

Bốn script trong `database/patches` thuộc schema cũ: có 10 bảng CREATE, tổng cộng 27 bảng được tạo/tham chiếu. Dictionary tách schema Compact và legacy, kể cả khi trùng tên. Chuỗi Compact thực tế do renderer trong deployment quyết định. Không thể suy catalog live cuối từ một file CREATE hoặc DbContext. [src: renderer](../deployment/render-migration.mjs), [dữ liệu đối chiếu](sds/source-catalog.json).

### 1.2 Người đọc và mối quan tâm

| Người đọc | Nội dung cần ra quyết định | Góc nhìn |
|---|---|---|
| BA/chủ sản phẩm | Hành vi code có khớp baseline muốn nghiệm thu không? | SRS, module, state/sequence, Open Issues |
| Backend/frontend developer | Luồng gọi, quyền, DTO, transaction và dữ liệu nào chịu trách nhiệm? | Component/class, API, physical dictionary, frontend |
| QA | Điều kiện, ngoại lệ, source test và khoảng trống nào cần kiểm? | Traceability, errors, lifecycle, testing |
| Vận hành/bảo mật | Host, cấu hình, secret, gate schema, backup và deployment có điều kiện gì? | Deployment, backend/security, operations |

### 1.3 Quy ước bằng chứng và trạng thái

- **Đã cài đặt trong source:** có đường gọi từ runtime entry; không đồng nghĩa đã chạy thành công tại môi trường đích.
- **Một phần/điều kiện:** bị giới hạn role, chưa nối UI, phụ thuộc cấu hình hoặc tích hợp chưa kiểm chứng.
- **Legacy/kế hoạch:** vẫn có source/tài liệu nhưng không tự trở thành hành vi runtime Compact.
- Link `src` trỏ executable owner. Bảng tạo từ source giữ snapshot ở [source-catalog.json](sds/source-catalog.json); không thay quyền sở hữu contract của code.
- FK/index/CHECK/trigger được ghi theo nguồn và thứ tự delta. Mục chưa đủ căn cứ để suy kết quả cuối được giữ ở OI-03.

Không sửa code/SQL/config, không chạy migration/seed hoặc publish trong tác vụ này. Không tự đổi branch, commit/push. Các kết quả build/test/API/DB phải đọc theo trạng thái thực ở [kiểm tra chất lượng](sds/quality-review.md).

### 1.4 Tài liệu tham chiếu

| Tài liệu | Vai trò |
|---|---|
| [SRS hiện trạng](SRS_HotelOps.md), [FR trace](srs/traceability.md), [permission matrix](srs/permissions.md) | Hợp đồng hành vi cần giải thích thiết kế; permission source chưa phải grants live |
| [Khảo sát](_analysis-notes.md), [source inventory](analysis-notes/source-inventory.csv) | Snapshot Bước 1, nguồn đã khảo sát và giới hạn |
| [Compact UX](ui/compact-ux.md), [DESIGN](../DESIGN.md), [PRODUCT](../PRODUCT.md) | UX đã chấp nhận/bối cảnh; kiểm lại theo shell Compact |
| [SRS draft](requirements/HotelOps_SRS_DRAFT.md), [Change Notes](requirements/SRS_CHANGE_NOTES.md) | Lịch sử/yêu cầu chưa chốt; không ghi đè hiện trạng code |
| [Solution](../HotelOps.slnx), [manifest API](../src/HotelOps.Api/HotelOps.Api.csproj), [manifest web](../frontend/package.json) | Cấu trúc và phiên bản khai báo |



## Record of Changes — 28/11/2026

Đối chiếu bổ sung với source baseline `5495c8503497d70d4d0e9b7282581468d783dbea`: sửa output theo finding đã xác minh, giữ các snapshot và kết quả kiểm tra lịch sử đúng ngữ cảnh. [Requirement/lỗi implementation còn mở](testing/implementation-gaps.md) là giới hạn áp dụng cho các nhãn đầy đủ source, không phải xác nhận chức năng không có lỗi. [Change log và verification](../plans/261128-0007-output-reconciliation/07_CHANGE_LOG.md). Không thay đổi source hoặc cấp quyền mới.

## Thiết kế HK01/HK02/RM01 — 15/12/2026

Giữ một project, services/Atomic/authorization hiện có; không thay entity, mapping, schema hoặc permission data. Controller chỉ chuyển DTO/request tới service.

- `LinenSupplyRequest` audit bất biến lưu workId của IR, duty và lines của MR. MR giữ SourceWorkId=null vì trường này chọn luồng work-specific khác; không dùng nó sai nghĩa cho custody cá nhân. `PersonalMaterialRequest` lưu provenance từng MR; `PersonalMaterialSubmission` lưu replay toàn bộ groups. IR và MR tạo trong cùng outer transaction. Line/submit/fulfillment kiểm marker, số lượng, đơn vị và nguồn còn hợp lệ.
- `CleanLinenCustody` đọc RECEIPT có ISSUE/MR/duty nguồn, trừ outflow và reservations; luôn bị chặn trên lượng STAFF_HOLDING thật. Số dư thiếu lineage được báo chưa xác minh, không tự backfill. Không có bảng balance LINEN mới.
- GET work/{id}/material-checklist trả version theo work, turnover, execution, assignment, duty và dữ liệu số dư. Completion kiểm lại quyền, ảnh, version và từng câu trả lời dưới locks/Atomic có sẵn. Consumable đi StaffSupplyService/StockBatchAccounting; LINEN đi ReusableAccounting MOVE; immutable COMPLETE snapshot reportVersion=2 lưu answers và ledger/movement IDs. Không tạo transaction con commit riêng.
- Công việc kéo dài sang ca sau giữ assignment lịch sử, lấy material duty HK hiện tại khi có đúng một ca hiệu lực; ngoài giờ dùng continuation và ca gốc còn mở. Đây là behavior cần SQL regression, không được suy test thuần thành full lifecycle PASS.
- GET rooms/{id}/operational-detail dùng OPERATION_MANAGER + ROOM_VIEW đúng branch theo AB-D01; không lọc floor/assignment/department. Assets/maintenance giới hạn quan hệ phòng. Projection whitelist snapshot không trả JSON audit nguyên bản. INVENTORY_VIEW còn áp dụng cho positions/movements; không mở API asset/maintenance chung. Các quyền OM độc lập như ASSET_MANAGE được giữ. Report/work/asset/movement paging dùng total riêng, timeline phòng giữ giới hạn200 hiện có. DEPT_MANAGER chỉ còn là dữ liệu lịch sử, không được kích hoạt để mở workspace.
- Frontend giữ draft theo user/work/assignment/execution, actual0 độc lập với checked; khóa payload/attachment IDs/key khi chưa rõ kết quả. Room Detail chỉ đọc; inspector tái dùng related work/report API có kiểm quyền.

Giới hạn: IR_TYPE đã cấu hình chưa được tích hợp selector LINEN; pooled custody/return, current SQL completion/rollback/race và authorization HTTP chưa kiểm trên fixture phù hợp. Xem mục Y của báo cáo để phân biệt implementation, build, unit, mock và SQL.

## Thiết kế bổ sung Round Z (15/12/2026)

RequestTypeSettings trong reference_values.settings_json thêm LinenSupply mặc định false; DTO cấu hình hiện có thêm trường tương ứng. WorkService.LinenRequestRoutes dùng ApplyInternalRequestType trên candidate không lưu để lọc, Work.Create kiểm lại lúc ghi. POST requests/materials thêm LinenRequestTypeId nullable; mặc định một route, nhiều route yêu cầu lựa chọn. Controller GET truyền WorkService qua FromServices, không tạo service DI hoặc thay mapping.

CleaningMaterialAnswer thêm RecoveredDirty, RecoveredDamaged mặc định0 và LinenAction nullable. Preview thêm RoomQuantity/Recoverable từ IN_USE, trừ write-off và incident reservations. Completion kiểm tất cả dòng dưới Atomic/StaffSupplies lock: RECOVERY phòng→staff DIRTY/DAMAGED, MOVE clean staff→phòng; consumable vẫn qua CommitChecklistUse. ReportVersion=3 ghi lượng và ID movement/ledger, không backfill reportVersion2. Room projection chỉ trả recovery khi version>=3; snapshot cũ cho null.

Replay typed-normalize DTO đã lưu để optional fields mới không làm hỏng retry Round Y; thay request type hoặc recovery vẫn conflict. CleanLinenCustody chỉ gọi outflow tới warehouse READY là clean return; outflow condition khác vẫn trừ remaining. Không bảng/column/status/index/trigger mới. Chưa chứng minh transaction rollback/concurrent trên SQL vì fixture chưa được cấp phép; source lock không thay bằng chứng runtime. Giới hạn IR_TYPE source của Y được thay bằng implementation này, nhưng positive SQL configured path vẫn BLOCKED.
