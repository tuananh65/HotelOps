# Kết quả sửa các vấn đề audit — 30/11/2026

Trạng thái: đã sửa và push lên `main` theo yêu cầu tiếp theo của người dùng ngày 30/11/2026, commit `1e11794491534560a65e0b6b3a16279cf78886de`. Đã tích hợp commit email `b194afdf` có sẵn trên remote. Không triển khai bản sửa lên runtime local trong lượt push này. Kết quả cuối và phạm vi: [báo cáo push](git-261130-1440-audit-fixes-main.md).

## Thay đổi và nguyên nhân

| Vấn đề | Nguyên nhân đã xác nhận | Bản sửa |
|---|---|---|
| Launcher không chấp nhận DB đang dùng | Tên DB Development mặc định cũ; đếm thêm bảng công cụ SSMS `dbo.sysdiagrams` vào 57 bảng nghiệp vụ | Sửa mặc định và loại riêng `sysdiagrams`, vẫn từ chối tên/schema sai, không tự migrate |
| `npm run lint` hỏng | Trỏ đến `playwright.config.ts` không tồn tại; nhiều file lệch định dạng Prettier | Lint/format kiểm tra `src tests`; chuẩn hóa định dạng, kiểm tra tương đương đầu ra để tránh thay đổi hành vi |
| Test lệch hợp đồng | Nhãn tiếng Anh/MSG kỹ thuật đã đổi; form ID thô thành dropdown, thao tác chuyển vào popup, thiếu fixture GET quyền/danh mục; entry production đã chuyển sang Compact | Cập nhật fixture và selector theo component/API hiện hành; giữ kiểm tra quyền, CSRF, version, hủy phản hồi cũ và không gửi lặp. Entry test riêng giữ host cũ; test đồ thị đảm bảo production vẫn Compact |
| Thông báo ca cũ không rõ | UI gộp các nguyên nhân từ chối thành một thông báo cần phân ca; lỗi mạng cũng không phân biệt | API trả thêm lý do chỉ đọc về ca/vật tư của chính nhân viên. UI giải thích ca cũ, ca khác chi nhánh, chờ hoàn trả, chờ xác minh hoặc ca không hợp lệ; không cấp quyền theo đồng hồ phía client |

Trong lúc tái hiện test, tìm thấy lỗi ứng dụng thật: `mutationFor()` dùng từ tiếng Việt làm khóa nội bộ (`createTầng`...), khiến `fields[kind]` không tồn tại. Đã khôi phục khóa `Floor/Area/Type/Room/Department`, giữ nhãn hiển thị và thêm test hồi quy.

## File chính

- `scripts/local/run-local.ps1`.
- `src/HotelOps.Api/Compact/Services/WorkdayService.CommandAccess.cs`.
- `frontend/src/compact/shift-command-guard.tsx`, `shift-access-notice.ts`.
- `frontend/src/hotel/operations.ts`, `frontend/package.json`.
- `tests/HotelOps.Compact.Tests/ShiftAccessNoticeDatabaseTests.cs`.
- Test frontend thuộc `frontend/tests/`, gồm thông báo ca, các hợp đồng API/UI hiện hành, `legacy-app-entry.tsx`, `production-entry.test.mjs`, `hotel-mutation-routing.test.mjs`.
- Tài liệu sở hữu: `docs/ui/compact-ux.md`, `docs/deployment/local-development-production.md`.

Danh sách đầy đủ các đường dẫn source/test/tài liệu liên quan, gồm thay đổi chỉ định dạng: `artifacts/fixes-261130/changed-files.json`. Tài liệu deployment đã có thay đổi trước tác vụ; các thay đổi đó được giữ lại.

Ngoài sửa hành vi trên, nhiều file frontend có diff chỉ do định dạng để đáp ứng lệnh lint hiện có. Lượt kiểm tra định dạng đã đối chiếu 822 file; 75 khác biệt đầu ra biên dịch đều tương đương sau chuẩn hóa chuỗi React liền nhau và khoảng trắng fallback CSS. Không coi kiểm tra này thay cho test chức năng.

## Bằng chứng hiện có

Các log nằm trong `artifacts/fixes-261130/`, dữ liệu kiểm thử trước sửa ở `artifacts/audit-261130/`.

| Kiểm tra | Kết quả | Bằng chứng |
|---|---|---|
| Backend build | Passed, 0 warning, 0 error | `backend-build.log` |
| Backend test mặc định | 308 passed, 31 skipped, 0 failed | `backend-tests.log` |
| SQL test thông báo ca trên clone cách ly | 1 passed, rollback cuối test | `shift-database-test.log` |
| Launcher đọc schema Dev/Prod | Cả hai có 58 bảng vật lý/57 bảng nghiệp vụ; tên sai bị từ chối | `launcher-results.json` |
| Health runtime hiện hữu | Development và Production đều running/healthy, 57 bảng nghiệp vụ | `runtime-status-final.log` |
| Frontend build sau sửa | Passed; hai cảnh báo annotation PURE từ SignalR hiện hữu | `frontend-build-final.log` |
| Frontend lint sau agent bàn giao | Passed | `frontend-lint-final.log` |
| 76 file audit ban đầu, sau format cuối | 2332 passed, 1 skipped, 0 failed | `audit-final.log` |
| Test thông báo ca/khóa mutation/entry production | 6 passed, gồm phản hồi cũ đến trễ không mở quyền | `compact-ci-check.log` |
| Lập lịch ca | 26 passed | `agent-plan.log` |
| Yêu cầu nội bộ | 35 passed | `agent-ir.log` |
| Shared host và workday router | 152 passed | `agent-host-final.log` |
| Phân công bảo trì | 2 passed | `maintenance-assignment-final.log` |

Kết quả các nhóm có thể trùng test; không cộng các dòng trên thành tổng test độc lập. Lượt tổng hợp 157 file frontend đã kết thúc: 3828 passed, 1 failed, 1 skipped trong `frontend-all-final.log`. Lỗi duy nhất là test đọc dropdown trước khi tải options xong; đã sửa bằng assertion chờ giá trị và kiểm tra lại toàn file đạt 14/14, không thay production hoặc bỏ kiểm tra Back/refresh/GET-only. Xem [bằng chứng sửa test](test-261130-1440-structure-back.md). Không chạy lại toàn bộ 157 file sau sửa.

Sau tích hợp main: backend build đạt 0 warning/0 error; backend test 325 passed/31 skipped/0 failed; frontend build và lint đạt; nhóm 13 file hồi quy frontend đạt 44/44, gồm cả toàn bộ structure-tree-browser. Log lần lượt: `merged-backend-build.log`, `merged-backend-tests.log`, `merged-frontend-build.log`, `merged-frontend-lint.log`, `merged-compact.log` trong thư mục bằng chứng nói trên.

## Rà soát và giới hạn

- Dùng AgentKit `ak-fix` và `ak-code-review`; `ak-agentkit` điều phối các sub-agent theo yêu cầu người dùng. Mỗi agent sở hữu file riêng.
- [Review độc lập](review-261130-1221-audit-fixes.md): chưa phát hiện finding chặn trong phạm vi production và mẫu test đã rà soát. Sau review đã bổ sung kiểm tra phản hồi quyền đến trễ.
- [Kiểm thử lập ca](test-261130-1221-shift-plan.md): đối chiếu dropdown, scope, preview, save và các trạng thái lỗi.
- [Kiểm thử yêu cầu nội bộ](test-261130-1221-internal-requests.md) và [shared host/workday](test-261130-1221-shared-host.md): đã đạt toàn bộ các file được giao.
- Browser contract tests dùng API fixture; SQL test riêng dùng clone có transaction. Không khẳng định các test fixture thay thế toàn bộ kiểm thử tích hợp môi trường thật.
- 31 backend test bỏ qua cần cấu hình SQL riêng; không coi là đã chạy. Test thông báo ca SQL được chạy riêng và có log thành công.
- Một test frontend còn skip từ trước: positive admission của AuthProvider trong `dev2-ui.test.mjs` dùng server rendering, không chạy được effect mount/revalidation của trình duyệt. Các test browser host có chạy riêng; không tính test SSR bị skip thành passed.
- Không ghi dữ liệu hoặc thay schema Development/Production trong lượt sửa này. Các runtime có sẵn được giữ nguyên; sửa C# cần build/publish và khởi động lại có chủ đích để xuất hiện trên API đang chạy.
- Health HTTPS Production ban đầu không đọc được trong sandbox do Schannel `SEC_E_NO_CREDENTIALS`. Kiểm tra chỉ đọc ngoài sandbox thành công; không thay chứng chỉ hoặc vô hiệu hóa kiểm tra TLS để xử lý.
- Giữ nguyên các thay đổi tài liệu/hướng dẫn và file chưa theo dõi đã có trước tác vụ.
