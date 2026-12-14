# Kiểm chứng vòng đời vật tư theo ca

## Phạm vi
Thủ kho duyệt rồi xác nhận xuất; xuất đủ phần đã duyệt còn lại, trừ tồn và cộng ngay cho người nhận. Vật tư của tôi chỉ hiện ca WORKING hiện tại, cho ghi dùng thực tế. Kết ca HK thủ công hoàn phần còn lại trước khi đóng ca, giữ tình trạng/lô và lịch sử. Hoàn thành dọn phòng vẫn chỉ cần ảnh.

## Bằng chứng trước cập nhật Development
- Build cuối: 0 warning, 0 error.
- Backend thông thường: 475 passed, 188 skipped (các fixture SQL không được tự bật).
- SQL hồi quy: 54 passed/3 failed ban đầu. Một lỗi thời gian chứng từ trong fixture đã sửa và chạy lại đạt. Hai ca PersonalMaterialsMixedCoordinationPreservesInventoryAndReplaysAllGroups và PersonalKitAuthoritativePreviewRejectsTamperingAndReplaysWithoutStock thiếu prerequisite HotelOpsHousekeepingCycle=1.0.0 trong fixture Dispatch; giữ nguyên kiểm tra, chưa tuyên bố hai ca đó đạt.
- Frontend toàn bộ: 3911 passed, 2 failed, 1 skipped. Hai thất bại do kỳ vọng cũ giữ vật tư sau kết ca và ô chi tiết cũ; cập nhật theo yêu cầu mới rồi chạy lại toàn bộ hai file: 26 passed, 0 failed. Không chạy lại 3914 ca sau thay đổi chỉ ở test.
- Frontend build đã đạt; hai cảnh báo annotation PURE từ SignalR có sẵn. Publish local có một cảnh báo copy file font bị khóa tạm thời; retry thành công, DLL publish trùng SHA256 với DLL đã build.
- Review độc lập đã xử lý actor xuất kho, liên kết chứng từ reusable, lịch sử write-off và mẫu ca retired. Kiểm thử biên retired/write-off đã chạy đạt sau sửa setup ca trùng trong fixture. Một lỗi SQL syntax thoáng qua ở setup không tái hiện ở lượt kế tiếp; bộ chấp nhận cuối đã đạt 18/18, không tái hiện lỗi syntax.
- Fixture đã backup COPY_ONLY CHECKSUM + RESTORE VERIFYONLY, apply 4 guard; apply lại ghi 0, rollback ghi 4, reapply ghi 4. Không tạo bảng/cột, không sửa generated EF entities.

## Giới hạn
Kiểm thử SQL gọi service trực tiếp với quyền/actor/session thực trong fixture, rollback DML sau từng ca; không tương đương walkthrough HTTP đăng nhập bằng dữ liệu người dùng. Không thay dữ liệu nghiệp vụ để tạo bằng chứng. Hai ca thiếu baseline Cycle nêu trên chưa kiểm chứng.

## Tệp thay đổi
Danh sách kèm trong changed-files.txt; không gồm cache, tài liệu hoặc artifact có sẵn không thuộc nhiệm vụ. Không commit/push.
## Kết quả cuối và runtime
- Bộ SQL chấp nhận cuối: 18 passed, 0 failed, 0 skipped (36 giây), bao gồm xuất thiếu tồn, nhận ngay, bổ sung, quyền, retry, dùng vật tư, kết ca/hoàn, hai lô, retired-template, lịch sử đồ hủy và dọn phòng bằng ảnh.
- Development đã backup COPY_ONLY CHECKSUM, RESTORE VERIFYONLY thành công rồi apply đủ 4 guard ngày 14/12/2026. Metadata backup lưu cục bộ trong artifacts/shift-material-lifecycle/HotelOpsCompactWorkdayTestLocalDev_20261126-backup.json. Production không tác động. Bản vá không cập nhật bản ghi nghiệp vụ.
- Runtime local mới: API PID23636/5081, Vite PID41388/5173; trạng thái/command do scripts/local/run-local.ps1 quản lý trong artifacts/local-runtime. Hai tiến trình cũ đã dừng; không mở cổng khác.
- Health status=ok, tables=57. Frontend HTTP 200. OpenAPI đã có POST /api/v2/supplies/balances/{id}/use và assignmentId trên GET allocations.
- Không chạy luồng ghi nghiệp vụ trên tài khoản người dùng Development; bằng chứng giao dịch thực nằm ở fixture SQL. Giữ ứng dụng local đang chạy theo yêu cầu.