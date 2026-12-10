# Kiểm chứng tích hợp cleaning cuối lượt

Status: DONE_WITH_CONCERNS

## Kết quả thực chạy
- PASS: thu hồi đúng hai session cũ trong fixture và sinh token mới (SHA256 trên token hex đã decode). Không in token; chỉ thay database HotelOpsCompactWorkdayTestCleaning20261127.
- PASS: build API mới vào deployment/private/cleaning-api-build-final, 0 warnings / 0 errors; source chứa cả sửa current-shift assignment và ended-custody assessment.
- PASS: node --check frontend/tests/compact-cleaning-bf03.mjs và script extended riêng.
- PASS: 11 kiểm tra browser/HTTP trong artifacts/cleaning-bf03/results.json: không có nút bắt đầu ca; yêu cầu ảnh; từ chối người không được giao upload; từ chối PNG sai/cụt; preview/replace/remove; không tràn ngang tại 1440/390; assessment legacy; completion đồng thời/retry; bất biến ảnh đã gửi; supervisor tải đúng byte ảnh; không có pageerror.
- PASS: work 690 hoàn thành với ảnh PNG thật qua HTTP. Hai request đồng thời dùng cùng operationKey và retry chỉ tạo một COMPLETE. SQL xác nhận 6 reservation CONSUMED tổng 12, 6 USE tổng 12.
- PASS: supervisor POST inspection-result FAIL trả 200; work 690 chuyển REWORK_REQUIRED; danh sách attachment giữ nguyên. SQL có đúng một INSPECTION_FAILED. Chi tiết artifacts/cleaning-bf03/extended-results.json.
- BLOCKED fixture: start work 692 trả 409 STAFF_SUPPLY_ALLOCATION_REQUIRED. Current assignment được kích hoạt bởi bản cũ nên thiếu allocation; không còn lỗi CLEANING_ASSIGNEE_NOT_ON_SHIFT. Không thêm stock hoặc giả dữ liệu để vượt kiểm tra. Work 692 vẫn ASSIGNED, không có reservation.

## Chưa kiểm chứng
- Fresh shift initial kit -> first start tiêu hao định mức -> retry/resume/completion không trừ kho thêm.
- Rework creation/start/photo submission và kiểm tra lại PASS đầy đủ.
- Supervisor rendering trong browser (đã kiểm chứng API detail và download byte chính xác).
- Refill/partial issue/return trong lượt này.
- Không chạy lại toàn solution build/test trong lượt này; report legacy-shift-fix.md có kết quả của agent sở hữu backend. Build API riêng ở trên đã thực chạy.

## Thay đổi
- frontend/tests/compact-cleaning-bf03.mjs: work ID cấu hình qua env/fixture, sửa attachment response plain object; các assertion còn lại giữ nguyên.
- Private ignored: rotation script/session JSON, extended HTTP runner/results, API build/output logs/PID; artifacts/cleaning-bf03 ảnh và kết quả test.
- Không sửa service, schema, database thật HotelOpsCompactWorkdayTestLocalDev_20261126; không commit/push. Chỉ session SQL mutations; assessment/completion/inspection của clone đi qua API. Không fabricate stock.

## Tiến trình và bàn giao
- Thay đúng test API PID 5460 bằng bản mới. PID 29284 khởi chạy tạm rồi dừng để cấu hình evidence riêng; PID cuối 29608, port 5082, command dotnet F:/Hotelops2/deployment/private/cleaning-api-build-final/HotelOps.Api.dll; cwd F:/Hotelops2/src/HotelOps.Api.
- API chỉ kết nối clone và lưu ảnh tại deployment/private/cleaning-test-evidence. Main API 5081 không restart; frontend PID24308/5173 không thay đổi.
- PID29608 đang chạy bàn giao controller cho kiểm chứng tiếp. Controller cần Stop-Process -Id 29608 khi kết thúc; revoke hai test sessions trong JSON khi không còn dùng. Không dùng script rotation để cleanup vì script còn tạo session mới.
- Harness chủ yếu dành cho work IN_PROGRESS; work690 hiện REWORK_REQUIRED sau kiểm chứng FAIL, không chạy lại nguyên harness trên cùng ID nếu chưa có fixture thích hợp.

Câu hỏi còn lại: không có; các ca chưa chạy được ghi rõ ở trên.
