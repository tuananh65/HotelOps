# Kiểm thử SQL maintenance — 27/11/2026 14:16

Status: DONE_WITH_CONCERNS

## Kết quả

- Tạo `tests/HotelOps.Compact.Tests/MaintenanceExecutionDatabaseTests.cs`, 2 kiểm thử service thực trên SQL Server clone `HotelOpsCompactWorkdayTestNormSql20261127`, Windows authentication, khóa ứng dụng và transaction rollback. Không sửa production/schema/runtime/Git.
- Backup trước lần ghi đầu bằng script repository: COPY_ONLY,CHECKSUM và RESTORE VERIFYONLY WITH CHECKSUM đều đạt. Metadata: `artifacts/workday/backup-HotelOpsCompactWorkdayTestNormSql20261127.json`, verified UTC 2026-11-27T07:26:19.6841643Z. Không restore/ghi cơ sở dữ liệu vận hành.
- SQL focused: **2 Passed / 0 Failed / 0 Skipped**, `.artifacts/maintenance-sql-1416/results/attempt5.trx`.
- `dotnet build HotelOps.slnx --artifacts-path .artifacts/maintenance-sql-1416 --no-restore`: **Passed, 0 warnings, 0 errors**.
- `dotnet test HotelOps.slnx --artifacts-path .artifacts/maintenance-sql-1416 --no-build`: **306 Passed / 28 Skipped / 0 Failed**, `.artifacts/maintenance-sql-1416/results/solution.trx`. SQL tests opt-in bị skip trong lượt toàn solution; 2 bài mới đã chạy riêng với kết nối clone phía trên.
- `node --check frontend/tests/maintenance-photo-report.test.mjs`: Passed; chỉ kiểm cú pháp file frontend có sẵn, không sửa file đó.
- SHA256 file kiểm thử tại bàn giao: `67417004B95DD9512F643713203591E73C2A2560E5C30B5BF33409D134624845`.

## Bao phủ thực tế

1. Nhân viên PLANNED/chưa vào ca không nằm trong Candidates; API service assign từ chối MAINTENANCE_ASSIGNEE_NOT_ON_SHIFT.
2. Đang WORKING được phân công. Đề nghị bàn giao trước nhận thành công; pending chặn accept và start; giám sát nhận bàn giao kết thúc assignment và giữ PENDING để phân công lại.
3. Theo source tích hợp mới nhất, accept không cần lý do và tự bắt đầu: IN_PROGRESS, ActualStartAt, đúng một interval đang mở, một START và ACCEPT; replay không nhân đôi. Đã nhận không thể bàn giao. Nhận thêm việc khi đang có interval mở bị chặn, không tạo assignment acceptance/event/interval nửa chừng.
4. Candidates trả người rảnh trước người bận bằng SQL thật.
5. Cả complete và unrepairable từ chối thiếu ảnh, attachment không tồn tại và file trên đĩa bị sửa. Upload PNG thực qua EvidenceService, audit binding và kiểm tra SHA256/decoder thực; sau khôi phục ảnh hợp lệ cả hai kết quả đạt.
6. Success COMPLETED/PASS trực tiếp, không cần ghi chú trong source tích hợp cuối, không tạo REPLACEMENT_CONFIRMED, kết thúc assignment/interval. Failure thiếu lý do bị từ chối; có lý do trả COMPLETED/FAIL. Replay cả hai không lỗi.
7. Failure được lead propose thành REPLACEMENT_CONFIRMED; xuất hiện trong ReplacementQueue OM với canDecide; OM approve tạo liên kết follow-up SOURCE.
8. DocumentService.StaffIssues thực thi Concat/count/pagination SQL thành công, có items và total>0; tìm kiếm chuỗi không tồn tại trả total=0.
9. Transaction rollback được kiểm tra bằng số lượng WorkItems trước/sau. Ảnh tạm xóa trong finally. Không còn tiến trình nền do agent tạo.

## Lỗi fixture đã khắc phục và giới hạn

- Các lượt đầu thất bại do HttpContextAccessor AsyncLocal không giữ actor giữa lời gọi fixture, PNG mẫu không decode, wrapper upload Fields và expectation mã reason chưa đúng. Đã sửa fixture theo hợp đồng source, không thay production hoặc bỏ assertion để làm xanh. attempt2–attempt5 giữ TRX riêng; lần đầu lưu tại `tests/HotelOps.Compact.Tests/TestResults/maintenance-sql.trx`.
- Parent cập nhật workflow accept tự bắt đầu và success không cần note/checklist trong khi chạy; lượt cuối dùng source tích hợp đó. Không chứng nhận source thay đổi sau lần build/test cuối.
- Chưa gọi HTTP thật/browser; chưa kiểm thử riêng ảnh khác assignment/START, cross-branch, JPEG, thời điểm sát biên ca, quyền INVENTORY_VIEW bị từ chối, đối soát chính xác total với ledger độc lập, hoặc toàn bộ nhận/lắp thiết bị thay thế. Các nội dung này không được coi là đã nghiệm thu bởi hai bài trên.
- Các SQL integration tests khác trong suite không được chạy bởi lượt này. Không có thay đổi operational database; clone vẫn có thể tăng identity counters theo cơ chế SQL rollback.

Unresolved questions: Không có câu hỏi cản trở phạm vi được giao.
