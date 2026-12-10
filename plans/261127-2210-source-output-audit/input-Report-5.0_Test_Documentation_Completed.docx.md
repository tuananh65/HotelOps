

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

| Date | A\*
M, D | In charge | Change Description |
| ----- | ----- | ----- | ----- |
| 26/11/2026 | A |  | Complete the test documentation: scope, strategy, plan, test data, test cases and test reports for Report 5.1 v2.1, Report 5.2 v2.1, Report 5.3 v2.1 and Report 5.4 (executed on 25/11/2026 and 26/11/2026). |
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

Unit tests call the methods of the business services directly, without HTTP and controllers. Integration tests send HTTP requests to all 128 API endpoints. System tests are executed on the screens.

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
| Integration Test |  | API contracts, database schema, SRS
 | Every API endpoint with valid, invalid, boundary, unauthorised and unknown data; pipeline, transactions and database constraints | 100% of the executable cases are executed; pass rate at least 95%; no open Critical or Major defect |
| System Test |  | SRS business flows BF-01 to BF-06, supporting flows, NFR
 | End-to-end flows through all roles on the screens; security; performance; usability | 100% of the cases are executed; every business flow can be completed on the screens; no open Critical or Major defect |
| Acceptance Test |  | Report 5.3 test cases
Not scheduled yet | Business acceptance by real users of the eight roles | All business flows are accepted by the users |

**Constraints and assumptions**

* Tests ran on one local machine (macOS arm64) with SQL Server 2022 in Docker (amd64 emulation). Performance figures do not represent production.

* Tests ran on a copy of the source code; the product code was not changed.

* Unit tests use a separate SQL Server database inside a transaction that is always rolled back, because the services rely on database locks, triggers and views. SMTP and the clock are replaced by test doubles.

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
| Security and access control | Only authorised roles and branches can read and change data; sessions, passwords and errors do not leak information | Negative authorization, role matrix, changed ids, forged tokens, injection payloads, upload checks | All 128 endpoints are checked without a token; no open Critical or Major security defect |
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
| ms1 | Maintenance Supervisor (HN) | \[test password\] | ACTIVE | Accept, perform and report a repair |
| ms2 | Maintenance Supervisor (HN) | \[test password\] | ACTIVE | Second supervisor: repeated acceptance of a repair, asset handover |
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
| Shift and assignment | 1 “Ca ngày” (00:00–24:00) per role and branch | Every branch employee is PLANNED for the day of the run | Start of shift; actions that need a working shift |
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
| UT | Report-5.1\_Unit\_Test\_Completed.xlsx (v2.1) | 500 | 22 service modules, 131 methods or method groups, UTC001–UTC500: 218 normal, 206 abnormal, 76 boundary. Each case has an xUnit test with the same ID |
| IT | Report-5.2\_Integration\_Test\_Completed.xlsx (v2.1) | 576 \+ 32 security | 128 API endpoints in 14 feature sheets with request data, sheet API Test Data (566 data sets) and sheet SecurityTest |
| ST – functional | system-testing/Report-5.3\_System\_Test\_FRs\_Completed.xlsx (v2.1) | 158 | 14 workflow sheets: BF-01 to BF-06 (86 cases), SF-01 to SF-09 (72 cases) |
| ST – non-functional | system-testing/Report-5.4\_System\_Test\_NFRs\_Completed.xlsx | 24 \+ 17 | Security and performance |
| AT | Not prepared | — | The cases of Report 5.3 can be reused |

Traceability: Unit\_Test\_Coverage.md, Integration\_Test\_Coverage.md and system-testing/System\_Test\_Coverage\_Matrix.md. 133 of the 172 use cases are covered by the flows on the screens (Report 5.3 v2.1); the matrix lists the other 39\.

## **3\. Test Reports** {#3.-test-reports}

The tables by level and by flow show Round 3 (26/11/2026; non-functional system test: 25/11/2026). The rounds used different test suites: Round 1 (10/11/2026 and 12/11/2026) tested the former version; Round 2 tested the current version at unit and integration level (25/11/2026) and the former version at system level (12/11/2026). Their totals are in the summary table and cannot be compared case by case with Round 3\.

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

* Line coverage of the services (Compact/Services) by unit tests is 83.8% (4093 of 4883 lines); details per service are in Unit\_Test\_Coverage.md.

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

[embedded image omitted from text; see original document]