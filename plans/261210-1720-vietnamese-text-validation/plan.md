# Bỏ độ dài tối thiểu nội dung và Việt hóa biểu mẫu

Status: Complete

## Outcome

Theo yêu cầu 10/12/2026, các ô tên/nội dung/ghi chú/lý do trên Compact không yêu cầu số ký tự tối thiểu. Người dùng đã xác nhận giữ nguyên quy tắc mật khẩu. Thông báo kiểm tra biểu mẫu hiển thị tiếng Việt, gồm popup trình duyệt trong màn hủy ca.

Giữ bắt buộc nhập nội dung không rỗng, giới hạn tối đa, định dạng và ràng buộc số/ngày/nghiệp vụ. Không sửa quyền, token hoặc dữ liệu nghiệp vụ. Người dùng đã duyệt backup và thay đúng CHECK lý do trên database Development sau khi kiểm tra phát hiện ngưỡng 10 ký tự trong SQL. Giữ mọi thay đổi trước đó; không commit/push/deploy.

## Phân công

- Backend worker: Compact contracts/services và test liên quan; loại bỏ kiểm tra số ký tự tối thiểu nội dung, giữ required/max/password/token.
- Frontend worker: Compact UI và test trình duyệt; bỏ minLength và điều kiện/hướng dẫn tương ứng, bảo đảm Việt hóa validation hoạt động ở các form sau đăng nhập.
- Controller: tích hợp, tài liệu, full solution build/test, runtime và review độc lập sau implementation.

## Acceptance

- Lý do hủy ca `Hủy` và nội dung ngắn không bị chặn do độ dài ở UI/API.
- Ô bắt buộc vẫn từ chối rỗng/khoảng trắng; giữ giới hạn tối đa, mật khẩu và ràng buộc nghiệp vụ.
- Thông báo required/format/range và lỗi nhập liệu liên quan bằng tiếng Việt; sửa nội dung xóa lỗi cũ đúng cách.
- Focused tests, frontend build, dotnet build/test và review độc lập; báo rõ các ca SQL/API thật chưa thực thi.
- Cập nhật docs/ui/compact-ux.md; giữ runtime cho người dùng sau khi xác minh phiên bản mới.

## Tiến độ

- [x] Rà soát ban đầu và xác nhận ngoại lệ mật khẩu.
- [x] Backend/frontend implementation và focused tests.
- [x] Backup COPY_ONLY/CHECKSUM, VERIFYONLY và cập nhật CHECK Development theo phê duyệt.
- [x] Build/test tích hợp và review; sửa lỗi validation cũ khi FAIL chuyển PASS và chạy hồi quy.
- [x] Tài liệu và runtime bàn giao; nhật ký lưu theo bước hoàn tất AgentKit.

Bằng chứng: [báo cáo tích hợp](../reports/integration-261210-1720-vietnamese-text-validation.md).
