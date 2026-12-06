# Kiểm thử SQL housekeeping dispatch — 06/12/2026

Status: DONE

## Kết quả thực tế

- `dotnet build HotelOps.slnx --artifacts-path artifacts/dispatch-sql-build --no-restore`: **Passed**, 0 warnings, 0 errors.
- `dotnet test HotelOps.slnx --artifacts-path artifacts/dispatch-sql-build --no-build --filter FullyQualifiedName~HousekeepingDispatch --logger "trx;LogFileName=dispatch-sql-final.trx" --results-directory artifacts/housekeeping-dispatch-20261206`: **38 Passed / 0 Failed / 0 Skipped**.
- Phân loại: **12 SQL rollback**, **2 SQL concurrency**, **24 evaluator** đã có sẵn. Thêm mới 14 bài SQL, không sửa unit test hay test cũ.
- `node --check deployment/render-migration.mjs`: Passed; kiểm tra cú pháp chỉ đọc, không sửa JavaScript.
- Bằng chứng: [TRX cuối](../../artifacts/housekeeping-dispatch-20261206/dispatch-sql-final.trx). Snapshot SHA256 trước/sau của các service liên quan và test: `dispatch-sql-source-before.json`, `dispatch-sql-source-after.json` trong cùng thư mục; không khác biệt.

## Phạm vi file

Tạo đúng ba file:

- `tests/HotelOps.Compact.Tests/HousekeepingDispatchFixture.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchDatabaseTests.cs`
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchConcurrencyTests.cs`

Không sửa product code, patch SQL, frontend hoặc fixture/test cũ. Không commit/push/deploy.

## Cơ sở dữ liệu và cách ly

- Env `HOTELOPS_DISPATCH_TEST`: localhost integrated authentication, database đúng tuyệt đối `HotelOpsCompactDispatchTest202612062008`.
- Env `HOTELOPS_DISPATCH_CONCURRENCY_TEST`: localhost integrated authentication, database đúng tuyệt đối `HotelOpsCompactDispatchTest20261206200802`.
- Helper từ chối tên DB khác, server khác hoặc authentication không tích hợp. Khi thiếu env, fact được đánh dấu skip rõ; lượt bàn giao không có skip.
- Mỗi fixture tạo chi nhánh mới, bốn tầng/cặp tầng canonical, phòng, người dùng/session, membership, vai trò, ca và duty mới với mã `HD` + chuỗi GUID. Dùng quyền/role hiện có; không tạo permission hoặc role mới.
- Tạo shift thật qua `WorkdayService.SaveShift`; các test phân ca dùng `Assign`. Luồng phân công chạy `WorkService.CleaningDispatch`, `CleaningDispatchBoard`, `Create`, `Act`.
- Test thường dùng Serializable transaction và rollback. Kiểm tra SQL cuối xác nhận **0 chi nhánh mã fixture tồn dư** trong rollback clone.
- Race fixture commit các dòng mới riêng biệt vào concurrency clone; giữ lại lịch sử. Không sửa dữ liệu lịch sử gốc, không drop/restore/schema mutation, không tắt trigger.

## Hợp đồng được kiểm chứng trên SQL

1. Cặp tầng bắt buộc; sai cặp hoặc tầng chi nhánh khác bị từ chối trước lưu; cặp hợp lệ lưu đúng hai ID.
2. Candidate thật, `PlannedStartAt`, `DueAt`, turnover và `WorkdayAssignmentId`/support flag lưu nhất quán; không tạo cleaning trùng room turnover.
3. Một current và một next đã accept chặn việc thứ ba. Forecast vẫn xếp tuần tự phòng chờ nếu còn đủ thời gian, không báo quá tải chỉ vì next slot đã đầy.
4. Snapshot `PENDING_INSPECTION` không chiếm slot dọn; deadline cũ giữ nguyên.
5. Khác tầng bị loại; room khác chi nhánh bị chặn. Personal board chỉ hiện cặp tầng và nhân viên của actor; không mở board giám sát cho HK staff.
6. Role revoked, membership hết hiệu lực, tài khoản lao động inactive không xuất hiện trong SQL candidates.
7. Ca sau chưa bắt đầu không nhận việc; service phân ca chặn cùng nhân viên ở hai ca giao nhau.
8. Việc chưa xong quá hạn chặn nhận thêm, không dời deadline.
9. Hỗ trợ khác tầng chỉ khi room vượt forecast capacity và ngoài overlap; lưu đúng duty nguồn và support flag, không đổi cặp tầng của helper.
10. Trong overlap 60 phút có room quá tải vẫn không mở support khác tầng.
11. Snapshot SQL 04:20, current kết thúc 04:30, shift kết thúc 05:00: 30 phút bị loại cho nhân viên cũ; 20 phút vừa đủ tới 04:50 được giao và lưu đúng lịch. Nhân viên khác đủ thời gian vẫn là candidate.
12. Phân công lại kết thúc assignment cũ, giải phóng slot; hủy kết thúc assignment active và khôi phục candidate từ dữ liệu persist.

## Đồng thời

Hai worker mở **SQL connection/SPID khác nhau**, cùng tới barrier trước khi được release. Không chia sẻ outer transaction giữa worker; `Atomic` của service thực sự commit/reject. Không bắt/bỏ qua deadlock hoặc lỗi SQL để làm xanh test.

Lượt cuối:

- Hai supervisor cùng giao một room cho hai nhân viên: SPID 56 commit WorkId **733**; SPID 57 nhận `ROOM_NO_LONGER_NEEDS_CLEANING`. SQL xác nhận đúng một cleaning/assignment.
- Hai supervisor giao hai room cho cùng nhân viên đã có current: SPID 57 commit WorkId **732**; SPID 56 nhận `CLEANING_NEXT_SLOT_FULL`. SQL xác nhận đúng hai assignment active (current + next), next bắt đầu tại due của current và deadline current không đổi.

## Các lượt lỗi đã điều tra

- Build đầu đụng DLL đang được testhost khác giữ: MSB3027/MSB3021. Chuyển sang `--artifacts-path artifacts/dispatch-sql-build`; không dừng tiến trình của agent khác.
- Fixture đầu đặt `IsPrimary` cho EMPLOYMENT, bị `CK_memberships_primary` chặn. Đọc constraint thật và sửa fixture, không thay DB guard.
- Fixture dùng IHttpContextAccessor AsyncLocal không giữ context qua async login: `AUTHENTICATION_REQUIRED`. Sửa sang accessor riêng từng fixture theo pattern test hiện hữu.
- Một lượt smoke gặp SQL1205 tại seed `SaveShift` khi có suite khác đang sử dụng rollback clone. Giữ log trong `dispatch-sql-smoke2.trx`; không thêm retry hoặc nuốt exception. Các lượt kế tiếp và cuối đạt toàn bộ. Không kết luận từ lượt này rằng production có lỗi deadlock.
- xUnit2031 từ assert ban đầu đã sửa bằng overload predicate; build cuối không cảnh báo.

## Giới hạn

- Đây là direct-service SQL integration; không chứng minh middleware, HTTP serialization hoặc browser. Parent thực hiện phần HTTP/browser riêng.
- Test pending inspection và mốc current 04:00–04:30 dùng snapshot mới trong transaction để cô lập SQL dispatch. Không tuyên bố test này chạy toàn bộ photo/material completion workflow; V3 regression sở hữu luồng đó.
- Lượt `dotnet test HotelOps.slnx` có filter housekeeping dispatch. Bộ regression khác do agent riêng kiểm tra; báo cáo này không khẳng định toàn bộ test repository đã đạt.
- Không có lỗi sản phẩm tái hiện trong 14 bài SQL cuối. Không dùng kết quả này làm bằng chứng cho Production vì chỉ chạy trên hai clone được duyệt.

Unresolved questions: Không.
