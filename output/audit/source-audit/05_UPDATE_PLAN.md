# Kế hoạch cập nhật sau audit

Đây là đề xuất, chưa sửa source/output gốc. Không yêu cầu khôi phục behavior cũ đã bị quyết định mới thay thế.

| Ưu tiên | Phạm vi | Chỉnh sửa cụ thể | Tiêu chí kiểm chứng |
|---|---|---|---|
| P0 | Hoàn tất audit | Đọc các file còn INVENTORIED/PARTIAL, sơ đồ full size và đối chiếu từng test expected result | Coverage ledger không còn gap chưa giải thích; không lấy indexing thay semantic review |
| P1 | Source asset/notification | Repair guard theo lần hỏng; pagination overdue worker không bỏ đói các mục sau500 | Fixture hỏng lần2 + worker >500; không giảm guard quyền |
| P1 | Source inventory | Derive ISSUE đồng bộ GBR111; LOW theo định nghĩa tồn khả dụng | Same approver/noncreator case, reserved/expired/batch cases |
| P1 | Report3 SRS | UC058/084/138/139/153/154; actor maintenance staff, automatic shift, actual receipt, refill, delayed return | Đối chiếu approved notes, service/actions/permissions và state transitions |
| P1 | Report4 SDS | Thay package legacy; 3 workers; schema57/234/116; invitation and inventory lifecycle | Mỗi class/route/table có nguồn; ảnh và caption cùng baseline |
| P1 | Test Report5 +4 XLSX | Phân loại SQL tests, sửa expected flow cũ; bổ sung quyền maintenance và anonymous setup/recovery | Mỗi PASS có run ID/log/fixture; giữ kết quả lịch sử, ghi run mới riêng |
| P2 | Docs srs/sds + ERD | Cardinality workflow/document, computed base_qty; gỡ link advisory UI cũ | Unique/nullable/type đối chiếu DDL, mapping; không sửa snapshot lịch sử |
| P2 | compact-ux.md, guides | Đánh dấu phần đầu refill/return đã superseded; phiên bản guide mới | Actor, menu và trạng thái khớp giao diện hiện hành |
| P2 | Tooling/operations | Sửa lint config; xác minh tuyến migration V2; liên kết coverage artifacts | CI/lint chạy thật; diễn tập DB disposable, không tự chạy lên DB hiện tại |

Trước bất kỳ sửa source nào: xác định requirement được chấp thuận, test tái hiện, quyền/branch/transaction bị ảnh hưởng. Không đổi database/schema hoặc push trong phạm vi audit này.
