# Chẩn đoán tồn khả dụng

Status: DONE_WITH_CONCERNS

## Bằng chứng SQL chỉ đọc

DB: `HotelOpsCompactWorkdayTestLocalDev_20261126`. Không in chuỗi kết nối, không ghi dữ liệu.

| Vật tư | Item ID | Chi nhánh / kho | Tồn sổ | Phân loại | Chính sách hạn | Số lô |
|---|---|---|---:|---|---|---:|
| Xà phòng | 211 | 413/413 và 414/415 | 100 mỗi kho | UNCLASSIFIED | UNKNOWN | 0 |
| Găng tay | 215 | 413/413 và 414/415 | 100 mỗi kho | UNCLASSIFIED | UNKNOWN | 0 |
| Dung dịch vệ sinh | 216 | 413/413 và 414/415 | 100 mỗi kho | UNCLASSIFIED | UNKNOWN | 0 |

`StockBatchAccounting.Available` chỉ cộng lô CONSUMABLE/READY có chính sách xác định, đủ hạn dùng nếu bắt buộc, chưa hết hạn, trừ lượng giữ chỗ; vật tư tái sử dụng có nhánh riêng. Ba vật tư chưa phân loại và chưa có lô nên kết quả 0 đúng với dữ liệu. UI thiếu giải thích nguyên nhân.

## Thay đổi

- `src/HotelOps.Api/Compact/Services/InsightService.Inventory.cs`: bổ sung classification, expiryPolicy, batchQuantity từ dữ liệu cùng chi nhánh; không đổi phép tính hay quyền.
- `frontend/src/compact/stock.tsx`: giải thích chưa phân loại, chưa xác định chính sách hạn, chưa đối soát đủ theo lô hoặc phần tồn bị hạn chế. Làm rõ cảnh báo tối thiểu dùng số có thể cấp. Giữ cảnh báo đỏ và số liệu thật.

## Đối soát cần phê duyệt — chưa thực hiện

Cần chủ dữ liệu xác nhận phân loại/chính sách cho item 211,215,216 ở branch 413,414 và căn cứ lô thực tế của 100 đơn vị từng kho. Không tự đổi UNKNOWN thành NONE/REQUIRED, không bịa hạn dùng/lô hay tạo hàng mới.

`InventoryLifecycleService.Configure` chặn đổi phân loại khi đã có StockMovements bằng `CLASSIFICATION_RECONCILIATION_REQUIRED`. Không thể chỉ bấm cấu hình rồi xác minh lô vì lô chưa tồn tại. Cần tác vụ đối soát được phê duyệt, transaction/audit, đảm bảo tổng phân rã bằng sổ; không tạo thêm movement nhập 100 làm nhân đôi tồn. Sau đối soát, thủ kho trong ca xác minh lô bằng API có sẵn với mã lô/thời điểm nhập/hạn thực tế. Chưa đủ căn cứ viết bản sửa dữ liệu an toàn.

## Kiểm chứng

- SQL SELECT trực tiếp: xác nhận nguyên nhân ở hai chi nhánh.
- Build cuối `.artifacts/stock-1459`: Passed, 0 warnings/errors. Lần đầu thất bại do StaffIssuesController gọi thiếu hai phương thức trong module đang sửa song song; đã hết ở lần chạy cuối.
- Test LowStockAlertTextTests: Passed 5/5; lần test sau đã build thành công API và tests vì module song song đã được hoàn thiện.
- `node --check` trên JavaScript transpile từ stock.tsx: Passed.
- TypeScript `npm.cmd run typecheck`: Passed trên bản cuối (exit 0).
- API live/browser bản mới: chưa chạy, parent cần kiểm chứng tích hợp khi module StaffIssues hoàn thiện.
- Không sửa schema/entities/config/runtime, không commit/push, không ghi SQL.

Unresolved: chính sách và chứng cứ lô thực tế cần chủ dữ liệu xác nhận; parent kiểm chứng API/render tích hợp.
