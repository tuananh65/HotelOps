# 4. Thiết kế API

[Mục lục SDS](../SDS_HotelOps.md).

## 4.1 Quy ước chung

Base path hiện hành là `/api/v2`; không tìm thấy negotiation header cho version hay một cam kết tương thích v1. Mỗi route template được đếm một lần theo method + route; `{command}`, `{resource}`, `{kind}` hoặc `{report}` không có nghĩa server nhận tùy ý. Service có whitelist/switch và trả lỗi với giá trị không hỗ trợ. [src: controllers](../../src/HotelOps.Api/Compact/Controllers), [src: host](../../src/HotelOps.Api/Compact/CompactHost.cs).

| Mặt hợp đồng | Thiết kế |
|---|---|
| Authentication | Bearer opaque session; anonymous chỉ login, setup-password, forgot-password. Endpoint invitation quản trị vẫn cần quyền. |
| Role | Authorize tại controller kiểm authenticated; service kiểm permission + branch/own + role-path/ca. Cột role trong catalog là điều kiện theo FR, không phải danh sách role cố định trong attribute. |
| Request | JSON camelCase theo records; route ID kiểu long; scalar query/default ghi nguyên chữ ký; evidence upload multipart/form-data. CancellationToken không phải input HTTP. |
| Response | Nhiều route Task&lt;object&gt;, anonymous object hoặc ResourceDto; những route có named DTO được khai báo trong catalog. Lệnh thường trả 200 kèm detail, không suy POST luôn 201. |
| Paging | PageDto có items,total,page,pageSize ở route dùng nó; defaults khác nhau: work/documents 1/50, requests 1/30. Catalog giới hạn 1–100. Không phải mọi list đều phân trang; room history Take(200). |
| Date/version | DateOnly và DateTime tùy request; rowVersion Base64 SQL rowversion, operationKey GUID ở command tương ứng. |
| Errors E | 400 validation/unknown action/invalid version; 401 thiếu/hết session; 403 scope/role/ca; 404 tài nguyên; 409 state/concurrency/invariant; 429 trên policy được gắn; 500 lỗi chưa phân loại. Không phải mỗi route có tất cả mã này. |
| Error envelope | Exception middleware: type/title/status/traceId; framework binding/auth/rate/server-limit có thể khác. Xem [backend](backend.md). |
| Response cache | Middleware ghi no-store; AuthController còn ResponseCache NoStore. |
| Binary | Evidence download trả bytes/MIME/filename; web dùng fetch blob riêng, không qua JSON api(). |

Nguồn: [Common contracts](../../src/HotelOps.Api/Compact/Contracts/Common.cs), [ApiSupport](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [CatalogService](../../src/HotelOps.Api/Compact/Services/CatalogService.cs), [frontend API](../../frontend/src/compact/api.ts).

## 4.2–4.5 Bảng 164 endpoint hiện hành

Các bảng dưới có method, route, actor/guard, request, return/dispatch, lỗi và FR. Source controller dẫn tới service owner; [truy vết](traceability.md) nối tiếp tới implementation của từng FR.

| Nhóm | Catalog |
|---|---|
| Authentication, users, invitations, catalog, workspace | [api-accounts.md](api-accounts.md) |
| Work, phòng, tài sản, checklist/schedule, evidence | [api-work.md](api-work.md) |
| Kho, lifecycle/reusable, cấp vật tư, request workflows | [api-inventory.md](api-inventory.md) |
| Workday, insights, notifications, advisory | [api-insights-workday.md](api-insights-workday.md) |

Task&lt;object&gt; không phải JSON schema. Các dispatch giữ method cụ thể để người triển khai phân biệt projection/list/detail/action. Hình dạng chính có bằng chứng:

| Luồng | Hình dạng response / dữ liệu chính | Nguồn |
|---|---|---|
| Room list | Array: roomId/branchId/code/type/location/status/turnover/version; readiness, isOccupied/isReserved/isBlocked/canOperate, floor/type/capacity, cleaning/inspection status | [RoomService.List](../../src/HotelOps.Api/Compact/Services/RoomService.cs) |
| Room action/history | Action: room + readiness ResourceDto; history: events/blocks | RoomService trên |
| Resource CRUD | ResourceDto type + scalar fields; PageDto ở list phân trang; JSON field set theo resource mapping | [CatalogService](../../src/HotelOps.Api/Compact/Services/CatalogService.cs), [Output](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs) |
| Work/document detail | Object ghép record và các projection/collection; tùy kind có actions, lịch sử, evidence, links, assignment/lines | [WorkService](../../src/HotelOps.Api/Compact/Services/WorkService.cs), [DocumentService](../../src/HotelOps.Api/Compact/Services/DocumentService.cs) |
| Request workflows | RequestWorkflowDetail, PageDto&lt;RequestWorkflowSummary&gt;; items, trạng thái/handler/actions/receipt theo DTO | [RequestWorkflowContracts](../../src/HotelOps.Api/Compact/Contracts/RequestWorkflowContracts.cs) |
| Cấp vật tư | SupplyConfigurationDto, StaffSupplyAllocationDto, SupplyLedgerDto, RoomSupplyAssessmentDto | [SupplyContracts](../../src/HotelOps.Api/Compact/Contracts/SupplyContracts.cs), [assessment](../../src/HotelOps.Api/Compact/Contracts/RoomSupplyAssessmentContracts.cs) |
| Personnel/attendance/advisory | PersonnelRow[], AttendanceSummaryDto, AdvisoryResult | [WorkdayRequests](../../src/HotelOps.Api/Compact/Contracts/WorkdayRequests.cs), [attendance](../../src/HotelOps.Api/Compact/Contracts/AttendanceSummaryDto.cs), [advisory](../../src/HotelOps.Api/Compact/Contracts/AdvisoryContracts.cs) |
| Notification unread | Object count; inbox và read/ack qua NotificationService | [controller](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |

## 4.6 Kiểu request/response

Catalog giữ toàn bộ records/classes public trong Compact/Contracts, có field type, optional/default và DataAnnotations:

- [Account, advisory, common, checklist](api-contracts-1.md).
- [Inventory, invitation, inspection, request workflow](api-contracts-2.md).
- [Replacement, room issues, supply, user/workday](api-contracts-3.md).

Không coi DataAnnotations là toàn bộ validation: ownership, trạng thái, số lượng, branch, actor độc lập, ca và file integrity nằm trong service/DB.

## 4.7 Lỗi và các route động

[Chỉ mục mã lỗi/permission theo nguồn](api-errors.md) bổ sung lỗi E chung. Ví dụ: ROOM_NOT_RESERVED, RECEPTION_NOT_ON_SHIFT, ACTIVE_ROOM_WORK_BLOCKS_DEPARTURE, APPROVED_LINES_MISMATCH, REQUEST_ALREADY_CLAIMED, INVALID_WORK_TRANSITION. Status phải đọc tại guard/call-site; literal chỉ mục không tự xác định HTTP status.

| Route động | Phân rã được chứng minh |
|---|---|
| rooms/{id}/actions/{command} | reserve, cancel-reservation, check-in, check-out, move, block, unblock; kiểm cả targetRowVersion khi move |
| work/{id}/actions/{command} | Dựa kind/action; WorkRules chỉ là engine cơ sở, specialized service có thể chặn/đổi xử lý |
| work/{id}/replacement/{command} | Quy trình proposal/approval/install theo Replacement service; không gộp với generic maintenance complete |
| requests/{id}/actions/{command} | claim, release, cancel, reject, approve, issue có guard theo RequestType/status; receive là route riêng |
| documents/{id}/actions/{command} | DocumentRules/WorkService.ActDocument và dedicated transfer/replenishment/supply flows; không cho mọi kind dùng mọi action |
| catalog resource/report key | Theo whitelist service, không truy cập bảng/tùy ý query bằng tên resource/report |

[src: RoomService](../../src/HotelOps.Api/Compact/Services/RoomService.cs), [WorkRules](../../src/HotelOps.Api/Compact/Services/WorkRules.cs), [Request actions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs), [DocumentService](../../src/HotelOps.Api/Compact/Services/DocumentService.cs).

## 4.8 Controller legacy

[Phần 1](api-legacy-1.md), [phần 2](api-legacy-2.md), [phần 3](api-legacy-3.md) chứa **đủ 512 khai báo** bị CompactControllersOnly loại. 510 dòng có FR đối chiếu theo năng lực; đây **không phải** xác nhận hành vi cũ tương đương FR hiện tại. HealthController cũ và WeatherForecastController là utility/demo ngoài FR nghiệp vụ; không tạo FR giả cho chúng. OI-01 ghi ngoại lệ của điều kiện “mọi controller phải có FR” nếu hiểu bao gồm cả mã không đăng ký.

## 4.9 Endpoint ngoài controller

| Endpoint | Thiết kế / ràng buộc |
|---|---|
| GET /health | status ok/schema 3.0.0/tables 57/delta hằng sau startup gate; không query catalog mỗi request |
| /api/v2/realtime/notifications | SignalR LongPolling, authenticated hub, transport/negotiation do framework; không cộng vào 164 route controller |
| OpenAPI Development | MapOpenApi chỉ trong Development; không tuyên bố public production spec |
| Static SPA fallback | Khi có index, chỉ GET/HEAD non-api path; không biến /api không tồn tại thành HTML thành công |

[src: CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs), [NotificationHub](../../src/HotelOps.Api/Compact/Realtime/NotificationHub.cs).

