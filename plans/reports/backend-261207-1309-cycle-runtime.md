# Runtime HK qua nửa đêm

Status: DONE_WITH_CONCERNS

## Đã sửa

- `src/HotelOps.Api/Compact/Services/WorkService.Cleaning.cs`: ca hôm trước vẫn hiện hành nếu khoảng `[WorkDate + StartMinute, WorkDate + EndMinute)` phủ thời điểm hiện tại. Không nhận ca tương lai, chưa bắt đầu, đã kết thúc hoặc template inactive. Tách query nội bộ `CleaningShiftsAt` để kiểm thử predicate thực và khả năng dịch SQL. Các caller create/candidate/accept/start/pause/resume/complete tiếp tục dùng cùng helper.
- `src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs`: đọc D và D-1; tính Start/End từ WorkDate từng assignment. Overlap dùng distinct `(ShiftId, WorkDate)` của phân ca không CANCELLED và template/role active; vẫn nhận ra overlap khi ca không có nhân viên eligible. Giữ nguyên quyền, membership, department/floor pair, one-current/one-next, công việc tồn và buffer 10 phút.
- `src/HotelOps.Api/Compact/Security/CleaningContinuationAccess.cs`: không yêu cầu template active trong ngoại lệ hoàn tất việc đã bắt đầu. Vẫn yêu cầu assignment WORKING chưa EndedAt, thời điểm START thật nằm trong ca lịch sử, hiện tại ngoài ca, quyền/role/membership/ownership và bằng chứng vật tư hiện hành. Không mở accept/start mới.
- `src/HotelOps.Api/Compact/Services/StaffSupplyService.cs`: helper ActiveShift không nhận StartedAt tương lai; template đã nghỉ chỉ hợp lệ cho allowFinishing khi đã quá end. Quyền tiếp nhận/cấp mới không thay đổi.
- `tests/HotelOps.Compact.Tests/HousekeepingOvernightRuntimeTests.cs`: kiểm query ca tại 00:00/00:30/00:59:59/01:00, Chủ nhật→thứ Hai, 31/12→01/01, reject tương lai/inactive/closed/branch khác, dịch SQL, overlap nửa đêm, buffer một lần và việc quá hạn vẫn chặn dispatch. Thêm SQL regression cho pause/resume việc đang dở sau khi template expired bị retire, vẫn chặn dispatch mới.

## Các đường giữ nguyên có chủ đích

- `ShiftCommandAccess.Covers` đã dùng WorkDate thật, half-open, hỗ trợ cả encoding legacy end<=start; `CanOperate` vẫn loại template inactive. Không sửa.
- `WorkdayService.Action(end)` không yêu cầu template active, vẫn kiểm own assignment, ATTENDANCE_RECORD và supplies.End/EndBlocker. Không sửa file của scheduling owner. Việc còn mở vẫn chặn kết ca theo quy tắc cũ.
- `Housekeepers` là lịch theo bộ lọc UI “Ngày ca”, có nội dung “Ca ngày …”; giữ ngữ nghĩa ngày bắt đầu. `frontend/src/compact/housekeeping-staff.tsx` còn formatter trực tiếp giờ phút nên 1500 sẽ thành 25:00; frontend owner cần thay formatter nếu chưa xử lý.
- Không sửa expiry, overtime/hours, schema, SQL, SchemaGate, DTO/controller hoặc frontend. Không đổi trạng thái/lịch sử dữ liệu, commit/push hoặc runtime đang chạy.

## Kiểm chứng

Lệnh đã chạy:

```powershell
dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --artifacts-path F:/Hotelops2/.artifacts/cycle-runtime --filter "FullyQualifiedName~HousekeepingOvernightRuntimeTests|FullyQualifiedName~HousekeepingRetiredTemplateRuntimeTests|FullyQualifiedName~ShiftCommandPolicyTests|FullyQualifiedName~CleaningContinuationPolicyTests|FullyQualifiedName~HousekeepingDispatchEvaluatorTests|FullyQualifiedName~HousekeepingShiftClosureTests" --logger "console;verbosity=minimal"
node --check deployment/render-migration.mjs
git diff --check -- src/HotelOps.Api/Compact/Services/WorkService.Cleaning.cs src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs src/HotelOps.Api/Compact/Security/CleaningContinuationAccess.cs src/HotelOps.Api/Compact/Services/StaffSupplyService.cs tests/HotelOps.Compact.Tests/HousekeepingOvernightRuntimeTests.cs
```

- Build API và compact test project trong output cô lập: **Passed**. Test: **82 passed, 0 failed, 1 skipped**, exit 0.
- Warning hiện có trong file owner khác `WorkdayHoursTests.cs:19`: xUnit2031 (Where trước Assert.Single). Không sửa ngoài phạm vi.
- Ban đầu restore bị sandbox chặn đọc NuGet.Config; chạy lại có escalation được chấp thuận, restore/build/test thành công.
- `node --check`: Passed (không thay JS); diff whitespace: Passed, Git báo LF sẽ chuyển CRLF trên WorkService.Dispatch.cs.
- SQL regression bị **Skipped** vì không cấu hình `HOTELOPS_DISPATCH_TEST`; chưa chạy API/DB thực. Không giả định test SQL đã pass.
- Full `dotnet build HotelOps.slnx`/`dotnet test HotelOps.slnx` do parent điều phối theo phân công; không chạy đè output runtime đang phục vụ.

## Parent cần tiếp tục

1. Chạy regression API/DB trên schema exact3 đã nâng cấp, gồm dispatch 00:30 và kết ca cũ sau khi hết việc. Fixture SQL `HousekeepingDispatchFixture` hiện tạo template HK đơn `(60,540)` qua SaveShift; khi bật invariant exact3, fixture/suite cũ cần được parent cập nhật phù hợp trước khi bật SQL test này. Không nới production guard để làm fixture pass.
2. Kiểm formatter “Nhân viên & Ca trực” hiển thị 01:00 (+1 ngày).

Summary: Runtime nhận ca đêm D đến đúng 01:00 D+1, dispatch theo WorkDate thật; giữ đường tiếp tục việc cũ sau retire template mà không cấp quyền nhận việc mới. Pure/query tests pass; SQL/API thực còn thuộc kiểm chứng tích hợp của parent.
Concerns/Blockers: SQL continuation regression chưa chạy; fixture SQL lịch sử cần thích nghi exact3. Không có câu hỏi nghiệp vụ chưa chốt.
