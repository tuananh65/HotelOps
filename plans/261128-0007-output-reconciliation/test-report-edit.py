def edit(plan,output,baseline):
    file=output/'Report-5.0_Test_Documentation_Completed.docx.md'
    text=(plan/'originals'/file.name).read_text(encoding='utf-8-sig');changes=[]
    def replace(before,after,finding):
        nonlocal text
        assert before in text,before[:90]
        text=text.replace(before,after,1)
        changes.append(dict(file=file.name,location=before[:120],before=before,after=after,finding=finding,evidence='audit-findings.json; source anchors in Reconciliation sheets'))
    replace('|  |  |  |  |','| 28/11/2026 | A, M |  | Reconcile test scope/current workflows against '+baseline+'; preserve original execution history; add NOT RUN specifications and 164-route matrix. |','TEST-01..08; FE-D03')
    replace('Unit tests call the methods of the business services directly, without HTTP and controllers. Integration tests send HTTP requests to all 128 API endpoints. System tests are executed on the screens.','Report 5.1 historically calls services directly; cases using real SQL Server are service/database integration tests, not pure unit tests. Isolated policy/math tests remain unit tests. Report 5.2 historically describes 128 endpoints; current source at '+baseline+' exposes 164 method/route pairs. API Current Matrix lists all 164 as NOT RUN specifications, not execution coverage or a simple 36-endpoint gap. System cases exercise screens.','TEST-01; TEST-02')
    replace('* Unit tests use a separate SQL Server database inside a transaction that is always rolled back, because the services rely on database locks, triggers and views. SMTP and the clock are replaced by test doubles.','* The historical suite labeled Unit uses real SQL Server and rollback; these are service/database integration cases because locks, triggers and views are dependencies. Only isolated logic without database/HTTP dependencies is pure unit. SMTP/clock doubles do not change that boundary.','TEST-02')
    replace('All 128 endpoints are checked without a token; no open Critical or Major security defect','Historical scope: 128 endpoints. Current planned matrix: 164 routes; login, invitation setup-password and forgot-password are anonymous exceptions. Protected routes require authentication; new specifications are NOT RUN','TEST-01; TEST-07')
    replace('| ms1 | Maintenance Supervisor (HN) | \\[test password\\] | ACTIVE | Accept, perform and report a repair |','| ms1 | Maintenance Supervisor (HN) | \\[test password\\] | ACTIVE | Coordinate/assign maintenance; old repair execution is not proof of current worker authorization |','FE-D03')
    marker='| ms2 | Maintenance Supervisor (HN) | \\[test password\\] | ACTIVE | Second supervisor: repeated acceptance of a repair, asset handover |'
    replace(marker,marker+'\n| mt1 (planned fixture) | MAINTENANCE_STAFF (HN) | \\[test password\\] | ACTIVE | Assigned repair, required photos and result; independent HK inspection; not seeded/executed by this update |\n| mt2 (planned fixture) | MAINTENANCE_STAFF (DN) | \\[test password\\] | ACTIVE | Unassigned/cross-branch negative cases; not seeded/executed by this update |','FE-D03')
    replace('Start of shift; actions that need a working shift','Automatic synchronization in branch-local schedule with eligibility; actions requiring WORKING attendance','TEST-04')
    replace('Each case has an xUnit test with the same ID','Historical claim of matching xUnit IDs: UNVERIFIED, archived harness unavailable','TEST-03')
    replace('128 API endpoints in 14 feature sheets','Historical 128 endpoints in 14 feature sheets; current 164-route API Current Matrix is separate and unexecuted','TEST-01')
    replace('Traceability: Unit\\_Test\\_Coverage.md, Integration\\_Test\\_Coverage.md and system-testing/System\\_Test\\_Coverage\\_Matrix.md. 133 of the 172 use cases are covered by the flows on the screens (Report 5.3 v2.1); the matrix lists the other 39\\.','Historical references Unit\\_Test\\_Coverage.md, Integration\\_Test\\_Coverage.md and system-testing/System\\_Test\\_Coverage\\_Matrix.md were not found in the audited workspace. The claimed 133/172 use-case coverage and 39 remaining cases are UNVERIFIED. See the [historical case inventory](../../plans/261127-2210-source-output-audit/test-case-traceability.csv); it is not execution evidence.','TEST-03')
    replace('* Line coverage of the services (Compact/Services) by unit tests is 83.8% (4093 of 4883 lines); details per service are in Unit\\_Test\\_Coverage.md.','* Historical service coverage claim: 83.8% (4093/4883). Coverage report/harness unavailable: UNVERIFIED, not current-source coverage.','TEST-03')
    replace('real users of the eight roles','real users of all current roles, including Maintenance Staff','FE-D03')
    marker='**Result by level (Round 3\\)**'
    notes='''**Evidence boundary — reconciliation 28/11/2026**

All original rounds and analysis below are historical: 1,307 cases, 1,187 passed, 117 failed and 3 unexecuted. Their original execution commit is **UNVERIFIED**. Do not assign the comparison baseline to those runs. Current comparison baseline: `'''+baseline+'''`. The separate audit TRX contains 338 results (308 passed, 30 skipped); it does not prove the historical 500 service cases or revised workbooks ran. Referenced harness, seed, screenshot and coverage archives remain unavailable.

Each workbook adds a **Reconciliation** sheet using its existing test columns/styles. Report 5.2 adds **API Current Matrix**. All new REV IDs are **NOT RUN/Pending**, excluded from historical summary formulas. Changed historical workflows link to new specifications; original assertions and actual results remain solely as history. Original summary counts must not be described as coverage of the additions.

The current specifications cover automatic shift synchronization and boundaries, supplies consumed once at acceptance, removed manual routes, direct full warehouse refill/rejection, delayed five-minute return, Maintenance Staff photos/results and independent HK inspection, anonymous login/setup/recovery, and transfer shortage pending reconciliation. They preserve unmet requirements. Twenty source findings remain **OPEN_SOURCE**, with regression specifications rather than claimed fixes. BUS-S03 recurring scope, DATA-S02 LOW definition and FE-S02 date/time semantics still require explicit decisions.

See [per-cell changes and evidence](../../plans/261128-0007-output-reconciliation/test-changes.json) and [validation report](../../plans/261128-0007-output-reconciliation/test-changes.md). All 1,307 historical rows were scanned for affected workflows, including method-group context. This is not a claim of full semantic verification of unrelated historical cases. No spreadsheet recalculation engine is available: formula/cache bytes are preserved; evaluated values remain unverified.

'''
    replace(marker,notes+marker,'TEST-03; TEST-08; FE-D03')
    file.write_text(text,encoding='utf-8')
    return changes
