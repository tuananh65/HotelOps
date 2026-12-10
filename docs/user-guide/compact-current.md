# Hướng dẫn thao tác HotelOps Compact

Hướng dẫn này thay thế các bước thao tác Cacao trong bộ hướng dẫn ngày 18/11/2026. Các bản cũ được giữ để đối chiếu dữ liệu, kịch bản và bằng chứng kiểm thử lịch sử; không dùng URL, tài khoản mẫu hoặc kết quả cũ để suy ra môi trường hiện tại đã sẵn sàng.

Phạm vi đối chiếu: mã nguồn Compact trong repository. Đây là hướng dẫn thao tác theo source, **chưa phải biên bản chạy E2E với tài khoản và database hiện tại**. Các bước dưới đây chỉ thực hiện trên môi trường thử nghiệm được người phụ trách xác nhận. Quyết định UX được ghi tại [Compact UX](../ui/compact-ux.md).

## Mở ứng dụng và chọn đúng vai trò

1. Mở địa chỉ frontend do người phụ trách môi trường cung cấp và đăng nhập. Không ghép các đường dẫn cũ `/login`, `/operations/incidents`, `/workday/scheduled` hoặc `/inventory/stock` vào URL để mở Compact.
2. Chọn chi nhánh được cấp quyền. Dùng menu hiện ra cho tài khoản đang đăng nhập; không đổi vai trò bằng cách sửa URL. Khi thử nhiều người, dùng các hồ sơ trình duyệt riêng hoặc đăng xuất trước khi đổi tài khoản.
3. Điều hướng Compact dùng phần sau dấu `#`, ví dụ thêm `#workday` vào địa chỉ frontend. Màn hình cùng hash có thể khác theo vai trò. Nếu thiếu quyền, không tự thêm quyền hoặc sửa dữ liệu để đi tiếp.

| Người dùng / mục đích | Menu và hash hiện hành |
|---|---|
| Nhân viên buồng phòng | Công việc dọn phòng: `#cleaning`; lịch sử: `#cleaning?section=history`; Yêu cầu nội bộ: `#requests` |
| Giám sát buồng phòng | Công việc: `#work`; lịch sử vệ sinh: `#work?section=history` |
| Nhân viên / trưởng đội bảo trì | Công việc sửa chữa / Công việc bảo trì: `#work`; lịch sử: `#history`; Tài sản & Thiết bị: `#assets` |
| Thủ kho | Tồn kho: `#stock`; Nhập / Xuất / Chuyển kho: `#transactions`; Kiểm kê & Điều chỉnh: `#stocktaking` |
| Quản lý vận hành (OM) | Tình trạng phòng: `#rooms`; Lịch làm việc: `#workday`; Buồng phòng & Bảo trì: `#housekeeping`; Yêu cầu nội bộ: `#requests`; Tài sản: `#assets`; Kho & Vật tư: `#stock` |

Các mục trên vẫn chịu kiểm tra quyền và phạm vi thực tế. Màn Lịch làm việc chỉ mở khi có quyền `SHIFT_MANAGE`; không hướng dẫn nhân viên thiếu quyền truy cập hash này. Nguồn: [entry frontend](../../frontend/src/main.tsx), [menu, quyền và hash router](../../frontend/src/compact/App.tsx), [lịch sử buồng phòng](../../frontend/src/compact/housekeeping-workspace.tsx), [công việc cá nhân HK](../../frontend/src/compact/cleaning-personal.tsx).

## Chuẩn bị và ca làm việc

1. Người có quyền lập lịch vào **Lịch làm việc**, kiểm tra đúng nhân viên, bộ phận, chi nhánh, ngày và ca. Chọn ngày chạy thực tế; không tái sử dụng phân ca tháng 11 trong dữ liệu lịch sử nếu đã hết hạn.
2. Nhân viên kiểm tra thông tin ca được phân qua người quản lý hoặc thông tin ca mà giao diện tài khoản cho phép xem; trang `#workday` yêu cầu quyền `SHIFT_MANAGE`. Ca tự có hiệu lực trong thời gian hợp lệ; **không có bước Start scheduled workday / Bắt đầu ca thủ công** của hướng dẫn cũ.
3. Nhân viên buồng phòng hoàn tất công việc và chủ động chọn **Kết thúc ca**, kiểm tra nội dung rồi xác nhận. Giờ kết thúc thực tế được ghi khi xác nhận; không coi hết giờ lịch là đã kết ca HK.
4. Sau kết ca, theo dõi thông báo **Chờ tự động hoàn trả vật tư**. Hệ thống đặt lịch hoàn trả sau 5 phút, không hoàn trả tức thì. Đây là hạn xử lý theo lịch; kiểm tra trạng thái hoàn tất thay vì giả định đồng hồ đủ 5 phút là giao dịch kho đã xong. Yêu cầu bổ sung chưa cấp sẽ dừng; bộ vật tư ca tiếp theo chỉ được cấp sau khi hoàn trả ca trước hoàn tất.

Nguồn: [Lịch làm việc](../../frontend/src/compact/workday.tsx), [xác nhận kết ca](../../frontend/src/compact/shift-close.tsx), [tự mở ca và ngoại lệ HK](../../src/HotelOps.Api/Compact/Services/ShiftExpiryService.cs), [ReturnDeadline và CloseEndedAllocations](../../src/HotelOps.Api/Compact/Services/StaffSupplyService.Return.cs).

## Dọn phòng, báo cáo và kiểm tra

1. Giám sát mở **Công việc**; nhân viên mở **Công việc dọn phòng**. Chọn đúng phòng và công việc được phân, thực hiện các thao tác mà màn chi tiết cho phép ở trạng thái hiện tại.
2. Khi hoàn tất dọn, mở báo cáo hoàn thành, chọn ảnh bằng chứng và xem trước. Gửi xác nhận để lưu báo cáo; không dùng ảnh của phòng khác hoặc coi chọn tệp là đã gửi thành công.
3. Giám sát xử lý công việc kiểm tra được giao. Kết quả sửa chữa hay báo cáo hoàn thành của nhân viên không thay thế kiểm tra phòng độc lập. Nếu cần làm lại, theo dõi công việc và kiểm tra lại; không tự ghi trạng thái phòng sẵn sàng để bỏ qua bước này.
4. Báo hỏng/thiếu đồ từ màn nghiệp vụ của phòng, chọn đúng tài sản hoặc vật tư mà biểu mẫu cho phép. Không dùng hướng dẫn phân loại/triage Cacao cũ để đoán bước xử lý Compact.

Nguồn: [không gian công việc HK](../../frontend/src/compact/housekeeping-workspace.tsx), [báo cáo ảnh](../../frontend/src/compact/cleaning-completion-report.tsx), [biểu mẫu sự cố phòng](../../frontend/src/compact/room-issue-report-form.tsx), [chi tiết công việc và kiểm tra](../../frontend/src/compact/work.tsx).

## Bổ sung vật tư giữa ca

1. Nhân viên buồng phòng đang có ca hợp lệ mở **Yêu cầu nội bộ**, dùng chức năng yêu cầu bổ sung vật tư, chọn vật tư và số lượng cần bổ sung rồi gửi.
2. Yêu cầu mới chuyển **thẳng đến thủ kho**, trạng thái **Chờ kho cấp phát**. Không tìm người duyệt cấp giám sát cho refill mới. Không nhầm refill với chứng từ yêu cầu vật tư lịch sử hoặc yêu cầu bổ sung hàng cho kho.
3. Thủ kho mở yêu cầu chờ xử lý từ hộp yêu cầu, kiểm tra từng mặt hàng và tồn đủ điều kiện cấp. **Cấp đủ toàn bộ số lượng đã đề nghị hoặc Từ chối**; không sửa xuống một phần rồi cấp. Khi từ chối, ghi lý do theo biểu mẫu.
4. Sau cấp thành công, xem trạng thái và số dư vật tư. Nếu thiếu bất kỳ mặt hàng nào, từ chối với lý do rõ ràng; không ghi cấp ngoài hệ thống hoặc đổi tồn để tạo kết quả đạt.
5. Lịch sử yêu cầu từng cấp một phần theo quy trình cũ vẫn có thể xuất hiện. Giữ nguyên lịch sử đó; không áp dụng cách cấp cũ cho yêu cầu mới. Bổ sung hàng cho kho là luồng riêng có OM duyệt trước khi nhận hàng thực tế.

Nguồn: [hộp yêu cầu và thông báo cấp đủ](../../frontend/src/compact/requests.tsx), [tạo refill và hành động issue](../../src/HotelOps.Api/Compact/Services/RequestWorkflowService.Actions.cs).

## Bảo trì và thay mới tài sản

1. Trưởng đội mở **Công việc bảo trì**, kiểm tra phòng/tài sản và phân công kỹ thuật viên hợp lệ. Nhân viên mở **Công việc sửa chữa** và **Nhận việc** để bắt đầu. Đề nghị bàn giao áp dụng trước khi nhận; không tiếp tục nhận trong lúc đang chờ bàn giao.
2. Khi có kết quả, chọn **Báo cáo kết quả**. Chỉ chọn một nhánh:
   - **Sửa thành công**: chọn ảnh bằng chứng, xem trước rồi xác nhận. Không cần lý do; kết quả được ghi trực tiếp, không chờ trưởng đội duyệt hoàn thành.
   - **Không thể sửa chữa — Cần mua mới**: nhập lý do và chọn ảnh rồi xác nhận. Nếu lựa chọn này không khả dụng vì công việc chưa gắn tài sản, liên hệ trưởng đội kiểm tra thông tin thay vì tạo tài sản giả.
3. Ảnh phải là PNG/JPEG theo giới hạn hiển thị. Ảnh chỉ được tải khi xác nhận; đợi báo cáo lưu thành công rồi kiểm tra lại **Kết quả xử lý**. Cả hai nhánh đều bắt buộc ảnh; lý do không thể sửa tối thiểu 10 ký tự theo biểu mẫu.
4. Với nhánh không thể sửa, trưởng đội xác nhận đề xuất và chuyển OM. OM chọn **Đồng ý thay mới**, hoặc từ chối kèm lý do. Phê duyệt không đồng nghĩa đã nhận hoặc thay tài sản thực tế.
5. Sau khi thay thực tế, OM mở **Tài sản**, chọn **Thay thế** trên đúng dòng đồ vật và xác nhận. Giữ hồ sơ/vị trí tài sản hiện tại; không chọn hoặc tạo một hồ sơ khác để hoàn tất luồng này.
6. Hệ thống chuyển sang chờ giám sát buồng phòng kiểm tra lại. **Không coi phòng đã sẵn sàng chỉ vì sửa thành công, được duyệt mua hoặc xác nhận đã thay**. Theo dõi và hoàn tất bước kiểm tra độc lập.

Nguồn: [chi tiết công việc](../../frontend/src/compact/work.tsx), [chọn kết quả bảo trì](../../frontend/src/compact/maintenance-result-report.tsx), [ảnh và lý do](../../frontend/src/compact/cleaning-completion-report.tsx), [duyệt đề xuất](../../frontend/src/compact/asset-replacement.tsx), [màn tài sản](../../frontend/src/compact/assets.tsx), [kiểm tra sau sửa chữa](../../src/HotelOps.Api/Compact/Services/WorkService.MaintenanceOutcome.cs).

## Ghi nhận kết quả chạy và đọc tài liệu lịch sử

Ghi môi trường, thời điểm, vai trò, chi nhánh, mã công việc/yêu cầu và kết quả thực tế cho từng bước. Nếu chưa thao tác thì ghi **Not Run**; nếu thiếu dữ liệu hoặc quyền thì ghi rõ điểm bị chặn. Không biến kết quả mong đợi thành PASS, không sao chép PASS hoặc số liệu database từ ngày 18/11 sang lần chạy mới.

Các tài liệu lịch sử [6 workflow](6-workflows.md), [kịch bản buổi chiều](kich-ban-6-luong-don-khach-buoi-chieu.md), [kiểm tra từng bước](test-6-luong-tung-buoc.md), [demo bảo trì/vật tư](demo-su-co-bao-tri-va-vat-tu.md), [chuẩn bị dữ liệu](6-workflows-data-preparation.md) và [dữ liệu đã chuẩn bị](6-workflows-test-data.md) giữ nguyên nội dung gốc sau nhãn phạm vi. Các ID, tài khoản, đường dẫn, ảnh và kết quả trong đó chỉ là lịch sử, chưa được xác minh lại cho Compact hiện tại. Không dùng các script dữ liệu cũ để nâng cấp database chỉ vì hướng dẫn lịch sử có liên kết.
