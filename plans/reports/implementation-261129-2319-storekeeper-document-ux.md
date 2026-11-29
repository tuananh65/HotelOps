# Kết quả chỉnh UX chứng từ thủ kho

Nhánh: `feature/BE2-storekeeper-document-ux`, tạo từ `main` theo yêu cầu. Không commit/push/deploy. Giữ nguyên các thay đổi có sẵn ngoài phạm vi.

## Đã thực hiện

- Bỏ nhập đơn giá; giữ giá cũ khi sửa dòng.
- Bước tăng/giảm số lượng là 1; chọn nhiều vật tư bằng checkbox và nhập số lượng bên cạnh.
- Tiêu đề chứng từ dễ đọc thay mã kỹ thuật.
- Tự lưu nhà cung cấp/ghi chú, tuần tự hóa cập nhật version, giữ nội dung và cho thử lại khi lỗi; chờ lưu trước khi đóng chi tiết.
- Ghi sổ xanh lá và Hủy bản nháp đỏ đặt tại danh sách, theo capabilities trả về từ API.
- Cho phép hủy bản nháp rỗng; vẫn giữ kiểm tra quyền, version, lý do và audit.

## File trong phạm vi

Sửa: `frontend/src/compact/inventory-document-model.ts`, `receipt-draft-header.tsx`, `inventory-documents.tsx`, `inventory-document-form.tsx`, `ui.tsx`; `src/HotelOps.Api/Compact/Services/DocumentService.cs`; `tests/HotelOps.Compact.Tests/Note2511DatabaseTests.cs`; `docs/ui/compact-ux.md`.

Tạo: `frontend/src/compact/receipt-material-picker.tsx`, `document-list-actions.tsx`, `document-actions.css`; `frontend/tests/storekeeper-document-ux.mjs`; kế hoạch và báo cáo này.

## Kiểm chứng

- TypeScript và frontend build: Passed. Hai cảnh báo PURE annotation có sẵn từ SignalR/Rollup.
- `dotnet build HotelOps.slnx`: Passed, 0 warnings/errors.
- `dotnet test HotelOps.slnx --no-build`: 308 passed, 30 skipped, 0 failed.
- Browser test: Passed; kiểm tra sửa nhanh khi API chậm, đóng/mở, lỗi/thử lại tự lưu, chọn nhiều vật tư, bước số lượng, màu/vị trí nút, tiêu đề và viewport mobile.
- `git diff --check`: Passed.
- Rà soát tự lưu/version, partial success khi thêm dòng và capabilities thao tác: không phát hiện lỗi chặn bàn giao.

## Giới hạn

Browser test dùng API interception, không ghi dữ liệu thật. Test SQL integration (bao gồm hủy phiếu rỗng) bị bỏ qua vì chưa cấu hình môi trường database test riêng. Không tuyên bố đã xác minh API/database thật. Thêm nhiều dòng dùng API tuần tự, không phải transaction bulk; lỗi giữa chừng yêu cầu mở lại để đối chiếu các dòng đã lưu.

Không tạo dev server mới. Frontend dùng Vite đang chạy; API ở cổng 5081 chưa được khởi động lại nên thay đổi hủy phiếu rỗng chỉ có hiệu lực sau khi chạy backend đã build.
