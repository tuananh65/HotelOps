# Sửa hai blocker housekeeping dispatch

Status: DONE

## Kết quả

- Sửa dự báo tái phân công: `DispatchQueue` nhận riêng `workId` mục tiêu, đưa đúng phòng đó vào hàng chờ giả định một lần, giữ priority/arrival hiện có. `DispatchState` tiếp tục loại chính work này khỏi tải nhân viên; những work có assignment khác không vào hàng chờ. Dự báo dùng thời lượng đang chọn 20/25/30 cho cả đọc ứng viên và kiểm tra lại khi ghi.
- Sửa bảng cá nhân: `PersonalDispatch` đọc assignment CLEANING/REWORK chưa hoàn thành của chính actor trong chi nhánh, độc lập với điều kiện ca/attendance để nhận việc mới. Khôi phục phạm vi bằng ID tầng đã ghi trong `WorkAssignment.WorkdayAssignmentId`; không suy từ phòng đang hỗ trợ, không đổi hoặc backfill lịch sử. Trả current/next sau giờ ca và sau attendance ENDED. Legacy provenance-null vẫn trả ID việc và để trống phạm vi nếu không biết cặp tầng.
- Danh sách ứng viên vẫn dùng duy nhất staff đủ điều kiện trong ca; bảng cá nhân chỉ trả staff của actor, waiting rooms đúng cặp tầng, `CanRequestAssistance=false`, không lộ phòng/công việc/staff cặp khác.

## File đã sửa/tạo

- `src/HotelOps.Api/Compact/Services/WorkService.Dispatch.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchReviewTests.cs`
- Báo cáo này.

Không sửa các file test của worker SQL, schema, entity, DTO hoặc API route; không commit/push/deploy.

## Kiểm chứng thực tế

Build: **Passed**, 0 warning, 0 error.

```powershell
dotnet build HotelOps.slnx --artifacts-path artifacts/dispatch-review-build --no-restore -v:q
```

Test: **Passed 44/44**, 0 failed, 0 skipped: 8 regression mới + 12 SQL dispatch hiện có + 24 evaluator.

```powershell
$env:HOTELOPS_DISPATCH_TEST='Server=localhost;Database=HotelOpsCompactDispatchTest202612062008;Integrated Security=True;TrustServerCertificate=True'
dotnet test HotelOps.slnx --artifacts-path artifacts/dispatch-review-build --no-build --no-restore --filter 'FullyQualifiedName~HousekeepingDispatchReviewTests|FullyQualifiedName~HousekeepingDispatchDatabaseTests|FullyQualifiedName~HousekeepingDispatchEvaluatorTests' --logger 'trx;LogFileName=dispatch-review-final.trx' --results-directory artifacts/dispatch-review-results -v:q
```

Bằng chứng: `artifacts/dispatch-review-results/dispatch-review-final.trx`.

Tám regression mới kiểm tra:

1. Hỗ trợ tái phân công thành công, lịch mới và provenance mới được lưu; provenance cũ và deadline công việc khác giữ nguyên.
2. Hỗ trợ tái phân công bị từ chối trong overlap ở cả read và write.
3. Candidate hỗ trợ cũ bị từ chối khi hủy việc khác làm cặp gốc đủ sức xử lý; assignment/lịch mục tiêu không thay đổi.
4. Chọn 20/25/30 làm thay đổi dự báo; target không bị cộng lại vào tải assignee.
5. Giữ queue arrival của target, không append cuối hàng chờ và không đưa assignment khác vào board.
6. Overtime current và accepted next vẫn hiển thị sau ca/attendance ENDED; chỉ đúng waiting pair, không lộ dữ liệu người khác và không đủ điều kiện nhận việc mới ở cả read/write.
7. Công việc hỗ trợ quá giờ vẫn dùng cặp tầng của duty gốc, không dùng tầng của phòng hỗ trợ.
8. Đọc bản ghi legacy thật của clone, trả next ID khi provenance null, không tạo floor scope và không đổi rowversion.

SQL chỉ chạy trên rollback clone FinalDB được giao; fixture kiểm tra đúng catalog, localhost và integrated authentication. Toàn bộ dữ liệu dựng thử mới dùng transaction rollback; riêng test legacy chỉ đọc assignment lịch sử và tạo session thử trong transaction rollback. Không tắt trigger, sửa schema hoặc cập nhật lịch sử. Kiểm tra sau chạy: không còn branch fixture có code bắt đầu HD trong rollback clone.

`node --check deployment/render-migration.mjs`: Passed. Không có file JavaScript mới trong phạm vi sửa.

## Những lỗi kiểm chứng đã xử lý

- Build lần đầu dùng output riêng chưa có `project.assets.json` (NETSDK1004); restore/build tiếp theo cần quyền đọc NuGet.Config ngoài sandbox. Đã chạy build được cấp quyền, kết quả cuối Passed.
- Lượt regression đầu: 4 Passed, 3 Failed do fixture: tạo attendance WORKING thứ hai vi phạm unique index; tạo cleaning assignment mới không có provenance bị trigger chặn; đánh dấu completion trong khi execution interval còn mở bị trigger chặn. Đã sửa fixture bằng kết thúc duty cũ trước khi thêm duty mới, đọc legacy thật thay vì tạo bản ghi sai invariant, và dùng API cancel để đóng execution/release load. Không thay đổi sản phẩm hoặc nới trigger để né các lỗi này.
- Lượt chạy lại đúng ba ca trên: 3/3 Passed (`dispatch-review-fixture-recheck.trx`). Lượt cuối chung: 44/44 Passed.

## Giới hạn

- Kiểm chứng service/API contract trực tiếp qua service với Actor/Access/SQL thật; chưa chạy HTTP endpoint hoặc trình duyệt trong subtask này.
- Chưa chạy lại concurrency clone hoặc toàn bộ suite không thuộc dispatch; phiên chính phụ trách final broad gate.
- Test legacy cố ý phụ thuộc bản ghi pre-patch được giữ trong clone FinalDB đã chỉ định; nếu nguồn clone đổi và không còn dữ liệu legacy, cần chuẩn bị snapshot pre-patch hợp lệ trước khi áp patch, không tắt trigger để dựng giả.
- Không còn câu hỏi nghiệp vụ hoặc blocker đã biết trong hai sửa đổi này.
