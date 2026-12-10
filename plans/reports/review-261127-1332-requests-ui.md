# Review giao diện yêu cầu — 27/11/2026

Status: DONE_WITH_CONCERNS

Phạm vi chỉ đọc: app.tsx, requests.tsx, requests.css, insights.tsx, work.tsx, task-ux.css và các thành phần/test liên quan. Đã đọc AGENTS.md, quy ước compact, kế hoạch và báo cáo frontend được giao. Không sửa source, không chạy browser, API hoặc DB; chỉ tạo báo cáo này.

## Finding cần sửa

**P1 — Thông báo thay tài sản của OM không mở đúng chi tiết.**

- `frontend/src/compact/insights.tsx:268-269` chuyển thông báo `REPLACEMENT_*` thành `#requests?domain=replacement&id=<workId>`.
- `frontend/src/compact/requests.tsx:43-44` chỉ đọc `tab`, mặc định inbox và lấy `id` làm ID yêu cầu thông thường; không đọc `domain`.
- `requests.tsx:51` khởi tạo `replacement` bằng null, chỉ `open(row)` tại dòng 75 đặt giá trị này. Dòng 59 tải `requests/<id>`, trong khi dialog đúng tại dòng 93 là `ReplacementPanel`.
- Kết quả: bấm Chi tiết của thông báo không mở panel thay tài sản; đi vào endpoint chi tiết yêu cầu thông thường và có thể báo lỗi hoặc hiện luồng sai. Không phải mất số ID, mà mất ngữ nghĩa domain.
- Sửa tối thiểu: parse `domain=replacement` khi khởi tạo; đặt replacement ID nếu có quyền replacementAccess, không lấy cùng ID làm inbox detail. Giữ kiểm tra quyền và thêm regression cho deep link thông báo. Chỉ đổi URL sang tab=replacements là chưa đủ nếu không chọn đúng bản ghi.

## Các điểm đã kiểm tra

- app.tsx:451-458 dùng URLSearchParams để giữ id/kind/query khi chuyển fulfillment và documents MATERIAL_REQUEST của thủ kho sang tab materials.
- app.tsx:613 có key chứa branch, active và query. Vì vậy thay query remount workspace; không báo nhầm lỗi state không cập nhật khi hash thay đổi.
- requests.tsx:44 không dùng ID material tab làm ID inbox; API list/types/detail yêu cầu được chặn bằng IR_VIEW (48,58,59); tab material dùng MR_VIEW.
- app.tsx:449 cho vào requests bằng IR_VIEW hoặc MR_VIEW; nav thủ kho ở dòng 422 vẫn có đường vào với MR_VIEW.
- requests.tsx:22-23 nhãn queue ngắn và giải thích đúng khác biệt nguồn tạo/trạng thái kết thúc. Claim/issue được phân biệt rõ trong dialog và chi tiết.
- work.tsx:386 loại CLEANING/REWORK khỏi handover-offer cũ; dòng 410 yêu cầu chưa acceptedAt, chưa actualStartAt và chưa pending handover. Dòng 336 chặn accept/start khi pending. Không thấy nút bàn giao trùng cho CLEANING/REWORK.
- work.tsx:1358-1385 chia hỗ trợ và quyết định thành hai hàng; task-ux.css:1126-1132 có layout và màu riêng. Chưa kiểm chứng trực quan/mobile.

## Kiểm chứng

- Passed: `node --test tests/compact-workflow.test.mjs` — 5/5.
- Passed: transpile app.tsx, requests.tsx, insights.tsx, work.tsx bằng TypeScript rồi `node --input-type=module --check` qua stdin — 4/4. Không sinh file source/build.
- Build: Not Run trong lượt review; báo cáo frontend trước đó ghi build Passed, không xem đó là kết quả chạy lại của reviewer.
- API/DB/browser: Not Run theo giới hạn nhiệm vụ.
- Các test requests-maintenance-ui và internal-request-history hiện nhắm workspace khác, không chứng minh được routing compact mới; test đầu còn chạy browser nên không chạy.
- Git diff không dùng được: môi trường trả usage `git diff --no-index`; review dựa trên source hiện tại, không khẳng định finding mới được tạo bởi diff nào.

Câu hỏi chưa giải quyết: không có. Cần parent sửa deep link replacement rồi kiểm tra lại bằng phiên OM.
