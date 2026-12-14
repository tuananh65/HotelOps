---
title: Hoàn thành dọn phòng chỉ cần ảnh
date: 2026-12-14
summary: Bỏ ràng buộc xác nhận vật tư theo quyết định người dùng; giữ ảnh và concurrency
---

# Hoàn thành dọn phòng chỉ cần ảnh

Lỗi hoàn thành sau ảnh được tái hiện là MATERIAL_CONSUMPTION_REQUIRED khi chưa xác nhận sử dụng vật tư. Người dùng quyết định đổi nghiệp vụ: hoàn thành dọn phòng chỉ cần ảnh hợp lệ; yêu cầu vật tư qua Yêu cầu nội bộ.
Bỏ guard vật tư tại CLEANING complete và chỉ hiển thị WorkMaterialUse cho bảo trì. Giữ quyền, phiên bản, binding ảnh và audit; không tạo phiếu hoặc tự trừ vật tư.
Build backend/frontend đạt; 4 regression SQL rollback đạt; solution 439 passed, 148 skipped; 14 form tests và 58 Compact CI tests đạt; Edge desktop/mobile với API intercepted đạt. Review độc lập không blocker. Đã restart local runtime. Không commit/push. AgentWiki publish skipped.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
