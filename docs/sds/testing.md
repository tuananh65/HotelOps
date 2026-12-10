# 10. Chiến lược kiểm thử

[Mục lục SDS](../SDS_HotelOps.md) · [FR ↔ test source](../srs/traceability.md).

## 10.1 Test structure có trong repo

| Surface | Loại / phạm vi được chứng minh bằng source |
|---|---|
| [HotelOps.Compact.Tests](../../tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj) | net10.0, xUnit2.9.3, test SDK17.14.1/runner3.1.1; policy/DTO/math/state và SQL integration có gate |
| [Solution](../../HotelOps.slnx) | Chỉ API + Compact.Tests; test project legacy khác không tự chạy qua solution này |
| [frontend scripts](../../frontend/package.json) | Node *.test.mjs, Compact CI tests, Playwright/harness và script role-specific |
| [deployment tests](../../deployment/tests) | Renderer/database-package unit checks; CI thêm shell syntax/ShellCheck và Docker smoke riêng |
| [test inventory](../analysis-notes/test-inventory.json) | 489 file kiểm kê, execution Not Run ở khảo sát; số file không phải số test case/coverage |

## 10.2 Test DB và giới hạn fixture

Database tests có custom Fact/env gate. Ví dụ HOTELOPS_AUTO_SHIFT_TEST, HOTELOPS_TASK_SUPPLY_TEST, HOTELOPS_ACCOUNT_TEST, HOTELOPS_COMPACT_MAINTENANCE_TEST, HOTELOPS_NOTE2511_TEST xuất hiện theo fixture tương ứng. Các biến có thể chứa connection/config nhạy cảm; không tự đặt để trỏ DB đang phục vụ chỉ nhằm biến skip thành pass. Một số test yêu cầu baseline/tên/schema riêng.

[AutomaticReturnDatabaseTests](../../tests/HotelOps.Compact.Tests/AutomaticReturnDatabaseTests.cs) kiểm delay/duplicate posting; [AutomaticReusableReturnDatabaseTests](../../tests/HotelOps.Compact.Tests/AutomaticReusableReturnDatabaseTests.cs) kiểm reusable; [MaintenanceExecutionDatabaseTests](../../tests/HotelOps.Compact.Tests/MaintenanceExecutionDatabaseTests.cs) kiểm nhánh bảo trì. Source test chỉ chứng minh intent của assert, không chứng minh PASS tại commit hiện tại.

## 10.3 Thực thi và tiêu chí đánh giá

```powershell
dotnet build HotelOps.slnx
dotnet test HotelOps.slnx
```

Trong frontend chạy `npm run build`, `npm run test:compact:ci`; `npm run test:e2e` là Playwright command của manifest và cần đúng browser/baseURL/fixture. HEAD mới `ef653aa` thêm cài Playwright Chromium trong CI; test compact-request-config cần browser đó thay vì Edge riêng Windows. Deployment tests chạy `node --test deployment/tests/*.test.mjs`. CI dùng Release và --no-build sau build, không biến các lệnh này thành kết quả đã chạy.

Phải ghi passed/failed/skipped và DB target/fixture được phép, không gộp skip thành passed. Browser harness intercept API chỉ kiểm UI/policy/contract giả lập ở những request đó; chỉ test có request thực mới cung cấp bằng chứng tích hợp tương ứng. Không suy đầy đủ E2E từ file có tên “browser”.

## 10.4 Khoảng trống cần ưu tiên

Ma trận hiện chưa chọn được direct test source cho FR-AUTH-001, FR-AUTH-005, FR-CAT-003, FR-ROOM-003, FR-AST-001, FR-INV-004; không kết luận tuyệt đối không tồn tại test liên quan ở toàn legacy. Các FR khác có source liên quan vẫn thiếu nhiều path/concurrency/role/file-failure/provider integration. Danh sách chi tiết giữ ở [SRS appendix 10.3](../srs/appendices.md#103-chức-năng-chưa-có-bằng-chứng-kiểm-thử-trực-tiếp-đầy-đủ).

Khuyến nghị kiểm theo rủi ro: auth/scope âm; duplicate/concurrent posting; file binding cũ; manual close + return retry; full refill vs partial replenishment; transfer thiếu receipt; failed maintenance/replacement/follow-up. Không tự tạo test hay thay đổi product trong tác vụ tài liệu.

## 10.5 Kết quả của tác vụ này

Build ứng dụng **Not Run**; test ứng dụng **Not Run**; API/SQL/application browser **Not Run**. Có test sẵn nên không báo “không có test”. Chỉ chạy kiểm tra tài liệu và parse/render Mermaid như [Bước 4](quality-review.md). CI failing trong ảnh người dùng là tình trạng riêng cần điều tra log; không bị kết quả kiểm tra docs ghi đè.

