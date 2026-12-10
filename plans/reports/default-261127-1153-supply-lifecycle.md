# Supply lifecycle handoff

Status: DONE_WITH_CONCERNS

?? s?a c?c file thu?c ph?m vi giao: StaffSupplyService.cs, StaffSupplyService.Reusable.cs, StaffSupplyService.Completion.cs, StaffSupplyService.Return.cs, RequestWorkflowService.Actions.cs, RequestWorkflowService.RefillOptions.cs, ReusableInventoryService.cs.

- B? ??u ca ki?m tra ti?u hao v? t?i s? d?ng tr??c khi ghi xu?t; snapshot reusable v?n trong audit, kh?ng ??i schema. Kh?ng t? ph?n lo?i t?i s?n B/C.
- C?p reusable ??u ca d?ng t?c nh?n ???c l?u tr?n assignment khi AUTO_START; n?i h?m AllocateReusable tr??c khi xu?t ti?u hao trong c?ng transaction.
- Nh?n CLEANING ki?m tra clean custody reusable cho ph?ng hi?n t?i c?ng c?c ph?ng ?? nh?n ch?a ??t ??; kh?ng t? l?y kho. Ti?u hao hi?n c? gi? m?t l?n ? acceptance, b?o to?n cohort l?ch s?.
- Refill options v? t?o y?u c?u h? tr? snapshot reusable. X?c nh?n issue b?t bu?c ?? m?i d?ng requestedQuantity, kh?ng gi?m/zero/partial. C?p reusable ghi movement v? ch?ng t? hi?n c? trong c?ng transaction, ti?u hao gi? supply ledger. Audit REFILL_FULLY_ISSUED ch?ng ph?t l?i; ch?n legacy request ?? c? c?p m?t ph?n thay v? c?p tr?ng.
- End kh?ng tr? ngay: ghi RETURN_SCHEDULED, h?y y?u c?u c?n m?; CloseEndedAllocations ??i OccurredAt+5 ph?t. Allocation v?n ch?a CLOSED ??n khi tr? xong, guard allocation/refill v? reusable move kh?a trong kho?ng ch?. AllocationAutomatic ch?n khi c?n allocation tr??c ch?a CLOSED.
- Replacement l?y l??ng c? th?c c? min(room quantity, replacement quantity), ??a DIRTY v? ng??i gi? thay v? ph?ng; chuy?n ?? c? IN_USE c?a HK b?t bu?c ??ch STAFF. DAMAGED v?n d?ng movement hi?n c? v? ki?m tra l??ng th?c.

## Integration required in files outside ownership

1. RequestWorkflowService.cs ActiveAllocation v?n ki?m tra Now<end. Parent/shift owner c?n b? gi?i h?n end cho HK l?m ??n manual-end (gi? assignment WORKING), ??ng b? ShiftCommandAccess. StaffSupplyService.ActiveShift ?? b? end-time gate cho HK.
2. RequestWorkflowService.cs Detail ch? t?nh received t? StaffSupplyLedgers. C?n c?ng ReusableMovements HANDOVER theo WorkId + ItemId v?i ??ch STAFF_HOLDING; warehouse cho reusable l?y allocation snapshot. N?u kh?ng, UI b?o reusable ?? c?p = 0 d? movement ??ng. File n?y kh?ng trong ownership n?n kh?ng ch?nh.
3. RequestWorkflowService.cs CreateRefill g?i ActiveAllocation r?i l?y snapshot; manual end ??t ENDED c?ng transaction l? freeze ch?nh. C?c caller ph?i gi? Workday->Supply lock order nh? c?.
4. Parent c?n b? sung API/UI ch? ??c dueAt t? RETURN_SCHEDULED audit (kh?ng c? c?t m?i). Existing allocation Status kh?ng ??i th?nh gi? tr? enum t? t?o; CLOSED ch? khi physical return ho?n t?t.
5. Idempotency hi?n ch?n request c? c?p tr??c ??, kh?ng c?p b? ph?n c?n l?i c?a legacy partial. C?c gi?i h?n issued+committed t?ng li?n y?u c?u c?n parent ??i chi?u ch?nh s?ch ??ch; kh?ng c? h?n m?c refill m?i ???c suy ?o?n.
6. StaffSupplyService.Reusable.cs gi? guard l?ch s? khi ?? t?n t?i allocation m?i h?n: kh?ng sweep custody g?p c?a ng??i d?ng. Guard m?i tr?nh t?o th?m tr??ng h?p n?y. Kh?ng suy di?n l??ng thu?c ca n?o.
7. Reusable exchange v?n ?i endpoint move hi?n c?; acceptance ch? ki?m tra custody, kh?ng t? t?o ?? c? gi?. N?u UX y?u c?u exchange t? ??ng khi completion th? c?n parent n?i b?ng l??ng hi?n c? ???c x?c nh?n, kh?ng m?c ??nh ph?ng c? ?? ?? c?.

## Validation

- git diff --check: Passed (CRLF normalization warnings ? c?c file ?? dirty trong workspace).
- Build: Not Run theo ph?n c?ng parent ch?y build chung, c?n dotnet build HotelOps.slnx.
- Tests: Not Run; c?n dotnet test HotelOps.slnx v? integration database th?c cho b? thi?u m?t lo?i, retry issue, overdue reusable, return tr??c/sau 5 ph?t.
- API/database: ch?a ch?y th?c. ?? ??c controllers, Supply/Reusable mappings, entities v? document posting service; kh?ng s?a database/schema.
- Kh?ng s?a frontend/shift/security/RequestWorkflowService.cs ho?c c?c file ngo?i ownership; kh?ng commit/push.
