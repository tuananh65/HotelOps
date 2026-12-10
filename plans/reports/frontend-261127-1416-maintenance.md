# Báo cáo frontend bảo trì

Status: DONE_WITH_CONCERNS

- Đã sửa `frontend/src/compact/work.tsx`: bảo trì chỉ đề nghị bàn giao qua giám sát trước nhận; giữ khóa nhận/bắt đầu khi đang chờ. Hai hàng hỗ trợ/quyết định, nút không thể sửa màu đỏ, ảnh màu xanh, bỏ ID/trạng thái ACTIVE trong chi tiết. Nhãn kết quả dùng result PASS/FAIL.
- Mở rộng `frontend/src/compact/cleaning-completion-report.tsx` bằng prop tùy chọn maintenanceOutcome: hai action complete/unrepairable, ảnh thực POST evidence rồi gửi attachmentIds; ghi chú bảo trì bắt buộc, giữ mặc định HK. Xem trước/thay/xóa ảnh, giới hạn PNG/JPEG 10 MB, retry giữ ID đã tải và operation key. Lịch sử đọc cả COMPLETE và UNREPAIRABLE.
- Tạo `frontend/src/compact/maintenance-detail.css` và `frontend/tests/maintenance-photo-report.test.mjs`.
- Đã đọc backend contract `backend-261127-1416-maintenance-contract.md`; thay thế vẫn do ReplacementPanel hiện hữu xử lý, trưởng đội propose xác nhận rồi OM.
- Build: Passed (tsc -b và vite build). Cảnh báo hiện hữu của Rollup: hai PURE annotation trong @microsoft/signalr.
- Test: Passed 13/13 (maintenance-photo-report, compact-maintenance-outcome, compact-workflow). `node --check` file test Passed. Test gọi handler form thực với transport giả lập có kiểm tra File/IDs, không phải kiểm chứng backend thật.
- API/DB/browser trực tiếp: Not Run. Không chạy dịch vụ mới, không sửa runtime/git/schema hay module của agent khác. Shell sandbox lỗi setup refresh; command được chạy qua escalation đã chấp thuận.
- Điểm cần tích hợp: parent kiểm tra browser/DB khi backend sẵn sàng; không ghi nhận đã nghiệm thu end-to-end.
