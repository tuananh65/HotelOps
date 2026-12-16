# 6. Thiết kế chi tiết theo module

[Mục lục SDS](../SDS_HotelOps.md) · [Sequences](sequences.md) · [Lifecycles](lifecycles.md) · [Trace FR/NFR](traceability.md).

## 6.1 Trách nhiệm và invariant

| Module / FR | Class/service owner | Trách nhiệm và ranh giới |
|---|---|---|
| AUTH | [AuthService](../../src/HotelOps.Api/Compact/Services/AuthService.cs), [UserService](../../src/HotelOps.Api/Compact/Services/UserService.cs), [AccountManagementService](../../src/HotelOps.Api/Compact/Services/AccountManagementService.cs), [AccountInvitationService](../../src/HotelOps.Api/Compact/Services/AccountInvitationService.cs) | Session/profile, directory, lifecycle tài khoản, membership/role/grant, invitation/reset. Directory global khác personnel branch. |
| CAT | [CatalogService](../../src/HotelOps.Api/Compact/Services/CatalogService.cs), [WorkspaceService](../../src/HotelOps.Api/Compact/Controllers/WorkspaceController.cs) | Whitelist resource/field, reference eligibility, đổi version/deactivation; workspace options theo quyền hiện tại. |
| ROOM | [RoomService](../../src/HotelOps.Api/Compact/Services/RoomService.cs), [RoomReadinessService](../../src/HotelOps.Api/Compact/Services/RoomReadinessService.cs) | Occupancy command, move hai phòng cùng branch, turnover, block/event/audit; readiness tính từ bằng chứng, tách operational status. |
| HK / WORK | [WorkService](../../src/HotelOps.Api/Compact/Services/WorkService.cs), [Housekeeping](../../src/HotelOps.Api/Compact/Services/WorkService.Housekeeping.cs), [CleaningReports](../../src/HotelOps.Api/Compact/Services/WorkService.CleaningReports.cs), [PaperInspection](../../src/HotelOps.Api/Compact/Services/WorkService.PaperInspection.cs) | Assignment/interval, tiếp nhận/bắt đầu/hoàn tất, ảnh đúng execution, kiểm tra độc lập và current turnover; FAIL đặt parent REWORK_REQUIRED, cần xử lý rework riêng. |
| INC | [RoomIssues](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssues.cs), [RoomIssueActions](../../src/HotelOps.Api/Compact/Services/WorkService.RoomIssueActions.cs), [RemediationInspection](../../src/HotelOps.Api/Compact/Services/WorkService.RemediationInspection.cs) | BROKEN/MISSING, ảnh hưởng READINESS/SAFETY, xác nhận và child workflows; không đóng blocker chỉ vì có báo đã sửa. |
| MT / AST | [MaintenanceReports](../../src/HotelOps.Api/Compact/Services/WorkService.MaintenanceReports.cs), [Replacement](../../src/HotelOps.Api/Compact/Services/WorkService.Replacement.cs), [ReplacementInstallation](../../src/HotelOps.Api/Compact/Services/WorkService.ReplacementInstallation.cs), [AssetService](../../src/HotelOps.Api/Compact/Services/AssetService.cs) | Kết quả attempt PASS/FAIL, condition, proposal/approve/install, follow-up và lịch sử asset; giữ evidence incident gốc. |
| TPL | [TemplateService](../../src/HotelOps.Api/Compact/Services/TemplateService.cs), [ExecutionChecklist](../../src/HotelOps.Api/Compact/Services/WorkService.ExecutionChecklist.cs), [OperationsWorker](../../src/HotelOps.Api/Compact/Services/OperationsWorker.cs) | Checklist version/snapshot và lịch bảo trì định kỳ; không biến kế hoạch OPERATIONAL đã hạn chế thành module còn đầy đủ. |
| INV | [DocumentService](../../src/HotelOps.Api/Compact/Services/DocumentService.cs), [Transfers](../../src/HotelOps.Api/Compact/Services/DocumentService.Transfers.cs), [InventoryLifecycleService](../../src/HotelOps.Api/Compact/Services/InventoryLifecycleService.cs), [ReusableInventoryService](../../src/HotelOps.Api/Compact/Services/ReusableInventoryService.cs) | Draft/line/post/derive/reverse theo kind; quy đổi base unit, capacity nguồn, tồn không âm; FIFO/FEFO, custody tách đồ tiêu hao. |
| SUP | [SupplyConfigurationService](../../src/HotelOps.Api/Compact/Services/SupplyConfigurationService.cs), [StaffSupplyService](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.cs), [Return](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs) | Norm A/B/C, cấp đầu ca, snapshot lịch sử, tiêu hao khi nhận việc hiện hành, hoàn sau kết ca; không tái tính quá khứ theo norm mới. |
| REQ | [RequestWorkflowService](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs), [Actions](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs), [InternalRequestConfig](../../src/HotelOps.Api/Compact/Services/WorkService.InternalRequestConfig.cs) | Hàng đợi/claim/route, refill và replenishment chuyên biệt; request thường vẫn qua WorkService. OM không xử lý generic IR chỉ vì có grant cũ. |
| WD | [WorkdayService](../../src/HotelOps.Api/Compact/Services/WorkdayService.cs), [Scheduling](../../src/HotelOps.Api/Compact/Services/WorkdayService.Scheduling.cs), [ShiftExpiryService](../../src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs) | Template/assign/batch, eligibility/overlap/capacity, giờ cảnh báo/confirmation, auto-start và manual HK end. |
| INS / NOT / ADV | [InsightService](../../src/HotelOps.Api/Compact/Services/InsightService.cs), [NotificationService](../../src/HotelOps.Api/Compact/Services/NotificationService.cs), [AdvisoryService](../../src/HotelOps.Api/Compact/Services/AdvisoryService.cs) | Read aggregation theo role/scope, report hạn chế, inbox và tư vấn không ghi nghiệp vụ; email/AI có config gate. |
| Evidence | [EvidenceService](../../src/HotelOps.Api/Compact/Services/EvidenceService.cs) | Storage bytes/metadata, upload/download/invalidate và kiểm ownership; cleaning/maintenance bổ sung guard theo lần thực hiện. |

## 6.2 Sơ đồ lớp trọng tâm

```mermaid
classDiagram
  class WorkController {
    +Create(request, ct)
    +Act(id, command, request, ct)
    +InspectionResult(id, request, ct)
  }
  class WorkService {
    +Create(request, ct)
    +Act(id, command, request, ct)
    +PaperInspection(id, request, ct)
    +ActDocument(id, command, request, ct)
  }
  class WorkRules {
    +Initial(kind)
    +Permission(kind, action)
    +Transition(kind, status, action)
  }
  class StaffSupplyService {
    +Refill(allocationId, workId, items, key, ct)
  }
  class RequestWorkflowService {
    +CreateRefill(input, ct)
    +CreateReplenishment(input, ct)
    +Act(id, command, input, ct)
    +Receive(id, input, ct)
  }
  class DocumentService
  class RoomReadinessService {
    +Reevaluate(roomId, sourceWorkId, key, eventType, ct)
  }
  class Access
  class Atomic {
    +Run(action, ct)
  }
  class Audit {
    +Add(type, id, action, branchId, before, after, key)
  }
  class HotelOpsCompactDbContext
  WorkController --> WorkService
  WorkService --> WorkRules
  WorkService --> StaffSupplyService
  WorkService --> RoomReadinessService
  WorkService --> Access
  WorkService --> Atomic
  WorkService --> Audit
  RequestWorkflowService --> StaffSupplyService
  RequestWorkflowService --> DocumentService
  RequestWorkflowService --> Atomic
  StaffSupplyService --> HotelOpsCompactDbContext
  DocumentService --> HotelOpsCompactDbContext
  Atomic --> HotelOpsCompactDbContext
  Audit --> HotelOpsCompactDbContext
```

Đây là dependency graph và chữ ký rút gọn, không tuyên bố interface hay inheritance không có trong code. Các partial WorkService cùng một class; không phải service deploy riêng. [src: controller](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs), [WorkService](../../src/HotelOps.Api/Compact/Services/WorkService.cs), [RequestWorkflowService](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.cs), [ApiSupport](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs).

## 6.3 Các điểm phân nhánh cần giữ nguyên khi phát triển

- Room `check-in` yêu cầu RESERVED và readiness READY. Occupancy move chuyển target, source OCCUPIED trở DIRTY và tăng turnover; move reservation trả source READY. Transaction kiểm hai rowversion; không có khách/booking date/payment.
- Cleaning nhận việc dùng allocation/snapshot hiện hành để ghi vật tư theo nhánh mới; reservation lịch sử có recovery/settlement riêng. Hoàn tất không tiêu hao trùng chỉ để khớp mô tả cũ.
- Inspection PASS/FAIL phải kiểm người kiểm độc lập với người làm, work/room version/current turnover và rework hiện hành. PASS có thể cần DEFECT_RESOLVE, FAIL cần note; không dùng một lệnh status update chung.
- Maintenance accept bắt đầu IN_PROGRESS. Báo sửa được tạo PASS/GOOD rồi chuyển kiểm tra; không sửa được vẫn kết thúc attempt FAIL/FAULTY, giữ incident/block và mở nhu cầu replacement. Create-repair hiện chặn ExternalRepair, dù còn nhánh cũ.
- Replacement do OM install có thể không có ReplacementAssetId, giữ identity asset và ghi nhận thay thế/follow-up theo code. Không ép một thiết kế đổi asset ID mới cho mọi lần thay.
- Refill mới đi trực tiếp PENDING_STOREKEEPER, issue đầy đủ tất cả dòng trong một transaction. Replenishment BF04/1 do thủ kho tạo/lập kế hoạch/kiểm nhận, không cần OM; legacy chưa có marker vẫn dùng approval cũ. RequestWorkflowService.Replenishment và DocumentService.Bf04 là partial của services hiện có, dùng Atomic/StaffSupplies lock và Post/accounting chung. Document events giữ version, requirement, plan và delivery; không thêm ledger riêng. Hai loại không dùng chung một state path.
- Generic transfer được source-manager duyệt; nhận thiếu để phần còn lại in-transit. Không tự reverse bằng luồng generic.

Nguồn chi tiết và điều kiện từng nhánh ở bảng owner 6.1, [SRS nghiệp vụ](../SRS_HotelOps.md) và [truy vết từng FR](traceability.md).
