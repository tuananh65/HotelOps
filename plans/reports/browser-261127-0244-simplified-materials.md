# Kiểm chứng HTTP/browser — vật tư tối giản

Status: DONE_WITH_CONCERNS

Đã chạy thực tế ngày 27/11/2026, khoảng 02:45–02:54 UTC+7. Không sửa mã sản phẩm, không thay đổi DB chính, không push/deploy.

## Môi trường và phạm vi

- API build riêng: `dotnet build src/HotelOps.Api/HotelOps.Api.csproj -o deployment/private/simplified-api-build --no-restore -p:UseAppHost=false`: Passed, 0 warnings/errors.
- Backup COPY_ONLY DB `HotelOpsCompactWorkdayTestLocalDev_20261126` vào `deployment/private/before-simplified-materials-20261127.bak`, restore thành **HotelOpsCompactWorkdayTestMaterials20261127** trước mọi fixture mutation.
- Fixture chỉ thêm ca và session; revoke các session được copy, giữ hai token mới trong file private. Không ghi token ra output.
- Snapshot có ca 69 WORKING nhưng không allocation. Sau khi kiểm chứng guard thiếu allocation, fixture kết thúc riêng ca 69 trên clone, cho ca PLANNED 72 tự bắt đầu và nhận kit qua canonical API. Không tạo giả inventory/balance/ledger.
- API đang chạy theo yêu cầu bàn giao parent: **PID 8116, port 5082**, binary `deployment/private/simplified-api-build/HotelOps.Api.dll`; DB clone nói trên, evidence `deployment/private/simplified-test-evidence`, `Compact:WorkerEnabled=false`, `Compact:AutoEndShiftsEnabled=false`, Development. PID file: `deployment/private/simplified-api.pid`. Parent cần dừng PID này khi xong. Các PID thử nghiệm trước đã dừng.
- API phụ trợ frontend port 5173 có sẵn được reuse; browser Edge headless, route forward toàn bộ request sang HTTP API thật 5082, không mock response.

## Kết quả thực tế

| Test | Kết quả và bằng chứng |
|---|---|
| T01 | PASS: task 692, usable=standard=2 cho 6 loại; confirmed nhưng ledger/warehouse/documents không đổi; ảnh và complete thành công. |
| T02 | PASS: task 690, standard=2 usable=1; đúng 6 USE mỗi dòng 1; warehouse stock/documents không bị trừ lần hai. |
| T03 | NOT RUN: chưa có ca tiêu hao toàn định mức qua HTTP. |
| T04/T05/T06 | PASS: -1/null/3 bị từ chối đúng validation; 0.5 cũng bị INTEGER_QUANTITY_REQUIRED. Ledger/warehouse không đổi. |
| T07 | PARTIAL: missing allocation bị STAFF_SUPPLY_ALLOCATION_REQUIRED, không đổi ledger. Chưa dựng ca allocation tồn tại nhưng thiếu hàng; chưa xác nhận refill guidance bằng browser. |
| T08 | NOT RUN: chưa thực hiện toàn bộ yêu cầu/duyệt/fulfill refill. |
| T09/T10 | PASS HTTP: 2 request cùng operationKey cùng lúc trả 200, request khác key cùng lúc trả 409; chỉ 6 USE và một SUPPLIES_CONFIRMED. Retry trả 200, không đổi snapshot. Chưa bấm double-click browser. |
| T11 | NOT RUN: không fault-inject transaction; chỉ kiểm chứng validation failures không mutation. |
| T12 | PASS: complete không ảnh bị CLEANING_PHOTO_REQUIRED. |
| T13/T14 | PASS: upload ảnh thật, complete 690 -> PENDING_INSPECTION; không phát sinh USE hay xuất kho thêm. |
| T15 | PASS: ca 72/allocation 9 nhận thật 10 mỗi loại, zero-use; end HTTP 200, CLOSED, đúng 6 balances returned=10 used=0 reserved=0. |
| T16 | PASS: rework 694 accept/start/upload/complete không thêm USE; lịch sử phiếu 690 giữ confirmed/readOnly. |
| T17 | PARTIAL: 690 là legacy IN_PROGRESS có RESERVED; xác nhận chuyển đúng sang thực dùng=1 và giải phóng phần giữ thừa. Chưa kiểm chứng legacy đã CONSUMED trước bản sửa. |
| T18 | PASS: supervisor đọc ảnh 690, ghi FAIL -> REWORK_REQUIRED; sau rework ghi PASS trên parent 690 và PASS 692 đều HTTP 200. Ba work 690/692/694 cuối cùng COMPLETED. |

Browser PASS: bảng chính xác 5 cột, 6 input chỉ cho usable, ban đầu toàn trống; nhập 1 không mutation; reload sau confirmed không còn input (read-only). Screenshots `deployment/private/simplified-results/draft.png`, `locked.png`. Chưa kiểm chứng mobile, preview/replace/remove ảnh trong đợt này (ảnh upload qua API).

Final SQL assertions PASS qua `deployment/private/simplified-final-verify.mjs`: ba work COMPLETED; chỉ 6 USE thuộc 690, quantity=1; 690/692 mỗi task đúng một audit xác nhận; allocation 9 CLOSED và 6 balances trả đúng 10. Artifact `deployment/private/simplified-results/final-state.json`.

## Harness, lỗi trong quá trình và giới hạn

- Thêm `frontend/tests/compact-simplified-material-live.mjs` (harness đơn lượt cho clone có 690 chưa xác nhận). `node --check` PASS. Các scripts fixture/probe/follow-up và raw artifacts nằm trong deployment/private.
- Harness chính đã chạy và ghi PASS đến T18 FAIL inspection; dừng ở create rework vì task 692 chưa accept. Follow-up đã accept 692 rồi tạo/start/complete rework thành công. Không ghi nhận harness toàn bộ PASS; raw failure giữ nguyên trong results.json.
- Lần selector đầu dùng tên component cũ, sửa thành `.room-material-verification`, chạy lại browser đạt các assertions nêu trên.
- Lần inspection gửi lên REWORK 694 bị CLEANING_PARENT_REQUIRED; đọc canonical route và gửi parent CLEANING 690, PASS. Không phải regression sản phẩm.
- SQL fixture update đầu thiếu QUOTED_IDENTIFIER bị từ chối; chạy lại sqlcmd -I thành công; không tác động inventory trực tiếp.
- Build solution/test suite do parent phụ trách; agent chỉ báo build API và những test thực tế ở đây.
- Không phát hiện lỗi sản phẩm trong phạm vi đã chạy. Chưa đủ bằng chứng để tuyên bố toàn bộ T01–T18 PASS.

Unresolved: T03/T07-short-stock/T08/T11/T17-already-consumed, browser double-click/photo-preview/mobile chưa chạy trong đợt này.
