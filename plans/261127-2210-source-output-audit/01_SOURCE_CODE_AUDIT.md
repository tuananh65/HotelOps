# Audit source code hiện tại

Baseline: `5495c8503497d70d4d0e9b7282581468d783dbea`. Chỉ audit; không sửa application/DB. Chưa đạt bao phủ toàn repository.

Checkpoint hiện tại: 215/215 file trong src/HotelOps.Api/Compact và 140/140 file trong frontend/src/compact có bằng chứng đọc toàn văn theo consolidated-coverage.csv. Đây là độ phủ đọc file runtime Compact; không đồng nghĩa mọi tổ hợp quyền/state đã được kiểm thử. Legacy, scripts/test harness và toàn bộ output vẫn còn phạm vi chưa đọc đủ. Xem thêm contracts-final-review.md, backend-final-review.md, ui-final-review.md, work-ui-review.md và inventory-ui-review.md.

## Kiến trúc và phạm vi

Host hiện hành là Compact trong một ASP.NET Core Web API project. `src/HotelOps.Api/Program.cs` chuyển vào CompactHost; `Compact/CompactHost.cs` lọc controller namespace. Legacy Controllers/Services còn trên đĩa không chứng minh đang phục vụ request. Frontend entry đi vào Compact; import closure không đủ để gọi các file còn lại là dead code. SQL Server, EF Core Database First; schema scripts và runtime mappings phải đọc cùng nhau.

164 khai báo method/route từ 21 controller Compact được kiểm kê trong [api-inventory.csv](api-inventory.csv). Chúng khớp bảng endpoint hiện hành; không đồng nghĩa 164 chức năng hay 164 endpoint đã kiểm thử. Hợp đồng mutation còn phụ thuộc kind/action/permission/branch/version.

## Tổng hợp theo nhóm module

| Nhóm | Implementation đã đọc | Sai lệch / việc còn lại | Báo cáo |
|---|---|---|---|
| Auth, accounts, permissions | Session, login, password, invitations, scope | Audit login/logout thiếu ở service; email/commit boundary; cần fault injection | [platform](platform-review.md) |
| Rooms, housekeeping, inspection | Cleaning, accept/complete, paper inspection, issue/readiness | SRS còn timing reserve/consume cũ; cần UAT đầy đủ | [business](business-review.md), [workflow](workflow-completion-review.md) |
| Maintenance, assets | Report outcome, replacement, HK follow-up | Repair-history guard; actor/approval cũ trong tài liệu | [workflow](workflow-completion-review.md) |
| Inventory, documents, transfers | Post/derive, batch, reusable, receive/reconcile | Derive ISSUE; expired stock, timezone; pending discrepancy | [workflow](workflow-completion-review.md), [data](data-review.md) |
| Workday, staff supplies, internal requests | Auto shift, refill, return, request configuration | Manual start/partial refill cũ; paging overflow | [business](business-review.md) |
| Reporting, notifications, workers | Owner/Insight, operations/invitation/shift workers | Overdue500 starvation; LOW/room counters inconsistent | [platform](platform-review.md), [data](data-review.md) |
| Frontend Compact | Routes, API client, role actions | Error text, fractional end date, lint/harness drift; remaining coverage ledger | [frontend](frontend-review.md) |
| Database, deployment, integration | Mappings/entities, V2 SQL, shell/renderer | P0→V2 path incomplete; live production unverified | [data](data-review.md) |
| Tests and output evidence | Build/tests, XLSX rows, historical totals | Coverage claims not linked to reproducible harness | [test review](test-document-review.md) |

Các nhóm trên là 9 nhóm báo cáo, không phải 9 module đã audit toàn diện. Mỗi finding chi tiết nằm ở [04](04_SOURCE_CODE_ISSUES.md); các omissions nằm trong consolidated-coverage.csv.

## Thay đổi có bằng chứng Git

So sánh `3566a5ad..HEAD`: 175 file, +6515/-1345; frontend66 file, services52 file. Xem git-changes.txt. Đây là thống kê diff, không phải chứng nhận đã review mọi hunk. Các thay đổi được đối chiếu gồm tự động ca, refill trực tiếp kho, maintenance outcome với ảnh, replacement và inspection, invitations/outbox, batch/reusable schema. Luồng manual start và reconcile-supplies cũ không còn route tương ứng. OPERATIONAL còn history/engine nhưng create validation chặn; không tự khôi phục chức năng đã rút.

Không kết luận mock/hardcode/dead code chỉ dựa grep. Dữ liệu fixture và script one-off có target guard được tách khỏi runtime. Browser tests intercept API không chứng minh backend/live DB.

## Thực thi

- Backend Release build: Passed, 0 warnings/errors.
- Backend tests: 308 Passed, 30 Skipped, 0 Failed; SQL gated tests chưa chạy.
- Frontend build: Passed; 2 cảnh báo SignalR PURE annotation.
- Compact tests: 24 Passed; chạy lại CI script cũng 24 Passed, không cộng thành48 test độc lập.
- Deployment renderer/package tests: 6 Passed; không deploy.
- Frontend lint: Failed exit2; thiếu playwright.config.ts và có formatting warnings.
- API workflow/live mutation, SMTP/AI/load: Not Run. SQL local metadata được đọc cho assets; không xác minh deployed DB.

Logs và TRX nằm cùng thư mục. Không suy toàn hệ thống PASS từ build.
