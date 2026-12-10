---
title: Booking AWS integration configuration
date: 2026-12-08
summary: Local configuration verified; AWS key synchronization pending SSM runtime inspection
---

# Booking AWS integration configuration

Configured Booking BaseUrl to https://hotelops.ap.vn and matched local User Secrets keys without exposing values. Added PMS_API_KEY mapping to HotelOps Compose. Booking build passed with zero warnings; 14 gateway tests passed. Real GET through Booking reached AWS PMS and received 401, mapped to 502 locally. AWS configuration remains pending: no local CLI/profile; user will inspect runtime via SSM. No database writes, no push/deploy. AgentWiki publish skipped. See ../reports/config-261208-1327-booking-aws.md.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.

## Kết quả cuối cùng ngày 08/12/2026

Tích hợp đã thành công sau khi người dùng đồng bộ đúng khóa qua SSM và tạo lại container API. Kiểm tra độc lập bằng khóa Booking: PMS branches HTTP 200; không khóa HTTP 401. Backend Booking chạy tạm trên cổng 5220: GET /api/rooms HTTP 200, 96 phòng. Tiến trình kiểm thử đã dừng. Không thực hiện thao tác ghi dữ liệu nghiệp vụ.

Build Booking Passed, 0 warning; 14 gateway tests Passed từ bước trước. Không sửa C# trong bước xác minh cuối. Chưa kiểm thử đặt/hủy phòng hoặc check-in/check-out. Thay đổi Compose và tài liệu trong repository chưa commit/push. Cần đưa mapping khóa vào bản phát hành tiếp theo để duy trì cấu hình. Bằng chứng: artifacts/local-runtime/booking-aws-final-result.json. Các trạng thái 401/502 và pending trước đó là lịch sử trước khi đồng bộ khóa.
