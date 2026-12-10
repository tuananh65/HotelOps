# Kiểm chứng rework qua HTTP và browser

Status: DONE

- Chỉ clone HotelOpsCompactWorkdayTestCleaning20261127, API 5082 PID29608, frontend5173. Không restart server, sửa product code, schema hoặc giả stock; không commit/push.
- Tạo rework bị chặn thực tế 409 CLEANING_ASSIGNEE_HAS_UNACCEPTED_WORK. Đã hủy fixture 692 qua supervisor POST /api/v2/work/692/actions/cancel, HTTP200, để giải phóng guard; không nhận/bắt đầu 692 bằng dữ liệu vật tư giả.
- POST /api/v2/work tạo rework694 cho parent690 trả200. Staff accept/start trả200, trạng thái IN_PROGRESS.
- Complete không ảnh trả400 CLEANING_PHOTO_REQUIRED. Upload PNG hợp lệ và complete có attachment trả200, trạng thái PENDING_REINSPECTION.
- Ảnh original parent690 giữ nguyên sau submission và PASS (deep equality danh sách attachment).
- Playwright Edge headless với supervisor thật, route proxy chỉ chuyển request đến API5082, không mock response: parent690 và rework694 đều render ảnh, img.complete=true và naturalWidth>0. Không pageerror.
- Supervisor POST /api/v2/work/690/inspection-result PASS trả200; parent690 và rework694 đều COMPLETED.
- SQL SELECT trước nhận/start và sau complete/PASS: toàn bộ staff_supply_ledger, supply_reservations, staff_supply_balances không thay đổi (assert bằng toàn bộ snapshot có thứ tự). Không trừ thêm fullkit cho rework.

## File và bằng chứng
- Tạo frontend/tests/compact-cleaning-rework-verification.mjs. node --check: Passed; chạy thực: 9 checks Passed. Đây là harness nối tiếp fixture, không chạy lại trên cùng công việc đã COMPLETED.
- Private ignored: deployment/private/rework-results.json; rework-supply-before.txt, rework-supply-after.txt; rework-supervisor-690.png/.txt, rework-supervisor-694.png/.txt; rework-before.json; rework-create.json; rework-clear-guard.json; rework-probe.mjs; rework-clear-guard.mjs.
- Tạo plans/reports/rework-verification.md.
- Build: Not Run, không sửa C#. Full solution test: Not Run trong module này; HTTP/browser integration Passed.
- PNG dùng ảnh chụp màn hình test hợp lệ để kiểm tra pipeline, không phải bằng chứng phòng ngoài thực tế đã dọn sạch; PASS là thao tác fixture xác minh workflow.
- API29608 và frontend hiện hữu giữ nguyên cho controller. Browser do test tạo đã đóng.

Không còn blocker trong phạm vi rework. Fresh-shift fullkit first-start vẫn ngoài phạm vi kiểm chứng này; fixture692 thiếu allocation đã được hủy qua API.
