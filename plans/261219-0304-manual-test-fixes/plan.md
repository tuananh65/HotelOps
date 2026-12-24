# Khắc phục các lỗi trong biên bản kiểm thử HotelOps ngày 17/12

Phạm vi là tám lỗi còn mở từ BUG-002 đến BUG-009 trên Compact. Đối chiếu cả thay đổi local hiện có. Giữ quyền và phạm vi chi nhánh, lịch sử, các khóa phòng độc lập và quy tắc kiểm tra chéo. Không thay schema hoặc sửa dữ liệu vận hành.

## Tiêu chí nghiệm thu

- [x] Tổng quan Owner đếm theo trạng thái vệ sinh thực tế. Quản lý vận hành chỉ chọn được báo cáo mà API cho phép, kể cả khi truy cập liên kết cũ.
- [x] Khi kiểm tra thay mới đạt, kết thúc đúng chuỗi sửa chữa. Tài sản mất có thể được bàn giao thay thế trong quy trình hiện có.
- [x] Danh mục chung hỗ trợ mã loại tài sản. Trạng thái lời mời phản ánh việc kích hoạt tài khoản.
- [x] Yêu cầu nội bộ tránh xung đột người tạo và người thực hiện, có đường xử lý cho ca đã kẹt.
- [x] Công bố và đọc lại checklist bảo toàn trọng số 0 và 1,5.
- [x] Kiểm tra thay đổi, build và chạy kiểm thử liên quan. Sao lưu DB kiểm thử trước khi ghi thử, dùng giao dịch hoàn tác.

## Kết quả đối chiếu biên bản ngày 17/12

| Lỗi | Xử lý và kiểm chứng |
| --- | --- |
| BUG-002 | Đếm từ trạng thái vệ sinh. Đã tái hiện đếm dư trước khi sửa và kiểm tra số tổng hợp với dữ liệu SQL có phòng sẵn sàng chưa có lệnh dọn. |
| BUG-003 | Đóng các lệnh sửa thất bại liên kết với lần thay thế đã đạt. Đã kiểm tra thay cùng mã, khác mã và đối soát phiếu cũ, giữ kết quả thất bại và khóa độc lập. |
| BUG-004 | Ẩn báo cáo Công việc cho quản lý vận hành. Đã kiểm tra cả liên kết trực tiếp và chuyển chi nhánh. |
| BUG-005 | Bổ sung mã loại tài sản, gợi ý, kiểm tra và gửi mã khi tạo. Đã kiểm tra khóa mã khi sửa và luồng tạo đơn vị tính. |
| BUG-006 | Ngăn tự giao, đồng bộ bước nhận khi đổi người hoặc bàn giao, giải phóng phân công cũ qua mở lại và hủy có lý do. Đã thử cả từ chối sai quyền lẫn xác nhận đóng đúng người. |
| BUG-007 | Cập nhật lời mời khi tài khoản đã kích hoạt qua đổi mật khẩu tạm hoặc dùng liên kết. Đã kiểm tra trường hợp dữ liệu trên màn hình đã cũ và trường hợp còn được gửi lại. |
| BUG-008 | Giữ 0 khi ghi mẫu trước lúc công bố. Đã đọc lại trọng số 0 và 1,5, thử trọng số âm và kiểm tra phiên bản trước. |
| BUG-009 | Gỡ vị trí tài sản thất lạc, lưu lịch sử và hỗ trợ tài sản mất cũ khi xác nhận bàn giao. Đã kiểm tra ca bàn giao sai, kiểm tra lại và khóa an toàn còn hiệu lực. |

## Kiểm chứng và giới hạn

- Backend Release build thành công, 0 lỗi và 0 cảnh báo. Build Debug ban đầu vướng DLL do API đang chạy. Frontend build thành công, Rollup cảnh báo hai chú thích trong thư viện SignalR.
- `dotnet test HotelOps.slnx -c Release --no-build` có 534 đạt, 0 lỗi và 249 bỏ qua vì cần điều kiện kiểm thử riêng. Chạy riêng 20 ca tích hợp dịch vụ với SQL Server trên bản sao `HotelOpsCompactV3Test202612190304`, cả 20 đạt. Bản thử cũ còn ràng buộc ca gối một tiếng nên đã dùng bản sao có ca 8 tiếng cho kết quả cuối.
- 33 ca frontend liên quan đều đạt. Kiểm tra khoảng trắng bằng Git đạt. Prettier báo khác định dạng ở `api.ts`, `assets.tsx`, `room-issues.tsx` và `work.tsx`. Đã đối chiếu cả bốn với HEAD, chúng đã có cảnh báo từ trước.
- Kiểm thử SQL chạy trực tiếp qua dịch vụ, các ca giao diện dùng dữ liệu kiểm thử. Chưa chạy lại toàn bộ biên bản từ trình duyệt qua HTTP trên bộ dữ liệu QA ngày 17/12. Không có bước gửi email thật. Dữ liệu nghiệp vụ cũ cần được người có quyền xử lý theo [hướng dẫn giao diện](../../docs/ui/compact-ux.md).

## Tệp tạo và sửa trong lượt này

| Thư mục | Tệp |
| --- | --- |
| `src/HotelOps.Api/Compact/Services/` | `AssetService.cs`, `InsightService.Owner.cs`, `TemplateService.cs`, `WorkService.cs`, `WorkService.InternalRequestConfig.cs`, `WorkService.MissingItems.cs`, `WorkService.RoomIssueActions.cs`, `WorkService.RoomIssueConfig.cs`, `WorkService.RoomIssueRecovery.cs`, `WorkService.RoomIssues.cs` |
| `frontend/src/compact/` | `account-invitations.tsx`, `api.ts`, `assets.tsx`, `catalog.tsx`, `insights.tsx`, `request-recipient-fields.tsx`, `room-issues.tsx`, `work.tsx`, `workflow.ts` |
| `tests/HotelOps.Compact.Tests/` | Tạo `InternalRequestAssignmentDatabaseTests.cs`, `RoomMetricsAndChecklistTests.cs`. Sửa `MissingAssetClosureTests.cs`, `Note2511MaintenanceDatabaseTests.cs`. |
| `frontend/tests/` | Tạo `compact-admin-catalog-invitations.test.mjs`, `compact-report-access.test.mjs`. Sửa `compact-request-config.test.mjs`, `compact-reusable-incidents.test.mjs`, `compact-workflow.test.mjs`. |
| Tài liệu | Sửa `docs/ui/compact-ux.md` và tạo `plans/261219-0304-manual-test-fixes/plan.md`. |

Chỉ bàn giao mã nguồn và kết quả kiểm chứng tại chỗ. Nếu cần hoàn tác, tách các thay đổi của lượt sửa này khỏi phần việc sẵn có trong cây làm việc.
