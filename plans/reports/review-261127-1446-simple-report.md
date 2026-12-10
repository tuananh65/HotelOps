# Rà soát độc lập: báo cáo bảo trì đơn giản

Status: DONE_WITH_CONCERNS

## Kết luận

Không phát hiện lỗi chặn đã được chứng minh trong phạm vi thay đổi nhận việc/báo cáo kết quả đang đọc. Đây là rà soát mã tại thời điểm các agent vẫn đang triển khai, không thay cho build và kiểm chứng API/browser cuối cùng.

## Bằng chứng

- WorkRules.cs: nhận MAINTENANCE/PENDING chuyển thẳng IN_PROGRESS. WorkService.cs:419–440 kiểm tra việc đang chạy, ghi AcceptedAt và mở WorkInterval trong transaction; :499–500 ghi START để ràng buộc ảnh với đúng lần thực hiện. Không yêu cầu lý do khi nhận.
- workflow.ts:91–98 vẫn cho start với PENDING có acceptedAt (dữ liệu cũ). work.tsx:176 đổi nhãn thành Tiếp tục công việc đã nhận, :1382 gọi trực tiếp accept/start/resume.
- work.tsx:1374–1375 chỉ để lại Báo cáo kết quả cho hoàn tất; ẩn các nút complete/unrepairable/pause/progress riêng. :1639 bỏ checklist thực hiện đối với bảo trì.
- maintenance-result-report.tsx và cleaning-completion-report.tsx: chọn kết quả; ảnh bắt buộc cả hai; thành công không ô ghi chú; thất bại yêu cầu lý do tối thiểu 10 ký tự. Khóa gửi lặp trong cùng form, giữ attachmentId và operationKey khi thử lại lỗi mạng.
- WorkService.MaintenanceReports.cs: kiểm tra người thực hiện, assignment hiện tại, START, work/branch và ảnh lưu thực tế. WorkService.cs:465–469 không còn checklist gate cho MAINTENANCE; MaintenanceOutcome không có gate checklist.
- WorkService.cs:314–316 và MaintenanceOutcome.cs:18–21 kiểm tra lại operationKey/reason/photo IDs trước rowVersion và trả kết quả lần trước; Load cho completed assignment đọc lại complete/unrepairable. Quyền staff/ca làm vẫn kiểm tra.
- MaintenanceOutcome kết thúc attempt FAIL, kết thúc assignment/time và báo trưởng đội, không gỡ block phòng. Replacement.cs giữ trưởng đội propose → CONFIRMED → OM. Thành công giữ nhánh kiểm tra phòng độc lập.

## Điểm cần đối chiếu trước bàn giao

1. Phạm vi hai lựa chọn có ngoại lệ sẵn có: work.tsx:345 loại unrepairable nếu không có assetId; maintenance-result-report.tsx:12 chỉ hiện thất bại khi canReplace; MaintenanceOutcome.cs:16 yêu cầu AssetId. Đây là giới hạn nghiệp vụ đã có, không khẳng định là regression. Nếu yêu cầu hai lựa chọn áp dụng cho cả việc bảo trì không gắn tài sản, phần đó chưa được đáp ứng; cần parent đối chiếu phạm vi đã chốt, không tự bỏ ràng buộc backend.
2. docs/ui/compact-ux.md:301 ở thời điểm đọc vẫn nói báo cáo bắt buộc mô tả kết quả, trái với thành công chỉ ảnh. Parent đang sở hữu docs nên cần cập nhật trước bàn giao.
3. Kiểm thử workflow hiện có không bao phủ trực tiếp receive→IN_PROGRESS, hai lựa chọn popup, retry ảnh hoặc no-checklist trên API. Cần dùng kết quả kiểm chứng backend/browser của agent sở hữu; không suy luận 5 test dưới đây đã chứng minh toàn bộ luồng.

## Kiểm chứng thực hiện

- node --check frontend/tests/compact-workflow.test.mjs: Passed.
- node --test frontend/tests/compact-workflow.test.mjs: Passed, 5/5.
- Build: Not Run trong rà soát chỉ đọc này; không sửa C#.
- API/SQL/browser: Not Run; không chạy SQL, không thay đổi tiến trình runtime.
- File tạo duy nhất: plans/reports/review-261127-1446-simple-report.md. Không sửa code, không commit/push.
