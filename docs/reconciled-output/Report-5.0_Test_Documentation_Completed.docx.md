

![][image1]

**CAPSTONE PROJECT REPORT**

**Report 5 – Software Test Documentation**

– Hanoi, Aug 2026 –

**Table of Contents**  
[Change Log	3](#change-log)

[I. Overall Plan	4](#i.-overall-plan)

[1\. Scope of Testing	4](#1.-scope-of-testing)

[2\. Test Strategy	5](#2.-test-strategy)

[2.1 Testing Types	6](#2.1-testing-types)

[2.2 Test Levels	6](#2.2-test-levels)

[2.3 Supporting Tools	6](#2.3-supporting-tools)

[3\. Test Plan	7](#3.-test-plan)

[3.1 Test Environment	7](#3.1-test-environment)

[3.2 Test Milestones	7](#3.2-test-milestones)

[II. Implementation & Schedule	8](#ii.-implementation-&-schedule)

[1\. Test Data	8](#1.-test-data)

[1.1 Minimum Test Account	8](#1.1-minimum-test-account)

[1.2 Minimum Domain Data	9](#1.2-minimum-domain-data)

[2\. Test Cases	10](#2.-test-cases)

[3\. Test Reports	10](#3.-test-reports)

[3.1 Summary Table	11](#3.1-summary-table)

[3.2 Test Levels’ Defects	12](#3.2-test-levels’-defects)

[3.3 Work Product’s Defects	12](#3.3-work-product’s-defects)

# **Change Log** {#change-log}

| Date | A\*M, D | In charge | Change Description |
| ----- | ----- | ----- | ----- |
| 26/11/2026 | A |  | Complete the test documentation: scope, strategy, plan, test data, test cases and test reports for Report 5.1 v2.1, Report 5.2 v2.1, Report 5.3 v2.1 and Report 5.4 (executed on 25/11/2026 and 26/11/2026). |
| 28/11/2026 | A, M |  | Reconcile test scope/current workflows against 5495c8503497d70d4d0e9b7282581468d783dbea; preserve original execution history; add NOT RUN specifications and 164-route matrix. |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |

\*A \- Added M \- Modified D \- Deleted

# **I. Overall Plan** {#i.-overall-plan}

## **1\. Scope of Testing** {#1.-scope-of-testing}

This document covers the testing of HotelOps in its current version: the Compact v2 web API (ASP.NET Core, /api/v2), the React web application and the SQL Server database (schema 3.0.0). The requirements under test are the use cases, business rules and non-functional requirements of Report 3 (SRS).

**Features in scope**

| Feature | System test sheet (Report 5.3) | UT | IT | ST |
| ----- | ----- | :---: | :---: | :---: |
| FE-01 Authentication, user and access | WF7 | ✓ | ✓ | ✓ |
| FE-02 Hotel structure | WF9 | ✓ | ✓ | ✓ |
| FE-03 Room operations and occupancy | WF1, WF2, WF10 | ✓ | ✓ | ✓ |
| FE-04 Housekeeping | WF1 | ✓ | ✓ | ✓ |
| FE-05 Inspection (paper checklist) | WF1 | ✓ | ✓ | ✓ |
| FE-06 Room issue, incident and maintenance | WF2 | ✓ | ✓ | ✓ |
| FE-07 Asset | WF12 | ✓ | ✓ | ✓ |
| FE-08 Inventory and shift supplies | WF3, WF8, WF11 | ✓ | ✓ | ✓ |
| FE-09 Material request | WF3 | ✓ | ✓ | ✓ |
| FE-10 Replenishment | WF4 | ✓ | ✓ | ✓ |
| FE-11 Operational task | WF5 | ✓ | ✓ | ✓ |
| FE-12 Workday and shift | WF5 | ✓ | ✓ | ✓ |
| FE-13 Internal request | WF6 | ✓ | ✓ | ✓ |
| FE-14 Notification and dashboard | WF13 | ✓ | ✓ | ✓ |
| FE-15 Report and audit | WF13 | ✓ | ✓ | ✓ |

Report 5.1 historically calls services directly; cases using real SQL Server are service/database integration tests, not pure unit tests. Isolated policy/math tests remain unit tests. Report 5.2 historically describes 128 endpoints; current source at 5495c8503497d70d4d0e9b7282581468d783dbea exposes 164 method/route pairs. API Current Matrix lists all 164 as NOT RUN specifications, not execution coverage or a simple 36-endpoint gap. System cases exercise screens.

**Non-functional requirements in scope:** security (24 system test cases in Report 5.4 and 32 integration test cases in Report 5.2), performance and concurrency (17 test cases in Report 5.4) and usability (8 test cases, sheet WF14 of Report 5.3).

**Not tested**

* Sending the temporary password by e-mail: no SMTP account in the test environment.

* Redirection from HTTP to HTTPS (TC-SEC-018) and availability (TC-PERF-017): they need the deployed environment.

* Browsers other than Chromium, real mobile devices

* The legacy API and front end that are still in the repository but are not hosted any more.

**Test stages**

| Stage | In charge | Inputs / time | Focus | Acceptance criteria (proposed) |
| ----- | ----- | ----- | ----- | ----- |
| Unit Test |  | Services in Compact/Services, GBR and SRS  | Methods of the 20 business services: normal result, refused input, boundary, permission and state rules | 100% of the test cases are executed; every failed case has a Defect ID; no open Critical or Major defect |
| Integration Test |  | API contracts, database schema, SRS | Every API endpoint with valid, invalid, boundary, unauthorised and unknown data; pipeline, transactions and database constraints | 100% of the executable cases are executed; pass rate at least 95%; no open Critical or Major defect |
| System Test |  | SRS business flows BF-01 to BF-06, supporting flows, NFR | End-to-end flows through all roles on the screens; security; performance; usability | 100% of the cases are executed; every business flow can be completed on the screens; no open Critical or Major defect |
| Acceptance Test |  | Report 5.3 test casesNot scheduled yet | Business acceptance by real users of all current roles, including Maintenance Staff | All business flows are accepted by the users |

**Constraints and assumptions**

* Tests ran on one local machine (macOS arm64) with SQL Server 2022 in Docker (amd64 emulation). Performance figures do not represent production.

* Tests ran on a copy of the source code; the product code was not changed.

* The historical suite labeled Unit uses real SQL Server and rollback; these are service/database integration cases because locks, triggers and views are dependencies. Only isolated logic without database/HTTP dependencies is pure unit. SMTP/clock doubles do not change that boundary.

* The expected result follows the SRS. A difference between the SRS and the software is recorded as Failed with a Defect ID, even when the software may be the intended behaviour.

* The schedule/alert worker is on during Report 5.3 v2.1 and off during Report 5.2 and Report 5.4, like production (DEF-ST-36).

* Two SQL interventions were needed in the system test: the request headers of the initial durable items of rooms 206 and 207 (no screen exists, DEF-ST-40) and the removal of the second branch of om1 before re-running seven cases (DEF-ST-64).

## **2\. Test Strategy** {#2.-test-strategy}

HotelOps is tested bottom-up at three executed levels (unit, integration, system) and one planned level (acceptance). Test cases are derived with equivalence partitioning, boundary value analysis, decision tables, state transition and error guessing. The system test is organised by business flow, so that each case follows the work of real roles on the screens.

### **2.1 Testing Types** {#2.1-testing-types}

| Testing type | Objective | Technique | Completion criteria |
| ----- | ----- | ----- | ----- |
| Functional | Each use case gives the result stated in the SRS | Equivalence partitioning, decision table, state transition; end-to-end business flows with several roles | All designed cases are executed; failed cases have a Defect ID |
| Input validation | Wrong, missing and limit values are refused with a clear message | Boundary value, equivalence partitioning, cancel path | Each mandatory field and limit of the tested forms is covered |
| Background job | Automatic shift end, overdue cleaning, low-stock alert and recurring schedule work without a user | Service calls with a movable clock (UT); API calls and worker runs (IT, ST) | Each implemented job has at least one test case |
| Security and access control | Only authorised roles and branches can read and change data; sessions, passwords and errors do not leak information | Negative authorization, role matrix, changed ids, forged tokens, injection payloads, upload checks | Historical scope: 128 endpoints. Current planned matrix: 164 routes; login, invitation setup-password and forgot-password are anonymous exceptions. Protected routes require authentication; new specifications are NOT RUN |
| Performance and concurrency | Response time and data correctness stay within SRS 4.2.3 under load and parallel changes | Sequential and concurrent load (10, 25, 50 virtual users), parallel posting and approval | p95 at most 3 s (dashboard and report 5 s); no wrong or negative stock |
| UI and usability | End users can finish the flows on the screens, in Vietnamese, with mouse or keyboard | Playwright in the browser; 1366x900, 390x844, 768x1024, 1920x1080; keyboard, double click, lost connection | Each flow has a screenshot per executed step |
| Regression | Corrected defects do not come back | Re-run of the failed cases and of the related flows | All failed cases of the previous round pass; planned after defect correction |

### **2.2 Test Levels** {#2.2-test-levels}

The table shows the testing types that are performed at each level. The acceptance test is planned and has not been executed.

| Type of Tests | Test Level |  |  |  |
| :---- | :---: | :---: | :---: | :---: |
|  | **Unit Test** | **Integration Test** | **System Test** | **Acceptance Test** |
| Functional Testing | ✓ | ✓ | ✓ | ✓ |
| Input Validation Testing | ✓ | ✓ | ✓ |  |
| Background Job Testing | ✓ | ✓ | ✓ |  |
| Security and Access Control Testing | ✓ | ✓ | ✓ |  |
| Performance and Concurrency Testing |  | ✓  | ✓ |  |
| UI and Usability Testing |  |  | ✓ | ✓ |
| Regression Testing | ✓ | ✓ | ✓ |  |

### **2.3 Supporting Tools** {#2.3-supporting-tools}

| Purpose | Tool | Vendor/In-house | Version |
| ----- | ----- | ----- | ----- |
| Unit test framework | xUnit; Microsoft.NET.Test.Sdk; xunit.runner.visualstudio | Open source; Microsoft | 2.9.3; 17.14.1; 3.1.4 |
| Database for unit tests | SQL Server 2022 in Docker; transaction and rollback per test | Microsoft | 16.0 |
| Unit test coverage | coverlet.collector | Open source | 6.0.4 |
| Integration, security and performance test | Python scripts (urllib, threads, sqlcmd) | In-house | Python 3.12 |
| System test on the screens | Playwright with Chromium headless shell | Microsoft | 1.62.1 |
| API test sample | Postman collection | Postman | — |
| Test case and report files | Excel workbooks of the report templates; openpyxl; LibreOffice for recalculation | In-house / open source | — |
| Defect management | Defect\_List.md (57 open, 10 closed) | In-house | — |

## **3\. Test Plan** {#3.-test-plan}

### **3.1 Test Environment** {#3.1-test-environment}

All levels run in a separate local test environment. No shared database, production data or external service is used.

| Purpose | Tool | Provider | Version |
| :---- | :---- | ----- | ----- |
| Test machine | macOS 26.7.1, Apple Silicon (arm64) | Apple | 26.7.1 |
| Server runtime | .NET SDK / ASP.NET Core | Microsoft | SDK 10.0.402 |
| API under test | HotelOps Compact v2, http\://127.0.0.1:5299 (Kestrel) | In-house | schema 3.0.0 |
| Web application under test | React build (Vite) at http\://127.0.0.1:5399 with proxy to the API | In-house | React 19, Vite 6 |
| Database server | SQL Server 2022 in Docker (amd64 image), database HotelOpsCompactAuditTest | Microsoft | 16.0 (2022-latest) |
| Container runtime | Docker | Docker | 29.4.3 |
| JavaScript runtime | Node.js | OpenJS Foundation | 24.22.3 |
| Web browser | Chromium headless shell, locale vi-VN, time zone Asia/Ho\_Chi\_Minh | Google | 153.0.8010.12 |

### **3.2 Test Milestones** {#3.2-test-milestones}

Dates of finished milestones come from the test results. Milestones without dates are to be scheduled by the team.

| Milestone Task | Start Date | End Date |
| :---- | :---: | :---: |
| Unit test Round 1 and integration test Round 1 on the former version (545 unit tests; 1 of 243 integration cases executed) | 10/11/2026 | 10/11/2026 |
| System test Round 1 and Round 2 on the former version | 12/11/2026 | 12/11/2026 |
| Source code review and gap analysis of the current version | 25/11/2026 | 25/11/2026 |
| Unit test Round 2 (Report 5.1 v1.2, 348 cases) | 25/11/2026 | 25/11/2026 |
| Integration test Round 2 (Report 5.2 v1.1, 340 cases and 32 security cases) | 25/11/2026 | 25/11/2026 |
| System test Round 3, non-functional (Report 5.4, 41 cases) | 25/11/2026 | 25/11/2026 |
| System test by business flow, first run of 59 cases (Report 5.3 v2.0) | 25/11/2026 | 25/11/2026 |
| Unit test Round 3 by service (Report 5.1 v2.1, 500 cases) | 26/11/2026 | 26/11/2026 |
| Integration test Round 3 by API endpoint (Report 5.2 v2.1, 576 cases and 32 security cases) | 26/11/2026 | 26/11/2026 |
| System test Round 3 by business flow (Report 5.3 v2.1, 158 cases) | 26/11/2026 | 26/11/2026 |
| Defect correction | Not scheduled | Not scheduled |
| Re-test and regression after defect correction | Not scheduled | Not scheduled |
| Acceptance test | Not scheduled | Not scheduled |

# **II. Implementation & Schedule** {#ii.-implementation-&-schedule}

## **1\. Test Data** {#1.-test-data}

The database is recreated from the installation scripts and a generated seed before each official run. Nothing is kept from an earlier run.

* **Unit test:** every test opens one database transaction, prepares the data it needs, calls the service and rolls back. The number of records before and after a run is the same.

* **Integration test:** the cases create their data through the API and find ids by code or user name, not by a fixed sequence number. They are not rolled back one by one; the database is recreated before the run. Some cases continue the record of an earlier case of the same sheet, so a sheet must be run from its first case. Splitting these chains is an open improvement.

* **System test:** a case is an end-to-end flow. The configuration and the opening stock are created on the screens by ST-SF-03-01 and ST-SF-03-02, which must run first. The run order is fixed in main.mjs.

* **Ids:** test data is identified by stable codes (user name, room number, item code). Database identities are read at run time.

### **1.1 Minimum Test Account** {#1.1-minimum-test-account}

Every account uses the password of the environment variable HOTELOPS\_TEST\_PW, which is not stored in documents or scripts. HN \= HotelOps Hà Nội, DN \= HotelOps Đà Nẵng.

| Username | Role | Password | Account Status | Purpose |
| :---- | :---- | :---- | ----- | :---- |
| admin | Administrator | \[test password\] | ACTIVE | Accounts, roles, branch access, hotel structure, audit log |
| admin2 | Administrator | \[test password\] | ACTIVE | Second administrator: revoke and keep the last administrator |
| owner | Owner | \[test password\] | ACTIVE | Read-only monitoring of all branches; every write is refused |
| om1 | Operations Manager (HN) | \[test password\] | ACTIVE | Configuration, shifts, operational tasks, assets, replenishment and transfer decisions |
| om2 | Operations Manager (DN) | \[test password\] | ACTIVE | Second branch: transfer request; access to data of another branch is refused |
| hks1 | Housekeeping Supervisor (HN) | \[test password\] | ACTIVE | Cleaning assignment, inspection, room issue verification |
| hks2 | Housekeeping Supervisor (HN) | \[test password\] | ACTIVE | Second supervisor: claim and release of a room issue, profile check |
| hk1 | Housekeeping Staff (HN) | \[test password\] | ACTIVE | Cleaning, rework, shift supplies, material request |
| hk2 | Housekeeping Staff (HN) | \[test password\] | ACTIVE | Room issue report, handover, operational task, evidence |
| hk3 | Housekeeping Staff (HN) | \[test password\] | ACTIVE | Employee without a task; profile update; login performance |
| ms1 | Maintenance Supervisor (HN) | \[test password\] | ACTIVE | Coordinate/assign maintenance; old repair execution is not proof of current worker authorization |
| ms2 | Maintenance Supervisor (HN) | \[test password\] | ACTIVE | Second supervisor: repeated acceptance of a repair, asset handover |
| mt1 (planned fixture) | MAINTENANCE_STAFF (HN) | \[test password\] | ACTIVE | Assigned repair, required photos and result; independent HK inspection; not seeded/executed by this update |
| mt2 (planned fixture) | MAINTENANCE_STAFF (DN) | \[test password\] | ACTIVE | Unassigned/cross-branch negative cases; not seeded/executed by this update |
| rec1 | Reception (HN) | \[test password\] | ACTIVE | Reservation, check-in, check-out, move, damage report |
| rec2 | Reception (HN) | \[test password\] | ACTIVE | Wrong passwords and account lock |
| sk1 | Storekeeper (HN) | \[test password\] | ACTIVE | Receipt, issue, stocktake, approval of material requests |
| sk3 | Storekeeper (HN) | \[test password\] | ACTIVE | Second storekeeper: issue after approval of another user (segregation of duties) |
| sk2 | Storekeeper (DN) | \[test password\] | ACTIVE | Receipt of an inter-branch transfer; branch scope |
| st.letan, st.nhieucn, st.doimk | Created during ST | \[temporary password\] | ACTIVE, INACTIVE | Created on the screens: first sign-in, role, second branch, deactivation, forced password change |

### **1.2 Minimum Domain Data** {#1.2-minimum-domain-data}

The table lists the seed of the system test (seed4.py). Report 5.1 (seed\_ut.py, without shift assignments) and Report 5.2 (seed3.py) use 24 rooms.

| Entity | Count | Required State | Purpose |
| :---- | ----- | :---- | :---- |
| Branch | 2 | HN and DN, ACTIVE | Branch scope, inter-branch transfer, monitoring of all branches |
| Department | 10 | 5 per branch: OPS, HK, ENG, FO, WH | Employment, internal requests to a department |
| Floor / room type | 6 / 4 | HN 4 floors, DN 2 floors; STD and DLX in each branch, capacity 2 | Structure maintenance and filters |
| Room | 40 | HN 32, DN 8; state DIRTY, none occupied, no open work | BF-01 starts from a dirty room; enough rooms that flows do not use the same room |
| Shift and assignment | 1 “Ca ngày” (00:00–24:00) per role and branch | Every branch employee is PLANNED for the day of the run | Automatic synchronization in branch-local schedule with eligibility; actions requiring WORKING attendance |
| Warehouse | 2 | One ACTIVE warehouse per branch; stock 0 | Opening receipt, issue, transfer, stocktake |
| Inventory item | 11 | Amenities, towels and durable items (for example BC01 Bàn chải, AM01 Ấm đun nước) | Shift supplies, material request, replenishment, missing item |
| Asset | 40 | One TV per room, condition GOOD | Broken device, asset lifecycle |
| Reference values | 13 | Units, priority, severity, asset type, item category | Mandatory lists of the forms |
| Opening stock and supply configuration | Created by ST-SF-03-01, ST-SF-03-02 | Posted receipt; configured shift supplies | Pre-condition of BF-01, BF-03, BF-04 |
| Report and request types | Created by SF-03 | Active types “Hỏng đồ vật”, “Thiếu đồ vật” and internal request types | Pre-condition of BF-02 and BF-06 |
| Initial durable item in a room | 2 (rooms 206, 207\) | One Ấm đun nước per room; header by SQL, issue on the screens (DEF-ST-40) | Missing item flow ST-BF-02-07, ST-BF-02-09 |

## **2\. Test Cases** {#2.-test-cases}

The test cases are kept in the workbooks of the report templates. Each executed case has a result, a date, evidence and, if it failed, a Defect ID.

| Level | File | Test cases | Content |
| ----- | ----- | :---: | ----- |
| UT | Report-5.1\_Unit\_Test\_Completed.xlsx (v2.1) | 500 | 22 service modules, 131 methods or method groups, UTC001–UTC500: 218 normal, 206 abnormal, 76 boundary. Historical claim of matching xUnit IDs: UNVERIFIED, archived harness unavailable |
| IT | Report-5.2\_Integration\_Test\_Completed.xlsx (v2.1) | 576 \+ 32 security | Historical 128 endpoints in 14 feature sheets; current 164-route API Current Matrix is separate and unexecuted with request data, sheet API Test Data (566 data sets) and sheet SecurityTest |
| ST – functional | system-testing/Report-5.3\_System\_Test\_FRs\_Completed.xlsx (v2.1) | 158 | 14 workflow sheets: BF-01 to BF-06 (86 cases), SF-01 to SF-09 (72 cases) |
| ST – non-functional | system-testing/Report-5.4\_System\_Test\_NFRs\_Completed.xlsx | 24 \+ 17 | Security and performance |
| AT | Not prepared | — | The cases of Report 5.3 can be reused |

Historical references Unit\_Test\_Coverage.md, Integration\_Test\_Coverage.md and system-testing/System\_Test\_Coverage\_Matrix.md were not found in the audited workspace. The claimed 133/172 use-case coverage and 39 remaining cases are UNVERIFIED. See the [historical case inventory](../../plans/261127-2210-source-output-audit/test-case-traceability.csv); it is not execution evidence.

## **3\. Test Reports** {#3.-test-reports}

The tables by level and by flow show Round 3 (26/11/2026; non-functional system test: 25/11/2026). The rounds used different test suites: Round 1 (10/11/2026 and 12/11/2026) tested the former version; Round 2 tested the current version at unit and integration level (25/11/2026) and the former version at system level (12/11/2026). Their totals are in the summary table and cannot be compared case by case with Round 3\.

**Evidence boundary — reconciliation 28/11/2026**

All original rounds and analysis below are historical: 1,307 cases, 1,187 passed, 117 failed and 3 unexecuted. Their original execution commit is **UNVERIFIED**. Do not assign the comparison baseline to those runs. Current comparison baseline: `5495c8503497d70d4d0e9b7282581468d783dbea`. The separate audit TRX contains 338 results (308 passed, 30 skipped); it does not prove the historical 500 service cases or revised workbooks ran. Referenced harness, seed, screenshot and coverage archives remain unavailable.

Each workbook adds a **Reconciliation** sheet using its existing test columns/styles. Report 5.2 adds **API Current Matrix**. All new REV IDs are **NOT RUN/Pending**, excluded from historical summary formulas. Changed historical workflows link to new specifications; original assertions and actual results remain solely as history. Original summary counts must not be described as coverage of the additions.

The current specifications cover automatic shift synchronization and boundaries, supplies consumed once at acceptance, removed manual routes, direct full warehouse refill/rejection, delayed five-minute return, Maintenance Staff photos/results and independent HK inspection, anonymous login/setup/recovery, and transfer shortage pending reconciliation. They preserve unmet requirements. Twenty source findings remain **OPEN_SOURCE**, with regression specifications rather than claimed fixes. BUS-S03 recurring scope, DATA-S02 LOW definition and FE-S02 date/time semantics still require explicit decisions.

See [per-cell changes and evidence](../../plans/261128-0007-output-reconciliation/test-changes.json) and [validation report](../../plans/261128-0007-output-reconciliation/test-changes.md). All 1,307 historical rows were scanned for affected workflows, including method-group context. This is not a claim of full semantic verification of unrelated historical cases. No spreadsheet recalculation engine is available: formula/cache bytes are preserved; evaluated values remain unverified.

**Result by level (Round 3\)**

| Level | Executed | Passed | Failed | Pass rate (of executed) | Coverage of designed cases |
| ----- | :---: | :---: | :---: | :---: | :---: |
| Unit test | 500 / 500 | 461 | 39 | 92.2% | 100% |
| Integration test (IT-\*) | 575 / 576 | 533 | 42 | 92.7% | 99.8% |
| Integration test – security | 32 / 32 | 30 | 2 | 93.8% | 100% |
| System test – functional | 158 / 158 | 129 | 29 | 81.6% | 100% |
| System test – security | 23 / 24 | 21 | 2 | 91.3% | 95.8% |
| System test – performance | 16 / 17 | 13 | 3 | 81.3% | 94.1% |

**Result of the system test by business flow**

| Flow | Cases | Passed | Failed | Steps that users cannot finish on the screens |
| ----- | :---: | :---: | :---: | ----- |
| BF-01 Room cleaning | 17 | 17 | 0 | — |
| BF-02 Incident and maintenance | 17 | 13 | 4 | Initial durable items cannot be recorded (DEF-ST-40); release of a room that passed inspection while blocked (DEF-ST-45) |
| BF-03 Material request | 16 | 13 | 3 | The approving storekeeper cannot issue (DEF-ST-25); a draft can be approved (DEF-ST-28) |
| BF-04 Replenishment | 9 | 7 | 2 | Duplicate open request (DEF-ST-44); form always refused (DEF-ST-52) |
| BF-05 Task and work-time | 14 | 9 | 5 | Housekeeping Staff cannot open an operational task (DEF-ST-31); own task cannot be confirmed (DEF-ST-55) |
| BF-06 Internal request | 13 | 9 | 4 | No reject, reopen and withdraw actions (DEF-ST-57, 34, 35); direct assignment (DEF-ST-62) |
| SF-01 to SF-09 Supporting flows | 72 | 61 | 11 | No screen to create a room (DEF-ST-60); hidden branch in forms (DEF-ST-59) |

**Analysis**

* The main flow of BF-01 is finished without a failed case. BF-05 and BF-06 have the lowest pass rates of the business flows (64% and 69%): several actions exist in the API or the SRS but have no button on the screens.

* The pass rate falls from unit test (92.2%) and integration test (92.7%) to the functional system test (81.6%). Most rules of the services are correct; the failures on the screens come from missing permissions, missing screens and the connection between steps.

* 31 of the 57 open defects can be reproduced by a unit test of a service. 21 appear only at system level; 15 of them were found by the tests on the screens of Report 5.3 v2.0 and v2.1.

* Performance: reads stay below the limit at 50 users (p95 86.9 ms), but parallel writes cause deadlocks (DEF-ST-47). Stock stays correct under parallel posting (TC-PERF-010).

* Historical service coverage claim: 83.8% (4093/4883). Coverage report/harness unavailable: UNVERIFIED, not current-source coverage.

* The exit criteria are not met: 17 Major defects are open. Priority for the team: DEF-ST-31, 55 (BF-05), DEF-ST-40 (BF-02), DEF-ST-25, 28 (BF-03), DEF-ST-59, 60 (administration), DEF-ST-36 and 47 (deployment and concurrency). Then run the regression round.

### **3.1 Summary Table** {#3.1-summary-table}

| Round | Metrics | UT | IT | ST | AT | Total | Note |
| ----- | :---: | :---: | :---: | :---: | :---: | :---: | ----- |
| **Round \#1** | **Total** | 545 | 243 | 175 | — | 963 | Former version. UT and IT: 10/11/2026. ST: 12/11/2026 (136 functional, 22 security, 17 performance) |
|  | **Passed** | 543 | 1 | 153 | — | 697 |  |
|  | **Failed** | 2 | 0 | 10 | — | 12 |  |
|  | **Not executed** | 0 | 242 | 12 | — | 254 | IT: designed only, 1 case executed; ST: 8 N/A, 4 not run |
| **Round \#2** | **Total** | 348 | 372 | 204 | — | 924 | UT and IT: current version, 25/11/2026. ST: former version, 12/11/2026 (165 functional, 22 security, 17 performance) |
|  | **Passed** | 339 | 332 | 167 | — | 838 |  |
|  | **Failed** | 9 | 39 | 27 | — | 75 |  |
|  | **Not executed** | 0 | 1 | 10 | — | 11 | IT-USR-23; ST: 4 N/A, 2 pending, 4 not run |
| **Round \#3** | **Total** | 500 | 608 | 199 | — | 1307 | Current version, 26/11/2026 (Report 5.4: 25/11/2026). IT: 576 \+ 32 security. ST: 158 functional \+ 24 security \+ 17 performance. AT: not executed |
|  | **Passed** | 461 | 563 | 163 | — | 1187 |  |
|  | **Failed** | 39 | 44 | 34 | — | 117 | Each failed case has a Defect ID |
|  | **Not executed** | 0 | 1 | 2 | — | 3 | IT-USR-23 (SMTP), TC-SEC-018 (HTTPS), TC-PERF-017 (availability) |

### **3.2 Test Levels’ Defects** {#3.2-test-levels’-defects}

| Metric | Review | UT | IT | ST | AT | Total | Note |
| ----- | :---: | :---: | :---: | :---: | :---: | :---: | ----- |
| **Total Defects** | 29 | 31 | 4 | 31 | — | 95 | Each defect is counted once, at the lowest level with a failed case. Review: findings of the source code review that no failed case covers |
| **Closed Defects** | 0 | 0 | 0 | 10 | — | 10 | Defects of the former version (DEF-ST-01 to 10), re-tested on the current version |
| **Open Defects (Critical)** | 0 | 0 | 0 | 0 | — | 0 | Two findings of the review rated Critical (SRC-01, SRC-07) are kept as High in Defect\_List.md (DEF-ST-21, DEF-ST-25) |
| **Open Defects (Major)** | 2 | 9 | 1 | 5 | — | 17 | Severity High. Review: DEF-ST-36 and SRC-58 |
| **Open Defects (Medium)** | 9 | 13 | 3 | 9 | — | 34 |  |
| **Open Defects (Low)** | 18 | 9 | 0 | 7 | — | 34 |  |
| **Total Open Defects** | 29 | 31 | 4 | 21 | — | 85 | 57 in Defect\_List.md (DEF-ST) and 28 review findings without a test (audit-20261125/04\_SOURCE\_CODE\_ISSUES.md) |

### **3.3 Work Product’s Defects** {#3.3-work-product’s-defects}

| Product | Review | UT | IT | ST | AT | Total | Note |
| ----- | :---: | :---: | :---: | :---: | :---: | :---: | ----- |
| **Software Package** | 29 | 31 | 4 | 31 | — | 95 | 85 open, 10 closed (see 3.2) |
| **Report 1 (Intro)** | — | — | — | — | — | — |  |
| **Report 2 (Plan)** | — | — | — | — | — | — |  |
| **Report 3 (SRS)** | 57 | — | — | — | — | 57 | Differences between SRS and software;  |
| **Report 4 (SDS and diagrams)** | 33 | — | — | — | — | 33 | Described the former version;  |
| **Report 5.1 (UT)** | 7 | — | — | — | — | 7 | Replaced by v1.2, v2.0 and v2.1 |
| **Report 5.2 (IT)** | 5 | — | — | — | — | 5 | Replaced by v1.1, v2.0 and v2.1 |
| **Report 5.3 (ST – functional) and test documents** | 8 | — | — | — | — | 8 | Replaced by v1.2, v2.0 and v2.1 |
| **Report 5.4 (ST – non-functional)** | 3 | — | — | — | — | 3 | Updated for Round 3 |
| **Other project documents** | 25 | — | — | — | — | 25 | Documents outside the reports (database, deployment, user guide, missing documents); listed in 04\_UNRESOLVED\_ISSUES.md |
| **Total** | 167 | 31 | 4 | 31 | — | 233 |  |

[image1]: <data:image/png;base64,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>