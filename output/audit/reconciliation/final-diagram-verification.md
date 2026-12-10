# Independent final diagram verification

Status: DONE_WITH_CONCERNS

Ph?m vi: t?m h?nh SRS 3, 22, 23 v? SDS 42, 44, 46, 50, 51. Kh?ng ch?ng nh?n to?n b? 129 ?nh g?c.

## K?t qu? t?ng l?i

- **DIAG-R01 ? VERIFIED**: SRS3/SDS50/SDS51 place consumption at CLEANING accept/start, preserve valid historical USE, exclude REWORK and validate rather than consume at completion. Ngu?n: WorkService.cs:423-424,443; StaffSupplyService.Completion.cs:15-21,46-55,100-105,133-138.
- **DIAG-R02 ? VERIFIED**: SRS22/23 show automatic status/schedule viewing and authorized End Shift; no manual start action. Ngu?n: WorkdayController.cs:20-23; ShiftExpiryService.cs:18-79.
- **DIAG-R03 ? VERIFIED**: SRS23 retains supervisor identity and inbox; repair actions are assign/review/view evidence. Separate footer assigns execution/photos to Maintenance Staff. Ngu?n: WorkService.MaintenanceInbox.cs:10-12; WorkService.RoomIssueActions.cs:84-101; WorkService.MaintenanceReports.cs:13-21,37-45.
- **DIAG-R04 ? DISCREPANCY**: SDS42 correctly routes new refill to PENDING_STOREKEEPER, but introduces warehouse as submitted input and active-warehouse validation. CreateRefill DTO takes AllocationId, Items, Reason, OperationKey and service checks active allocation, not a submitted warehouse. Replace both warehouse labels with allocation and actual item/snapshot checks; regenerate SVG/PNG and embedded data. Ngu?n: RequestWorkflowService.Actions.cs:10-30; RequestWorkflowContracts.cs:3.
- **DIAG-R05 ? VERIFIED**: SDS46 requires exact count, unique requested items, positive valid whole quantities equal RequestedQuantity; invalid branch returns 400 APPROVED_LINES_MISMATCH and valid branch issues atomically in full. Ngu?n: RequestWorkflowService.Actions.cs:135-149.
- **DIAG-R06 ? VERIFIED**: SDS44 scopes refill approve to existing compatibility records, preserves replenishment approval and HandlerAuthority, and directs new refill/issue to Figures42/46. Footer correctly avoids claiming every historical state is reachable. Ngu?n: RequestWorkflowService.Actions.cs:69-71,123-132.

## Hai ?i?m c?n ch?nh

1. **SDS Figure 42**, ?nh t?i d?ng 1722: ?Submit refill: warehouse...? v? ?validate active warehouse / items? kh?ng kh?p `CreateRefillWorkflowRequest` (Contracts/RequestWorkflowContracts.cs:3) ho?c `CreateRefill` (Services/RequestWorkflowService.Actions.cs:10?30). DTO nh?n AllocationId, Items, Reason, OperationKey. ??i warehouse sang allocation v? m? t? ki?m tra snapshot/items th?c t?, r?i c?p nh?t SVG, PNG v? b?n nh?ng. Chuy?n tr?ng th?i PENDING_STOREKEEPER ?? ??ng.
2. **SRS Change Log**, d?ng 582: c?n m?t d?ng correction tr?ng n?m ngo?i b?ng sau d?ng tr?ng, sai v? tr? c?t (`Re-audit correction` n?m ? c?t A/M/D). D?ng ??ng ?? c? ? 576. X?a ri?ng d?ng tr?ng; gi? c?c d?ng l?ch s? v? m?u b?n c?t.

## Ki?m ch?ng

- ?? tr?c ti?p xem t?m PNG: kh?ng ph?t hi?n c?t ch?, ch?ng n?i dung hay ??u m?i t?n b? che; c?c nh?nh invalid/valid c? nh?n r?. ??y l? sequence gi?n l??c, kh?ng ph?i UML alt ??y ??.
- T?m PNG nh?ng b?ng byte v?i asset ri?ng; SHA-256 kh?p remaining-diagram-corrections.json. Chi ti?t hash v? v? tr? trong JSON ?i k?m.
- T?m SVG parse XML th?nh c?ng, nh?n ph? h?p PNG; ch?a render l?i SVG ?? so pixel ??c l?p.
- Gi? nguy?n s? h?nh, caption v? anchor g?n h?nh cho c? t?m ?nh; kh?ng m?t chu?i li?n k?t anchor g?c ? hai t?i li?u.
- C?c h?ng l?ch s? v? c?u tr?c Change Log b?n c?t ???c gi?; SDS h?p l?, SRS c? d?ng tr?ng n?u tr?n.
- `node --check plans/261128-0007-output-reconciliation/validate-sds.cjs`: Passed. ??y ch? l? ki?m tra c? ph?p validator hi?n c?.
- Build: Not Run; test ?ng d?ng: Not Run; API/database: Not Run. Kh?ng s?a m? ?ng d?ng, DB hay t?i li?u ??u ra.

Gi?i h?n: kh?ng ki?m ch?ng to?n corpus; kh?ng g?m SRS14/SDS68 ho?c s? ?? kh?c; kh?ng ch?y ?ng d?ng, kh?ng xu?t/render to?n t?i li?u Word/PDF. Ch? s?a final-diagram-verification.md/json.

Unresolved questions: kh?ng c?; hai s?a ??i c? th? tr?n c?n ch? b?n s? h?u t?i li?u x? l?.
