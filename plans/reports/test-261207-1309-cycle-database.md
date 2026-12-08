# Kiểm thử SQL chu kỳ housekeeping

Status: DONE. Hoàn thành 07/12/2026; build project kiểm thử Passed, SQL tests Passed **38/38**, không skip. Không sửa runtime, schema, dữ liệu Development hay Production; không commit/push.

## Phạm vi và môi trường

Chỉ truy cập `localhost/HotelOpsCompactCycleTest20261207` bằng Windows integrated authentication. Clone do parent chuẩn bị từ FinalDB và đã áp dụng patch chu kỳ. Fixture tạo chi nhánh/người dùng riêng, dùng transaction serializable và rollback. Không commit fixture. SQL guard yêu cầu đúng localhost, integrated authentication và tên clone được cho phép. Không reset hoặc thay đổi các clone cũ.

## Đã kiểm chứng

- **17 ca CycleDatabaseTests:** thay nguyên bộ thành đúng ba ca 00–09, 08–17, 16–01 hôm sau; replay cùng operation key trả cùng kết quả và chỉ có một audit; đổi payload cùng key bị chặn; snapshot cũ/bị thay rowversion bị chặn; bộ 59/61 phút hoặc 2/4 ca bị chặn, không thay dữ liệu.
- So sánh toàn bộ assignment snapshot, gồm rowversion, tại chi nhánh 413 trước/sau thay cấu hình: giữ nguyên **5 assignment HK, 3 WORKING và 2 CANCELLED**. Không đổi trạng thái, ngày làm, giờ bắt đầu/kết thúc hoặc FK lịch sử.
- Assignment còn trong giờ hoặc tương lai chặn retire; lỗi sức chứa ở ca thứ hai không lưu một phần cấu hình; nhân viên không có quyền cấu hình nhận 403.
- Nhân viên đã có D 16:00–D+1 01:00 bị loại khỏi candidates và bị Assign từ chối D+1 00:00–09:00; xác minh cả chiều đảo. SQL trigger trực tiếp chặn cả hai chiều với lỗi 51962.
- CANCELLED không chiếm lịch; có thể phân ca sáng hôm sau, nhưng phục hồi assignment đêm chồng lịch bị trigger từ chối.
- Ca 9 giờ qua năm mới yêu cầu acknowledgement, báo 540 phút so với ngưỡng 480 và ghi toàn bộ về WorkDate bắt đầu.
- Tại 00:30: assignment ngày trước được auto-start, có quyền thực thi, có candidate điều phối, nhận công việc và lưu provenance đúng assignment; tại 01:00 không còn quyền nhận công việc mới, attendance HK vẫn WORKING cho đến khi đóng rõ ràng.
- Mẫu ca hết giờ và inactive vẫn cho phép chủ assignment đóng attendance về ENDED.
- **12 ca HousekeepingDispatchDatabaseTests + 8 ca HousekeepingDispatchReviewTests + 1 ca HousekeepingRetiredTemplateRuntimeTests:** giữ các assertion về floor pair, phân quyền, tài khoản/quyền bị thu hồi, hàng đợi, dự báo, hỗ trợ tầng, giao ca, reassignment/cancel, deadline, provenance và tiếp tục công việc trên template đã retire.

## Tệp do lượt này sửa/tạo

- `tests/HotelOps.Compact.Tests/CycleDatabaseTests.cs` (mới).
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchFixture.cs`: seed đủ ba template chuẩn qua service; lấy template chuẩn thay vì tạo giờ tùy ý; hỗ trợ WorkDate cho fixture đêm và lấy hours token.
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchDatabaseTests.cs`: fixture ca đêm 00:20–00:50 thay ca 00–05 không hợp lệ; dùng ca chuẩn 08–17 và acknowledgement.
- `tests/HotelOps.Compact.Tests/HousekeepingDispatchReviewTests.cs`: dùng chu kỳ chuẩn, giữ kiểm tra 20/25 phút vừa thời gian nhưng 30 phút cần hỗ trợ bằng hàng đợi thực 07:55–08:25.
- Báo cáo này. Các file runtime/scheduling do worker khác sở hữu không bị sửa.

## Kết quả chạy thực tế

1. Lượt dispatch đầu: 20/21 pass. Lượt cycle + dispatch đầu: 34/35 pass. Một lỗi fixture dự báo đã được điều tra: sửa DueAt trực tiếp khiến duration thành 65 phút và bị production guard từ chối. Đã thay bằng công việc 30 phút thật và target 20 phút, giữ nguyên các assertion nghiệp vụ. Không nới guard hoặc bỏ assertion.
2. Lượt cuối: **38 passed, 0 failed, 0 skipped**, exit 0. Artifact `.artifacts/cycle-db-tests/results/cycle-dispatch-final.trx`.
3. `dotnet build tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --no-restore --artifacts-path .artifacts/cycle-db-tests --verbosity quiet`: **Passed, 0 warnings, 0 errors**.
4. `node --check deployment/render-migration.mjs`: Passed; không sửa JavaScript.
5. `git diff --check` các file sở hữu: Passed; Git chỉ nhắc LF sẽ chuyển CRLF khi thao tác tiếp.
6. SQL kiểm tra sau toàn bộ lượt cuối: 5 assignment HK/3 WORKING/2 CANCELLED; **0 chi nhánh fixture HD%**; 3 template legacy active ở chi nhánh 413 còn nguyên sau rollback.
7. SHA256 nguồn đã ghi `.artifacts/cycle-db-tests/source-fingerprints.json` trong lúc chạy và kiểm tra lại cuối lượt: không thay đổi. Không khởi động server nền; các test runner đã exit.

Lệnh test: đặt `HOTELOPS_CYCLE_TEST` và `HOTELOPS_DISPATCH_TEST` cùng connection string integrated-auth cho đúng clone trên, rồi chạy:

```powershell
dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --artifacts-path .artifacts/cycle-db-tests --filter 'FullyQualifiedName~CycleDatabaseTests|FullyQualifiedName~HousekeepingDispatchDatabaseTests|FullyQualifiedName~HousekeepingDispatchReviewTests|FullyQualifiedName~HousekeepingRetiredTemplateRuntimeTests' --logger 'trx;LogFileName=cycle-dispatch-final.trx' --results-directory .artifacts/cycle-db-tests/results --verbosity quiet
```

## Giới hạn

Kiểm tra production service + actor/session/access + EF + SQL thật; **không chạy HTTP transport/controller qua mạng**. Transaction ngoài của fixture rollback toàn bộ; không chứng minh commit lâu dài sau restart. Không chạy concurrency stress/dispatch concurrency suite. Parent sở hữu build/test toàn solution và xác minh HTTP/UI cuối cùng. Không thấy lỗi runtime còn tồn tại trong phạm vi 38 ca đã chạy. Không có câu hỏi nghiệp vụ chưa chốt.
