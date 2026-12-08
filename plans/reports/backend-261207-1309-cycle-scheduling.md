# Backend scheduling — chu kỳ HK ba ca

Status: DONE_WITH_CONCERNS

## Đã triển khai

- POST `/api/v2/workday/housekeeping-cycle`, body `{branchId,departmentId,roleId,shifts:[{name,startMinute,endMinute,capacity}],existingShifts:[{shiftId,rowVersion}],operationKey}`. Chính xác ba tuple `(0,540)`, `(480,1020)`, `(960,1500)`; response `{shifts:[...]}` với rowVersion cập nhật.
- Atomic Serializable + khóa `HotelOps.Workday`, quyền SHIFT_MANAGE/branch, department/role HK_STAFF đang hoạt động và mapping department-role hiện hành. Kiểm snapshot TOÀN BỘ mẫu active và từng rowVersion; thiếu/thừa/trùng snapshot bị từ chối. Không hard-code ID.
- Reuse mẫu trùng đúng tuple (kể cả inactive), hoặc insert mẫu mới; ngừng mẫu obsolete. Không đổi định nghĩa có lịch sử, WorkDate, assignment, event hoặc trạng thái WORKING/PLANNED. Chỉ retire mẫu có mọi scheduled end của PLANNED/WORKING nhỏ hơn Now; current/future chặn SHIFT_HAS_OPEN_ASSIGNMENTS. Không gọi expiry khi retire HK. Non-HK giữ flow expiry cũ.
- Audit HousekeepingCycle/CONFIGURE chứa before, request fingerprint và response. Retry cùng actor/key/payload trả đúng response đã lưu trước khi kiểm snapshot cũ; payload khác/key dùng sai trả OPERATION_KEY_REUSED.
- SaveShift bảo vệ cả source/target audience của chu kỳ đã thiết lập, không cho sửa riêng để thiếu/thừa ca; metadata/capacity cùng tuple vẫn cho phép. Active create/activate/redefine HK phải dùng cycle API. Non-HK vẫn giới hạn end<=1440. Schema bounds cần start0..1439, start<end<=start+1440.
- FloorSelection kiểm toàn bộ chu kỳ active chuẩn; bỏ predecessor tuyến tính. Cặp tầng/quyền/giới hạn sức chứa giữ nguyên.
- Candidates, BatchCandidates và Assign dùng một helper BusyUsers: SQL đọc cửa sổ ngày hữu hạn, sau materialization so UTC boundaries theo múi giờ mỗi branch. Cả hai chiều qua midnight/week/month/year đều chặn, CANCELLED loại khỏi lịch, ENDED vẫn tính. Không đặt helper C# không dịch được trong EF predicate.
- Week trả thêm assignment overnight từ ngày trước đầu tuần, giữ WorkDate gốc nên vị trí roster không dịch. Hours giữ toàn bộ540 phút vào ngày/tuần BẮT ĐẦU; cảnh báo8h/ngày40h/tuần, không trừ60 phút overlap hay10 phút handover.

## Files thuộc lượt này

- Mới: `src/HotelOps.Api/Compact/Services/WorkdayService.Cycle.cs`, `WorkdayService.Overlap.cs`.
- Sửa: `src/HotelOps.Api/Compact/Services/WorkdayService.cs`, `.Scheduling.cs`, `.Floors.cs`, `.Hours.cs`; `src/HotelOps.Api/Compact/Contracts/WorkdayRequests.cs`; `src/HotelOps.Api/Compact/Controllers/WorkdayController.cs`.
- Tests: `tests/HotelOps.Compact.Tests/HousekeepingSchedulingTests.cs`, `WorkdayTests.cs`, `WorkdayHoursTests.cs`.
- Không sửa schema/mappings/entities, runtime của owner khác, frontend hoặc cấu hình chung; không git commit/push.

## Kiểm chứng

- `dotnet build HotelOps.slnx --no-restore -p:OutputPath=F:/Hotelops2/.artifacts/cycle-scheduling-verified/bin/`: Passed. Lần build đầu có warning xUnit2031, đã sửa; lượt test rebuild cuối không warning/error.
- Focused solution tests: **30 passed, 0 failed, 1 skipped**, gồm vòng60 phút, biến thể59/61 ở cả3 điểm nối, thiếu/thừa/trùng/null mẫu, snapshot/stale version, UTC timezone và overlap cả hai chiều qua tuần/tháng/năm, 9h/45h warning.
- Full `dotnet test HotelOps.slnx --no-build --no-restore -p:OutputPath=F:/Hotelops2/.artifacts/cycle-scheduling-verified/bin/`: **393 passed, 0 failed, 117 skipped**, total510.
- Evidence: `.artifacts/cycle-scheduling-verified/results/cycle-scheduling-focused.trx`, `cycle-scheduling-suite.trx`.
- `git diff --check` scoped files: Passed (Git báo chuyển LF thành CRLF). `node --check deployment/render-migration.mjs`: Passed, không sửa JS trong lượt này.
- Lần build thử `--artifacts-path` kèm override obj thất bại CS9137 từ OpenAPI source generator. Đã đổi sang OutputPath riêng + cấu hình obj chuẩn, build và tests pass. Không sửa project để che lỗi. Python không được cài trong shell; không file nào bị ghi bởi hai lệnh Python thử thất bại, đã thực hiện edits bằng apply_patch.
- Không khởi động/dừng runtime hoặc sửa DB. SQL/API thực: Not Run; test DB skipped vì thiếu biến môi trường fixture. Không khẳng định các ca integration đã được kiểm chứng.

## Phối hợp SQL/API còn cần parent

- API SaveChanges cả bộ trong một transaction; không dùng session-context bypass. Đã đọc trigger mới trong `database/patches/20261207_housekeeping_cycle.sql`: cho phép intermediate active count, chỉ cho giờ canonical khi insert/activate HK và chặn assignment nếu thiếu bộ3. Tương thích staging hiện tại; parent vẫn phải chạy rehearsal/API để xác nhận.
- Chạy cycle endpoint với snapshot live, stale version, exact replay, changed payload, retire future/current bị chặn, retire elapsed WORKING giữ nguyên toàn bộ lịch sử, overlap single/batch D↔D+1 và hiện roster đầu tuần.
- Các fixture SQL cũ tạo một HK shift qua SaveShift (ví dụ HousekeepingDispatchFixture) phải chuyển sang cycle API/ba tuple chuẩn trước khi bật integration tests; không nới production invariant để giữ fixture cũ.
- Pure tests đã pass; việc tương tác trigger/SQL thật và permission/transaction rollback/idempotency end-to-end còn cần parent xác minh trên schema mới.

Summary: API cấu hình nguyên tử exact3 và scheduling qua đêm đã hoàn tất, build/test khả dụng pass. Không có câu hỏi nghiệp vụ còn thiếu; giới hạn còn lại là kiểm chứng API/DB tích hợp theo phân công parent.
