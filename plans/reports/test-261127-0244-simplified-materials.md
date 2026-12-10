# Kiểm chứng SQL — xác nhận vật tư đơn giản

Status: DONE_WITH_CONCERNS

## Thay đổi
- `tests/HotelOps.Compact.Tests/TaskSupplyDatabaseTests.cs`: đóng WorkIntervals trước khi lưu PENDING_INSPECTION trong cùng transaction fixture, phù hợp invariant SQL và canonical CloseTime. Không bỏ trigger hoặc giảm assertion.
- `tests/HotelOps.Compact.Tests/LegacyCleaningShiftDatabaseTests.cs`: assertion hết ca dùng mã canonical CLEANING_ASSIGNEE_NOT_ON_SHIFT, đối chiếu WorkService.Cleaning.cs:85; vẫn bắt ApiException và kiểm đúng mã.
- Không sửa sản phẩm, schema, database chính hoặc git. Không start/stop API.

## Kết quả thực tế
- `node --check deployment/private/finalize-material-tests.cjs`: PASS (script có sẵn; không sửa JS).
- `dotnet build HotelOps.slnx -p:UseAppHost=false --no-restore`: PASS cuối cùng, 0 warnings, 0 errors.
- `dotnet test HotelOps.slnx -p:UseAppHost=false --no-build --filter FullyQualifiedName~TaskSupplyDatabaseTests`: PASS 1/1 trên SQL clone.
- Nhóm filter TaskSupplyDatabaseTests|LegacyCleaningShiftDatabaseTests|AutomaticShiftDatabaseTests|RoomSupplyAssessmentTests ban đầu: 6 PASS, 1 FAIL do mã lỗi kỳ vọng cũ.
- `dotnet test HotelOps.slnx -p:UseAppHost=false --no-build` mặc định: 222 PASS, 15 SKIP, 0 FAIL.
- Final: `dotnet test HotelOps.slnx -p:UseAppHost=false --no-build --logger "trx;LogFileName=simplified-full-sql-rebuilt.trx" --results-directory deployment/private/confirmation-test-results -- xUnit.ParallelizeTestCollections=false` với HOTELOPS_TASK_SUPPLY_TEST và HOTELOPS_AUTO_SHIFT_TEST trỏ clone: **227 PASS, 10 SKIP, 0 FAIL, tổng 237**. Bao gồm cả 7 test trong nhóm liên quan; không còn skip SQL của nhóm vật tư/ca/legacy.

## Môi trường và bằng chứng
- Clone duy nhất được mở: HotelOpsCompactWorkdayTestAuto20261126; fixture dùng transaction rollback, savepoint và kiểm số InventoryDocuments sau rollback.
- Backup được parent kiểm RESTORE VERIFYONLY trước đó; xác nhận file vẫn tồn tại 39,938,560 bytes: deployment/private/before-manual-removal-auto-20261127.bak.
- TRX riêng từng lần chạy tại deployment/private/confirmation-test-results; final authoritative: simplified-full-sql-rebuilt.trx.
- TaskSupplyDatabaseTests SHA256: BFEF62B799DC0E1A271436DBA479EB6CFA393A53A24EF56E786C450B4B8D019B.
- LegacyCleaningShiftDatabaseTests SHA256: 0F5ECCD3AB757FE469ECEC89264786930A41802B3E532CBD12DBB7C2ADD9C127.
- Tất cả process build/test do lượt này tạo đã exit; không process nền mới.

## Lỗi trung gian và giới hạn
- Lần cấu hình đầu PowerShell setter InitialCatalog thất bại; guard tên DB chặn ngay trước khi mở SQL connection. Đã dùng indexer Initial Catalog và Stop cho lần tiếp theo; không ghi database khác.
- Một lần build chạy chồng testhost bị MSB3026/MSB3027/MSB3021 (10 warning, 2 error); test chạy DLL cũ vẫn lỗi mã kỳ vọng. Đã chờ cả hai exit, rebuild rồi test tuần tự thành công. Không bỏ qua lỗi.
- 10 test SQL ngoài phạm vi vẫn SKIP vì cần fixture riêng; không tuyên bố toàn bộ integration đã được chạy.
- Không HTTP/browser trong lượt này. Không bổ sung kiểm thử cạnh tranh đồng thời hai connection; rollback test là rollback savepoint thực, không tiêm lỗi giữa writer. Chưa có chứng cứ mới cho toàn bộ T01–T18 qua HTTP.
- Handoff trước đó nêu T08 refill thiếu execution; lượt này không bật Note2511 fixture khác để tránh dùng sai clone.
### Bổ sung kiểm chứng cuối của controller

- Đã chạy SQL truy vấn giới hạn báo thiếu trước reservation và guard công việc mới phải xác nhận; legacy CONSUMED thiếu USE được hoàn thành chờ đối soát, ledger không đổi. Nhóm focused 7/7 Passed trước khi thêm fault injection.
- Full suite cuối trước fault injection: 239 Passed, 10 Skipped, 0 Failed; frontend19/19, APIhealthok.
- Thử dựng fixture legacy đã tiêu hao bằng sửa audit bị trigger `Audit history is append-only` chặn. Đã bỏ cách dựng fixture này; không vô hiệu trigger/sửa lịch sử để làm test qua. Không thay dữ liệu chính. Trường hợp lịch sử đã tiêu hao đủ được kiểm bằng pure evidence tests; chưa tái hiện riêng qua HTTP.
- T11 bổ sung Passed: DbCommandInterceptor ném lỗi ở INSERT audit SUPPLIES_CONFIRMED sau USE/balance; kiểm USE thực tồn tại trước rollback rồi rollback savepoint của transaction, balance/USE/audit/movements trở lại nguyên trạng. Focused TaskSupplyDatabaseTests 1/1 Passed. Không bỏ trigger hoặc fake tồn kho; không mô phỏng crash tiến trình.
