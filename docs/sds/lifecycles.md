# 6.5 Trạng thái và vòng đời

[Mục lục SDS](../SDS_HotelOps.md) · [Module](modules.md). Các cạnh mô tả command chuyên biệt có guard, không phải quyền sửa status trực tiếp.

## 6.5.1 Operational status của phòng

```mermaid
stateDiagram-v2
  direction LR
  READY --> RESERVED: reserve
  AVAILABLE --> RESERVED: reserve
  RESERVED --> READY: cancel / move source
  RESERVED --> OCCUPIED: check-in
  OCCUPIED --> DIRTY: check-out / move source
  DIRTY --> READY: Reevaluate
```

Đây là subset chuyển trạng thái qua RoomService và RoomReadinessService, không là enum đầy đủ của DB. Block/unblock thay room_blocks, không phải cạnh “BLOCKED operational_status”. OUT_OF_SERVICE không bị Reevaluate đổi; trạng thái khác bị guard kiểm theo code. READY/AVAILABLE có trong điều kiện Available(), không suy chúng có nghĩa nghiệp vụ hoàn toàn giống nhau. [src: RoomService](../../src/HotelOps.Api/Compact/Services/RoomService.cs), [Readiness](../../src/HotelOps.Api/Compact/Services/RoomReadinessService.cs), [SQL room state](../../scripts/database/compact-v2/enable-room-reservations.sql).

## 6.5.2 Công việc dọn phòng và kiểm tra giấy

```mermaid
stateDiagram-v2
  PENDING_ASSIGNMENT --> ASSIGNED: assign theo service
  ASSIGNED --> ASSIGNED: accept CLEANING
  ASSIGNED --> IN_PROGRESS: start
  IN_PROGRESS --> ON_HOLD: pause
  ON_HOLD --> IN_PROGRESS: resume
  IN_PROGRESS --> PENDING_INSPECTION: complete và ảnh hợp lệ
  PENDING_INSPECTION --> COMPLETED: PaperInspection PASS
  PENDING_INSPECTION --> REWORK_REQUIRED: PaperInspection FAIL
  REWORK_REQUIRED --> REWORK_REQUIRED: FAIL sau rework đã nộp
  REWORK_REQUIRED --> COMPLETED: PASS sau rework đã nộp
  note right of REWORK_REQUIRED
    REWORK là child WorkItem riêng
    complete tới PENDING_REINSPECTION
    không tự hoàn thành parent
  end note
```

Inspection child trở PASSED/FAILED, parent CLEANING trở COMPLETED/REWORK_REQUIRED. Generic inspection engine còn ASSIGNED → INSPECTING → PENDING_CONCLUSION → PASSED/FAILED; paper flow ghi bằng chứng rồi kết luận trực tiếp theo method chuyên biệt. Cancel có guard chung và theo kind, không được vẽ cạnh từ mọi terminal state. [src: WorkRules](../../src/HotelOps.Api/Compact/Services/WorkRules.cs), [PaperInspection](../../src/HotelOps.Api/Compact/Services/WorkService.PaperInspection.cs).

## 6.5.3 Request workflow chuyên biệt

```mermaid
stateDiagram-v2
  state "Refill mới" as Refill {
    [*] --> PENDING_STOREKEEPER
    PENDING_STOREKEEPER --> FULFILLED: issue đủ dòng
    PENDING_STOREKEEPER --> REJECTED: reject có lý do
    PENDING_STOREKEEPER --> CANCELLED: người tạo hợp lệ cancel
  }
  state "Replenishment BF04/1" as Replenishment {
    [*] --> PendingPlan
    state "PENDING_STOREKEEPER" as PendingPlan
    PendingPlan --> WaitingDelivery: kế hoạch giao hợp lệ
    state "PENDING_RECEIPT" as WaitingDelivery
    WaitingDelivery --> WaitingDelivery: cập nhật kế hoạch / nhận thiếu / từ chối hàng
    WaitingDelivery --> WarehouseFulfilled: nhận đủ requested
    state "FULFILLED" as WarehouseFulfilled
  }

```

Claim/release đổi handler, không phải trạng thái nghiệp vụ mới. BF04/1 không có cạnh approve/reject/cancel/close-remainder; thiếu phải giữ mở. Source document REQUESTED → PARTIALLY_RECEIVED → FULLY_RECEIVED, ApprovedBy/At luôn NULL. Legacy không marker vẫn PENDING_OPERATIONS_MANAGER → PENDING_RECEIPT hoặc REJECTED, nhận theo approved; không tự chuyển legacy sang BF04. RequestWorkflow.Status khác WorkItem.Status; FULFILLED đồng thời đóng WorkItem ở nhánh được triển khai. Nhánh trạng thái refill cũ được giữ để tương thích, không nằm trên đường tạo mới. [src: Request actions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs).

## 6.5.4 Internal request thông thường

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> SUBMITTED: submit
  SUBMITTED --> PENDING_ACCEPTANCE: route
  PENDING_ACCEPTANCE --> REJECTED: reject
  PENDING_ACCEPTANCE --> ACCEPTED: accept
  ACCEPTED --> IN_PROGRESS: start
  IN_PROGRESS --> COMPLETED: complete
  COMPLETED --> CLOSED: verify
  COMPLETED --> ACCEPTED: reopen
  CLOSED --> ACCEPTED: reopen
```

Đường này theo WorkRules, còn quyền gửi/recipient/handler/ca do InternalRequestConfig, RequestVisibility và Authorization kiểm. Cancel chỉ khi không thuộc Terminal và còn đạt guard; không thể suy quyền của OM từ IR_PROCESS cũ. [src: WorkRules](../../src/HotelOps.Api/Compact/Services/WorkRules.cs), [Authorization](../../src/HotelOps.Api/Compact/Services/WorkService.Authorization.cs), [InternalRequestConfig](../../src/HotelOps.Api/Compact/Services/WorkService.InternalRequestConfig.cs).

## 6.5.5 Những vòng đời không được gộp

| Entity/engine | Thiết kế phải giữ |
|---|---|
| MAINTENANCE WorkItem | PENDING → IN_PROGRESS khi accept/start; ON_HOLD/resume; COMPLETED với result PASS hoặc FAIL; verify/reopen còn chịu luồng chuyên biệt. FAIL không tự đóng INCIDENT. |
| InventoryDocument | kind quyết định action/status; post là ghi ledger và khóa chỉnh sửa, reversal chỉ trong nhánh cho phép; không dùng một state graph cho receipt/transfer/stocktake/supply. |
| WorkdayAssignment | Assignment schedule/start/end/cancel riêng với allocation return; kết ca HK do người dùng, worker xử lý đến hạn theo role. |
| Invitation | Token validity (expiry/use/revoke) tách delivery status/lease/attempt; tạo record không có nghĩa email đã gửi. |
| Asset | Condition và custody/location khác work status; sửa/thay giữ event lịch sử và các guard current placement. |

Nguồn: [MaintenanceOutcome](../../src/HotelOps.Api/Compact/Services/WorkService.MaintenanceOutcome.cs), [DocumentService](../../src/HotelOps.Api/Compact/Services/DocumentService.cs), [WorkdayService](../../src/HotelOps.Api/Compact/Services/WorkdayService.cs), [AccountInvitationService](../../src/HotelOps.Api/Compact/Services/AccountInvitationService.cs), [AssetService](../../src/HotelOps.Api/Compact/Services/AssetService.cs).
