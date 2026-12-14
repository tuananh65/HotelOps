---
title: Housekeeping shift lifecycle reminders
date: 2026-12-14
summary: Persistent shift reminders and verified automatic expiry for other roles
---

# Housekeeping shift lifecycle reminders

Đã bổ sung popup đỏ 15 phút cuối ca HK và nhắc mở yêu cầu vật tư đầu ca. HK vẫn kết ca thủ công; backend hiện có tự kết các vai trò khác theo lịch nên chỉ bổ sung test hồi quy, không sửa schema hoặc production C#.

UI dùng clock chi nhánh từ API, trạng thái mở form theo user/branch/assignment và mở chứng từ MATERIAL_REQUEST hiện có. Hủy/lỗi kết ca giữ nhắc; mở form không tự tạo/cấp vật tư.

Backend build đạt; test 447 passed/148 skipped/0 failed. Frontend build và 10 tình huống browser riêng đạt. Lượt Compact song song bị treo ở Edge của test OM; dừng cây tiến trình thuộc lượt chạy, test OM tách riêng đạt 6/6. Toàn bộ Compact chạy tuần tự có timeout đạt 75/75; nguyên nhân treo lượt song song chưa được chứng minh. Kết quả cuối lưu trong plans/reports/fix-261214-1620-shift-lifecycle-reminders.md.

Không ghi database, không commit/push. Runtime API/Vite hiện có được giữ. AgentWiki publish skipped.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
