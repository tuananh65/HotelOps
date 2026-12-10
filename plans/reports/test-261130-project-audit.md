# Báo cáo kiểm tra HotelOps — 30/11/2026

## Kết luận

Ứng dụng Compact đang build được và các luồng đã kiểm chứng trên database cô lập hoạt động: đăng nhập theo 9 vai trò, phân ca cho các vai trò đủ điều kiện, đặt/hủy/nhận/trả phòng, nhập kho–ghi sổ–xác minh lô, tự lưu phiếu, chọn nhiều vật tư và kiểm tra phạm vi chi nhánh. Development và Production local đều vượt qua kiểm tra truy cập ẩn danh/HTTPS.

**Chưa đủ cơ sở kết luận toàn bộ dự án sạch lỗi hoặc sẵn sàng phát hành.** Bộ frontend mở rộng có **201 test lỗi**, nhiều test cũ chưa cập nhật theo tiếng Việt/hợp đồng mới; 29 test backend phụ thuộc fixture lịch sử vẫn chưa chạy. Chưa kiểm chứng xuyên suốt mọi nhánh của dọn phòng, nghiệm thu bảo trì, điều chuyển liên chi nhánh, email và triển khai AWS.

Đây là đợt audit và đề xuất. Không sửa mã sản phẩm, không commit/push/deploy; dữ liệu nghiệp vụ thử nghiệm chỉ nằm trong hai database clone.

## Môi trường và độ mới của bằng chứng

- Workspace: `F:\Hotelops2`, nhánh `main`, commit `ed06d06d`.
- .NET 10, Node.js **26.13.0**, Edge headless/Playwright đã cài trong dự án. CI hiện cấu hình Node **22**; chưa chạy đối chiếu lỗi frontend trên Node 22.
- Development: `http://127.0.0.1:5173`, API `5081`, DB `HotelOpsCompactWorkdayTestLocalDev_20261126`.
- Production local: `https://localhost:5080`, DB `HotelOpsCompactDB`.
- Audit API: `http://127.0.0.1:5082`, DB `HotelOpsCompactWorkdayTestAudit20261130`; tắt worker nền, email và AI. Đồng bộ ca trước API xác thực vẫn chạy theo mã ứng dụng.
- Test quản trị tài khoản: DB riêng `HotelOpsCompactWorkdayTestAccount20261130`, không chung với test UI.
- Clone được tạo bằng COPY_ONLY/CHECKSUM và VERIFYONLY. Mật khẩu dùng riêng cho clone, không thay đổi tài khoản trên Dev/Prod.
- Trước audit đã có nhiều tài liệu/thay đổi chưa commit. Danh sách hash các file tracked thuộc mã nguồn/test/scripts/deployment trước–sau không đổi: [source-before.tsv](../../artifacts/audit-261130/source-before.tsv), [source-after.tsv](../../artifacts/audit-261130/source-after.tsv). Không dựa riêng vào tên commit để nhận diện mã đã kiểm tra.
- Chuẩn đối chiếu: yêu cầu trực tiếp của người dùng, [UX Compact đã thống nhất](../../docs/ui/compact-ux.md), API/DTO/quyền và schema thực tế. Không áp đặt lại UX cũ hoặc tự mở quyền.

## Kết quả kiểm thử

| Hạng mục | Kết quả thực tế | Bằng chứng / giới hạn |
|---|---|---|
| Backend Release build | **PASS**, 0 warning, 0 error | [backend-build.log](../../artifacts/audit-261130/backend-build.log) |
| Backend test mặc định | **308 PASS / 30 SKIP / 0 FAIL**, tổng 338 | [backend-tests.log](../../artifacts/audit-261130/backend-tests.log), [TRX](../../artifacts/audit-261130/backend/audit.trx) |
| Bật thêm test quản trị tài khoản với SQL thật | **1 PASS**, không skip | [account-live.log](../../artifacts/audit-261130/account-live.log). Ca này nằm trong 30 ca skip ban đầu: còn 29 ca chưa kiểm chứng |
| Frontend build `tsc -b && vite build` | **PASS** | [frontend-build.log](../../artifacts/audit-261130/frontend-build.log). Hai cảnh báo PURE annotation của SignalR/Rollup, không chặn build |
| `test:compact:ci` | **24 PASS / 0 FAIL** | [frontend-compact.log](../../artifacts/audit-261130/frontend-compact.log). Không tương đương toàn bộ E2E |
| Bộ frontend mở rộng đã chọn | **2.092 PASS / 201 FAIL / 1 SKIP**, tổng 2.294 | [frontend-unit-api.log](../../artifacts/audit-261130/frontend-unit-api.log), [danh sách file](../../artifacts/audit-261130/pure-suite-files.txt). Có helper gọi browser gián tiếp; không gọi toàn bộ là unit test |
| Chạy toàn bộ `tests/*.test.mjs` | **Không hoàn tất** | [frontend-all.log](../../artifacts/audit-261130/frontend-all.log). Dừng cây test sau nhiều timeout liên tiếp ở suite activation legacy; không tính phần chưa chạy là pass |
| Lint | **FAIL**, exit 2 | [frontend-lint.log](../../artifacts/audit-261130/frontend-lint.log): 817 dòng cảnh báo định dạng và không tìm thấy `playwright.config.ts` |
| Deployment contract tests | **6 PASS** | [deployment-tests.log](../../artifacts/audit-261130/deployment-tests.log). Chưa chạy Docker/AWS thực tế |
| Hồi quy UI mới, API được chặn bằng fixture | **4 script PASS** | Form tầng; phiếu kho; popup xác minh; trạng thái sự cố bảo trì. Không coi đây là bằng chứng DB/E2E thật |
| Script UX nhiều vai trò cũ | **2 kiểm tra PASS / 3 FAIL** | [compact-ux-role-integration.log](../../artifacts/audit-261130/compact-ux-role-integration.log). Có kỳ vọng cũ trái UX đã chốt |
| UI với backend/DB thật | **51 trang menu**, 9 vai trò; **99 lượt hiển thị** | 51 desktop 1440×900, 24 tablet 768×1024, 24 mobile 375×812; không lỗi JavaScript/API, không nút thiếu tên theo probe cơ bản, không tràn ngang toàn trang ở các lượt này |
| Ghi phiếu kho bằng browser thật | **PASS** | [live-ui-results.json](../../artifacts/audit-261130/live-ui-results.json): tự lưu, đóng ngay/tải lại, 2 vật tư, bước số nguyên, ghi sổ và đối chiếu API |
| Drawer mobile và bàn phím | **PASS** | [mobile-drawer-results.json](../../artifacts/audit-261130/mobile-drawer-results.json): tiêu đề/nút đóng trong viewport, Escape đóng, focus về Chi tiết |
| Development/Production smoke | **PASS cả hai** | [runtime-smoke.json](../../artifacts/audit-261130/runtime-smoke.json): login, 401/404, realtime chưa đăng nhập bị chặn, HTTPS Production không bỏ kiểm tra chứng chỉ |

Không đo coverage dòng/nhánh và không đưa ra phần trăm bao phủ sản phẩm. Số test đạt không thay thế cho các luồng chưa kiểm chứng.

## Các luồng đã kiểm tra thật

[Bằng chứng API](../../artifacts/audit-261130/flow-results.json) giữ nguyên cả lỗi lần thử đầu, không ghi đè để làm xanh kết quả.

| Luồng | Quan sát |
|---|---|
| Đăng nhập/vai trò | 9 vai trò hoạt động đăng nhập thành công. Hai vai trò danh mục DEPT_MANAGER và MAINTENANCE_LEAD đang inactive; không tự bật để test |
| Phân ca | Tạo phân công bằng API và xác nhận tự có quyền trong ca cho lễ tân, thủ kho, nhân viên bảo trì, trưởng đội bảo trì. Các trường hợp có cảnh báo giờ sử dụng token xác nhận từ API. OM/giám sát đã đủ quyền thao tác trong fixture, không coi là đã tạo ca mới cho hai vai trò này |
| Phòng | Sẵn sàng → Đã đặt → Hủy → Sẵn sàng không tăng turnover; đặt lại → nhận khách → trả phòng chuyển DIRTY và tăng đúng một lượt. RowVersion cũ bị từ chối 409 |
| Kho | Tạo phiếu, thêm dòng số lượng 7, ghi sổ: tồn cơ sở tăng 7, lượng có thể cấp chưa tăng khi lô chưa xác minh. Xác minh lô với hạn dùng hợp lệ: lượng có thể cấp tăng đúng 7 |
| Chống ghi lặp | Gửi lại yêu cầu ghi sổ cũ bị 409; tồn không tăng lần hai |
| Phạm vi | Thủ kho không được đọc tồn kho chi nhánh khác: 403 |
| Trùng dữ liệu | Tên khu vực trùng bị 409; mã phòng trùng bị 409 `DUPLICATE_RECORD`. Lần thử đầu gửi kèm các trường chỉ đọc bị 400 `FIELD_NOT_WRITABLE`; chỉnh lại payload hợp lệ đã xác nhận chặn trùng, đây là lỗi probe ban đầu |
| Cấu trúc | Tạo khu vực có vị trí cha là tầng thành công trên clone |
| Phiếu kho UI | Nhập nhà cung cấp/ghi chú rồi đóng ngay; tải lại giữ đủ dữ liệu. Chọn 2 vật tư, ArrowUp từ 2 lên 3; ghi sổ từ danh sách. DB/API xác nhận POSTED với hai dòng cùng số lượng 3 |
| Tài khoản | Test SQL thật về quản trị/reset, bảo vệ phiên và rollback khi gửi email lỗi đạt. Email thật không được gửi |

### Trường hợp ca buồng phòng cần giải thích rõ

Tài khoản HK dùng kiểm thử còn một ca ngày **29/11** ở trạng thái WORKING và phân bổ vật tư SHORT chưa đóng. Phân công ngày 30/11 được tạo nhưng vẫn PLANNED, API trả `ACTIVE_SHIFT_REQUIRED`.

Đối chiếu [ShiftExpiryService.cs](../../src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs): ca mới bị chặn khi còn ca WORKING/phân bổ cũ; HK phải kết ca thủ công theo UX đã chốt. **Không kết luận đây là lỗi tự bắt đầu ca.** Vấn đề là thông báo hiện tại khuyên phân ca dù người dùng đã được phân, không nêu việc cần kết thúc ca cũ.

Đã thử kết thúc ca cũ qua API trên clone: trả 200/ENDED; thời hạn hoàn trả được đặt sau đúng 5 phút. [Bằng chứng](../../artifacts/audit-261130/hk-end-result.json), [phân bổ ngay sau kết ca](../../artifacts/audit-261130/hk-end-allocations.json). Kết quả kiểm tra sau hạn được bổ sung ở phần hoàn tất bên dưới. Phân bổ cũ không có vật tư đã cấp, nên không dùng trường hợp này để khẳng định đã kiểm tra hoàn trả số lượng khác 0.

## Vấn đề và đề xuất theo ưu tiên

### P1 — Launcher trong repo vẫn có thể chặn khởi động lại

**Đã xác nhận từ mã và trạng thái DB.** [run-local.ps1](../../scripts/local/run-local.ps1) mặc định Development sang tên DB cũ `HotelOpsCompactWorkdayTestLocalDevV2261125`, trong khi runtime dùng `HotelOpsCompactWorkdayTestLocalDev_20261126`. Bộ đếm bảng đòi đúng 57 nhưng tính cả `dbo.sysdiagrams`; SchemaGate ứng dụng đã loại bảng này.

Runtime hiện khỏe nhờ bản launcher cục bộ đã xử lý trong lượt khôi phục trước; mã launcher dùng chung chưa được sửa. Khởi chạy mặc định từ main trên máy này có nguy cơ lỗi lại.

**Đề xuất:** đồng nhất cách kiểm tra schema với SchemaGate; chọn DB qua cấu hình/tham số rõ ràng, kiểm tra DB đích trước khi start. Không đưa credential/máy SQL riêng vào cấu hình chung. Nghiệm thu: start/stop/status Dev và Prod bằng script dùng chung, đúng database, không đổi schema và không tạo server trùng.

### P1 — Bộ kiểm thử chưa cung cấp một cổng phát hành đáng tin cậy

**201 lỗi trong 21 file**, cộng suite browser toàn bộ bị timeout. [Thống kê theo file](../../artifacts/audit-261130/failure-groups.json).

Các nguyên nhân đã đối chiếu:

- Test activation tìm “Invalid user ID” nhưng UI là “Mã người dùng không hợp lệ”. Một số test thông báo, báo cáo, công việc vẫn so chuỗi tiếng Anh với thông báo tiếng Việt.
- `user-branch-membership-api.test.mjs` có 141 lỗi; fixture gọi hàm theo chữ ký cũ, thiếu `departmentId`, trong khi client hiện yêu cầu trường này. Không được suy ra 141 lỗi độc lập của sản phẩm.
- `user-role-assignment-api.test.mjs` có 13 lỗi quanh scope/null/role được phép; cần đối chiếu hợp đồng mới trước khi sửa kỳ vọng.
- `fe05-checklist-route.test.mjs` lỗi đóng gói/import `Dynamic require of "react" is not supported`, trước khi kiểm chứng hành vi.
- Các kiểm tra “production graph excludes candidate” gắn với entry graph cũ; ứng dụng hiện khởi tạo `compact/app` từ `main.tsx`.
- `compact-ux-role-integration.mjs` vẫn đòi mở cây khu vực theo dạng cũ và tách tab Đang dọn dẹp; các quyết định mới đã đổi hành vi này. Hai kiểm tra số điện thoại và focus hồ sơ vẫn đạt.
- Các assertion còn lại, như chuẩn hóa tên trường audit và readiness khi ngừng sử dụng, cần review riêng; chưa có đủ chứng cứ để quy tất cả thành test lỗi thời.

CI hiện chỉ chạy nhóm frontend `compact-*.test.mjs`; nhóm này xanh **không chứng minh** toàn bộ frontend xanh.

**Đề xuất:** lập danh sách test thuộc Compact hiện hành và test legacy; cập nhật fixture theo DTO thật, chuỗi hiển thị hiện tại và hành vi được duyệt. Giữ nguyên các kiểm tra quyền, version, idempotency; không xóa/giảm assertion để làm xanh. Chốt Node phiên bản dự án/CI rồi chạy lại. Nghiệm thu: mỗi lỗi có phân loại và bằng chứng; cổng CI cho sản phẩm hiện hành chạy đầy đủ nhóm bắt buộc và không timeout không kiểm soát.

### P1 — Thiếu kiểm chứng tích hợp cho nhiều luồng quan trọng

30 backend test mặc định skip; đã bật được 1 test SQL, còn 29. Nhiều test ràng buộc tên DB cụ thể và trạng thái lịch sử của fixture cũ, ví dụ `HotelOpsCompactWorkdayTestNormSql20261127`. Clone dữ liệu hiện tại không tự có những điều kiện đó.

**Đề xuất:** seed fixture nghiệp vụ có phiên bản trong DB test riêng, tự kiểm tra điều kiện trước khi test, rollback/teardown rõ. Ưu tiên dọn phòng–tiêu hao–ảnh–nghiệm thu–làm lại; báo sự cố–xác nhận–bảo trì–thay thế; refill; điều chuyển/nhận một phần; hoàn trả sau ca. Nghiệm thu: các integration test bắt buộc không âm thầm skip trong CI có SQL Server.

### P2 — Lệnh lint đang hỏng

`npm run lint` tham chiếu `playwright.config.ts` không tồn tại và báo 817 dòng warning định dạng. Đây là lỗi tooling đã tái hiện, không phải lỗi build ứng dụng.

**Đề xuất:** sửa phạm vi lệnh theo cấu hình thực tế; định dạng theo từng module ở commit riêng để tránh trộn diff nghiệp vụ. Nghiệm thu: lint exit 0, không bỏ qua file chỉ để tránh lỗi.

### P2 — Thông báo ngoài ca chưa chỉ đúng việc người dùng cần làm

Khi còn ca hôm trước, UI có nút “Kết thúc ca” nhưng thông báo vẫn nói cần được phân ca. Người dùng có thể tiếp tục nhờ quản lý phân ca mà không giải quyết được nguyên nhân.

**Đề xuất:** backend trả lý do cụ thể và UI phân biệt chưa có ca, chưa đến giờ, ca cũ chưa đóng, đang chờ hoàn trả, thiếu quyền. Với ca cũ: nêu ngày/ca và dẫn tới hành động kết ca hiện có; giữ nguyên quy tắc hoàn trả 5 phút. Nghiệm thu bằng fixture ca hôm trước và ca mới PLANNED.

### P2 — Workflow deploy không tự chạy từ push main theo cấu hình hiện tại

Đọc [.github/workflows/ci.yml](../../.github/workflows/ci.yml): job deploy đòi `DEPLOY_ENABLED=true` **và** ref `feature/project2-role-alignment-20261123`. Vì vậy push main không thỏa điều kiện job này, dù build/docker-smoke đạt.

**Đề xuất:** thống nhất nhánh phát hành và đích local/AWS; nếu chủ đích là main→AWS, đổi điều kiện và bảo vệ environment phù hợp trong một thay đổi được duyệt. Audit này không sửa workflow, không kiểm tra secrets AWS hoặc trạng thái deploy remote và không triển khai.

### P3 — Một số thông tin kho chưa đồng nhất, mobile tốn nhiều cuộn

Các nút màu, tiêu đề phiếu kho, bảng responsive và popup xác minh đã qua test mới. Tuy nhiên dashboard kho vẫn có mã chứng từ dài trong “Giao dịch gần đây”, trong khi trang chứng từ đã dùng tiêu đề dễ đọc. Màn tồn kho mobile hiển thị đủ nhưng mỗi vật tư là một khối nhiều dòng; 12 vật tư tạo trang dài hơn 4.000px trong ảnh kiểm tra.

**Đề xuất:** dùng chung bộ tạo tiêu đề chứng từ ở dashboard; thử hiển thị tên + tồn khả dụng + trạng thái trước, cho mở chi tiết khi cần. Giữ trường thông tin cần cho thao tác, các màu đã chốt, và không đổi kích thước nút đã được người dùng duyệt nếu chưa trao đổi. Đây là đề xuất cải thiện thao tác, không kết luận màn hình bị tràn ngang.

### P3 — Có nút tải lại trên màn bảo trì khác quy ước UX chung

Màn Công việc bảo trì hiện có “Tải lại” cả khi không lỗi, trong khi tài liệu UX chủ trương tự tải lại sau lưu và chỉ có Thử lại khi lỗi.

**Đề xuất:** xác nhận đây có phải ngoại lệ vận hành mong muốn; nếu không, thống nhất hành vi tự cập nhật. Không tự bỏ nút trong audit.

## Nhận xét UI/UX

- Bố cục, menu theo vai trò và phân biệt màu trạng thái rõ ở các màn đã xem. Bảng lịch ở tablet cuộn trong khung; không làm tràn ngang toàn trang.
- Mobile lễ tân hiển thị thẻ phòng theo hai cột và phân trang rõ. Drawer chứng từ mở trực tiếp ở 375px có tiêu đề/nút đóng trong màn hình, Escape và trả focus hoạt động.
- Tồn kho phân biệt **tồn cơ sở** với **có thể cấp**. Luồng thật xác nhận hàng mới nhập chưa xác minh không được cộng vào lượng có thể cấp; đây là quy tắc nghiệp vụ, không phải lỗi cộng tồn.
- Có trạng thái rỗng và hướng dẫn ngoài ca. Cần làm thông báo chặn thao tác cụ thể hơn, đặc biệt ca cũ và đối soát vật tư.
- Đã xem trực tiếp các ảnh đại diện; probe số liệu/DOM kiểm tra toàn bộ 99 lượt. Đây không phải audit accessibility/WCAG toàn diện hoặc kiểm thử trên thiết bị iOS/Android thật.
- Lượt chụp đầu có một số ảnh đang tải; đã kiểm tra lại khi UI tải xong và lưu riêng [navigation-settled-results.json](../../artifacts/audit-261130/navigation-settled-results.json). Thử chờ `networkidle` timeout do kết nối realtime; không đánh dấu đó là lỗi tải trang.

Ảnh tiêu biểu: [phòng mobile](../../artifacts/audit-261130/navigation-settled/reception-rooms-mobile.png), [lịch tablet](../../artifacts/audit-261130/navigation-settled/operation_manager-workday-tablet.png), [phiếu kho mobile](../../artifacts/audit-261130/live-posted-mobile-settled.png), [HK có ca cũ](../../artifacts/audit-261130/navigation-settled/hk_staff-dashboard-mobile.png). Ảnh chỉ phục vụ audit nội bộ, không đưa lên remote.

## Phạm vi chưa kiểm chứng / không suy diễn

- Chưa chạy full E2E có ảnh thật qua toàn bộ dọn phòng → giám sát → làm lại; bảo trì → sửa/thay → nghiệm thu phòng.
- Chưa chạy giao nhận liên chi nhánh/nhận một phần, kiểm kê–điều chỉnh, hoàn trả vật tư có số lượng khác 0, toàn bộ nhóm báo cáo/export với dữ liệu lớn.
- Không gửi email thật, không chạy AI/provider ngoài, không thử tải đồng thời/độ bền dài hạn hoặc pentest.
- Không chạy Docker smoke, shellcheck trên môi trường CI, deploy AWS, restore thảm họa hoặc đăng nhập bằng tài khoản Production trong lượt này.
- Popup cập nhật 5 giây đã đối chiếu implementation và test UI hiện có; chưa đo riêng tất cả form cập nhật bằng đồng hồ browser.
- Dữ liệu clone đã được dùng cho thao tác kiểm thử; mọi ID/chứng từ test chỉ có ý nghĩa trong clone. Không dùng số liệu clone làm báo cáo vận hành.

## Đề xuất thứ tự thực hiện

1. Sửa launcher và lệnh lint, thống nhất phiên bản Node để người khác chạy main ổn định.
2. Phân loại 201 lỗi, cập nhật nhóm test bắt buộc Compact và fixture tích hợp; chạy lại cổng phát hành trước merge/deploy.
3. Bổ sung thông báo nguyên nhân ca bị chặn và kiểm thử ca qua ngày/hoàn trả.
4. Hoàn tất E2E dọn phòng, bảo trì và điều chuyển trên fixture sạch.
5. Sau đó làm các cải thiện nhỏ: tiêu đề dashboard kho, mật độ nội dung mobile và thống nhất nút tải lại.

Không có bản sửa sản phẩm nào được áp dụng trong báo cáo này.

## Hoàn tất và tài nguyên kiểm thử

- Sau thời hạn 5 phút, lần API đồng bộ ở khoảng giây 315 ghi nhận phân bổ cũ **CLOSED**, ca mới có `canOperate=true`, phân bổ mới OPEN và cấp đúng 10 đơn vị cho cả 6 vật tư cấu hình. [hk-after-deadline.json](../../artifacts/audit-261130/hk-after-deadline.json). Worker nền audit tắt, nên bằng chứng này xác nhận đường đồng bộ qua request sau hạn, không khẳng định timer worker đã được chạy thử.
- Sau khi ca mới hoạt động, đã chạy thêm luồng **giám sát tạo/phân công dọn phòng → nhân viên nhận → bắt đầu** qua API thật. Nhận việc trừ vật tư đang giữ (5 dòng ×2 và 1 dòng ×4); bắt đầu không trừ lần thứ hai. [cleaning-live-results.json](../../artifacts/audit-261130/cleaning-live-results.json). Chưa gửi ảnh/hoàn thành/nghiệm thu.
- Thu hồi thành công 9/9 phiên đăng nhập audit; xóa hai tệp chứa mật khẩu/token kiểm thử.
- API audit PID 2504 đã dừng, cổng 5082 trống. Các browser/probe đã thoát; cây test legacy bị timeout đã được dừng đúng PID. Development và Production vẫn health OK, schema 3.0.0, 57 bảng nghiệp vụ. [cleanup.json](../../artifacts/audit-261130/cleanup.json).
- Giữ lại hai database `HotelOpsCompactWorkdayTestAudit20261130` và `HotelOpsCompactWorkdayTestAccount20261130` để đối chiếu; chúng chứa thay đổi thử nghiệm và không được cấu hình làm DB của Dev/Prod. Chưa xóa các backup dùng để tạo clone.
- Tệp bàn giao mới: báo cáo này, [kế hoạch audit](../261130-project-audit/plan.md), [lệnh tái hiện](../261130-project-audit/commands.md). Script/log/ảnh kiểm chứng chỉ ở `artifacts/audit-261130/`. Không sửa mã nguồn sản phẩm hay test có sẵn, không commit/push/deploy.

