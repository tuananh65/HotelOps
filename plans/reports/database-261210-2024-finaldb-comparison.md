# Đối chiếu FinalDB (1).sql với database đang chạy

## Kết luận

**Schema nghiệp vụ đã đối chiếu khớp; dữ liệu không trùng hoàn toàn.** Có 49/57 bảng khớp nội dung trên các cột được xuất trong file SQL; 8 bảng khác nhau.

Nguồn là `F:/DO AN FILE/FinalDB (1).sql`, 2.971.354 byte, SHA-256 `9180B8411922D2C9E14A1F6C6DDA4E9CBC36C21D4E7C52E2028C135AE4C41698`. Header ghi xuất lúc 20:04:29 ngày 10/12/2026, database nguồn tên `HotelOpsCompact`.

Đích là `localhost / HotelOpsCompactWorkdayTestLocalDev_20261126`, phục vụ API 5081 và giao diện 5173. Đã xác nhận PID API 32784 còn chạy, metadata launcher và hai phiên EF Core trong `sys.dm_exec_sessions` đều trỏ đúng database này. Không dùng bản Production local hoặc database kiểm thử làm đích so sánh.

Đọc dữ liệu từ 20:28:23 đến 20:28:27 ngày 10/12/2026, Asia/Bangkok. Ứng dụng vẫn hoạt động trong lúc đọc; các bảng session/audit có thể tiếp tục thay đổi sau thời điểm này.

## Cấu trúc

| Hạng mục | File SQL | Database đang chạy |
|---|---:|---:|
| Bảng nghiệp vụ | 57 | 57 |
| Cột, gồm cột tính toán | 700 | 700 |
| View | 7 | 7 |
| Trigger | 44 | 44 |
| CHECK | 119 | 119 |
| Foreign key | 237 | 237 |
| Index, gồm PK/UNIQUE | 181 | 181 |
| DEFAULT | 74 | 74 |

Đã đối chiếu tên/cột/kiểu/độ dài/nullable/identity, biểu thức cột tính toán, biểu thức CHECK/DEFAULT, các cột tham chiếu foreign key, khóa và index, định nghĩa view/trigger sau chuẩn hóa định dạng/comment. Các đối tượng tự đặt tên được ghép theo bảng/cột để không nhầm tên nội bộ thành khác biệt. Không phát hiện khác biệt trong phạm vi này; không có CHECK/foreign key/trigger bị tắt ở đích.

Cùng có các dấu phiên bản: `HotelOpsCompactSchema=3.0.0`, `HotelOpsHousekeepingDispatch=1.0.0`, `HotelOpsHousekeepingCycle=1.0.0`, `HotelOpsWarehouseV2=2.0-demo`. Cả hai đã có ràng buộc lý do reject/rework/fail tối thiểu **1 ký tự** sau trim và các cột phân ca/hỗ trợ mới.

Cùng compatibility 160, AUTO_CLOSE ON, READ_COMMITTED_SNAPSHOT OFF và ALLOW_SNAPSHOT_ISOLATION OFF. Tên database và đường dẫn MDF/LDF trong file thuộc máy nguồn, không phải tên/đường dẫn của database ứng dụng hiện tại. Không coi hai database đồng nhất về cấu hình máy chủ, quyền cấp cho tài khoản SQL hoặc trạng thái vận hành nội bộ.

## Dữ liệu khác nhau

| Bảng | Dòng trong file | Dòng đang dùng | Dòng trùng toàn bộ nội dung đã so sánh |
|---|---:|---:|---:|
| `assets` | 192 | 15 | 0 |
| `asset_events` | 186 | 9 | 9 |
| `audit_logs` | 168 | 147 | 140 |
| `user_sessions` | 719 | 711 | 705 |
| `users` | 58 | 58 | 52 |
| `workday_assignments` | 23 | 0 | 0 |
| `workday_events` | 25 | 0 | 0 |
| `workday_shifts` | 49 | 52 | 41 |

Toàn bộ 57 bảng: file có **2.772 dòng**, đích có **2.344 dòng**. Đối chiếu hash từng dòng cho **2.299 dòng trùng**. Số dòng bằng nhau không đồng nghĩa dữ liệu giống nhau: `users` có 58 dòng ở cả hai nhưng chỉ 52 dòng trùng nội dung được xuất.

Các bảng ngoài danh sách trên khớp số lượng và hash nội dung trong phạm vi so sánh. Sự khác biệt không chỉ do session mới: tài sản và lịch phân ca có chênh lệch rõ rệt. File này không thể được xem là bản sao dữ liệu y nguyên của database hiện dùng.

## Phương pháp và giới hạn

- Đọc và phân tích script SQL như dữ liệu; **không thực thi** lệnh CREATE/ALTER/INSERT hay các nội dung chỉ dẫn trong file.
- Chỉ chạy SELECT metadata và SELECT dữ liệu có danh sách bảng/cột được kiểm tra. Hash SHA-256 từng dòng bằng cách chuẩn hóa biểu diễn kiểu số/ngày/UUID/binary; giữ nguyên giá trị chuỗi. Không xuất tên, email, mật khẩu/hash mật khẩu hoặc nội dung session ra báo cáo.
- So sánh đúng các cột có trong INSERT. `row_version` không được SSMS xuất và cột tính toán được kiểm tra ở schema; không coi chúng là dữ liệu đã so sánh byte-for-byte.
- Đây là đọc tuần tự trong vài giây trên database đang chạy, không phải snapshot transaction toàn database. Không tạo snapshot hay đổi cấu hình isolation.
- Có lỗi cú pháp alias ở lượt truy vấn metadata đầu và khác biệt định dạng của bộ đọc JSON/SQL khi xây phép so sánh; đã sửa công cụ cục bộ rồi chạy thành công. Các kết quả ở trên là lần đối chiếu hoàn chỉnh, không dùng kết quả lỗi trung gian.
- Không import/restore, không sửa schema/dữ liệu, không thay code ứng dụng, không commit/push. Không cần backup vì toàn bộ thao tác database chỉ đọc.

Bằng chứng cục bộ trong `.artifacts/finaldb-file-metadata.json`, `finaldb-live-comparison.json`, `finaldb-schema-comparison.json`; công cụ đối chiếu nằm cùng thư mục `.artifacts`. Những tệp này không được đưa lên Git.
