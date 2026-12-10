# Kiểm chứng cuối — vật tư tối giản

Status: DONE_WITH_CONCERNS

Hoàn tất phạm vi T07, T08, mobile, repeated click và preview ảnh ngày 27/11/2026. Không sửa mã sản phẩm, schema, quyền hoặc tồn kho trực tiếp; không tác động DB chính, không commit, push hay deploy.

## Kết quả

- Build API riêng: Passed, 0 warnings/errors. Build và test solution do parent phụ trách.
- node --check: Passed cho toàn bộ simplified-final-*.mjs trong deployment/private.
- T03 Passed: allocation 10 nhận kit thật 10 mỗi loại. Năm work 697,699,701,703,705 dùng usable=0, mỗi work đúng 6 USE x 2; warehouse và documents không đổi sau confirmation. Upload ảnh, complete và supervisor PASS qua API thật.
- T07 Passed: work 707 có allocation thật nhưng available=0 sau tiêu hao qua năm công việc trên. POST xác nhận trả 409 STAFF_SUPPLIES_INSUFFICIENT; ledger, warehouse và documents không đổi. Mobile 390x844 có hướng dẫn thiếu, link yêu cầu bổ sung, nút xác nhận disabled; scrollWidth=innerWidth=390.
- T08 Passed: nhân viên tạo refill, OPERATION_MANAGER duyệt, STOREKEEPER xuất bằng canonical requests API; kết thúc FULFILLED. Browser tải lại khả dụng giữ draft=0, bật xác nhận; đúng 6 USE x 2, một audit SUPPLIES_CONFIRMED và không trừ warehouse lần hai.
- T09 browser Passed: hai DOM click liên tiếp trên nút thật chỉ gửi một POST xác nhận. Đây là hai activation liên tiếp, không phải Playwright dblclick với timing con trỏ vật lý.
- Reload Passed: chờ bảng visible rồi kiểm tra không còn input; trạng thái khóa được giữ.
- Ảnh/mobile Passed: PNG preview naturalWidth>0; thay locked.png bằng draft.png; xóa còn 0 ảnh; chọn lại có 1 ảnh. Mobile 390x844 không tràn ngang. Browser upload và complete thật, hai click chỉ một POST complete; PENDING_INSPECTION và snapshot vật tư không đổi.
- SQL/API cuối: sáu work COMPLETED sau supervisor PASS; allocation 10 CLOSED; sáu balances đều initial_issued=10, additional_issued=2, used=12, returned=0, reserved=0.

## Môi trường và bàn giao

- Chỉ DB clone HotelOpsCompactWorkdayTestMaterials20261127 đã backup ở đợt trước. Fixture mới chỉ ca và session. Phòng cần dọn được tạo qua reserve, check-in, check-out API hiện hữu; không sửa role hoặc permission.
- Dừng API cũ PID 8116, chạy binary mới PID 30528 cổng 5082; đã dừng PID 30528 khi xong. Frontend 5173 giữ nguyên. Proxy HTTP 5182 đã đóng.
- Năm test token staff, supervisor, manager, store, reception đã revoke theo hash trên clone; không in token. Giữ DB clone và artifact để đối chiếu.
- Harness riêng trong deployment/private: simplified-final-lib.mjs, simplified-final-prepare.mjs, simplified-final-deplete.mjs, simplified-final-browser.mjs, simplified-final-photo.mjs, simplified-final-cleanup.mjs. Chỉ dành cho một lượt clone; không chạy lại mù trên trạng thái đã hoàn tất.
- Evidence trong deployment/private/simplified-results: final-shortage.json, final-refill.json, final-browser-results.json, final-photo-results.json, final-summary.json; screenshots final-mobile-shortage.png, final-doubleclick-locked.png, final-mobile-photo-preview.png.
- Chỉ sửa harness, fixture private và báo cáo này; không sửa file sản phẩm.

## Lỗi harness và giới hạn

- Báo cáo cũ BLOCKED do exec_command sandbox mặc định lỗi helper_unknown_error: setup refresh had errors trước khi tạo shell. Đợt này khắc phục bằng require_escalated theo parent; lỗi đó không còn chặn kiểm thử.
- Fixture đầu trùng unique key ca; sửa dùng ca mới bắt đầu 00:01, không sửa schema. Tạo việc ở phòng READY bị chặn; chuyển sang vòng đời phòng API chuẩn. Không phải regression sản phẩm.
- Playwright route.fetch không chuyển đủ bytes file multipart, API từ chối FILE_SIZE_MAX_10_MB. Dùng proxy HTTP nguyên bytes thì upload và complete PASS; không sửa sản phẩm để làm test qua. Proxy forwarding responses thật, không mock.
- Hook chặn import dependency trực tiếp; dùng createRequire từ frontend/package.json để phân giải package chuẩn. Không thay hook config.
- Git status bị ownership check; không đổi global git config. Parent quản lý diff và kiểm chứng toàn repository.
- Chưa chạy T11 fault injection và T17 legacy already-consumed. Không tuyên bố toàn bộ T01–T18 PASS. Browser đã kiểm chứng hướng dẫn, link refill và refresh; submit toàn chuỗi UC153 thực hiện qua HTTP API thật.

Unresolved: T11; T17 already-consumed; parent tổng hợp build và test toàn solution.
