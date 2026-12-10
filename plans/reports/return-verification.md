# Ki?m ch?ng k?t ca / hoàn tr? BF03

Status: DONE_WITH_CONCERNS

- Ch? clone HotelOpsCompactWorkdayTestCleaning20261127, API 5082/PID29608 hi?n h?u; không s?a product code/schema/stock tr?c ti?p, không restart hay t?o process n?n.
- GET workday: assignment 50 ENDED n?m trong pendingReconciliations, canEnd=true, endBlockedReason=null.
- POST /api/v2/workday/assignments/50/end b?ng staff token, rowVersion th?t và operationKey m?i: HTTP200. Allocation 4 OPEN -> CLOSED, closed_at có giá tr?.
- Retry cùng operationKey và rowVersion cu: HTTP200. Snapshot toàn b? ledger, supply documents, balances, warehouse stock và reusable positions gi?ng h?t sau l?n d?u; không hoàn tr?/tiêu hao trùng.
- Hai reusable positions STAFF_HOLDING c?a user427 (item213 và218, m?i lo?i 2) v? 0. Kho413 READY tang dúng 2 m?i lo?i; v_stock_balances m?i item tang186 ->188; m?i stock khác gi? nguyên.
- Sáu consumable balances dã c?p b? sung2 và Used2 m?i lo?i: không du d? tr?. Ledger, supply documents và consumable balances hoàn toàn không d?i khi end/retry; không phantom USE hay RETURN.
- GET sau k?t ca: assignment50 không còn trong pendingReconciliations.

## Gi?i h?n và ki?m tra
- Chua ch?ng minh consumable RETURN document duong/single RETURN: fixture tiêu hao dã h?t s? du. Reusable hoàn tr? du?c ghi theo HANDOVER, không du?c g?i nh?m là consumable RETURN. Không t?o stock gi? d? d?t di?u ki?n.
- L?n ch?y d?u g?p l?i c? sqlcmd và JSON xu?ng dòng; dã s?a harness. Assertion ban d?u k? v?ng toàn b? stock không d?i th?t b?i vì b? sót reusable return; gi? nguyên l?i g?c trong initialAssertionFailure c?a b?ng ch?ng và b? sung ki?m tra d?i chi?u position/kho chính xác, không b? qua chênh l?ch.
- node --check hai harness: Passed. Ki?m tra HTTP/SQL sau d?i chi?u: Passed. Build: Not Run (không s?a C#). Full automated suite: Not Run.
- Files t?o: deployment/private/return-verification.mjs; deployment/private/return-verify-evidence.mjs; deployment/private/return-results.json; plans/reports/return-verification.md. Harness d?u là thao tác m?t l?n trên fixture; không ch?y l?i khi allocation dã dóng. Harness th? hai d?i chi?u b?ng ch?ng tru?c/sau và GET hi?n t?i.
- Chua k?t assignment69: task này reconcile legacy50 và custody4; gi? current shift cho controller.
- Cleanup v?n thu?c parent: d?ng API29608 và revoke test sessions khi toàn b? ki?m ch?ng k?t thúc. Không in token, không commit/push.
