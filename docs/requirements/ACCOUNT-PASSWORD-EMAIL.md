# Quản lý tài khoản và mật khẩu tạm qua email

## Cập nhật form Admin — 30/11/2026, 22:00

Theo yêu cầu mới của người dùng, form Compact **Nhân sự & truy cập → Quản lý → Đặt lại mật khẩu** luôn dùng Gmail/Google Workspace cho lần gửi này. Quyết định này thay thế lựa chọn SMTP/Gmail trên giao diện được ghi trong phần trước đó bên dưới.

- Bỏ checkbox chọn Gmail, dòng người gửi mặc định và ô nhập Gmail của Admin. Frontend lấy email từ hồ sơ tài khoản Admin đang đăng nhập (`auth/me`), cắt khoảng trắng đầu/cuối và gửi qua trường `gmailAddress` hiện có; không lấy email người nhận hoặc hard-code địa chỉ gửi. Chấp nhận định dạng email tên miền riêng để dùng Google Workspace, không giới hạn đuôi `gmail.com`.
- Thiếu email hoặc email sai định dạng trên hồ sơ Admin: thông báo cần cập nhật hồ sơ và khóa nút gửi. Địa chỉ đúng định dạng chưa chứng minh tài khoản thuộc Google Workspace; email gửi phải thực sự sử dụng Gmail/Workspace và mã phải thuộc chính tài khoản đó.
- Ô `gmailAppPassword` luôn hiển thị, bắt buộc, đổi nhãn thành **Mã xác nhận**. Chú thích nói rõ đây là mật khẩu ứng dụng Gmail 16 ký tự, không phải OTP hoặc mật khẩu đăng nhập Gmail. Không thay validation 16 ký tự của backend.
- Đổi nhãn `adminPassword` thành **Mật khẩu tài khoản admin**. Giữ email người nhận chỉ đọc, lý do, row version, quyền SYS_ADMIN, thời hạn mật khẩu tạm và các guard hiện có. Xóa hai ô mật khẩu sau mỗi lần gửi, không lưu credentials trong browser storage.
- Chỉ thay cách chọn người gửi trên frontend; API/SMTP mặc định vẫn giữ tương thích cho các client hiện có. Việc ẩn ô sender không phải ràng buộc authorization mới trên API.

Kiểm thử trình duyệt tự động cho form tại `frontend/tests/compact-admin-email-reset.mjs` dùng Vite Development đang chạy (`UX_BASE`, mặc định `http://127.0.0.1:5173`) và chặn toàn bộ request API; không gửi thư thật hoặc thay đổi database. Chạy tại `frontend`: `node --test tests/compact-admin-email-reset.mjs`. Script kiểm thử trên runtime chạy riêng, không tham gia suite unit `*.test.mjs`. Kiểm chứng inbox cần tài khoản Gmail/Workspace thực và thao tác gửi được người dùng chỉ định riêng.

## Cập nhật UC-167 trước thay đổi form — 30/11/2026

Theo yêu cầu trực tiếp của Owner, đối chiếu `D:/Downloads/Report-3_SRS.md` (UC-001, UC-005, UC-167, GBR-192, MSG14/36/37). Các mục bên dưới phần này là lịch sử ngày 22/11; cập nhật này thay thế yêu cầu bắt buộc Gmail trên form. Đối với Forgot Password, yêu cầu hiện tại thay thế quyết định recovery bằng token trong Change Notes ngày 25/11.

- Người gửi SMTP mặc định là **HotelOps <founder@blackgrid.site>**. Địa chỉ này không đồng nghĩa đã có quyền gửi: provider phải xác thực/cho phép sender.
- Reuse `IPasswordResetEmail` / `PasswordResetEmail`, DI và `POST /api/v2/users/{id}/reset-password` hiện có. Không thêm transport, writer hoặc schema mới.
- Backend yêu cầu cả `USER_MANAGE` và vai trò `SYS_ADMIN` toàn hệ thống còn hiệu lực. Giữ guard không reset chính mình, tài khoản không hoạt động, thiếu email, row version, cooldown 60 giây và quản trị viên cuối cùng.
- Form dùng SMTP đã cấu hình mặc định, hiển thị người nhận chỉ đọc và yêu cầu mật khẩu Administrator cùng lý do 10–2000 ký tự. Có thể chọn Gmail/Workspace cho riêng request; lúc đó sender là tài khoản Gmail được xác thực, không giả mạo địa chỉ mặc định. Khi thiếu SMTP và chưa chọn Gmail, nút gửi bị khóa.
- Backend trả `emailConfigured` và `emailSender` trong account detail; không trả SMTP username/password. Các ô mật khẩu được xóa sau mỗi lần submit; credentials không vào browser storage, database hoặc audit.
- Giữ transaction Serializable, kiểm tra row version trước gửi, audit cùng transaction, mật khẩu tạm 24 giờ và thu hồi session. SMTP lỗi thì transaction không commit. SMTP đã nhận nhưng SQL commit thất bại vẫn báo lỗi; không tự retry và không thể thu hồi email đã gửi.
- Forgot Password chỉ hiển thị MSG14. Endpoint cũ cũng trả hướng dẫn giống nhau, không lookup tài khoản, tạo token hoặc gửi thư. Những recovery token cũ có `CreatedBy == UserId` (do chính luồng anonymous cũ tạo) không được gửi hoặc sử dụng nữa; giữ nguyên các hàng dữ liệu. Invitation tạo tài khoản bởi Administrator vẫn giữ luồng riêng hiện có.
- File SRS được cung cấp kết thúc ở tiêu đề `V.3 Other Requirements`, chưa có nội dung bảng `SYS-PAR-05/22`. UC và mô tả field xác nhận 24 giờ; cooldown 60 giây được giữ từ canonical implementation, chưa tuyên bố đã đối chiếu giá trị SYS-PAR-22.

### Cấu hình gửi thư

Development dùng .NET User Secrets của project `src/HotelOps.Api`; Production dùng environment/Secret Manager. Không ghi credentials vào appsettings, Git, chat hoặc command history. Các khóa:

| Khóa | Giá trị |
|---|---|
| `PasswordResetEmail:Host` | SMTP host thực tế của provider, không phải URL |
| `PasswordResetEmail:Port` | Cổng STARTTLS của provider; mặc định 587, không hỗ trợ implicit TLS 465 |
| `PasswordResetEmail:From` | Mặc định `founder@blackgrid.site`; chỉ override bằng sender được provider cho phép |
| `PasswordResetEmail:Username` | Tài khoản SMTP được cấp |
| `PasswordResetEmail:Password` | SMTP/app password lưu trong secret store |

Tên biến môi trường tương ứng dùng `__`, ví dụ `PasswordResetEmail__Host`. Không mặc định coi blackgrid.site là Gmail. Không cần cấu hình `Email:*` của invitation để dùng UC-167; hai luồng hiện có dùng cấu hình riêng. Khởi động lại backend sau khi đổi secrets/environment.

Lỗi `EMAIL_NOT_CONFIGURED`: kiểm tra đủ host/port/sender/username/password. `PASSWORD_EMAIL_FAILED`: kiểm tra provider authentication, sender authorization, STARTTLS và mạng. `PASSWORD_EMAIL_TIMEOUT`: thời gian gửi vượt 15 giây. Không tắt kiểm tra certificate. UI báo mật khẩu chưa đổi khi SMTP thất bại; HTTP 500 sau SMTP cần kiểm tra trạng thái trước khi thử lại.

### Kiểm chứng

`PasswordResetEmailTests` sử dụng transport giả, kiểm tra sender, recipient, TLS, cấu hình không hợp lệ, Gmail tùy chọn, lỗi SMTP/timeout/cancellation, không retry, không lộ lỗi transport và MSG14 không truy cập database. `AccountManagementTests` có bài integration rollback/session/hash chỉ chạy khi cấu hình database test riêng qua `HOTELOPS_ACCOUNT_TEST`; skipped không phải passed.

`frontend/tests/compact-account-management.mjs` kiểm tra form Gmail tùy chọn và SMTP mặc định, intercept reset requests; cần runtime, browser dependencies và tài khoản test riêng. Không dùng kết quả unit test để tuyên bố gửi email thật thành công. Real SMTP vẫn cần provider/credentials, database và tài khoản test riêng, recipient được chỉ định; SMTP acceptance và inbox delivery phải được ghi nhận riêng.

Kết quả local ngày 30/11/2026:

- `dotnet build HotelOps.slnx`: PASS, 0 warnings, 0 errors.
- `dotnet test HotelOps.slnx --no-build --no-restore`: 325 PASS, 0 FAIL, 30 SKIP; có 17 trường hợp test mới của transport/MSG14. Integration SQL bị skip; không suy ra rollback hay authorization SQL đã được kiểm chứng runtime.
- `node --check frontend/tests/compact-account-management.mjs`: PASS (chỉ syntax của script).
- `npm ci` dùng cache ghi được trong `artifacts/uc167/npm-cache` vẫn lỗi EACCES khi tải package từ registry. `npm run build`: FAIL vì chưa có `tsc`. Browser tests chưa chạy.
- Không chạy API trên database thật, không gửi SMTP thật, không xác minh inbox. Không thay schema, migrate, seed, reset tài khoản thực, commit, push hoặc deploy.
- Khác biệt hành vi được áp dụng theo SRS/yêu cầu hiện tại: reset giới hạn Administrator, lý do do người dùng nhập, Gmail là tùy chọn và Forgot Password trở về MSG14. Không tuyên bố source giữ nguyên hành vi recovery cũ.

Files thay đổi trong đợt này:

- `src/HotelOps.Api/Compact/Services/PasswordResetEmail.cs`
- `src/HotelOps.Api/Compact/Services/AccountManagementService.cs`
- `src/HotelOps.Api/Compact/Services/AccountInvitationService.cs`
- `src/HotelOps.Api/Compact/Services/InvitationDeliveryWorker.cs`
- `src/HotelOps.Api/Compact/Contracts/InvitationContracts.cs`
- `frontend/src/compact/account-management.tsx`
- `frontend/src/compact/reset-password-form.tsx`
- `frontend/src/compact/forgot-password.tsx`
- `frontend/tests/compact-account-management.mjs`
- `tests/HotelOps.Compact.Tests/PasswordResetEmailTests.cs` (mới)
- `docs/requirements/ACCOUNT-PASSWORD-EMAIL.md`

## Lịch sử yêu cầu ngày 22/11/2026

Yêu cầu ngày 22/11/2026 mở rộng UC-005: chỉnh họ tên/email/điện thoại; reset mật khẩu được gửi đến email đã lưu thay cho hiển thị mật khẩu trên giao diện. Không thay đổi role/permission/schema.

Quản lý tài khoản hiển thị thông tin hiện tại và các vai trò/phạm vi còn hiệu lực. Thu hồi dùng các endpoint cũ, giữ nguyên kiểm tra ca làm việc/công việc đang giao và quản trị viên cuối cùng.

Reset yêu cầu USER_MANAGE, xác nhận mật khẩu của người quản trị, lý do và rowVersion hiện tại. Không reset chính mình, tài khoản ngừng hoạt động/ngừng làm việc, thiếu email, hoặc quản trị viên cuối cùng. Mật khẩu được sinh ngẫu nhiên 24 ký tự, chỉ tồn tại rõ trong bộ nhớ và email, có hiệu lực 24 giờ. Thu hồi mọi session, thay security stamp và buộc đổi mật khẩu khi đăng nhập; không ghi mật khẩu vào API/audit/log.

## Form gửi Gmail dùng chung

Theo quyết định tiếp theo ngày 22/11/2026, dùng form Gmail ngay trong **Nhân sự & truy cập → Quản lý → Đặt lại mật khẩu**. Người nhận tự lấy từ email tài khoản, không cho đổi sang địa chỉ khác trong form. Admin nhập Gmail (hoặc Google Workspace), mật khẩu ứng dụng Gmail và mật khẩu HotelOps để xác nhận. Lý do audit được ghi tự động từ thao tác xác nhận.

Không cần cấu hình SMTP trên máy chủ để sử dụng form này. Backend cố định `smtp.gmail.com:587` với STARTTLS và dùng địa chỉ Gmail nhập vào làm người gửi/tên đăng nhập SMTP. Thông tin Gmail chỉ tồn tại trong request/bộ nhớ, không lưu database, cấu hình, browser storage hoặc audit; các ô mật khẩu được xóa sau mỗi lần gửi. Khi triển khai qua mạng phải dùng HTTPS để bảo vệ dữ liệu gửi tới API.

Gmail cần [mật khẩu ứng dụng và xác minh 2 bước](https://support.google.com/accounts/answer/185833?hl=vi); một số tài khoản tổ chức có thể bị chặn chức năng này. Form có liên kết tạo mật khẩu ứng dụng. SMTP sử dụng [máy chủ/cổng do Google công bố](https://developers.google.com/workspace/gmail/imap/imap-smtp?hl=en). Không dùng mật khẩu Gmail thông thường.

Thay đổi form chỉ kiểm tra build theo yêu cầu người dùng, không chạy lại bộ test hoặc gửi thư thật. Các kiểm thử thành công trước đó thuộc luồng SMTP cấu hình trên máy chủ, không chứng minh Gmail đã gửi thành công.

## Cấu hình SMTP local tùy chọn cho API cũ

Kiểm tra ban đầu: chưa có mail service hay khóa SMTP trong User Secrets/environment được kiểm tra. Không tự tạo tài khoản gửi mail hoặc dùng địa chỉ giả.

Lưu các khóa sau bằng **Manage User Secrets** của `src/HotelOps.Api`, hoặc cấu hình môi trường tương ứng; không đặt mật khẩu thật vào appsettings được commit:

| Khóa User Secrets | Giá trị cần cung cấp |
|---|---|
| `PasswordResetEmail:Host` | Máy chủ SMTP của nhà cung cấp |
| `PasswordResetEmail:Port` | Cổng STARTTLS, mặc định 587 |
| `PasswordResetEmail:From` | Địa chỉ người gửi đã được nhà cung cấp cho phép |
| `PasswordResetEmail:Username` | Tên đăng nhập SMTP |
| `PasswordResetEmail:Password` | Mật khẩu ứng dụng hoặc mật khẩu SMTP |

Ví dụ tên biến môi trường: `PasswordResetEmail__Host`. Không dán mật khẩu vào chat, log hay dòng lệnh có lưu lịch sử. Khởi động lại API sau khi cập nhật cấu hình môi trường. TLS luôn được yêu cầu và chứng thư được kiểm tra mặc định. Transport dùng STARTTLS; không dùng cổng SMTPS 465. Theo [tài liệu Microsoft](https://learn.microsoft.com/en-us/dotnet/api/system.net.mail.smtpclient.enablessl?view=net-10.0), SmtpClient không hỗ trợ TLS bắt đầu ngay trên cổng 465.

Khi request không cung cấp Gmail và máy chủ cũng thiếu cấu hình, API trả 503 EMAIL_NOT_CONFIGURED và giữ nguyên mật khẩu. Gmail nhập thiếu hoặc sai định dạng bị từ chối trước khi đổi mật khẩu. Lỗi SMTP/timeout cũng rollback thay đổi. API thành công nghĩa là máy chủ SMTP đã chấp nhận thư, không bảo đảm thư đã vào inbox (nhà cung cấp vẫn có thể bounce/lọc spam).

## Giao dịch và giới hạn

SQL và SMTP không có giao dịch phân tán chung. Backend kiểm tra và SaveChanges trong transaction, gửi mail với timeout 15 giây, rồi commit. Lỗi gửi mail không thay đổi mật khẩu/phiên/audit. Trường hợp hiếm SQL commit thất bại sau khi SMTP nhận thư có thể tạo thư chứa mật khẩu không sử dụng được; thao tác vẫn báo lỗi và quản trị viên cần thực hiện lại. Không tự động thử lại để tránh gửi lặp.

Kiểm thử reset có ghi dữ liệu chỉ chạy trên database sao chép `HotelOpsCompactWorkdayTestAccount...`, với transport giả nhận mật khẩu trong bộ nhớ; không gửi email hoặc reset mật khẩu nhân viên thật. Kiểm thử giao diện chặn các request ghi. Đối chiếu gửi đến inbox thật cần cấu hình SMTP hợp lệ và một người nhận kiểm thử được chỉ định.
