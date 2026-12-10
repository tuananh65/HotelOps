# Audit nghiệp vụ Compact backend — bàn giao có giới hạn

Status: DONE_WITH_CONCERNS. HEAD 5495c8503497d70d4d0e9b7282581468d783dbea. Đã đọc toàn văn 46 service files; WorkService.cs chỉ dòng 1-220. KHÔNG xác nhận toàn scope đã audit. business-coverage.csv có 174 dòng file, phân biệt READ_FULL, READ_PARTIAL, INDEX_ONLY và NOT_READ. business-traceability.csv có 12 lát cắt chức năng, không phải tổng function count backend.

Chỉ tạo ba artifact được giao. Không sửa source, DB hay tài liệu gốc; không commit/push. Skill ak-code-review. Không spawn agent. Không chạy request mutation hoặc DB tests.

## Lỗi source / bất nhất implementation

| ID | Module / evidence | Source thực tế và tác động | Classification | Severity | Đề xuất / giới hạn |
|---|---|---|---|---|---|
| BUS-S01 | RequestWorkflowService.cs:55-57 List; DocumentService.StaffIssues.cs:102-113,146-180; WorkService.List | page chỉ giới hạn dưới, offset int (page-1)*pageSize có thể tràn. page=2147483647,pageSize=100 tạo -200, đi đến Skip âm thay vì trả validation. | INCORRECT | Medium | Giới hạn trên như InventoryLifecycleService.cs:42 hoặc checked long. Đã kiểm phép toán; chưa chạy HTTP/SQL để khẳng định mã lỗi runtime. |
| BUS-S02 | InventoryLifecycleService.cs:41,64 Batches/VerifyBatch; CatalogService.cs:138-141 | Ngày kho hardcode Now.AddHours(7), trong khi branch nhận timezone hợp lệ khác. UTC18:00 ngày D tại branch UTC vẫn D nhưng code coi D+1, đánh dấu lô ExpiresOn=D hết hạn sớm. ReusableShelfLifePolicy.Overdue dùng timezone branch, nên policy nội bộ không thống nhất. | INCORRECT | Medium | Dùng ngày chi nhánh; test ranh giới ngày và DST. Chỉ phát sinh khi timezone khác UTC+7; chưa kiểm timezone production. |
| BUS-S03 | TemplateService.Validate/Schedule (Schedule:72-74) | Outer guard nhận MAINTENANCE hoặc OPERATIONAL, chọn TASK_MANAGE, rồi Validate chỉ cho MAINTENANCE. Nhánh tạo OPERATIONAL không thể thành công; List/Detail vẫn có nhánh OPERATIONAL. | INCONSISTENT | Low | Xác nhận PM-only rồi loại nhánh chết/ghi contract; chưa đủ requirement để kết luận phải xây recurring OPERATIONAL. |

Các file service trong bảng thuộc src/HotelOps.Api/Compact/Services.

## Implementation gap và nghi vấn cần xác minh

| ID | Requirement / evidence | Source thực tế | Classification | Severity | Kiểm tiếp |
|---|---|---|---|---|---|
| BUS-I01 | Report3 UC-138 Normal Flow bước 6 dòng 3650 yêu cầu thông báo nhân viên | WorkdayService.Assign và WorkdayService.Scheduling.AssignBatch chỉ ghi WorkdayEvents/Audit; đã đọc đủ hai file, không có enqueue notification hoặc publisher | UNVERIFIED | Medium | Kiểm worker/outbox/trigger; nếu không có delivery thì PARTIALLY IMPLEMENTED, bổ sung notification cùng transaction và test. Không xóa requirement để hợp thức hóa source. |
| BUS-I02 | AssetService.Act(condition):70-71 | Bất kỳ maintenance CLOSED có VerifiedBy từ lịch sử đủ cho FAULTY/UNDER_REPAIR → GOOD/FAIR/POOR. Service không gắn lần hỏng hiện tại hoặc kiểm incident khác; SetMaintenanceAssetCondition trong WorkService.MaintenanceOutcome lại kiểm incident khác | UNVERIFIED | High | Đọc asset trigger rồi thử sửa cũ → hỏng mới → GOOD. Chưa loại trừ DB guard; không công bố bypass end-to-end đã xác nhận. |

## Sai lệch output

| ID | Output/File / vị trí | Nội dung hiện tại | Source thực tế / evidence | Classification | Severity | Đề xuất cụ thể |
|---|---|---|---|---|---|---|
| BUS-D01 | input-Report-3_Software Requirement Specification.docx.md:3201-3215 UC-153 | Supervisor duyệt/giảm lượng rồi kho cấp | RequestWorkflowService.Actions:26 tạo PENDING_STOREKEEPER; :135-149 cấp đúng đủ requested lines. UX cuối 27/11 cấp đủ hoặc từ chối | OUTDATED | High | Đổi actor/normal flow/GBR175-176 thành HK gửi → kho nhận trách nhiệm → cấp đủ/từ chối; claim không đổi tồn; giữ approvals lịch sử. |
| BUS-D02 | Report3:3217-3232 UC-154 | Hoàn trả/đóng allocation cùng lúc kết thúc ca, zero ngay | StaffSupplyService.End → ScheduleReturn; Return.cs:10,23-25 chờ 5 phút rồi CloseAllocation | OUTDATED | High | Tách ENDED, RETURN_SCHEDULED, RETURNED_CLOSED và dueAt; ghi retry/worker eventual; bỏ postcondition kho tăng ngay sau end. |
| BUS-D03 | input-Report-4_Software Design Specification.docx.md:1623-1627 mục 6.3 Figure67; Report3 UC138 | POST /api/v2/workday/assignments/{id}/start | WorkdayController chỉ End/Cancel; WorkdayService.Action chỉ nhận end/cancel; UX26/11 tự start | OUTDATED | High | Thay manual-start sequence bằng synchronization, eligibility và AUTO_START actor hệ thống. Chỉ đọc caption T02, chưa xem ảnh. |
| BUS-D04 | docs/ui/compact-ux.md các đoạn đầu refill/return so với cập nhật cuối 27/11 | Cũ nói cấp một phần/trả ngay; mới cấp đủ hoặc từ chối/chờ 5 phút | RequestWorkflowService.Actions:135-149 và StaffSupplyService.Return:10 theo quyết định cuối | INCONSISTENT | Medium | Đánh dấu đoạn cũ đã thay thế, dẫn tới contract hiện hành; không sửa source quay lại quyết định cũ. |
| BUS-D05 | input-Report-5.0_Test_Documentation_Completed.docx.md:55,206-213,292 | Kết quả rounds25/26-11, nhiều suite khác nhau | HEAD có return/completion/handover/missing mới; log audit 308 passed,30 skipped không chứng minh workbook lịch sử đã chạy lại | UNVERIFIED | Medium | Giữ kết quả lịch sử, gắn revision/date, thêm run mới riêng; không gán PASS dựa trên build. |

## Kết quả đọc source

- Room: role-path Reception, permission, shift, version, key và branch nguồn/đích. Reserved move không tăng turnover; occupied departure DIRTY/tăng turnover. Reevaluate không tự READY cho occupied/reserved/out-of-service. View/trigger chưa xác minh.
- Workday: lock Workday trước StaffSupplies. Giờ phân tính ENDED, bỏ CANCELLED; warnings480/2400 phút cần acknowledgement fingerprint. Definition có history khóa department/role/time; capacity guard. AttendanceSummary chỉ cộng actual ENDED hợp lệ.
- Request: visibility branch/grant/creator/queue/history, typed mutation, retry actor/key/payload hash, approval độc lập. Receipt gọi Post writer chưa đọc nên chưa chốt ledger correctness.
- Supply: kit snapshot nguyên tử, acceptance consumption có USE provenance; release RESERVED không giả USE; delayed return hủy refill còn mở. ReusableMissingCustody không suy đoán provenance khi partial dispatch.
- Maintenance: completion ảnh ràng buộc assignment/execution/user/branch và gọi validator file; fail giữ incident/block, success không tự READY. Validator storage chưa đọc. Handover kiểm trước nhận và pending. Checklist không bắt snapshot; các vai trò độc lập giữ quyền cấu hình.
- Staff issue history gộp trước search/paging, tránh duplicate reusable. StaffIssueDocumentQueryTests chỉ ToQueryString, không phải test tồn thực.

## Git và verification

Diff --stat 3566a5ad..HEAD -- src/HotelOps.Api/Compact/Services: 52 files, +2264/-641 (có vài file ngoài ownership). Chưa đọc toàn hunks, không gọi đây là full diff review. Modules Return/Completion/AcceptedRecovery/RefillRouting/MissingCustody/StaffIssues/Handover mới hiện hữu; Investigation còn historical reader. Không kết luận toàn dead code.

Không chạy build hoặc test mới, không sửa C#. Log controller backend-build.log: succeeded,0 warning,0 error. Đoạn cuối backend-tests.log:308 passed,0 failed,30 skipped,total338. Các SQL lifecycle skipped; không khẳng định SQL transactions đã chạy. API chưa gọi, DB không truy cập thật. Chỉ đọc entity Asset/WorkTemplate/InventoryDocumentLine; DbContext mới index. Generator artifact đã node --check, không thay thế kiểm thử ứng dụng.

Sandbox process ban đầu lỗi helper; reads sau đó require_escalated. Git ownership xử lý safe.directory per-command, không sửa global. Hai lệnh ghi báo cáo bị hook hiểu nhầm đoạn văn chứa dấu gạch chéo thành đường dẫn bị ignore; chưa ghi file ở hai lệnh đó, không đổi hook; đã viết lại câu văn.

## Coverage cần tiếp tục

Toàn bộ NOT_READ trong business-coverage.csv và WorkService.cs từ dòng221 đến cuối còn mở. Đặc biệt DocumentService.cs/Inventory/Transfers/BatchAdjustment/RoomRemediation, WorkService.RoomIssues/RoomIssueActions/MissingItems/Replacement/PaperInspection/Cleaning và StaffSupply.Assessment/Reusable, ReusableAccounting/ReusableInventory chưa đọc đầy đủ. Phần lớn controllers/contracts/tests, SQL mappings và toàn văn Report3/4/5 chưa đọc đủ. Parent cần tiếp tục trước khi đánh dấu audit toàn scope hoàn tất.

Câu hỏi mở: recurring OPERATIONAL còn yêu cầu không; branch ngoài UTC+7 có dùng không; notification phân ca có pipeline riêng không; asset trigger có gắn lần sửa hiện tại không.
