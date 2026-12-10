# Kiểm chứng tài liệu kiểm thử

Status: DONE_WITH_CONCERNS

Giữ nguyên 1.307 ID/kết quả lịch sử; ca mới NOT RUN/Pending. Baseline lịch sử chưa xác minh. Đối chiếu source 5495c8503497d70d4d0e9b7282581468d783dbea.

| Workbook | Ca lịch sử | Ca mới | Công thức/cache giữ nguyên | XML/styles/history |
| --- | ---: | ---: | ---: | --- |
| Report-5.1_Unit_Test_Completed.xlsx | 500 | 6 | 457 | Passed |
| Report-5.2_Integration_Test_Completed.xlsx | 608 | 185 | 264 | Passed |
| Report-5.3_System_Test_FRs_Completed.xlsx | 158 | 18 | 265 | Passed |
| Report-5.4_System_Test_NFRs_Completed.xlsx | 41 | 7 | 0 | Passed |

Quét đủ 1307 ca; 180 ca được liên kết đặc tả thay thế. Before/after từng ô, evidence và danh sách ca: [test-changes.json](test-changes.json).

20 source findings có ca hồi quy, giữ OPEN_SOURCE. TEST-03 vẫn UNVERIFIED; TEST-08 chỉ khớp số liệu lịch sử, không xác minh thực thi.

Build: Not Run (không sửa source). Kiểm tra cấu trúc: Passed. Ca nghiệp vụ/API/DB/browser mới: Not Run. Không có engine tính lại Excel; cache giữ nguyên, không tuyên bố đã tính lại.

Còn mở: archive harness/seed/coverage; BUS-S03 PM-only hay recurring OPERATIONAL; DATA-S02 định nghĩa LOW; FE-S02 timezone ngày báo cáo.
