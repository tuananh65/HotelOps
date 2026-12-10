# Màn hình vệ sinh và ảnh bằng chứng

- Gỡ RoomMaterialVerification (bảng tiêu hao) cho CLEANING và công việc CLEANING liên quan của REWORK; gỡ ReusableInventory khỏi màn hình thực hiện. Không sửa component kho hoặc backend hạch toán.
- Thêm nút “Thêm ảnh bằng chứng” trong toolbar khi CLEANING/REWORK đang IN_PROGRESS và choices có complete (giữ kiểm tra phân công/quyền hiện có).
- Nút mở cùng CleaningCompletionReport như Báo cáo hoàn thành, không gửi API khi mở. Chỉ tải ảnh và hoàn thành khi xác nhận; giữ PNG/JPEG, tối đa 10 MB, ít nhất một ảnh, preview/thay/xóa và chống gửi lặp.
- Giữ data-cleaning-continuation theo capability backend trên nút và biểu mẫu, hỗ trợ tiếp tục sau ca đúng điều kiện.
- Bổ sung hướng dẫn ảnh chỉ tải khi xác nhận.

Files: frontend/src/compact/work.tsx; frontend/src/compact/cleaning-completion-report.tsx; frontend/tests/compact-no-manual-material-verification.test.mjs.

Validation: npm.cmd run typecheck PASS; node --check tests/compact-no-manual-material-verification.test.mjs PASS; node --test tests/compact-no-manual-material-verification.test.mjs tests/compact-workflow.test.mjs PASS (7/7).
Không thay backend/database. Chưa kiểm tra browser/API thật trong subtask này. Build frontend được ghi ở phản hồi bàn giao. Không commit/push. Các thay đổi có sẵn được giữ nguyên.
