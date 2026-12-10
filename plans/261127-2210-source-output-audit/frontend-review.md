# Frontend audit — bằng chứng và giới hạn

Status: DONE_WITH_CONCERNS. Đây là lượt rà soát có giới hạn, **không phải chứng nhận toàn bộ frontend đã được đọc**. Chỉ tạo ba artifact audit được giao; không sửa source, DB, docs gốc, Git hoặc chạy luồng ghi dữ liệu thật.

## Phạm vi thực tế

Ledger `frontend-coverage.csv` kiểm kê 820 file nguồn/test/config: 27 file đọc toàn bộ, 11 file đọc một phần, 782 file chưa đọc ngữ nghĩa. Import closure regex từ `frontend/src/main.tsx` tìm 130 file; chỉ là chỉ báo reachability, không phải semantic review, và không tính type/style thành màn hình. Những lần tool trả output bị cắt được đánh dấu partial. UTF-8 được dùng khi đọc; ba chuỗi `S? l??ng...` tại api.ts tồn tại thật, khác lỗi giải mã PowerShell ở lần đọc đầu.

Đã đọc AGENTS, plan audit, yêu cầu đính kèm (phần yêu cầu đầy đủ xuất hiện ở cuối kết quả), Compact UX phần đầu và phần cuối; các đoạn lịch sử ở giữa UX chưa được rà soát đầy đủ. Đã đọc docs/sds/frontend.md, testing.md; interfaces.md, workday-and-insights.md, maintenance-and-assets.md đọc có đoạn output cắt. Report 3/4/5 chỉ đối chiếu các đoạn dẫn dưới đây, chưa đọc toàn tài liệu, chưa xem ảnh diagram/binary. Không khẳng định mọi output đã được kiểm tra.

## Kiến trúc và luồng được xác nhận

- `frontend/index.html:1` → `src/main.tsx:3` → `compact/app.tsx`: React 19, hash navigation và lazy/Suspense; không dùng React Router trong shell chính. `app.tsx:443` extraPages/active kiểm quyền route; `main` được key theo branch/route để remount workspace. Menus theo role là presentation, backend vẫn là authority.
- `compact/auth.tsx:204` can kiểm grants theo branch/dataScope; token nằm memory + sessionStorage trong `api.ts:10`. API chính `/api/v2`; FormData giữ multipart boundary, JSON mới set Content-Type. 401 ngoài login xóa session/phát expired; AbortError giữ nguyên. `downloadEvidence` có đường fetch riêng và không dùng toàn bộ xử lý expired của api helper.
- `ui.tsx:5` useQuery abort request cũ, không hiển thị data của path cũ khi đổi path; State đặt inert khi reload. `use-paged-rows.ts` đọc đủ trang trước lọc/sắp xếp phía client.
- `cleaning-completion-report.tsx:30` khóa submit qua ref, kiểm PNG/JPEG 0..10MB, upload trước rồi submit attachmentIds + rowVersion. Retry cùng form giữ operationKey và ID đã upload. Lịch sử bind ảnh theo snapshot event; chưa thử storage/API thực.
- `maintenance-result-report.tsx:7` hai kết quả repair, thành công không lý do; không sửa được cần lý do và tài sản có thể thay. `asset-replacement.tsx:15` sử dụng capability từ server, approval không tự install; điều hướng tới Assets. `asset-tree.tsx` đưa cả phòng/tầng trống vào cây khi không lọc.
- `requests.tsx` hợp nhất request thường, vật tư và projection các domain; `use-domain-requests.ts` chỉ projection, mutation vẫn ở luồng sở hữu. Cấp giữa ca phải đủ; partial lịch sử có giải thích. `request-recipient-fields.tsx` hiển thị tuyến nhận/role/department/nội dung bắt buộc. Chưa kiểm đầy đủ CreateRequest, receive và stock document forms.
- `stock.tsx:22` kiểm role/quyền để sửa tối thiểu và mở kho khác; `cross-branch-stock.tsx:7` chỉ xem/đề nghị chuyển. Tồn cơ sở và có thể cấp hiển thị khác nhau với lý do cách ly/chưa phân loại/chưa đối soát. Không thấy thao tác sửa kho khác trong component này.
- `notification-realtime.tsx` SignalR LongPolling, reconnect + polling unread 30s, stop/cleanup; không hứa exactly-once.
- `report-csv.ts` BOM UTF-8, escape quote, phòng formula injection cho chuỗi, giữ số âm. Owner ghi rõ Xuất trang CSV; không kết luận đó là thiếu export toàn bộ.

## Lỗi source/test xác nhận bằng đọc code

| ID | Module | Output/File và vị trí | Nội dung hiện tại / thực tế | Evidence / symbol | Classification | Severity | Đề xuất |
|---|---|---|---|---|---|---|---|
| FE-S01 | Error UI | frontend/src/compact/api.ts:104-106 | Ba thông báo ROOM_ISSUE_EXCEEDS_ASSESSED_MISSING, REMEDIATION_EXCEEDS_ASSESSED_MISSING, REMEDIATION_EXCEEDS_REPORTED_MISSING chứa dấu ? thay ký tự tiếng Việt; message trả nguyên chuỗi khi backend phát mã này. | errors; message, đọc UTF-8 trực tiếp | INCORRECT | Low | Khôi phục nội dung Unicode; thêm assert thông báo cho ba mã. Không sửa mã lỗi backend. |
| FE-S02 | Reports | frontend/src/compact/insights.tsx:106 | Ngày kết thúc gửi T23:59:59Z, bỏ record tại 23:59:59.001..999. Backend Report so sánh CreatedAt <= end; operations-events dùng localDates có đường riêng, không thuộc kết luận này. | Insights.path; src/HotelOps.Api/Compact/Services/InsightService.cs:80-89,110,134 | INCORRECT | Medium | Chốt hợp đồng ngày và dùng khoảng nửa mở tới đầu ngày kế tiếp; test bản ghi có phần giây. Cùng UI đang gửi ngày UTC cho report thường, nhưng operations-events chuyển timezone chi nhánh; cần làm rõ semantics ngày hiển thị, không tự đổi requirement. |
| FE-S03 | Test configuration | frontend/package.json:11 | lint gọi prettier --check src tests playwright.config.ts nhưng frontend không có playwright.config.ts; chỉ có bốn cấu hình đặt tên riêng. | package scripts; inventory filesystem, vite/config đọc trực tiếp | INCORRECT | Medium | Trỏ lint tới các config tồn tại hoặc glob chính xác. Chưa chạy toàn lint, không biến bằng chứng thiếu path thành kết quả lint execution. |
| FE-S04 | Browser regression | frontend/tests/room-status.spec.ts:16-17,44-58 | Test bundle src/main.tsx hiện là compact/auth, nhưng setup trả 503 cho API chưa mock và mock route /api/branches/... của app trước; không set compact session trong đoạn setup đã đọc. Cấu hình FE03 chọn đúng file test này. Đây không phải bằng chứng kiểm room board active thành công. | beforeAll/beforeEach; frontend/playwright.fe03.config.ts:4; src/main.tsx:3 | OUTDATED | Medium | Port harness sang Compact v2 với session/auth/me và route hash, hoặc gắn entry legacy riêng và ghi rõ legacy. Chưa chạy browser suite này nên chưa ghi số test fail. |

Quan sát chưa nâng thành lỗi confirmed: logout tại auth.tsx:69-73 chỉ xóa token/profile sau khi POST thành công; nếu mất mạng, UI giữ session và hiện lỗi. Cần quyết định policy local sign-out khi server chưa xác nhận revoke; không mặc định đây là bypass. ShiftCommandGuard thao tác DOM theo text/button disabled; cần runtime test pending/ca chuyển trạng thái trước khi kết luận race. Không có bằng chứng mới để gắn Critical.

## Sai lệch output và khoảng trống hai chiều

| ID | Module | Output/File và vị trí | Nội dung output | Source thực tế / evidence | Classification | Severity | Đề xuất |
|---|---|---|---|---|---|---|---|
| FE-D01 | Workday | input-Report-4_Software Design Specification.docx.md:1623-1627, mục 6.3/Figure 67 | Caption chỉ start thủ công POST /api/v2/workday/assignments/{id}/start. | docs/ui/compact-ux.md:3-7 quyết định bỏ start; frontend/src/compact/workday.tsx và diff 3566a5ad..HEAD bỏ thao tác start, docs/srs/workday-and-insights.md mục FR-WD-003 ghi automatic start. | OUTDATED | High | Thay caption/sequence bằng automatic sync và giữ start cũ ở lịch sử nếu cần. Ảnh Figure 67 chưa xem nên chỉ kết luận caption, không khẳng định đã audit nội dung ảnh. |
| FE-D02 | Stock interface | docs/srs/interfaces.md:36 | S22 liên kết FR-ADV-001 và mô tả tư vấn tại stock. | compact/stock.tsx đọc toàn file không có advisory; diff 3566a5ad..HEAD xóa compact/advisory-panel.tsx, bỏ tích hợp ở stock/rooms/insights. | OUTDATED | Medium | Bỏ tuyến tư vấn khỏi màn S22 hoặc phân biệt API tồn tại với UI đã bỏ. Không suy backend advisory đã bị xóa từ việc bỏ UI. |
| FE-D03 | Actor/test coverage | input-Report-5.0_Test_Documentation_Completed.docx.md:235-252 | Minimum Test Account có ms1/ms2 Maintenance Supervisor thực hiện repair, không có tài khoản Maintenance Staff trong bảng. | compact/app.tsx:102-103, maintenanceStaff branch có workspace riêng; maintenance-result-report và kết quả ảnh là luồng cần được kiểm theo actor. | MISSING | Medium | Bổ sung actor MAINTENANCE_STAFF trong dữ liệu test và positive/negative case staff vs supervisor; không kết luận toàn bộ Report5 hoặc test suite thiếu staff vì chỉ đọc bảng này. |
| FE-D04 | Requirement consistency | docs/ui/compact-ux.md:17 so với phần Kho và cấu hình yêu cầu nội bộ cuối cùng | Đoạn đầu nói thủ kho có thể cấp một phần, đoạn cuối nói cấp đủ hoặc từ chối. | requests.tsx:71-77 kiểm insufficientRefill; form dùng requestedQuantity cho refillIssue, lịch sử partial riêng. internal-settings.tsx Luồng chuyên biệt cũng ghi cấp đủ hoặc từ chối. | INCONSISTENT | Medium | Gắn rõ đoạn partial là lịch sử bị thay thế, trỏ tới quyết định mới; không sửa source về partial dựa đoạn cũ. |

MATCHED đáng giữ: docs/sds/frontend.md 7.1-7.4 về hash/router, sessionStorage, LongPolling; docs/srs/interfaces.md S14/S17 ảnh completion; docs/srs/workday-and-insights.md FR-INS-003 CSV client; Report4:295/308 mô tả frontend Compact v2. Không gọi những tài liệu hiện đã cập nhật là outdated chỉ vì Report4 có mục khác cũ.

## Diff được kiểm

`git -c safe.directory=F:/Hotelops2 diff --stat 3566a5ad..HEAD -- frontend`: 66 file, +1426/-497. Các nhóm mới/thay đổi có source spot-check: cleaning-completion-report +109, maintenance-result-report +18; bỏ advisory-panel và room-supply-assessment; app/workday bỏ manual shift start; requests/internal-settings mở sender department/required description; asset tree thêm phòng/tầng không tài sản; cross-branch-stock; các test ảnh/room-object/request-config. Đây là stat và đối chiếu source, chưa review từng hunk của toàn 66 file. Các file không đổi vẫn trong ledger, không bị loại khỏi phạm vi inventory.

## Verification

- Thực chạy `node --check frontend/tests/compact-report-csv.test.mjs`: Passed.
- Thực chạy `node --test frontend/tests/compact-report-csv.test.mjs`: 2 passed, 0 failed, 0 skipped; chỉ pure CSV.
- Log chung đã có `frontend-compact-tests.log` cuối file: 24 passed, 0 failed, 0 skipped; không phải lượt chạy của delegate này và không bao phủ mọi *.test.mjs. Controller cần xác nhận command/revision của log.
- Build: Not Run trong delegate; controller đã có frontend-build.log, cần dùng kết quả đó. Browser/API/database: Not Run. Không mở server hoặc tạo process nền. Không ghi DB và không chạy test live có mutation.
- Không thay source nên không phát sinh C# build requirement. Không tuyên bố full tests passed. Hai lần script tạo ledger lỗi Python trước khi tạo file; lần thứ ba tạo CSV thành công, không ảnh hưởng source.

## Phần còn lại bắt buộc nếu muốn tuyên bố audit đầy đủ

782 file ledger NOT_SEMANTICALLY_REVIEWED, 11 file partial. Đặc biệt work.tsx, room-issues.tsx, inventory-documents/form, supply, admin/role/account, templates, toàn CSS và phần lớn test/config cần đọc sâu; chưa chạy negative role/API thật, upload size/dimensions/storage thật, concurrency/expiry, partial receipt/stocktake/transfer. Main closure chỉ cho biết reachable; code ngoài closure có thể được test/harness import, **không được gọi dead code chắc chắn**. Legacy authStore đã đọc để phân biệt cơ chế cũ; không chuyển finding của legacy thành lỗi production Compact.

Không có câu hỏi nghiệp vụ buộc dừng read-only audit. Cần người tổng hợp tiếp tục các vùng chưa đọc và kiểm ảnh diagram/binary trước khi đóng scope toàn repository.
