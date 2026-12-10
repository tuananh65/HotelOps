# Live data and integration notes

27/11/2026 09:07 Asia/Bangkok, readonly actual LocalDev DB:
- Allocation4 staff427 shift50 Nov25 ENDED: totalissued12, used3, reserved0, returned0. Work690 COMPLETED with actualUSE3. DO NOT top up/rewrite completedhistory. Endedallocation should returnremaining9 throughcanonicalwriter andclose.
- Allocation5 staff442 shift62 Nov26 ENDED: allquantities0, shouldclose.
- Allocations9/10 currentNov27 WORKING shifts75/76, eachissued60, used/reserved/returned0.
- Work692 IN_PROGRESS startedpreviousday noUSE; complete undernewrule shouldconsume fullcanonicalnorm fromcurrentallocation. Work691 ASSIGNED.
- No pendingCONSUMABLE_REFILL_REQUEST and no RESERVED rows currently. No mainDBmutationdone.
- Backup COPY_ONLY verifying before-norm-lifecycle-20261127-0907.bak; newclone willbe HotelOpsCompactWorkdayTestNorm20261127.
- Parent owns docs/tests+integration+RoomIssueQuantityRules ifneeded; agents own sources perdelegation. Prior test methods ConfirmRoomAssessment/ValidateForCompletion mayneedrewrite afternewcontracts, parentwillhandle.
