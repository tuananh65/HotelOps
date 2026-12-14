# Hoàn thành dọn phòng chỉ cần ảnh

Theo yêu cầu cuối ngày 14/12/2026, bỏ điều kiện xác nhận vật tư trước khi gửi hoàn thành CLEANING. Chi tiết CLEANING/REWORK không hiển thị phần vật tư thực tế sử dụng và yêu cầu vật tư. Nhân viên dùng luồng Yêu cầu nội bộ hiện có khi cần vật tư. Không tự tạo phiếu, xác nhận sử dụng hay trừ tồn kho. Bảo trì giữ nguyên.

## Các file của thay đổi

- `src/HotelOps.Api/Compact/Services/WorkService.cs`: bỏ gọi ValidateForCompletion tại thao tác complete của CLEANING.
- `frontend/src/compact/work.tsx`: chỉ hiển thị WorkMaterialUse cho MAINTENANCE.
- `tests/HotelOps.Compact.Tests/CleaningPhotoCompletionTests.cs`: 4 regression SQL về ảnh, vật tư, phiên bản và retry.
- `docs/ui/compact-ux.md`: ghi quyết định mới của người dùng.
- `plans/261214-1447-cleaning-photo-completion/plan.md`: phạm vi và bằng chứng.

## Kiểm chứng

- Backend build Passed: 0 warning, 0 error.
- Solution tests Passed: 439 passed, 148 skipped do cần môi trường riêng.
- SQL chuyên biệt Passed: 4/4, không skip, trên HotelOpsCompactCycleTest20261207; fixture transaction rollback. Test hoàn thành chỉ ảnh kiểm tra không có phiếu, ledger vật tư hoặc audit tự xác nhận sử dụng.
- Frontend build Passed; 2 cảnh báo PURE annotation từ thư viện @microsoft/signalr.
- Form ảnh và vật tư: 14/14 passed.
- Bộ regression Compact CI: 58/58 passed.
- Browser: desktop 1440x1000 và mobile 390x844 passed, dùng Work/Auth/form thật với API intercepted. Không hiện phần vật tư, không gửi request vật tư; thiếu ảnh khóa xác nhận; ảnh và ghi chú được gửi, giữ version; chuyển chờ kiểm tra. Không pageerror. Ảnh đã xem, không thấy tràn ngang/che nút.
- Review độc lập: không có blocker. Luồng Yêu cầu nội bộ cho HK_STAFF và điều kiện tiếp tục sau ca vẫn giữ nguyên.
- Runtime local được khởi động lại với binary đã sửa: API 5081 health ok, schema 3.0.0, 57 bảng; web 5173 HTTP 200.

## Giới hạn và sự cố đã xử lý

Development tại máy này không có công việc 729. Không hoàn thành công việc thật của người dùng; SQL service integration và browser intercepted được kiểm tra riêng, không gọi là end-to-end với database thật. Người dùng xác nhận chưa ghi nhận vật tư; trước sửa đã tái hiện chính mã MATERIAL_CONSUMPTION_REQUIRED sau upload thành công.

Build ban đầu bị API cũ giữ khóa DLL; đã dừng đúng PID/start-time và build lại thành công. PowerShell chặn npm.ps1 nên dùng npm.cmd. Test frontend ban đầu bị từ chối ghi cache; chạy lại ngoài sandbox đạt. Launcher không tái sử dụng web cũ nên đã dừng và khởi động lại đúng các tiến trình có metadata. Backup lần đầu thiếu dấu phân cách đường dẫn thất bại; lần đúng đường dẫn đã COPY_ONLY CHECKSUM và RESTORE VERIFYONLY thành công trước mọi SQL test.

Backup: `C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/HotelOpsCompactCycleTest20261207_before_completion_20261214_1455.bak`.

Bằng chứng local: `artifacts/cleaning-photo-completion/cleaning-photo-completion.trx`, `solution.trx`, `browser/results.json` và ảnh trong `browser/`.

Không sửa schema, không commit/push. Giữ nguyên các thay đổi có sẵn ở kế hoạch/báo cáo vietnamese-text-validation.
