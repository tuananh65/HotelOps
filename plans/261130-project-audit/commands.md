# Lệnh tái hiện và phạm vi chạy

Các lệnh dưới đây đã chạy trong đợt audit. Không chạy script thao tác ghi vào Development/Production.

- `dotnet build HotelOps.slnx -c Release --no-restore`
- `dotnet test HotelOps.slnx -c Release --no-build --no-restore --logger "trx;LogFileName=audit.trx" --results-directory artifacts/audit-261130/backend`
- `npm --prefix frontend run build`
- `npm --prefix frontend run test:compact:ci`
- `npm --prefix frontend run lint`
- `node --test deployment/tests/*.test.mjs`
- Tại frontend: `node --test --test-concurrency=1 --test-timeout=90000 tests/*.test.mjs` — đã dừng vì timeout lặp của selector legacy; không hoàn tất.
- Tại frontend: `node --test --test-concurrency=1 <76 file trong pure-suite-files.txt>` — bộ này chạy xong, có 201 lỗi; một số file gọi helper browser gián tiếp.
- Browser fixture scripts: `location-create-form.mjs`, `storekeeper-document-ux.mjs`, `stock-verification-popup.mjs`, `maintenance-room-issue-status.mjs`; script `compact-ux-role-integration.mjs` dùng `UX_BASE=http://127.0.0.1:5082`.
- `node scripts/local/verify-local-runtime.mjs` — kiểm tra ẩn danh Dev/Prod.

Probe audit ở artifacts/audit-261130 được viết riêng cho lượt này; không phải bộ regression đã đưa vào repo. Muốn chạy lại cần chuẩn bị clone mới bằng script backup có guard, tạo fixture/tokens chỉ trên clone, kiểm tra port và tắt email. Không đưa các tệp private hoặc ảnh chứa dữ liệu nội bộ lên remote.
