# Kết quả sửa vòng đời vật tư buồng phòng

Đã triển khai và khởi động lại ứng dụng tại http://127.0.0.1:5173, API http://127.0.0.1:5081. Quyết định mới nhất của người dùng thay thế tiêu hao lúc hoàn thành và bước quản lý vận hành duyệt bổ sung giữa ca.

## Hành vi đã triển khai

- Ca tự có hiệu lực theo phân công. Nhận CLEANING hoặc START đồng thời nhận việc trừ đủ định mức mỗi khách × sức chứa tối đa, một lần trong transaction. Thiếu một mặt hàng thì không nhận việc hoặc ghi dở dang.
- Gửi hoàn thành có ảnh không trừ thêm; REWORK giữ tiêu hao gốc. Công việc đã bắt đầu trong ca vẫn được tiếp tục/gửi ảnh hoàn thành sau giờ ca theo quyền và chi nhánh hiện hành.
- Nhân viên tự gửi yêu cầu bổ sung đến thủ kho. Tạo yêu cầu hoặc nhận xử lý không đổi tồn kho. Kho xác nhận lượng thực cấp, đồng thời giảm tồn kho và tăng số dư nhân viên. Số lượng là số nguyên, không vượt đề nghị/giới hạn đã duyệt; có thể để 0 với mặt hàng chưa giao, nhưng phải cấp ít nhất một mặt hàng.
- Cấp một phần ghi đúng phần đã giao; chi tiết vẫn hiển thị số chưa cấp. Yêu cầu đóng sau lần cấp đó, nhân viên có thể tạo yêu cầu tiếp trong ca. Không tự cấp phần còn thiếu hoặc tự tăng số dư.
- Yêu cầu bổ sung cũ còn chờ quản lý/giám sát được chuyển sang kho, giữ lịch sử đã duyệt. Các yêu cầu bổ sung hàng cho kho không đổi quy trình.
- Hết ca tự trả phần còn giữ, hủy yêu cầu bổ sung chưa cấp, đóng phân bổ và chặn cấp muộn. Vật tư tái sử dụng giữ trạng thái sạch/bẩn/hỏng; đề nghị hủy đang chờ đi cùng vị trí kho, không tự duyệt hoặc từ chối.
- Đồng bộ ca trước API xác thực và mỗi 30 giây ở nền. Thời điểm hết ca được xác định theo múi giờ chi nhánh; cơ sở dữ liệu được cập nhật ở lần đồng bộ kế tiếp.
- Công việc cũ đã nhận nhưng thiếu USE được xử lý từ vật tư thực đang giữ; không ghi lùi thời gian hoặc thay đổi USE hợp lệ trước đó. Không còn form kiểm đếm, đối soát vật tư riêng hoặc xác nhận trả của kho.

## Kiểm chứng

- `dotnet build HotelOps.slnx`: Passed, 0 warnings/errors.
- `dotnet test HotelOps.slnx --no-build --no-restore`: Passed 242, Skipped 9, Failed 0. SQL tập trung chạy trên clone NormSql, fixture rollback. Chín test môi trường/module khác chưa bật.
- `npm run test:compact:ci`: Passed 18/18. Frontend build Passed; còn hai cảnh báo PURE annotation từ thư viện SignalR.
- API thực trên clone: nhận việc/START trừ đúng 2 × 6 mặt hàng; nhận lại/hoàn thành không trừ thêm; thiếu chặn nhận nguyên vẹn; lỗi ảnh không sửa vật tư; gửi đồng thời và retry không trùng; thay payload cùng khóa bị từ chối.
- Theo đồng hồ thật: công việc đang dọn qua hết ca vẫn giữ IN_PROGRESS; trả 2 đơn vị còn lại mỗi mặt hàng, số dư 0; yêu cầu bổ sung bị hủy; cấp muộn bị chặn; upload ảnh, hoàn thành và retry sau ca thành công, không có USE mới.
- Luồng bổ sung trực tiếp: hàng đợi STOREKEEPER, quản lý không thể duyệt thay; xác nhận cấp 1 trong số đề nghị 4 của một mặt hàng chỉ tăng đúng 1; các mặt hàng 0 không xuất; phần chưa cấp được hiển thị; retry không thêm chứng từ. Đã kiểm tra chuyển yêu cầu cũ sang kho.
- Browser thật 1440px/375px: vật tư chỉ đọc, nút/ảnh hoàn thành sau ca hoạt động; thủ kho có ô số thực cấp; không lỗi trang hoặc tràn ngang.
- SQL tái sử dụng: sạch/bẩn/hỏng, đề nghị hủy đang chờ, bảo vệ custody ca mới và idempotency đều Passed. Chưa chạy riêng HTTP duyệt hủy sau chuyển vị trí; đã kiểm chứng SQL và hợp đồng Decide hiện có.
- Database chính đã có backup COPY_ONLY/CHECKSUM và VERIFYONLY hợp lệ trước áp dụng. Allocation 4 CLOSED, đã trả 9 và giữ used 3; allocation 5 CLOSED; allocation 9 used 12, còn 48; work 692 vẫn IN_PROGRESS, có 6 USE tổng 12; USE work 690 giữ tổng 3. Không đổi schema/entity/migration.
- Health chính trả ok và frontend HTTP 200. Main API PID 28288/cổng5081; Vite PID24308/cổng5173 được giữ để sử dụng. API clone đã dừng và năm phiên thử nghiệm đã thu hồi.

## Các file chính của đợt sửa

Backend:
- Compact/Services/StaffSupplyService.Completion.cs, AcceptedRecovery.cs, Assessment.cs, Reservations.cs, Return.cs, Reusable.cs, RefillRouting.cs và StaffSupplyService.cs.
- Compact/Services/WorkService.cs, WorkService.Cleaning.cs, ShiftExpiryService.cs, WorkdayService.cs, DocumentService.Supplies.cs, EvidenceService.cs.
- Compact/Services/RequestWorkflowService.cs, RequestWorkflowService.Actions.cs.
- Compact/Security/CleaningContinuationAccess.cs, ShiftCommandFilter.cs, Access.cs; Compact/Infrastructure/ApiSupport.cs.
- Compact/Controllers/SuppliesController.cs; Compact/Contracts/RoomSupplyAssessmentContracts.cs, SupplyContracts.cs.
- Loại bỏ CleaningReconciliationController.cs, WorkService.CleaningReconciliation.cs, StaffSupplyService.Legacy.cs, RoomSupplyAssessmentRules.cs và test đối soát cũ.

Frontend: room-material-verification.tsx/css, shift-supply-balances.tsx, cleaning-completion-report.tsx, work.tsx, workday.tsx, requests.tsx, shift-command-guard.tsx, api.ts, p0-error-messages.ts; test compact-material-verification.test.mjs.

Tests: TaskSupplyDatabaseTests.cs, AutomaticShiftDatabaseTests.cs, LegacyCleaningShiftDatabaseTests.cs, HistoricalRoomAssessmentDatabaseTests.cs, HistoricalSupplyEvidenceTests.cs, AcceptedRecoveryDatabaseTests.cs, AutomaticReturnDatabaseTests.cs, AutomaticReusableReturnDatabaseTests.cs, CleaningContinuationPolicyTests.cs, RoomSupplyAssessmentTests.cs, Note2511DatabaseTests.cs.

Tài liệu hiện hành: [compact UX](../../docs/ui/compact-ux.md). Kế hoạch: [material lifecycle](../261127-0907-norm-material-lifecycle/plan.md). Các thay đổi chưa commit từ yêu cầu trước được giữ nguyên; không tạo nhánh, commit hoặc push.

## Bằng chứng và lỗi trong quá trình kiểm chứng

Bằng chứng API/browser giữ riêng trong deployment/private/norm-results (acceptance, overtime, direct-refill JSON và screenshots); không đưa token vào tài liệu. Báo cáo chi tiết: [overtime browser](browser-261127-0935-overtime.md), [SQL recovery](tests-261127-0935-recovery-return.md), [review](review-261127-0935-acceptance.md).

Build thư mục artifact mới lần đầu thiếu restore đã được restore/build lại. Fixture refill ban đầu gọi claim dù kho đã tự được giao nên nhận 409; sửa fixture để tôn trọng actions. Fixture SQL chọn 15:00 trong khi ca thủ kho kết thúc 11:30, đã sửa sang 10:00 và chạy lại đạt. Một lần browser đóng context khi request còn chạy, đã sửa teardown và chạy lại đạt. Route health ban đầu gọi sai /api/v2/health; /health chính xác trả ok. Các kết quả cuối ở trên đã chạy thực tế, không sử dụng các lần lỗi làm bằng chứng đạt.
