# 4.1 Tài khoản và danh mục

[Mục lục SRS](../SRS_HotelOps.md) · Snapshot và định nghĩa trạng thái theo tài liệu chính.

## 4.1.1 FR-AUTH-001 — Đăng nhập, nhận diện và kết thúc phiên

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người dùng đăng nhập để nhận phiên, tải danh tính/quyền hiện tại và đăng xuất. |
| Tiền điều kiện | Tài khoản có mật khẩu, còn hiệu lực, không bị khóa; login anonymous, me/logout cần phiên. |
| Luồng chính | 1. Gửi username/password. 2. Kiểm tài khoản và hash. 3. Tạo token ngẫu nhiên, lưu token hash/session, trả token và dữ liệu phiên. 4. `me` tải quyền/role hiện tại. 5. Logout thu hồi phiên đang dùng. |
| Thay thế / Ngoại lệ | Sai thông tin tăng bộ đếm; 5 lần sai khóa 15 phút. Phiên hết 8 giờ, revoked, lệch security stamp hoặc tài khoản không hợp lệ bị từ chối. Mật khẩu tạm chỉ được vào các đường host cho phép để đổi mật khẩu. |
| Quy tắc / Validation | Token opaque 64 ký tự hex, không JWT; server kiểm hiệu lực mỗi lần xác thực. Không suy role từ dữ liệu UI tự gửi. |
| Dữ liệu vào → ra | `LoginRequest` → thông tin phiên/token; authenticated context → danh tính/grants; logout → kết quả thu hồi. |
| Quyền | Login anonymous; me/logout yêu cầu session theo controller/host. |
| Trạng thái | **Đầy đủ (source)**; chưa xác minh login live. |
| Nguồn | [src: AuthController](../../src/HotelOps.Api/Compact/Controllers/AuthController.cs), [src: AuthService](../../src/HotelOps.Api/Compact/Services/AuthService.cs), [src: CompactHost](../../src/HotelOps.Api/Compact/CompactHost.cs). |

## 4.1.2 FR-AUTH-002 — Hồ sơ cá nhân và đổi mật khẩu

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người dùng xem/sửa thông tin cá nhân và đổi mật khẩu của chính mình. |
| Tiền điều kiện | Phiên hợp lệ; đổi mật khẩu phải biết mật khẩu hiện tại và mật khẩu tạm chưa hết hạn nếu có. |
| Luồng chính | 1. Đọc profile. 2. Gửi thông tin mới hoặc cặp current/new password. 3. Validate. 4. Cập nhật dữ liệu, audit/security stamp theo loại thay đổi. 5. Trả profile/kết quả. |
| Thay thế / Ngoại lệ | Mật khẩu cũ sai, mật khẩu mới trùng cũ/không đạt policy, email đã dùng, phiên/rowversion không còn hợp lệ bị từ chối. |
| Quy tắc / Validation | Tên trim dài 1–200; email tối đa 254 và đúng định dạng; điện thoại tối đa 30 và qua PhoneAttribute. Không dùng profile để đổi role, membership hoặc người dùng khác. Policy mật khẩu do `AccountPasswordPolicy` sở hữu. |
| Dữ liệu vào → ra | Profile update, current/new password → profile hoặc kết quả thay đổi; không trả PasswordHash/SecurityStamp. |
| Quyền | Chính user từ authenticated actor; không yêu cầu quyền quản trị cho sửa profile bản thân. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: AuthService](../../src/HotelOps.Api/Compact/Services/AuthService.cs), [src: AccountManagementService](../../src/HotelOps.Api/Compact/Services/AccountManagementService.cs), [src: personal-profile.tsx](../../frontend/src/compact/personal-profile.tsx). |

## 4.1.3 FR-AUTH-003 — Quản lý vòng đời tài khoản

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người quản trị được cấp quyền tìm/xem/tạo/sửa/kích hoạt/vô hiệu tài khoản và yêu cầu reset mật khẩu. |
| Tiền điều kiện | Quyền toàn cục phù hợp; branch/department/role đầu vào hợp lệ. Reset cần email khả dụng và xác thực lại mật khẩu admin. |
| Luồng chính | 1. Lấy danh sách/chi tiết/creation-options. 2. Gửi dữ liệu account. 3. Kiểm username, email, branch và role. 4. Ghi user cùng liên kết và invitation khi tạo. 5. Với activate/deactivate/reset, kiểm trách nhiệm đang giữ, cập nhật trạng thái và audit. |
| Thay thế / Ngoại lệ | Username/email trùng, thiếu email invitation, tự deactivate/reset, admin cuối cùng, user có assignment hoặc interval đang mở bị chặn theo thao tác. Reset thiếu email provider trả `EMAIL_NOT_CONFIGURED`; gửi mail không đồng nghĩa người nhận đã nhận. |
| Quy tắc / Validation | Username trim 1–100; password qua policy; giữ admin khả dụng cuối cùng. Reset yêu cầu account/employment ACTIVE, có cooldown, tạo mật khẩu tạm có hạn 24 giờ; không ghi mật khẩu đó trong tài liệu/log bàn giao. Không có hard delete user qua endpoint này. |
| Dữ liệu vào → ra | Create/update account, version, command/reason, admin password khi reset → account summary/detail hoặc trạng thái reset. |
| Quyền | `USER_VIEW` cho đọc; `USER_MANAGE` cho tạo/sửa/trạng thái/reset; service kiểm thêm quyền và role cấp ban đầu. |
| Trạng thái | **Đầy đủ (source)** cho quản lý; delivery email được mô tả có điều kiện tại FR-AUTH-005. |
| Nguồn | [src: UsersController](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs), [src: UserService](../../src/HotelOps.Api/Compact/Services/UserService.cs), [src: AccountManagementService](../../src/HotelOps.Api/Compact/Services/AccountManagementService.cs). |

## 4.1.4 FR-AUTH-004 — Membership, role assignment và grant

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Quản trị viên quản lý quyền truy cập chi nhánh, quan hệ công tác, role có hiệu lực và permission của role. |
| Tiền điều kiện | User/role/branch tồn tại; quyền quản trị phù hợp; việc thu hồi không phá trách nhiệm đang mở. |
| Luồng chính | 1. Đọc role permissions. 2. Thêm/revoke membership hoặc role assignment. 3. Hoặc thay grant list của role. 4. Kiểm dependency, hiệu lực và scope. 5. Ghi thay đổi/audit. |
| Thay thế / Ngoại lệ | Role inactive, user không đủ điều kiện ở branch, assignment đang hoạt động hoặc vai trò còn lịch PLANNED/WORKING chặn thay đổi tương ứng. Không sửa grant của SYS_ADMIN qua ConfigureRole. |
| Quy tắc / Validation | Membership kind thuộc BRANCH_ACCESS/EMPLOYMENT/DEPARTMENT_AUTHORITY. SYS_ADMIN phải là assignment toàn cục bền vững, không expiresAt. Access không tự biến DEPARTMENT thành quyền thao tác; role grant không vượt các hard guard nghiệp vụ. |
| Dữ liệu vào → ra | MembershipRequest, UserRoleRequest, GrantRequest[], version → liên kết/grants hiện tại; giữ lịch sử thu hồi. |
| Quyền | `USER_MANAGE` cho membership; `ROLE_MANAGE` cho role/grants. |
| Trạng thái | **Đầy đủ (source)**; grant trên DB target chưa đối chiếu. |
| Nguồn | [src: UserService](../../src/HotelOps.Api/Compact/Services/UserService.cs), [src: Access](../../src/HotelOps.Api/Compact/Security/Access.cs), [src: role-permissions.tsx](../../frontend/src/compact/role-permissions.tsx). |

## 4.1.5 FR-AUTH-005 — Invitation và quên mật khẩu qua email

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Quản trị xem/gửi lại invitation; người nhận thiết lập mật khẩu; người dùng yêu cầu khôi phục khi quên. Worker gửi email theo cấu hình. |
| Tiền điều kiện | Tài khoản/email hợp lệ; gửi lại cần invitation đã phát hành; setup cần token còn hiệu lực và khớp fingerprint. |
| Luồng chính | 1. Tạo invitation cùng tài khoản hoặc gửi lại. 2. Worker claim delivery và gửi thư. 3. Người dùng mở setup-password, gửi token/new password. 4. Kiểm token/hash/expiry, đổi mật khẩu, đánh dấu đã dùng. 5. Forgot tạo luồng khôi phục phù hợp nếu account đủ điều kiện. |
| Thay thế / Ngoại lệ | Token sai/hết hạn/đã dùng/thu hồi hoặc password fingerprint thay đổi bị từ chối; resend không dùng để kích hoạt account đã hoàn tất. Forgot dùng phản hồi không tiết lộ account; cooldown 5 phút trong service. Provider chưa cấu hình/gửi thất bại được phản ánh ở delivery, không giả hoàn thành. |
| Quy tắc / Validation | Setup token 64 hex. Invitation ban đầu 24 giờ; forgot token 30 phút. Token lưu hash và dạng protected cho delivery, không public trong account DTO. Policy mật khẩu và rate limit vẫn áp dụng. |
| Dữ liệu vào → ra | userId/resend, token/new password hoặc thông tin forgot → status/kết quả chung; worker lưu attempts/lease/next-attempt/delivery status. |
| Quyền | Status `USER_VIEW`, resend `USER_MANAGE`; setup/forgot anonymous. |
| Trạng thái | **Một phần** ở cấp tích hợp: code/API/worker có, SMTP/đường email khác tùy cấu hình, chưa gửi thư thực tế. |
| Nguồn | [src: AccountInvitationService](../../src/HotelOps.Api/Compact/Services/AccountInvitationService.cs), [src: InvitationDeliveryWorker](../../src/HotelOps.Api/Compact/Services/InvitationDeliveryWorker.cs), [src: InvitationsController](../../src/HotelOps.Api/Compact/Controllers/InvitationsController.cs). |

## 4.1.6 FR-CAT-001 — Cấu trúc khách sạn

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Quản trị danh mục quản lý branches, departments, locations, room-types và rooms; người có quyền xem tra cứu trong phạm vi. |
| Tiền điều kiện | Resource thuộc whitelist; branch bắt buộc cho resource scoped; các liên kết tồn tại và cùng phạm vi theo mapping/guard. |
| Luồng chính | 1. Chọn resource/branch. 2. Đọc trang danh mục. 3. Tạo hoặc cập nhật fields cho phép. 4. Validate tên/kiểu/liên kết/version. 5. Lưu và trả resource. |
| Thay thế / Ngoại lệ | Resource lạ, field không cho ghi, null vượt mapping, chuỗi quá dài, tên trùng, branch mismatch hoặc stale version bị chặn. DependencyGuard kiểm trước deactivate. |
| Quy tắc / Validation | Catalog chỉ sửa mô tả phòng/cấu trúc, không sửa lifecycle phòng. Branch timezone phải là timezone hợp lệ, không đổi khi còn trách nhiệm lịch ca. Không xóa lịch sử bằng deactivate. |
| Dữ liệu vào → ra | resource, branchId, page/size; fields + rowVersion → Page/resource scalar. Size clamp 1–100. |
| Quyền | Đọc `ROOM_VIEW` hoặc quyền ghi tương ứng; ghi `MASTER_DATA_MANAGE`; áp dụng scope theo resource. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: CatalogService](../../src/HotelOps.Api/Compact/Services/CatalogService.cs), [src: DependencyGuard](../../src/HotelOps.Api/Compact/Services/DependencyGuard.cs), [src: CatalogController](../../src/HotelOps.Api/Compact/Controllers/CatalogController.cs). |

## 4.1.7 FR-CAT-002 — Danh mục vật tư, tài sản, tham chiếu và role

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người được cấp quyền quản lý warehouses/items/stock-policies/references/assets/roles/permissions qua catalog. |
| Tiền điều kiện | Resource và fields thuộc `CatalogService.Resources`; quyền đọc/ghi tương ứng, branch khi cần. |
| Luồng chính | 1. Đọc danh mục. 2. Tạo/cập nhật field cho phép. 3. Kiểm đơn vị, uniqueness/dependency, rowversion. 4. Lưu/audit và trả record. |
| Thay thế / Ngoại lệ | Không tạo permission mới qua catalog; không sửa fixed operational levels/BRANCH_CONTACT qua form generic. Không đổi base unit của item đã có lịch sử chứng từ; không thay vị trí/condition tài sản đã tồn tại qua catalog. |
| Quy tắc / Validation | Một warehouse hoạt động trong branch theo guard. BaseUnitId phải là UOM gốc hoạt động. Role code không đổi sau tạo. Đi theo asset action cho move/condition; đi theo FR-SUP/INV cho định mức/lifecycle thay vì gộp mọi cấu hình vào catalog. |
| Dữ liệu vào → ra | resource, branchId, fields/rowVersion → danh mục/page/resource; không trả các trường credential bị Output loại. |
| Quyền | Kho/hàng/policy: `INVENTORY_VIEW`/`ITEM_MASTER_MANAGE`; assets: `ASSET_VIEW`/`ASSET_MANAGE`; references: `ROOM_VIEW`/`MASTER_DATA_MANAGE`; roles/permissions: `ROLE_MANAGE`. |
| Trạng thái | **Đầy đủ (source)** trong whitelist, không phải CRUD tùy ý cho mọi bảng. |
| Nguồn | [src: CatalogService](../../src/HotelOps.Api/Compact/Services/CatalogService.cs), [src: ApiSupport](../../src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs), [src: catalog-specs.ts](../../frontend/src/compact/catalog-specs.ts). |

## 4.1.8 FR-CAT-003 — Lựa chọn ngữ cảnh làm việc

| Thuộc tính | Đặc tả |
|---|---|
| Mô tả / Actor | Người dùng tải option cần cho workspace và lựa chọn chi nhánh/ngữ cảnh UI. |
| Tiền điều kiện | Đã xác thực; server xác định role/grant/membership hiện hành. |
| Luồng chính | 1. Shell gọi workspace/options. 2. Service lọc dữ liệu theo quyền. 3. Trả option để màn hình lập form/menu và lọc chi nhánh. |
| Thay thế / Ngoại lệ | Không có option/quyền thích hợp thì UI không có lựa chọn tương ứng; option đã tải không bảo đảm command sau đó được phép nếu quyền thay đổi. |
| Quy tắc / Validation | Không dùng lựa chọn branch ở trình duyệt như bằng chứng cấp quyền; mọi command kiểm lại phía API. |
| Dữ liệu vào → ra | Context của phiên → tập lựa chọn workspace; shape do WorkspaceService trong file controller sở hữu. |
| Quyền | Authenticated và bộ lọc Access trong WorkspaceService; không có grant chung bỏ qua scope. |
| Trạng thái | **Đầy đủ (source)**. |
| Nguồn | [src: WorkspaceController](../../src/HotelOps.Api/Compact/Controllers/WorkspaceController.cs), [src: app.tsx](../../frontend/src/compact/app.tsx). |
