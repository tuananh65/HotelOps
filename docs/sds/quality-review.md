# 14. Bước 4 — kiểm tra chất lượng SRS/SDS

[SRS](../SRS_HotelOps.md) · [SDS](../SDS_HotelOps.md) · [Kết quả máy kiểm tra](validation.json) · [Mermaid SDS](diagram-validation.json) · [Mermaid SRS](../srs/diagram-validation.json).

## 14.1 Phạm vi và snapshot

Ngày 27/11/2026, Asia/Bangkok. Tác giả: Codex – sinh tự động từ mã nguồn. Baseline cuối: `ef653aae11d6ece87f7cf7a197d972babb8c97a7`, nhánh main. Khảo sát Bước 1 tại `189630a48290dfac867e80fb39e5b119577b0686` vẫn được giữ nguyên như hồ sơ lịch sử.

Delta giữa hai commit chỉ có `.github/workflows/ci.yml` và `frontend/tests/compact-request-config.test.mjs`: thêm cài Chromium trong CI, bỏ đường dẫn Edge Windows hard-code trong test. Đã đọc diff; không có thay đổi controller/service/contract/entity/SQL/frontend production. Các bảng inventory được tái đối chiếu với source; không suy bản test mới đã PASS. Local/remote main được kiểm read-only cùng hash mới trong phiên.

## 14.2 Kết quả đối chiếu

| Hạng mục | Kết quả / phạm vi |
|---|---|
| FR/NFR | 49 FR + 18 NFR; mỗi mục có owner thiết kế và nguồn, không thêm FR giả cho utility/demo cũ |
| API hiện hành | 164/164 method + route template khớp controller source, có bảng request/response/role/lỗi và ít nhất một FR |
| Controller legacy | 512/512 khai báo có trong phụ lục và được đánh dấu không đăng ký runtime; 510 liên hệ FR theo năng lực, 2 ngoại lệ ngoài FR bên dưới |
| Compact DB | 57 table + 6 view; scalar EF được đối chiếu cột CREATE/ADD, mỗi table có dictionary và ledger constraint/index |
| database/patches | 10/10 bảng CREATE và toàn bộ 27 bảng tạo/tham chiếu có dictionary; 17 bảng nền dùng mapping EF với giới hạn nguồn SQL gốc |
| Frontend | 32 ngữ cảnh màn hình; 359/359 TSX được SRS kiểm kê và phân biệt reachable/legacy/helper; không gọi 359 file là 359 màn hình |
| Mermaid | 14 sơ đồ SDS và 5 sơ đồ SRS có parse/render evidence; so hash block với bản cuối, đã xem preview mới; không phải browser test ứng dụng |
| Link và cấu trúc | Kiểm local links/anchor, số heading, mục lục, lịch sử v1.0/ngày/tác giả/hash và giới hạn 800 dòng/file; số chi tiết trong validation.json |
| Snapshot và phạm vi sửa | Kiểm HEAD, tracked/staged diff; tác vụ tài liệu chỉ tạo/cập nhật docs, không sửa product code/config/SQL |

Đã sửa các vấn đề phát hiện khi kiểm: tên cột vật lý trong ERD, parser kiểu datetime2, permission lịch bảo trì là PM_MANAGE, nhãn Mermaid chồng/cắt và dấu phân tách không hợp lệ trong sequence. Sơ đồ được render lại sau chỉnh sửa, không giữ kết quả parse của bản lỗi làm bằng chứng bản cuối.

## 14.3 Ngoại lệ và giới hạn chưa đóng

1. **Điều kiện “mọi controller có FR” chỉ đạt đầy đủ cho runtime Compact.** Hai endpoint cũ `/api/health/database` và `/WeatherForecast` là utility/demo ngoài FR nghiệp vụ. Chúng vẫn được kiểm kê; không gán ngẫu nhiên một FR để tạo 100% giả. 510 ánh xạ legacy còn lại là đối chiếu năng lực, không cam kết tương đương quyền/field/hành vi.
2. **Physical catalog cuối chưa được kiểm chứng.** SQL động/guard/mode/patch ngoài chain và 17 bảng nền legacy thiếu CREATE gốc không cho phép khẳng định tất cả default/constraint cuối như live database. Dictionary trình bày bằng chứng hiện có; cần catalog hoặc replay được phép để đóng OI-02/OI-03.
3. **Không có kết quả chạy ứng dụng trong tác vụ này.** Build Not Run; application tests Not Run; API/DB/application browser Not Run. Các test sẵn có được dẫn nguồn. CI cũ trong ảnh failing; CI của commit mới chưa xác minh.

Do đó đây là **kiểm tra tài liệu source có các ngoại lệ công khai**, không phải PASS mọi tiêu chí nghiệm thu hệ thống hay schema live. Toàn bộ 13 [Open Issues](appendices.md#134-open-issues) được giữ để chốt baseline: legacy, target DB/chain, grants, OPERATIONAL, ca/vật tư, deployment/CI, email/AI, fixture tests, artifacts, timezone/currency, API contract và runtime/binary acceptance.

## 14.4 Tệp bàn giao và thao tác không thực hiện

Tài liệu chính: [SRS_HotelOps.md](../SRS_HotelOps.md), [SDS_HotelOps.md](../SDS_HotelOps.md), [khảo sát](../_analysis-notes.md). Chi tiết SDS nằm trong thư mục sds, có catalog JSON, traceability và ảnh preview Mermaid; mục lục chính dẫn tới từng nhóm. File tạm dùng tạo/kiểm được dọn sau khi lưu kết quả.

Không commit/push/deploy, không đổi branch, không chạy migration/seed/restore, không sửa mã để làm CI xanh. Kết thúc tại Bước 4; các thay đổi của phiên khác và artifact/report đã tồn tại được giữ nguyên.
