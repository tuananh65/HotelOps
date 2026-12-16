# 6.4 Sơ đồ tuần tự các luồng cốt lõi

[Mục lục SDS](../SDS_HotelOps.md) · [Module](modules.md). Các sơ đồ rút gọn nhưng giữ boundary transaction, kiểm quyền và nhánh thất bại, không coi chúng là log đã chạy.

## 6.4.1 Đăng nhập và request có session

```mermaid
sequenceDiagram
  actor U as Người dùng
  participant UI as Auth + api.ts
  participant API as AuthController / pipeline
  participant S as AuthService
  participant DB as SQL Server
  U->>UI: Nhập username/password
  UI->>API: POST auth/login
  Note over API: Rate limit 15/phút/IP
  API->>S: Login
  S->>DB: Đọc user và lock/account state
  S->>S: PasswordHasher.Verify
  alt Sai mật khẩu hoặc không hợp lệ
    S->>DB: Cập nhật failed count/lock theo code
    S-->>UI: Lỗi xác thực
  else Hợp lệ
    S->>DB: Lưu hash token/session, expiry 8 giờ
    S-->>UI: Raw token và dữ liệu đăng nhập
    UI->>UI: sessionStorage
    UI->>API: Bearer token cho API tiếp theo
    API->>DB: SHA256 lookup + expiry/revoke/stamp/user
    API->>API: Restricted gate, authorization, service scope
    API-->>UI: Response hoặc 401/403
  end
```

Nguồn: [AuthController](../../src/HotelOps.Api/Compact/Controllers/AuthController.cs), [AuthService](../../src/HotelOps.Api/Compact/Services/AuthService.cs), [SessionAuthentication](../../src/HotelOps.Api/Compact/Security/SessionAuthentication.cs), [auth.tsx](../../frontend/src/compact/auth.tsx). Không có JWT signing hoặc cookie session trong luồng này.

## 6.4.2 Dọn phòng, ảnh hoàn tất và kiểm tra

```mermaid
sequenceDiagram
  actor HK as Nhân viên buồng phòng
  actor HS as Người kiểm tra độc lập
  participant W as WorkService
  participant S as StaffSupplyService
  participant E as EvidenceService / storage
  participant DB as SQL Server
  participant R as RoomReadinessService
  HK->>W: accept công việc được giao
  W->>DB: Atomic, quyền, ca, assignment, version
  W->>S: Vật tư theo snapshot/nhánh acceptance
  S->>DB: Ghi balance/ledger liên quan
  W->>DB: Event accept và commit
  HK->>W: start
  W->>DB: IN_PROGRESS + execution event/interval
  HK->>E: Upload ảnh đúng work/execution
  E->>DB: Metadata + binding audit
  E-->>HK: Attachment ID
  HK->>W: complete + attachmentIds + version/key
  W->>E: Kiểm actor/assignment/execution và file/hash
  W->>DB: Report + PENDING_INSPECTION, commit
  HS->>W: inspection-result PASS/FAIL
  W->>DB: Atomic, quyền, independence, turnover/version
  alt FAIL với note hợp lệ
    W->>DB: Inspection FAILED + finding + parent REWORK_REQUIRED
    Note over HS,DB: Phải giao/làm lại và nộp lại trước lần PASS sau
  else PASS và findings đủ điều kiện resolve
    W->>DB: Inspection PASSED, parent/rework COMPLETED
    W->>R: Reevaluate
    R->>DB: Chỉ đổi READY khi đủ bằng chứng và không bị chặn
  end
  W-->>HS: work + inspection
```

Điều kiện ca do filter/service cùng kiểm, lỗi bất kỳ trong transaction SQL không commit nghiệp vụ. File upload là bước riêng nên không mô tả chung một distributed transaction. PaperInspection không tự bịa checklist/time đã thực hiện. [src: Cleaning](../../src/HotelOps.Api/Compact/Services/WorkService.Cleaning.cs), [CleaningReports](../../src/HotelOps.Api/Compact/Services/WorkService.CleaningReports.cs), [PaperInspection](../../src/HotelOps.Api/Compact/Services/WorkService.PaperInspection.cs), [EvidenceService](../../src/HotelOps.Api/Compact/Services/EvidenceService.cs), [Readiness](../../src/HotelOps.Api/Compact/Services/RoomReadinessService.cs).

## 6.4.3 Refill và replenishment

```mermaid
sequenceDiagram
  actor HK as HK_STAFF
  actor SK as STOREKEEPER
  participant Q as RequestWorkflowService
  participant D as DocumentService / StaffSupplyService
  participant DB as SQL Server
  HK->>Q: CreateRefill(allocation, items, key)
  Q->>DB: Atomic + lock, own allocation/ca/snapshot
  Q->>DB: PENDING_STOREKEEPER + lines/events
  Q-->>SK: Hàng đợi cần xử lý
  SK->>Q: issue(version, key, đủ mọi dòng)
  Q->>D: Refill trong transaction
  D->>DB: Ghi cấp vật tư/ledger/balance
  Q->>DB: FULFILLED, Work CLOSED
  SK->>Q: CreateReplenishment(supplier, items, requirementKey, key)
  Q->>DB: Serializable + lock, kiểm authority/ca và similar demands
  alt Liên kết requirement rõ ràng
    Q->>DB: BF04_REQUIREMENT trên nguồn hợp lệ, giữ requested
  else Nhu cầu mới
    Q->>D: Tạo source REPLENISHMENT, BF04_CREATED Version=BF04/1
    Q->>DB: PENDING_STOREKEEPER, không stock
  end
  SK->>Q: delivery-plan(version, key, supplier, expectedOn, items)
  Q->>DB: Plan event + supplier/expected_on, PENDING_RECEIPT, không stock
  loop Nhận theo mã chuyến thực
    SK->>Q: receive(version, key, deliveryReference, inspection lines)
    Q->>DB: Kiểm identity chuyến, item/condition/lượng và quyết định dư
    alt Có lượng accepted hợp lệ
      Q->>D: ReceiveBf04Replenishment
      D->>DB: Decision + RECEIPT POSTED + movement/batch/custody
    else Toàn bộ bị từ chối
      Q->>DB: Decision discrepancy, không receipt/stock
    end
    Q->>DB: Audit/notifications; còn thiếu giữ PENDING_RECEIPT
    Q->>DB: Đủ requested → FULFILLED, Work CLOSED
  end
```

Mỗi command là transaction riêng. Claim/handler quyền và retry hash nằm trong RequestWorkflowService, sơ đồ không có bước OM duyệt refill mới. Nhánh pending supervisor/OM cũ chỉ phục vụ compatibility. BF04 không tạo approval giả; mọi bước posting và quyết định chung transaction. Event chuyến dùng identity nghiệp vụ riêng, không dùng operation key HTTP làm mã giao hàng. [src: Request actions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs), [Document replenishment](../../src/HotelOps.Api/Compact/Services/DocumentService.ReplenishmentWorkflow.cs), [StaffSupplyService](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.cs).

## 6.4.4 Kết ca HK và hoàn vật tư

```mermaid
sequenceDiagram
  actor HK as HK_STAFF
  participant W as WorkdayService
  participant S as StaffSupplyService
  participant J as ShiftExpiryWorker / Service
  participant DB as SQL Server
  HK->>W: end assignment(version, key)
  W->>DB: Atomic, own/current state và các guard kết ca
  W->>S: Lập lịch hoàn sau kết ca
  S->>DB: Mốc đến hạn sau 5 phút
  W->>DB: ENDED + workday event, commit
  W-->>HK: Trạng thái kết ca
  Note over J,DB: Worker phải bật, tick có thể muộn hơn mốc 5 phút
  J->>DB: Synchronize, chọn allocation đến hạn
  J->>S: Xử lý hoàn idempotent
  S->>DB: Ghi stock/ledger consumable và reusable đúng custody
  alt Đã ghi sổ trước đó
    S->>DB: Không tạo bút toán trùng
  else Chưa ghi sổ
    S->>DB: Transaction commit kết quả hoàn
  end
```

Không có bước timer tự kết thúc HK WORKING. Return không có nghĩa luôn một hàng stock movement cho mọi classification, reusable dùng positions/movements và số đang giữ theo nhánh riêng. [src: WorkdayService](../../src/HotelOps.Api/Compact/Services/WorkdayService.cs), [ShiftExpiryService và worker cùng file](../../src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs), [Return](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs), [Reusable](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Reusable.cs).

## 6.4.5 Bảo trì không sửa được và thay thế

```mermaid
sequenceDiagram
  actor T as Nhân viên bảo trì
  actor L as Trưởng đội bảo trì
  actor OM as Quản lý vận hành
  actor HS as Người kiểm tra phòng
  participant W as WorkService
  participant DB as SQL Server
  T->>W: accept và báo không sửa được kèm ảnh
  W->>DB: Kiểm assignment/execution, attempt COMPLETED, FAIL
  W->>DB: Asset FAULTY, giữ incident/block
  L->>W: Đề xuất replacement
  W->>DB: Kiểm failed attempt và lịch sử liên quan
  OM->>W: Phê duyệt rồi install theo contract
  W->>DB: Ghi asset/replacement events + follow-up
  Note over OM,DB: ReplacementAssetId có thể null theo nhánh OM
  HS->>W: Kiểm tra khắc phục
  W->>DB: Chỉ đóng vấn đề/block khi guard đạt
  W->>DB: Reevaluate readiness, giữ OCCUPIED/RESERVED
```

Sơ đồ rút gọn các command riêng, không nhận tất cả bước là một transaction kéo dài qua người dùng. [src: MaintenanceOutcome](../../src/HotelOps.Api/Compact/Services/WorkService.MaintenanceOutcome.cs), [Replacement](../../src/HotelOps.Api/Compact/Services/WorkService.Replacement.cs), [Installation](../../src/HotelOps.Api/Compact/Services/WorkService.ReplacementInstallation.cs), [Followup](../../src/HotelOps.Api/Compact/Services/WorkService.ReplacementFollowup.cs), [RemediationInspection](../../src/HotelOps.Api/Compact/Services/WorkService.RemediationInspection.cs).
