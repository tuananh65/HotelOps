# R? so?t ??c l?p t?i li?u ki?m th? cu?i c?ng

Status: DONE_WITH_CONCERNS

?? so s?nh tr?c ti?p XML b?n workbook v?i originals, ??c Report5.0 v? ngu?n li?n quan. Ch? ghi hai b?o c?o n?y.

| Finding | K?t lu?n | Evidence |
|---|---|---|
| TEST-01 | VERIFIED | Report5.0 separates historical 128 and current 164. Exact method-route set matches api-inventory.csv; new matrix NOT RUN, not execution coverage. |
| TEST-02 | VERIFIED | Report5.0 lines96,125 classify real SQL service cases as service/database integration. Note2511DatabaseTests.cs31-36 confirms SQL transaction. |
| TEST-03 | UNVERIFIED | Report5.0 lines280,286,294,335 retain missing historical execution commit, harness, seed and coverage archive as UNVERIFIED. 83.8% is not verified current coverage. |
| TEST-04 | VERIFIED | Manual-start histories link automatic shift specs UT-REV-001,002 and IT-REV-001,002,003. WorkdayController has end and cancel only; removed route distinct from permission test. |
| TEST-05 | VERIFIED | Manual reconcile histories link UT-REV-003, IT-REV-004,005: consumption once at acceptance and removed route. Historical PASS not reassigned. |
| TEST-06 | VERIFIED | Full warehouse refill specs UT-REV-004,005 and IT-REV-006,007 match RequestWorkflowService.Actions.cs26,135 onward and Note2511DatabaseTests.cs59-78. Delayed return specs remain NOT RUN. |
| TEST-07 | VERIFIED | Three anonymous routes match AuthController13 and InvitationsController12-15. Recovery specs match AccountInvitationService50-91: generic response,30-minute token,single use,session revocation at setup only. |
| TEST-08 | VERIFIED_DATA_ONLY | Direct original/current comparison of all1307 IDs and result,date,tester,defect cells passes. 1187 pass,117 fail,3 unexecuted. Execution provenance unverified. |
| FE-D03 | PARTIAL | Planned mt1 and mt2 MAINTENANCE_STAFF added; supervisor distinguished. IT-REV-009,ST-REV-006,NFR-REV-001 cover assigned actor,photos,branch,HK inspection matching WorkService.MaintenanceOutcome.cs. Five references need precise ID. |

Ki?m ch?ng: 1.307 ID v? k?t qu? l?ch s? gi? nguy?n; 986 c?ng th?c v? cache, style t?ng ?, styles.xml v? merge g?c gi? nguy?n. XML h?p l?; hash kh?p manifest. 216 d?ng ??c t? m?i ??ng ID v? d?ng, NOT RUN ho?c Pending. Matrix164 kh?p ch?nh x?c inventory. T?ng l?ch s?1.187 pass,117 fail,3 ch?a ch?y; kh?ng x?c minh th?c thi.

C?n s?a FTR-01: WorkService-RoomIssue!P35,P38,P49,P51,P55 (UTC483,486,495,497,500) ghi `Report5.2 Reconciliation: STAFF`. Thay b?ng `Report-5.2_Integration_Test_Completed.xlsx, Reconciliation!A10:P10, IT-REV-009`; c?p nh?t case_scan.replacement, ledger v? hash. STAFF l? kh?a n?i b?, kh?ng ph?i ID hi?n th?. C?c tham chi?u kh?c kh?p ID.

20 source findings v?n OPEN_SOURCE, c? ?? ??c t? v? kh?ng b? g?n PASS. M?t s? source anchor gi?n ti?p; ch?a t?i ch?ng minh to?n b?20 l?i. Matrix API ch?a ch?a payload v? fixture c? th?. BUS-S03,DATA-S02,FE-S02 v?n c?n quy?t ??nh. Kh?ng ph?t hi?n th?m ca l?i th?i c? th? t? nh?n k?t qu? hi?n h?nh trong ph?m vi qu?t; kh?ng ch?ng nh?n ng? ngh?a to?n b?1307 ca.

Build: Not Run. Test ?ng d?ng,API,DB,browser: Not Run. Ki?m c?u tr?c: Passed. Node syntax check test-validate.mjs: Passed. Ch?a ki?m giao di?n Excel ho?c t?nh l?i c?ng th?c; harness,seed,coverage v? commit th?c thi l?ch s? v?n UNVERIFIED.

C?c l?nh ch?n ?o?n ban ??u c? l?i ?? ???c s?a ? l?n ki?m sau. Sandbox helper l?i; ?? d?ng escalation cho ??c local. M?t l?nh ghi b?o c?o b? hook hi?u nh?m v?n b?n th?nh ???ng d?n ignored; kh?ng truy c?p ???ng d?n ??.
