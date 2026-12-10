---
title: Cleaning BF03 implementation and verification
date: 2026-11-27
summary: "Automatic shifts, initial kit, custody consumption and photo completion; legacy shift and configuration preflight regressions investigated."
---

# Cleaning BF03 implementation and verification

Automatic shifts, initial kit, custody consumption and photo completion; legacy shift and configuration preflight regressions investigated.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.

## 27/11/2026 — yêu cầu vật tư đơn giản thay thế tiêu hao khi bắt đầu

Người dùng đổi sang chỉ nhập usable quantity và xác nhận chung lượng bổ sung thực tế; chốt chỉ số nguyên và chặn vượt định mức. Đã thay trigger tiêu hao sang xác nhận phiếu, giữ ảnh hoàn thành và đối soát riêng dữ liệu cũ. Review phát hiện UI chưa cho ngoại lệ legacy và báo thiếu phụ thuộc reservation; đã sửa và thêm SQL regression. Build backend không warning, frontend build đạt với cảnh báo PURE dependency SignalR; final suite239pass/10skip, frontend19pass. HTTP đồng thời, zero-use, ảnh, rework/inspection và return được kiểm chứng trên clone. Kết quả mới là plans/reports/implementation-261127-simplified-materials.md; báo cáo trước giữ vai trò lịch sử, không còn là quy tắc tiêu hao hiện tại.

## 27/11/2026 — nhận việc trừ định mức, hết ca trả dư và bổ sung trực tiếp từ kho

Theo quyết định mới nhất, thay kiểm đếm/đối soát riêng bằng trừ đủ định mức lúc ACCEPT/START tự nhận. Cho hoàn thành công việc đã bắt đầu sau hết ca; tự trả phần còn giữ và dừng refill. Bổ sung giữa ca gửi thẳng thủ kho, xác nhận thực cấp mới đổi tồn kho/custody; theo dõi phần chưa cấp và giữ idempotency. Backup chính đã VERIFYONLY, API chính được restart và SQL xác nhận work 692 đã có USE hợp lệ, ca cũ trả dư, lịch sử 690 không đổi. Build 0 warning/error; backend242pass/9skip; frontend18pass; API và browser desktop/mobile đã kiểm chứng. Báo cáo hiện hành: plans/reports/implementation-261127-0955-material-lifecycle.md. Quyết định này thay thế quy tắc usable quantity ghi ở mục trước.
