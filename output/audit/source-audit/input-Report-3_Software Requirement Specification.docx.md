

![][image1]

**CAPSTONE PROJECT REPORT**

**Report 3 – Software Requirement Specification**

– Hanoi, Aug 2026 –

**Table of Contents**

[Change Log	9](#change-log)

[Definition and Acronyms	10](#definition-and-acronyms)

[I. Overall Requirements	10](#i.-overall-requirements)

[1\. Context Diagram	10](#1.-context-diagram)

[2\. Main Business Flow	10](#2.-main-business-flow)

[2.1 Room Cleaning, Inspection and Readiness (BF-01)	10](#2.1-room-cleaning,-inspection-and-readiness-\(bf-01\))

[2.2 Incident, Maintenance and Asset Resolution (BF-02)	11](#2.2-incident,-maintenance-and-asset-resolution-\(bf-02\))

[2.3 Material Request, Stock Issue and Return (BF-03)	12](#2.3-material-request,-stock-issue-and-return-\(bf-03\))

[2.4 Replenishment and Supplier Delivery (BF-04)	13](#2.4-replenishment-and-supplier-delivery-\(bf-04\))

[2.5 Operational Task, Recurring Work and Work-Time (BF-05)	15](#2.5-operational-task,-recurring-work-and-work-time-\(bf-05\))

[2.6 Cross-Department Internal Request (BF-06)	15](#2.6-cross-department-internal-request-\(bf-06\))

[3\. Conceptual Data Model	17](#3.-conceptual-data-model)

[3.1 Entity Relationship Diagram	17](#3.1-entity-relationship-diagram)

[3.2 Entity Descriptions	17](#3.2-entity-descriptions)

[3.3 Data Business Rules	27](#3.3-data-business-rules)

[4\. User Requirements	28](#4.-user-requirements)

[4.1 Actors	28](#4.1-actors)

[4.2 Use Cases (UC)	29](#4.2-use-cases-\(uc\))

[4.3 Use Case Diagrams	39](#4.3-use-case-diagrams)

[4.4 Permission Matrix	47](#4.4-permission-matrix)

[5\. System Functionalities	52](#5.-system-functionalities)

[5.1 Screen Inventory	52](#5.1-screen-inventory)

[5.2 External API Inventory	61](#5.2-external-api-inventory)

[5.3 Background Job Inventory	61](#5.3-background-job-inventory)

[II. Use Case Specifications	62](#ii.-use-case-specifications)

[1\. Authentication & Role Management (FE-01)	62](#1.-authentication-&-role-management-\(fe-01\))

[1.1 UC-001 Login	62](#1.1-uc-001-login)

[1.2 UC-002 Logout	63](#1.2-uc-002-logout)

[1.3 UC-003 Change Password	64](#1.3-uc-003-change-password)

[1.4 UC-004 Create User Account	65](#1.4-uc-004-create-user-account)

[1.5 UC-005 Update User Account	66](#1.5-uc-005-update-user-account)

[1.6 UC-006 Activate/Deactivate User Account	68](#1.6-uc-006-activate/deactivate-user-account)

[1.7 UC-007 Assign User to Branch/Department	69](#1.7-uc-007-assign-user-to-branch/department)

[1.8 UC-008 Create/Update User Role	70](#1.8-uc-008-create/update-user-role)

[1.9 UC-009 Configure Role Permissions	71](#1.9-uc-009-configure-role-permissions)

[1.10 UC-010 Assign/Revoke User Roles	72](#1.10-uc-010-assign/revoke-user-roles)

[1.11 UC-011 Review User Access Permissions	73](#1.11-uc-011-review-user-access-permissions)

[1.12 UC-141 View User List	73](#1.12-uc-141-view-user-list)

[1.13 UC-167 Reset Password by Email	74](#1.13-uc-167-reset-password-by-email)

[1.14 UC-168 View/Update Personal Profile	75](#1.14-uc-168-view/update-personal-profile)

[2\. Hotel Structure Management (FE-02)	76](#2.-hotel-structure-management-\(fe-02\))

[2.1 UC-012 Update Branch Information	76](#2.1-uc-012-update-branch-information)

[2.2 UC-013 View Branch Structure	77](#2.2-uc-013-view-branch-structure)

[2.3 UC-014 Create Floor/Area	78](#2.3-uc-014-create-floor/area)

[2.4 UC-015 Update Floor/Area	79](#2.4-uc-015-update-floor/area)

[2.5 UC-016 Deactivate Floor/Area	80](#2.5-uc-016-deactivate-floor/area)

[2.6 UC-017 Create Room Type	81](#2.6-uc-017-create-room-type)

[2.7 UC-018 Update Room Type	81](#2.7-uc-018-update-room-type)

[2.8 UC-019 Deactivate Room Type	82](#2.8-uc-019-deactivate-room-type)

[2.9 UC-020 Create Room	83](#2.9-uc-020-create-room)

[2.10 UC-021 Update Room Information	84](#2.10-uc-021-update-room-information)

[2.11 UC-022 Deactivate Room	85](#2.11-uc-022-deactivate-room)

[2.12 UC-023 View Room Directory	86](#2.12-uc-023-view-room-directory)

[2.13 UC-024 Create Department	86](#2.13-uc-024-create-department)

[2.14 UC-025 Update Department	87](#2.14-uc-025-update-department)

[2.15 UC-026 Deactivate Department	88](#2.15-uc-026-deactivate-department)

[2.16 UC-142 View Room Types List	89](#2.16-uc-142-view-room-types-list)

[3\. Room Operations (FE-03)	90](#3.-room-operations-\(fe-03\))

[3.1 UC-027 Manage Operational Room Status	90](#3.1-uc-027-manage-operational-room-status)

[3.2 UC-145 Reserve/Cancel Room Reservation	91](#3.2-uc-145-reserve/cancel-room-reservation)

[3.3 UC-146 Check In/Check Out Room	92](#3.3-uc-146-check-in/check-out-room)

[3.4 UC-147 Move Room Occupancy	93](#3.4-uc-147-move-room-occupancy)

[3.5 UC-148 Block/Unblock Room Manually	94](#3.5-uc-148-block/unblock-room-manually)

[4\. Housekeeping Management (FE-04)	95](#4.-housekeeping-management-\(fe-04\))

[4.1 UC-028 Create Cleaning Task	95](#4.1-uc-028-create-cleaning-task)

[4.2 UC-029 Assign Cleaning Task	96](#4.2-uc-029-assign-cleaning-task)

[4.3 UC-030 Reassign Cleaning Task	97](#4.3-uc-030-reassign-cleaning-task)

[4.4 UC-031 Start Cleaning Task	98](#4.4-uc-031-start-cleaning-task)

[4.5 UC-032 Update Cleaning Progress	99](#4.5-uc-032-update-cleaning-progress)

[4.6 UC-033 Report Cleaning Blocker	100](#4.6-uc-033-report-cleaning-blocker)

[4.7 UC-034 Complete Cleaning Task	101](#4.7-uc-034-complete-cleaning-task)

[4.8 UC-035 Receive Rework Task	102](#4.8-uc-035-receive-rework-task)

[4.9 UC-036 Complete Cleaning Rework	103](#4.9-uc-036-complete-cleaning-rework)

[4.10 UC-037 Monitor Cleaning Tasks	104](#4.10-uc-037-monitor-cleaning-tasks)

[4.11 UC-038 View Room Turnover History	105](#4.11-uc-038-view-room-turnover-history)

[4.12 UC-171 Reconcile Cleaning Supplies	106](#4.12-uc-171-reconcile-cleaning-supplies)

[4.13 UC-172 Record Overdue Cleaning	107](#4.13-uc-172-record-overdue-cleaning)

[5\. Room Quality Inspection (FE-05)	108](#5.-room-quality-inspection-\(fe-05\))

[5.1 UC-039 Create Room Inspection Checklist	108](#5.1-uc-039-create-room-inspection-checklist)

[5.2 UC-040 Update Room Inspection Checklist	109](#5.2-uc-040-update-room-inspection-checklist)

[5.3 UC-041 Assign Room Inspection	110](#5.3-uc-041-assign-room-inspection)

[5.4 UC-042 Perform Room Inspection	110](#5.4-uc-042-perform-room-inspection)

[5.5 UC-043 Record Inspection Defects	112](#5.5-uc-043-record-inspection-defects)

[5.6 UC-044 Approve Room Inspection	112](#5.6-uc-044-approve-room-inspection)

[5.7 UC-045 Reject Room Inspection	113](#5.7-uc-045-reject-room-inspection)

[5.8 UC-046 Request Cleaning Rework	114](#5.8-uc-046-request-cleaning-rework)

[5.9 UC-047 Reinspect Room	115](#5.9-uc-047-reinspect-room)

[5.10 UC-048 View Room Inspection History	116](#5.10-uc-048-view-room-inspection-history)

[6\. Incident & Maintenance Management (FE-06)	117](#6.-incident-&-maintenance-management-\(fe-06\))

[6.1 UC-049 Report Incident	117](#6.1-uc-049-report-incident)

[6.2 UC-050 Classify Incident	118](#6.2-uc-050-classify-incident)

[6.3 UC-051 Attach Incident Evidence	119](#6.3-uc-051-attach-incident-evidence)

[6.4 UC-052 Triage Incident	120](#6.4-uc-052-triage-incident)

[6.5 UC-053 Assign Maintenance Work	121](#6.5-uc-053-assign-maintenance-work)

[6.6 UC-054 Accept and Start Maintenance	122](#6.6-uc-054-accept-and-start-maintenance)

[6.7 UC-055 Update Maintenance Progress	123](#6.7-uc-055-update-maintenance-progress)

[6.8 UC-056 Block Room Due to Incident	124](#6.8-uc-056-block-room-due-to-incident)

[6.9 UC-057 Escalate Critical Incident	125](#6.9-uc-057-escalate-critical-incident)

[6.10 UC-058 Resolve Maintenance Incident	126](#6.10-uc-058-resolve-maintenance-incident)

[6.11 UC-059 Verify and Close Incident	127](#6.11-uc-059-verify-and-close-incident)

[6.12 UC-060 Reopen Incident	128](#6.12-uc-060-reopen-incident)

[6.13 UC-061 Create Preventive Maintenance Schedule	129](#6.13-uc-061-create-preventive-maintenance-schedule)

[6.14 UC-062 Execute Scheduled Maintenance	130](#6.14-uc-062-execute-scheduled-maintenance)

[6.15 UC-063 Manage Work Categories	131](#6.15-uc-063-manage-work-categories)

[6.16 UC-064 Manage Operational Reference Data	132](#6.16-uc-064-manage-operational-reference-data)

[6.17 UC-143 View Incidents List	133](#6.17-uc-143-view-incidents-list)

[6.18 UC-144 View Maintenance List	134](#6.18-uc-144-view-maintenance-list)

[6.19 UC-156 Report Room Issue	135](#6.19-uc-156-report-room-issue)

[6.20 UC-157 Verify Room Issue	136](#6.20-uc-157-verify-room-issue)

[6.21 UC-158 Supply Material for Room Issue	137](#6.21-uc-158-supply-material-for-room-issue)

[6.22 UC-159 Reinspect Room Issue	138](#6.22-uc-159-reinspect-room-issue)

[6.23 UC-162 Configure Room Issue Types	139](#6.23-uc-162-configure-room-issue-types)

[7\. Asset & Equipment Management (FE-07)	140](#7.-asset-&-equipment-management-\(fe-07\))

[7.1 UC-065 Register Asset/Equipment	140](#7.1-uc-065-register-asset/equipment)

[7.2 UC-066 Update Asset Information	141](#7.2-uc-066-update-asset-information)

[7.3 UC-067 Assign Asset to Location	141](#7.3-uc-067-assign-asset-to-location)

[7.4 UC-068 Transfer Asset Location	142](#7.4-uc-068-transfer-asset-location)

[7.5 UC-069 Record Asset Handover	143](#7.5-uc-069-record-asset-handover)

[7.6 UC-070 Update Asset Condition	144](#7.6-uc-070-update-asset-condition)

[7.7 UC-071 View Asset Profile	145](#7.7-uc-071-view-asset-profile)

[7.8 UC-072 Review Asset Maintenance History	146](#7.8-uc-072-review-asset-maintenance-history)

[7.9 UC-073 Review Assets by Location	147](#7.9-uc-073-review-assets-by-location)

[7.10 UC-074 Retire/Deactivate Asset	147](#7.10-uc-074-retire/deactivate-asset)

[8\. Inventory Management (FE-08)	148](#8.-inventory-management-\(fe-08\))

[8.1 UC-075 Manage Warehouses	148](#8.1-uc-075-manage-warehouses)

[8.2 UC-076 Manage Inventory Items	149](#8.2-uc-076-manage-inventory-items)

[8.3 UC-077 Manage Units of Measurement	150](#8.3-uc-077-manage-units-of-measurement)

[8.4 UC-078 Configure Minimum Stock Levels	151](#8.4-uc-078-configure-minimum-stock-levels)

[8.5 UC-079 Create Stock Receipt	152](#8.5-uc-079-create-stock-receipt)

[8.6 UC-080 Verify and Post Stock Receipt	153](#8.6-uc-080-verify-and-post-stock-receipt)

[8.7 UC-081 Issue Stock	154](#8.7-uc-081-issue-stock)

[8.8 UC-082 Return Materials to Stock	155](#8.8-uc-082-return-materials-to-stock)

[8.9 UC-083 Create Stock Transfer	156](#8.9-uc-083-create-stock-transfer)

[8.10 UC-084 Confirm Stock Transfer Receipt	157](#8.10-uc-084-confirm-stock-transfer-receipt)

[8.11 UC-085 Conduct Stocktake	158](#8.11-uc-085-conduct-stocktake)

[8.12 UC-086 Reconcile Stocktake Discrepancies	159](#8.12-uc-086-reconcile-stocktake-discrepancies)

[8.13 UC-087 Adjust Stock Balance	160](#8.13-uc-087-adjust-stock-balance)

[8.14 UC-088 Reverse Stock Transaction	161](#8.14-uc-088-reverse-stock-transaction)

[8.15 UC-089 View Stock Balance and Movement Ledger	162](#8.15-uc-089-view-stock-balance-and-movement-ledger)

[8.16 UC-090 Return Unused Materials	163](#8.16-uc-090-return-unused-materials)

[8.17 UC-149 Configure Room Supplies	164](#8.17-uc-149-configure-room-supplies)

[8.18 UC-150 Set Branch Minimum Stock	165](#8.18-uc-150-set-branch-minimum-stock)

[8.19 UC-151 View Staff Supplies	166](#8.19-uc-151-view-staff-supplies)

[8.20 UC-152 Allocate Supplies at Shift Start	166](#8.20-uc-152-allocate-supplies-at-shift-start)

[8.21 UC-153 Request and Process Supply Refill	167](#8.21-uc-153-request-and-process-supply-refill)

[8.22 UC-154 Return Supplies at Shift End	169](#8.22-uc-154-return-supplies-at-shift-end)

[8.23 UC-160 Request and Approve Inter-Branch Transfer	170](#8.23-uc-160-request-and-approve-inter-branch-transfer)

[9\. Material Request Management (FE-09)	171](#9.-material-request-management-\(fe-09\))

[9.1 UC-091 Create Material Request	171](#9.1-uc-091-create-material-request)

[9.2 UC-092 Link Material Request to Work	172](#9.2-uc-092-link-material-request-to-work)

[9.3 UC-093 Update/Cancel Material Request	173](#9.3-uc-093-update/cancel-material-request)

[9.4 UC-094 Review Material Request	174](#9.4-uc-094-review-material-request)

[9.5 UC-095 Approve/Reject Material Request	175](#9.5-uc-095-approve/reject-material-request)

[9.6 UC-096 Check Material Availability	176](#9.6-uc-096-check-material-availability)

[9.7 UC-097 Issue Approved Materials	177](#9.7-uc-097-issue-approved-materials)

[9.8 UC-098 Manage Partial Material Fulfillment	178](#9.8-uc-098-manage-partial-material-fulfillment)

[9.9 UC-099 Track Material Request History	178](#9.9-uc-099-track-material-request-history)

[10\. Material Replenishment Management (FE-10)	179](#10.-material-replenishment-management-\(fe-10\))

[10.1 UC-100 Create Replenishment Request	179](#10.1-uc-100-create-replenishment-request)

[10.2 UC-101 Track Material Replenishment	181](#10.2-uc-101-track-material-replenishment)

[10.3 UC-155 Approve Replenishment Request	182](#10.3-uc-155-approve-replenishment-request)

[11\. Task Assignment Management (FE-11)	183](#11.-task-assignment-management-\(fe-11\))

[11.1 UC-102 Create Operational Task	183](#11.1-uc-102-create-operational-task)

[11.2 UC-103 Set Task Priority and Deadline	184](#11.2-uc-103-set-task-priority-and-deadline)

[11.3 UC-104 Assign/Reassign Task	185](#11.3-uc-104-assign/reassign-task)

[11.4 UC-105 Review and Verify Task Completion	186](#11.4-uc-105-review-and-verify-task-completion)

[11.5 UC-106 Reopen Assigned Task	187](#11.5-uc-106-reopen-assigned-task)

[11.6 UC-107 Accept Assigned Task	188](#11.6-uc-107-accept-assigned-task)

[11.7 UC-108 Start Assigned Task	189](#11.7-uc-108-start-assigned-task)

[11.8 UC-109 Update Task Progress	189](#11.8-uc-109-update-task-progress)

[11.9 UC-110 Pause/Resume Task	190](#11.9-uc-110-pause/resume-task)

[11.10 UC-112 Complete Assigned Task	191](#11.10-uc-112-complete-assigned-task)

[11.11 UC-113 Review Task Workload and Time Logs	192](#11.11-uc-113-review-task-workload-and-time-logs)

[12\. Work-Time & Workday Tracking (FE-12)	193](#12.-work-time-&-workday-tracking-\(fe-12\))

[12.1 UC-111 Record Actual Working Time	193](#12.1-uc-111-record-actual-working-time)

[12.2 UC-138 Manage Operational Workday and Shift Records	194](#12.2-uc-138-manage-operational-workday-and-shift-records)

[12.3 UC-139 Record Workday Start and End	195](#12.3-uc-139-record-workday-start-and-end)

[12.4 UC-140 Manage Operational Shift Handover	197](#12.4-uc-140-manage-operational-shift-handover)

[12.5 UC-163 Assign Shifts in Batch	198](#12.5-uc-163-assign-shifts-in-batch)

[12.6 UC-164 End Shift Automatically	199](#12.6-uc-164-end-shift-automatically)

[12.7 UC-165 View Personal Attendance Summary	199](#12.7-uc-165-view-personal-attendance-summary)

[13\. Internal Request Management (FE-13)	200](#13.-internal-request-management-\(fe-13\))

[13.1 UC-114 Create Internal Request	200](#13.1-uc-114-create-internal-request)

[13.2 UC-115 Route and Assign Internal Request	201](#13.2-uc-115-route-and-assign-internal-request)

[13.3 UC-116 Accept/Reject Internal Request	202](#13.3-uc-116-accept/reject-internal-request)

[13.4 UC-117 Update Internal Request Progress	203](#13.4-uc-117-update-internal-request-progress)

[13.5 UC-118 Create Linked Operational Work	204](#13.5-uc-118-create-linked-operational-work)

[13.6 UC-119 Record Request Handover	205](#13.6-uc-119-record-request-handover)

[13.7 UC-120 Complete Internal Request	206](#13.7-uc-120-complete-internal-request)

[13.8 UC-121 Reopen Internal Request	207](#13.8-uc-121-reopen-internal-request)

[13.9 UC-122 Escalate Overdue Internal Request	208](#13.9-uc-122-escalate-overdue-internal-request)

[13.10 UC-123 View Internal Request History	209](#13.10-uc-123-view-internal-request-history)

[13.11 UC-161 Configure Internal Request Types	210](#13.11-uc-161-configure-internal-request-types)

[13.12 UC-166 Process Request Queue	211](#13.12-uc-166-process-request-queue)

[14\. Notification & Operational Dashboard (FE-14)	212](#14.-notification-&-operational-dashboard-\(fe-14\))

[14.1 UC-124 Receive Assignment Notifications	212](#14.1-uc-124-receive-assignment-notifications)

[14.2 UC-125 Receive Approval Notifications	213](#14.2-uc-125-receive-approval-notifications)

[14.3 UC-126 Receive Inspection and Incident Alerts	214](#14.3-uc-126-receive-inspection-and-incident-alerts)

[14.4 UC-127 Receive Overdue Work Alerts	215](#14.4-uc-127-receive-overdue-work-alerts)

[14.5 UC-128 Receive Low Stock Alerts	216](#14.5-uc-128-receive-low-stock-alerts)

[14.6 UC-129 View Notification Center	217](#14.6-uc-129-view-notification-center)

[14.7 UC-130 Acknowledge Notifications	218](#14.7-uc-130-acknowledge-notifications)

[14.8 UC-131 View Room Readiness Dashboard	219](#14.8-uc-131-view-room-readiness-dashboard)

[14.9 UC-132 View Task Workload Dashboard	220](#14.9-uc-132-view-task-workload-dashboard)

[14.10 UC-133 View Incident and Maintenance Dashboard	220](#14.10-uc-133-view-incident-and-maintenance-dashboard)

[14.11 UC-134 View Inventory and Material Dashboard	221](#14.11-uc-134-view-inventory-and-material-dashboard)

[14.12 UC-169 View Operations Action Center	222](#14.12-uc-169-view-operations-action-center)

[14.13 UC-170 Monitor All Branches	223](#14.13-uc-170-monitor-all-branches)

[15\. Operational Reports & Audit History (FE-15)	224](#15.-operational-reports-&-audit-history-\(fe-15\))

[15.1 UC-135 Generate and Export Operational Reports	224](#15.1-uc-135-generate-and-export-operational-reports)

[15.2 UC-136 View Audit Logs	225](#15.2-uc-136-view-audit-logs)

[15.3 UC-137 Inspect Record Change History	225](#15.3-uc-137-inspect-record-change-history)

[III. Functional Requirements	226](#iii.-functional-requirements)

[1\. Authentication & Role Management (FE-01)	227](#1.-authentication-&-role-management-\(fe-01\)-1)

[1.1 Authentication	227](#1.1-authentication)

[1.2 User Management	228](#1.2-user-management)

[2\. Hotel Structure (FE-02)	233](#2.-hotel-structure-\(fe-02\))

[2.1 Room Management	233](#2.1-room-management)

[2.2 Room Type Management	237](#2.2-room-type-management)

[3\. Room Operations (FE-03)	239](#3.-room-operations-\(fe-03\)-1)

[3.1 Room Readiness	239](#3.1-room-readiness)

[4\. Housekeeping Management (FE-04)	241](#4.-housekeeping-management-\(fe-04\)-1)

[4.1 Cleaning Task Management	241](#4.1-cleaning-task-management)

[5\. Room Inspection (FE-05)	245](#5.-room-inspection-\(fe-05\))

[5.1 Inspection Management	245](#5.1-inspection-management)

[6\. Incident & Maintenance (FE-06)	249](#6.-incident-&-maintenance-\(fe-06\))

[6.1 Incident Management	249](#6.1-incident-management)

[6.2 Maintenance Execution	253](#6.2-maintenance-execution)

[7\. Asset & Equipment Management (FE-07)	257](#7.-asset-&-equipment-management-\(fe-07\)-1)

[7.1 Asset Management	257](#7.1-asset-management)

[8\. Inventory Management (FE-08)	262](#8.-inventory-management-\(fe-08\)-1)

[8.1 Inventory Monitoring	262](#8.1-inventory-monitoring)

[8.2 Stock Transactions	264](#8.2-stock-transactions)

[9\. Material Request Management (FE-09)	269](#9.-material-request-management-\(fe-09\)-1)

[9.1 Material Requests	269](#9.1-material-requests)

[10\. Replenishment Management (FE-10)	274](#10.-replenishment-management-\(fe-10\))

[10.1 Replenishment Tracking	274](#10.1-replenishment-tracking)

[11\. Task Assignment Management (FE-11)	277](#11.-task-assignment-management-\(fe-11\)-1)

[11.1 Operational Tasks	277](#11.1-operational-tasks)

[12\. Work-Time Management (FE-12)	282](#12.-work-time-management-\(fe-12\))

[12.1 Shift Management	282](#12.1-shift-management)

[12.2 Shift Handover	284](#12.2-shift-handover)

[13\. Internal Request Management (FE-13)	286](#13.-internal-request-management-\(fe-13\)-1)

[13.1 Internal Requests	286](#13.1-internal-requests)

[14\. Notification & Operational Dashboard (FE-14)	291](#14.-notification-&-operational-dashboard-\(fe-14\)-1)

[14.1 Operational Dashboard	291](#14.1-operational-dashboard)

[15\. Operational Reports & Audit History (FE-15)	294](#15.-operational-reports-&-audit-history-\(fe-15\)-1)

[15.1 Reporting	294](#15.1-reporting)

[15.2 Audit History	296](#15.2-audit-history)

[16\. Background Job Inventory	297](#16.-background-job-inventory)

[16.1 Check Overdue and At-Risk Work (JOB-01)	297](#16.1-check-overdue-and-at-risk-work-\(job-01\))

[16.2 Check Low Stock (JOB-02)	298](#16.2-check-low-stock-\(job-02\))

[16.3 Retry Failed Notifications (JOB-03)	298](#16.3-retry-failed-notifications-\(job-03\))

[16.4 Generate Preventive Maintenance Occurrences (JOB-04)	299](#16.4-generate-preventive-maintenance-occurrences-\(job-04\))

[16.5 Generate Recurring Tasks (JOB-05)	299](#16.5-generate-recurring-tasks-\(job-05\))

[16.6 Clean Up Old Notifications and Audit Log Entries (JOB-06)	300](#16.6-clean-up-old-notifications-and-audit-log-entries-\(job-06\))

[17\. External API Inventory	300](#17.-external-api-inventory)

[17.1 HTTP Method: URL pattern (API-ID)	300](#17.1-http-method:-url-pattern-\(api-id\))

[17.2 VnPay Webhook (API-02)	300](#17.2-vnpay-webhook-\(api-02\))

[17.3 SePay Webhook (API-03)	300](#17.3-sepay-webhook-\(api-03\))

[IV. Non-Functional Requirements	300](#iv.-non-functional-requirements)

[4\. Non-Functional Requirements	300](#4.-non-functional-requirements)

[4.1 Interfaces	300](#4.1-interfaces)

[4.2 Quality Attributes	302](#4.2-quality-attributes)

[V. Requirement Appendix	306](#v.-requirement-appendix)

[1\. Business Rules	306](#1.-business-rules)

[2\. System Messages	333](#2.-system-messages)

[3\. Other Requirements	336](#3.-other-requirements)

[3.1 Common Exception Flows	336](#3.-other-requirements)

[3.2 System Parameters	336](#heading=h.tw1984jvvrbq)

[3.3 Status Catalog	337](#3.-other-requirements)

[3.4 Status Transitions	339](#heading=h.99hq5wfh2w7f)

[3.5 KPI and Report Catalog	345](#heading=h.tnh4p4rb65rh)

[3.6 Scheduled Processing	346](#heading=h.nuuuu997pavg)

[3.7 Implementation Status	346](#heading=h.azgsc8dvewz9)

# **Change Log** {#change-log}

| Date | A\*
M, D | In charge | Change Description |
| ----- | ----- | ----- | ----- |
| 30/09/2026 | A | BaoDG | Add User Requirements |
| 01/10/2026 | M | BaoDG | Update User Requirements |
| 01/10/2026 | A | KienTN | Add Screen Flow |
| 03/10/2026 | M | KienTN | Update Screen Flow |
| 04/10/2026 | A | KienTN | Add Screen List |
| 25/11/2026 | M |  | Update actors, permission matrix, use cases, business rules, statuses and screens to the eight-role model and the current implementation (P0 decisions of 24/11/2026). |
| 25/11/2026 | A |  | Add UC-145 to UC-172, GBR-166 to GBR-194, MSG36 to MSG41, SYS-PAR-22 to SYS-PAR-26, screens 81 to 93 and V.3.7 Implementation Status. |
| 25/11/2026 | D |  | Retire the Department Head, Maintenance Lead and Maintenance Staff actors; remove the sample External API entries of the template. |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |

\*A \- Added M \- Modified D \- Deleted

# **Definition and Acronyms**  {#definition-and-acronyms}

| Acronym | Definition |
| :---: | ----- |
| OM | Operations Manager |
| HKS | Housekeeping Supervisor |
| HK Staff | Housekeeping Staff |
| MS | Maintenance Supervisor |
| SK | Storekeeper |
| REC | Reception |
| UC | Use Case |
| GBR | General Business Rule |
| RBAC | Role-Based Access Control |
| KPI | Key Performance Indicator |
| SLA | Service Level Agreement |
| SMTP | Simple Mail Transfer Protocol |
| PMS | Property Management System |

# **I. Overall Requirements** {#i.-overall-requirements}

## **1\. Context Diagram** {#1.-context-diagram}

![][image2]

## **2\. Main Business Flow** {#2.-main-business-flow}

### **2.1 Room Cleaning, Inspection and Readiness (BF-01)** {#2.1-room-cleaning,-inspection-and-readiness-(bf-01)}

***Trigger: A room is checked out or is otherwise identified as needing cleaning in its current turnover.***

***End condition: The room has passed the paper inspection, has no open room issue or effective block, and is automatically evaluated as Ready.***

![][image3]

### **2.2 Incident, Maintenance and Asset Resolution (BF-02)** {#2.2-incident,-maintenance-and-asset-resolution-(bf-02)}

***Trigger: A broken device or a missing durable item of a room is reported by Housekeeping Staff, the Housekeeping Supervisor or Reception.***

***End condition: The remedy has passed reinspection by the Housekeeping Supervisor, the issue is closed, its block is released and the room readiness is evaluated.***

![][image4]

### **2.3 Material Request, Stock Issue and Return (BF-03)** {#2.3-material-request,-stock-issue-and-return-(bf-03)}

***Trigger: Housekeeping Staff creates a request for materials required for operational work, or requests a refill of the amenities issued at shift start.***

***End condition: The requested materials have been fully or partially issued, any remaining quantity is tracked, and unused amenities have been returned to the warehouse at the end of the shift.***

![][image5]

### **2.4 Replenishment and Supplier Delivery (BF-04)** {#2.4-replenishment-and-supplier-delivery-(bf-04)}

***Trigger***: Available stock falls below the required level or is insufficient to fulfill approved material demand.

***End condition: The replenishment approved by the Operations Manager has been received and recorded into inventory, and any remaining quantity continues to be tracked until the request is fulfilled.***

![][image6]

### 

### **2.5 Operational Task, Recurring Work and Work-Time (BF-05)** {#2.5-operational-task,-recurring-work-and-work-time-(bf-05)}

***Trigger: The Operations Manager creates an ad-hoc operational task or a scheduled occurrence is generated from a recurring schedule.***

***End condition***: The assigned work has been completed and verified, actual work-time has been recorded, and any required handover or rework has been completed.

![][image7]

### **2.6 Cross-Department Internal Request (BF-06)** {#2.6-cross-department-internal-request-(bf-06)}

***Trigger: An employee submits an internal request for operational support from another department or user.***

***End condition: The requested work has been processed and the requester has confirmed the result or reopened the request.***

![][image8]

## **3\. Conceptual Data Model** {#3.-conceptual-data-model}

### **3.1 Entity Relationship Diagram** {#3.1-entity-relationship-diagram}

![][image9]

### **3.2 Entity Descriptions** {#3.2-entity-descriptions}

#### ***Entity: Branch***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents a hotel operating branch managed within HotelOps. |
| **Key business attributes** | Branch code, branch name, status |
| **Business identity** | Branch code must uniquely identify a hotel branch. |
| **Status / lifecycle** | Active \-\> Inactive. A branch should only be deactivated after relevant open operational work has been resolved. |

#### ***Entity: Department***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents an operational department belonging to a hotel branch. |
| **Key business attributes** | Branch, department code, department name, status |
| **Business identity** | Department code is unique within its Branch. |
| **Status / lifecycle** | Active \-\> Inactive |

#### ***Entity: User***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents an authenticated internal user who participates in hotel operations. |
| **Key business attributes** | Employee code, username, full name, email, account status |
| **Business identity** | Username must uniquely identify a User within the system. |
| **Status / lifecycle** | Active \<-\> Locked; Active \<-\> Inactive |

#### ***Entity: Role Assignment***

| Field | Value |
| ----- | ----- |
| **Purpose** | Defines the operational role and access scope assigned to a User. |
| **Key business attributes** | User, role, branch, effective period, expiry |
| **Business identity** | Defined by the combination of User, Role and Branch. |
| **Status / lifecycle** | Active \-\> Revoked |

#### ***Entity: Room***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents a physical hotel room and its current operational readiness. |
| **Key business attributes** | Branch, room number, room type, occupancy status, turnover number |
| **Business identity** | Room number must be unique within a Branch. |
| **Status / lifecycle** | Occupancy: Available / Ready \-\> Reserved \-\> Occupied \-\> Dirty \-\> Ready; Out of Service. Readiness (Ready, Pending Cleaning, Cleaning In Progress, Pending Inspection, Rework Required, Blocked, Inactive) is derived. |

#### ***Entity: Housekeeping Task***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents cleaning work created for a hotel Room and assigned to Housekeeping Staff. |
| **Key business attributes** | Room, turnover, assignee, time limit, due time, reserved supplies |
| **Business identity** | Task number uniquely identifies a Housekeeping Task. |
| **Status / lifecycle** | Pending Assignment \-\> Assigned \-\> In Progress \<-\> On Hold \-\> Pending Inspection \-\> Completed / Rework Required; Cancelled |

#### ***Entity: Inspection***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents the paper quality inspection recorded after room-cleaning work is submitted. |
| **Key business attributes** | Housekeeping Task, inspector, result, note, findings |
| **Business identity** | Inspection number uniquely identifies an Inspection. |
| **Status / lifecycle** | Assigned \-\> Passed / Failed |

#### ***Entity: Incident***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents a reported operational issue, including room issues (broken equipment or missing durable item). |
| **Key business attributes** | Branch, room/location, asset or item, type, impact |
| **Business identity** | Incident number uniquely identifies an Incident. |
| **Status / lifecycle** | Open \-\> In Progress \-\> Resolved \-\> Closed / Cancelled; a failed reinspection returns it to In Progress |

#### ***Entity: Work Order***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents the repair work supervised by the Maintenance Supervisor to resolve a room issue. |
| **Key business attributes** | Incident, responsible supervisor, work result, evidence |
| **Business identity** | Work order number uniquely identifies a Work Order. |
| **Status / lifecycle** | Pending \-\> In Progress \<-\> On Hold \-\> Completed \-\> Closed; a failed reinspection returns it to Pending |

#### ***Entity: Asset***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents hotel equipment or another operational asset tracked by the system. |
| **Key business attributes** | Asset code, branch, room/location, custodian, condition |
| **Business identity** | Asset code is unique within the asset register. |
| **Status / lifecycle** | Active \-\> Retired; condition: Good, Fair, Poor, Faulty, Under Repair, Lost |

#### ***Entity: Material***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents an operational supply item used by hotel departments. |
| **Key business attributes** | Material code, material name, unit, stock threshold |
| **Business identity** | Material code uniquely identifies a Material. |
| **Status / lifecycle** | Active \-\> Inactive |

#### ***Entity: Store***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents the internal warehouse of a branch; each branch has exactly one active warehouse. |
| **Key business attributes** | Branch, store code, status |
| **Business identity** | Store code is unique within its Branch. |
| **Status / lifecycle** | Active \-\> Inactive |

#### ***Entity: Stock Transaction***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents a posted inventory quantity movement. |
| **Key business attributes** | Store, Material, signed quantity, transaction type, reference |
| **Business identity** | Posting number or idempotency reference uniquely identifies the transaction event. |
| **Status / lifecycle** | Draft \-\> Posted / Cancelled (transfers: Draft \-\> In Transit \-\> Partially Received \-\> Received). A posted transaction is corrected through an explicit reversal rather than being overwritten. |

#### ***Entity: Material Request***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents a department's request for operational materials. |
| **Key business attributes** | Requester, department, purpose, status |
| **Business identity** | Request number uniquely identifies a Material Request. |
| **Status / lifecycle** | Draft \-\> Pending Approval \-\> Approved / Needs Information / Rejected \-\> Partially Issued \-\> Fully Issued / Remainder Closed; Cancelled |

#### ***Entity: Request Line***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents an individual Material and its quantities within a Material Request. |
| **Key business attributes** | Material, requested quantity, approved quantity, issued quantity |
| **Business identity** | Identified within a Material Request by its request and line number. |
| **Status / lifecycle** | Quantities are accumulated and updated according to approval and material issue activities. |

#### ***Entity: Replenishment Request***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents a lightweight internal requirement to replenish insufficient operational stock. |
| **Key business attributes** | Store, Material, replenishment need, source note, received quantity |
| **Business identity** | Request number uniquely identifies a Replenishment Request. |
| **Status / lifecycle** | Pending Operations Manager \-\> Pending Receipt \-\> Fulfilled / Rejected |

#### ***Entity: Operational Task***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents assigned ad-hoc or recurring operational work. |
| **Key business attributes** | Branch, owner/assignee, priority, due time, evidence |
| **Business identity** | Task number uniquely identifies an Operational Task. |
| **Status / lifecycle** | Pending Assignment \-\> Assigned \-\> Accepted \-\> In Progress \<-\> Paused \-\> Pending Verification \-\> Closed; Cancelled; may be reopened |

#### ***Entity: Work-Time Entry***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents a work interval recorded automatically while a user works on a work item. |
| **Key business attributes** | User, work item, assignment, start time, end time, close reason |
| **Business identity** | A system-generated interval reference identifies each entry. |
| **Status / lifecycle** | Open \-\> Closed |

#### ***Entity: Internal Request***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents a non-stock operational service request between hotel departments. |
| **Key business attributes** | Source department, destination department or user, type, handler, due time |
| **Business identity** | Request number uniquely identifies an Internal Request. |
| **Status / lifecycle** | Draft \-\> Submitted \-\> Pending Acceptance \-\> Accepted \-\> In Progress \-\> Completed \-\> Closed; Rejected / Cancelled; may be reopened |

#### ***Entity: Notification***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents an in-system notification generated from an operational event. |
| **Key business attributes** | Recipient, linked record, notification type, read time |
| **Business identity** | A system-generated notification reference identifies each Notification. |
| **Status / lifecycle** | Unread \-\> Read \-\> Acknowledged |

#### ***Entity: Audit Event***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents the immutable history of significant actions and data changes in the system. |
| **Key business attributes** | Actor, event time, affected object, old value, new value, action |
| **Business identity** | A system-generated event reference identifies each Audit Event. |
| **Status / lifecycle** | Append-only; existing Audit Events are not overwritten. |

#### ***Entity: Shift Assignment***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents the planned and actual working shift of an employee on a date. |
| **Key business attributes** | Shift (department, role, time, capacity), employee, work date, actual start/end |
| **Business identity** | Defined by shift, employee and work date. |
| **Status / lifecycle** | Planned \-\> Working \-\> Ended; Cancelled |

#### ***Entity: Supply Configuration***

| Field | Value |
| ----- | ----- |
| **Purpose** | Classifies an item or room asset of a branch into supply group A, B or C with its quantities. |
| **Key business attributes** | Branch, item or asset, group, shift quantity, consumption per guest, minimum stock, revision |
| **Business identity** | One current revision per branch and item/asset. |
| **Status / lifecycle** | Each change creates a new current revision. |

#### ***Entity: Staff Supply Allocation***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents the amenities issued to a housekeeper for one shift, with reservations per cleaning task. |
| **Key business attributes** | Employee, shift assignment, items with issued, reserved, used and returned quantities |
| **Business identity** | One allocation per shift assignment. |
| **Status / lifecycle** | Short / Open \-\> Closed; reservation: Reserved \-\> Consumed / Released |

#### ***Entity: Request Workflow***

| Field | Value |
| ----- | ----- |
| **Purpose** | Coordinates a request (refill, replenishment, room issue) through role queues and handlers. |
| **Key business attributes** | Type, queue role, handler, status, lines, timeline |
| **Business identity** | Identified by its underlying work record. |
| **Status / lifecycle** | Pending (Supervisor, Storekeeper, Operations Manager, Receipt, Maintenance Supervisor) \-\> Accepted / In Progress \-\> Pending Reinspection \-\> Fulfilled / Completed; Rejected / Cancelled |

#### ***Entity: Transfer Request***

| Field | Value |
| ----- | ----- |
| **Purpose** | Represents a request to move stock between two branches. |
| **Key business attributes** | Receiving branch, supplying branch, items, requested/approved quantities |
| **Business identity** | Request number uniquely identifies a Transfer Request. |
| **Status / lifecycle** | Draft \-\> Pending Approval \-\> Approved / Rejected / Cancelled |

### **3.3 Data Business Rules** {#3.3-data-business-rules}

| Rule | Description | Enforced On |
| ----- | ----- | ----- |
| Unique room number within branch | No two Rooms within the same Branch may have the same Room Number. | Room creation and room information update |
| Ready room requires valid inspection | A Room becomes Ready only when its current turnover has a completed cleaning with a passed inspection and no effective block or open room issue. | Room readiness evaluation |
| Cleaning completion does not automatically make room Ready | Completing a Housekeeping Task changes the task to Pending Inspection. The Room must not automatically become Ready. | Cleaning completion submission |
| Failed inspection requires rework | A failed Inspection must record the defect note as a finding and return the related Housekeeping Task for rework and re-inspection. | Inspection decision |
| Stock issue cannot exceed available quantity | Material issue quantity must not exceed the currently available stock. Stock balance and the corresponding ledger posting must be committed consistently. | Stock issue posting |
| Material request quantities remain separate | Requested Quantity, Approved Quantity, and Issued Quantity must be stored and tracked separately for each Request Line. | Material request approval and issue |
| Posted stock transactions are not overwritten | A posted Stock Transaction requiring correction must be handled through an explicit reversal or correction transaction rather than modifying the original posting. | Stock transaction correction |
| Access is restricted by role and operational scope | A User may only access records permitted by their assigned Role, Branch, and Department scope. | Every protected read and write operation |
| Maintenance closure requires verification | A room issue may be closed only after its remedy has been reported and verified by a Housekeeping Supervisor who did not perform the repair. | Room issue reinspection |
| Inactive records remain historically traceable | Deactivated Users and inactive master records must remain available when referenced by historical operational records. | User or master-data deactivation |
| Duplicate submission must not create duplicate transactions | Repeating the same transactional request must not create a second stock posting, approval event, or equivalent business transaction. | Transactional create, approval, and posting actions |
| Work-time is operational only | Work-Time Entry data is used for operational monitoring and workload visibility only. It must not calculate salary, leave, benefits, or biometric attendance. | Work-time recording and reporting |

## **4\. User Requirements** {#4.-user-requirements}

### **4.1 Actors** {#4.1-actors}

| \# | Actor | Description |
| ----- | :---- | :---- |
| 1 | Administrator | Quản trị viên hệ thống. Quản lý tài khoản, vai trò, quyền truy cập và dữ liệu gốc của khách sạn (chi nhánh, bộ phận, tầng/khu vực, loại phòng, phòng, đơn vị tính). Đặt lại mật khẩu qua email và tra cứu nhật ký thay đổi (audit logs). Không mặc định có quyền nghiệp vụ. |
| 2 | Operations Manager | Quản lý vận hành. Cấu hình vật tư, tồn tối thiểu, loại yêu cầu; phân ca; quản lý tài sản; khóa/mở khóa phòng; tạo, giao và nghiệm thu công việc vận hành; duyệt yêu cầu bổ sung kho và điều chuyển liên chi nhánh. Theo dõi dashboard, báo cáo và nhật ký của chi nhánh. Chỉ xem sự cố và yêu cầu nội bộ. |
| 3 | Housekeeping Supervisor | Giám sát buồng phòng. Tạo và phân công việc dọn phòng, kiểm tra phòng bằng phiếu giấy, yêu cầu dọn lại; xác minh sự cố phòng, yêu cầu vật tư khắc phục và tái kiểm tra; duyệt yêu cầu bổ sung đồ tiêu hao của nhân viên. |
| 4 | Housekeeping Staff | Nhân viên dọn phòng. Bắt đầu/kết thúc ca, nhận vật tư đầu ca, thực hiện việc dọn và dọn lại được giao, báo sự cố phòng, yêu cầu bổ sung đồ tiêu hao, tạo yêu cầu vật tư và thực hiện công việc vận hành được giao. |
| 5 | Maintenance Supervisor | Giám sát bảo trì. Tiếp nhận thiết bị hỏng đã được xác minh, giám sát đơn vị sửa chữa bên ngoài, báo hoàn tất và xử lý lại khi tái kiểm tra không đạt. Xem tài sản và lịch sử sửa chữa. |
| 6 | Reception | Lễ tân. Giữ chỗ, hủy giữ chỗ, nhận phòng, trả phòng, chuyển phòng trong ca làm việc; báo thiết bị hỏng trong phòng và tạo yêu cầu nội bộ. Không quản lý dữ liệu khách, đặt phòng hay thanh toán. |
| 7 | Storekeeper | Thủ kho. Quản lý kho và danh mục vật tư của chi nhánh; nhập, xuất, trả, kiểm kê, điều chỉnh, đảo chứng từ; duyệt và cấp phát yêu cầu vật tư; cấp bổ sung cho nhân viên; tạo và nhận hàng yêu cầu bổ sung kho; xuất/nhận điều chuyển. |
| 8 | Owner | Chủ sở hữu/Ban giám đốc. Theo dõi dashboard và báo cáo của tất cả chi nhánh, chỉ xem, không ghi nghiệp vụ. |
| 9 | Maintainance Staff | Nhân viên dọn phòng. Bắt đầu/kết thúc ca, nhận yêu cầu bảo trì, thực hiện việc được giao.  |

### **4.2 Use Cases (UC)** {#4.2-use-cases-(uc)}

| ID | UC Name | Feature | Description |
| :---- | :---- | :---- | :---- |
| UC-001 | Login | FE-01 | Logs in using a provisioned account, verifies credentials, and checks account status. |
| UC-002 | Logout | FE-01 | Logs out and terminates the current session. |
| UC-003 | Change Password | FE-01 | Changes personal password after verifying credentials according to security policies. |
| UC-004 | Create User Account | FE-01 | Creates an internal staff account with an initial temporary password and its branch/department. |
| UC-005 | Update User Account | FE-01 | Updates user account info; resets a forgotten password by email. |
| UC-006 | Activate/Deactivate User Account | FE-01 | Activates or deactivates an account; blocks access upon deactivation while preserving operation history. |
| UC-007 | Assign User to Branch/Department | FE-01 | Assigns an account to a branch, department, and scope of responsibility, and adjusts it when staff are transferred. |
| UC-008 | Create/Update User Role | FE-01 | Declares and updates system roles based on operational responsibilities. |
| UC-009 | Configure Role Permissions | FE-01 | Configures view, create, update, approve, and specific processing permissions by Feature or functional group. |
| UC-010 | Assign/Revoke User Roles | FE-01 | Assigns or revokes user roles per branch with an optional expiry, verifying constraints. |
| UC-011 | Review User Access Permissions | FE-01 | Looks up effective user permissions, including roles, branches, departments, and access limits. |
| UC-012 | Update Branch Information | FE-02 | Creates, updates or deactivates hotel branch information. |
| UC-013 | View Branch Structure | FE-02 | Views the organizational structure, including lists of floors, areas, rooms, and departments by branch. |
| UC-014 | Create Floor/Area | FE-02 | Creates a new floor or area within a branch, declaring its code, name, and location. |
| UC-015 | Update Floor/Area | FE-02 | Edits floor, area information, and related descriptive details. |
| UC-016 | Deactivate Floor/Area | FE-02 | Deactivates a floor or area; checks for rooms and related tasks before deactivation. |
| UC-017 | Create Room Type | FE-02 | Declares room types and their guest capacity for operational management. |
| UC-018 | Update Room Type | FE-02 | Updates the name, capacity and description of a room type. |
| UC-019 | Deactivate Room Type | FE-02 | Deactivates a room type while retaining historical data. |
| UC-020 | Create Room | FE-02 | Creates a room profile, declaring room number, room type, floor, and managing branch. |
| UC-021 | Update Room Information | FE-02 | Updates room type, area, and operational attributes of a room. |
| UC-022 | Deactivate Room | FE-02 | Deactivates room operational management after checking and resolving open tasks. |
| UC-023 | View Room Directory | FE-02 | Searches, looks up, and filters rooms by branch, floor, room type, or status. |
| UC-024 | Create Department | FE-02 | Declares internal operational departments and links them to a branch. |
| UC-025 | Update Department | FE-02 | Updates department information and its scope of responsibility. |
| UC-026 | Deactivate Department | FE-02 | Deactivates a department after verifying related accounts, tasks, and open requests. |
| UC-027 | Manage Operational Room Status | FE-03 | Monitors room occupancy and readiness based on cleaning progress, inspection results, room issues and blocks. |
| UC-028 | Create Cleaning Task | FE-04 | Creates a cleaning task for a room and assigns it to a housekeeper on shift with a time limit and reserved supplies. |
| UC-029 | Assign Cleaning Task | FE-04 | Assigns a waiting cleaning task to a housekeeper on shift. |
| UC-030 | Reassign Cleaning Task | FE-04 | Reassigns the task when the assigned staff cannot continue or requires reallocation. |
| UC-031 | Start Cleaning Task | FE-04 | Receives, starts the cleaning task, and records the actual start time. |
| UC-032 | Update Cleaning Progress | FE-04 | Updates progress, notes, execution time, and arising issues (retired; see V.3.7). |
| UC-033 | Report Cleaning Blocker | FE-04 | Records inability to continue cleaning and puts the task on hold. |
| UC-034 | Complete Cleaning Task | FE-04 | Confirms cleaning completion, records end time, consumes the reserved supplies and submits the room for inspection. |
| UC-035 | Receive Rework Task | FE-04 | Receives and starts substandard cleaning items returned from the quality inspection process. |
| UC-036 | Complete Cleaning Rework | FE-04 | Completes items requiring rework and submits the room for reinspection. |
| UC-037 | Monitor Cleaning Tasks | FE-04 | Monitors unassigned, in-progress, overdue, pending inspection, or rework tasks. |
| UC-038 | View Room Turnover History | FE-04 | Looks up cleaning history, assigned staff, time, inspection results and rework of rooms. |
| UC-039 | Create Room Inspection Checklist | FE-05 | Creates a room quality inspection checklist template, including criteria, items, and passing conditions. |
| UC-040 | Update Room Inspection Checklist | FE-05 | Adjusts inspection criteria and manages checklist versions, preserving data of completed inspections. |
| UC-041 | Assign Room Inspection | FE-05 | Takes a room that is waiting for inspection from the inspection queue. |
| UC-042 | Perform Room Inspection | FE-05 | Inspects the room with a paper checklist and records the overall pass or fail result. |
| UC-043 | Record Inspection Defects | FE-05 | Records the defect note of a failed inspection as a finding with optional evidence. |
| UC-044 | Approve Room Inspection | FE-05 | Concludes a passed inspection and evaluates the room readiness. |
| UC-045 | Reject Room Inspection | FE-05 | Concludes a failed inspection and requires rework. |
| UC-046 | Request Cleaning Rework | FE-05 | Returns substandard work as a rework task to a housekeeper on shift. |
| UC-047 | Reinspect Room | FE-05 | Reinspects a room after rework and concludes the cleaning cycle. |
| UC-048 | View Room Inspection History | FE-05 | Looks up inspection history, results, failure count, associated staff, and evidence. |
| UC-049 | Report Incident | FE-06 | Creates a general incident report for an area or asset. |
| UC-050 | Classify Incident | FE-06 | Classifies incidents by technical group, severity, operational impact, and processing requirements. |
| UC-051 | Attach Incident Evidence | FE-06 | Attaches images, documents, or notes to clarify the incident status. |
| UC-052 | Triage Incident | FE-06 | Triages incidents, determines priority level, response/resolution deadlines, and initial action plan. |
| UC-053 | Assign Maintenance Work | FE-06 | Assigns a technician, specifies processing responsibilities, and sets the expected completion deadline. |
| UC-054 | Accept and Start Maintenance | FE-06 | Accepts a verified equipment damage and starts supervising its repair. |
| UC-055 | Update Maintenance Progress | FE-06 | Follows a repair and records its course. |
| UC-056 | Block Room Due to Incident | FE-06 | Blocks a room because of a room issue or a manual reason until it is resolved. |
| UC-057 | Escalate Critical Incident | FE-06 | Escalates critical or potentially overdue incidents to management for resource reallocation. |
| UC-058 | Resolve Maintenance Incident | FE-06 | Reports that the repair of a room issue is completed, for reinspection. |
| UC-059 | Verify and Close Incident | FE-06 | Verifies the remedy of a room issue, closes it or returns it. |
| UC-060 | Reopen Incident | FE-06 | Reopens an incident when repair results are unsatisfactory or the defect recurs, preserving previous handling history. |
| UC-061 | Create Preventive Maintenance Schedule | FE-06 | Creates a preventive or periodic maintenance schedule for equipment, assets, rooms, or areas. |
| UC-062 | Execute Scheduled Maintenance | FE-06 | Executes tasks from the maintenance schedule, records results, and updates the next maintenance due date. |
| UC-063 | Manage Work Categories | FE-06 \+ FE-11 | Manages task category catalogs such as cleaning, room inspection, maintenance, and operational support. |
| UC-064 | Manage Operational Reference Data | FE-06 \+ FE-11 | Manages shared reference data such as units of measurement, item categories and asset types. |
| UC-065 | Register Asset/Equipment | FE-07 | Creates an asset profile, declaring code, name, type, identification details, and managing branch. |
| UC-066 | Update Asset Information | FE-07 | Edits identification information, description, and management details of an asset or equipment. |
| UC-067 | Assign Asset to Location | FE-07 | Assigns an asset to a branch, room, area, or department currently using it. |
| UC-068 | Transfer Asset Location | FE-07 | Records asset movement between rooms and areas of a branch; logs previous and new locations. |
| UC-069 | Record Asset Handover | FE-07 | Hands over custody of an asset to another user, with acceptance or rejection. |
| UC-070 | Update Asset Condition | FE-07 | Updates asset conditions such as good, faulty, under repair or lost. |
| UC-071 | View Asset Profile | FE-07 | Looks up profile, current location, usage status, and responsible department of assets based on access rights. |
| UC-072 | Review Asset Maintenance History | FE-07 | Looks up incidents, repair count, results, and periodic maintenance history for each asset. |
| UC-073 | Review Assets by Location | FE-07 | Generates asset statistics by branch, room, area, department, type, or usage status. |
| UC-074 | Retire/Deactivate Asset | FE-07 | Retires asset operational management after verifying open tasks, handovers, and active profiles. |
| UC-075 | Manage Warehouses | FE-08 | Declares and updates the single active warehouse of a branch. |
| UC-076 | Manage Inventory Items | FE-08 | Declares and updates material catalogs, material codes, types, descriptions, and inventory management info. |
| UC-077 | Manage Units of Measurement | FE-08 | Manages units of measurement and conversion factors. |
| UC-078 | Configure Minimum Stock Levels | FE-08 | Configures minimum stock thresholds by material and warehouse to trigger alerts and replenishment. |
| UC-079 | Create Stock Receipt | FE-08 | Creates a stock receipt, specifying receipt source, receiving warehouse, materials, quantities, and related documents. |
| UC-080 | Verify and Post Stock Receipt | FE-08 | Verifies actual received quantities, confirms the receipt, and updates to increase stock. |
| UC-081 | Issue Stock | FE-08 | Creates and confirms a stock issue note for valid requests, recording materials, quantities, departments, and related work. |
| UC-082 | Return Materials to Stock | FE-08 | Records returned materials with approval of a second storekeeper. |
| UC-083 | Create Stock Transfer | FE-08 | Dispatches materials of an approved inter-branch transfer request. |
| UC-084 | Confirm Stock Transfer Receipt | FE-08 | Verifies and confirms actual received quantities at the destination warehouse, completes the transfer, and logs discrepancies. |
| UC-085 | Conduct Stocktake | FE-08 | Initiates a stocktake and records the actual counted quantities of materials at the designated warehouse. |
| UC-086 | Reconcile Stocktake Discrepancies | FE-08 | Reconciles system stock with actual counts, recording discrepancy levels and reasons. |
| UC-087 | Adjust Stock Balance | FE-08 | Approves and posts stock adjustments based on stocktake results. |
| UC-088 | Reverse Stock Transaction | FE-08 | Executes an approved reverse transaction for a posted document, keeping the original and history intact. |
| UC-089 | View Stock Balance and Movement Ledger | FE-08 | Looks up current stock, receipt/issue history, returns, transfers, and adjustments by warehouse, material, and time frame. |
| UC-090 | Return Unused Materials | FE-08 | Returns a housekeeper's unused supplies automatically at the end of the shift. |
| UC-091 | Create Material Request | FE-09 | Creates a material request, declaring materials, quantities, purpose, department, and required time. |
| UC-092 | Link Material Request to Work | FE-09 | Links material requests to corresponding cleaning, incident, maintenance, or operational tasks. |
| UC-093 | Update/Cancel Material Request | FE-09 | Edits or cancels unprocessed requests, preserving history once the ticket enters the approval workflow. |
| UC-094 | Review Material Request | FE-09 | Reviews material needs, evaluates usage purpose, and verifies requested quantities. |
| UC-095 | Approve/Reject Material Request | FE-09 | Approves, adjusts approved quantities, or rejects the request with a stated reason. |
| UC-096 | Check Material Availability | FE-09 | Checks available quantities of approved materials and determines fulfillment capacity. |
| UC-097 | Issue Approved Materials | FE-09 | Issues materials based on approved quantities and availability, utilizing the FE-06 stock issue workflow. |
| UC-098 | Manage Partial Material Fulfillment | FE-09 | Records partial fulfillment quantities, remaining shortages, and pending fulfillment status. |
| UC-099 | Track Material Request History | FE-09 | Looks up the entire lifecycle of a material request from creation, approval, fulfillment, and return, to completion or cancellation. |
| UC-100 | Create Replenishment Request | FE-10 | Creates a replenishment request when stock is low and submits it for approval. |
| UC-101 | Track Material Replenishment | FE-10 | Tracks a replenishment request and records the goods received. |
| UC-102 | Create Operational Task | FE-11 | Creates an independent operational task, declaring content, task category, location, and expected output. |
| UC-103 | Set Task Priority and Deadline | FE-11 | Sets priority levels, planned start times, completion deadlines, and expected processing duration. |
| UC-104 | Assign/Reassign Task | FE-11 | Assigns or reassigns the responsible person based on branch, department, and workload. |
| UC-105 | Review and Verify Task Completion | FE-11 | Reviews results, confirms completion, or returns the task for further processing. |
| UC-106 | Reopen Assigned Task | FE-11 | Reopens failed tasks, specifies items to fix, and designates the responsible person. |
| UC-107 | Accept Assigned Task | FE-11 \+ FE-12 | Receives assigned tasks, reviews requirements, and confirms execution responsibility. |
| UC-108 | Start Assigned Task | FE-11 \+ FE-12 | Starts the task and records the actual start time. |
| UC-109 | Update Task Progress | FE-11 \+ FE-12 | Updates progress, stage results, notes, and task evidence. |
| UC-110 | Pause/Resume Task | FE-11 \+ FE-12 | Pauses or resumes the task, recording interruption time and reasons. |
| UC-111 | Record Actual Working Time | FE-11 \+ FE-12 | Records actual working time, including start, end, and interruption periods. |
| UC-112 | Complete Assigned Task | FE-11 \+ FE-12 | Confirms task completion, updates results, execution time, and mandatory handover info. |
| UC-113 | Review Task Workload and Time Logs | FE-11 \+ FE-12 | Looks up tasks by employee, department, status, priority, deadline, and execution time. |
| UC-114 | Create Internal Request | FE-13 | Creates an internal support request, specifying the sending department, request type, content, branch, priority, and desired deadline. |
| UC-115 | Route and Assign Internal Request | FE-13 | Routes a request to the responsible department and assigns its handler. |
| UC-116 | Accept/Reject Internal Request | FE-13 | Accepts or rejects the request, logging the reason and response time. |
| UC-117 | Update Internal Request Progress | FE-13 | Updates progress, notes, processing results, and issues affecting deadlines. |
| UC-118 | Create Linked Operational Work | FE-13 | Creates or links corresponding cleaning, repair, material fulfillment, or operational tasks. |
| UC-119 | Record Request Handover | FE-13 | Records request handover between staff or departments, including giver, receiver, time, and content. |
| UC-120 | Complete Internal Request | FE-13 | Reports a request as fulfilled; the requester confirms and the request is closed. |
| UC-121 | Reopen Internal Request | FE-13 | Reopens a completed or closed request when results are unsatisfactory. |
| UC-122 | Escalate Overdue Internal Request | FE-13 | Processes overdue or at-risk requests, reallocating resources or adjusting priority levels. |
| UC-123 | View Internal Request History | FE-13 | Looks up request status, assignees, deadlines, processing history, and results based on granted permissions. |
| UC-124 | Receive Assignment Notifications | FE-14 | Receives notifications regarding new tasks, reassigned tasks, or important task-related changes. |
| UC-125 | Receive Approval Notifications | FE-14 | Receives notifications when material requests, internal requests, or pending tasks are approved, rejected, or returned. |
| UC-126 | Receive Inspection and Incident Alerts | FE-14 | Receives alerts for failed room inspections, critical incidents, or incidents affecting room operational readiness. |
| UC-127 | Receive Overdue Work Alerts | FE-14 | Receives alerts for overdue tasks, incidents, or internal requests. |
| UC-128 | Receive Low Stock Alerts | FE-14 | Receives alerts when materials drop below the minimum stock threshold. |
| UC-129 | View Notification Center | FE-14 | Views, searches, and filters notifications by type, time, priority, and read status. |
| UC-130 | Acknowledge Notifications | FE-14 | Marks notifications as read or acknowledged, and accesses related operational records. |
| UC-131 | View Room Readiness Dashboard | FE-14 | Monitors the count and percentage of rooms that are Ready, pending cleaning, cleaning in progress, pending inspection, failed, or blocked. |
| UC-132 | View Task Workload Dashboard | FE-14 | Generates task statistics by status, department, employee, priority, time, and overdue status. |
| UC-133 | View Incident and Maintenance Dashboard | FE-14 | Monitors open incidents, severity, response/completion times, recurring incidents, and periodic maintenance. |
| UC-134 | View Inventory and Material Dashboard | FE-14 | Monitors inventory levels, materials below threshold, receipts/issues, fulfillment requests, and unfulfilled replenishment needs. |
| UC-135 | Generate and Export Operational Reports | FE-15 | Generates and exports operational reports by time, branch, or department for rooms, tasks, incidents, maintenance, assets, and inventory. |
| UC-136 | View Audit Logs | FE-15 | Looks up the history of creations, updates, approvals, rejections, completions, and critical actions by user, time, and entity. |
| UC-137 | Inspect Record Change History | FE-15 | Views detailed changes, the actor, time, action, entity, and before/after data if available. |
| UC-138 | Manage Operational Workday and Shift Records | FE-12 | Manages shift definitions and roster by department, role and branch; data is strictly for operational coordination, not payroll. |
| UC-139 | Record Workday Start and End | FE-12 | Records the actual start and end time of a shift; distinguishes shift time from task time. |
| UC-140 | Manage Operational Shift Handover | FE-12 | Records shift handover details, including incomplete tasks, unready rooms, open incidents, and pending internal requests; requires receiver acknowledgment. |
| UC-141 | View User List | FE-01 | Search, view, and filter the list of user accounts by status, department, or role.  |
| UC-142 | View Room Types List | FE-02 | Search, look up, and filter the list of room types by code, name, or status.  |
| UC-143 | View Incidents List | FE-06 | Search, look up, and filter incidents and room issues by status or keyword. |
| UC-144 | View Maintenance List | FE-06 | Search, look up, and filter repairs by queue, status or keyword. |
| UC-145 | Reserve/Cancel Room Reservation | FE-03 | Holds a ready room for an arriving guest or cancels the hold; guest and booking data are not managed. |
| UC-146 | Check In/Check Out Room | FE-03 | Marks a reserved room as occupied, or an occupied room as departed and needing cleaning. |
| UC-147 | Move Room Occupancy | FE-03 | Moves a stay or a reservation to another ready room of the same branch. |
| UC-148 | Block/Unblock Room Manually | FE-03 | Takes a room out of use with a reason, or releases the block. |
| UC-149 | Configure Room Supplies | FE-08 | Classifies items and room assets into supply groups A, B, C and sets shift quantities and consumption per guest. |
| UC-150 | Set Branch Minimum Stock | FE-08 | Sets the minimum stock of an item for the branch warehouse from the stock screen. |
| UC-151 | View Staff Supplies | FE-08 | Views the supplies allocated to a housekeeper: issued, reserved, used, returned and remaining. |
| UC-152 | Allocate Supplies at Shift Start | FE-08 | Issues the configured amenities to a housekeeper when the shift starts. |
| UC-153 | Request and Process Supply Refill | FE-08 | Requests additional amenities during the shift; supervisor approves and storekeeper issues. |
| UC-154 | Return Supplies at Shift End | FE-08 | Returns the remaining supplies to the warehouse when a housekeeper ends the shift. |
| UC-155 | Approve Replenishment Request | FE-10 | Operations Manager approves or rejects a warehouse replenishment request. |
| UC-156 | Report Room Issue | FE-06 | Reports broken equipment or a missing durable item of a room and blocks the room. |
| UC-157 | Verify Room Issue | FE-06 | Housekeeping Supervisor confirms or rejects a reported room issue and routes it. |
| UC-158 | Supply Material for Room Issue | FE-06 | Requests and delivers the missing durable item of a room. |
| UC-159 | Reinspect Room Issue | FE-06 | Housekeeping Supervisor verifies the remedy of a room issue and closes it or returns it. |
| UC-160 | Request and Approve Inter-Branch Transfer | FE-08 | Operations Manager requests items from another branch; the source Operations Manager approves. |
| UC-161 | Configure Internal Request Types | FE-13 | Maintains the request types of a branch with allowed senders and recipients. |
| UC-162 | Configure Room Issue Types | FE-06 | Maintains the labels, impact levels and status of the two room issue types of a branch. |
| UC-163 | Assign Shifts in Batch | FE-12 | Assigns several employees to a shift on several dates with capacity, hour and holiday checks. |
| UC-164 | End Shift Automatically | FE-12 | Ends the working shift of non-housekeeping employees at the scheduled end. |
| UC-165 | View Personal Attendance Summary | FE-12 | Shows the employee their completed shifts and worked hours by day, week and month. |
| UC-166 | Process Request Queue | FE-13 | Unified workspace: claim, release and follow requests waiting for the user's role. |
| UC-167 | Reset Password by Email | FE-01 | Sends a temporary password to the email stored in the account. |
| UC-168 | View/Update Personal Profile | FE-01 | Views and updates the user's own full name, email and phone. |
| UC-169 | View Operations Action Center | FE-14 | Lists the records that need attention of the Operations Manager with links to them. |
| UC-170 | Monitor All Branches | FE-14 | Owner overview of rooms, work, assets and stock of all branches. |
| UC-171 | Reconcile Cleaning Supplies | FE-04 | Links supplies to a started cleaning task that has no supply reservation. |
| UC-172 | Record Overdue Cleaning | FE-04 | Records once that a cleaning assignment exceeded its time limit. |

### **4.3 Use Case Diagrams** {#4.3-use-case-diagrams}

#### ***4.3.1 UCs for Administrator***

*![][image10]*

#### ***4.3.2 UCs for Operations Manager***

*![][image11]*

#### ***4.3.3 UCs for Housekeeping Supervisor***

![][image12]

#### ***4.3.4 UCs for Housekeeping Staff***

	![][image13]

#### ***4.3.5 UCs for Maintenance Supervisor***

![][image14]

#### ***4.3.6 UCs for Reception***

![][image15]

#### ***4.3.7 UCs for Storekeeper***

![][image16]

#### ***4.3.8 UCs for Owner***

![][image17]

#### ***4.3.9 UCs for Maintenance Staff*** 

![][image18]

### **4.4 Permission Matrix** {#4.4-permission-matrix}

Full \= unrestricted  ·  R=Restricted \= conditions apply (see footnotes)  ·  No \= denied

| Entity | Action | A | OM | O | HK Sup | HK Staff | MS | SK | REC |
| ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- | ----- |
| User Account | Create / Update / Deactivate | Full | No | No | No | No | No | No | No |
| User Account | Reset Password by Email | Full | No | No | No | No | No | No | No |
| User Account | Login / Logout / Change Password / Profile | Full | Full | Full | Full | Full | Full | Full | Full |
| Role & Permission | Configure / Assign | Full | No | No | No | No | No | No | No |
| Hotel Master Data | Create / Edit / Deactivate | Full | No | No | No | No | No | No | No |
| Hotel Master Data | View Room Directory | Full | R¹ | Full | R¹ | R¹ | R¹ | No | R¹ |
| Room Occupancy | Reserve / Check in / Check out / Move | No | No | No | No | No | No | No | R³ |
| Room Block | Block / Unblock Manually | No | R¹ | No | No | No | No | No | No |
| Room Status | View / Track History | No | R¹ | Full | No | R¹ | R¹ | No | R¹ |
| Room Supplies | Configure / Set Minimum Stock | No | R¹ | No | No | No | No | No | No |
| Staff Supplies | View | No | R¹ | Full | R¹ | R² | No | R¹ | No |
| Supply Refill | Request | No | No | No | No | R² | No | No | No |
| Supply Refill | Approve | No | No | No | R³ | No | No | No | No |
| Supply Refill | Issue | No | No | No | No | No | No | R³ | No |
| Cleaning Task | Create / Assign / Cancel | No | No | No | R³ | No | No | No | No |
| Cleaning Task | Execute | No | No | No | No | R² | No | No | No |
| Cleaning Task | View | No | R¹ | Full | R¹ | R¹ | No | No | No |
| Room Inspection | Perform / Approve / Reject | No | No | No | R¹ | No | No | No | No |
| Room Inspection | View | No | R¹ | Full | R¹ | No | No | No | No |
| Inspection Checklist | Create / Publish⁵ | No | No | No | No | No | No | No | No |
| Room Issue | Report | No | No | No | R³ | R³ | No | No | R³ |
| Room Issue | Verify / Request Material / Reinspect | No | No | No | R³ | No | No | No | No |
| Room Issue | Supply Material | No | No | No | No | No | No | R³ | No |
| Room Issue | Repair / Report Completion | No | No | No | No | No | R³ | No | No |
| Incident | Report | No | No | No | R¹ | No | No | No | No |
| Incident | View | No | R¹ | Full | R¹ | No | R¹ | No | No |
| Incident | Triage / Escalate / Verify / Reopen⁵ | No | No | No | No | No | No | No | No |
| Maintenance | View | No | R¹ | Full | No | No | R¹ | No | No |
| Preventive Maintenance | Create / Assign⁵ | No | No | No | No | No | No | No | No |
| Asset | Register / Update / Retire | No | R¹ | No | No | No | No | No | No |
| Asset | Move / Handover / Update Condition | No | R¹ | No | No | No | No | No | No |
| Asset | View | No | R¹ | Full | No | No | R¹ | No | No |
| Inventory Catalog | Manage Items / Warehouse / Stock Policy | No | No | No | No | No | No | R¹ | No |
| Inventory Catalog | Manage Units of Measurement | Full | No | No | No | No | No | No | No |
| Stock | View Balance / Ledger | No | R¹ | Full | No | No | No | R¹ | No |
| Stock Transaction | Receipt / Issue / Stocktake | No | No | No | No | No | No | R¹ | No |
| Stock Transaction | Return / Adjust / Reverse | No | No | No | No | No | No | R⁴ | No |
| Transfer | Request / Approve | No | R⁴ | No | No | No | No | No | No |
| Transfer | Dispatch / Receive | No | No | No | No | No | No | R¹ | No |
| Material Request | Create / Submit | No | No | No | No | R² | No | No | No |
| Material Request | Approve / Reject / Issue | No | No | No | No | No | No | R⁴ | No |
| Material Request | View | No | R¹ | Full | No | R¹ | No | R¹ | No |
| Replenishment | Create / Receive | No | No | No | No | No | No | R³ | No |
| Replenishment | Approve / Reject | No | R⁴ | No | No | No | No | No | No |
| Replenishment | View | No | R¹ | Full | No | No | No | R¹ | No |
| Operational Task | Create / Assign / Verify | No | R¹ | No | No | No | No | No | No |
| Operational Task | Execute / Update | No | R² | No | No | R² | No | No | No |
| Operational Task | View | No | R¹ | Full | No | R¹ | No | No | No |
| Internal Request | Create / Submit | No | No | No | R¹ | R¹ | R¹ | R¹ | R¹ |
| Internal Request | Accept / Process / Complete | No | No | No | R² | R² | R² | R² | No |
| Internal Request | View | No | R¹ | Full | R¹ | R¹ | R¹ | R¹ | R¹ |
| Internal Request | Configure Types | No | R¹ | No | No | No | No | No | No |
| Internal Request | Escalate Overdue⁵ | No | No | No | No | No | No | No | No |
| Shift | Define / Assign | No | R¹ | No | No | No | No | No | No |
| Shift | Start / End Own Shift | No | R² | No | R² | R² | R² | R² | R² |
| Dashboard | View | No | R¹ | Full | R¹ | No | R¹ | R¹ | No |
| Report | View / Export | No | R¹ | Full | No | No | No | No | No |
| Audit Log | View / Inspect | Full | R¹ | No | No | No | No | No | No |

 

R¹: Only within the branch assigned to the user.

R²: Only the user's own records or records assigned to the user.

R³: Within the assigned branch and while working on the current shift; the workflow rules of the function apply.

R⁴: Segregation of duties applies: the creator/requester and the approver (or the approver and the poster) must be different users.

⁵ Required by the use cases but not granted to any role in the current permission catalog; see V.3.7.

A: Administrator  
OM: Operations Manager  
O: Owner  
HK Sup: Housekeeping Supervisor  
HK Staff: Housekeeping Staff  
MS: Maintenance Supervisor  
SK: Storekeeper  
REC: Reception.

## **5\. System Functionalities** {#5.-system-functionalities}

### **5.1 Screen Inventory** {#5.1-screen-inventory}

#### ***a. Screen Flow***

##### **a.1. Screen Flow Administrator**

![srs\_18\_sf\_administrator.png][image19]

*Figure 5.1.1 Administrator Screen Flow Diagram*

##### **a.2. Screen Flow Operations Manager** 

![srs\_19\_sf\_operations\_manager.png][image20]

*Figure 5.1.2 Operations Manager Screen Flow Diagram*

##### **a.3. Screen Flow Housekeeping Supervisor** 

![srs\_20\_sf\_housekeeping\_supervisor.png][image21]

*Figure 5.1.3 Housekeeping Supervisor Screen Flow Diagram*

##### **a.4. Screen Flow Housekeeping Staff**

![srs\_21\_sf\_housekeeping\_staff.png][image22]

*Figure 5.1.4 Housekeeping Staff Screen Flow Diagram*

##### **a.5. Screen Flow Maintenance Supervisor**

![srs\_22\_sf\_maintenance\_supervisor.png][image23]

*Figure 5.1.5 Maintenance Supervisor Screen Flow Diagram*

##### **a.6. Screen Flow Reception**

![srs\_23\_sf\_reception.png][image24]

*Figure 5.1.6 Reception Screen Flow Diagram*

##### **a.7. Screen Flow Storekeeper** 

![srs\_24\_sf\_storekeeper.png][image25]

*Figure 5.1.7 Storekeeper Screen Flow Diagram*

##### **a.8. Screen Flow Owner**

![srs\_25\_sf\_owner.png][image26]

*Figure 5.1.8 Owner Screen Flow Diagram*

#### ***b. Screen List***

| \# | Screen Name | Feature | Description |
| :---: | ----- | ----- | ----- |
| 1 | Sign In | Authentication (FE-01) | Allows any user to log in and reach the role-specific home page. |
| 2 | Forgot Password | Authentication (FE-01) | Shows the instruction to contact the Administrator for a password reset (no self-service reset). |
| 3 | Change Password | Authentication (FE-01) | Allows users to change their own password, including the mandatory change after receiving a temporary password. |
| 4 | Profile | Authentication (FE-01) | Displays the current user's account; updates full name, email and phone; provides Change Password and Logout. |
| 5 | Dashboard | Dashboard (FE-14) | Role-specific home page with the indicators of the user's area (administration, operations, housekeeping, maintenance, inventory, personal). |
| 6 | Notification Center | Notification (FE-14) | Lists notifications and alerts; search and filter by type, time, priority and read status. |
| 7 | Notification Detail | Notification (FE-14) | Displays a notification, marks it as read/acknowledged and opens the related record. |
| 8 | User List | User Management (FE-01) | Searches and filters user accounts; creates and activates/deactivates accounts. |
| 9 | User Detail | User Management (FE-01) | Displays and updates an account, resets its password by email, assigns branch/department and roles. |
| 10 | Role List | Access Control (FE-01) | Lists system roles and creates a new role. |
| 11 | Role Detail | Access Control (FE-01) | Updates a role and configures its permissions by feature. |
| 12 | Permission Matrix | Access Control (FE-01) | Displays the permissions of a role with data scope. |
| 13 | Branch List | Hotel Structure (FE-02) | Lists branches and creates a new branch. |
| 14 | Branch Detail | Hotel Structure (FE-02) | Displays, updates and deactivates a branch; shows its structure tree of floors, areas, rooms and departments. |
| 15 | Floor/Area List | Hotel Structure (FE-02) | Lists floors and areas of a branch and creates a new floor/area. |
| 16 | Floor/Area Detail | Hotel Structure (FE-02) | Displays, updates and deactivates a floor/area. |
| 17 | Room Type List | Hotel Structure (FE-02) | Lists room types of a branch and creates a new room type. |
| 18 | Room Type Detail | Hotel Structure (FE-02) | Displays, updates and deactivates a room type. |
| 19 | Room List | Hotel Structure (FE-02) | Searches and filters rooms by branch, floor, area, room type and status; creates a new room. |
| 20 | Room Detail | Hotel Structure (FE-02) | Displays room information, current status reason and status history; updates, deactivates or reactivates the room. |
| 21 | Department List | Hotel Structure (FE-02) | Lists departments of a branch and creates a new department. |
| 22 | Department Detail | Hotel Structure (FE-02) | Displays, updates and deactivates a department. |
| 23 | Room Readiness Board | Room Operations (FE-03) | Displays rooms by floor with occupancy and readiness; Reception reserves, checks in/out and moves; Operations Manager blocks/unblocks. |
| 24 | Cleaning Task List | Housekeeping (FE-04) | Supervisor monitors the cleaning queue by status/overdue and cancels tasks; staff see their own cleaning tasks. |
| 25 | Create Cleaning Task | Housekeeping (FE-04) | Creates and assigns a cleaning task for a room that needs cleaning, with time limit and supplies check. |
| 26 | Cleaning Task Detail | Housekeeping (FE-04) | Displays a cleaning task; staff start, pause, report issues and complete it. |
| 27 | Cleaning Assignment | Housekeeping (FE-04) | Assigns or reassigns a cleaning task to a housekeeper on shift. |
| 28 | Rework Task List | Housekeeping (FE-04) | Lists rework tasks; staff see their own rework tasks. |
| 29 | Rework Task Detail | Housekeeping (FE-04) | Displays defects to fix; staff start and submit the rework. |
| 30 | Room Turnover History | Housekeeping (FE-04) | Displays cleaning cycles of a room with assignees, times, inspection results and rework count. |
| 31 | Inspection Checklist List | Room Inspection (FE-05) | Lists inspection checklists and creates a new checklist. |
| 32 | Inspection Checklist Detail | Room Inspection (FE-05) | Edits criteria, manages versions, publishes or retires a checklist. |
| 33 | Inspection Queue | Room Inspection (FE-05) | Lists rooms pending inspection/reinspection with open issues. |
| 34 | Room Inspection | Room Inspection (FE-05) | Records the paper inspection result (Pass/Fail) with note and evidence. |
| 35 | Inspection Result | Room Inspection (FE-05) | Displays the inspection result and its findings. |
| 36 | Request Rework | Room Inspection (FE-05) | Creates a rework task from a failed inspection with defects, assignee and due time. |
| 37 | Reinspection | Room Inspection (FE-05) | Records the paper reinspection result of a submitted rework. |
| 38 | Inspection History | Room Inspection (FE-05) | Searches inspections with results, findings, inspectors and housekeepers. |
| 39 | Incident List | Incident & Maintenance (FE-06) | Lists incidents and room issues by status and stage. |
| 40 | Report Incident | Incident & Maintenance (FE-06) | Creates a general incident with location/asset and description. |
| 41 | Incident Detail | Incident & Maintenance (FE-06) | Displays an incident with evidence, handlers and timeline. |
| 42 | Maintenance Assignment | Incident & Maintenance (FE-06) | Assigns a technician and deadline to an incident. |
| 43 | Maintenance Task List | Incident & Maintenance (FE-06) | Maintenance inbox: repairs and room issues by queue. |
| 44 | Maintenance Task Detail | Incident & Maintenance (FE-06) | Maintenance Supervisor accepts, supervises and reports completion of a repair. |
| 45 | Preventive Maintenance Schedule List | Incident & Maintenance (FE-06) | Lists preventive maintenance schedules and creates a new schedule. |
| 46 | Preventive Maintenance Schedule Detail | Incident & Maintenance (FE-06) | Updates a schedule and shows its executions and next due date. |
| 47 | Reference Data | Incident & Maintenance (FE-06), Task (FE-11) | Manages units of measurement, item categories and asset types. |
| 48 | Asset List | Asset (FE-07) | Searches assets by branch, location, type and status; registers assets; shows statistics by location. |
| 49 | Asset Detail | Asset (FE-07) | Displays and updates an asset; moves it, records custody handover, updates condition, retires it. |
| 50 | Asset Maintenance History | Asset (FE-07) | Displays incidents, repairs and preventive maintenance history of an asset. |
| 51 | Warehouse List | Inventory (FE-08) | Displays the warehouse of the branch. |
| 52 | Warehouse Detail | Inventory (FE-08) | Updates the warehouse of the branch. |
| 53 | Inventory Dashboard | Inventory (FE-08) | Displays stock levels and items below minimum stock for the storekeeper. |
| 54 | Item List | Inventory (FE-08) | Lists inventory items and creates a new item. |
| 55 | Item Detail | Inventory (FE-08) | Updates an item, its unit conversions and minimum stock levels per warehouse. |
| 56 | Unit of Measurement | Inventory (FE-08) | Manages units of measurement. |
| 57 | Stock Transaction List | Inventory (FE-08) | Lists receipts, issues, returns and transfers by type; creates a new transaction. |
| 58 | Stock Transaction Detail | Inventory (FE-08) | Creates, approves, posts or reverses a transaction and derives follow-up documents. |
| 59 | Stocktake List | Inventory (FE-08) | Lists stocktakes and starts a new stocktake. |
| 60 | Stocktake Detail | Inventory (FE-08) | Records counted quantities and creates the adjustment of a stocktake. |
| 61 | Stock Balance & Ledger | Inventory (FE-08) | Displays current stock and movement history by warehouse, item and period. |
| 62 | Material Request List | Material Request (FE-09) | Lists material requests by status; creates a request. |
| 63 | Material Request Detail | Material Request (FE-09) | Updates/cancels, approves/rejects, checks availability and issues a material request. |
| 64 | Replenishment List | Replenishment (FE-10) | Lists replenishment requests and creates a new one from low-stock items. |
| 65 | Replenishment Detail | Replenishment (FE-10) | Tracks requested, approved and received quantities; records receipts. |
| 66 | Task List | Task Assignment (FE-11) | Lists operational tasks; creates a new task (Operations Manager). |
| 67 | Task Detail | Task Assignment (FE-11) | Accepts, starts, pauses/resumes, updates, completes, verifies or reopens a task. |
| 68 | Task Assignment | Task Assignment (FE-11) | Assigns or reassigns a task based on department and workload. |
| 69 | Workload & Time Logs | Task Assignment (FE-11), Work-Time (FE-12) | Displays tasks and time logs by employee, department, status and deadline. |
| 70 | Overdue Work | Task Assignment (FE-11) | Lists overdue tasks, incidents and internal requests and opens the related record. |
| 71 | Shift Management | Work-Time (FE-12) | Displays the weekly roster and calendar; creates shifts and assigns employees in batch. |
| 72 | Shift Detail | Work-Time (FE-12) | Displays shift time, assigned employees and status. |
| 73 | Workday Record | Work-Time (FE-12) | Employees start/end their shift; shows the personal attendance summary. |
| 74 | Shift Handover List | Work-Time (FE-12) | Lists shift handovers and their acknowledgement status. |
| 75 | Shift Handover Detail | Work-Time (FE-12) | Records pending tasks, unready rooms, open incidents and requests; receiver acknowledges. |
| 76 | Internal Request List | Internal Request (FE-13) | Unified request workspace: requests created by, or waiting for, the user. |
| 77 | Internal Request Detail | Internal Request (FE-13) | Displays a request with items, timeline and permitted actions. |
| 78 | Operational Reports | Reporting (FE-15) | Generates and exports operational reports by type, period and branch. |
| 79 | Audit Log | Audit (FE-15) | Searches audit entries by keyword and branch. |
| 80 | Audit Log Detail | Audit (FE-15) | Displays the actor, time, action and reason of an audit entry. |
| 81 | Room Occupancy Panel | Room Operations (FE-03) | Reception reserves, cancels, checks in, checks out or moves a room. |
| 82 | Room Block Dialog | Room Operations (FE-03) | Operations Manager blocks or unblocks a room with a reason. |
| 83 | Supply Configuration | Inventory (FE-08) | Classifies items/assets into groups A, B, C and sets quantities and minimum stock. |
| 84 | Staff Supplies | Inventory (FE-08) | Displays the supplies of a shift, their ledger and the refill request form. |
| 85 | Room Issue List | Incident & Maintenance (FE-06) | Lists room issues by stage for the user's role. |
| 86 | Report Room Issue | Incident & Maintenance (FE-06) | Reports a broken device or missing durable item of a room. |
| 87 | Room Issue Detail | Incident & Maintenance (FE-06) | Verifies, repairs, supplies or reinspects a room issue and shows its timeline. |
| 88 | Transfer List | Inventory (FE-08) | Lists inter-branch transfer requests, transfers and receipts. |
| 89 | Transfer Request Detail | Inventory (FE-08) | Requests, approves, dispatches and receives an inter-branch transfer. |
| 90 | Request Queue Detail | Internal Request (FE-13) | Claims, releases and processes a refill or replenishment request. |
| 91 | Internal Request Types | Internal Request (FE-13) | Configures request types, senders and recipients. |
| 92 | Room Issue Types | Incident & Maintenance (FE-06) | Configures the labels and impact levels of room issues. |
| 93 | Owner Overview | Dashboard (FE-14) | Compares all branches and opens rooms, assets, stock and reports. |

### **5.2 External API Inventory** {#5.2-external-api-inventory}

| \# | API Name | Calling Path | Description |
| :---: | :---- | :---- | :---- |
| 1 | Email (Gmail SMTP) | HotelOps  \-\> smtp.gmail.com:587 (STARTTLS) | Sends a temporary password to the email stored in an account (UC-167). No external system calls HotelOps. |

### **5.3 Background Job Inventory** {#5.3-background-job-inventory}

| \# | Job Name | Group | Description |
| :---: | :---- | :---- | :---- |
| 1 | Check overdue work | Scheduled | Every 30 seconds when enabled (requirement: every SYS-PAR-15 minutes) |
| 2 | Check low stock | Scheduled / on stock change | Every 30 seconds when enabled and after every stock change |
| 3 | Retry failed notifications | Scheduled | Every 5 minutes (not implemented, see V.3.7) |
| 4 | Generate preventive maintenance occurrences | Scheduled | When the schedule is due |
| 5 | Generate recurring tasks | Scheduled | When the schedule is due |
| 6 | Clean up old notifications and audit log entries | Scheduled | Daily at 2:00 AM (not implemented, see V.3.7) |
| 7 | End expired shifts | Scheduled / on schedule view | Every 30 seconds |
| 8 | Record overdue cleaning | Scheduled / on task action | Every 30 seconds |

# **II. Use Case Specifications** {#ii.-use-case-specifications}

## **1\. Authentication & Role Management (FE-01)** {#1.-authentication-&-role-management-(fe-01)}

### **1.1 UC-001 Login** {#1.1-uc-001-login}

| UC ID and Name | UC-001 Login |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator, Operations Manager, Owner, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper, Reception | Secondary Actors | N/A |
| Trigger | A user wants to access the functions of HotelOps. |  |  |
| Description | Allows an internal user to sign in with a provisioned account so that the system can identify the user and apply the user's roles and scope. |  |  |
| Preconditions | **PRE-01:** The user has an internal account created by the Administrator (UC-004). |  |  |
| Postconditions | **POST-01:** Success: an active session exists and the user sees only functions granted by the user's roles and scope. **POST-02:** Failure: no session is created; failed attempts and locks are recorded. |  |  |
| Normal Flow | ***Login*** 1\.	User opens the Login page. 2\.	System displays the Login form (username or email, password) and the Forgot Password link. 3\.	User enters the username or email and the password and selects Login. 4\.	System checks that both fields are filled (GBR-003). 5\.	System finds the account and verifies the password (GBR-019). 6\.	System checks that the account is Active and not locked (GBR-020). 7\.	System resets the failed-attempt counter, creates a session and calculates the effective permissions from the user's roles and scope (GBR-021, GBR-002). 8\.	System records the login in the audit log (GBR-008). 9\.	System opens the user's home page (notifications and the functions allowed for the user's roles). |  |  |
| Alternative Flows | ***Step 2.1\_Forgot Password*** User selects Forgot Password and enters a username or email. System displays the same instruction for every input, without revealing whether the account exists (MSG14, GBR-024). The flow ends. ***Step 7.1\_Temporary Password*** The password used is a valid temporary password. System creates a restricted session that only allows changing the password (GBR-023). System opens the Change Password screen (UC-003); the flow ends. |  |  |
| Exceptions | ***Step 4.1\_Missing Information*** Username/email or password is empty. System shows which field is required (MSG03). Return to step 3 of the normal flow. ***Step 5.1\_Invalid Credentials*** The account does not exist, the password is wrong, or the account is Inactive. If the account exists, System increases its failed-attempt counter (GBR-020). System displays the same generic message for all three cases (MSG11, GBR-019). Return to step 3 of the normal flow. ***Step 5.2\_Lock Threshold Reached*** The failed attempt reaches SYS-PAR-01. System sets locked\_until \= now \+ SYS-PAR-02 minutes (GBR-020). System records the lock in the audit log (GBR-008). System displays MSG11; the flow ends. ***Step 6.1\_Account Temporarily Locked*** The password is correct but locked\_until is later than now. System does not create a session and displays the unlock time (MSG12, GBR-020). The flow ends. ***Step 7.2\_Temporary Password Expired*** The temporary password is older than SYS-PAR-05 hours. System does not create a session (MSG13, GBR-023). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Once or twice per user per shift. |  |  |
| Business Rules | GBR-002, GBR-003, GBR-008, GBR-019, GBR-020, GBR-021, GBR-023, GBR-024 |  |  |

### **1.2 UC-002 Logout** {#1.2-uc-002-logout}

| UC ID and Name | UC-002 Logout |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator, Operations Manager, Owner, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper, Reception | Secondary Actors | N/A |
| Trigger | A logged-in user wants to end the working session. |  |  |
| Description | Allows a signed-in user to end the current session. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The session can no longer be used; any further request requires a new login. |  |  |
| Normal Flow | ***Logout*** 1\.	User selects Logout from the user menu. 2\.	System revokes the current session (GBR-021). 3\.	System records the logout in the audit log (GBR-008). 4\.	System clears the client session and opens the Login page. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_Session Already Expired*** The session is already expired or revoked. System treats the logout as successful and opens the Login page. The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Once or twice per user per shift. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-008, GBR-021 |  |  |

### **1.3 UC-003 Change Password** {#1.3-uc-003-change-password}

| UC ID and Name | UC-003 Change Password |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator, Operations Manager, Owner, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper, Reception | Secondary Actors | N/A |
| Trigger | A user wants to change the password, or must change a temporary password after the first login or a reset. |  |  |
| Description | Allows a user to change their own password, including the mandatory change after receiving a temporary password. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** For a forced change, the user is in a restricted session created from a temporary password (UC-001, Step 7.1). |  |  |
| Postconditions | POST-01: The new password is effective; all sessions of the user (including the current one) are revoked and the user must log in again. |  |  |
| Normal Flow | ***Change Password*** 1\.	User opens Change Password. 2\.	System displays fields: current password, new password, confirm new password. 3\.	User enters the three fields and selects Save. 4\.	System verifies the current password (GBR-019). 5\.	System checks that the new password matches the confirmation and satisfies the password policy (GBR-022). 6\.	System stores the new password hash, clears the temporary-password flag and revokes all sessions of the user (GBR-021, GBR-023). 7\.	System records the change in the audit log without the password values (GBR-008). 8\.	System displays a success message and opens the Login page (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Wrong Current Password*** The current password is incorrect. System displays MSG03 for the current password field. Return to step 3 of the normal flow. ***Step 5.1\_Policy Not Met*** The new password does not match the confirmation, violates the policy, or equals the current password. System lists the unmet policy items (MSG03, GBR-022). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; at the first login and when a user changes the password. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-008, GBR-019, GBR-021, GBR-022, GBR-023 |  |  |

### **1.4 UC-004 Create User Account** {#1.4-uc-004-create-user-account}

| UC ID and Name | UC-004 Create User Account |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A new employee needs an account to use HotelOps. |  |  |
| Description | Allows the Administrator to create an internal account for a hotel employee with an initial temporary password and its first branch/department assignment. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The account exists; the employee must change the temporary password at first login (UC-001, UC-003). |  |  |
| Normal Flow | ***Create User Account*** 1\.	Administrator opens User Management and selects Create Account. 2\.	System displays the form: full name, username, initial password, email, phone, branch, department (optional). 3\.	Administrator enters the information and selects Save. 4\.	System validates the input and business conditions (GBR-003, GBR-022, GBR-025, GBR-031, GBR-004). 5\.	System generates the employee code and creates the account as Active; the initial password is temporary and valid for SYS-PAR-05 hours (GBR-023). 6\.	System creates the primary branch assignment and, when selected, the department assignment (GBR-031). 7\.	System saves the account and assignments (without the password value) and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System displays a success message (MSG08); Administrator assigns the roles in UC-010. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Duplicate Username or Email*** The username or email already exists. System shows the duplicated field (MSG35, GBR-025). Return to step 3 of the normal flow. ***Step 4.2\_Password Policy Not Met*** The initial password does not satisfy the policy. System displays MSG03 (GBR-022). Return to step 3 of the normal flow. ***Step 4.3\_Invalid Data*** Another field is invalid (e.g. the department does not belong to the branch). System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally; when staff join, leave or change duties (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-007, GBR-008, GBR-022, GBR-023, GBR-025, GBR-031 |  |  |

### **1.5 UC-005 Update User Account** {#1.5-uc-005-update-user-account}

| UC ID and Name | UC-005 Update User Account |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | Email service |
| Trigger | An employee's account information changes or the employee has forgotten the password. |  |  |
| Description | Allows the Administrator to update an account's personal information and to reset a forgotten password. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The account exists in the Administrator's scope. |  |  |
| Postconditions | POST-01: Account information is updated; after a reset the employee receives the temporary password by email, must log in with it and change it. |  |  |
| Normal Flow | ***Update User Account*** 1\.	Administrator searches for and opens the account. 2\.	System displays the account details with the current row version. 3\.	Administrator edits full name, email or phone and selects Save. 4\.	System validates the input and business conditions (GBR-003, GBR-025, GBR-005). 5\.	System saves the changes and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Reset Password by Email*** The employee has forgotten the password and Administrator selects Reset Password after verifying the person. System displays the recipient email stored in the account and asks for the Administrator's own password, the reason and, when needed, the Gmail sender and its app password (GBR-192). Administrator enters the information and confirms (MSG33). System checks the Administrator's password, the account status, the stored email and the resend interval (GBR-192). System generates a random temporary password, marks the account for a forced change and revokes all sessions of the account (GBR-023, GBR-024). System sends the temporary password to the stored email and records the reset event without the password value in the audit log; if the email cannot be sent nothing is changed (GBR-007, GBR-008). System displays MSG36. The flow ends. |  |  |
| Exceptions | ***Step 3.2\_Reset Not Allowed*** The account is the Administrator's own account, is Inactive, has no email, or was reset less than SYS-PAR-22 seconds ago. System displays the reason (MSG03, GBR-192). The flow ends. ***Step 3.3\_Email Not Sent*** The sender is not configured or the email server rejects the message. System keeps the current password and sessions and displays MSG37. Return to step 3 of the normal flow. ***Step 4.1\_Duplicate Email*** The new email is used by another account. System displays MSG35. Return to step 3 of the normal flow. ***Step 4.2\_Role or Status Change Requested*** Administrator tries to change roles or Active status here. System informs that roles are changed in UC-010 and status in UC-006 (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally; when staff join, leave or change duties (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-023, GBR-024, GBR-025, GBR-192 |  |  |

### **1.6 UC-006 Activate/Deactivate User Account** {#1.6-uc-006-activate/deactivate-user-account}

| UC ID and Name | UC-006 Activate/Deactivate User Account |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | An employee stops or resumes using HotelOps (e.g. leaves or returns to work). |  |  |
| Description | Allows the Administrator to deactivate an account of an employee who leaves or must not use the system, or to reactivate it. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The account exists in the Administrator's scope. |  |  |
| Postconditions | **POST-01:** Inactive accounts cannot log in; their history remains visible (GBR-009). Reactivated accounts can log in again. |  |  |
| Normal Flow | ***Activate/Deactivate User Account*** 1\.	Administrator opens the account and selects Deactivate (or Activate for an Inactive account). 2\.	System checks the dependencies: last Administrator, own account, open assigned work (GBR-026, GBR-027, GBR-028). 3\.	System asks User to confirm the status change of the account (MSG33). 4\.	Administrator enters the reason and confirms. 5\.	System validates the input and business conditions (GBR-012, GBR-005). 6\.	System changes the status from Active to Inactive and revokes all of the account's sessions (GBR-021). 7\.	System saves the status change and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 6.1\_Reactivate Account*** The account is Inactive and Administrator selected Activate. System changes the status from Inactive to Active; an existing lock (locked\_until) is kept until it expires. Return to step 7 of the normal flow. |  |  |
| Exceptions | ***Step 2.1\_Open Work Exists*** The account still has open assigned work or a planned/working shift. System lists the reason (MSG34, GBR-028). Administrator asks the responsible manager to reassign the work or cancel the shift; the flow ends. ***Step 2.2\_Last Administrator or Own Account*** The account is the last Administrator or the Administrator's own account. System rejects the action (MSG03, GBR-026, GBR-027). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally; when staff join, leave or change duties (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-009, GBR-012, GBR-021, GBR-026, GBR-027, GBR-028 |  |  |

### **1.7 UC-007 Assign User to Branch/Department** {#1.7-uc-007-assign-user-to-branch/department}

| UC ID and Name | UC-007 Assign User to Branch/Department |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | An employee's working branch or department changes. |  |  |
| Description | Allows the Administrator to assign an account to branches and departments, and to change the assignment when the employee is transferred. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The account is Active. |  |  |
| Postconditions | **POST-01:** The account can only see and act on data in its new scope. |  |  |
| Normal Flow | ***Assign User to Branch/Department*** 1\.	Administrator opens the account and selects Branch/Department Assignment. 2\.	System displays the current assignments and the active branches/departments. 3\.	Administrator adds an assignment (branch access, employment department or department authority, optionally primary) or revokes an assignment, and confirms. 4\.	System validates the input and business conditions (GBR-031, GBR-004, GBR-028, GBR-005). 5\.	System saves the new scope and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System recalculates the account's effective permissions at its next request (GBR-002). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Open Work in Removed Scope*** The account has open assigned work in the branch being removed, or a planned/working shift. System displays the reason (MSG34, GBR-028). Return to step 3 of the normal flow. ***Step 4.2\_Invalid Data*** The department does not belong to the branch or is inactive. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally; when staff join, leave or change duties (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-005, GBR-007, GBR-008, GBR-028, GBR-031 |  |  |

### **1.8 UC-008 Create/Update User Role** {#1.8-uc-008-create/update-user-role}

| UC ID and Name | UC-008 Create/Update User Role |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A new role is needed or the information of an existing role changes. |  |  |
| Description | Allows the Administrator to create, rename and deactivate roles that group permissions. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The role is available (or no longer available) for assignment in UC-010. Renaming a role does not change its permissions. |  |  |
| Normal Flow | ***Create/Update User Role*** 1\.	Administrator opens Role Management. 2\.	System displays the roles with status and number of users. 3\.	Administrator selects Create Role (or an existing role), enters code, name and description and selects Save. 4\.	System validates the input and business conditions (GBR-029, GBR-003, GBR-005). 5\.	System saves the role and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Deactivate Role*** Administrator selects Deactivate on a custom role. System asks User to confirm the deactivation of the role (MSG33). System checks that deactivation does not remove the last Administrator permission set (GBR-026) and that the role is not a system role (GBR-029). System changes the role from Active to Inactive; users keep their other roles (GBR-009). Return to step 5 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Duplicate Code*** The role code already exists. System displays MSG35. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally; when staff join, leave or change duties (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-009, GBR-026, GBR-029 |  |  |

### **1.9 UC-009 Configure Role Permissions** {#1.9-uc-009-configure-role-permissions}

| UC ID and Name | UC-009 Configure Role Permissions |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | The functions a role may perform need to change. |  |  |
| Description | Allows the Administrator to choose which catalog permissions a role grants. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The role is Active. |  |  |
| Postconditions | **POST-01:** The role's permissions are updated; scope and segregation-of-duty rules still apply. |  |  |
| Normal Flow | ***Configure Role Permissions*** 1\.	Administrator opens a role and selects Permissions. 2\.	System displays the Permission Catalog with the role's current grants and the data scope of each grant: Own, Branch or All (GBR-030). 3\.	Administrator selects or clears permissions, chooses the data scope and selects Save. 4\.	System validates the input and business conditions (GBR-030, GBR-026). 5\.	System saves the role permissions and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System applies the new permissions to all users of the role at their next request (GBR-002). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Administrator Role*** The role is the Administrator role; its permissions are fixed. System rejects the change (MSG03, GBR-026). Return to step 3 of the normal flow. ***Step 4.2\_Role In Use*** A user of the role has active assigned work or a planned/working shift. System rejects the change (MSG34, GBR-028). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally; when staff join, leave or change duties (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-026, GBR-030 |  |  |

### **1.10 UC-010 Assign/Revoke User Roles** {#1.10-uc-010-assign/revoke-user-roles}

| UC ID and Name | UC-010 Assign/Revoke User Roles |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | An employee's responsibilities change and the account needs roles granted or revoked. |  |  |
| Description | Allows the Administrator to grant or revoke roles of an account. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The account is Active. |  |  |
| Postconditions | **POST-01:** The account's effective permissions reflect the new role set. |  |  |
| Normal Flow | ***Assign/Revoke User Roles*** 1\.	Administrator opens the account and selects Roles. 2\.	System displays the assigned roles with their branch and expiry and the active roles available. 3\.	Administrator adds a role (with a branch for operational roles and an optional expiry) or revokes a role. 4\.	System validates the input and business conditions (GBR-004, GBR-026, GBR-027, GBR-028, GBR-005). 5\.	System saves the role assignments and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System recalculates the account's effective permissions (GBR-002). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Revocation Not Allowed*** The revocation removes the last Administrator or the Administrator's own Administrator role. System rejects the change (MSG03). Return to step 3 of the normal flow. ***Step 4.2\_Executor Role Removed With Open Work*** A removed role is needed for open work assigned to the account (e.g. Housekeeping Staff with open cleaning tasks). System lists the open work (MSG34, GBR-028). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally; when staff join, leave or change duties (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-005, GBR-007, GBR-008, GBR-018, GBR-026, GBR-027, GBR-028 |  |  |

### **1.11 UC-011 Review User Access Permissions** {#1.11-uc-011-review-user-access-permissions}

| UC ID and Name | UC-011 Review User Access Permissions |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | Administrator needs to check what a user can actually access. |  |  |
| Description | Allows the Administrator to look up what a user can actually do: roles, scope and resulting permissions. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***Review User Access Permissions*** 1\.	Administrator opens Access Review and selects an account. 2\.	System displays the account's roles, branches, departments and the effective permission list per feature (GBR-002). 3\.	Administrator optionally filters by feature or permission. 4\.	System shows, for each permission, which role grants it. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002 |  |  |

### **1.12 UC-141 View User List** {#1.12-uc-141-view-user-list}

| UC ID and Name | UC-141 View User List |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | Administrator needs to find or review user accounts. |  |  |
| Description | Allows the Administrator to search, view and filter the list of user accounts by status, department or role, and to open an account to review or update it. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View User List*** 1\.	Administrator opens the User List screen. 2\.	System displays the accounts in the Administrator's scope with full name, username, email, branch/department, roles and account status, sorted by full name (GBR-015). 3\.	Administrator filters by branch, department, role and account status or searches by full name, username or email. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	Administrator selects an account. 6\.	System displays the account details with its roles and effective permissions (UC-005, UC-011). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015 |  |  |

### **1.13 UC-167 Reset Password by Email** {#1.13-uc-167-reset-password-by-email}

| UC ID and Name | UC-167 Reset Password by Email |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | Email service |
| Trigger | An employee has forgotten the password. |  |  |
| Description | Allows the Administrator to reset the password of another active account and send the temporary password to the stored email. It is the detailed flow of UC-005, Step 3.1. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The account is Active, has an email and is not the Administrator's own account (GBR-192). |  |  |
| Postconditions | POST-01: The employee must log in with the temporary password within SYS-PAR-05 hours and change it; all previous sessions are revoked. |  |  |
| Normal Flow | ***Reset Password by Email*** 1\.	Administrator opens the account and selects Reset Password. 2\.	System displays the recipient email and fields for the Administrator's password, the reason and the optional Gmail sender and app password. 3\.	Administrator enters the information and confirms. 4\.	System validates the input and business conditions (GBR-192, GBR-012, GBR-005). 5\.	System generates the temporary password, revokes the sessions and prepares the change (GBR-023). 6\.	System sends the email and commits the change after the email server accepts it (GBR-192). 7\.	System records the reset in the audit log without the password (GBR-008). 8\.	System displays MSG36. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Administrator Password Wrong*** The Administrator's password is incorrect. System displays MSG03 (GBR-192). Return to step 3 of the normal flow. ***Step 4.2\_Resend Too Soon*** A reset was sent less than SYS-PAR-22 seconds ago. System displays MSG03. The flow ends. ***Step 6.1\_Email Not Sent*** The sender is not configured or the email server rejects the message. System keeps the current password and displays MSG37. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-012, GBR-023, GBR-024, GBR-192 |  |  |

### **1.14 UC-168 View/Update Personal Profile** {#1.14-uc-168-view/update-personal-profile}

| UC ID and Name | UC-168 View/Update Personal Profile |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator, Operations Manager, Owner, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper, Reception | Secondary Actors | N/A |
| Trigger | A user's own contact information changes. |  |  |
| Description | Allows every user to view their own profile and update full name, email and phone; username, employee code and roles are read-only. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: The profile is updated. |  |  |
| Normal Flow | ***View/Update Personal Profile*** 1\.	User opens Profile. 2\.	System displays employee code, username, full name, email and phone. 3\.	User edits full name, email or phone and selects Save. 4\.	System validates the input and business conditions (GBR-003, GBR-025, GBR-005). 5\.	System saves the profile and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Duplicate Email*** The email is used by another account. System displays MSG35. Return to step 3 of the normal flow. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Rarely. |  |  |
| Business Rules | GBR-001, GBR-003, GBR-005, GBR-007, GBR-008, GBR-025 |  |  |

## **2\. Hotel Structure Management (FE-02)** {#2.-hotel-structure-management-(fe-02)}

### **2.1 UC-012 Update Branch Information** {#2.1-uc-012-update-branch-information}

| UC ID and Name | UC-012 Update Branch Information |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A branch's information changes, a new branch opens or a branch stops operating. |  |  |
| Description | Allows the Administrator to maintain branch information (name, address, contact, status) and to add a new branch. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Branch data is up to date; inactive branches cannot be selected for new records. |  |  |
| Normal Flow | ***Update Branch Information*** 1\.	Administrator opens Branch Management and selects a branch. 2\.	System displays the branch details with the current row version. 3\.	Administrator edits name, address, representative, contact phone or timezone and selects Save. 4\.	System validates the input and business conditions (GBR-032, GBR-003, GBR-005). 5\.	System saves the branch and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 1.1\_Create Branch*** Administrator selects Create Branch. System displays an empty branch form; the timezone is fixed to SYS-PAR-10 (GBR-032). Administrator enters code, name, address and contact and selects Save. System validates the input and business conditions (GBR-032, GBR-003). System creates the branch as Active; return to Step 5\. ***Step 3.1\_Deactivate Branch*** Administrator selects Deactivate. System checks dependencies (GBR-033); if any exist it lists them (MSG34) and the flow ends. System asks User to confirm the deactivation of the branch (MSG33). System changes the branch from Active to Inactive; return to Step 5\. |  |  |
| Exceptions | ***Step 4.1\_Duplicate Code*** The branch code already exists. System displays MSG35. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-032, GBR-033 |  |  |

### **2.2 UC-013 View Branch Structure** {#2.2-uc-013-view-branch-structure}

| UC ID and Name | UC-013 View Branch Structure |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator, Operations Manager | Secondary Actors | N/A |
| Trigger | A user needs to look up the structure of a branch, or Administrator needs a starting point to update it. |  |  |
| Description | Allows users to view the structure of a branch: floors, areas, rooms and departments. Administrator also uses it as the starting point to update the branch and its floors/areas (UC-012, UC-015, UC-016). |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Branch Structure*** 1\.	User opens Branch Structure and selects a branch in scope. 2\.	System displays the branch with its floors and areas as a tree (floor\_area\_id, floor\_area\_code, floor\_area\_name, parent\_floor\_id), the rooms of each floor, and the departments (GBR-015). 3\.	User expands a node or filters by active/inactive. 4\.	System displays the details of the selected node. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015 |  |  |

### **2.3 UC-014 Create Floor/Area** {#2.3-uc-014-create-floor/area}

| UC ID and Name | UC-014 Create Floor/Area |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A new floor or area of a branch must be managed in HotelOps. |  |  |
| Description | Allows the Administrator to create a floor or an area (e.g. lobby, laundry, kitchen) in a branch. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The floor/area can be used for rooms, assets and incidents. |  |  |
| Normal Flow | ***Create Floor/Area*** 1\.	Administrator opens Branch Structure and selects Add Floor/Area. 2\.	System displays the form: branch, type (Floor or Area), code, name, floor number, parent floor (for an area). 3\.	Administrator enters the information and selects Save. 4\.	System validates the input and business conditions (GBR-034, GBR-003, GBR-004). 5\.	System saves the floor/area as Active (generating the code when it is left empty) and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Duplicate Code*** The code exists in the branch. System displays MSG35. Return to step 3 of the normal flow. ***Step 4.1\_Invalid Data*** The parent is inactive, belongs to another branch, or creates a cycle. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-007, GBR-008, GBR-034 |  |  |

### **2.4 UC-015 Update Floor/Area** {#2.4-uc-015-update-floor/area}

| UC ID and Name | UC-015 Update Floor/Area |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | The information of a floor or area changes. |  |  |
| Description | Allows the Administrator to edit a floor or area. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The floor/area exists and is Active. |  |  |
| Postconditions | **POST-01:** Rooms, assets and history keep referring to the same floor/area. |  |  |
| Normal Flow | ***Update Floor/Area*** 1\.	Administrator opens the floor/area and selects Edit. 2\.	System displays its details with the current row version. 3\.	Administrator edits code, name, parent or description and enters a change reason, then selects Save. 4\.	System validates the input and business conditions (GBR-034, GBR-003, GBR-005). 5\.	System saves the floor/area and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** The code is duplicated or the new parent is in another branch or creates a cycle. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-034 |  |  |

### **2.5 UC-016 Deactivate Floor/Area** {#2.5-uc-016-deactivate-floor/area}

| UC ID and Name | UC-016 Deactivate Floor/Area |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A floor or area is no longer used for operation. |  |  |
| Description | Allows the Administrator to deactivate a floor or area that is no longer used. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The floor/area is Active. |  |  |
| Postconditions | **POST-01:** The floor/area cannot be selected for new records; history is kept. |  |  |
| Normal Flow | ***Deactivate Floor/Area*** 1\.	Administrator opens the floor/area and selects Deactivate. 2\.	System checks for active rooms, child areas, assets and open incidents/tasks at the location (GBR-035). 3\.	System asks User to confirm the deactivation of the floor/area (MSG33). 4\.	Administrator enters the reason and confirms. 5\.	System validates the input and business conditions (GBR-012, GBR-005). 6\.	System changes the floor/area from Active to Inactive (GBR-009). 7\.	System saves the change and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_Dependencies Exist*** Active rooms, child areas, assets or open work exist. System lists them (MSG34). The flow ends; Administrator moves or deactivates them first. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-009, GBR-012, GBR-035 |  |  |

### **2.6 UC-017 Create Room Type** {#2.6-uc-017-create-room-type}

| UC ID and Name | UC-017 Create Room Type |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A new room type with its own capacity is introduced. |  |  |
| Description | Allows the Administrator to define a room type used for operations (guest capacity, which determines the amenities placed at each cleaning). |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The room type can be assigned to rooms. |  |  |
| Normal Flow | ***Create Room Type*** 1\.	Administrator opens Room Types and selects Create. 2\.	System displays the form: branch, code, name, guest capacity, description. 3\.	Administrator enters the information and selects Save. 4\.	System validates the input and business conditions (GBR-036, GBR-003, GBR-004). 5\.	System saves the room type as Active and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Duplicate Code*** The code exists in the branch. System displays MSG35. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-007, GBR-008, GBR-036 |  |  |

### **2.7 UC-018 Update Room Type** {#2.7-uc-018-update-room-type}

| UC ID and Name | UC-018 Update Room Type |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | The information or operational defaults of a room type change. |  |  |
| Description | Allows the Administrator to update a room type. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The room type exists and is Active. |  |  |
| Postconditions | POST-01: New cleaning tasks use the updated capacity; supplies already reserved for a task keep the capacity used. |  |  |
| Normal Flow | ***Update Room Type*** 1\.	Administrator opens the room type and selects Edit. 2\.	System displays its details with the current row version. 3\.	Administrator edits name, capacity or description and selects Save. 4\.	System validates the input and business conditions (GBR-036, GBR-003, GBR-005). 5\.	System saves the room type and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-036 |  |  |

### **2.8 UC-019 Deactivate Room Type** {#2.8-uc-019-deactivate-room-type}

| UC ID and Name | UC-019 Deactivate Room Type |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A room type is no longer used. |  |  |
| Description | Allows the Administrator to deactivate a room type that is no longer used. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The room type is Active. |  |  |
| Postconditions | **POST-01:** The room type cannot be selected for rooms; history is kept. |  |  |
| Normal Flow | ***Deactivate Room Type*** 1\.	Administrator opens the room type and selects Deactivate. 2\.	System checks that no active room uses the room type (GBR-037). 3\.	System asks User to confirm the deactivation of the room type (MSG33). 4\.	Administrator enters the reason and confirms. 5\.	System validates the input and business conditions (GBR-012, GBR-005). 6\.	System changes the room type from Active to Inactive (GBR-009). 7\.	System saves the change and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_Room Type In Use*** Active rooms use the room type. System lists the rooms (MSG34). The flow ends; Administrator changes those rooms' type first (UC-021). |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-009, GBR-012, GBR-037 |  |  |

### **2.9 UC-020 Create Room** {#2.9-uc-020-create-room}

| UC ID and Name | UC-020 Create Room |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A new room must be managed in HotelOps. |  |  |
| Description | Allows the Administrator to create a room so that it can be cleaned, inspected and tracked. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The room appears on the room status board as Pending Cleaning; it becomes Ready only after a passed inspection. |  |  |
| Normal Flow | ***Create Room*** 1\.	Administrator opens Rooms and selects Create Room. 2\.	System displays the form: branch, floor/area, room number (suggested from the floor when left empty), room type, responsible department (optional). 3\.	Administrator enters the information and selects Save. 4\.	System validates the input and business conditions (GBR-038, GBR-003, GBR-004). 5\.	System creates the room as active with occupancy status Dirty, shown as Pending Cleaning (GBR-039, GBR-043). 6\.	System saves the room and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Duplicate Room Number*** The room number exists in the branch. System displays MSG35. Return to step 3 of the normal flow. ***Step 4.1\_Invalid Data*** The floor or room type is inactive or belongs to another branch. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-007, GBR-008, GBR-038, GBR-039, GBR-043 |  |  |

### **2.10 UC-021 Update Room Information** {#2.10-uc-021-update-room-information}

| UC ID and Name | UC-021 Update Room Information |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | The information of a room changes. |  |  |
| Description | Allows the Administrator to update a room's number, floor, area or room type. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The room exists and is active. |  |  |
| Postconditions | **POST-01:** Room information is updated; open work keeps pointing to the same room. |  |  |
| Normal Flow | ***Update Room Information*** 1\.	Administrator opens the room and selects Edit. 2\.	System displays its details with the current row version. 3\.	Administrator edits the fields, enters a change reason and selects Save. 4\.	System validates the input and business conditions (GBR-038, GBR-003, GBR-004, GBR-005). 5\.	System saves the room (operational status, cleaning and inspection history are not changed) and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** The room number is duplicated or the floor/type is invalid. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-005, GBR-007, GBR-008, GBR-038 |  |  |

### **2.11 UC-022 Deactivate Room** {#2.11-uc-022-deactivate-room}

| UC ID and Name | UC-022 Deactivate Room |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A room is taken out of operation or returned to operation. |  |  |
| Description | Allows the Administrator to deactivate a room that is taken out of operation permanently. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The room is active. |  |  |
| Postconditions | **POST-01:** Inactive rooms are excluded from the readiness denominator and cannot receive new work. |  |  |
| Normal Flow | ***Deactivate Room*** 1\.	Administrator opens the room and selects Deactivate. 2\.	System checks that the room is neither Occupied nor Reserved and has no open cleaning, rework, inspection, incident or effective block (GBR-040). 3\.	System asks User to confirm the deactivation of the room (MSG33). 4\.	Administrator enters the reason and confirms. 5\.	System validates the input and business conditions (GBR-012, GBR-005). 6\.	System marks the room inactive (GBR-043, GBR-044). 7\.	System saves the change and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 1.1\_Reactivate Room*** The room is inactive and Administrator selects Activate. System checks that its floor and room type are active (GBR-004). System marks the room active and recalculates its status (Pending Cleaning until inspected) (GBR-039). Return to step 7 of the normal flow. |  |  |
| Exceptions | ***Step 2.1\_Open Work or Assets Exist*** Dependencies exist. System lists them (MSG34). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-005, GBR-007, GBR-008, GBR-012, GBR-039, GBR-040, GBR-043, GBR-044 |  |  |

### **2.12 UC-023 View Room Directory** {#2.12-uc-023-view-room-directory}

| UC ID and Name | UC-023 View Room Directory |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Reception, Administrator | Secondary Actors | N/A |
| Trigger | A user needs to find rooms and their current operational status. |  |  |
| Description | Allows users to search the room list by branch, floor, room type and operational status. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Room Directory*** 1\.	User opens the Room Directory screen. 2\.	System displays the active rooms of the branch grouped by floor with room number, type, capacity, occupancy status (Available, Reserved, Occupied, Dirty, Ready, Out of Service) and readiness (GBR-015). 3\.	User filters by floor, room type, occupancy status or readiness or searches by room number. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	User selects a room. 6\.	System displays the room details, the current cleaning/inspection status, effective blocks and links to its history. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015 |  |  |

### **2.13 UC-024 Create Department** {#2.13-uc-024-create-department}

| UC ID and Name | UC-024 Create Department |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A new department is set up in a branch. |  |  |
| Description | Allows the Administrator to create a department and link it to a branch. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The department can receive users, warehouses, tasks and internal requests. |  |  |
| Normal Flow | ***Create Department*** 1\.	Administrator opens Departments and selects Create. 2\.	System displays the form: branch, code, name, description, responsible user (optional). 3\.	Administrator enters the information and selects Save. 4\.	System validates the input and business conditions (GBR-041, GBR-003, GBR-004). 5\.	System saves the department as Active and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Duplicate Code*** The code exists in the branch. System displays MSG35. Return to step 3 of the normal flow. ***Step 4.2\_Invalid Data*** System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-007, GBR-008, GBR-041 |  |  |

### **2.14 UC-025 Update Department** {#2.14-uc-025-update-department}

| UC ID and Name | UC-025 Update Department |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | The information of a department changes. |  |  |
| Description | Allows the Administrator to update a department's name, description and responsible user. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The department is Active. |  |  |
| Postconditions | POST-01: The department information is updated; internal requests keep being routed by their request type (GBR-190). |  |  |
| Normal Flow | ***Update Department*** 1\.	Administrator opens the department and selects Edit. 2\.	System displays the details with the current row version. 3\.	Administrator edits the fields and selects Save. 4\.	System validates the input and business conditions (GBR-041, GBR-003, GBR-005). 5\.	System saves the department and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-041 |  |  |

### **2.15 UC-026 Deactivate Department** {#2.15-uc-026-deactivate-department}

| UC ID and Name | UC-026 Deactivate Department |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | A department stops operating. |  |  |
| Description | Allows the Administrator to deactivate a department that no longer operates. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The department is Active. |  |  |
| Postconditions | **POST-01:** The department cannot be selected for new records; history is kept. |  |  |
| Normal Flow | ***Deactivate Department*** 1\.	Administrator opens the department and selects Deactivate. 2\.	System checks for active users, warehouses, open tasks, open internal requests and assets in custody (GBR-042). 3\.	System asks User to confirm the deactivation of the department (MSG33). 4\.	Administrator enters the reason and confirms. 5\.	System validates the input and business conditions (GBR-012, GBR-005). 6\.	System changes the department from Active to Inactive (GBR-009). 7\.	System saves the change and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_Dependencies Exist*** Active users, warehouses, open work or assets exist. System lists them (MSG34). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-009, GBR-012, GBR-042 |  |  |

### **2.16 UC-142 View Room Types List** {#2.16-uc-142-view-room-types-list}

| UC ID and Name | UC-142 View Room Types List |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | Administrator needs to find or review the room types of a branch. |  |  |
| Description | Allows the Administrator to search, look up and filter the list of room types by code, name or status, and to open a room type to update or deactivate it. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Room Types List*** 1\.	Administrator opens the Room Type List screen. 2\.	System displays the room types of the branches in the Administrator's scope with code, name, branch, number of active rooms and status, sorted by code (GBR-015). 3\.	Administrator filters by branch and status or searches by code or name. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	Administrator selects a room type. 6\.	System displays the room type details and the actions allowed for it (UC-018, UC-019). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015 |  |  |

## **3\. Room Operations (FE-03)** {#3.-room-operations-(fe-03)}

### **3.1 UC-027 Manage Operational Room Status** {#3.1-uc-027-manage-operational-room-status}

| UC ID and Name | UC-027 Manage Operational Room Status |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Reception, Owner | Secondary Actors | N/A |
| Trigger | A user needs to monitor room occupancy and readiness or act on a room that is not ready. |  |  |
| Description | Allows Reception and the Operations Manager to monitor the occupancy status and readiness of all rooms, understand why a room is not Ready and open the permitted next action. Readiness is calculated by the system from cleaning, inspection and incident records; occupancy changes only through UC-145 to UC-147. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: No readiness value is typed by the user; any action is completed in the selected use case and the board reflects it immediately. |  |  |
| Normal Flow | ***Manage Operational Room Status*** 1\.	User opens the Room Status Board. 2\.	System displays every active room in scope grouped by floor, with its occupancy status and readiness (Ready, Pending Cleaning, Cleaning In Progress, Pending Inspection, Rework Required, Blocked, Inactive) calculated by the status priority (GBR-043, GBR-044). 3\.	User filters by floor, room type, occupancy status or readiness. 4\.	System refreshes the board and the count per status (GBR-015). 5\.	User selects a room. 6\.	System displays the status reason: the current cleaning task, inspection, rework task, room issues or effective blocks, plus the room's event history. 7\.	User chooses the next action permitted for the role: reserve/check-in/check-out/move (Reception, UC-145 to UC-147), block/unblock (Operations Manager, UC-148), report room damage (Reception, UC-156). 8\.	System opens the selected function with the room preselected; the permission of that function is checked there (GBR-002). |  |  |
| Alternative Flows | ***Step 6.1\_View Status History*** User selects Status History. System lists the room's events with previous/new status, source event, actor and time (GBR-043). Return to step 7 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Continuously during each shift (many times per day). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-043, GBR-044 |  |  |

### **3.2 UC-145 Reserve/Cancel Room Reservation** {#3.2-uc-145-reserve/cancel-room-reservation}

| UC ID and Name | UC-145 Reserve/Cancel Room Reservation |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Reception | Secondary Actors | N/A |
| Trigger | A ready room must be held for an arriving guest, or the hold is no longer needed. |  |  |
| Description | Allows Reception on shift to hold a Ready room (Reserved) or to cancel the hold. HotelOps does not manage guest, booking or payment data (GBR-017). |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: User has started the current Reception shift (GBR-166). |  |  |
| Postconditions | POST-01: The room is Reserved, or Ready again after cancellation; the event is recorded in the room history. |  |  |
| Normal Flow | ***Reserve/Cancel Room Reservation*** 1\.	Reception opens the Room Status Board and selects a Ready room. 2\.	System displays the room and the actions permitted for its status. 3\.	Reception selects Reserve and confirms. 4\.	System validates the input and business conditions (GBR-166, GBR-005, GBR-006). 5\.	System changes the occupancy status from Ready to Reserved (GBR-166). 6\.	System saves the room and room event and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Cancel Reservation*** The room is Reserved and Reception selects Cancel Reservation. System checks that the room is still ready and changes the status from Reserved to Ready (GBR-166). Return to step 6 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Room Not Ready*** The room is not Ready, is blocked or has been changed by another user. System rejects the action (MSG24 or MSG05). The flow ends. ***Step 4.2\_Not On Shift*** User has no working Reception shift. System displays MSG30. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-017, GBR-166 |  |  |

### **3.3 UC-146 Check In/Check Out Room** {#3.3-uc-146-check-in/check-out-room}

| UC ID and Name | UC-146 Check In/Check Out Room |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Reception | Secondary Actors | N/A |
| Trigger | A guest arrives at, or leaves, a room. |  |  |
| Description | Allows Reception on shift to mark a Reserved room as Occupied (check-in) and an Occupied room as departed (check-out). Check-out starts a new turnover that requires cleaning and inspection. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: User has started the current Reception shift (GBR-166). |  |  |
| Postconditions | POST-01: After check-in the room is Occupied. After check-out the room is Dirty (Pending Cleaning) in a new turnover. |  |  |
| Normal Flow | ***Check In/Check Out Room*** 1\.	Reception selects a Reserved room on the Room Status Board. 2\.	System displays the room and its readiness. 3\.	Reception selects Check In and confirms. 4\.	System validates the input and business conditions (GBR-166, GBR-005, GBR-006). 5\.	System changes the status from Reserved to Occupied. 6\.	System saves the room and room event and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 1.1\_Check Out*** Reception selects an Occupied room and selects Check Out. System checks that the room has no open cleaning, inspection or rework (GBR-167). System changes the status to Dirty, increases the turnover number and clears the previous cleaning cycle (GBR-167). Return to step 6 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Action Not Allowed*** The room is not Reserved (check-in) or not Occupied (check-out), or is no longer ready. System rejects the action (MSG24). The flow ends. ***Step 1.2\_Open Work Blocks Departure*** The room has open cleaning, inspection or rework. System displays MSG34 (GBR-167). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-166, GBR-167 |  |  |

### **3.4 UC-147 Move Room Occupancy** {#3.4-uc-147-move-room-occupancy}

| UC ID and Name | UC-147 Move Room Occupancy |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Reception | Secondary Actors | N/A |
| Trigger | A staying guest or a reservation must be moved to another room. |  |  |
| Description | Allows Reception on shift to move the occupancy or reservation of a room to another Ready room of the same branch. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: User has started the current Reception shift (GBR-166). PRE-03: The source room is Occupied or Reserved. |  |  |
| Postconditions | POST-01: The target room takes over the occupancy/reservation; an occupied source room becomes Dirty, a reserved source room becomes Ready. |  |  |
| Normal Flow | ***Move Room Occupancy*** 1\.	Reception selects the source room and selects Move. 2\.	System displays the Ready rooms of the branch. 3\.	Reception selects the target room, enters the reason and confirms. 4\.	System validates the input and business conditions (GBR-168, GBR-012, GBR-005, GBR-006). 5\.	System updates both rooms and records one event for each room (GBR-168). 6\.	System saves the rooms and room events and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Target Not Ready*** The target room is not Ready, is the same room or has been changed by another user. System rejects the move (MSG24 or MSG05). Return to step 2 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-012, GBR-167, GBR-168 |  |  |

### **3.5 UC-148 Block/Unblock Room Manually** {#3.5-uc-148-block/unblock-room-manually}

| UC ID and Name | UC-148 Block/Unblock Room Manually |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | A room must be taken out of use or can be used again. |  |  |
| Description | Allows the Operations Manager to block a room with a reason so that it cannot become Ready, and to release the block. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: The room readiness is Blocked, or is evaluated again after the release. |  |  |
| Normal Flow | ***Block/Unblock Room Manually*** 1\.	Operations Manager opens the room and selects Block. 2\.	System asks for the reason and optionally the related work. 3\.	Operations Manager enters the reason and confirms. 4\.	System validates the input and business conditions (GBR-169, GBR-012, GBR-005). 5\.	System creates an effective block. 6\.	System saves the block and room event and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 1.1\_Unblock*** Operations Manager selects Unblock and enters the reason (GBR-012). System checks that no room issue is open and that related work is closed (GBR-169). System releases the blocks and evaluates the room readiness (GBR-183). Return to step 6 of the normal flow. |  |  |
| Exceptions | ***Step 1.2\_Open Issue*** A room issue of the room is open. System rejects the release (MSG34, GBR-169). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-012, GBR-075, GBR-169, GBR-183 |  |  |

## **4\. Housekeeping Management (FE-04)** {#4.-housekeeping-management-(fe-04)}

### **4.1 UC-028 Create Cleaning Task** {#4.1-uc-028-create-cleaning-task}

| UC ID and Name | UC-028 Create Cleaning Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | A room requires cleaning. |  |  |
| Description | Allows the Housekeeping Supervisor on shift to create a cleaning task for a room that needs cleaning and assign it to a housekeeper in the same operation, with a 20, 25 or 30 minute time limit. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: Housekeeping Supervisor has started the current shift (GBR-186). |  |  |
| Postconditions | POST-01: The room has one open cleaning task, assigned to a housekeeper whose supplies are reserved for the room. |  |  |
| Normal Flow | ***Create Cleaning Task*** 1\.	Housekeeping Supervisor opens Cleaning and selects a room in the Rooms Needing Cleaning list. 2\.	System displays the form: room, title, instructions, time limit (20, 25 or 30 minutes) and the housekeepers on shift who have no unaccepted cleaning work (GBR-186). 3\.	Housekeeping Supervisor selects the housekeeper and the time limit and selects Create. 4\.	System validates the input and business conditions (GBR-003, GBR-004, GBR-045, GBR-185, GBR-186). 5\.	System creates the cleaning task and assigns it; the due time is the assignment time plus the time limit (GBR-185). 6\.	System reserves the amenities for the room from the housekeeper's shift supplies (GBR-172). 7\.	System saves the cleaning task, assignment and supply reservation and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System sends an in-app notification to the assigned housekeeper (UC-124) (GBR-010). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Room Already Has an Open Cleaning Task*** The room has a cleaning task that is not Completed or Cancelled, or no longer needs cleaning. System displays MSG03 (GBR-045). The flow ends. ***Step 4.2\_Housekeeper Not Available*** The housekeeper is not on shift, has unaccepted cleaning work or lacks the Housekeeping Staff role. System displays the reason (MSG03, GBR-186). Return to step 3 of the normal flow. ***Step 6.1\_Supplies Insufficient*** The housekeeper's available supplies do not cover the room capacity. System rejects the creation (MSG38, GBR-172). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day (about once per room that needs cleaning or inspection). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-007, GBR-008, GBR-010, GBR-045, GBR-172, GBR-185, GBR-186 |  |  |

### **4.2 UC-029 Assign Cleaning Task** {#4.2-uc-029-assign-cleaning-task}

| UC ID and Name | UC-029 Assign Cleaning Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | A cleaning task is waiting for assignment (e.g. created before the current shift). |  |  |
| Description | Allows the Housekeeping Supervisor to assign a cleaning task to a housekeeper, taking the current workload into account. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The cleaning task is Pending Assignment. |  |  |
| Postconditions | **POST-01:** The task is Assigned and visible in the housekeeper's work list. |  |  |
| Normal Flow | ***Assign Cleaning Task*** 1\.	Housekeeping Supervisor opens the cleaning task and selects Assign. 2\.	System lists eligible housekeepers on the current shift without unaccepted cleaning work (GBR-046, GBR-186). 3\.	Housekeeping Supervisor selects a housekeeper and the time limit and selects Assign. 4\.	System validates the input and business conditions (GBR-046, GBR-185, GBR-186, GBR-005). 5\.	System sets the assignee, the due time and reserves the supplies (GBR-172); the task changes from Pending Assignment to Assigned. 6\.	System saves the assignment and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the assigned housekeeper (UC-124) (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** The selected user is inactive, lacks the Housekeeping Staff role or is not on the current shift. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. ***Step 5.1\_Supplies Insufficient*** The housekeeper's available supplies do not cover the room capacity. System displays MSG38 (GBR-172). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day (about once per room that needs cleaning or inspection). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-046, GBR-172, GBR-185, GBR-186 |  |  |

### **4.3 UC-030 Reassign Cleaning Task** {#4.3-uc-030-reassign-cleaning-task}

| UC ID and Name | UC-030 Reassign Cleaning Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | The current housekeeper cannot continue the cleaning task or the workload must be rebalanced. |  |  |
| Description | Allows the Housekeeping Supervisor to move a cleaning task to another housekeeper when the current one cannot continue. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The cleaning task is Assigned, In Progress or On Hold. |  |  |
| Postconditions | **POST-01:** Only the new assignee can work on the task; time already worked stays with the previous assignee. |  |  |
| Normal Flow | ***Reassign Cleaning Task*** 1\.	Housekeeping Supervisor opens the cleaning task and selects Reassign. 2\.	System displays the current assignee and the eligible housekeepers on shift (GBR-046, GBR-186). 3\.	Housekeeping Supervisor selects the new housekeeper and the time limit, enters the reason and selects Save. 4\.	System validates the input and business conditions (GBR-047, GBR-046, GBR-185, GBR-186, GBR-012, GBR-005). 5\.	System closes the previous assignee's open work interval at the current time, if any (GBR-138). 6\.	System releases the previous supply reservation and reserves the supplies of the new assignee in the same transaction (GBR-172). 7\.	System sets the new assignee and due time and changes the task to Assigned (GBR-047). 8\.	System saves the reassignment with previous and new assignee and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System sends an in-app notification to the new assignee (UC-124) (GBR-010). 10\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** The new assignee is ineligible, or the task has already been submitted for inspection. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. ***Step 6.1\_Supplies Insufficient*** The new assignee's available supplies do not cover the room. System keeps the previous assignment and reservation and displays MSG38 (GBR-172). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | A few times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-012, GBR-046, GBR-047, GBR-138, GBR-172, GBR-185, GBR-186 |  |  |

### **4.4 UC-031 Start Cleaning Task** {#4.4-uc-031-start-cleaning-task}

| UC ID and Name | UC-031 Start Cleaning Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | N/A |
| Trigger | Housekeeping Staff is ready to work on an assigned cleaning task. |  |  |
| Description | Allows the assigned housekeeper to start (or resume) cleaning a room; the system starts recording working time. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The cleaning task is Assigned or On Hold and assigned to User. |  |  |
| Postconditions | **POST-01:** The task is In Progress and the housekeeper's work time is being recorded. |  |  |
| Normal Flow | ***Start Cleaning Task*** 1\.	Housekeeping Staff opens My Work and selects the cleaning task. 2\.	System displays the room, instructions, reserved supplies and due time. 3\.	Housekeeping Staff selects Start. 4\.	System validates the input and business conditions (GBR-049, GBR-136, GBR-137, GBR-005). 5\.	System records the acceptance when the task has not been accepted yet, changes the task to In Progress, sets the actual start time (first start only) and opens a work interval (GBR-138). 6\.	System recalculates the room readiness to Cleaning In Progress unless Blocked (GBR-043, GBR-044). 7\.	System saves the task and work interval and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 4.3\_Resume After Blocker*** The task is On Hold and Housekeeping Staff selects Resume. System changes the task to In Progress and opens a new work interval (GBR-138). Return to step 6 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Shift Not Started*** User is not working on a Housekeeping Staff shift that covers the assignment. System displays MSG30. The flow ends. ***Step 4.2\_Another Item In Progress*** User has another open work interval. System displays MSG31 with the open item (GBR-137). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day (about once per room that needs cleaning or inspection). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-043, GBR-044, GBR-049, GBR-136, GBR-137, GBR-138 |  |  |

### **4.5 UC-032 Update Cleaning Progress** {#4.5-uc-032-update-cleaning-progress}

| UC ID and Name | UC-032 Update Cleaning Progress |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | N/A |
| Trigger | Housekeeping Staff has made progress on a cleaning task in progress. |  |  |
| Description | Allows the housekeeper to tick cleaning items, add notes and photos, and update progress while cleaning. This use case is retired by the decision of 24/11/2026 (no progress percentage or digital cleaning checklist); see V.3.7. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The cleaning task is In Progress and assigned to User. |  |  |
| Postconditions | **POST-01:** Progress is updated; the task is still In Progress (100% does not complete it). |  |  |
| Normal Flow | ***Update Cleaning Progress*** 1\.	Housekeeping Staff opens the cleaning task in progress. 2\.	System displays the cleaning items with their state, progress and notes. 3\.	Housekeeping Staff ticks completed items, updates progress, adds notes or photos and selects Save. 4\.	System validates the input and business conditions (GBR-050, GBR-016, GBR-005). 5\.	System saves the progress and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Attachment*** A file violates the attachment policy. System rejects the file (MSG23, GBR-016). Return to step 3 of the normal flow. ***Step 4.1\_Invalid Data*** Progress is outside 0–100. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day (about once per room that needs cleaning or inspection). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-016, GBR-050 |  |  |

### **4.6 UC-033 Report Cleaning Blocker** {#4.6-uc-033-report-cleaning-blocker}

| UC ID and Name | UC-033 Report Cleaning Blocker |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | N/A |
| Trigger | Housekeeping Staff meets a problem that prevents the cleaning from continuing. |  |  |
| Description | Allows the housekeeper to report that cleaning cannot continue (guest still in room, broken equipment, missing supplies, unsafe condition). |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The cleaning task is In Progress and assigned to User. |  |  |
| Postconditions | **POST-01:** The task is On Hold with an open blocker; the housekeeper can start another room; the supervisor is informed. |  |  |
| Normal Flow | ***Report Cleaning Blocker*** 1\.	Housekeeping Staff opens the cleaning task and selects Report Blocker. 2\.	System displays a reason field. 3\.	Housekeeping Staff enters the reason and selects Submit. 4\.	System validates the input and business conditions (GBR-051, GBR-012). 5\.	System records the reason, changes the task from In Progress to On Hold and closes the open work interval (GBR-051, GBR-138). 6\.	System recalculates the room readiness (Pending Cleaning unless Blocked) (GBR-043). 7\.	System saves the task and its event and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System sends an in-app notification to the Housekeeping Supervisor (UC-126) (GBR-010). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 1.1\_Room Equipment or Durable Item Problem*** A room device is broken or a durable item is missing. Housekeeping Staff continues with Report Room Issue (UC-156); cleaning may continue and be completed with the issue recorded. The flow ends. ***Step 1.2\_Missing Amenities*** The housekeeper's shift supplies are running out. Housekeeping Staff continues with Request Supply Refill (UC-153). Return to step 2 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Invalid Reason*** The reason has fewer than 10 characters. System displays MSG03 (GBR-012). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | A few times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-007, GBR-008, GBR-010, GBR-012, GBR-043, GBR-051, GBR-138 |  |  |

### **4.7 UC-034 Complete Cleaning Task** {#4.7-uc-034-complete-cleaning-task}

| UC ID and Name | UC-034 Complete Cleaning Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | N/A |
| Trigger | Housekeeping Staff has finished cleaning the room. |  |  |
| Description | Allows the housekeeper to confirm that cleaning is finished so the room goes to inspection; the reserved amenities are recorded as placed in the room. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The cleaning task is In Progress and assigned to User. |  |  |
| Postconditions | POST-01: The room waits for inspection; the housekeeper's time on the task is closed and the reserved supplies are consumed exactly once. |  |  |
| Normal Flow | ***Complete Cleaning Task*** 1\.	Housekeeping Staff opens the cleaning task and selects Complete. 2\.	System displays the room, the supplies to be placed and a completion note (optional). 3\.	Housekeeping Staff confirms. 4\.	System validates the input and business conditions (GBR-052, GBR-173, GBR-006, GBR-005). 5\.	System changes the task from In Progress to Pending Inspection, sets the actual end time and closes the work interval (GBR-052, GBR-138). 6\.	System converts the supply reservation into used supplies (GBR-173). 7\.	System recalculates the room readiness to Pending Inspection unless Blocked (GBR-043, GBR-044). 8\.	System saves the task, interval and supply usage and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System shows the task in the Housekeeping Supervisor's inspection queue and notifies its creator (GBR-010). 10\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | ***Step 5.1\_Room Has an Open Issue*** A room issue reported during the cleaning is not closed. System records the completion together with the open issue; the supervisor must review the issue before concluding the inspection (GBR-187). Return to step 6 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_No Supply Reservation*** The task has no reserved supplies. System displays MSG03; Housekeeping Supervisor may reconcile the task (UC-171). The flow ends. ***Step 4.2\_Repeated Submission*** The same completion was already processed. System shows the recorded result without consuming supplies again (MSG28, GBR-006). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day (about once per room that needs cleaning or inspection). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-043, GBR-044, GBR-052, GBR-138, GBR-173 |  |  |

### **4.8 UC-035 Receive Rework Task** {#4.8-uc-035-receive-rework-task}

| UC ID and Name | UC-035 Receive Rework Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | N/A |
| Trigger | Housekeeping Staff receives a rework task after a failed inspection. |  |  |
| Description | Allows the housekeeper to receive a rework task created after a failed inspection, see the defects to fix, accept it and start working. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** A rework task assigned to User exists in Pending Acceptance or Accepted. |  |  |
| Postconditions | **POST-01:** The rework is In Progress; the room stays Rework Required until the rework is submitted. |  |  |
| Normal Flow | ***Receive Rework Task*** 1\.	Housekeeping Staff opens the rework task from My Work or the notification. 2\.	System displays the room, the failed inspection, the defect note and the due time. 3\.	Housekeeping Staff selects Start when going to the room. 4\.	System validates the input and business conditions (GBR-053, GBR-136, GBR-137, GBR-005). 5\.	System records the acceptance, changes the rework task to In Progress and opens a work interval (GBR-138). 6\.	System saves the rework task and interval and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Shift Not Started or Busy*** User has no working shift or another open work interval. System displays MSG30 or MSG31. Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | A few times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-053, GBR-136, GBR-137, GBR-138 |  |  |

### **4.9 UC-036 Complete Cleaning Rework** {#4.9-uc-036-complete-cleaning-rework}

| UC ID and Name | UC-036 Complete Cleaning Rework |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | N/A |
| Trigger | Housekeeping Staff has fixed all defects of a rework task. |  |  |
| Description | Allows the housekeeper to submit the fixed defects so the room can be reinspected. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The rework task is In Progress and assigned to User. |  |  |
| Postconditions | **POST-01:** The room waits for reinspection. |  |  |
| Normal Flow | ***Complete Cleaning Rework*** 1\.	Housekeeping Staff opens the rework task and selects Complete. 2\.	System displays the defects and a remediation note. 3\.	Housekeeping Staff enters the remediation note and confirms. 4\.	System validates the input and business conditions (GBR-054, GBR-005). 5\.	System changes the rework task from In Progress to Pending Reinspection and closes the work interval; no amenities are consumed (GBR-138, GBR-173). 6\.	System recalculates the room readiness (GBR-044). 7\.	System saves the rework result and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System shows the room in the Housekeeping Supervisor's inspection queue and notifies the creator of the rework (UC-047) (GBR-010). 9\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Status*** The rework task is not In Progress or is not assigned to User. System displays MSG24 (GBR-054). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | A few times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-044, GBR-054, GBR-138, GBR-173 |  |  |

### **4.10 UC-037 Monitor Cleaning Tasks** {#4.10-uc-037-monitor-cleaning-tasks}

| UC ID and Name | UC-037 Monitor Cleaning Tasks |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | Housekeeping Supervisor needs to follow the progress of cleaning work. |  |  |
| Description | Allows the Housekeeping Supervisor to monitor cleaning and rework tasks (unassigned, in progress, on hold, waiting inspection, rework, overdue) and cancel tasks that are no longer needed. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The supervisor sees the current workload; cancelled tasks remain in history. |  |  |
| Normal Flow | ***Monitor Cleaning Tasks*** 1\.	User opens the Cleaning Monitor screen. 2\.	System displays the cleaning queue (rooms needing cleaning, assigned, in progress, on hold, waiting inspection, rework) with room, status, assignee, due time and overdue flag (GBR-055), sorted by due time (GBR-015). 3\.	User selects a queue, searches by room or changes the sort order. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	User selects a task to view its details, timeline and links to assign (UC-029) or reassign (UC-030). |  |  |
| Alternative Flows | ***Step 5.1\_Cancel Cleaning Task*** The task is no longer needed and Housekeeping Supervisor selects Cancel. System checks that the task is Pending Assignment or Assigned (GBR-048). System asks User to confirm the cancellation of the cleaning task (MSG33). Housekeeping Supervisor enters the reason and confirms (GBR-012). System changes the task to Cancelled, releases the reserved supplies and recalculates the room readiness (GBR-044, GBR-172). System saves the cancellation and records the audit log in the same transaction (GBR-007, GBR-008). System displays a success message (MSG08). The flow ends. |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. ***Step 5.2\_Cancellation Not Allowed*** The task has already started. System displays MSG24; Housekeeping Supervisor may reassign it instead (UC-030). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Continuously during each shift (many times per day). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-012, GBR-015, GBR-044, GBR-048, GBR-055 |  |  |

### **4.11 UC-038 View Room Turnover History** {#4.11-uc-038-view-room-turnover-history}

| UC ID and Name | UC-038 View Room Turnover History |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Operations Manager | Secondary Actors | N/A |
| Trigger | A user needs to review the cleaning and inspection cycles of a room. |  |  |
| Description | Allows users to view the cleaning history of rooms: housekeeper, times, inspection results and rework; Housekeeping Staff see their own history. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Room Turnover History*** 1\.	User opens Housekeeping History (or opens a room and selects Workflow). 2\.	System lists the cleaning tasks of the selected day with room, assignee, start/end times, status and inspection result (GBR-015). 3\.	User changes the date or period, searches by room or filters by status. 4\.	User selects a record. 5\.	System displays the timeline: cleaning task, inspections and findings, rework tasks, room issues and attachments (GBR-016). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 3.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-016 |  |  |

### **4.12 UC-171 Reconcile Cleaning Supplies** {#4.12-uc-171-reconcile-cleaning-supplies}

| UC ID and Name | UC-171 Reconcile Cleaning Supplies |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | A started cleaning task has no reserved supplies and cannot be completed. |  |  |
| Description | Allows the Housekeeping Supervisor on shift to reserve the assignee's real available supplies for a cleaning task that was started without a reservation. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The cleaning task has been started, is not finished and has no reserved or used supplies. |  |  |
| Postconditions | POST-01: The task has a supply reservation and can be completed (UC-034). |  |  |
| Normal Flow | ***Reconcile Cleaning Supplies*** 1\.	Housekeeping Supervisor opens the task and selects Reconcile Supplies. 2\.	System displays the assignee's available supplies and the required quantities. 3\.	Housekeeping Supervisor enters the reason and confirms. 4\.	System validates the input and business conditions (GBR-172, GBR-012, GBR-005, GBR-006). 5\.	System reserves the supplies and records the reconciliation; no stock is fabricated. 6\.	System saves the reservation and event and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Supplies Insufficient*** The assignee's supplies do not cover the room. System displays MSG38. The flow ends. ***Step 4.2\_Not Allowed*** The task is not in a reconcilable status or already has supplies. System displays MSG24. The flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Rarely. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-012, GBR-172 |  |  |

### **4.13 UC-172 Record Overdue Cleaning** {#4.13-uc-172-record-overdue-cleaning}

| UC ID and Name | UC-172 Record Overdue Cleaning |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | System | Secondary Actors | N/A |
| Trigger | A cleaning or rework assignment is past its due time. |  |  |
| Description | Records once per assignment that the time limit was exceeded, for review and reporting; the task itself is not changed. |  |  |
| Preconditions | PRE-01: The assignment is active and the current time is after its due time. |  |  |
| Postconditions | POST-01: The overdue event is visible in the task timeline. |  |  |
| Normal Flow | ***Record Overdue Cleaning*** 1\.	System scans active cleaning and rework assignments periodically and before every action on the task (GBR-185). 2\.	System records one overdue event for each assignment that exceeded its time limit. 3\.	System keeps the event with the employee and the assignment even if the task is reassigned. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | N/A |  |  |
| Priority | Low |  |  |
| Frequency of Use | Automatic. |  |  |
| Business Rules | GBR-008, GBR-055, GBR-185 |  |  |

## **5\. Room Quality Inspection (FE-05)** {#5.-room-quality-inspection-(fe-05)}

### **5.1 UC-039 Create Room Inspection Checklist** {#5.1-uc-039-create-room-inspection-checklist}

| UC ID and Name | UC-039 Create Room Inspection Checklist |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | A room type needs an inspection standard. |  |  |
| Description | Allows the Housekeeping Supervisor to create an inspection checklist (criteria, mandatory flags, pass conditions) and publish it for a room type. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The published checklist can be used for inspections of the selected room types. |  |  |
| Normal Flow | ***Create Room Inspection Checklist*** 1\.	Housekeeping Supervisor opens Inspection Checklists and selects Create. 2\.	System displays the form: name, applicable room types, and a criteria list (text, group, mandatory flag). 3\.	Housekeeping Supervisor enters the criteria and selects Save as Draft. 4\.	System validates the input and business conditions (GBR-056, GBR-003). 5\.	System saves the checklist as version 1 in Draft and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	Housekeeping Supervisor reviews it and selects Publish. 7\.	System changes the version from Draft to Published (GBR-056). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** The checklist has no criterion or a criterion has no text. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; when inspection standards change. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-007, GBR-008, GBR-056 |  |  |

### **5.2 UC-040 Update Room Inspection Checklist** {#5.2-uc-040-update-room-inspection-checklist}

| UC ID and Name | UC-040 Update Room Inspection Checklist |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | The inspection standard of a room type changes or is no longer used. |  |  |
| Description | Allows the Housekeeping Supervisor to change checklist criteria while keeping completed inspections unchanged. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The checklist exists. |  |  |
| Postconditions | **POST-01:** New inspections use the latest published version; history shows the version actually used. |  |  |
| Normal Flow | ***Update Room Inspection Checklist*** 1\.	Housekeeping Supervisor opens the checklist and selects Edit. 2\.	System displays the current version and whether it has been used by an inspection (GBR-057). 3\.	Housekeeping Supervisor changes criteria and selects Save. 4\.	System validates the input and business conditions (GBR-056, GBR-057, GBR-005). 5\.	System saves the changes into the Draft version, or creates a new Draft version if the current version is Published (GBR-057). 6\.	Housekeeping Supervisor selects Publish. 7\.	System publishes the new version and retires the previous one; inspections already assigned keep their version. 8\.	System saves the checklist versions and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Retire Checklist*** Housekeeping Supervisor selects Retire. System asks User to confirm the retirement of the checklist (MSG33). System changes the published version to Retired; it can no longer be used for new inspections. Return to step 8 of the normal flow. |  |  |
| Exceptions | N/A |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; when inspection standards change. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-056, GBR-057 |  |  |

### **5.3 UC-041 Assign Room Inspection** {#5.3-uc-041-assign-room-inspection}

| UC ID and Name | UC-041 Assign Room Inspection |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | A cleaned room or a submitted rework is waiting for inspection. |  |  |
| Description | Allows the Housekeeping Supervisor to pick a room from the inspection queue and take it for paper inspection. No separate inspection assignment is created; the inspector is the supervisor who records the result. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The room's cleaning task is Pending Inspection (or its rework task is Pending Reinspection for UC-047). |  |  |
| Postconditions | POST-01: The supervisor starts the physical inspection of the selected room (UC-042). |  |  |
| Normal Flow | ***Assign Room Inspection*** 1\.	Housekeeping Supervisor opens the inspection queue. 2\.	System displays the rooms waiting for inspection or reinspection with cleaner, completion time and open room issues (GBR-015). 3\.	Housekeeping Supervisor searches or sorts and selects a room. 4\.	System checks that User did not perform the cleaning or rework of this cycle (GBR-059). 5\.	System displays the cleaning cycle and opens the Paper Inspection form (UC-042). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Inspector Performed the Cleaning*** User cleaned or reworked the room in this cycle. System rejects the selection (MSG22, GBR-059). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day (about once per room that needs cleaning or inspection). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-058, GBR-059 |  |  |

### **5.4 UC-042 Perform Room Inspection** {#5.4-uc-042-perform-room-inspection}

| UC ID and Name | UC-042 Perform Room Inspection |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | The Housekeeping Supervisor is at the room with the paper checklist. |  |  |
| Description | Allows the Housekeeping Supervisor to inspect the room with the hotel's paper checklist and record the overall result (Pass or Fail) in HotelOps. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The cleaning task is Pending Inspection, or Rework Required with a submitted rework. |  |  |
| Postconditions | POST-01: The inspection result is recorded once and the cleaning cycle is completed (UC-044) or returned for rework (UC-045). |  |  |
| Normal Flow | ***Perform Room Inspection*** 1\.	Housekeeping Supervisor inspects the room using the paper checklist. 2\.	Housekeeping Supervisor opens the Paper Inspection form of the room. 3\.	System displays the room, the cleaning cycle, open findings and open room issues. 4\.	Housekeeping Supervisor selects Pass or Fail and enters a note (mandatory for Fail). 5\.	System validates the input and business conditions (GBR-187, GBR-059, GBR-005, GBR-006). 6\.	System records the inspection with inspector, result, note and time. 7\.	System continues with Approve Room Inspection (UC-044) or Reject Room Inspection (UC-045). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 5.1\_Open Room Issue*** A room issue reported for this cycle is not closed or cancelled. System asks User to review the issue first (MSG39, GBR-187). The flow ends. ***Step 5.2\_Note Missing*** The result is Fail and the note is empty. System displays MSG03 (GBR-187). Return to step 4 of the normal flow. ***Step 5.3\_Room Cycle Changed*** The room has started another cycle or is inactive. System displays MSG24. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day (about once per room that needs cleaning or inspection). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-059, GBR-187 |  |  |

### **5.5 UC-043 Record Inspection Defects** {#5.5-uc-043-record-inspection-defects}

| UC ID and Name | UC-043 Record Inspection Defects |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | The inspection result is Fail. |  |  |
| Description | Records the defect found during a paper inspection as a finding of the inspection; the finding is resolved when the reinspection passes. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The result selected in UC-042 is Fail. |  |  |
| Postconditions | POST-01: The finding is attached to the inspection and shown to the housekeeper who performs the rework. |  |  |
| Normal Flow | ***Record Inspection Defects*** 1\.	Housekeeping Supervisor enters the description of the defects in the Paper Inspection form. 2\.	System validates the input and business conditions (GBR-061, GBR-187). 3\.	System saves the description as an open finding of the inspection. 4\.	Housekeeping Supervisor optionally attaches photos to the inspection (GBR-016). 5\.	System saves the finding and records the audit log in the same transaction (GBR-007, GBR-008). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_Description Missing*** The description is empty or longer than 2,000 characters. System displays MSG03 (GBR-187). Return to step 1 of the normal flow. ***Step 4.1\_Invalid Attachment*** A photo violates the attachment policy. System displays MSG23. Return to step 4 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day (about once per room that needs cleaning or inspection). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-007, GBR-008, GBR-016, GBR-061, GBR-187 |  |  |

### **5.6 UC-044 Approve Room Inspection** {#5.6-uc-044-approve-room-inspection}

| UC ID and Name | UC-044 Approve Room Inspection |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | The paper inspection result is Pass. |  |  |
| Description | Concludes a passed inspection: the cleaning cycle is completed and the room becomes Ready when no other condition prevents it. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The result selected in UC-042 is Pass and User did not perform the cleaning or rework. |  |  |
| Postconditions | **POST-01:** The cleaning cycle is Completed; the room is Ready unless blocked. |  |  |
| Normal Flow | ***Approve Room Inspection*** 1\.	System sets the inspection to Passed with the inspector and time (GBR-062). 2\.	System resolves the open findings of the cycle, if any (GBR-065). 3\.	System changes the cleaning task (and the submitted rework) to Completed and closes the assignments (GBR-062). 4\.	System evaluates the room readiness; the room becomes Ready when no effective block or open work prevents it (GBR-183). 5\.	System saves the inspection, cleaning task, rework and room event and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System sends an in-app notification to the housekeepers of the cycle (GBR-010). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 4.1\_Room Still Blocked*** The room has an effective block. System keeps the room Blocked and displays MSG17. Return to step 5 of the normal flow. |  |  |
| Exceptions | ***Step 1.1\_Rework Not Submitted*** The cleaning task is Rework Required and no rework has been submitted after the last failure. System rejects the result (MSG24). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day (about once per room that needs cleaning or inspection). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-059, GBR-062, GBR-065, GBR-183, GBR-187 |  |  |

### **5.7 UC-045 Reject Room Inspection** {#5.7-uc-045-reject-room-inspection}

| UC ID and Name | UC-045 Reject Room Inspection |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | The paper inspection result is Fail. |  |  |
| Description | Concludes a failed inspection so that rework is required. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The result selected in UC-042 is Fail and the defect note is recorded (UC-043). |  |  |
| Postconditions | **POST-01:** The room is Rework Required; a rework task must be created. |  |  |
| Normal Flow | ***Reject Room Inspection*** 1\.	System sets the inspection to Failed with the inspector, note and time (GBR-063). 2\.	System changes the cleaning task to Rework Required (GBR-063). 3\.	System recalculates the room readiness to Rework Required unless Blocked (GBR-044). 4\.	System saves the inspection, finding and cleaning task and records the audit log in the same transaction (GBR-007, GBR-008). 5\.	System sends an in-app notification to the housekeepers of the cycle (UC-126) (GBR-010). 6\.	System offers Request Cleaning Rework (UC-046). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per day (about once per room that needs cleaning or inspection). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-044, GBR-063, GBR-187 |  |  |

### **5.8 UC-046 Request Cleaning Rework** {#5.8-uc-046-request-cleaning-rework}

| UC ID and Name | UC-046 Request Cleaning Rework |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | An inspection has been concluded as Failed. |  |  |
| Description | Allows the Housekeeping Supervisor to send the defects of a failed inspection back as a rework task to a housekeeper. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The inspection is Failed and has no open rework task. |  |  |
| Postconditions | **POST-01:** The rework task waits for the housekeeper's acceptance (UC-035). |  |  |
| Normal Flow | ***Request Cleaning Rework*** 1\.	Housekeeping Supervisor opens the failed cleaning cycle and selects Request Rework. 2\.	System displays the open findings, the eligible housekeepers on shift and the time limit (20, 25 or 30 minutes). 3\.	Housekeeping Supervisor selects the assignee and time limit and selects Save. 4\.	System validates the input and business conditions (GBR-064, GBR-046, GBR-185, GBR-186). 5\.	System creates the rework task linked to the cleaning task and assigns it with status Pending Acceptance. 6\.	System saves the rework task and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the assignee (UC-124) (GBR-010). 8\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Open Rework Exists*** The inspection already has an open rework task. System shows it (MSG03, GBR-064). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | A few times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-046, GBR-064, GBR-185, GBR-186 |  |  |

### **5.9 UC-047 Reinspect Room** {#5.9-uc-047-reinspect-room}

| UC ID and Name | UC-047 Reinspect Room |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | Housekeeping Staff has submitted a rework task. |  |  |
| Description | Allows the Housekeeping Supervisor to reinspect a room after rework using the paper checklist and conclude the cleaning cycle. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The rework task is Pending Reinspection and User did not perform the cleaning or rework. |  |  |
| Postconditions | **POST-01:** The cycle is Completed, or a new rework round is started. |  |  |
| Normal Flow | ***Reinspect Room*** 1\.	Housekeeping Supervisor opens the room in the inspection queue. 2\.	System displays the open findings, the remediation note and the previous inspections (GBR-065). 3\.	Housekeeping Supervisor selects Pass or Fail, enters a note (mandatory for Fail) and confirms. 4\.	System validates the input and business conditions (GBR-065, GBR-059, GBR-187, GBR-005). 5\.	The result is Pass: System resolves the findings and completes the reinspection, the rework task and the cleaning task (GBR-065). 6\.	System evaluates the room readiness (GBR-183). 7\.	System saves the reinspection, rework task, cleaning task and room event and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System sends an in-app notification to the housekeepers of the cycle (GBR-010). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 5.1\_Result Is Fail*** System records a new finding and a Failed inspection; the cleaning task stays Rework Required (GBR-065). System saves the result and records the audit log in the same transaction (GBR-007, GBR-008). System offers Request Cleaning Rework (UC-046); the flow ends. ***Step 6.1\_Room Still Blocked*** The room has an effective block. System keeps the room Blocked and displays MSG17. Return to step 7 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Note Missing*** The result is Fail and the note is empty. System displays MSG03. Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | A few times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-059, GBR-065, GBR-183, GBR-187 |  |  |

### **5.10 UC-048 View Room Inspection History** {#5.10-uc-048-view-room-inspection-history}

| UC ID and Name | UC-048 View Room Inspection History |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Operations Manager, Owner | Secondary Actors | N/A |
| Trigger | A user needs to review past inspections and their results. |  |  |
| Description | Allows users to look up inspection history: results, failed criteria, defects, inspectors, housekeepers and evidence. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Room Inspection History*** 1\.	User opens the inspection history (Housekeeping History or the Inspections list). 2\.	System displays inspections with room, date, inspector and result, newest first (GBR-015). 3\.	User filters by status or period or searches by keyword. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	User selects an inspection. 6\.	System displays the result, note, findings, related cleaning and rework tasks and attachments (GBR-016). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-016 |  |  |

## **6\. Incident & Maintenance Management (FE-06)** {#6.-incident-&-maintenance-management-(fe-06)}

### **6.1 UC-049 Report Incident** {#6.1-uc-049-report-incident}

| UC ID and Name | UC-049 Report Incident |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | A user detects a damage, malfunction or other operational problem in a room, area or asset. |  |  |
| Description | Allows the Housekeeping Supervisor to report an operational incident that is not a room equipment damage or a missing durable item (those use UC-156), with its location, description and evidence. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: The incident is Open and waits for triage by the Maintenance Supervisor. |  |  |
| Normal Flow | ***Report Incident*** 1\.	User opens Report Incident. 2\.	System displays the form: branch, area, asset (optional), title, description, priority, severity. 3\.	User enters the information and selects Save. 4\.	System validates the input and business conditions (GBR-066, GBR-003, GBR-014). 5\.	System searches open incidents at the same area/asset and shows them if any (GBR-067). 6\.	System creates the incident with status Open. 7\.	System saves the incident and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System sends an in-app notification to the Maintenance Supervisor of the branch (UC-126) (GBR-010). 9\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | ***Step 2.1\_Room Equipment or Durable Item*** The problem is a broken device or a missing durable item of a room. System asks User to use Report Room Issue (UC-156). The flow ends. ***Step 5.1\_Add to Existing Incident*** A similar open incident exists and User selects it. System displays MSG32 and continues with UC-051 for the selected incident. The flow ends without creating a new incident. |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** No area or asset is selected, or the asset is in another branch. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-007, GBR-008, GBR-010, GBR-014, GBR-066, GBR-067 |  |  |

### **6.2 UC-050 Classify Incident** {#6.2-uc-050-classify-incident}

| UC ID and Name | UC-050 Classify Incident |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | A new incident is waiting for classification. |  |  |
| Description | Allows the Maintenance Supervisor to classify an incident by technical category, severity and impact on room readiness. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The incident is not Closed or Cancelled. |  |  |
| Postconditions | **POST-01:** The incident is classified and ready for triage. |  |  |
| Normal Flow | ***Classify Incident*** 1\.	Maintenance Supervisor opens the incident and selects Classify. 2\.	System displays category (reference data), severity (Low, Normal, High, Critical) and the 'affects room readiness' flag. 3\.	Maintenance Supervisor selects the values and selects Save. 4\.	System validates the input and business conditions (GBR-068, GBR-004, GBR-005). 5\.	System saves the classification and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 5.1\_Critical Severity*** Severity is Critical. System creates Critical incident alerts for the Maintenance Supervisor and Operations Manager that require acknowledgment (UC-126, GBR-068, GBR-159). Return to step 6 of the normal flow. ***Step 5.2\_Affects Room Readiness*** The flag is set and the incident has a room. System suggests blocking the room (UC-056). Return to step 6 of the normal flow. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-005, GBR-007, GBR-008, GBR-068, GBR-159 |  |  |

### **6.3 UC-051 Attach Incident Evidence** {#6.3-uc-051-attach-incident-evidence}

| UC ID and Name | UC-051 Attach Incident Evidence |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Reception | Secondary Actors | N/A |
| Trigger | A user has additional evidence (photos or documents) about an incident. |  |  |
| Description | Allows users involved in an incident to add photos, documents or notes that clarify it. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The incident is not Closed or Cancelled. PRE-03: User is the creator or the current assignee of the record. |  |  |
| Postconditions | **POST-01:** The evidence is visible to everyone who can view the incident. |  |  |
| Normal Flow | ***Attach Incident Evidence*** 1\.	User opens the incident and selects Add Evidence. 2\.	System displays fields for a note and files. 3\.	User enters a note and/or selects files and selects Save. 4\.	System validates the input and business conditions (GBR-016, GBR-003). 5\.	System saves the evidence linked to the incident with author and time and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Incident Closed*** The incident is Closed or Cancelled. System displays MSG24; evidence can only be viewed. The flow ends. ***Step 4.2\_Invalid File*** A file violates the attachment policy. System displays MSG23. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-007, GBR-008, GBR-016 |  |  |

### **6.4 UC-052 Triage Incident** {#6.4-uc-052-triage-incident}

| UC ID and Name | UC-052 Triage Incident |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | A classified incident is waiting for triage. |  |  |
| Description | Allows the Maintenance Supervisor to triage a new incident: set priority, response and resolution deadlines and the initial action plan, or cancel it as duplicate/invalid. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The incident is Pending Triage and has category and severity (UC-050). |  |  |
| Postconditions | **POST-01:** The incident has a priority and SLA deadlines and waits for assignment. |  |  |
| Normal Flow | ***Triage Incident*** 1\.	Maintenance Supervisor opens the incident and selects Triage. 2\.	System displays priority options and calculates default response and resolution deadlines from the detected time and the SLA targets of each priority (GBR-069). 3\.	Maintenance Supervisor selects the priority, reviews the deadlines and enters the initial action plan, then selects Save. 4\.	System validates the input and business conditions (GBR-069, GBR-014, GBR-005). 5\.	System changes the incident from Pending Triage to Pending Assignment. 6\.	System saves the triage and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System opens Assign Maintenance Work (UC-053). |  |  |
| Alternative Flows | ***Step 3.1\_Deadline Changed*** Maintenance Supervisor changes a default deadline. System requires a reason and stores the default and chosen deadline (GBR-069, GBR-012). Return to step 4 of the normal flow. ***Step 3.2\_Duplicate or Invalid Incident*** Maintenance Supervisor selects Cancel as Duplicate/Invalid. System requires the original incident (for Duplicate) and a reason (GBR-070). System asks User to confirm the cancellation of the incident (MSG33). System changes the incident to Cancelled and removes its effective blocks, recalculating room status (GBR-075, GBR-043). System saves the cancellation and records the audit log in the same transaction (GBR-007, GBR-008). System sends an in-app notification to the reporter (GBR-010). The flow ends. |  |  |
| Exceptions | ***Step 4.1\_Not Classified*** Category or severity is missing. System displays MSG03 and opens UC-050. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-012, GBR-014, GBR-043, GBR-069, GBR-070, GBR-075 |  |  |

### **6.5 UC-053 Assign Maintenance Work** {#6.5-uc-053-assign-maintenance-work}

| UC ID and Name | UC-053 Assign Maintenance Work |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | A triaged incident needs a technician. |  |  |
| Description | Allows the Maintenance Supervisor to assign (or reassign) a technician and the expected completion time. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The incident is Pending Assignment or Assigned. |  |  |
| Postconditions | **POST-01:** The incident is Assigned and appears in the technician's work list. |  |  |
| Normal Flow | ***Assign Maintenance Work*** 1\.	Maintenance Supervisor opens the incident and selects Assign. 2\.	System lists eligible technicians in the branch with their open incidents and occurrences (GBR-071). 3\.	Maintenance Supervisor selects the technician (themself only if another active Maintenance Supervisor of the branch can verify), instructions and planned end time, then selects Assign. 4\.	System validates the input and business conditions (GBR-071, GBR-014, GBR-005). 5\.	System sets the assignee and changes the incident to Assigned. 6\.	System saves the assignment with previous and new assignee and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the technician (and the previous assignee when reassigning) (UC-124) (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** The selected user is inactive or not Maintenance Supervisor of the branch. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-014, GBR-071 |  |  |

### **6.6 UC-054 Accept and Start Maintenance** {#6.6-uc-054-accept-and-start-maintenance}

| UC ID and Name | UC-054 Accept and Start Maintenance |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | A room equipment damage has been verified and routed to maintenance. |  |  |
| Description | Allows the Maintenance Supervisor to accept an approved equipment damage, which creates the repair work, and start supervising the (external) repair. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The room issue is approved and routed to maintenance (UC-157) and User is on shift. |  |  |
| Postconditions | POST-01: The repair work is In Progress and assigned to the Maintenance Supervisor; the room remains blocked. |  |  |
| Normal Flow | ***Accept and Start Maintenance*** 1\.	Maintenance Supervisor opens the Maintenance Inbox. 2\.	System displays the room issues waiting for repair with room, asset, quantity and impact. 3\.	Maintenance Supervisor selects an issue and selects Accept Repair. 4\.	System validates the input and business conditions (GBR-180, GBR-176, GBR-005). 5\.	System creates one repair work linked to the issue, assigns it to User, starts it and opens a work interval (GBR-138, GBR-180). 6\.	System saves the repair work and issue event and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Restart After Failed Reinspection*** The repair was returned by a failed reinspection. Maintenance Supervisor selects Start Repair; System changes the repair from Pending to In Progress. Return to step 6 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Already Accepted*** Another Maintenance Supervisor handles the issue or an open repair exists. System displays MSG24 (GBR-176). The flow ends. ***Step 4.2\_Not On Shift*** User has no working shift in the branch. System displays MSG30. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-138, GBR-176, GBR-180 |  |  |

### **6.7 UC-055 Update Maintenance Progress** {#6.7-uc-055-update-maintenance-progress}

| UC ID and Name | UC-055 Update Maintenance Progress |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | The Maintenance Supervisor needs to note the course of an external repair or pause it. |  |  |
| Description | Allows the Maintenance Supervisor to follow a repair: view its timeline, attach evidence and pause or resume the repair work. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The repair is In Progress or On Hold and assigned to User. |  |  |
| Postconditions | POST-01: The repair timeline is updated; the repair is completed only in UC-058. |  |  |
| Normal Flow | ***Update Maintenance Progress*** 1\.	Maintenance Supervisor opens the repair work. 2\.	System displays the issue, room, asset, evidence, events and status. 3\.	Maintenance Supervisor attaches evidence (UC-051) or pauses/resumes the work with a reason where permitted. 4\.	System validates the input and business conditions (GBR-073, GBR-016, GBR-005). 5\.	System saves the change and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Status*** The repair belongs to a room issue and must follow the room issue workflow, or its status does not allow the action. System displays MSG24. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-016, GBR-073 |  |  |

### **6.8 UC-056 Block Room Due to Incident** {#6.8-uc-056-block-room-due-to-incident}

| UC ID and Name | UC-056 Block Room Due to Incident |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | System |
| Trigger | A room issue is reported, or the Operations Manager must take a room out of use. |  |  |
| Description | Keeps a room from becoming Ready while a problem exists. Every reported room issue blocks the room automatically; the Operations Manager may also block a room manually (UC-148). |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: The room is Blocked until all its effective blocks are released. |  |  |
| Normal Flow | ***Block Room Due to Incident*** 1\.	Reporter submits a room issue (UC-156), or Operations Manager blocks a room with a reason (UC-148). 2\.	System creates an effective block linked to the issue or the manual reason (GBR-075). 3\.	System recalculates the room readiness to Blocked (GBR-044). 4\.	System saves the block and room event and records the audit log in the same transaction (GBR-007, GBR-008). 5\.	System sends an in-app notification to the Housekeeping Supervisor when the block comes from a room issue (UC-126) (GBR-010). |  |  |
| Alternative Flows | ***Step 2.1\_Release Block*** The issue passes reinspection (UC-159), or Operations Manager unblocks a manually blocked room (UC-148). System releases the block and evaluates the room readiness; other blocks stay effective (GBR-075, GBR-183). The flow ends. |  |  |
| Exceptions | ***Step 1.1\_Room Inactive*** The room is inactive. System displays MSG24. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Occasionally; a few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-012, GBR-044, GBR-075, GBR-169, GBR-183 |  |  |

### **6.9 UC-057 Escalate Critical Incident** {#6.9-uc-057-escalate-critical-incident}

| UC ID and Name | UC-057 Escalate Critical Incident |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | An incident is critical, at risk of missing its deadline or overdue. |  |  |
| Description | Allows the Maintenance Supervisor to escalate a critical, at-risk or overdue incident to the Operations Manager for extra resources or decisions. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The incident is not Closed or Cancelled. |  |  |
| Postconditions | **POST-01:** The Operations Manager is informed; the escalation closes automatically when the incident is closed or cancelled. |  |  |
| Normal Flow | ***Escalate Critical Incident*** 1\.	Maintenance Supervisor opens the incident and selects Escalate. 2\.	System shows the severity, deadlines and time used against the at-risk threshold (GBR-076). 3\.	Maintenance Supervisor enters the escalation reason and requested support and selects Escalate. 4\.	System validates the input and business conditions (GBR-076, GBR-012). 5\.	System creates an Open escalation linked to the incident. 6\.	System saves the escalation and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the Operations Manager; the alert requires acknowledgment (UC-126, UC-130) (GBR-010). 8\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Not Eligible or Already Escalated*** The incident is not critical/at-risk/overdue, or an Open escalation exists. System displays MSG03 (GBR-076). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally; a few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-012, GBR-076 |  |  |

### **6.10 UC-058 Resolve Maintenance Incident** {#6.10-uc-058-resolve-maintenance-incident}

| UC ID and Name | UC-058 Resolve Maintenance Incident |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | The external repair has been finished. |  |  |
| Description | Allows the Maintenance Supervisor to report that the repair of a room issue is completed so that it can be reinspected. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The repair is In Progress and assigned to User. |  |  |
| Postconditions | POST-01: The room issue is Resolved and waits for reinspection by the Housekeeping Supervisor; the room stays blocked. |  |  |
| Normal Flow | ***Resolve Maintenance Incident*** 1\.	Maintenance Supervisor opens the repair and selects Report Completion. 2\.	System displays a result note field and the evidence. 3\.	Maintenance Supervisor enters the result note and confirms. 4\.	System validates the input and business conditions (GBR-077, GBR-180, GBR-012, GBR-005). 5\.	System changes the repair to Completed, closes the work interval and changes the room issue to Resolved (GBR-138). 6\.	System saves the result and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the Housekeeping Supervisor of the branch (GBR-010). 8\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Repair Not Started*** The repair is not In Progress or is handled by another user. System displays MSG24. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-012, GBR-077, GBR-138, GBR-180 |  |  |

### **6.11 UC-059 Verify and Close Incident** {#6.11-uc-059-verify-and-close-incident}

| UC ID and Name | UC-059 Verify and Close Incident |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | A remedied room issue is waiting for reinspection. |  |  |
| Description | Allows the Housekeeping Supervisor to verify the remedy of a room issue and close it, or return it. The detailed flow is specified in UC-159. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The room issue is Resolved (waiting for reinspection) and User did not perform the repair. |  |  |
| Postconditions | POST-01: The issue is Closed and its block is released, or it is returned to repair or material supply. |  |  |
| Normal Flow | ***Verify and Close Incident*** 1\.	Housekeeping Supervisor opens the room issue. 2\.	System displays the report, the repair result or material deliveries and the evidence. 3\.	Housekeeping Supervisor inspects the room and selects Pass. 4\.	System validates the input and business conditions (GBR-078, GBR-013, GBR-182, GBR-005). 5\.	System closes the repair work (for damage) and the issue, recording the verifier (GBR-078). 6\.	System releases the block of this issue and evaluates the room readiness (GBR-075, GBR-183). 7\.	System saves the closure, block and room event and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System sends an in-app notification to the reporter and the handlers (GBR-010). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Return for More Work*** The remedy is not acceptable. Housekeeping Supervisor selects Fail and enters the note (GBR-187). System returns the damage to the Maintenance Supervisor, or the missing item to the Housekeeping Supervisor for a new material request; the block stays effective (GBR-182). System saves the return and records the audit log in the same transaction (GBR-007, GBR-008). System displays MSG20; the flow ends. |  |  |
| Exceptions | ***Step 4.1\_Verifier Did the Work*** User performed the repair. System displays MSG22 (GBR-013). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-013, GBR-075, GBR-078, GBR-182, GBR-183 |  |  |

### **6.12 UC-060 Reopen Incident** {#6.12-uc-060-reopen-incident}

| UC ID and Name | UC-060 Reopen Incident |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | The problem of a closed incident occurs again. |  |  |
| Description | Allows the Maintenance Supervisor to reopen a closed incident when the problem returns, keeping the previous handling history. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The incident is Closed. |  |  |
| Postconditions | **POST-01:** The incident goes through triage, assignment and verification again. |  |  |
| Normal Flow | ***Reopen Incident*** 1\.	Maintenance Supervisor opens the incident and selects Reopen. 2\.	System displays the closure details and reopen window (GBR-079). 3\.	Maintenance Supervisor enters the reason and evidence of recurrence and selects Reopen. 4\.	System validates the input and business conditions (GBR-079, GBR-012, GBR-016). 5\.	System starts a new processing cycle: the incident changes from Closed to Pending Triage; previous cycle data is kept. 6\.	System saves the reopening and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the previous technician (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Reopen Window Expired*** The incident was closed more than SYS-PAR-19 days ago. System displays MSG03 and suggests reporting a new incident (UC-049). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; only when a closed problem occurs again. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-012, GBR-016, GBR-079 |  |  |

### **6.13 UC-061 Create Preventive Maintenance Schedule** {#6.13-uc-061-create-preventive-maintenance-schedule}

| UC ID and Name | UC-061 Create Preventive Maintenance Schedule |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | An asset, room or area needs periodic maintenance, or its maintenance plan changes. |  |  |
| Description | Allows the Maintenance Supervisor to create a preventive maintenance schedule for an asset, room or area, and to edit or deactivate it later. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The system generates occurrences automatically before each due date (GBR-083). |  |  |
| Normal Flow | ***Create Preventive Maintenance Schedule*** 1\.	Maintenance Supervisor opens Preventive Maintenance and selects Create Schedule. 2\.	System displays the form: target (asset/room/area), title, work description and check items, interval (number \+ days/weeks/months), first due date, default assignee. 3\.	Maintenance Supervisor enters the information and selects Save. 4\.	System validates the input and business conditions (GBR-081, GBR-003, GBR-004, GBR-014). 5\.	System saves the schedule as Active with next due date \= first due date and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 1.1\_Edit Schedule*** Maintenance Supervisor opens an Active schedule and selects Edit. System displays the schedule with the current row version. Maintenance Supervisor changes description, check items, interval or default assignee and selects Save. System validates the input and business conditions (GBR-081, GBR-082, GBR-005). System applies the change to future occurrences only; return to Step 5\. ***Step 1.2\_Deactivate Schedule*** Maintenance Supervisor selects Deactivate. System asks User to confirm the deactivation of the schedule (MSG33). Maintenance Supervisor enters the reason (GBR-012). System changes the schedule to Inactive; occurrences already generated remain (GBR-082). Return to step 5 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Duplicate Schedule*** The target already has an Active schedule with the same title. System displays MSG35. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally; when maintenance plans change (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-005, GBR-007, GBR-008, GBR-012, GBR-014, GBR-081, GBR-082, GBR-083 |  |  |

### **6.14 UC-062 Execute Scheduled Maintenance** {#6.14-uc-062-execute-scheduled-maintenance}

| UC ID and Name | UC-062 Execute Scheduled Maintenance |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | A preventive maintenance occurrence is due or assigned. |  |  |
| Description | Allows the technician to carry out a generated preventive maintenance occurrence, record the check results and complete it. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** A maintenance occurrence is Assigned to User (generated by the system, GBR-083). |  |  |
| Postconditions | **POST-01:** The occurrence is Completed and the next one is planned. |  |  |
| Normal Flow | ***Execute Scheduled Maintenance*** 1\.	Technician opens the occurrence from My Work. 2\.	System displays the target, check items, due date and history of the previous occurrence. 3\.	Technician selects Start. 4\.	System validates the input and business conditions (GBR-084, GBR-136, GBR-137). 5\.	System changes the occurrence from Assigned to In Progress and opens a work interval (GBR-138). 6\.	Technician records a result for every check item, notes and photos, and selects Complete. 7\.	System validates the input and business conditions (GBR-084, GBR-016, GBR-005). 8\.	System changes the occurrence to Completed, closes the work interval and sets the schedule's next due date from the scheduled due date (GBR-083). 9\.	System saves the occurrence, interval and schedule and records the audit log in the same transaction (GBR-007, GBR-008). 10\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 1.1\_Assign or Cancel Occurrence*** Maintenance Supervisor opens a Pending Assignment or Assigned occurrence. Maintenance Supervisor selects a technician, or selects Cancel with a reason (GBR-012). System sets it Assigned (notifying the technician) or Cancelled. The flow ends. ***Step 6.1\_Problem Found*** A check item fails. Technician selects Report Incident; System opens UC-049 prefilled with the target and links the incident to the occurrence (GBR-084). Return to step 6 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Workday Not Started or Busy*** User has no Working workday or another open interval. System displays MSG30 or MSG31. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Several times per week, as preventive maintenance occurrences fall due. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-012, GBR-016, GBR-083, GBR-084, GBR-136, GBR-137, GBR-138 |  |  |

### **6.15 UC-063 Manage Work Categories** {#6.15-uc-063-manage-work-categories}

| UC ID and Name | UC-063 Manage Work Categories |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | The categories used to classify work need to be added or changed. |  |  |
| Description | Allows the Administrator to manage task categories used by operational tasks and work statistics (e.g. cleaning support, maintenance, inventory, front-office support). |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Active categories can be selected for new tasks. |  |  |
| Normal Flow | ***Manage Work Categories*** 1\.	Administrator opens Work Categories. 2\.	System lists categories with code, name, status and usage count. 3\.	Administrator creates or edits a category (code, name, description) and selects Save. 4\.	System validates the input and business conditions (GBR-085, GBR-003, GBR-005). 5\.	System saves the category and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Deactivate Category*** Administrator selects Deactivate. System asks User to confirm the deactivation of the category (MSG33). System sets the category Inactive; existing tasks keep it (GBR-085, GBR-009). Return to step 5 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Duplicate Code*** The code exists. System displays MSG35. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-009, GBR-085 |  |  |

### **6.16 UC-064 Manage Operational Reference Data** {#6.16-uc-064-manage-operational-reference-data}

| UC ID and Name | UC-064 Manage Operational Reference Data |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | Operational reference values need to be added or changed. |  |  |
| Description | Allows the Administrator to manage shared reference data used by operations (units of measurement, item categories, asset types). Priority and severity levels are fixed and cannot be changed in the application. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: Active values can be selected for new records; fixed levels are unchanged. |  |  |
| Normal Flow | ***Manage Operational Reference Data*** 1\.	Administrator opens Reference Data and selects a group. 2\.	System lists the values of the group with code, label, order and status. 3\.	Administrator creates or edits a value and selects Save. 4\.	System validates the input and business conditions (GBR-085, GBR-003, GBR-005). 5\.	System saves the value and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Deactivate Value*** Administrator selects Deactivate. System asks User to confirm the deactivation of the value (MSG33). System sets it Inactive; history keeps its meaning (GBR-085). Return to step 5 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Fixed Level*** Administrator tries to add or change a priority or severity level. System rejects the change (MSG03, GBR-194). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-085, GBR-194 |  |  |

### **6.17 UC-143 View Incidents List** {#6.17-uc-143-view-incidents-list}

| UC ID and Name | UC-143 View Incidents List |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner, Housekeeping Supervisor, Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | A user needs to find incidents to follow up or act on. |  |  |
| Description | Allows users to search, look up and filter incident reports by department, location, severity, status or time period. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Incidents List*** 1\.	User opens the Incident List (Room Issues for room damage and missing items). 2\.	System displays the incidents visible to the user (GBR-165) with title, room/area/asset, status and stage, newest first (GBR-015). 3\.	User filters by status or searches by keyword. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	User selects an incident. 6\.	System displays the incident details with evidence, handlers and processing history. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Continuously during each shift (many times per day). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-080, GBR-165 |  |  |

### **6.18 UC-144 View Maintenance List** {#6.18-uc-144-view-maintenance-list}

| UC ID and Name | UC-144 View Maintenance List |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Maintenance Supervisor, Operations Manager, Owner | Secondary Actors | N/A |
| Trigger | A user needs to find maintenance work to follow up or act on. |  |  |
| Description | Allows users to search, look up and filter maintenance work arising from incidents or preventive maintenance schedules by assignee, status, due date or time period. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Maintenance List*** 1\.	User opens the Maintenance Inbox. 2\.	System displays the repairs and room issues visible to the user (GBR-165) with room, asset, status and due time, grouped by queue (waiting, in progress, waiting reinspection, completed) (GBR-015). 3\.	User selects a queue or searches by keyword. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	User selects a work item. 6\.	System displays the work details and the actions allowed for the user (UC-054, UC-055, UC-058). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Continuously during each shift (many times per day). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-165 |  |  |

### **6.19 UC-156 Report Room Issue** {#6.19-uc-156-report-room-issue}

| UC ID and Name | UC-156 Report Room Issue |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Housekeeping Supervisor, Reception | Secondary Actors | N/A |
| Trigger | A broken device or a missing durable item is found in a room. |  |  |
| Description | Allows a user to report a room issue on an object that belongs to the room. The room is blocked until the issue passes reinspection; the cleaning result itself is not changed. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: Housekeeping Staff has the current cleaning/rework of the room; Housekeeping Supervisor reports within the room's housekeeping work; Reception is on shift (GBR-178). |  |  |
| Postconditions | POST-01: The issue is Open in the Housekeeping Supervisor's queue and the room is Blocked. |  |  |
| Normal Flow | ***Report Room Issue*** 1\.	User opens the room (or cleaning task) and selects Report Issue. 2\.	System displays the issue types (Broken, Missing), the room objects of the selected type and the impact levels (GBR-178). 3\.	User selects the type, object, quantity and impact, enters a note (optional) and selects Submit. 4\.	System validates the input and business conditions (GBR-178, GBR-005, GBR-006). 5\.	System creates the issue and an effective room block linked to it (GBR-075). 6\.	System recalculates the room readiness to Blocked (GBR-044). 7\.	System saves the issue, block and room event and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System sends an in-app notification to the Housekeeping Supervisors of the branch (UC-126) (GBR-010). 9\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Object Not in Room*** The object is not assigned to the room or is not classified in the required supply group. System displays MSG03 (GBR-178). Return to step 3 of the normal flow. ***Step 4.2\_Type Not Allowed*** Reception selects a missing item. System displays MSG02 (GBR-178). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-044, GBR-075, GBR-178 |  |  |

### **6.20 UC-157 Verify Room Issue** {#6.20-uc-157-verify-room-issue}

| UC ID and Name | UC-157 Verify Room Issue |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | A room issue has been reported. |  |  |
| Description | Allows the Housekeeping Supervisor on shift to confirm a room issue, which routes a damage to the Maintenance Supervisor or keeps a missing item for a material request, or to reject it. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The issue is waiting for the Housekeeping Supervisor; when it is linked to a cleaning, the cleaning has been submitted and User did not perform it (GBR-179). |  |  |
| Postconditions | POST-01: The issue is In Progress in the next queue, or Cancelled. |  |  |
| Normal Flow | ***Verify Room Issue*** 1\.	Housekeeping Supervisor opens the issue. 2\.	System displays the report, object, quantity, impact and cleaning cycle. 3\.	Housekeeping Supervisor selects Approve and enters a note. 4\.	System validates the input and business conditions (GBR-179, GBR-012, GBR-176, GBR-005). 5\.	System changes the issue to In Progress and routes a damage to the Maintenance Supervisor (UC-054); a missing item stays with the Housekeeping Supervisor for UC-158. 6\.	System saves the decision and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the next handlers (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Reject*** The report is wrong; Housekeeping Supervisor selects Reject and enters the reason (GBR-012). System changes the issue to Cancelled, releases its block and evaluates the room readiness (GBR-183). The flow ends. |  |  |
| Exceptions | ***Step 4.1\_Cleaning Not Submitted*** The linked cleaning has not been submitted for inspection. System displays MSG24 (GBR-179). The flow ends. ***Step 4.2\_Verifier Did the Cleaning*** User performed the cleaning of this cycle. System displays MSG22. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-012, GBR-176, GBR-179, GBR-183 |  |  |

### **6.21 UC-158 Supply Material for Room Issue** {#6.21-uc-158-supply-material-for-room-issue}

| UC ID and Name | UC-158 Supply Material for Room Issue |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Storekeeper | Secondary Actors | N/A |
| Trigger | A missing durable item has been confirmed. |  |  |
| Description | Allows the Housekeeping Supervisor to request the missing item from the warehouse for the room and the Storekeeper to issue it and report the remedy. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The issue is a confirmed missing item, or its reinspection failed (GBR-181). |  |  |
| Postconditions | POST-01: The item is issued to the room (not to the housekeeper's supplies) and the issue waits for reinspection. |  |  |
| Normal Flow | ***Supply Material for Room Issue*** 1\.	Housekeeping Supervisor opens the issue and selects Request Material. 2\.	System displays the item, unit and branch warehouse. 3\.	Housekeeping Supervisor enters the quantity still missing and confirms. 4\.	System validates the input and business conditions (GBR-181, GBR-095, GBR-005). 5\.	System creates an approved material request for the room and routes the issue to the Storekeeper. 6\.	Storekeeper issues the request (UC-081). 7\.	When the request is fully issued, System reports the remedy automatically, changes the issue to Resolved and routes it to the Housekeeping Supervisor for reinspection (UC-159) (GBR-181). 8\.	System saves every step and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 6.1\_Partially Issued*** The request is only partially issued. System keeps the issue with the Storekeeper until the remainder is issued (GBR-181). Return to step 5 of the normal flow. ***Step 4.1\_Item Mismatch*** The item differs from the reported object. System displays MSG03. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Daily. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-012, GBR-095, GBR-101, GBR-176, GBR-181 |  |  |

### **6.22 UC-159 Reinspect Room Issue** {#6.22-uc-159-reinspect-room-issue}

| UC ID and Name | UC-159 Reinspect Room Issue |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | The remedy of a room issue has been reported. |  |  |
| Description | Allows the Housekeeping Supervisor to inspect the room after the remedy; a pass closes the issue and releases its block, a fail returns it with history kept. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The issue is waiting for reinspection and User did not perform the repair (GBR-182). |  |  |
| Postconditions | POST-01: The issue is Closed and the readiness is evaluated, or it is returned to the responsible role. |  |  |
| Normal Flow | ***Reinspect Room Issue*** 1\.	Housekeeping Supervisor opens the issue. 2\.	System displays the report, repair result or deliveries and evidence. 3\.	Housekeeping Supervisor selects Pass and confirms. 4\.	System validates the input and business conditions (GBR-182, GBR-013, GBR-005). 5\.	System closes the issue (and the repair) and releases only its own block; a block of impact Safety stays until the Operations Manager unblocks the room (GBR-182). 6\.	When the linked cleaning is waiting for inspection, System concludes its inspection with the same pass (GBR-182). 7\.	System evaluates the room readiness; other blocks or open work keep the room not ready (GBR-183). 8\.	System saves the closure, block and room event and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System sends an in-app notification to the reporter and the handlers (GBR-010). 10\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Fail*** Housekeeping Supervisor selects Fail and enters the note (GBR-187). Damage: System returns the repair to the Maintenance Supervisor, keeping the previous result in history. Missing item: System returns the issue for a new material request with an explicit quantity (GBR-181). System displays MSG20; the flow ends. |  |  |
| Exceptions | ***Step 4.1\_Verifier Did the Repair*** User performed the repair. System displays MSG22 (GBR-013). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-013, GBR-181, GBR-182, GBR-183, GBR-187 |  |  |

### **6.23 UC-162 Configure Room Issue Types** {#6.23-uc-162-configure-room-issue-types}

| UC ID and Name | UC-162 Configure Room Issue Types |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | The wording or impact levels of room issues must change. |  |  |
| Description | Allows the Operations Manager to configure the Broken and Missing room issue types of the branch (name, description, impact levels, status). |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: New room issues use the updated configuration. |  |  |
| Normal Flow | ***Configure Room Issue Types*** 1\.	Operations Manager opens Configuration and selects Room Issue Types. 2\.	System displays the two types with their impact levels. 3\.	Operations Manager edits a type and selects Save. 4\.	System validates the input and business conditions (GBR-178, GBR-003, GBR-005). 5\.	System saves the type and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Rarely. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-178 |  |  |

## **7\. Asset & Equipment Management (FE-07)** {#7.-asset-&-equipment-management-(fe-07)}

### **7.1 UC-065 Register Asset/Equipment** {#7.1-uc-065-register-asset/equipment}

| UC ID and Name | UC-065 Register Asset/Equipment |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | A new asset or piece of equipment is put into use. |  |  |
| Description | Allows the Operations Manager to register an asset or equipment item with its identification and managing branch. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The asset is registered; it is counted at a location after UC-067. |  |  |
| Normal Flow | ***Register Asset/Equipment*** 1\.	Operations Manager opens Assets and selects Register. 2\.	System displays the form: branch, asset code, name, asset type, serial number, purchase date, warranty end, responsible department, room or area. 3\.	Operations Manager enters the information and selects Save. 4\.	System validates the input and business conditions (GBR-086, GBR-003, GBR-004). 5\.	System saves the asset as Active with its condition and first location and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Duplicate Code*** The asset code exists. System displays MSG35. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-007, GBR-008, GBR-016, GBR-086 |  |  |

### **7.2 UC-066 Update Asset Information** {#7.2-uc-066-update-asset-information}

| UC ID and Name | UC-066 Update Asset Information |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | The information of an asset changes. |  |  |
| Description | Allows the Operations Manager to edit an asset's identification and description. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The asset is Active. |  |  |
| Postconditions | **POST-01:** Asset information is updated; location changes use UC-068 and custody changes use UC-069. |  |  |
| Normal Flow | ***Update Asset Information*** 1\.	Operations Manager opens the asset and selects Edit. 2\.	System displays its details with the current row version; location, custodian and condition are read-only (GBR-087). 3\.	Operations Manager edits the fields and selects Save. 4\.	System validates the input and business conditions (GBR-086, GBR-003, GBR-005). 5\.	System saves the asset and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-086, GBR-087 |  |  |

### **7.3 UC-067 Assign Asset to Location** {#7.3-uc-067-assign-asset-to-location}

| UC ID and Name | UC-067 Assign Asset to Location |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | A registered asset is placed at a location. |  |  |
| Description | Allows the Operations Manager to place a newly registered asset at its first location. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The asset is Active and has no current room or area. |  |  |
| Postconditions | **POST-01:** The asset is counted at its location. |  |  |
| Normal Flow | ***Assign Asset to Location*** 1\.	Operations Manager opens the asset and selects Assign Location. 2\.	System displays rooms and areas of the asset's branch. 3\.	Operations Manager selects the room or area and the effective date and selects Save. 4\.	System validates the input and business conditions (GBR-086, GBR-004, GBR-005). 5\.	System sets the current location and creates the first movement record (GBR-087). 6\.	System saves the location and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** The location is inactive or in another branch. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-005, GBR-007, GBR-008, GBR-086, GBR-087 |  |  |

### **7.4 UC-068 Transfer Asset Location** {#7.4-uc-068-transfer-asset-location}

| UC ID and Name | UC-068 Transfer Asset Location |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | An asset is moved to another location. |  |  |
| Description | Allows the Operations Manager to move an asset between rooms and areas of the same branch with a movement record. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The asset is Active and has a current location. |  |  |
| Postconditions | **POST-01:** The asset appears at its new location; movements are listed in its profile. |  |  |
| Normal Flow | ***Transfer Asset Location*** 1\.	Operations Manager opens the asset and selects Transfer Location. 2\.	System displays the current location and the rooms/areas of the branch. 3\.	Operations Manager selects one new room or area, enters the reason and selects Save. 4\.	System validates the input and business conditions (GBR-087, GBR-004, GBR-012, GBR-005). 5\.	System updates the current location and creates a movement record with old and new location (GBR-087). 6\.	System saves the movement and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Same Location*** The target equals the current location. System displays MSG03. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-005, GBR-007, GBR-008, GBR-012, GBR-087 |  |  |

### **7.5 UC-069 Record Asset Handover** {#7.5-uc-069-record-asset-handover}

| UC ID and Name | UC-069 Record Asset Handover |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | Receiving user (Operations Manager or Maintenance Supervisor of the branch) |
| Trigger | Custody of an asset passes to another user. |  |  |
| Description | Allows the Operations Manager to hand over custody of an asset to another eligible user of the branch; the receiver accepts or rejects it. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The asset is Active. PRE-03: No pending handover exists for the asset. |  |  |
| Postconditions | POST-01: Custody changes only after the receiver accepts; the full handover history is kept. |  |  |
| Normal Flow | ***Record Asset Handover*** 1\.	Operations Manager opens the asset and selects Hand Over. 2\.	System displays the current custodian and the eligible receivers of the branch. 3\.	Operations Manager selects the receiver, enters the reason and selects Submit. 4\.	System validates the input and business conditions (GBR-088, GBR-004, GBR-012). 5\.	System creates the handover as Pending; custody does not change yet (GBR-088). 6\.	System saves the handover and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	Receiver opens the asset and selects Accept. 8\.	System changes the handover to Accepted and sets the receiver as custodian (GBR-088). 9\.	System saves the acceptance and records the audit log in the same transaction (GBR-007, GBR-008). 10\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 7.1\_Reject Handover*** The receiver disagrees. Receiver selects Reject and enters the reason (GBR-012). System changes the handover to Rejected; custody stays unchanged. System saves the rejection and records the audit log in the same transaction (GBR-007, GBR-008). System displays MSG19; the flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | Medium |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-005, GBR-007, GBR-008, GBR-012, GBR-088 |  |  |

### **7.6 UC-070 Update Asset Condition** {#7.6-uc-070-update-asset-condition}

| UC ID and Name | UC-070 Update Asset Condition |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | The physical condition of an asset changes. |  |  |
| Description | Allows the Operations Manager to update an asset's condition (Good, Fair, Poor, Faulty, Under Repair, Lost). |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The asset is Active. |  |  |
| Postconditions | **POST-01:** The asset condition is visible in its profile and statistics. Retirement uses UC-074. |  |  |
| Normal Flow | ***Update Asset Condition*** 1\.	User opens the asset and selects Update Condition. 2\.	System displays the current condition and the related work. 3\.	User selects the new condition, enters a reason and selects Save. 4\.	System validates the input and business conditions (GBR-089, GBR-012, GBR-005). 5\.	System saves the condition change and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Verified Repair Required*** The asset is Faulty or Under Repair and no verified repair exists. System displays MSG03 (GBR-089). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-012, GBR-089 |  |  |

### **7.7 UC-071 View Asset Profile** {#7.7-uc-071-view-asset-profile}

| UC ID and Name | UC-071 View Asset Profile |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner, Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | A user needs to look up an asset and its current information. |  |  |
| Description | Allows users to view an asset's profile: identification, current location, custodian, condition, documents and recent activity. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Asset Profile*** 1\.	User opens the Assets screen. 2\.	System displays assets with code, name, location, custodian and condition, sorted by asset code (GBR-015). 3\.	User filters by branch, category, location, custodian department, condition and lifecycle status or searches by keyword. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	User selects an asset. 6\.	System displays the profile with movements, handovers, open incidents and schedules; files are shown only if User may view the source record (GBR-016). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-016 |  |  |

### **7.8 UC-072 Review Asset Maintenance History** {#7.8-uc-072-review-asset-maintenance-history}

| UC ID and Name | UC-072 Review Asset Maintenance History |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner, Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | A user needs to review the incidents and maintenance of an asset. |  |  |
| Description | Allows users to review the maintenance history of an asset: incidents, repairs, materials and preventive occurrences. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***Review Asset Maintenance History*** 1\.	User opens an asset and selects Maintenance History. 2\.	System lists incidents and preventive occurrences of the asset, newest first, with dates, technicians, results and materials (GBR-015). 3\.	User filters by date range or type. 4\.	System displays totals: number of incidents, recurrences (reopened), average resolution time and last preventive maintenance (GBR-161). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 3.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-161 |  |  |

### **7.9 UC-073 Review Assets by Location** {#7.9-uc-073-review-assets-by-location}

| UC ID and Name | UC-073 Review Assets by Location |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner, Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | A user needs to know which assets are at a location. |  |  |
| Description | Allows users to see asset statistics by branch, floor/area, room, department, category and condition. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***Review Assets by Location*** 1\.	User opens Assets by Location. 2\.	System displays counts of active assets grouped by location and condition; retired assets are shown separately (GBR-090, GBR-161). 3\.	User changes the grouping or filters. 4\.	User selects a group to see its asset list (UC-071). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 3.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-090, GBR-161 |  |  |

### **7.10 UC-074 Retire/Deactivate Asset** {#7.10-uc-074-retire/deactivate-asset}

| UC ID and Name | UC-074 Retire/Deactivate Asset |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | An asset is no longer used. |  |  |
| Description | Allows the Operations Manager to retire an asset that is no longer used. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The asset is Active. |  |  |
| Postconditions | **POST-01:** The retired asset is excluded from active statistics; its history remains. |  |  |
| Normal Flow | ***Retire/Deactivate Asset*** 1\.	Operations Manager opens the asset and selects Retire. 2\.	System checks open incidents, open occurrences, active schedules and pending handovers (GBR-090). 3\.	System asks User to confirm the retirement of the asset (MSG33). 4\.	Operations Manager enters the reason and confirms. 5\.	System validates the input and business conditions (GBR-012, GBR-005). 6\.	System changes the asset lifecycle status from Active to Retired (GBR-009). 7\.	System saves the retirement and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_Dependencies Exist*** Open work or a pending handover exists. System lists them (MSG34). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-009, GBR-012, GBR-090 |  |  |

## **8\. Inventory Management (FE-08)** {#8.-inventory-management-(fe-08)}

### **8.1 UC-075 Manage Warehouses** {#8.1-uc-075-manage-warehouses}

| UC ID and Name | UC-075 Manage Warehouses |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A warehouse is opened, changed or closed. |  |  |
| Description | Allows the Storekeeper to declare and update the warehouse of the branch. Each branch operates exactly one active warehouse. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Active warehouses can be used in stock documents. |  |  |
| Normal Flow | ***Manage Warehouses*** 1\.	Storekeeper opens Warehouses. 2\.	System lists the warehouses of the branch with code, name, area, department and status. 3\.	Storekeeper creates or edits a warehouse (code, name, area, department) and selects Save. 4\.	System validates the input and business conditions (GBR-091, GBR-003, GBR-004, GBR-005). 5\.	System saves the warehouse and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Deactivate Warehouse*** Storekeeper selects Deactivate. System checks balances, open documents and that another active warehouse exists (GBR-091); otherwise it displays the reason (MSG34) and the flow ends. System sets the warehouse Inactive. Return to step 5 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Duplicate Code or Name*** The code or name exists in the branch. System displays MSG35. Return to step 3 of the normal flow. ***Step 4.2\_Second Active Warehouse*** The branch already has an active warehouse. System rejects the change (MSG03, GBR-091). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-005, GBR-007, GBR-008, GBR-091 |  |  |

### **8.2 UC-076 Manage Inventory Items** {#8.2-uc-076-manage-inventory-items}

| UC ID and Name | UC-076 Manage Inventory Items |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A material item is introduced, changed or no longer used. |  |  |
| Description | Allows the Storekeeper to maintain the material catalog: item code, name, category, base unit and description. The catalog is shared by all branches. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Active items can be requested, received and issued. |  |  |
| Normal Flow | ***Manage Inventory Items*** 1\.	Storekeeper opens Items. 2\.	System lists items with code, name, type, base unit and status. 3\.	Storekeeper creates or edits an item and selects Save. 4\.	System validates the input and business conditions (GBR-092, GBR-003, GBR-005). 5\.	System saves the item and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Deactivate Item*** Storekeeper selects Deactivate. System asks User to confirm the deactivation of the item (MSG33). System sets the item Inactive; it cannot be used in new documents but its balances and history remain (GBR-009). Return to step 5 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Base Unit Change After Transactions*** The item has stock transactions and the base unit is changed. System displays MSG03 (GBR-092). Return to step 3 of the normal flow. ***Step 4.2\_Duplicate Code*** The item code exists. System displays MSG35. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-009, GBR-092 |  |  |

### **8.3 UC-077 Manage Units of Measurement** {#8.3-uc-077-manage-units-of-measurement}

| UC ID and Name | UC-077 Manage Units of Measurement |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | Another unit of measurement is needed or its conversion changes. |  |  |
| Description | Allows the Administrator to manage units of measurement and their conversion factor to a base unit (e.g. 1 box \= 24 pieces). |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Documents can use the unit; stock is always stored in the base unit. |  |  |
| Normal Flow | ***Manage Units of Measurement*** 1\.	Administrator opens Reference Data and selects Units of Measurement. 2\.	System lists the units with base unit and conversion factor. 3\.	Administrator adds or edits a unit (code, name, base unit, conversion factor) and selects Save. 4\.	System validates the input and business conditions (GBR-093, GBR-085, GBR-003, GBR-005). 5\.	System saves the unit and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Deactivate Unit*** Administrator deactivates a unit that is not used. System sets it Inactive; posted documents keep the factor used (GBR-093). Return to step 5 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Invalid Conversion*** The factor is ≤ 0 or the unit has already been used in documents. System displays MSG03 (GBR-093). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; mainly at initial setup and when the hotel structure changes. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-085, GBR-093 |  |  |

### **8.4 UC-078 Configure Minimum Stock Levels** {#8.4-uc-078-configure-minimum-stock-levels}

| UC ID and Name | UC-078 Configure Minimum Stock Levels |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper, Operations Manager | Secondary Actors | N/A |
| Trigger | The minimum stock level of an item in a warehouse must be set or changed. |  |  |
| Description | Allows the Storekeeper (stock policies) and the Operations Manager (branch minimum and supply configuration, UC-150) to set the minimum stock level of an item in the branch warehouse to trigger low-stock alerts and replenishment. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Low-stock alerts (UC-128) use the new levels from the next scan. |  |  |
| Normal Flow | ***Configure Minimum Stock Levels*** 1\.	User opens Minimum Stock Levels of the branch warehouse. 2\.	System lists the items with current available quantity and minimum level. 3\.	User enters or changes the minimum level (base unit) and selects Save. 4\.	System validates the input and business conditions (GBR-094, GBR-095, GBR-005). 5\.	System saves the minimum level, updates the supply configuration of the item when one exists and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System re-evaluates the low-stock condition of the item (GBR-158). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** A minimum level is negative. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally (a few times per month). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-094, GBR-095 |  |  |

### **8.5 UC-079 Create Stock Receipt** {#8.5-uc-079-create-stock-receipt}

| UC ID and Name | UC-079 Create Stock Receipt |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | Goods arrive at a warehouse from a supplier or a replenishment. |  |  |
| Description | Allows the Storekeeper to prepare a stock receipt (draft) for incoming materials, optionally linked to a replenishment request. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** A Draft receipt is ready to be verified and posted (UC-080). |  |  |
| Normal Flow | ***Create Stock Receipt*** 1\.	Storekeeper opens Stock Receipts and selects Create. 2\.	System displays the form: receiving warehouse, supplier name (optional), reason, lines (item, unit, quantity, unit cost). 3\.	Storekeeper enters the information and selects Save Draft. 4\.	System validates the input and business conditions (GBR-099, GBR-095, GBR-093, GBR-004). 5\.	System saves the receipt as Draft (stock is not changed) and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 1.1\_Edit or Cancel Draft*** Storekeeper opens a Draft receipt. Storekeeper edits lines and selects Save, or selects Cancel with a reason (GBR-100, GBR-012). System saves the draft or changes it to Cancelled; stock is not changed (GBR-096). The flow ends. |  |  |
| Exceptions | ***Step 4.1\_Replenishment Source*** The receipt is for a replenishment request. System asks User to record it through UC-101 (Receive) (MSG03). The flow ends. ***Step 4.2\_Invalid Line*** A quantity is not greater than 0 or the unit does not match the item. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per week, once per supplier or replenishment delivery. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-007, GBR-008, GBR-012, GBR-093, GBR-095, GBR-096, GBR-099, GBR-100, GBR-121 |  |  |

### **8.6 UC-080 Verify and Post Stock Receipt** {#8.6-uc-080-verify-and-post-stock-receipt}

| UC ID and Name | UC-080 Verify and Post Stock Receipt |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A Draft receipt is ready for checking against the goods received. |  |  |
| Description | Allows the Storekeeper to check the materials actually received against a draft receipt and post it, increasing stock. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The receipt is Draft. |  |  |
| Postconditions | **POST-01:** Stock increases by the accepted quantities; the posted receipt cannot be edited (GBR-098). |  |  |
| Normal Flow | ***Verify and Post Stock Receipt*** 1\.	Storekeeper opens the Draft receipt and selects Verify and Post. 2\.	System displays each line with expected quantity and fields for received, rejected (damaged) quantity and reason. 3\.	Storekeeper enters the actual quantities and selects Post. 4\.	System validates the input and business conditions (GBR-099, GBR-095, GBR-006, GBR-005). 5\.	System changes the receipt from Draft to Posted and creates ledger entries that increase available stock by the accepted quantities (base unit) (GBR-096, GBR-093). 6\.	If linked to a replenishment, System updates its received quantity and status (GBR-121). 7\.	System saves the receipt, ledger and replenishment and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System sends an in-app notification to the requesters waiting for these items (material requests with a shortage) (GBR-010). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Quantity Difference Without Reason*** Received differs from expected and no reason is entered. System displays MSG03 (GBR-099). Return to step 3 of the normal flow. ***Step 4.2\_Already Posted*** The receipt was already posted (double submission). System does not post it again and shows the posted receipt (MSG28, GBR-006). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per week, once per supplier or replenishment delivery. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-093, GBR-095, GBR-096, GBR-098, GBR-099, GBR-121 |  |  |

### **8.7 UC-081 Issue Stock** {#8.7-uc-081-issue-stock}

| UC ID and Name | UC-081 Issue Stock |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | An approved material request is ready to be issued. |  |  |
| Description | Allows the Storekeeper to post a stock issue for an approved material request: the issued quantities leave the warehouse and are recorded against the request and its linked work. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The material request is Approved or Partially Issued. |  |  |
| Postconditions | **POST-01:** Stock and the request's issued quantities are updated in one transaction (GBR-007). |  |  |
| Normal Flow | ***Issue Stock*** 1\.	Storekeeper opens the approved request (from UC-097/UC-098) and selects Create Issue. 2\.	System displays each request line with approved, issued and remaining quantity and the available stock of the branch warehouse (GBR-116). 3\.	Storekeeper enters the quantity to issue per line and saves the issue note, then selects Post. 4\.	System validates the input and business conditions (GBR-101, GBR-095, GBR-097, GBR-093, GBR-006, GBR-005). 5\.	System posts the issue linked to the request and its linked work or room, and creates ledger entries that decrease available stock (GBR-096). 6\.	System updates the fulfilment status of the request and re-evaluates low stock (GBR-116, GBR-158). 7\.	System saves the issue, ledger and request and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Insufficient Stock*** A quantity exceeds available stock. System displays MSG16 (GBR-097). Return to step 3 of the normal flow (Storekeeper may reduce the quantity, i.e. partial fulfillment). ***Step 4.2\_Exceeds Remaining Approved Quantity*** A quantity exceeds the remaining approved quantity. System displays MSG03 (GBR-101). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-093, GBR-095, GBR-096, GBR-097, GBR-101, GBR-116 |  |  |

### **8.8 UC-082 Return Materials to Stock** {#8.8-uc-082-return-materials-to-stock}

| UC ID and Name | UC-082 Return Materials to Stock |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | Unused materials are returned to the warehouse. |  |  |
| Description | Allows the Storekeeper to record materials returned from a posted issue; a second Storekeeper approves the return before it is posted. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The source issue is Posted. |  |  |
| Postconditions | **POST-01:** Usable returned materials are back in stock; damaged ones are recorded but not added. |  |  |
| Normal Flow | ***Return Materials to Stock*** 1\.	Storekeeper opens the posted issue and selects Create Return. 2\.	System displays the issued lines with quantity issued and already returned. 3\.	Storekeeper enters the quantities accepted as usable and the reason and saves the Draft return. 4\.	System validates the input and business conditions (GBR-102, GBR-095, GBR-005). 5\.	Another Storekeeper reviews and approves the return (GBR-013). 6\.	A Storekeeper who did not approve the return selects Post. 7\.	System changes the return from Draft to Posted and creates ledger entries increasing available stock (GBR-102). 8\.	System saves the return and ledger and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Return Exceeds Issued Quantity*** The cumulative returned quantity would exceed the issued quantity. System displays MSG03 (GBR-102). Return to step 3 of the normal flow. ***Step 6.1\_Not Independently Approved*** The return has not been approved by another Storekeeper, or the approver tries to post it. System displays MSG22. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-013, GBR-095, GBR-102 |  |  |

### **8.9 UC-083 Create Stock Transfer** {#8.9-uc-083-create-stock-transfer}

| UC ID and Name | UC-083 Create Stock Transfer |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | Operations Manager (inter-branch request and approval, UC-160) |
| Trigger | Stock must be moved from one warehouse to another. |  |  |
| Description | Allows the Storekeeper of the source warehouse to dispatch materials of an approved inter-branch transfer request to the destination warehouse. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The transfer request is Approved (UC-160). |  |  |
| Postconditions | **POST-01:** Dispatched quantities are in transit and not counted in either warehouse's available stock. |  |  |
| Normal Flow | ***Create Stock Transfer*** 1\.	Storekeeper opens the approved transfer request and selects Create Transfer. 2\.	System displays the lines with approved and remaining quantity and the source stock. 3\.	Storekeeper enters the quantities and saves the Draft transfer. 4\.	System validates the input and business conditions (GBR-103, GBR-184, GBR-095, GBR-093, GBR-004). 5\.	When the goods leave, Storekeeper selects Post (dispatch). 6\.	System validates the input and business conditions (GBR-103, GBR-097, GBR-006, GBR-005). 7\.	System changes the transfer from Draft to In Transit and decreases the source stock (GBR-103). 8\.	System saves the dispatch and ledger and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System sends an in-app notification to the Storekeeper of the destination warehouse and the requesting Operations Manager (GBR-010). 10\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | ***Step 6.1\_Cancel Draft*** Storekeeper selects Cancel on a Draft transfer. Storekeeper enters a reason; System sets the transfer Cancelled (no stock effect). The flow ends. |  |  |
| Exceptions | ***Step 4.1\_Request Not Approved*** The request is not Approved or does not match the warehouses. System displays MSG24. The flow ends. ***Step 6.1\_Insufficient Source Stock*** A line exceeds available stock or the remaining approved quantity. System displays MSG16. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-093, GBR-095, GBR-097, GBR-103, GBR-184 |  |  |

### **8.10 UC-084 Confirm Stock Transfer Receipt** {#8.10-uc-084-confirm-stock-transfer-receipt}

| UC ID and Name | UC-084 Confirm Stock Transfer Receipt |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A dispatched transfer arrives at the destination warehouse. |  |  |
| Description | Allows the destination Storekeeper to confirm materials received from a transfer, possibly in several batches, and record discrepancies. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The transfer is In Transit or Partially Received; User manages the destination warehouse. |  |  |
| Postconditions | **POST-01:** Stock at the destination is updated; every dispatched unit is received, damaged or missing. |  |  |
| Normal Flow | ***Confirm Stock Transfer Receipt*** 1\.	Storekeeper opens the transfer and selects Confirm Receipt. 2\.	System displays each line with dispatched and already confirmed quantities. 3\.	Storekeeper enters received, damaged and missing quantities per line (with reasons for damaged/missing) and selects Confirm. 4\.	System validates the input and business conditions (GBR-104, GBR-095, GBR-006, GBR-005). 5\.	System increases destination stock by the received quantities and records damaged/missing quantities as transfer losses (GBR-104). 6\.	System sets the transfer to Received when all dispatched quantities are confirmed, otherwise Partially Received. 7\.	System saves the confirmation and ledger and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System sends an in-app notification to the source Storekeeper (GBR-010). 9\.	System displays the result (MSG08 or MSG18). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Exceeds Outstanding Quantity*** Confirmed quantities exceed what is still in transit. System displays MSG03. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-095, GBR-104 |  |  |

### **8.11 UC-085 Conduct Stocktake** {#8.11-uc-085-conduct-stocktake}

| UC ID and Name | UC-085 Conduct Stocktake |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A periodic or ad-hoc stock count of a warehouse is required. |  |  |
| Description | Allows the Storekeeper to start a stocktake of a warehouse and record the physically counted quantities. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The counted stocktake is ready for reconciliation (UC-086). |  |  |
| Normal Flow | ***Conduct Stocktake*** 1\.	Storekeeper opens Stocktakes and selects Start Stocktake for a warehouse. 2\.	System checks that no other stocktake is open for the warehouse (GBR-105). 3\.	System creates the stocktake In Progress with the cutoff time \= now and lists all items with balance or minimum level in the warehouse. 4\.	Storekeeper enters the counted quantity of each item (base unit) and selects Save; counting can be saved several times. 5\.	Storekeeper selects Submit Count. 6\.	System validates the input and business conditions (GBR-105, GBR-095, GBR-005). 7\.	System changes the stocktake to Counted. 8\.	System saves the counts and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 4.1\_Cancel Stocktake*** Storekeeper cancels an In Progress stocktake with a reason. System sets it Cancelled; no adjustment is created. The flow ends. |  |  |
| Exceptions | ***Step 2.1\_Stocktake Already Open*** An open stocktake exists for the warehouse. System displays MSG03. The flow ends. ***Step 6.1\_Items Not Counted*** Some items have no counted quantity. System lists them (MSG03); Storekeeper enters 0 or the count. Return to step 4 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | About once per month per warehouse, plus ad-hoc counts. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-095, GBR-105 |  |  |

### **8.12 UC-086 Reconcile Stocktake Discrepancies** {#8.12-uc-086-reconcile-stocktake-discrepancies}

| UC ID and Name | UC-086 Reconcile Stocktake Discrepancies |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A counted stocktake has differences from the system quantities. |  |  |
| Description | Allows the Storekeeper to compare counted quantities with system quantities at the cutoff and explain each discrepancy. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The stocktake is Counted. |  |  |
| Postconditions | **POST-01: Discrepancies are explained and wait for adjustment (UC-087).** |  |  |
| Normal Flow | ***Reconcile Stocktake Discrepancies*** 1\.	Storekeeper opens the stocktake and selects Reconcile. 2\.	System calculates, per item, the system quantity at the cutoff (posted movements up to the cutoff) and the discrepancy (GBR-105, GBR-106). 3\.	Storekeeper enters a cause for each non-zero discrepancy and selects Submit. 4\.	System validates the input and business conditions (GBR-106, GBR-005). 5\.	System changes the stocktake to Pending Adjustment. 6\.	System saves the reconciliation and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to another Storekeeper for adjustment approval (UC-087) (GBR-010). 8\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | ***Step 2.1\_No Discrepancy*** All discrepancies are 0\. System changes the stocktake to Reconciled without an adjustment (GBR-106). Return to step 6 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Missing Cause*** A discrepancy has no cause. System displays MSG03. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | About once per month per warehouse, plus ad-hoc counts. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-105, GBR-106 |  |  |

### **8.13 UC-087 Adjust Stock Balance** {#8.13-uc-087-adjust-stock-balance}

| UC ID and Name | UC-087 Adjust Stock Balance |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A counted stocktake has discrepancies to be adjusted. |  |  |
| Description | Allows Storekeepers to approve and post the stock adjustment of a counted stocktake; the approver must not be the creator and must not post it. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: A stocktake is Pending Adjustment (UC-086) and the adjustment has been prepared from it. |  |  |
| Postconditions | **POST-01:** Stock balances equal the counted quantities; the adjustment is traceable to its stocktake. |  |  |
| Normal Flow | ***Adjust Stock Balance*** 1\.	A Storekeeper other than the creator opens the Draft adjustment. 2\.	System displays the discrepancies and the current balances. 3\.	Storekeeper selects Approve. 4\.	System validates the input and business conditions (GBR-107, GBR-013, GBR-005). 5\.	A Storekeeper who did not approve it selects Post. 6\.	System validates the input and business conditions (GBR-097, GBR-006, GBR-107). 7\.	System posts the adjustment and updates the stock by the discrepancies. 8\.	System saves the adjustment and ledger and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 6.1\_Stock Changed After Counting*** The current balance differs from the system quantity of the stocktake. System asks for a recount (MSG03, GBR-107). The flow ends. ***Step 6.2\_Negative Stock*** The adjustment would make stock negative. System displays MSG16. The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | About once per month per warehouse, plus ad-hoc counts. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-013, GBR-097, GBR-107 |  |  |

### **8.14 UC-088 Reverse Stock Transaction** {#8.14-uc-088-reverse-stock-transaction}

| UC ID and Name | UC-088 Reverse Stock Transaction |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A posted stock document is found to be wrong. |  |  |
| Description | Allows Storekeepers to reverse a posted stock document that was wrong, by creating an offsetting document approved by another Storekeeper while keeping the original. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The document is Posted, is not a reversal and is not part of an inter-branch transfer. |  |  |
| Postconditions | **POST-01:** The ledger shows both the original and the reversal (GBR-098). |  |  |
| Normal Flow | ***Reverse Stock Transaction*** 1\.	Storekeeper opens the posted document and selects Create Reversal. 2\.	System checks that it has not been reversed and has no dependent posted documents (GBR-108). 3\.	Storekeeper enters the reason and saves the Draft reversal (GBR-012). 4\.	Another Storekeeper reviews and approves the reversal (GBR-013). 5\.	A Storekeeper who did not approve it selects Post (MSG33). 6\.	System validates the input and business conditions (GBR-108, GBR-097, GBR-006, GBR-005). 7\.	System posts the reversal with opposite quantities and, for an issue, updates the request's fulfilment status (GBR-108). 8\.	System saves the reversal and ledger and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_Reversal Not Allowed*** The document was already reversed, has dependent documents or would cause negative stock. System displays the reason (MSG34 or MSG16). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; only to correct posted errors. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-012, GBR-013, GBR-097, GBR-108 |  |  |

### **8.15 UC-089 View Stock Balance and Movement Ledger** {#8.15-uc-089-view-stock-balance-and-movement-ledger}

| UC ID and Name | UC-089 View Stock Balance and Movement Ledger |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper, Operations Manager, Owner | Secondary Actors | N/A |
| Trigger | A user needs to check stock balances or stock movements. |  |  |
| Description | Allows users to look up current stock and the movement ledger by warehouse, item and period. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Stock Balance and Movement Ledger*** 1\.	User opens Stock Balance. 2\.	System displays, per warehouse and item, available quantity, in-transit quantity and minimum level, highlighting items below minimum (GBR-109). 3\.	User filters by warehouse, item, type or below-minimum flag, or selects an item to view its ledger. 4\.	System displays the posted movements in the period (receipts, issues, returns, transfers, adjustments, reversals) with opening and closing balances (GBR-109, GBR-015). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-109 |  |  |

### **8.16 UC-090 Return Unused Materials** {#8.16-uc-090-return-unused-materials}

| UC ID and Name | UC-090 Return Unused Materials |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | System |
| Trigger | Housekeeping Staff ends the working shift with unused supplies. |  |  |
| Description | Unused amenities of a housekeeper are returned to the warehouse automatically when the shift is ended (UC-154). Materials issued through a material request are returned in UC-082. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: User has an open supply allocation and the shift can be ended (GBR-174). |  |  |
| Postconditions | POST-01: The remaining supplies are back in stock and the allocation is closed. |  |  |
| Normal Flow | ***Return Unused Materials*** 1\.	Housekeeping Staff selects End Shift (UC-139). 2\.	System calculates the remaining quantity of every item of the allocation. 3\.	System posts a supply return for the remaining quantities and closes the allocation (GBR-174). 4\.	System saves the return, ledger and allocation and records the audit log in the same transaction (GBR-007, GBR-008). 5\.	System sends an in-app notification to the Storekeeper of the branch (GBR-010). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 1.1\_Shift Cannot Be Ended*** Open work, reserved supplies or an open refill request exists. System displays the reason (MSG34, GBR-174). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-006, GBR-007, GBR-008, GBR-010, GBR-174 |  |  |

### **8.17 UC-149 Configure Room Supplies** {#8.17-uc-149-configure-room-supplies}

| UC ID and Name | UC-149 Configure Room Supplies |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | The supplies used for room preparation must be defined or changed. |  |  |
| Description | Allows the Operations Manager to classify items into supply group A (amenities allocated to housekeepers), B (durable room items) or C (equipment repaired externally), and to set the quantity per shift, the consumption per guest and the minimum stock. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The branch has exactly one active warehouse. |  |  |
| Postconditions | POST-01: A new configuration revision is current; open shifts keep their own snapshot. |  |  |
| Normal Flow | ***Configure Room Supplies*** 1\.	Operations Manager opens Supply Configuration of the branch. 2\.	System displays the items and assets with group, shift quantity, minimum stock, consumption per guest and status. 3\.	Operations Manager edits a row and selects Save. 4\.	System validates the input and business conditions (GBR-170, GBR-095, GBR-005). 5\.	System saves a new revision, updates the minimum stock level and re-evaluates low stock (GBR-158). 6\.	System saves the configuration and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Configuration*** Group A has no shift quantity or consumption, groups B/C have one, or the subject/unit is invalid. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-095, GBR-158, GBR-170 |  |  |

### **8.18 UC-150 Set Branch Minimum Stock** {#8.18-uc-150-set-branch-minimum-stock}

| UC ID and Name | UC-150 Set Branch Minimum Stock |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | The safety level of an item changes. |  |  |
| Description | Allows the Operations Manager to set the minimum stock of an item in the branch warehouse without changing its supply group and quantities. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: Low-stock alerts use the new level immediately. |  |  |
| Normal Flow | ***Set Branch Minimum Stock*** 1\.	Operations Manager opens Stock and selects an item. 2\.	System displays the current balance and minimum level. 3\.	Operations Manager enters the minimum level and selects Save. 4\.	System validates the input and business conditions (GBR-094, GBR-095, GBR-005). 5\.	System saves the minimum level (and the supply configuration revision when it exists) and re-evaluates low stock (GBR-158). 6\.	System saves the minimum level and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** The level is negative or has more than four decimals. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-094, GBR-095, GBR-158 |  |  |

### **8.19 UC-151 View Staff Supplies** {#8.19-uc-151-view-staff-supplies}

| UC ID and Name | UC-151 View Staff Supplies |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Housekeeping Supervisor, Operations Manager, Storekeeper, Owner | Secondary Actors | N/A |
| Trigger | A user needs to know which supplies a housekeeper holds. |  |  |
| Description | Allows users to view supply allocations per shift; Housekeeping Staff see only their own. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: No data is changed. |  |  |
| Normal Flow | ***View Staff Supplies*** 1\.	User opens Staff Supplies. 2\.	System displays the allocations with employee, status (Open, Short, Closed) and, per item, issued, reserved, used, returned and available quantity (GBR-015). 3\.	User selects an allocation. 4\.	System displays its ledger (initial, additional, reserve, release, use, return) (GBR-171). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_No Matching Records*** No allocation exists. System displays an empty list (MSG10). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Several times per shift. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-171 |  |  |

### **8.20 UC-152 Allocate Supplies at Shift Start** {#8.20-uc-152-allocate-supplies-at-shift-start}

| UC ID and Name | UC-152 Allocate Supplies at Shift Start |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | System |
| Trigger | Housekeeping Staff starts a shift (UC-139). |  |  |
| Description | Issues the configured group A amenities from the branch warehouse to the housekeeper when the shift starts, based on a snapshot of the configuration. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The shift has just been started. |  |  |
| Postconditions | POST-01: The allocation is Open with all items issued, or Short with the reason when stock is insufficient. |  |  |
| Normal Flow | ***Allocate Supplies at Shift Start*** 1\.	System takes a snapshot of the active group A configuration of the branch. 2\.	System checks that the warehouse holds the shift quantity of every item (GBR-171). 3\.	System posts a supply issue and increases the housekeeper's balances. 4\.	System sets the allocation to Open. 5\.	System saves the allocation, issue and ledger and records the audit log in the same transaction as the shift start (GBR-007, GBR-008). 6\.	System sends an in-app notification to the Storekeeper of the branch (GBR-010). |  |  |
| Alternative Flows | ***Step 2.1\_Stock Insufficient or Not Configured*** At least one item is missing, or no configuration exists. System issues nothing, sets the allocation to Short with the reason and notifies the housekeeper, the Storekeeper and the Housekeeping Supervisor; the shift is still started (GBR-171). The flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Once per housekeeper per shift. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-170, GBR-171 |  |  |

### **8.21 UC-153 Request and Process Supply Refill** {#8.21-uc-153-request-and-process-supply-refill}

| UC ID and Name | UC-153 Request and Process Supply Refill |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Housekeeping Supervisor, Storekeeper | Secondary Actors | N/A |
| Trigger | The supplies of a housekeeper will not cover the remaining rooms. |  |  |
| Description | Allows Housekeeping Staff to request a refill of their shift supplies; the Housekeeping Supervisor approves (possibly reduced quantities) and the Storekeeper issues the approved quantities. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The housekeeper has an open allocation of the current shift and no open refill request. |  |  |
| Postconditions | POST-01: The approved quantities leave the warehouse and increase the housekeeper's supplies, or the request is rejected/cancelled. |  |  |
| Normal Flow | ***Request and Process Supply Refill*** 1\.	Housekeeping Staff opens Staff Supplies and selects Request Refill. 2\.	System displays the items of the allocation with available quantity. 3\.	Housekeeping Staff enters quantities and the reason and selects Submit. 4\.	System validates the input and business conditions (GBR-175, GBR-012, GBR-006). 5\.	System creates the request in the Housekeeping Supervisor's queue (GBR-176). 6\.	Housekeeping Supervisor opens the request, adjusts the quantities and selects Approve (GBR-175). 7\.	System moves the request to the Storekeeper's queue. 8\.	Storekeeper opens the request and selects Issue. 9\.	System validates the input and business conditions (GBR-097, GBR-175, GBR-006). 10\.	System posts the supply issue, increases the balances and sets the request Fulfilled. 11\.	System saves every step and records the audit log in the same transaction (GBR-007, GBR-008). 12\.	System sends an in-app notification to the next handlers and the requester (GBR-010). |  |  |
| Alternative Flows | ***Step 6.1\_Reject*** Housekeeping Supervisor or Storekeeper selects Reject and enters the reason (GBR-012). System sets the request Rejected; the flow ends. ***Step 5.1\_Cancel*** The requester selects Cancel before the request is finished. System sets the request Cancelled; the flow ends. |  |  |
| Exceptions | ***Step 4.1\_Refill Already Open*** The allocation has an open refill request. System displays MSG03 (GBR-175). The flow ends. ***Step 9.1\_Insufficient Stock*** The warehouse stock does not cover the approved quantities. System displays MSG16; nothing is issued. Return to step 8 of the normal flow. ***Step 9.2\_Shift No Longer Active*** The housekeeper's shift or allocation has ended. System displays MSG24. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per shift. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-012, GBR-097, GBR-175, GBR-176 |  |  |

### **8.22 UC-154 Return Supplies at Shift End** {#8.22-uc-154-return-supplies-at-shift-end}

| UC ID and Name | UC-154 Return Supplies at Shift End |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | System |
| Trigger | Housekeeping Staff ends the shift (UC-139). |  |  |
| Description | Checks that the housekeeper's work is settled, returns all remaining supplies to the warehouse and closes the allocation in the same operation as the shift end. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: User has a Working Housekeeping Staff shift. |  |  |
| Postconditions | POST-01: The allocation is Closed with zero remaining supplies; stock is increased by the returned quantities. |  |  |
| Normal Flow | ***Return Supplies at Shift End*** 1\.	Housekeeping Staff selects End Shift. 2\.	System checks for open work, reserved supplies and open refill requests (GBR-174). 3\.	System posts a supply return for the remaining quantities. 4\.	System closes the allocation and ends the shift. 5\.	System saves the return, allocation and shift and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System sends an in-app notification to the Storekeeper of the branch (GBR-010). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_Shift Cannot Be Ended*** A blocking condition exists. System displays the reason and keeps the shift Working (MSG34, GBR-174). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Once per housekeeper per shift. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-006, GBR-007, GBR-008, GBR-010, GBR-174 |  |  |

### **8.23 UC-160 Request and Approve Inter-Branch Transfer** {#8.23-uc-160-request-and-approve-inter-branch-transfer}

| UC ID and Name | UC-160 Request and Approve Inter-Branch Transfer |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | Storekeeper (UC-083, UC-084) |
| Trigger | A branch needs items that another branch has in stock. |  |  |
| Description | Allows the Operations Manager of the receiving branch to request a transfer and the Operations Manager of the supplying branch to approve or reject it. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: The approved request can be dispatched by the source Storekeeper; stock is unchanged until dispatch. |  |  |
| Normal Flow | ***Request and Approve Inter-Branch Transfer*** 1\.	Operations Manager of the receiving branch opens Transfers and selects Create. 2\.	System displays the active warehouses, items, units and available quantities of the other branches. 3\.	Operations Manager selects the source warehouse, items and quantities, enters the reason and submits the request. 4\.	System validates the input and business conditions (GBR-184, GBR-095, GBR-093). 5\.	System changes the request from Draft to Pending Approval and notifies the Operations Managers of the source branch. 6\.	Operations Manager of the source branch opens the request, adjusts the approved quantities and selects Approve. 7\.	System validates the input and business conditions (GBR-184, GBR-097, GBR-013, GBR-005). 8\.	System changes the request to Approved. 9\.	System saves every step and records the audit log in the same transaction (GBR-007, GBR-008). 10\.	System sends an in-app notification to the requester and the source Storekeepers (GBR-010). |  |  |
| Alternative Flows | ***Step 6.1\_Reject*** Operations Manager selects Reject and enters the reason (GBR-012). System changes the request to Rejected; the flow ends. ***Step 5.1\_Cancel Before Dispatch*** The requester selects Cancel before anything is dispatched and enters the reason. System changes the request to Cancelled; the flow ends. |  |  |
| Exceptions | ***Step 7.1\_Insufficient Source Stock*** The approved quantities exceed the available stock. System displays MSG16. Return to step 6 of the normal flow. ***Step 7.2\_Approver Is Requester*** User created the request. System displays MSG22. The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Weekly. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-012, GBR-013, GBR-093, GBR-095, GBR-097, GBR-184 |  |  |

## **9\. Material Request Management (FE-09)** {#9.-material-request-management-(fe-09)}

### **9.1 UC-091 Create Material Request** {#9.1-uc-091-create-material-request}

| UC ID and Name | UC-091 Create Material Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | N/A |
| Trigger | Housekeeping Staff needs materials for operational work. |  |  |
| Description | Allows Housekeeping Staff to request materials from the branch warehouse, stating items, quantities, reason and department. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The request waits for review and approval. |  |  |
| Normal Flow | ***Create Material Request*** 1\.	User opens Material Requests and selects Create. 2\.	System displays the form: receiving department/location, purpose, needed-by time, linked work (optional), lines (item, unit, quantity). 3\.	User enters the information and selects Submit (or Save Draft). 4\.	System validates the input and business conditions (GBR-110, GBR-095, GBR-093, GBR-004, GBR-014). 5\.	System creates the request with status Pending Approval and determines the approver (GBR-111). 6\.	System saves the request and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the approver (UC-125) (GBR-010). 8\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | ***Step 3.1\_Save Draft*** User selects Save Draft. System saves the request as Draft without notifying anyone; it can be edited and submitted later (UC-093). The flow ends. ***Step 3.2\_Link to Work*** User selects the work record the materials are for. System continues with UC-092 for the selection. Return to step 4 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-007, GBR-008, GBR-010, GBR-014, GBR-093, GBR-095, GBR-110, GBR-111 |  |  |

### **9.2 UC-092 Link Material Request to Work** {#9.2-uc-092-link-material-request-to-work}

| UC ID and Name | UC-092 Link Material Request to Work |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | N/A |
| Trigger | A material request must be traced to the work it serves. |  |  |
| Description | Allows the requester to link a material request to the cleaning task, incident, maintenance occurrence or operational task that will use the materials. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** User is the creator of the request. **PRE-03:** The request is not Cancelled or Rejected. |  |  |
| Postconditions | **POST-01:** Issued materials and their usage are traceable to the work record. |  |  |
| Normal Flow | ***Link Material Request to Work*** 1\.	User opens the request and selects Link to Work. 2\.	System lists open work records of the same branch that User can view. 3\.	User selects the record and selects Save. 4\.	System validates the input and business conditions (GBR-118, GBR-005). 5\.	System saves the link and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** The work record is closed, cancelled or in another branch. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-118 |  |  |

### **9.3 UC-093 Update/Cancel Material Request** {#9.3-uc-093-update/cancel-material-request}

| UC ID and Name | UC-093 Update/Cancel Material Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff | Secondary Actors | N/A |
| Trigger | The content of a material request must change or the request is no longer needed. |  |  |
| Description | Allows the creator to edit, resubmit or cancel a material request before materials are issued. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** User is the creator of the request. |  |  |
| Postconditions | **POST-01:** The approval always refers to the latest content; history of changes is kept. |  |  |
| Normal Flow | ***Update/Cancel Material Request*** 1\.	User opens the request and selects Edit. 2\.	System displays the request with the current row version and its review history. 3\.	User changes lines, purpose or needed-by time and selects Submit. 4\.	System validates the input and business conditions (GBR-112, GBR-110, GBR-095, GBR-005). 5\.	System saves the changes; a Draft or Needs Information request becomes Pending Approval; an Approved request without issues returns to Pending Approval and its approved quantities are cleared (GBR-112). 6\.	System saves the request with before/after values and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the approver (GBR-010). 8\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | ***Step 1.1\_Cancel Request*** User selects Cancel. System checks that nothing has been issued (GBR-113). System asks User to confirm the cancellation of the request (MSG33). User enters the reason (GBR-012). System changes the request to Cancelled. System saves the cancellation and records the audit log in the same transaction (GBR-007, GBR-008). System sends an in-app notification to the approver if it had been submitted (GBR-010). The flow ends. |  |  |
| Exceptions | ***Step 4.1\_Not Editable*** The request is Partially Issued, Fully Issued, Rejected, Cancelled or Remainder Closed. System displays MSG24. The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-012, GBR-095, GBR-110, GBR-112, GBR-113 |  |  |

### **9.4 UC-094 Review Material Request** {#9.4-uc-094-review-material-request}

| UC ID and Name | UC-094 Review Material Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A material request is submitted for approval. |  |  |
| Description | Allows the approver to review a material request: purpose, quantities, linked work, recent consumption and current stock. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The request is Pending Approval and User is its approver (GBR-111). |  |  |
| Postconditions | **POST-01:** The request is decided in UC-095 or returned to the requester. |  |  |
| Normal Flow | ***Review Material Request*** 1\.	Approver opens the request from the notification or Pending Approvals. 2\.	System displays the lines, purpose, linked work, the requester's recent requests for the same items and the available stock (read-only, not reserved) (GBR-114). 3\.	Approver decides to approve/reject (UC-095) or to ask for more information. |  |  |
| Alternative Flows | ***Step 3.1\_Request More Information*** The request lacks justification. Approver selects Need Information and enters the question (GBR-012). System changes the request from Pending Approval to Needs Information (GBR-114). System saves the review and records the audit log in the same transaction (GBR-007, GBR-008). System sends an in-app notification to the requester (GBR-010). System displays MSG20; the flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-012, GBR-111, GBR-114 |  |  |

### **9.5 UC-095 Approve/Reject Material Request** {#9.5-uc-095-approve/reject-material-request}

| UC ID and Name | UC-095 Approve/Reject Material Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | The approver has reviewed a material request and is ready to decide. |  |  |
| Description | Allows the approver to approve a material request (possibly with reduced quantities), reject it, or close the unissued remainder of a partially issued request. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** User is the request's approver (GBR-111). |  |  |
| Postconditions | **POST-01:** Only approved quantities can be issued. |  |  |
| Normal Flow | ***Approve/Reject Material Request*** 1\.	Approver opens the Pending Approval request and selects Decide. 2\.	System displays each line with requested quantity and an approved quantity field (default \= requested). 3\.	Approver enters the approved quantities and selects Approve. 4\.	System validates the input and business conditions (GBR-115, GBR-013, GBR-005). 5\.	System changes the request from Pending Approval to Approved and stores the approved quantities (GBR-115). 6\.	System saves the decision and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the requester and the Storekeeper (UC-125) (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 1.1\_Close Remainder*** The request is Partially Issued and the remainder will not be issued. Approver selects Close Remainder and enters the reason (GBR-117). System changes the request to Remainder Closed; issued quantities are unchanged. System saves the closure and records the audit log in the same transaction (GBR-007, GBR-008). System sends an in-app notification to the requester and the Storekeeper (GBR-010). The flow ends. ***Step 3.1\_Reject*** Approver selects Reject. Approver enters the reason (GBR-012). System changes the request to Rejected. System saves the decision and records the audit log in the same transaction (GBR-007, GBR-008). System sends an in-app notification to the requester (GBR-010). System displays MSG19; the flow ends. ***Step 4.1\_All Quantities Zero*** Every approved quantity is 0\. System treats the decision as a rejection and asks for a reason (GBR-115). Continue at Step 3.1. |  |  |
| Exceptions | ***Step 4.2\_Approver Is Requester*** The approver created the request. System displays MSG22 (GBR-013). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-012, GBR-013, GBR-111, GBR-115, GBR-117 |  |  |

### **9.6 UC-096 Check Material Availability** {#9.6-uc-096-check-material-availability}

| UC ID and Name | UC-096 Check Material Availability |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper, Operations Manager | Secondary Actors | N/A |
| Trigger | A user needs to know whether approved quantities can be issued. |  |  |
| Description | Allows users to check whether approved materials can be issued: available stock per warehouse versus remaining approved quantity. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The request is Approved or Partially Issued, or is being reviewed by its approver. |  |  |
| Postconditions | **POST-01:** No data is changed; nothing is reserved (GBR-114). |  |  |
| Normal Flow | ***Check Material Availability*** 1\.	User opens the request and selects Check Availability. 2\.	System displays, per line, remaining approved quantity, available stock per warehouse in the branch, in-transit quantity and the fulfillable quantity (GBR-116). 3\.	User selects a warehouse to see the result for that warehouse. 4\.	System highlights lines that cannot be fully issued and suggests partial fulfillment (UC-098) or replenishment (UC-100). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | N/A |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-114, GBR-116 |  |  |

### **9.7 UC-097 Issue Approved Materials** {#9.7-uc-097-issue-approved-materials}

| UC ID and Name | UC-097 Issue Approved Materials |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A material request has been approved. |  |  |
| Description | Allows the Storekeeper to issue all remaining approved materials of a request, using the stock issue process of UC-081. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The request is Approved or Partially Issued. |  |  |
| Postconditions | **POST-01:** The request is Fully Issued; stock is reduced. |  |  |
| Normal Flow | ***Issue Approved Materials*** 1\.	Storekeeper opens Requests to Fulfil and selects the request. 2\.	System displays the remaining approved quantities and availability (UC-096). 3\.	Storekeeper selects Issue Remaining. 4\.	System performs the stock issue for all remaining quantities (UC-081) (GBR-101, GBR-097). 5\.	System changes the request to Fully Issued (GBR-116). 6\.	System saves the request status together with the issue and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the requester that materials are ready for pickup (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Not Enough Stock*** Some remaining quantity is not available. System displays MSG16 and offers partial fulfillment (UC-098) and replenishment (UC-100). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-097, GBR-101, GBR-116 |  |  |

### **9.8 UC-098 Manage Partial Material Fulfillment** {#9.8-uc-098-manage-partial-material-fulfillment}

| UC ID and Name | UC-098 Manage Partial Material Fulfillment |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | Available stock does not cover the full approved quantity. |  |  |
| Description | Allows the Storekeeper to issue part of an approved request when stock is short, keeping the remainder open for later issues. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The request is Approved or Partially Issued. |  |  |
| Postconditions | **POST-01:** The remainder stays open until issued or closed by the approver (UC-095). |  |  |
| Normal Flow | ***Manage Partial Material Fulfillment*** 1\.	Storekeeper opens the request and selects Partial Issue. 2\.	System displays remaining approved quantity and fulfillable quantity per line (GBR-116). 3\.	Storekeeper enters the quantities to issue now (less than or equal to the fulfillable quantity) and selects Issue. 4\.	System performs the stock issue (UC-081) (GBR-101). 5\.	System changes the request to Partially Issued while a remainder exists, or Fully Issued when nothing remains (GBR-116). 6\.	System saves the request status together with the issue and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the requester with issued and remaining quantities (GBR-010). 8\.	System displays the result (MSG18). |  |  |
| Alternative Flows | ***Step 7.1\_Create Replenishment for Shortage*** Stock will not cover the remainder. System offers to create a replenishment request for the shortage (UC-100). The flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-101, GBR-116 |  |  |

### **9.9 UC-099 Track Material Request History** {#9.9-uc-099-track-material-request-history}

| UC ID and Name | UC-099 Track Material Request History |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Storekeeper, Operations Manager, Owner | Secondary Actors | N/A |
| Trigger | A user needs to follow the status and history of material requests. |  |  |
| Description | Allows users to follow the full lifecycle of material requests: creation, review, approval, issues, returns, cancellation or closure. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***Track Material Request History*** 1\.	User opens the Material Request History screen. 2\.	System displays requests visible to the user (GBR-119) with status, requester, approver and issued/approved quantities, sorted by creation time (newest first) (GBR-015). 3\.	User filters by status, department, requester, item and date range or searches by keyword. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	User selects a request. 6\.	System displays its timeline: submissions, reviews, decisions with approved quantities, issue and return documents, linked work, and the remaining quantity (GBR-008). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-008, GBR-015, GBR-119 |  |  |

## **10\. Material Replenishment Management (FE-10)** {#10.-material-replenishment-management-(fe-10)}

### **10.1 UC-100 Create Replenishment Request** {#10.1-uc-100-create-replenishment-request}

| UC ID and Name | UC-100 Create Replenishment Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | Stock is below the minimum level or cannot cover approved demand. |  |  |
| Description | Allows the Storekeeper to request replenishment of materials that are below minimum stock or short for approved requests. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: Storekeeper has started the current shift (GBR-176). |  |  |
| Postconditions | POST-01: The request waits for the approval of the Operations Manager (UC-155). Purchasing is outside V1 scope (GBR-017). |  |  |
| Normal Flow | ***Create Replenishment Request*** 1\.	Storekeeper opens Replenishment and selects Create. 2\.	System displays items below minimum with current stock and minimum level (GBR-120). 3\.	Storekeeper selects items and quantities, priority (optional) and the reason and selects Submit. 4\.	System validates the input and business conditions (GBR-120, GBR-095, GBR-012, GBR-006). 5\.	System creates the replenishment request and its document, storing the stock and minimum of each item at request time; the request waits for the Operations Manager (GBR-177). 6\.	System saves the request and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the Operations Manager of the branch (GBR-010). 8\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Not On Shift*** Storekeeper has no working shift in the branch. System displays MSG30. The flow ends. ***Step 4.2\_Invalid Lines*** An item is inactive, duplicated or has an invalid quantity. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. ***Step 4.3\_Shortage Already Requested*** An open replenishment already covers the same item and shortage. System shows the existing request (MSG03, GBR-120). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-006, GBR-007, GBR-008, GBR-010, GBR-012, GBR-095, GBR-120, GBR-176, GBR-177 |  |  |

### **10.2 UC-101 Track Material Replenishment** {#10.2-uc-101-track-material-replenishment}

| UC ID and Name | UC-101 Track Material Replenishment |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper, Operations Manager | Secondary Actors | N/A |
| Trigger | A user needs to follow the delivery of a replenishment request. |  |  |
| Description | Allows users to track replenishment requests and the Storekeeper to record the goods actually received, possibly in several deliveries. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: Stock increases only by recorded receipts; the request is Fulfilled when every approved quantity has been received. |  |  |
| Normal Flow | ***Track Material Replenishment*** 1\.	User opens the Replenishment (or Internal Requests) screen. 2\.	System displays replenishment requests with status, handler and update time (GBR-015). 3\.	User filters by queue or searches by keyword and selects a request. 4\.	System displays its lines (requested, approved, received), stock at request time, linked receipts and timeline (GBR-121). 5\.	Storekeeper selects Receive, enters the received quantity per item, supplier (optional) and note and confirms. 6\.	System validates the input and business conditions (GBR-121, GBR-177, GBR-095, GBR-006). 7\.	System posts a receipt, increases stock and sets the request Fulfilled when complete, otherwise it stays Pending Receipt. 8\.	System saves the receipt, ledger and request and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System displays the result (MSG08 or MSG18). |  |  |
| Alternative Flows | ***Step 5.1\_Close Remaining Quantity*** The remaining quantity will not arrive and Storekeeper selects Close. Storekeeper enters the reason (GBR-122). System changes the request to Closed. System saves the closure and records the audit log in the same transaction (GBR-007, GBR-008). The flow ends. |  |  |
| Exceptions | ***Step 2.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). The flow ends. ***Step 6.1\_Exceeds Approved Quantity*** The cumulative received quantity would exceed the approved quantity. System displays MSG03 (GBR-121). Return to step 5 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-006, GBR-007, GBR-008, GBR-015, GBR-095, GBR-121, GBR-122, GBR-177 |  |  |

### **10.3 UC-155 Approve Replenishment Request** {#10.3-uc-155-approve-replenishment-request}

| UC ID and Name | UC-155 Approve Replenishment Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | A replenishment request is waiting for approval. |  |  |
| Description | Allows the Operations Manager on shift to approve a replenishment request (possibly with reduced quantities) or reject it. Approval does not change stock. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The request is Pending Operations Manager and User is not its creator (GBR-177). |  |  |
| Postconditions | POST-01: The request is Pending Receipt, or Rejected. |  |  |
| Normal Flow | ***Approve Replenishment Request*** 1\.	Operations Manager opens the request in the Internal Requests workspace. 2\.	System displays the items with requested quantity, stock and minimum at request time. 3\.	Operations Manager enters the approved quantities and selects Approve. 4\.	System validates the input and business conditions (GBR-177, GBR-176, GBR-005, GBR-006). 5\.	System stores the approved quantities and moves the request to the Storekeeper's receipt queue. 6\.	System saves the decision and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the Storekeepers of the branch (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Reject*** Operations Manager selects Reject and enters the reason (GBR-012). System sets the request Rejected and closes its document; the flow ends. |  |  |
| Exceptions | ***Step 4.1\_Approver Is Requester*** User created the request. System displays MSG22 (GBR-013). The flow ends. ***Step 4.2\_Quantity Invalid*** An approved quantity is not greater than 0 or exceeds the requested quantity. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Daily. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-010, GBR-012, GBR-013, GBR-176, GBR-177 |  |  |

## **11\. Task Assignment Management (FE-11)** {#11.-task-assignment-management-(fe-11)}

### **11.1 UC-102 Create Operational Task** {#11.1-uc-102-create-operational-task}

| UC ID and Name | UC-102 Create Operational Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | A department needs ad-hoc or recurring operational work done. |  |  |
| Description | Allows the Operations Manager to create an ad-hoc or recurring operational task with category, location, expected outcome and completion criteria. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** The task (or series) exists and waits for assignment. |  |  |
| Normal Flow | ***Create Operational Task*** 1\.	Operations Manager opens Tasks and selects Create. 2\.	System displays the form: title, category, department, location (optional), description, expected outcome, completion criteria (mandatory flag), priority, planned start, deadline, source (internal request, optional). 3\.	Operations Manager enters the information and selects Save. 4\.	System validates the input and business conditions (GBR-123, GBR-125, GBR-003, GBR-004, GBR-014). 5\.	System creates the task with status Pending Assignment. 6\.	System saves the task and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Recurring Task*** Operations Manager selects Repeat. System displays recurrence fields: rule (daily, weekly on days, monthly on day), default assignee, end date (GBR-124). Operations Manager enters them and selects Save. System validates the input and business conditions (GBR-124, GBR-126). System creates an Active task series; occurrences are generated automatically before each due date (GBR-124). Return to step 6 of the normal flow. ***Step 3.2\_Assign Now*** Operations Manager selects Save and Assign. System continues with UC-104 after Step 6\. |  |  |
| Exceptions | ***Step 4.1\_Specialised Process Applies*** The need is cleaning, an incident or materials. System advises to use UC-028, UC-049 or UC-091 (MSG03, GBR-123). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-007, GBR-008, GBR-014, GBR-123, GBR-124, GBR-125, GBR-126 |  |  |

### **11.2 UC-103 Set Task Priority and Deadline** {#11.2-uc-103-set-task-priority-and-deadline}

| UC ID and Name | UC-103 Set Task Priority and Deadline |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | The priority or deadline of a task must be set or changed, or the task is no longer needed. |  |  |
| Description | Allows the Operations Manager to set or change a task's priority, planned start, deadline and expected duration, or to cancel a task that is no longer needed. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The task is not Closed or Cancelled. |  |  |
| Postconditions | **POST-01:** The task plan is updated and visible to the assignee. |  |  |
| Normal Flow | ***Set Task Priority and Deadline*** 1\.	Operations Manager opens the task and selects Plan. 2\.	System displays priority, planned start, deadline, expected duration and the deadline history. 3\.	Operations Manager changes the values (with a reason when the task is already assigned) and selects Save. 4\.	System validates the input and business conditions (GBR-125, GBR-014, GBR-005). 5\.	System saves the planning values keeping the previous deadline and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System sends an in-app notification to the assignee, if any (GBR-010). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Cancel Task*** Operations Manager selects Cancel Task. System checks that no work time has been recorded (GBR-128). System asks User to confirm the cancellation of the task (MSG33). Operations Manager enters the reason (GBR-012). System changes the task to Cancelled. System saves the cancellation and records the audit log in the same transaction (GBR-007, GBR-008). System sends an in-app notification to the assignee, if any (GBR-010). The flow ends. ***Step 3.2\_Deactivate Task Series*** The task belongs to a series and Operations Manager selects Stop Series. System sets the series Inactive; already generated tasks remain (GBR-124). Return to step 5 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Reason Missing*** The deadline of an assigned task changes without reason. System displays MSG03 (GBR-125). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | A few times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-012, GBR-014, GBR-124, GBR-125, GBR-128 |  |  |

### **11.3 UC-104 Assign/Reassign Task** {#11.3-uc-104-assign/reassign-task}

| UC ID and Name | UC-104 Assign/Reassign Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | A task needs an executor or must be given to another executor. |  |  |
| Description | Allows the Operations Manager to assign a task to an executor or move it to another executor, considering workload. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The task is Pending Assignment, Assigned, Accepted, In Progress or Paused. |  |  |
| Postconditions | **POST-01:** The assignee must accept the task (UC-107). |  |  |
| Normal Flow | ***Assign/Reassign Task*** 1\.	Operations Manager opens the task and selects Assign. 2\.	System lists eligible executors of the department with their open tasks and time logged today (GBR-126). 3\.	Operations Manager selects the executor (and a reason when reassigning) and selects Assign. 4\.	System validates the input and business conditions (GBR-126, GBR-127, GBR-005). 5\.	System closes the previous assignee's open work interval, if any, sets the new assignee and changes the task to Assigned (GBR-127, GBR-138). 6\.	System saves the assignment with previous and new assignee and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the new (and previous) assignee (UC-124) (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** The executor is inactive, lacks an executor role or is outside the department/branch. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-126, GBR-127, GBR-138 |  |  |

### **11.4 UC-105 Review and Verify Task Completion** {#11.4-uc-105-review-and-verify-task-completion}

| UC ID and Name | UC-105 Review and Verify Task Completion |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | An executor has completed a task. |  |  |
| Description | Allows the Operations Manager to review a submitted task result and close it, or return it for further work. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The task is Pending Verification. |  |  |
| Postconditions | **POST-01:** The task is Closed, or returned to the assignee. |  |  |
| Normal Flow | ***Review and Verify Task Completion*** 1\.	Operations Manager opens the task from Pending Verification. 2\.	System displays the result note, evidence and time spent. 3\.	Operations Manager selects Verify and enters a note. 4\.	System validates the input and business conditions (GBR-133, GBR-193, GBR-005). 5\.	System changes the task from Pending Verification to Closed; when the verifier also executed the task the self-review is recorded (GBR-193). 6\.	System saves the verification and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the creator of the task (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Return for More Work*** The result is not acceptable. Operations Manager selects Reopen and enters what must be fixed (GBR-012). System changes the task from Pending Verification to Accepted for the same assignee (GBR-133). System saves the return and records the audit log in the same transaction (GBR-007, GBR-008). System displays MSG20; the flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-012, GBR-133, GBR-193 |  |  |

### **11.5 UC-106 Reopen Assigned Task** {#11.5-uc-106-reopen-assigned-task}

| UC ID and Name | UC-106 Reopen Assigned Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | The result of a closed task is found to be unsatisfactory. |  |  |
| Description | Allows the Operations Manager to reopen a closed task whose result turns out to be unsatisfactory. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The task is Closed. |  |  |
| Postconditions | **POST-01:** The task must be accepted again by the assignee. |  |  |
| Normal Flow | ***Reopen Assigned Task*** 1\.	Operations Manager opens the closed task and selects Reopen. 2\.	System displays the task result and history. 3\.	Operations Manager enters the reason, remediation instructions and the assignee (same or new) and selects Reopen. 4\.	System validates the input and business conditions (GBR-134, GBR-126, GBR-012). 5\.	System starts a new cycle: the task changes from Closed to Assigned; previous results are kept. 6\.	System saves the reopening and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the assignee (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Data*** System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; only when a closed problem occurs again. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-012, GBR-126, GBR-134 |  |  |

### **11.6 UC-107 Accept Assigned Task** {#11.6-uc-107-accept-assigned-task}

| UC ID and Name | UC-107 Accept Assigned Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Operations Manager | Secondary Actors | N/A |
| Trigger | An executor has been assigned a task. |  |  |
| Description | Allows the assigned executor to accept a task (confirming responsibility) or decline it with a reason. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The task is Assigned to User. |  |  |
| Postconditions | **POST-01:** The task is Accepted and can be started. |  |  |
| Normal Flow | ***Accept Assigned Task*** 1\.	Executor opens the task from My Work or the notification. 2\.	System displays the task details, criteria, priority and deadline. 3\.	Executor selects Accept. 4\.	System validates the input and business conditions (GBR-129, GBR-005). 5\.	System changes the task from Assigned to Accepted. 6\.	System saves the acceptance and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Decline Task*** Executor cannot do the task. Executor selects Decline and enters the reason (GBR-129). System changes the task to Pending Assignment and removes the assignee. System saves the decline and records the audit log in the same transaction (GBR-007, GBR-008). System sends an in-app notification to the Operations Manager (GBR-010). System displays MSG19; the flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-129 |  |  |

### **11.7 UC-108 Start Assigned Task** {#11.7-uc-108-start-assigned-task}

| UC ID and Name | UC-108 Start Assigned Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Operations Manager | Secondary Actors | N/A |
| Trigger | The executor is ready to work on an accepted task. |  |  |
| Description | Allows the assignee to start an accepted task; the system starts recording working time. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The task is Accepted and assigned to User. |  |  |
| Postconditions | **POST-01:** The task is In Progress. |  |  |
| Normal Flow | ***Start Assigned Task*** 1\.	Executor opens the task and selects Start. 2\.	System validates the input and business conditions (GBR-130, GBR-136, GBR-137, GBR-005). 3\.	System changes the task from Accepted to In Progress, sets the actual start (first time) and opens a work interval (GBR-138). 4\.	System saves the task and interval and records the audit log in the same transaction (GBR-007, GBR-008). 5\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_Workday Not Started or Busy*** User has no Working workday or another open work interval. System displays MSG30 or MSG31. The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-130, GBR-136, GBR-137, GBR-138 |  |  |

### **11.8 UC-109 Update Task Progress** {#11.8-uc-109-update-task-progress}

| UC ID and Name | UC-109 Update Task Progress |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Operations Manager | Secondary Actors | N/A |
| Trigger | The executor has made progress on a task. |  |  |
| Description | Allows the assignee to record progress, results of completion criteria, notes and evidence while working. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The task is In Progress or Paused and assigned to User. |  |  |
| Postconditions | **POST-01:** Progress is updated; reaching 100% does not complete the task. |  |  |
| Normal Flow | ***Update Task Progress*** 1\.	Executor opens the task and selects Update Progress. 2\.	System displays progress, completion criteria and notes. 3\.	Executor enters progress, criterion results, notes and files and selects Save. 4\.	System validates the input and business conditions (GBR-050, GBR-016, GBR-005). 5\.	System saves the progress and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Invalid Attachment*** A file violates the policy. System displays MSG23. Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-016, GBR-050 |  |  |

### **11.9 UC-110 Pause/Resume Task** {#11.9-uc-110-pause/resume-task}

| UC ID and Name | UC-110 Pause/Resume Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Operations Manager | Secondary Actors | N/A |
| Trigger | The executor must interrupt a task or is ready to continue it. |  |  |
| Description | Allows the assignee to pause an in-progress task with a reason and resume it later; paused time is not counted as work time. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The task is In Progress or Paused and assigned to User. |  |  |
| Postconditions | **POST-01:** Pause periods are visible in the task timeline and excluded from effort (GBR-140). |  |  |
| Normal Flow | ***Pause/Resume Task*** 1\.	Executor opens the In Progress task and selects Pause. 2\.	System displays pause reasons (reference data) and a note field. 3\.	Executor selects the reason and confirms. 4\.	System validates the input and business conditions (GBR-131, GBR-005). 5\.	System changes the task to Paused and closes the work interval (GBR-138). 6\.	System saves the pause and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 1.1\_Resume*** The task is Paused and Executor selects Resume. System validates the input and business conditions (GBR-130, GBR-136, GBR-137). System changes the task to In Progress and opens a new work interval. System saves the resume and records the audit log in the same transaction (GBR-007, GBR-008). The flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | Medium |  |  |
| Frequency of Use | A few times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-130, GBR-131, GBR-136, GBR-137, GBR-138, GBR-140 |  |  |

### **11.10 UC-112 Complete Assigned Task** {#11.10-uc-112-complete-assigned-task}

| UC ID and Name | UC-112 Complete Assigned Task |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Operations Manager | Secondary Actors | N/A |
| Trigger | The executor has finished a task. |  |  |
| Description | Allows the assignee to submit a task as finished with results, evidence and handover notes, for verification. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The task is In Progress and assigned to User. |  |  |
| Postconditions | **POST-01:** The task waits for verification. |  |  |
| Normal Flow | ***Complete Assigned Task*** 1\.	Executor opens the task and selects Complete. 2\.	System displays the completion criteria, result note, evidence and handover note fields. 3\.	Executor enters the results and selects Submit. 4\.	System validates the input and business conditions (GBR-132, GBR-016, GBR-005). 5\.	System changes the task from In Progress to Pending Verification, sets the actual end and closes the work interval (GBR-138). 6\.	System saves the results and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the Operations Manager for verification (UC-105) (GBR-010). 8\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Mandatory Criteria Missing*** A mandatory criterion has no result. System lists them (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-016, GBR-132, GBR-138 |  |  |

### **11.11 UC-113 Review Task Workload and Time Logs** {#11.11-uc-113-review-task-workload-and-time-logs}

| UC ID and Name | UC-113 Review Task Workload and Time Logs |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | A user needs to review workload and recorded working time. |  |  |
| Description | Allows the Operations Manager and Housekeeping Supervisor to review task workload and time logs by employee, status, priority and deadline. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***Review Task Workload and Time Logs*** 1\.	User opens the Workload screen. 2\.	System displays per employee: open tasks, overdue tasks, tasks closed in the period, total effort from closed work intervals and provisional open time (GBR-140, GBR-135), sorted by employee name (GBR-015). 3\.	User filters by department, employee, status, priority, deadline and period or searches by keyword. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	User selects an employee. 6\.	System displays the employee's tasks and time log for the period; shift time is shown separately from task time (GBR-140). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | A few times per week. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-135, GBR-140 |  |  |

## **12\. Work-Time & Workday Tracking (FE-12)** {#12.-work-time-&-workday-tracking-(fe-12)}

### **12.1 UC-111 Record Actual Working Time** {#12.1-uc-111-record-actual-working-time}

| UC ID and Name | UC-111 Record Actual Working Time |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Maintenance Supervisor, Operations Manager | Secondary Actors | N/A |
| Trigger | A user needs to review recorded working time or correct a wrong time record. |  |  |
| Description | Allows executors to review the working time recorded automatically for their work items and request corrections; the Operations Manager applies justified corrections. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Time records come from system events; corrections are traceable. |  |  |
| Normal Flow | ***Record Actual Working Time*** 1\.	Executor opens My Time Log. 2\.	System displays the user's work intervals for the selected day (task, cleaning, rework, incident, maintenance occurrence; start, end, duration) and the workday total (GBR-138, GBR-140). 3\.	Executor selects an interval that is wrong and selects Request Correction. 4\.	Executor enters the proposed start/end and the reason and selects Submit. 5\.	System validates the input and business conditions (GBR-139, GBR-012, GBR-014). 6\.	System saves the correction request as Pending and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the Operations Manager (GBR-010). 8\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | ***Step 1.1\_Apply Correction*** Operations Manager opens a Pending correction request. System displays the original interval, proposed values and overlapping intervals. Operations Manager approves (optionally adjusting values) or rejects with a reason. System validates the input and business conditions (GBR-139, GBR-013, GBR-014). System updates the interval (keeping old values) and sets the request Applied, or sets it Rejected. System saves the decision and records the audit log in the same transaction (GBR-007, GBR-008). System sends an in-app notification to the executor (GBR-010). The flow ends. |  |  |
| Exceptions | ***Step 5.1\_Overlap or Invalid Time*** The proposed interval overlaps another or ends before it starts. System displays MSG03 (GBR-139). Return to step 4 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Daily; working time is recorded automatically and reviewed or corrected when needed. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-012, GBR-013, GBR-014, GBR-138, GBR-139, GBR-140 |  |  |

### **12.2 UC-138 Manage Operational Workday and Shift Records** {#12.2-uc-138-manage-operational-workday-and-shift-records}

| UC ID and Name | UC-138 Manage Operational Workday and Shift Records |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | Shifts and shift assignments of a branch must be planned or changed. |  |  |
| Description | Allows the Operations Manager to define shifts per department and role and assign employees to shifts by date, for operational coordination (not payroll). |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: Employees can start their workday for assigned shifts (UC-139). Data is not used for payroll (GBR-017). |  |  |
| Normal Flow | ***Manage Operational Workday and Shift Records*** 1\.	Operations Manager opens Work Schedule. 2\.	System displays the shift definitions, the weekly roster and the calendar with public holidays of the branch. 3\.	Operations Manager creates or edits a shift definition (department, role, name, start, end, capacity), or selects a shift, employees and dates to assign (UC-163). 4\.	System validates the input and business conditions (GBR-141, GBR-188, GBR-003, GBR-004, GBR-005). 5\.	System saves the shifts and assignments and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System sends an in-app notification to the affected employees (GBR-010). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Cancel Assignment*** Operations Manager selects a Planned assignment, enters the reason and selects Cancel (GBR-012). System sets it Cancelled (kept in history). Return to step 5 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Overlapping Assignment*** An employee would have overlapping shifts, or the shift capacity is reached. System displays the conflict (MSG03, GBR-141, GBR-188). Return to step 3 of the normal flow. ***Step 4.2\_Definition In Use*** The shift already has assignments and its department, role or time is changed. System rejects the change (MSG03, GBR-141). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Weekly, when shifts are planned. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-005, GBR-007, GBR-008, GBR-012, GBR-017, GBR-141, GBR-188 |  |  |

### **12.3 UC-139 Record Workday Start and End** {#12.3-uc-139-record-workday-start-and-end}

| UC ID and Name | UC-139 Record Workday Start and End |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Reception, Storekeeper | Secondary Actors | N/A |
| Trigger | An employee starts or ends the workday. |  |  |
| Description | Allows an employee to record the start and end of the workday/shift; workday time is kept separate from task time recorded in UC-111. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Workday start/end are recorded; task time remains separate (GBR-140). |  |  |
| Normal Flow | ***Record Workday Start and End*** 1\.	User opens Work Schedule and selects Start on today's planned shift. 2\.	System shows the shift time and the supplies to be allocated for Housekeeping Staff. 3\.	User confirms. 4\.	System validates the input and business conditions (GBR-142). 5\.	System changes the assignment to Working with start time \= server time (GBR-014); for Housekeeping Staff it allocates the shift supplies (UC-152). 6\.	System saves the workday and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). 8\.	At the end of the shift User selects End Shift. 9\.	System validates the input and business conditions (GBR-143, GBR-174). 10\.	System returns the remaining supplies (Housekeeping Staff, UC-090), sets the end time and changes the assignment to Ended. 11\.	System saves the workday end and records the audit log in the same transaction (GBR-007, GBR-008). 12\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 8.1\_Shift Ends Automatically*** User is not Housekeeping Staff and the scheduled end time has passed. System ends the shift at the scheduled time (UC-164). The flow ends. |  |  |
| Exceptions | ***Step 4.1\_No Shift Assignment*** User has no planned shift today or the shift has not started or has already ended. System displays MSG40 (GBR-142). The flow ends. ***Step 4.2\_Already Working*** User already has a Working shift. System displays MSG03. The flow ends. ***Step 9.1\_Open Work*** Housekeeping Staff still has open work, reserved supplies or an open refill request. System displays the reason (MSG34, GBR-174). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Twice per employee per workday (start and end). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-006, GBR-007, GBR-008, GBR-014, GBR-142, GBR-143, GBR-174, GBR-189 |  |  |

### **12.4 UC-140 Manage Operational Shift Handover** {#12.4-uc-140-manage-operational-shift-handover}

| UC ID and Name | UC-140 Manage Operational Shift Handover |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Staff, Maintenance Supervisor, Operations Manager, Storekeeper, Housekeeping Supervisor | Secondary Actors | Receiving employee |
| Trigger | A shift ends and open work must be passed to the next shift. |  |  |
| Description | Allows an employee ending a shift to hand over open work and notes to the next person, who acknowledges or rejects the handover. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** User has a Working workday. |  |  |
| Postconditions | **POST-01:** The receiver is formally aware of open work; the snapshot stays unchanged. |  |  |
| Normal Flow | ***Manage Operational Shift Handover*** 1\.	User selects Shift Handover. 2\.	System prepares a snapshot of User's open items: tasks, cleaning/rework tasks, incidents, internal requests and, for leads, unready rooms (GBR-144). 3\.	User selects the receiver (an employee of the same department on the next shift), adds notes per item and general notes, and selects Submit. 4\.	System validates the input and business conditions (GBR-144, GBR-004). 5\.	System creates the handover as Pending Acknowledgment with the snapshot. 6\.	System saves the handover and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the receiver (GBR-010). 8\.	Receiver opens the handover, reviews the items and selects Acknowledge. 9\.	System changes the handover to Acknowledged and records the time (GBR-144). 10\.	System saves the acknowledgment and records the audit log in the same transaction (GBR-007, GBR-008). 11\.	System sends an in-app notification to the sender and the Operations Manager (GBR-010). 12\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 8.1\_Reject Handover*** The receiver finds it incomplete. Receiver selects Reject and enters the reason (GBR-012). System changes the handover to Rejected and notifies the sender, who may resubmit a new version. The flow ends. ***Step 9.1\_Reassign Items*** A lead wants an item to be done by the receiver. The lead uses the corresponding assign use case (UC-030, UC-104, UC-115); the handover itself does not change assignees (GBR-144). Return to step 10 of the normal flow. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Once per shift change. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-007, GBR-008, GBR-010, GBR-012, GBR-144 |  |  |

### **12.5 UC-163 Assign Shifts in Batch** {#12.5-uc-163-assign-shifts-in-batch}

| UC ID and Name | UC-163 Assign Shifts in Batch |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | The roster of a week or month must be prepared. |  |  |
| Description | Allows the Operations Manager to assign several employees to one shift on several dates of one month or week, with warnings for working hours and holidays. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: All assignments are created, or none. |  |  |
| Normal Flow | ***Assign Shifts in Batch*** 1\.	Operations Manager selects a shift and dates on the calendar. 2\.	System displays the remaining capacity per date and the eligible employees with hour warnings (GBR-188). 3\.	Operations Manager selects employees, confirms the hour warnings and public holidays and selects Assign. 4\.	System validates the input and business conditions (GBR-188, GBR-141, GBR-005, GBR-006). 5\.	System creates all assignments as Planned (GBR-188). 6\.	System saves the assignments and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Capacity or Overlap*** The capacity is reached or an employee is not eligible or already assigned. System displays the reason and creates nothing (MSG03). Return to step 3 of the normal flow. ***Step 4.2\_Confirmation Missing*** Hour warnings or holidays are not confirmed. System asks for the confirmation (MSG41). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Weekly. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-141, GBR-188 |  |  |

### **12.6 UC-164 End Shift Automatically** {#12.6-uc-164-end-shift-automatically}

| UC ID and Name | UC-164 End Shift Automatically |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | System | Secondary Actors | N/A |
| Trigger | The scheduled end time of a Working shift has passed. |  |  |
| Description | Ends the shift of employees other than Housekeeping Staff at the scheduled end time; Housekeeping Staff end their shift explicitly (UC-154). |  |  |
| Preconditions | PRE-01: The shift is Working and its role is not Housekeeping Staff. |  |  |
| Postconditions | POST-01: The shift is Ended at the scheduled time and the automatic end is recorded. |  |  |
| Normal Flow | ***End Shift Automatically*** 1\.	System checks Working shifts periodically and whenever the schedule is opened (GBR-189). 2\.	System sets the end time to the scheduled end and changes the assignment to Ended. 3\.	System records the automatic end in the audit log (GBR-008). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | N/A |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Automatic. |  |  |
| Business Rules | GBR-007, GBR-008, GBR-014, GBR-189 |  |  |

### **12.7 UC-165 View Personal Attendance Summary** {#12.7-uc-165-view-personal-attendance-summary}

| UC ID and Name | UC-165 View Personal Attendance Summary |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Reception, Storekeeper | Secondary Actors | N/A |
| Trigger | An employee needs to check their own attendance. |  |  |
| Description | Allows an employee to view their completed shifts and worked hours for the current periods. The figures are operational and are not used for payroll (GBR-017). |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: No personal data is changed. |  |  |
| Normal Flow | ***View Personal Attendance Summary*** 1\.	User opens Work Schedule. 2\.	System displays, per period, the number of completed shifts, worked hours and the shift in progress, calculated from the recorded start and end times (GBR-140). 3\.	User changes the branch or refreshes. 4\.	System updates the figures. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | N/A |  |  |
| Priority | Low |  |  |
| Frequency of Use | Daily. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-014, GBR-017, GBR-140 |  |  |

## **13\. Internal Request Management (FE-13)** {#13.-internal-request-management-(fe-13)}

### **13.1 UC-114 Create Internal Request** {#13.1-uc-114-create-internal-request}

| UC ID and Name | UC-114 Create Internal Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Reception, Storekeeper | Secondary Actors | N/A |
| Trigger | A department needs support from another department. |  |  |
| Description | Allows an employee to send a non-material request to another department (e.g. extra towels delivered to a room, move furniture for an event, fix a lobby display) with type, priority and desired deadline. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: The receiving department or user decides on the request (UC-115/UC-116). |  |  |
| Normal Flow | ***Create Internal Request*** 1\.	User opens Internal Requests and selects Create. 2\.	System displays the form: request type, receiving department or receiving user (as allowed by the type), title, description, priority, desired deadline. 3\.	User enters the information, saves the request and selects Submit. 4\.	System validates the input and business conditions (GBR-145, GBR-190, GBR-003, GBR-004, GBR-014). 5\.	System creates the request for the receiving department, or directly as Pending Acceptance for the receiving user. 6\.	System saves the request and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the receiving user (UC-124) (GBR-010). 8\.	System displays a success message (MSG09). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Type Not Allowed*** The user's role may not send this request type, or the recipient is not allowed by the type. System displays MSG03 (GBR-190). Return to step 3 of the normal flow. ***Step 4.2\_Invalid Data*** System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-004, GBR-007, GBR-008, GBR-010, GBR-014, GBR-145, GBR-190 |  |  |

### **13.2 UC-115 Route and Assign Internal Request** {#13.2-uc-115-route-and-assign-internal-request}

| UC ID and Name | UC-115 Route and Assign Internal Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper | Secondary Actors | N/A |
| Trigger | An accepted internal request needs a handler, or the request belongs to another department. |  |  |
| Description | Allows the receiving Operations Manager to route a request to the right department, or to assign/reassign the handler of an accepted request. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: User holds the department authority of the receiving department. |  |  |
| Postconditions | **POST-01:** The request has one handler responsible for it. |  |  |
| Normal Flow | ***Route and Assign Internal Request*** 1\.	User opens the submitted request. 2\.	System displays the request, its history and the eligible handlers. 3\.	User routes the request to the receiving department and selects a handler, then selects Assign. 4\.	System validates the input and business conditions (GBR-147, GBR-148, GBR-004, GBR-005). 5\.	System sets the handler; the request is Pending Acceptance until the handler accepts it. 6\.	System saves the assignment and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the handler (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Route to Another Department*** The request belongs to another department. User selects the target department (GBR-147). System changes the receiving department. System saves the routing and records the audit log in the same transaction (GBR-007, GBR-008). The flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-005, GBR-007, GBR-008, GBR-010, GBR-012, GBR-147, GBR-148 |  |  |

### **13.3 UC-116 Accept/Reject Internal Request** {#13.3-uc-116-accept/reject-internal-request}

| UC ID and Name | UC-116 Accept/Reject Internal Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper | Secondary Actors | N/A |
| Trigger | An internal request arrives at the receiving user. |  |  |
| Description | Allows the receiving handler to accept or reject a request. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The request is Pending Acceptance and User is its handler. |  |  |
| Postconditions | **POST-01:** The request is Accepted (then assigned) or Rejected. |  |  |
| Normal Flow | ***Accept/Reject Internal Request*** 1\.	Handler opens the request. 2\.	System displays the request details. 3\.	Handler selects Accept. 4\.	System validates the input and business conditions (GBR-146, GBR-005). 5\.	System changes the request to Accepted. 6\.	System sends an in-app notification to the requester (UC-125) (GBR-010). 7\.	System saves the decision and records the audit log in the same transaction (GBR-007, GBR-008). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Reject*** The request cannot be served. Handler selects Reject and enters the reason (GBR-146, GBR-012). System changes the request to Rejected. System sends an in-app notification to the requester (GBR-010). System saves the decision and records the audit log in the same transaction (GBR-007, GBR-008). System displays MSG19; the flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-014, GBR-146 |  |  |

### **13.4 UC-117 Update Internal Request Progress** {#13.4-uc-117-update-internal-request-progress}

| UC ID and Name | UC-117 Update Internal Request Progress |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper | Secondary Actors | N/A |
| Trigger | The handler makes progress on an internal request. |  |  |
| Description | Allows the handler to update progress, notes and results, and report issues affecting the deadline. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02: The request is In Progress and User is its handler or the receiving handler.** |  |  |
| Postconditions | **POST-01:** Progress is visible to the requester; the request stays In Progress. |  |  |
| Normal Flow | ***Update Internal Request Progress*** 1\.	User opens the request and selects Update Progress. 2\.	System displays progress, notes, linked work and attachments. 3\.	User enters progress, notes or files and selects Save. 4\.	System validates the input and business conditions (GBR-149, GBR-050, GBR-016, GBR-005). 5\.	System saves the progress and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System sends an in-app notification to the requester when progress reaches 100% (ready for completion) (GBR-010). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Change Deadline*** The receiving handler changes the deadline. Operations Manager enters the new deadline and reason (GBR-149). Return to step 4 of the normal flow. |  |  |
| Exceptions | ***Step 4.1\_Not Allowed to Change Deadline*** A handler who is not the Operations Manager changes the deadline. System displays MSG02. Return to step 3 of the normal flow. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-016, GBR-050, GBR-149 |  |  |

### **13.5 UC-118 Create Linked Operational Work** {#13.5-uc-118-create-linked-operational-work}

| UC ID and Name | UC-118 Create Linked Operational Work |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper | Secondary Actors | N/A |
| Trigger | An internal request needs operational work to be carried out. |  |  |
| Description | Allows the receiving side to create or link the operational work needed to fulfil a request (cleaning task, incident, material request or operational task). |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The request is Accepted or In Progress. |  |  |
| Postconditions | **POST-01:** Linked work is traceable from the request; the request is not closed automatically. |  |  |
| Normal Flow | ***Create Linked Operational Work*** 1\.	User opens the request and selects Linked Work. 2\.	System displays linked records and the options Link Existing or Create New (cleaning task, incident, material request, operational task). 3\.	User selects Create New and the record type. 4\.	System opens the target use case (UC-028, UC-049, UC-091 or UC-102) prefilled from the request; permissions of that use case apply (GBR-150, GBR-002). 5\.	After the record is saved, System links it to the request and marks whether it is mandatory for completion. 6\.	System saves the link and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 3.1\_Link Existing Record*** User selects Link Existing. System lists open records of the selected type in the branch that User can view. User selects one; return to Step 6\. |  |  |
| Exceptions | ***Step 4.1\_No Permission for Target*** User lacks the permission of the target use case (e.g. an Operations Manager creating a cleaning task). System displays MSG02 and suggests linking an existing record or asking the responsible role (GBR-150). Return to step 2 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | A few times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-150 |  |  |

### **13.6 UC-119 Record Request Handover** {#13.6-uc-119-record-request-handover}

| UC ID and Name | UC-119 Record Request Handover |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper | Secondary Actors | Designated new handler |
| Trigger | The handler of an internal request can no longer handle it. |  |  |
| Description | Allows the current handler to hand over a request to another handler (staff change or shift change); responsibility moves only after acknowledgment. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The request is In Progress and User is its handler. |  |  |
| Postconditions | **POST-01:** The request always has exactly one responsible handler. |  |  |
| Normal Flow | ***Record Request Handover*** 1\.	Handler opens the request and selects Hand Over. 2\.	System displays eligible handlers of the branch. 3\.	Handler selects the new handler, enters the reason and selects Submit. 4\.	System validates the input and business conditions (GBR-151, GBR-004, GBR-012). 5\.	System records a handover offer; the current handler stays responsible (GBR-151). 6\.	System saves the handover and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the designated new handler (GBR-010). 8\.	New handler opens the request and selects Accept. 9\.	System sets the new handler on the request. 10\.	System saves the acceptance and records the audit log in the same transaction (GBR-007, GBR-008). 11\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 8.1\_Reject Handover*** The new handler cannot take it. New handler selects Reject with a reason; System sets the handover Rejected; the previous handler remains (GBR-151). The flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | Medium |  |  |
| Frequency of Use | A few times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-004, GBR-007, GBR-008, GBR-010, GBR-151 |  |  |

### **13.7 UC-120 Complete Internal Request** {#13.7-uc-120-complete-internal-request}

| UC ID and Name | UC-120 Complete Internal Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper | Secondary Actors | Requester (confirmation) |
| Trigger | The work of an internal request has been finished. |  |  |
| Description | Allows the handler to report that a request is fulfilled; the requester confirms the result, which closes the request. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The request is In Progress and User is its handler. |  |  |
| Postconditions | POST-01: The request is Closed after the requester's confirmation; the requester may reopen it. |  |  |
| Normal Flow | ***Complete Internal Request*** 1\.	Handler opens the request and selects Complete. 2\.	Handler enters the result note and confirms. 3\.	System validates the input and business conditions (GBR-152, GBR-005). 4\.	System changes the request from In Progress to Completed. 5\.	System sends an in-app notification to the requester (UC-125) (GBR-010). 6\.	Requester opens the request and selects Confirm. 7\.	System changes the request from Completed to Closed (GBR-152). 8\.	System saves the closure and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 3.1\_Invalid Status*** The request is not In Progress. System displays MSG24. The flow ends. ***Step 3.2\_Open Mandatory Work or Pending Handover*** Linked mandatory work is not closed or a handover is pending. System lists them (MSG34, GBR-152). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-010, GBR-152 |  |  |

### **13.8 UC-121 Reopen Internal Request** {#13.8-uc-121-reopen-internal-request}

| UC ID and Name | UC-121 Reopen Internal Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Reception, Storekeeper | Secondary Actors | N/A |
| Trigger | The result of a closed internal request is unsatisfactory. |  |  |
| Description | Allows the requester to reopen a completed or closed request when the result is unsatisfactory. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: The request is Completed or Closed and User is its requester. |  |  |
| Postconditions | **POST-01:** The request is In Progress again. |  |  |
| Normal Flow | ***Reopen Internal Request*** 1\.	User opens the request and selects Reopen. 2\.	System displays the result and the reopen window (GBR-153). 3\.	User enters what is unsatisfactory and selects Reopen. 4\.	System validates the input and business conditions (GBR-153, GBR-012). 5\.	System changes the request from Closed to In Progress with the last handler; previous results and handovers are kept. 6\.	System saves the reopening and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the handler and the receiving handler (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Window Expired*** The request was closed more than SYS-PAR-18 days ago. System displays MSG03 and suggests a new request (UC-114). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Rarely; only when a closed problem occurs again. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-012, GBR-153 |  |  |

### **13.9 UC-122 Escalate Overdue Internal Request** {#13.9-uc-122-escalate-overdue-internal-request}

| UC ID and Name | UC-122 Escalate Overdue Internal Request |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | An internal request is overdue or at risk of being overdue. |  |  |
| Description | Allows the Operations Manager to intervene on an overdue or at-risk request: change priority or deadline, reroute it or change its handler. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** The request is not Closed, Rejected or Cancelled and is overdue or at risk (GBR-156). |  |  |
| Postconditions | **POST-01:** The escalation is closed automatically when the request is closed. |  |  |
| Normal Flow | ***Escalate Overdue Internal Request*** 1\.	Operations Manager opens Overdue Requests (or the overdue alert) and selects a request. 2\.	System displays age, deadline, handler, progress and history. 3\.	Operations Manager selects Escalate and enters the action: new priority, new deadline, new receiving department or new handler, plus the reason. 4\.	System validates the input and business conditions (GBR-155, GBR-012, GBR-005). 5\.	System creates an Open escalation and applies the selected changes. 6\.	System saves the escalation and changes and records the audit log in the same transaction (GBR-007, GBR-008). 7\.	System sends an in-app notification to the requester, the receiving handler and the handler; the alert requires acknowledgment (GBR-010). 8\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Not Eligible or Already Escalated*** The request is not overdue/at risk or already has an Open escalation. System displays MSG03 (GBR-155). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Occasionally; when a request becomes overdue. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-007, GBR-008, GBR-010, GBR-012, GBR-155, GBR-156 |  |  |

### **13.10 UC-123 View Internal Request History** {#13.10-uc-123-view-internal-request-history}

| UC ID and Name | UC-123 View Internal Request History |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Reception, Storekeeper | Secondary Actors | N/A |
| Trigger | A user needs to follow internal requests. |  |  |
| Description | Allows users to look up internal requests they sent, received or handle, with status, handler and history; the Operations Manager and Owner view requests read-only (GBR-191). It is the base list for handling internal requests (UC-115 to UC-121) and the unified request workspace (UC-166). |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed except a withdrawal. |  |  |
| Normal Flow | ***View Internal Request History*** 1\.	User opens the Internal Requests screen. 2\.	System displays requests visible to the user with status, receiving department, handler, deadline and overdue flag (GBR-156), sorted by deadline (GBR-015). 3\.	User filters by direction (sent/received), status, type, priority, department and overdue flag or searches by keyword. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	User selects a request. 6\.	System displays the timeline: routing, decisions, handlers, handovers, progress, linked work (only records User may view), escalations and result. |  |  |
| Alternative Flows | ***Step 5.1\_Withdraw Request*** The request is Pending Acceptance and User is its requester. User selects Withdraw and enters a reason (GBR-154). System changes the request to Cancelled. System saves the withdrawal and records the audit log in the same transaction (GBR-007, GBR-008). System sends an in-app notification to the receiving handler (GBR-010). The flow ends. |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-007, GBR-008, GBR-010, GBR-015, GBR-154, GBR-156 |  |  |

### **13.11 UC-161 Configure Internal Request Types** {#13.11-uc-161-configure-internal-request-types}

| UC ID and Name | UC-161 Configure Internal Request Types |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | A type of internal request must be added or changed. |  |  |
| Description | Allows the Operations Manager to maintain internal request types of the branch: name, description, default department, allowed sender roles, allowed receiving departments/users and status. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: New requests follow the updated type. |  |  |
| Normal Flow | ***Configure Internal Request Types*** 1\.	Operations Manager opens Configuration and selects Internal Request Types. 2\.	System lists the types with senders, recipients and status. 3\.	Operations Manager creates or edits a type and selects Save. 4\.	System validates the input and business conditions (GBR-190, GBR-003, GBR-005). 5\.	System saves the request type and records the audit log in the same transaction (GBR-007, GBR-008). 6\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_Duplicate Name*** The name exists in the branch. System displays MSG35. Return to step 3 of the normal flow. ***Step 4.2\_Invalid Sender or Recipient*** A role may not create requests, or a recipient is not eligible. System highlights the invalid fields and shows the reason (MSG03). Return to step 3 of the normal flow. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Rarely. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-003, GBR-005, GBR-007, GBR-008, GBR-190 |  |  |

### **13.12 UC-166 Process Request Queue** {#13.12-uc-166-process-request-queue}

| UC ID and Name | UC-166 Process Request Queue |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Maintenance Supervisor, Storekeeper, Operations Manager, Housekeeping Staff, Reception | Secondary Actors | N/A |
| Trigger | A request is waiting in the queue of the user's role. |  |  |
| Description | Allows users to see all requests they created or that wait for their role in one workspace (refill, replenishment, room issues, internal requests), to claim or release a request and to open the permitted action. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). PRE-02: To claim a request User is on shift and holds the queue role (GBR-176). |  |  |
| Postconditions | POST-01: A request has at most one handler; the timeline shows every step. |  |  |
| Normal Flow | ***Process Request Queue*** 1\.	User opens Internal Requests and selects a queue (mine, waiting for me, all). 2\.	System displays the requests with type, status, queue, handler and update time (GBR-015). 3\.	User selects a request. 4\.	System displays its items, timeline and the actions permitted for the user. 5\.	User selects Claim. 6\.	System validates the input and business conditions (GBR-176, GBR-005, GBR-006). 7\.	System sets User as the handler. 8\.	System saves the claim and records the audit log in the same transaction (GBR-007, GBR-008). 9\.	System displays a success message (MSG08). |  |  |
| Alternative Flows | ***Step 5.1\_Release*** User is the handler and selects Release. System clears the handler so that another user can claim the request; the flow ends. |  |  |
| Exceptions | ***Step 6.1\_Already Claimed*** Another valid handler has claimed the request. System displays MSG24 (GBR-176). The flow ends. |  |  |
| Priority | High |  |  |
| Frequency of Use | Many times per shift. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-005, GBR-006, GBR-007, GBR-008, GBR-015, GBR-176, GBR-191 |  |  |

## **14\. Notification & Operational Dashboard (FE-14)** {#14.-notification-&-operational-dashboard-(fe-14)}

### **14.1 UC-124 Receive Assignment Notifications** {#14.1-uc-124-receive-assignment-notifications}

| UC ID and Name | UC-124 Receive Assignment Notifications |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper, Reception | Secondary Actors | N/A |
| Trigger | A work item is assigned, reassigned or handed over to the user. |  |  |
| Description | Allows users to receive notifications about new or changed assignments of work to them. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** A business event listed below has been committed and User is a recipient. |  |  |
| Postconditions | **POST-01:** User is informed; the source record is not changed by reading the notification (GBR-011). |  |  |
| Normal Flow | ***Receive Assignment Notifications*** 1\.	System creates an in-app notification for each recipient when one of these events is committed: cleaning or rework task assigned/reassigned (UC-028 to UC-030, UC-046), operational task assigned (UC-104), internal request assigned to a user (UC-114, UC-115), handover offered (UC-119, UC-140), request routed to the user's queue (UC-100, UC-153) (GBR-010). 2\.	System shows the unread badge and the notification in the user's list. 3\.	User selects the notification. 4\.	System re-checks User's permission and opens the source record (GBR-157). 5\.	System marks the notification as Read (GBR-159). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 3.1\_Source No Longer Accessible*** User's permission or scope on the source record has changed. System shows the notification text but denies opening the record (MSG02, GBR-157). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Automatically, every time the triggering event occurs (many times per day). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-010, GBR-011, GBR-157, GBR-159 |  |  |

### **14.2 UC-125 Receive Approval Notifications** {#14.2-uc-125-receive-approval-notifications}

| UC ID and Name | UC-125 Receive Approval Notifications |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper, Reception | Secondary Actors | N/A |
| Trigger | A request involving the user is submitted, approved, rejected or returned. |  |  |
| Description | Allows users to receive notifications about decisions on their submissions. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** A business event listed below has been committed and User is a recipient. |  |  |
| Postconditions | **POST-01:** User is informed; the source record is not changed by reading the notification (GBR-011). |  |  |
| Normal Flow | ***Receive Approval Notifications*** 1\.	System creates an in-app notification for each recipient when one of these events is committed: material request submitted, approved, rejected, returned for information or closed (UC-091, UC-094, UC-095), request workflow approved, issued, received or rejected (UC-101, UC-153, UC-155), transfer request decided (UC-160), task verified or reopened (UC-105, UC-106), internal request completed (UC-120) (GBR-010). 2\.	System shows the unread badge and the notification in the user's list. 3\.	User selects the notification. 4\.	System re-checks User's permission and opens the source record (GBR-157). 5\.	System marks the notification as Read (GBR-159). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 3.1\_Source No Longer Accessible*** User's permission or scope on the source record has changed. System shows the notification text but denies opening the record (MSG02, GBR-157). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Automatically, every time the triggering event occurs (many times per day). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-010, GBR-011, GBR-157, GBR-159 |  |  |

### **14.3 UC-126 Receive Inspection and Incident Alerts** {#14.3-uc-126-receive-inspection-and-incident-alerts}

| UC ID and Name | UC-126 Receive Inspection and Incident Alerts |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper | Secondary Actors | N/A |
| Trigger | An inspection fails, a room issue is reported or it needs an action of the user's role. |  |  |
| Description | Allows users to receive alerts about failed inspections and room issues that affect room readiness. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** A business event listed below has been committed and User is a recipient. |  |  |
| Postconditions | **POST-01:** User is informed; the source record is not changed by reading the notification (GBR-011). |  |  |
| Normal Flow | ***Receive Inspection and Incident Alerts*** 1\.	System creates an in-app notification for each recipient when one of these events is committed: inspection failed (UC-045), room issue reported (UC-156), repair requested (UC-157), room material requested (UC-158), remedy reported or reinspection failed (UC-159) (GBR-010). 2\.	System shows the unread badge and the notification in the user's list. 3\.	User selects the notification. 4\.	System re-checks User's permission and opens the source record (GBR-157). 5\.	System marks the notification as Read (GBR-159). |  |  |
| Alternative Flows | ***Step 5.1\_Acknowledgment Required*** The alert is a Critical incident or an escalation. System keeps the alert highlighted until User acknowledges it (UC-130) (GBR-159). The flow ends. |  |  |
| Exceptions | ***Step 3.1\_Source No Longer Accessible*** User's permission or scope on the source record has changed. System shows the notification text but denies opening the record (MSG02, GBR-157). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Automatically, every time the triggering event occurs (many times per day). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-010, GBR-011, GBR-157, GBR-159 |  |  |

### **14.4 UC-127 Receive Overdue Work Alerts** {#14.4-uc-127-receive-overdue-work-alerts}

| UC ID and Name | UC-127 Receive Overdue Work Alerts |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Housekeeping Supervisor, Operations Manager, Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | The scheduled check (JOB-01) finds work that is overdue or at risk. |  |  |
| Description | Allows responsible users to receive alerts for overdue cleaning tasks, incidents, operational tasks and internal requests. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** A business event listed below has been committed and User is a recipient. |  |  |
| Postconditions | **POST-01:** User is informed; the source record is not changed by reading the notification (GBR-011). |  |  |
| Normal Flow | ***Receive Overdue Work Alerts*** 1\.	System creates an in-app notification for each recipient when one of these events is committed: the scheduled check (every SYS-PAR-15 minutes) finds a record entering the overdue or at-risk state (GBR-158, GBR-055, GBR-080, GBR-135, GBR-156); recipients: Housekeeping Supervisor for cleaning/rework, Maintenance Supervisor for incidents and maintenance, Operations Manager for operational tasks, Operations Manager for escalated items (GBR-010). 2\.	System shows the unread badge and the notification in the user's list. 3\.	User selects the notification. 4\.	System re-checks User's permission and opens the source record (GBR-157). 5\.	System marks the notification as Read (GBR-159). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 3.1\_Source No Longer Accessible*** User's permission or scope on the source record has changed. System shows the notification text but denies opening the record (MSG02, GBR-157). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Automatically, at each scheduled check (every 5 minutes) when the condition is met. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-010, GBR-011, GBR-055, GBR-080, GBR-135, GBR-156, GBR-157, GBR-158, GBR-159 |  |  |

### **14.5 UC-128 Receive Low Stock Alerts** {#14.5-uc-128-receive-low-stock-alerts}

| UC ID and Name | UC-128 Receive Low Stock Alerts |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Storekeeper | Secondary Actors | N/A |
| Trigger | A stock movement, a minimum level change or the scheduled check (JOB-02) finds stock below the minimum level. |  |  |
| Description | Allows the Storekeeper to receive alerts when an item falls below its minimum stock in the branch warehouse. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). **PRE-02:** A business event listed below has been committed and User is a recipient. |  |  |
| Postconditions | **POST-01:** User is informed; the source record is not changed by reading the notification (GBR-011). |  |  |
| Normal Flow | ***Receive Low Stock Alerts*** 1\.	System creates an in-app notification for each Storekeeper of the branch when the available quantity of an item is below its minimum level, at the time of the stock movement or by the scheduled check (GBR-158, GBR-094) (GBR-010). 2\.	System shows the unread badge and the notification in the user's list. 3\.	User selects the notification. 4\.	System re-checks User's permission and opens the source record (GBR-157). 5\.	System marks the notification as Read (GBR-159). |  |  |
| Alternative Flows | ***Step 5.1\_Replenish*** User opens the alert and continues with Create Replenishment Request (UC-100). The flow ends. |  |  |
| Exceptions | ***Step 3.1\_Source No Longer Accessible*** User's permission or scope on the source record has changed. System shows the notification text but denies opening the record (MSG02, GBR-157). The flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Automatically, at each scheduled check (every 5 minutes) when the condition is met. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-010, GBR-011, GBR-094, GBR-157, GBR-158, GBR-159 |  |  |

### **14.6 UC-129 View Notification Center** {#14.6-uc-129-view-notification-center}

| UC ID and Name | UC-129 View Notification Center |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator, Operations Manager, Owner, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper, Reception | Secondary Actors | N/A |
| Trigger | A user wants to review received notifications. |  |  |
| Description | Allows users to view, search and filter their notifications by type, time, priority and read status. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Notifications older than SYS-PAR-14 days are no longer listed (GBR-160). |  |  |
| Normal Flow | ***View Notification Center*** 1\.	User opens the Notification Center. 2\.	System lists the user's notifications, newest first, with type, title, time, priority and status (Unread/Read/Acknowledged) (GBR-157, GBR-015). 3\.	User filters by type, period, priority or status. 4\.	System refreshes the list. 5\.	User selects a notification to open its source record (see UC-124 to UC-128). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Continuously during each shift (many times per day). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-157, GBR-160 |  |  |

### **14.7 UC-130 Acknowledge Notifications** {#14.7-uc-130-acknowledge-notifications}

| UC ID and Name | UC-130 Acknowledge Notifications |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator, Operations Manager, Owner, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Storekeeper, Reception | Secondary Actors | N/A |
| Trigger | A user has read or must acknowledge notifications. |  |  |
| Description | Allows users to mark notifications as read (individually or all) and acknowledge alerts that require it. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Read/acknowledged status changes only the notification; the source record is unchanged (GBR-011). |  |  |
| Normal Flow | ***Acknowledge Notifications*** 1\.	User selects one or more notifications in the Notification Center. 2\.	User selects Mark as Read or Acknowledge. 3\.	System validates the input and business conditions (GBR-159, GBR-157). 4\.	System records the read time or acknowledgment time once per notification (GBR-159). 5\.	System records acknowledgments of Critical alerts and escalations in the audit log (GBR-008). 6\.	System updates the unread badge. |  |  |
| Alternative Flows | ***Step 2.1\_Mark All as Read*** User selects Mark All as Read. System marks all unread notifications as Read. Return to step 6 of the normal flow. |  |  |
| Exceptions | N/A |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Continuously during each shift (many times per day). |  |  |
| Business Rules | GBR-001, GBR-002, GBR-008, GBR-011, GBR-157, GBR-159 |  |  |

### **14.8 UC-131 View Room Readiness Dashboard** {#14.8-uc-131-view-room-readiness-dashboard}

| UC ID and Name | UC-131 View Room Readiness Dashboard |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner, Housekeeping Supervisor | Secondary Actors | N/A |
| Trigger | A manager needs an overview of room readiness. |  |  |
| Description | Allows users to monitor room readiness: number and percentage of rooms per operational status. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Room Readiness Dashboard*** 1\.	User opens the dashboard. 2\.	System calculates, at one snapshot time and within the user's scope, the number of active rooms per status (Ready, Pending Cleaning, Cleaning In Progress, Pending Inspection, Rework Required, Blocked), the Ready ratio (Ready ÷ active rooms), overdue cleaning tasks and today's first-time inspection pass rate (KPI-01 to KPI-03) (GBR-161, GBR-162). 3\.	System displays the figures with the filters and snapshot time. 4\.	User changes filters (branch, department, period). 5\.	System recalculates the dashboard. 6\.	User selects a figure to drill down to the Room Status Board (UC-027) filtered by that status. |  |  |
| Alternative Flows | ***Step 2.2\_Zero Denominator*** A ratio has no records in its denominator. System shows N/A for the ratio (GBR-161). Return to step 3 of the normal flow. |  |  |
| Exceptions | ***Step 2.1\_Incomplete Source Data*** Part of the data cannot be read. System shows available figures marked as incomplete and lists the missing sources (MSG29); missing values are not shown as 0\. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Daily; several times per day for the Operations Manager. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-161, GBR-162 |  |  |

### **14.9 UC-132 View Task Workload Dashboard** {#14.9-uc-132-view-task-workload-dashboard}

| UC ID and Name | UC-132 View Task Workload Dashboard |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner | Secondary Actors | N/A |
| Trigger | A manager needs an overview of task workload. |  |  |
| Description | Allows users to monitor task workload by status, department, employee, priority and overdue state. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Task Workload Dashboard*** 1\.	User opens the dashboard. 2\.	System calculates, at one snapshot time and within the user's scope, open tasks by status and priority, overdue tasks, tasks closed in the period, average completion time and effort from closed work intervals (KPI-04 to KPI-06) (GBR-161, GBR-162). 3\.	System displays the figures with the filters and snapshot time. 4\.	User changes filters (branch, department, period). 5\.	System recalculates the dashboard. 6\.	User selects a figure to drill down to the Workload screen (UC-113). |  |  |
| Alternative Flows | ***Step 2.2\_Zero Denominator*** A ratio has no records in its denominator. System shows N/A for the ratio (GBR-161). Return to step 3 of the normal flow. |  |  |
| Exceptions | ***Step 2.1\_Incomplete Source Data*** Part of the data cannot be read. System shows available figures marked as incomplete and lists the missing sources (MSG29); missing values are not shown as 0\. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Daily; several times per day for the Operations Manager. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-161, GBR-162 |  |  |

### **14.10 UC-133 View Incident and Maintenance Dashboard** {#14.10-uc-133-view-incident-and-maintenance-dashboard}

| UC ID and Name | UC-133 View Incident and Maintenance Dashboard |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner, Maintenance Supervisor | Secondary Actors | N/A |
| Trigger | A manager needs an overview of incidents and maintenance. |  |  |
| Description | Allows users to monitor incidents and maintenance: open incidents by severity, response and resolution times, SLA compliance, recurring incidents and preventive maintenance. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Incident and Maintenance Dashboard*** 1\.	User opens the dashboard. 2\.	System calculates, at one snapshot time and within the user's scope, open incidents by severity and status, average response and resolution time, SLA compliance ratio, reopened incidents, blocked rooms and preventive occurrences due/overdue (KPI-07 to KPI-10) (GBR-161, GBR-162). 3\.	System displays the figures with the filters and snapshot time. 4\.	User changes filters (branch, department, period). 5\.	System recalculates the dashboard. 6\.	User selects a figure to drill down to the incident or occurrence list. |  |  |
| Alternative Flows | ***Step 2.2\_Zero Denominator*** A ratio has no records in its denominator. System shows N/A for the ratio (GBR-161). Return to step 3 of the normal flow. |  |  |
| Exceptions | ***Step 2.1\_Incomplete Source Data*** Part of the data cannot be read. System shows available figures marked as incomplete and lists the missing sources (MSG29); missing values are not shown as 0\. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Daily; several times per day for the Operations Manager. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-161, GBR-162 |  |  |

### **14.11 UC-134 View Inventory and Material Dashboard** {#14.11-uc-134-view-inventory-and-material-dashboard}

| UC ID and Name | UC-134 View Inventory and Material Dashboard |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner, Storekeeper | Secondary Actors | N/A |
| Trigger | A manager needs an overview of inventory and material requests. |  |  |
| Description | Allows users to monitor inventory: items below minimum, stock movements, pending material requests and open replenishment. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed. |  |  |
| Normal Flow | ***View Inventory and Material Dashboard*** 1\.	User opens the dashboard. 2\.	System calculates, at one snapshot time and within the user's scope, items below minimum per warehouse, stock received/issued in the period by item group, outstanding approved quantities not yet issued, open replenishment quantities and transfer losses (KPI-11 to KPI-13) (GBR-161, GBR-162). 3\.	System displays the figures with the filters and snapshot time. 4\.	User changes filters (branch, department, period). 5\.	System recalculates the dashboard. 6\.	User selects a figure to drill down to the stock balance (UC-089), request history (UC-099) or replenishment tracking (UC-101). |  |  |
| Alternative Flows | ***Step 2.2\_Zero Denominator*** A ratio has no records in its denominator. System shows N/A for the ratio (GBR-161). Return to step 3 of the normal flow. |  |  |
| Exceptions | ***Step 2.1\_Incomplete Source Data*** Part of the data cannot be read. System shows available figures marked as incomplete and lists the missing sources (MSG29); missing values are not shown as 0\. Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Daily; several times per day for the Operations Manager. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-161, GBR-162 |  |  |

### **14.12 UC-169 View Operations Action Center** {#14.12-uc-169-view-operations-action-center}

| UC ID and Name | UC-169 View Operations Action Center |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager | Secondary Actors | N/A |
| Trigger | The Operations Manager needs to know what requires action now. |  |  |
| Description | Displays groups of records that need attention (approvals, overdue work, low stock, transfers in transit, open incidents) with links to the source records; incidents and internal requests are shown for information only (GBR-191). |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: No data is changed. |  |  |
| Normal Flow | ***View Operations Action Center*** 1\.	User opens the dashboard. 2\.	System calculates the groups at one snapshot time within the branch and displays the count and the latest records of each group (GBR-161). 3\.	User selects a record. 4\.	System opens the source record; its permission is checked there (GBR-002). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 2.1\_No Record*** A group has no record. System displays the empty state (MSG10). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Several times per day. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-161, GBR-191 |  |  |

### **14.13 UC-170 Monitor All Branches** {#14.13-uc-170-monitor-all-branches}

| UC ID and Name | UC-170 Monitor All Branches |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Owner | Secondary Actors | N/A |
| Trigger | The Owner needs an overview of all branches. |  |  |
| Description | Allows the Owner to view KPIs and lists of rooms, assets, stock and work of one or all branches, read-only. |  |  |
| Preconditions | PRE-01: User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | POST-01: No data is changed. |  |  |
| Normal Flow | ***Monitor All Branches*** 1\.	User opens the Owner overview. 2\.	System displays the KPIs per branch for the selected period (GBR-161, GBR-162). 3\.	User changes the branch or period. 4\.	System recalculates the figures. 5\.	User opens rooms, assets, stock or a report to see the details. |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 3.1\_Invalid Period*** The end date precedes the start date. System displays MSG03 (GBR-015). Return to step 3 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Daily. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-161, GBR-162, GBR-191 |  |  |

## **15\. Operational Reports & Audit History (FE-15)** {#15.-operational-reports-&-audit-history-(fe-15)}

### **15.1 UC-135 Generate and Export Operational Reports** {#15.1-uc-135-generate-and-export-operational-reports}

| UC ID and Name | UC-135 Generate and Export Operational Reports |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Operations Manager, Owner | Secondary Actors | N/A |
| Trigger | A manager needs an operational report for a period. |  |  |
| Description | Allows the Operations Manager and Owner to generate operational reports for a period, branch or department and export them. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Report data is not changed; the export is audited. |  |  |
| Normal Flow | ***Generate and Export Operational Reports*** 1\.	User opens Reports and selects a report type (RPT-01 to RPT-07, V.3.5). 2\.	System displays the report's filters with default period of SYS-PAR-20 days. 3\.	User sets the filters and selects Preview. 4\.	System validates the input and business conditions (GBR-015, GBR-162). 5\.	System generates the report at one snapshot time and displays the preview with the filters (GBR-161). 6\.	User selects Export and the format (CSV, XLSX or PDF). 7\.	System validates the input and business conditions (GBR-163). 8\.	System creates the file with the same filters and snapshot, records the export in the audit log and downloads it (GBR-163, GBR-008). 9\.	System displays a success message (MSG25). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 5.1\_No Data*** No record matches the filters. System shows an empty report with its filters (MSG10). User may still export a file with headers only. ***Step 7.1\_Too Many Rows*** The report exceeds SYS-PAR-12 rows. System refuses the export (MSG26). Return to step 3 of the normal flow. ***Step 8.1\_Export Failure*** The file cannot be created. System displays MSG27; nothing is downloaded. Return to step 6 of the normal flow. |  |  |
| Priority | Medium |  |  |
| Frequency of Use | Weekly and at the end of each month. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-008, GBR-015, GBR-161, GBR-162, GBR-163 |  |  |

### **15.2 UC-136 View Audit Logs** {#15.2-uc-136-view-audit-logs}

| UC ID and Name | UC-136 View Audit Logs |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator, Operations Manager | Secondary Actors | N/A |
| Trigger | A user needs to check who performed which actions. |  |  |
| Description | Allows the Administrator (all data) and the Operations Manager (assigned branch) to look up the history of important actions. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** Audit entries cannot be edited or deleted (GBR-164). |  |  |
| Normal Flow | ***View Audit Logs*** 1\.	User opens the Audit Log screen. 2\.	System displays audit entries with time, actor, action, entity and summary (GBR-164), sorted by time (newest first) (GBR-015). 3\.	User filters by period, actor, entity type, action and branch or searches by keyword. 4\.	System refreshes the list with matching records in the user's scope (GBR-015). 5\.	User selects an entry to open its details (UC-137). |  |  |
| Alternative Flows | N/A |  |  |
| Exceptions | ***Step 4.1\_No Matching Records*** No record matches the filters. System displays an empty list with the applied filters (MSG10). User changes the filters or the flow ends. |  |  |
| Priority | Low |  |  |
| Frequency of Use | Occasionally; when investigating an issue. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-015, GBR-164 |  |  |

### **15.3 UC-137 Inspect Record Change History** {#15.3-uc-137-inspect-record-change-history}

| UC ID and Name | UC-137 Inspect Record Change History |  |  |
| ----: | :---- | ----: | :---- |
| Primary Actors | Administrator | Secondary Actors | N/A |
| Trigger | Administrator needs to see how a record has changed. |  |  |
| Description | Allows the Administrator to inspect the detailed changes of a record: who changed what, when, with before/after values. |  |  |
| Preconditions | **PRE-01:** User has logged in and has permission for this function (GBR-001, GBR-002). |  |  |
| Postconditions | **POST-01:** No data is changed; the history screen does not allow restoring values. |  |  |
| Normal Flow | ***Inspect Record Change History*** 1\.	User opens a record's Change History, or an audit entry from UC-136. 2\.	System lists all audit entries of the record in time order with actor, action and changed fields (GBR-008). 3\.	User selects an entry. 4\.	System displays before/after values for each changed field; passwords and tokens are never recorded (GBR-008, GBR-164). |  |  |
| Alternative Flows | ***Step 2.1\_No Change Recorded*** The record has no change after creation. System shows only the creation entry. The flow ends. |  |  |
| Exceptions | N/A |  |  |
| Priority | Low |  |  |
| Frequency of Use | Occasionally; when investigating an issue. |  |  |
| Business Rules | GBR-001, GBR-002, GBR-008, GBR-164 |  |  |

# **III. Functional Requirements** {#iii.-functional-requirements}

*\[Provide descriptions about the system’s functions/screens. The screens are grouped by the system features, and even sub-features if needed, and you need to provide the screen layouts (mock-up screens) and relevant specifications if needed. Other functions (background jobs, external APIs) are provided in the last two sections (Background Job Inventory, External API Inventory)\]*

## **1\. Authentication & Role Management (FE-01)**  {#1.-authentication-&-role-management-(fe-01)-1}

### **1.1 Authentication**  {#1.1-authentication}

#### ***1.1.1 Sign In*** 

*![1.1.1.png][image27]*

**Screen / Function Description**

This screen allows All provisioned internal users to:

* Enter a username or email and password to access HotelOps.  
* Validate required credentials without disclosing whether an account exists.  
* Apply account status, lockout and temporary-password rules before creating a session.  
* Open the role-specific home page after successful authentication.

On this screen, the user can also:

* Open the Forgot Password instruction without exposing account existence.  
* Display generic credential errors and temporary-lock information when authentication fails.

**Mapped Use Cases:** UC-001 Login 

| Field Name | Description |
| :---- | :---- |
| Username / Email  | Data type: string/text input. Required. Initial value: blank. Accepts either the provisioned username or email address. Leading/trailing spaces should be trimmed before validation. The field must not be blank. Unknown account, inactive account and wrong password must return the same generic authentication error so account existence is not disclosed. Maximum length: not specified in the SRS.  |
| Password  | Data type: password/string input. Required. Initial value: blank. Characters are masked in the UI. The value is verified against the stored credential and must never be written to the audit log. Maximum length: not specified in the SRS.  |
| ***Actions and Validation Messages***  |  |
| Login  | Primary action button. Submits the credentials. The system checks required fields, credential validity, Active status and temporary lock state. After 5 consecutive failed attempts, the account is locked for 30 minutes. A successful login resets the failed-attempt counter and creates a session. |
| Forgot Password  | Link/action. Displays the same instruction for every input: the user must contact the Administrator for a password reset. The function must not reveal whether the username/email exists.  |
| Authentication Message  | Read-only inline message. Invalid username/email, wrong password and Inactive account use the same generic error. A temporarily locked account displays the unlock time. An expired temporary password instructs the user to contact the Administrator.  |

### **1.2 User Management** {#1.2-user-management}

#### ***1.2.1 User List*** 

![1.2.1.png][image28]

**UI LayoutScreen / Function Description**

This screen allows Administrator to:

* View user accounts within the Administrator's authorized scope.  
* Search and filter accounts by organizational and access attributes.  
* Sort and paginate the account list for efficient administration.  
* Open an account to review or update its profile and effective access.

On this screen, the user can also:

* Create a new internal account.  
* Activate or deactivate an eligible account while preserving historical records.

**Mapped Use Cases: UC-141 View User List; UC-004 Create User Account; UC-005 Update User Account; UC-006 Activate/Deactivate User Account; UC-011 Review User Access Permissions; UC-167 Reset Password by Email**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Search | Data type: string/text input. Optional. Initial value: blank. Searches identifying account information such as full name, username or email. Blank input means no keyword filter. Maximum length: not specified in the SRS. |
| Branch | Data type: reference/dropdown. Optional. Initial value: All Branches when the Administrator has access to multiple branches. Values are limited to branches in the Administrator's scope. |
| Department | Data type: reference/dropdown. Optional. Initial value: All Departments. When Branch is selected, available departments must belong to that branch. |
| Role | Data type: reference/dropdown or multi-select filter. Optional. Initial value: All Roles. Values come from the system role catalog. |
| Account Status | Data type: enum/dropdown. Optional. Initial value: All Statuses. Allowed values: Active, Inactive; a temporarily locked Active account may be visually indicated as Temporarily Locked. |
| ***User List***  |  |
| User Table | Read-only table. Recommended columns: Full Name, Username, Email, Branch/Department, Role(s), Account Status. Only records in the Administrator's authorized scope are returned. Lists are paginated with a default page size of 20 rows and a maximum of 100 rows per page. |
| Sort | Column-header action where supported. Sorts the list while using the record identifier as the tie-breaker for deterministic ordering. |
| Pagination | List navigation. Default page size: 20 rows; maximum: 100 rows per page. |
| ***Actions***  |  |
| Create Account | Action button/link. Opens User Detail in create mode. |
| View / Edit | Row action. Opens the selected User Detail. |
| Activate / Deactivate | Row or detail action. Deactivation is blocked when the target is the current Administrator account, the last active Administrator, or still has open assigned work. Deactivation requires confirmation and a reason of at least 10 characters. |

#### ***1.2.2 User Detail (Screen 9\)***

**UI Layout**

![1.2.2.png][image29]

**Screen / Function Description**

This screen allows Administrator to:

1. Create an internal staff account with an initial temporary password and maintain its personal information.  
2. Assign branch/department scope and one or more roles.  
3. Review the roles and operational scope that are in effect.  
4. Reset a forgotten password by sending a temporary password to the stored email.

On this screen, the user can also:

5. Activate or deactivate an account when business constraints are satisfied.  
6. Preserve historical references to deactivated users.

**Mapped Use Cases: UC-004 Create User Account; UC-005 Update User Account; UC-006 Activate/Deactivate User Account; UC-007 Assign User to Branch/Department; UC-010 Assign/Revoke User Roles; UC-011 Review User Access Permissions; UC-167 Reset Password by Email**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Account Information***  |  |
| Full Name | Data type: string/text input. Required when creating an account. Initial value: blank in create mode; current value in edit mode. Must not be blank. Maximum length: not specified in the SRS. |
| Username | Data type: string/text input. Required when creating an account. Must be unique across the whole system. Initial value: blank in create mode. Maximum length and post-creation editability are not specified in the SRS. |
| Initial Password | Data type: password input. Required in create mode. Must satisfy the password policy; temporary and valid for 24 hours. |
| Email | Data type: email/string input. Optional; required to receive a reset password. Must use a valid email format and be unique across the whole system. Initial value: blank in create mode. |
| Phone | Data type: string/tel input. Optional. Store as text so leading zeroes and formatting characters are preserved. Maximum length: not specified in the SRS. |
| Account Status | Data type: enum/read-only with controlled status actions. Allowed values: Active, Inactive. A lock is represented by locked\_until on an Active account rather than by manually editing this field. |
| ***Operational Scope and Access***  |  |
| Branch | Data type: reference/multi-select. Required according to operational scope. A user is assigned to one or more branches; only active branches can be selected. |
| Department | Data type: reference/multi-select. Required according to operational scope. Each selected department must belong to a selected branch and be active. |
| Role(s) | Data type: reference/multi-select. One or more active roles may be assigned, with a branch and an optional expiry. Revoking a role must not remove the last active Administrator. |
| Effective Permissions | Read-only. Roles and branch/department assignments in effect; the permissions and data scope of a role are shown in Role Detail. |
| ***Credential and Status Actions***  |  |
| Reset Password | Action. Requires the Administrator's own password and a reason. Sends a random temporary password valid for 24 hours to the stored email, marks the account for mandatory password change and revokes existing sessions. The password is never displayed or stored in audit logs. |
| Activate / Deactivate | Action. Deactivation requires confirmation and a reason of at least 10 characters. It is rejected for the current Administrator, the last active Administrator, or an account with unresolved assigned work. |
| Save | Primary action. Validates required fields, username/email uniqueness, Branch-Department consistency, active master data and concurrent changes before saving. |

## **2\. Hotel Structure (FE-02)** {#2.-hotel-structure-(fe-02)}

### **2.1 Room Management** {#2.1-room-management}

#### ***2.1.1 Room List*** 

**UI Layout**

![2.1.1.png][image30]

**Screen / Function Description**

This screen allows Administrator (room master data) and authorized operational users to:

7. Search and view rooms within the user's authorized branch scope.  
8. Filter rooms by floor, room type, occupancy status and readiness.  
9. Open a room to view its current status and status reason.  
10. View the capacity of each room.

On this screen, the user can also:

11. Create a new room if the user has room-management permission.  
12. Open Room Detail to update or deactivate an eligible room.

**Mapped Use Cases:** UC-020 Create Room; UC-021 Update Room Information; UC-022 Deactivate Room; UC-023 View Room Directory

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Search | Data type: string/text input. Optional. Initial value: blank. Searches room-related identifiers such as room number. Blank input means no keyword filter. |
| Branch | Data type: reference/dropdown. Optional where the user has multiple branches. Initial value: All Branches or the user's single branch. |
| Floor | Data type: reference/dropdown. Optional. Values are limited to floors in the selected branch. |
| Area | Data type: reference/dropdown. Optional. Values are limited to the selected branch/floor hierarchy. |
| Room Type | Data type: reference/dropdown. Optional. Values are limited to room types in the selected branch. |
| Operational Status | Data type: enum/dropdown. Optional. Occupancy: Available, Ready, Reserved, Occupied, Dirty, Out of Service; readiness: Ready, Pending Cleaning, Cleaning In Progress, Pending Inspection, Rework Required, Blocked, Inactive. Initial value: All. |
| Active Flag | Data type: enum/dropdown. Optional. Allowed values: All, Active, Inactive. Initial value: All. |
| ***Room Directory***  |  |
| Room Table | Read-only grid. Columns: Room Number, Floor/Area, Room Type, Capacity, Occupancy Status, Readiness. Default ordering is by Floor then Room Number. Only rooms in the user's authorized scope are returned. |
| Pagination | Default page size: 20 rows; maximum: 100 rows per page. |
| ***Actions***  |  |
| Create Room | Action. Opens Room Detail in create mode. |
| View Detail | Row action. Opens the room profile, current status reason and history. |

#### ***2.1.2 Room Detail*** 

**UI Layout**

![2.1.2.png][image31]

**Screen / Function Description**

This screen allows Administrator for master data; authorized operational users for viewing to:

13. Display the room profile, organizational location and current operational state.  
14. Create or update room master information when the user has permission.  
15. Show the source reason for the current room status and the room status history.  
16. Deactivate or reactivate a room only when the required business conditions are satisfied.

On this screen, the user can also:

17. Prevent manual editing of the derived readiness.  
18. Preserve historical room references after deactivation.

**Mapped Use Cases:** UC-020 Create Room; UC-021 Update Room Information; UC-022 Deactivate Room; UC-023 View Room Directory

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Room Information***  |  |
| Branch | Data type: reference/dropdown. Required in create mode. Must be active. |
| Room Number | Data type: string/text input. Required. Must be unique within the selected Branch. Maximum length: not specified in the SRS. |
| Floor | Data type: reference/dropdown. Required according to the hotel structure. Must be active and belong to the same Branch. |
| Area | Data type: reference/dropdown. Optional. If selected, it must belong to the same Branch/location hierarchy. |
| Room Type | Data type: reference/dropdown. Required. Must be active and belong to the same Branch. |
| Active Status | Data type: enum/read-only with Activate/Deactivate action. Allowed values: Active, Inactive. |
| ***Operational Status***  |  |
| Operational Status | Read-only. Occupancy status changes only through Reception actions or the readiness evaluation; readiness is derived. Users must never type these values. |
| Status Reason | Read-only text/linked references. Shows the current cleaning task, inspection, rework task, room issue or effective block responsible for the current readiness. |
| Status History | Read-only table. Recommended columns: Old Status, New Status, Source Event, Actor and Time. Each status change is generated from an operational event and retained in history. |
| ***Actions***  |  |
| Deactivate / Activate | Controlled action. A room can be deactivated only when it is neither Occupied nor Reserved and has no open cleaning task, rework, inspection, incident or effective block, and its assets have been moved first. A reactivated room must satisfy active floor/room-type conditions. |
| Reason | Data type: multiline string. Required for deactivation/manual override actions. Minimum length: 10 characters. |
| Save | Primary action. Validates required fields, uniqueness of Room Number within Branch, active location/room-type data and concurrent changes. |

### **2.2 Room Type Management** {#2.2-room-type-management}

#### ***2.2.1 Room Type List***

**UI Layout**

![2.2.1.png][image32]

**Screen / Function Description**

This screen allows Administrator to:

* View room types of the branches within the Administrator's scope.  
* Search room types by code or name and filter them by branch and status.  
* Sort and paginate the room type list.  
* Open a room type to review or update it.

On this screen, the user can also:

* Create a new room type.  
* Deactivate a room type that is no longer used by any active room.

**Mapped Use Cases:** UC-142 View Room Types List; UC-017 Create Room Type; UC-018 Update Room Type; UC-019 Deactivate Room Type

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Search | Data type: string/text input. Optional. Initial value: blank. Searches room type code and name. Blank input means no keyword filter. |
| Branch | Data type: reference/dropdown. Optional where the Administrator has access to multiple branches. Values are limited to branches in the Administrator's scope. |
| Status | Data type: enum/dropdown. Optional. Allowed values: Active, Inactive. Initial value: All Statuses. |
| ***Room Type List***  |  |
| Room Type Table | Read-only table. Recommended columns: Code, Name, Branch, Number of Active Rooms, Status. Default ordering is by Code. Only records in the Administrator's authorized scope are returned. |
| Pagination | Default page size: 20 rows; maximum: 100 rows per page. |
| ***Actions***  |  |
| Create Room Type | Action button/link. Opens Room Type Detail in create mode. |
| View / Edit | Row action. Opens the selected Room Type Detail. |
| Deactivate | Row or detail action. Allowed only when no active room uses the room type. Requires confirmation and a reason of at least 10 characters. |

## **3\. Room Operations (FE-03)** {#3.-room-operations-(fe-03)-1}

### **3.1 Room Readiness** {#3.1-room-readiness}

#### ***3.1.1 Room Readiness Board*** 

**UI Layout**

![3.1.1.png][image33]

**Screen / Function Description**

This screen allows Reception; Operations Manager; Owner (read-only) to:

19. Monitor every room in scope grouped by floor with occupancy status and readiness.  
20. Filter the board by floor, room type, occupancy status or readiness.  
21. View the count of rooms in each status.  
22. Open a room panel to understand why the room is not Ready.

On this screen, the user can also:

23. Reserve, check in, check out or move a room (Reception) and block or unblock a room (Operations Manager).  
24. View room status history without manually changing the derived readiness.

**Mapped Use Cases: UC-027 Manage Operational Room Status; UC-145 Reserve/Cancel Room Reservation; UC-146 Check In/Check Out Room; UC-147 Move Room Occupancy; UC-148 Block/Unblock Room Manually; UC-156 Report Room Issue**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Filters***  |  |
| Floor | Data type: reference/dropdown. Optional. Initial value: All Floors. |
| Area | Data type: reference/dropdown. Optional. Initial value: All Areas. |
| Room Type | Data type: reference/dropdown. Optional. Initial value: All Room Types. |
| Room Status | Data type: enum/dropdown. Optional. Occupancy status or readiness. Initial value: All Statuses. |
| ***Board Content***  |  |
| Status Counters | Read-only integer values. Shows the number of rooms per status for the current filter set. |
| Room Card / Room Number | Read-only clickable component identifying each room. Selecting a room opens the status reason and available next actions. |
| Operational Status | Read-only. Occupancy status and derived readiness; the system recalculates readiness from cleaning, inspection, rework, issue and block events. |
| Status Reason | Read-only linked information describing the active cleaning task, inspection, rework task, room issue or effective block. |
| Status History | Read-only history view with old/new status, source event, actor and time. |
| ***Actions***  |  |
| Next Action | Context-sensitive action of the user's role: Reserve, Cancel Reservation, Check In, Check Out, Move (Reception on shift); Block, Unblock (Operations Manager); Report Damage (Reception). The target function re-checks the permission. |
| Reason | Data type: multiline string. Required for Move, Block and Unblock. Minimum length: 10 characters. |
| Target Room | Data type: room reference. Required for Move. Must be another Ready room of the same branch. |

## **4\. Housekeeping Management (FE-04)** {#4.-housekeeping-management-(fe-04)-1}

### **4.1 Cleaning Task Management** {#4.1-cleaning-task-management}

#### ***4.1.1 Cleaning Task List*** 

**UI Layout**

![4.1.1.png][image34]

**Screen / Function Description**

This screen allows Housekeeping Supervisor; Housekeeping Staff (own tasks) to:

25. Monitor rooms needing cleaning, cleaning and rework tasks by queue and due time.  
26. Search by room and sort the queue.  
27. View room, assignee, due time and overdue information for each task.  
28. Open the selected task to view its timeline and details.

On this screen, the user can also:

29. Create a cleaning task and assign it to a housekeeper on shift with a time limit.  
30. Reassign eligible tasks and cancel tasks that have not started.

**Mapped Use Cases: UC-028 Create Cleaning Task; UC-029 Assign Cleaning Task; UC-030 Reassign Cleaning Task; UC-037 Monitor Cleaning Tasks; UC-171 Reconcile Cleaning Supplies**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Date | Data type: date picker. Optional. Initial value: current date for the monitoring view unless the implementation chooses another default. |
| Floor | Data type: reference/dropdown. Optional. Initial value: All Floors. |
| Status | Data type: queue tab. Values: All, Needs Cleaning, Assigned, In Progress, On Hold, Pending Inspection, Rework Required. |
| Assignee | Data type: user-reference/dropdown. Optional. Values are limited to eligible Housekeeping Staff in scope. Initial value: All Assignees. |
| Overdue Only | Data type: boolean/toggle. Optional. Initial value: Off. A task is overdue when it is not Completed/Cancelled and current server time is after Due Time. |
| Search | Data type: string/text input. Optional. Initial value: blank. |
| ***Task List***  |  |
| Cleaning Task Table | Read-only table. Columns: Room, Title, Status, Assignee, Due Time, Overdue Flag. Default sorting is by Due Time. Housekeeping Staff see only their own work; Supervisor sees tasks within scope. |
| Pagination | Default page size: 20 rows; maximum: 100 rows per page. |
| ***Actions***  |  |
| Create Cleaning Task | Action of the Housekeeping Supervisor on shift. Opens the create form with Room, Title, Instructions, Assignee and Time Limit. |
| Assign / Reassign | Action. Eligible assignees are Housekeeping Staff working on the current shift, without unaccepted cleaning work and with enough supplies. Reassignment is allowed only in valid task states. |
| Cancel | Supervisor-only action. Allowed only before work starts (Pending Assignment or Assigned). Requires confirmation and a reason of at least 10 characters. |

#### ***4.1.2 Cleaning Task Detail*** 

**UI Layout**

![4.1.2.png][image35]

**Screen / Function Description**

This screen allows Housekeeping Supervisor; assigned Housekeeping Staff to:

31. Display the cleaning task, room, reserved supplies, assignee and due time.  
32. Allow the assigned Housekeeping Staff to start, hold and resume the work.  
33. Report a room issue during execution.  
34. Submit the completed cleaning task for room inspection.

On this screen, the user can also:

35. Allow a Supervisor to reassign eligible staff.  
36. Prevent completion when no supplies are reserved for the task.

**Mapped Use Cases: UC-029 Assign Cleaning Task; UC-030 Reassign Cleaning Task; UC-031 Start Cleaning Task; UC-033 Report Cleaning Blocker; UC-034 Complete Cleaning Task; UC-035 Receive Rework Task; UC-036 Complete Cleaning Rework; UC-156 Report Room Issue**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Task Information***  |  |
| Task No. | Data type: system identifier. Read-only. Generated by the system. |
| Room | Data type: room reference. Required when creating. A room may have only one open cleaning task at a time. |
| Due Time | Read-only datetime \= assignment time \+ time limit. Displayed in the system timezone. |
| Instructions | Data type: multiline string. Optional. Maximum length: not specified in the SRS. |
| Time Limit | Data type: enum. Required. Allowed values: 20, 25, 30 minutes. |
| Assignee | Data type: user reference. Required before execution. Must be an Active Housekeeping Staff user in the correct branch and Housekeeping department. |
| Reserved Supplies | Read-only list: item and quantity \= room capacity × consumption per guest, reserved from the assignee's shift supplies. |
| Status | Data type: enum/read-only. Workflow-controlled; users change status only through valid actions. |
| ***Execution***  |  |
| Notes | Data type: multiline string. Optional completion note. |
| Blocker Reason | Data type: text. Required when putting the task On Hold. Minimum length: 10 characters. Holding closes the open work interval. |
| Evidence | Data type: file upload. Optional. Allowed formats: JPG, PNG, PDF. Maximum 10 MB per file and 5 files per upload. File upload must complete before saving. |
| ***Actions***  |  |
| Start / Resume | Action available only to the current assignee from Assigned or On Hold. The user must have a Working shift and no other open work interval. Starting records the acceptance. |
| Complete | Action available only from In Progress with reserved supplies. Completion consumes the supplies once and changes the task to Pending Inspection; it does not directly make the room Ready. |
| Report Room Issue | Action. Opens the room issue form for the room of this task (Broken or Missing). |

## **5\. Room Inspection (FE-05)** {#5.-room-inspection-(fe-05)}

### **5.1 Inspection Management** {#5.1-inspection-management}

#### ***5.1.1 Inspection Queue***

**UI Layout**

![5.1.1.png][image36]

**Screen / Function Description**

This screen allows Housekeeping Supervisor to:

37. View rooms waiting for inspection or reinspection.  
38. Review the cleaning/rework cycle and its open findings.  
39. Review open room issues that must be handled before the conclusion.  
40. Open the selected room for paper inspection.

On this screen, the user can also:

41. Prevent self-inspection by the person who performed the cleaning/rework.  
42. Search and sort the queue by room and waiting time.

**Mapped Use Cases:** UC-041 Assign Room Inspection; UC-047 Reinspect Room

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Queue Filters***  |  |
| Search / Room | Data type: string/reference search. Optional. Initial value: blank. |
| Floor / Area | Data type: reference filters. Optional. Values are restricted to the user's branch scope. |
| Queue Status | Data type: enum/dropdown. Optional. Used to distinguish pending inspection, pending reinspection or failed-inspection items requiring action. |
| ***Inspection Queue***  |  |
| Room | Read-only room reference. |
| Cleaning / Rework Cycle | Read-only linked record. The inspection must be attached to the cleaning cycle that is Pending Inspection, or rework that is Pending Reinspection. |
| Open Issues | Read-only indicator of room issues that must be closed or rejected before the conclusion. |
| ***Actions***  |  |
| Open Inspection | Row action. Opens the Paper Inspection form; rejected when the user performed the cleaning or rework of this cycle. |

#### ***5.1.2 Room Inspection***

**UI Layout**

![5.1.2.png][image37]

**Screen / Function Description**

This screen allows Housekeeping Supervisor to:

43. Record the overall result of the paper inspection of the cleaning cycle.  
44. Enter the note of the inspection (mandatory for Fail).  
45. Attach photos as evidence.  
46. Conclude the inspection as Pass or Fail.

On this screen, the user can also:

47. Request rework when the inspection fails.  
48. Keep the concluded inspection immutable.

**Mapped Use Cases:** UC-042 Perform Room Inspection; UC-043 Record Inspection Defects; UC-044 Approve Room Inspection; UC-045 Reject Room Inspection; UC-046 Request Cleaning Rework

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Inspection Information***  |  |
| Inspection No. | Data type: system identifier. Read-only. |
| Room | Read-only room reference. |
| Inspector | Read-only. The Housekeeping Supervisor who records the result. |
| Inspection Status | Read-only enum: Assigned, Passed or Failed. |
| ***Checklist Results***  |  |
| Result | Data type: enum/radio. Required. Allowed values: Pass, Fail (overall result of the paper checklist). |
| Criterion Note | Data type: multiline string. Note of the inspection. Required when Result \= Fail; 1 to 2,000 characters. |
| Defect Description | Read-only list of findings of previous failed inspections with their status. |
| Evidence | Data type: file upload. Optional. JPG, PNG or PDF; maximum 10 MB per file and 5 files per upload. |
| Inspection Summary | Read-only summary of passed/failed criteria and defects. |
| ***Actions***  |  |
| Approve | Records Pass. Completes the cleaning cycle and evaluates the room readiness; not allowed while a room issue of the cycle is open. |
| Reject | Records Fail with the note as a finding and moves the cleaning cycle to Rework Required. |

## **6\. Incident & Maintenance (FE-06)** {#6.-incident-&-maintenance-(fe-06)}

### **6.1 Incident Management** {#6.1-incident-management}

#### ***6.1.1 Incident List*** 

**UI Layout**

![6.1.1.png][image38]

**Screen / Function Description**

This screen allows Housekeeping Supervisor; Maintenance Supervisor; Operations Manager and Owner (read-only) to:

49. View and search incidents and room issues within the user's operational scope.  
50. Filter by status and stage.  
51. Identify records that require action by the user's role.  
52. Open a record to view its details and permitted actions.

On this screen, the user can also:

53. Report a room issue or a general incident according to permission.  
54. Navigate to the related repair or material request.

**Mapped Use Cases: UC-143 View Incidents List; UC-049 Report Incident; UC-156 Report Room Issue; UC-157 Verify Room Issue**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Search | Data type: string/text input. Optional. Initial value: blank. |
| Status | Data type: enum/dropdown. Optional. Values follow the incident lifecycle. Initial value: All Statuses. |
| Branch | Data type: reference/dropdown. Optional where user has access to multiple branches. |
| Location | Data type: room/area/asset filter. Optional. |
| ***Incident List***  |  |
| Incident Table | Read-only table. Columns: Title, Room/Location, Object, Status, Stage, Reported Time. |
| Pagination | Default page size: 20 rows; maximum: 100 rows per page. |
| ***Actions***  |  |
| Report Incident | Action. Opens Report Room Issue or general incident creation according to the user's role. |
| View Detail | Row action. Opens Incident Detail. |

#### ***6.1.2 Incident Detail*** 

**UI Layout**

![6.1.2.png][image39]

**Screen / Function Description**

This screen allows Housekeeping Supervisor; Maintenance Supervisor; Storekeeper (missing items); Operations Manager, Owner and reporter as viewers to:

55. Display the room, object, quantity, impact, evidence and timeline of the issue.  
56. Verify or reject the report (Housekeeping Supervisor).  
57. Accept and report the repair (Maintenance Supervisor) or supply the missing item (Storekeeper).  
58. Reinspect the remedy and close or return the issue (Housekeeping Supervisor).

On this screen, the user can also:

59. Keep the room blocked until the issue passes reinspection.  
60. Evaluate the room readiness when the block is released.

**Mapped Use Cases: UC-051 Attach Incident Evidence; UC-056 Block Room Due to Incident; UC-059 Verify and Close Incident; UC-157 Verify Room Issue; UC-158 Supply Material for Room Issue; UC-159 Reinspect Room Issue; UC-050 Classify Incident; UC-052 Triage Incident; UC-053 Assign Maintenance Work; UC-057 Escalate Critical Incident; UC-060 Reopen Incident**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Incident Identification***  |  |
| Incident No. | Data type: system identifier. Read-only and unique. |
| Branch | Data type: reference/dropdown. Required when reporting an incident. |
| Room / Area / Asset | Data type: reference selectors. Room issue: Room and one object (asset of group C or item of group B) of the room. General incident: Area or Asset of the branch. |
| Quantity and Impact | Data type: decimal and enum. Required for a room issue. Quantity \> 0; impact: Readiness or Safety. |
| Description | Data type: multiline string. Optional note for a room issue; required for a general incident. Maximum length: 2,000 characters. |
| Detected Time | Data type: datetime. Required by the incident flow; generated/stored using server-time rules. |
| Evidence | Data type: file upload. Optional. JPG/PNG/PDF; maximum 10 MB per file and 5 files per upload. |
| ***Classification and Triage***  |  |
| Category | Data type: reference/dropdown. Required before triage. |
| Severity | Data type: enum/dropdown. General incidents only. Allowed values: Low, Normal, High, Critical. |
| Priority | Data type: enum/reference. Set during triage. Allowed operational values: Low, Normal, High, Critical. |
| Response Deadline | Data type: datetime. Normally calculated from detected time and priority SLA. Changing the calculated deadline requires a reason. |
| Resolution Deadline | Data type: datetime. Normally calculated from detected time and priority SLA. Must comply with server-time validation. |
| Assigned Technician | Read-only handler (Maintenance Supervisor, Storekeeper or Housekeeping Supervisor) of the current stage. |
| Room Block | Read-only. Created automatically with the room issue and released only by a passed reinspection or a rejection of this issue. |
| ***Repair and Verification***  |  |
| Action Taken | Data type: multiline string. Result note. Required when reporting the remedy; minimum 10 characters. |
| Materials Used | Item, unit and quantity of the material request for a missing item. Quantity must be greater than 0\. |
| Status | Read-only workflow enum. Changes only through valid actions. |
| Verification Note | Data type: multiline string. Required when a reinspection fails. The verifier must not be the person who performed the repair. |
| ***Exception Actions***  |  |
| Escalation Reason | Data type: multiline string. Required when escalation/manual override needs explanation. Minimum 10 characters for applicable manual override/reopening-type actions. |
| Reopen Reason | Data type: multiline string. Required. Minimum 10 characters. Reopening is allowed only within 30 days after closure; the previous processing cycles remain in history. |

### **6.2 Maintenance Execution** {#6.2-maintenance-execution}

#### ***6.2.1 Maintenance Task Detail*** 

**UI Layout**

![6.2.1.png][image40]

**Screen / Function Description**

This screen allows Maintenance Supervisor to:

61. Display the repair, room issue, room, asset and deadlines.  
62. Accept the damage and start the repair.  
63. Attach evidence and follow the timeline.  
64. Report the completion of the repair for reinspection.

On this screen, the user can also:

65. Restart the repair after a failed reinspection.  
66. Prevent the Maintenance Supervisor from verifying their own repair.

**Mapped Use Cases:** UC-054 Accept and Start Maintenance; UC-055 Update Maintenance Progress; UC-058 Resolve Maintenance Incident

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Work Information***  |  |
| Incident / Work Reference | Read-only identifier linking the maintenance work to its source incident or schedule. |
| Location / Asset | Read-only source location/asset information. |
| Priority | Read-only current priority. |
| Response Deadline | Read-only datetime for SLA tracking. |
| Resolution Deadline | Read-only datetime for SLA tracking. |
| Assigned Technician | Read-only responsible Maintenance Supervisor. |
| Status | Read-only workflow enum: Pending, In Progress, On Hold, Completed, Closed. |
| ***Progress and Result***  |  |
| Actions Taken | Data type: multiline string. Result note. Required when reporting completion; minimum 10 characters. |
| Notes | Data type: multiline string. Optional. |
| Evidence | Data type: file upload. Optional. JPG/PNG/PDF; max 10 MB/file, 5 files/upload. |
| Hold Reason | Data type: text/reference. Required when putting In Progress work On Hold. Holding closes the current work interval; SLA time is not paused. |
| Actual End Time | Read-only server timestamp recorded when the final result is submitted. |
| ***Actions***  |  |
| Accept and Start | Action available to a Maintenance Supervisor on shift when the issue waits for repair. Creates, assigns and starts the repair. |
| Submit Result | Action available from In Progress to the responsible Maintenance Supervisor. Changes the repair to Completed and the issue to Resolved, and closes the work interval. |

#### ***6.2.2 Maintenance Task List*** 

**UI Layout**

![6.2.2.png][image41]

**Screen / Function Description**

This screen allows Maintenance Supervisor; Operations Manager and Owner (read-only) to:

* View repairs and room issues within the user's scope.  
* Switch between queues: waiting, in progress, waiting reinspection and completed.  
* Identify overdue work that requires action.  
* Open a work item to accept, start or report its completion.

On this screen, the user can also:

* Search by room, asset or keyword.  
* Navigate to the source room issue.

**Mapped Use Cases: UC-144 View Maintenance List; UC-054 Accept and Start Maintenance; UC-055 Update Maintenance Progress; UC-058 Resolve Maintenance Incident; UC-062 Execute Scheduled Maintenance**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Search | Data type: string/text input. Optional. Initial value: blank. Searches work reference, incident number, location or asset. |
| Status | Data type: queue tab. Values: All, Waiting, In Progress, Waiting Reinspection, Completed. |
| Branch | Data type: reference/dropdown. Optional where the user has access to multiple branches. |
| Due Date | Data type: date range filter. Optional. The end date must not be earlier than the start date. |
| Overdue | Data type: toggle. Optional. Shows only work that is not Closed/Cancelled and is past its due time. |
| ***Maintenance List***  |  |
| Maintenance Table | Read-only table. Columns: Title, Room/Asset, Handler, Status, Due Date. Default ordering: newest first. |
| Pagination | Default page size: 20 rows; maximum: 100 rows per page. |
| ***Actions***  |  |
| View Detail | Row action. Opens Maintenance Task Detail for the selected work. |

## **7\. Asset & Equipment Management (FE-07)** {#7.-asset-&-equipment-management-(fe-07)-1}

### **7.1 Asset Management** {#7.1-asset-management}

#### ***7.1.1 Asset List*** 

**UI Layout**

![7.1.1.png][image42]

**Screen / Function Description**

This screen allows Operations Manager; Maintenance Supervisor and Owner (read-only) to:

67. Search and view assets within the user's authorized branch scope.  
68. Filter assets by branch, category, location, custodian department, condition and lifecycle status.  
69. Review the current location, custodian and condition of each asset.  
70. Open the selected Asset Detail.

On this screen, the user can also:

71. Register a new asset when the user has asset-management permission.  
72. Support statistics/review by location using the same filtered asset population.

**Mapped Use Cases:** UC-065 Register Asset/Equipment; UC-071 View Asset Profile; UC-073 Review Assets by Location

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Search | Data type: string/text input. Optional. Searches Asset Code, Name or other identifying information. |
| Branch | Data type: reference/dropdown. Optional. |
| Category | Data type: reference/dropdown. Optional. |
| Location | Data type: room/area reference filter. Optional. |
| Custodian Department | Data type: department-reference filter. Optional. |
| Condition | Data type: enum/dropdown. Optional. Allowed values: Good, Fair, Poor, Faulty, Under Repair, Lost. |
| Lifecycle Status | Data type: enum/dropdown. Optional. Values include Active and Retired/inactive lifecycle states as implemented. |
| ***Asset List***  |  |
| Asset Table | Read-only table. Recommended columns: Asset Code, Name, Category, Current Location, Custodian Department, Condition, Lifecycle Status. Default sorting is by Asset Code. |
| Pagination | Default 20 rows/page, maximum 100\. |
| ***Actions***  |  |
| Register Asset | Action. Opens Asset Detail in create mode. |
| View Detail | Row action. Opens the selected asset profile and management actions. |

#### ***7.1.2 Asset Detail*** 

**UI Layout**

![7.1.2.png][image43]

**Screen / Function Description**

This screen allows Operations Manager; Maintenance Supervisor (view and accept custody) to:

73. Create and maintain asset identification and management information.  
74. Assign or move the asset to its current room/area location in the branch.  
75. Record custody handover and current asset condition.  
76. Retire an asset only when no blocking operational dependencies remain.

On this screen, the user can also:

77. Preserve movement and custody history for auditability.  
78. Require a verified repair before a faulty asset returns to a good condition.

**Mapped Use Cases:** UC-065 Register Asset/Equipment; UC-066 Update Asset Information; UC-067 Assign Asset to Location; UC-068 Transfer Asset Location; UC-069 Record Asset Handover; UC-070 Update Asset Condition; UC-074 Retire/Deactivate Asset

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Asset Identification***  |  |
| Branch | Data type: reference/dropdown. Required. An asset belongs to one branch. |
| Asset Code | Data type: string/text input. Required. Must be unique across the asset register. Maximum length: not specified in the SRS. |
| Name | Data type: string/text input. Required. Maximum length: not specified in the SRS. |
| Category | Data type: reference/dropdown. Required. An asset belongs to one category. |
| Serial Number | Data type: string/text input. Optional. |
| Purchase Date | Data type: date. Optional. |
| Warranty End | Data type: date. Optional. The SRS does not specify an explicit cross-field date rule. |
| Notes | Data type: multiline string. Optional. |
| Photos / Documents | Data type: file upload. Optional. Allowed JPG/PNG/PDF; max 10 MB/file and 5 files/upload. |
| ***Location, Custody and Condition***  |  |
| Current Location | Data type: room/area reference. The asset has exactly one current location at a time. |
| Custodian Department | Data type: user reference. At most one current custodian user, changed only by an accepted handover. |
| Condition | Data type: enum. Allowed values: Good, Fair, Poor, Faulty, Under Repair, Lost. Returning to a good condition after Faulty/Under Repair requires a verified repair. |
| Lifecycle Status | Read-only/controlled enum. Active until retired/deactivated by a valid action. |
| Transfer Reason | Data type: multiline string. Required, minimum 10 characters. The target room/area must belong to the same branch. |
| Handover Receiver | Data type: user reference. Must be an eligible user of the branch who can view assets. Custody changes only after the receiver accepts the handover. |
| ***Actions***  |  |
| Save | Creates/updates the asset after validating unique code, active branch/category and valid references. |
| Transfer Location | Creates a movement history record with old/new location, time, actor and reason. |
| Record Handover | Creates a Pending Acknowledgment custody handover. Rejection requires a reason. |
| Retire Asset | Controlled action. Allowed only when no open incident, open maintenance occurrence, active preventive schedule or pending handover exists. Requires confirmation/reason under the common exception rule. |

## **8\. Inventory Management (FE-08)** {#8.-inventory-management-(fe-08)-1}

### **8.1 Inventory Monitoring** {#8.1-inventory-monitoring}

#### ***8.1.1 Inventory Dashboard***

**UI Layout**

![8.1.1.png][image44]

**Screen / Function Description**

This screen allows Storekeeper; Operations Manager; Owner (read-only) to:

79. View current stock by warehouse and item.  
80. Identify items below their configured minimum stock level.  
81. Filter inventory information by warehouse/item and stock condition.  
82. Open the related stock ledger for detailed movement history.

On this screen, the user can also:

83. Display in-transit quantities separately from available stock.  
84. Avoid treating a period with no movements as a zero stock balance.

**Mapped Use Cases: UC-089 View Stock Balance and Movement Ledger; UC-134 View Inventory and Material Dashboard; UC-150 Set Branch Minimum Stock**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Filters***  |  |
| Warehouse | Data type: reference/dropdown. Optional. Initial value: All Warehouses within scope. |
| Item | Data type: item reference/search. Optional. |
| Item Type / Category | Data type: reference filter. Optional if implemented. |
| Below Minimum Only | Data type: boolean/toggle. Optional. Initial value: Off. |
| ***Stock Indicators***  |  |
| Available Quantity | Data type: numeric/read-only. Current posted stock balance available in the warehouse/item. |
| In-Transit Quantity | Data type: numeric/read-only. Quantity dispatched in transfers but not yet fully received. |
| Minimum Level | Data type: numeric/read-only. Must be greater than or equal to 0 when configured per Warehouse/Item. |
| Below Minimum Indicator | Read-only derived status. Highlighted when stock meets the configured low-stock condition. Items with no minimum configured do not raise low-stock alerts. |
| Stock Summary | Read-only cards/table values derived from posted stock movements. |
| ***Actions***  |  |
| Open Ledger | Drill-down action that opens Stock Balance & Movement details for the selected warehouse/item and period. |

### **8.2 Stock Transactions** {#8.2-stock-transactions}

#### ***8.2.1 Stock Transaction List***

**UI Layout**

![8.2.1.png][image45]

**Screen / Function Description**

This screen allows Storekeeper; Operations Manager for transfer requests to:

85. View receipts, issues, returns, transfers and other permitted stock transactions.  
86. Search/filter transactions by type, status, warehouse, item and period.  
87. Open a transaction to verify/post, receive or reverse it according to permission.  
88. Create a new transaction of an allowed type.

On this screen, the user can also:

89. Keep Posted transactions immutable and trace corrections through reversal/adjustment.  
90. Show only transactions in the user's authorized scope.

**Mapped Use Cases: UC-079 Create Stock Receipt; UC-081 Issue Stock; UC-082 Return Materials to Stock; UC-083 Create Stock Transfer; UC-088 Reverse Stock Transaction; UC-160 Request and Approve Inter-Branch Transfer**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Transaction Type | Data type: enum/dropdown. Values: Receipt, Issue, Return, Transfer Request, Transfer, Transfer Receipt, Stocktake, Adjustment, Reversal (supply issues and returns are created by the system). |
| Status | Data type: enum/dropdown. Optional. Values depend on transaction type (for example Draft, Posted, Cancelled, In Transit, Partially Received, Received). |
| Warehouse | Data type: reference/dropdown. Optional. |
| Item | Data type: item-reference filter. Optional. |
| Date From | Data type: date/datetime. Optional. |
| Date To | Data type: date/datetime. Optional. Must not be earlier than Date From. |
| Search / Reference No. | Data type: string/text input. Optional. |
| ***Transaction List***  |  |
| Transaction Table | Read-only table. Recommended columns: Document/Reference No., Type, Source/Receiving Warehouse, Destination (if applicable), Date, Status, Created/Posted By. |
| Pagination | Default 20 rows/page; maximum 100\. |
| ***Actions***  |  |
| Create Transaction | Action. Opens Stock Transaction Detail in an appropriate create mode. |
| View Detail | Row action. Opens the selected transaction. |

#### ***8.2.2 Stock Transaction Detail*** 

**UI Layout**

![8.2.2.png][image46]

**Screen / Function Description**

This screen allows Storekeeper; Operations Manager for transfer requests to:

91. Create or view a stock transaction and its item lines.  
92. Verify and post valid receipt/issue/return/transfer movements.  
93. Confirm destination receipt quantities for transfers.  
94. Correct posted stock only through controlled adjustment or reversal.

On this screen, the user can also:

95. Prevent stock from becoming negative.  
96. Require a second Storekeeper to approve returns, adjustments and reversals before posting.

**Mapped Use Cases:** UC-079 Create Stock Receipt; UC-080 Verify and Post Stock Receipt; UC-081 Issue Stock; UC-082 Return Materials to Stock; UC-083 Create Stock Transfer; UC-084 Confirm Stock Transfer Receipt; UC-087 Adjust Stock Balance; UC-088 Reverse Stock Transaction

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Document Header***  |  |
| Transaction No. | Data type: system identifier/reference. Read-only after creation. |
| Transaction Type | Data type: enum. Required in create mode. Determines applicable source/destination and line fields. |
| Source / Receiving Warehouse | Data type: warehouse reference. Required according to transaction type. |
| Destination Warehouse | Data type: warehouse reference. Required for a transfer; belongs to another branch. |
| Source / Supplier | Data type: string/reference. Optional or required according to receipt context. Purchasing approval itself is outside V1 scope. |
| Reference Document No. | Data type: string/text input. Optional. |
| Linked Replenishment / Material Request | Data type: related-record reference. Optional for receipt; required/controlled for stock issues tied to approved material requests. |
| Status | Read-only workflow status. |
| ***Transaction Lines***  |  |
| Item | Data type: item reference. Required. Item must be active/valid for new transactions. |
| Unit | Data type: unit reference. Required. Must be a valid base/additional unit for the item with a positive conversion factor. |
| Expected Quantity | Data type: decimal/number. Must be greater than 0 when used. |
| Actual / Posted Quantity | Data type: decimal/number. Must be greater than 0 for received/issued/transferred/returned quantities. A receipt difference from expected quantity requires a reason. |
| Available Quantity | Read-only numeric value used for validation. Issue, transfer dispatch, adjustment or reversal must not make available stock negative. |
| Damaged / Missing Quantity | Data type: decimal/number when applicable to receipt/transfer confirmation. Values must be non-negative and require a reason when they represent a discrepancy/loss. |
| Reason / Note | Data type: multiline string. Required for cancellation, reversal, manual correction or relevant discrepancies. Common exception reason minimum: 10 characters. |
| ***Actions***  |  |
| Save Draft | Saves a Draft where supported. Draft documents do not change stock. |
| Post | Validates quantities and posts the document. Only Posted movements change stock. |
| Approve | Storekeeper action on Return, Adjustment and Reversal; Operations Manager of the supplying branch on Transfer Request. The creator cannot approve and the approver cannot post. |
| Confirm Transfer Receipt | Records destination received/damaged/missing quantities without exceeding the dispatched quantity not yet confirmed. |
| Reverse | Storekeeper action. A Posted document is never edited/deleted; reversal creates an offsetting document that another Storekeeper approves. Reversal is rejected if it would create negative stock or dependent documents prevent correction. |

## **9\. Material Request Management (FE-09)** {#9.-material-request-management-(fe-09)-1}

### **9.1 Material Requests** {#9.1-material-requests}

#### ***9.1.1 Material Request List*** 

**UI Layout**

![9.1.1.png][image47]

**Screen / Function Description**

This screen allows Housekeeping Staff; Storekeeper; Operations Manager and Owner (read-only) to:

97. View material requests visible to the current user by role and scope.  
98. Switch between statuses such as Pending Approval and Approved.  
99. Filter by status and date range or search by keyword.  
100. Open a request to review its complete lifecycle and quantities.

On this screen, the user can also:

101. Create a new material request.  
102. Support approval and fulfillment work by linking to Material Request Detail.

**Mapped Use Cases:** UC-091 Create Material Request; UC-094 Review Material Request; UC-099 Track Material Request History

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***View Scope and Filters***  |  |
| View Scope | Read-only. Housekeeping Staff, Storekeeper and Operations Manager see the requests of the branch; the Owner sees all branches. |
| Status | Data type: enum/dropdown. Optional. Initial value: All Statuses. |
| Department | Data type: department reference. Optional. |
| Requester | Data type: user-reference filter. Optional. |
| Item | Data type: item-reference filter. Optional. |
| Date From | Data type: date/datetime. Optional. |
| Date To | Data type: date/datetime. Optional. Must not be earlier than Date From. |
| Search | Data type: string/text input. Optional. |
| ***Request List***  |  |
| Request Table | Read-only table. Recommended columns: Request No., Requester, Department, Status, Approver, Needed-by Time, Requested/Approved/Issued summary. Default history ordering is newest first. |
| Pagination | Default 20 rows/page, maximum 100\. |
| ***Actions***  |  |
| Create Request | Action. Opens Material Request Detail in create mode. |
| View Detail | Row action. Opens lifecycle, approval and fulfillment information. |

#### ***9.1.2 Material Request Detail*** 

**UI Layout**

![9.1.2.png][image48]

**Screen / Function Description**

This screen allows Requester (Housekeeping Staff); Storekeeper; Operations Manager and Owner as viewers to:

103. Create and maintain material requests with one or more item lines.  
104. Review and approve/reject requested quantities under segregation-of-duties rules (Storekeeper).  
105. Check stock availability and record full or partial fulfillment.  
106. Track requested, approved, issued and remaining quantities separately.

On this screen, the user can also:

107. Link the request to operational work in the same branch.  
108. Return issued materials through the warehouse process (UC-082).

**Mapped Use Cases: UC-091 Create Material Request; UC-092 Link Material Request to Work; UC-093 Update/Cancel Material Request; UC-094 Review Material Request; UC-095 Approve/Reject Material Request; UC-096 Check Material Availability; UC-097 Issue Approved Materials; UC-098 Manage Partial Material Fulfillment**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Request Header***  |  |
| Request No. | Read-only system identifier after creation. |
| Requester | Read-only authenticated user/creator. |
| Receiving Department | Data type: department reference. Required. Must be active and appropriate for the request. |
| Receiving Location | Data type: location reference. Required where applicable by the request. |
| Purpose | Data type: multiline string. Required. |
| Needed-by Time | Data type: datetime. Required. Uses server-time/deadline validation. |
| Linked Work | Data type: related-record reference. Optional. May link only to an open work record of the same branch; Cancelled/Rejected requests cannot be linked. |
| Approver | Read-only. A Storekeeper of the branch; must differ from the requester. |
| Status | Read-only workflow enum such as Draft, Pending Approval, Needs Information, Approved, Partially Issued, Fully Issued, Rejected or Cancelled. |
| ***Request Lines***  |  |
| Item | Data type: item reference. Required. At least one request line is required. |
| Unit | Data type: unit reference. Required. Must be valid for the selected item. |
| Requested Quantity | Data type: decimal/number. Required and must be greater than 0\. |
| Approved Quantity | Data type: decimal/number. Default during approval \= Requested Quantity. Must satisfy 0 \<= Approved Quantity \<= Requested Quantity. At least one line must be greater than 0 for approval; approving all lines as 0 is treated as rejection. |
| Available Quantity | Read-only numeric stock value. Review does not reserve stock. |
| Issued Quantity | Read-only accumulated numeric value from posted issues. |
| Remaining Approved Quantity | Read-only derived quantity equal to remaining approved demand after issues. |
| Issue Quantity | Data type: decimal/number. Must be greater than 0 and cannot exceed both available stock and remaining approved quantity. |
| ***Review and Exception Fields***  |  |
| Review / Need Information Note | Data type: multiline string. Required when the approver returns the request for more information. |
| Reject / Cancel / Close Remainder Reason | Data type: multiline string. Required for applicable actions; minimum 10 characters under the common exception rule. |
| ***Actions***  |  |
| Save Draft / Submit | Save Draft keeps the request editable; Submit creates/returns it to Pending Approval according to current state. |
| Approve / Reject | Storekeeper action. Approval validates approved quantities and segregation of duties; rejection requires reason. |
| Issue Full / Partial | Storekeeper action. Uses available stock and remaining approved quantities; partial issue leaves a remainder open. |

## **10\. Replenishment Management (FE-10)** {#10.-replenishment-management-(fe-10)}

### **10.1 Replenishment Tracking** {#10.1-replenishment-tracking}

#### ***10.1.1 Replenishment Detail*** 

**UI Layout**

![10.1.1.png][image49]

**Screen / Function Description**

This screen allows Storekeeper; Operations Manager to:

109. Display a replenishment request and its requested, approved and received quantities.  
110. Show the stock and minimum level of each item at request time.  
111. Approve or reject the request (Operations Manager).  
112. Record the goods received, possibly in several deliveries (Storekeeper).

On this screen, the user can also:

113. Prevent the creator from approving the request.  
114. Close a remaining quantity with a reason when it will no longer arrive.

**Mapped Use Cases: UC-100 Create Replenishment Request; UC-101 Track Material Replenishment; UC-155 Approve Replenishment Request**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Request Information***  |  |
| Request No. | Read-only system identifier. |
| Warehouse | Data type: warehouse reference. Required. Receiving warehouse for the replenishment. |
| Supplier Name | Data type: string/text input. Optional, entered when goods are received. Purchasing approval is outside the V1 scope. |
| Status | Read-only workflow status: Pending Operations Manager, Pending Receipt, Fulfilled, Rejected or Closed. |
| ***Replenishment Lines***  |  |
| Item | Data type: item reference. Required. |
| Unit | Data type: unit reference. Required and valid for the item. |
| Requested Quantity | Data type: decimal/number. Required and greater than 0\. |
| Approved Quantity | Data type: decimal. Entered by the Operations Manager; greater than 0 and not higher than requested. |
| Stock / Minimum at Request | Read-only values stored when the request is created. |
| Received Quantity | Read-only numeric value calculated only from Posted receipt lines linked to this replenishment. Each receipt line counts once. |
| Remaining Quantity | Read-only derived value \= Approved Quantity \- Received Quantity, subject to closure status. |
| ***Linked Information***  |  |
| Linked Posted Receipts | Read-only list of receipts contributing received quantities. |
| Waiting Material Requests | Read-only list of material requests waiting for these items. |
| ***Actions***  |  |
| Close Remaining | Storekeeper action. Used when the remaining quantity will not arrive. Requires a reason of at least 10 characters. |
| Approve / Reject | Operations Manager action on a pending request; rejection requires a reason. |
| Receive | Storekeeper action on an approved request; posts a receipt for the entered quantities. |
| Open Receipt | Navigation action to related posted receipt details. |

## **11\. Task Assignment Management (FE-11)** {#11.-task-assignment-management-(fe-11)-1}

### **11.1 Operational Tasks** {#11.1-operational-tasks}

#### ***11.1.1 Task List*** 

**UI Layout**

![11.1.1.png][image50]

**Screen / Function Description**

This screen allows Operations Manager; assigned Housekeeping Staff; Owner (read-only) to:

115. View department tasks or the current user's assigned tasks.  
116. Search and filter by department, assignee, status, priority, deadline and overdue state.  
117. Identify tasks requiring attention based on status and due date.  
118. Open Task Detail for execution or management.

On this screen, the user can also:

119. Create a new operational task when the user is an Operations Manager.  
120. Support workload review through the same task population and related time logs.

**Mapped Use Cases:** UC-102 Create Operational Task; UC-103 Set Task Priority and Deadline; UC-113 Review Task Workload and Time Logs

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Scope | Data type: tab/enum. Example values: My Tasks, Department Tasks. Available options depend on role. |
| Department | Data type: department reference. Optional. |
| Assignee | Data type: user reference. Optional. |
| Status | Data type: enum/dropdown. Optional. Initial value: All Statuses. |
| Priority | Data type: enum/dropdown. Optional. Allowed values: Low, Normal, High, Critical. |
| Deadline / Period | Data type: date/date-range filter. Optional. Date-range end cannot precede start. |
| Overdue Only | Data type: boolean/toggle. A task is overdue when not Closed/Cancelled and current time is after Deadline. |
| Search | Data type: string/text input. Optional. |
| ***Task List***  |  |
| Task Table | Read-only table. Recommended columns: Task No., Title, Category, Department, Assignee, Priority, Deadline, Status, Overdue Flag. |
| Pagination | Default 20 rows/page, maximum 100\. |
| ***Actions***  |  |
| Create Task | Operations Manager action. Opens Task Detail in create mode. |
| View Detail | Row action. Opens the selected task. |

#### ***11.1.2 Task Detail*** 

**UI Layout**

![11.1.2.png][image51]

**Screen / Function Description**

This screen allows Operations Manager; assigned Housekeeping Staff / Operations Manager to:

121. Create and define an operational task with outcome, criteria, priority and deadline.  
122. Assign/reassign the task to an eligible executor.  
123. Allow the assignee to accept, start, pause/resume and update progress.  
124. Submit completion for Operations Manager verification or reopen unsatisfactory work.

On this screen, the user can also:

125. Record actual task work time automatically from work intervals.  
126. Preserve prior cycles and results when a closed task is reopened.

**Mapped Use Cases:** UC-102 Create Operational Task; UC-103 Set Task Priority and Deadline; UC-104 Assign/Reassign Task; UC-105 Review and Verify Task Completion; UC-106 Reopen Assigned Task; UC-107 Accept Assigned Task; UC-108 Start Assigned Task; UC-109 Update Task Progress; UC-110 Pause/Resume Task; UC-111 Record Actual Working Time; UC-112 Complete Assigned Task

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Task Definition***  |  |
| Task No. | Read-only system identifier. |
| Title | Data type: string/text input. Required. Maximum length: not specified in the SRS. |
| Category | Data type: reference/dropdown. Required. A need with a specialized workflow (cleaning, incident, material) must use that specialized process instead. |
| Department | Data type: department reference. Required unless a valid location/operational context satisfies the task rule; task must have a location or department. |
| Location | Data type: room/area/location reference. Optional where Department provides sufficient context. |
| Description | Data type: multiline string. Optional/expected for clear work instructions. |
| Expected Outcome | Data type: multiline string. Required. |
| Completion Criteria | Data type: repeatable text/criteria list. At least one criterion is required. |
| Mandatory Criterion | Data type: boolean per completion criterion. |
| Source Internal Request | Data type: related-record reference. Optional. |
| ***Planning and Assignment***  |  |
| Priority | Data type: enum/dropdown. Required. Allowed values: Low, Normal, High, Critical. |
| Planned Start | Data type: datetime. Optional/required according to task planning. |
| Deadline | Data type: datetime. Required for deadline tracking. Must not be earlier than Planned Start. Changing Deadline after assignment requires a reason and preserves previous value in history. |
| Assignee | Data type: user reference. Must be an Active user with task execution permission (Housekeeping Staff or Operations Manager) in the task's branch. |
| Status | Read-only workflow enum. |
| ***Execution and Completion***  |  |
| Progress | Data type: integer/percentage. Range: 0-100. Reaching 100 does not complete the task automatically. |
| Pause Reason | Data type: text/reference. Required when pausing an In Progress task. Pausing closes the current work interval. |
| Notes | Data type: multiline string. Optional. |
| Evidence | Data type: file upload. Optional. JPG/PNG/PDF; max 10 MB/file, 5 files/upload. |
| Actual Working Time | Read-only duration derived from closed work intervals. Open interval time is shown separately as provisional; users cannot type or back-date work intervals. |
| Completion Result | Data type: criterion results/notes. Mandatory completion criteria must have results before submit. |
| Verification Result | Controlled Operations Manager action: Verify closes the task; Reopen sends it back to Accepted and requires a reason. |
| Reopen Reason / Remediation Instructions | Data type: multiline string. Required when reopening a Closed task. Reopen starts a new cycle and keeps previous results. |
| ***Actions***  |  |
| Accept / Decline | Assignee action from Assigned. Decline requires a reason and returns the task to Pending Assignment. |
| Start / Resume | Assignee action. Requires a Working workday and no other open work interval. |
| Pause | Assignee action from In Progress; Pause Reason required. |
| Submit Completion | Assignee action from In Progress after mandatory criteria have results; changes task to Pending Verification. |
| Verify / Return / Reopen | Operations Manager actions subject to current status and reason requirements. Verifying an own task is recorded as a self-review. |

## **12\. Work-Time Management (FE-12)** {#12.-work-time-management-(fe-12)}

### **12.1 Shift Management** {#12.1-shift-management}

#### ***12.1.1 Shift Management*** 

**UI Layout**

![12.1.1.png][image52]

**Screen / Function Description**

This screen allows Operations Manager (manage); all employees with shifts (own schedule) to:

127. View shift definitions, the weekly roster and the calendar with public holidays.  
128. Create or update shift definitions per department and role with capacity.  
129. Assign several employees to a shift on several dates.  
130. Start and end the user's own shift and view the personal attendance summary.

On this screen, the user can also:

131. Cancel planned assignments with a reason.  
132. Warn about overlapping shifts, capacity, working hours and holidays.

**Mapped Use Cases: UC-138 Manage Operational Workday and Shift Records; UC-139 Record Workday Start and End; UC-163 Assign Shifts in Batch; UC-164 End Shift Automatically; UC-165 View Personal Attendance Summary; UC-152 Allocate Supplies at Shift Start; UC-154 Return Supplies at Shift End**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Roster Context***  |  |
| Department | Data type: department reference. Required context. Operations Manager manages the departments of the authorized branch. |
| Week / Date | Data type: date/week selector. Used to display and edit the roster period. |
| Weekly Roster | Calendar/grid component showing employees and assigned shifts by date. |
| ***Shift Definition***  |  |
| Shift Code | Data type: role reference. Required. The shift belongs to one department and one role. |
| Shift Name | Data type: string/text input. Required. |
| Start Time | Data type: time. Required. |
| End Time | Data type: time. Required. Must define a valid shift interval according to implementation/time rules. |
| Capacity | Data type: integer. Required. 1 to 100 employees per date. |
| ***Shift Assignment***  |  |
| Employee | Data type: user reference, multi-select (1 to 100). Must be eligible for the department and role during the shift. |
| Assignment Date | Data type: date, multi-select (1 to 31 dates of one month or week). |
| Shift | Data type: shift-reference dropdown. Required. |
| Overlap Validation | System validation. An employee cannot have overlapping shift assignments; capacity, working hours (480 minutes/day, 2,400 minutes/week) and public holidays are checked. |
| ***Actions***  |  |
| Save | Saves shift definitions/assignments after validation and records the change in the audit log. |
| Remove Future Assignment | Cancels a Planned assignment with a reason of at least 10 characters. Historical operational records remain traceable. |
| Start / End Shift | Employee actions on their own shift. Housekeeping Staff receive supplies at start and return the remainder at end. |

### **12.2 Shift Handover** {#12.2-shift-handover}

#### ***12.2.1 Shift Handover Detail*** 

**UI Layout**

![][image53]

**Screen / Function Description**

This screen allows Housekeeping Supervisor; Housekeeping Staff; Maintenance Supervisor; Storekeeper; Operations Manager; receiving employee to:

133. Prepare a snapshot of the sender's open work at the end of a shift.  
134. Select the receiving employee and record item-specific/general notes.  
135. Submit the handover for acknowledgment.  
136. Allow the receiver to acknowledge or reject the handover.

On this screen, the user can also:

137. Keep the submitted snapshot unchanged for historical traceability.  
138. Require source-record reassignment through the appropriate assignment use case rather than through handover alone.

**Mapped Use Cases:** UC-140 Manage Operational Shift Handover

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Handover Header***  |  |
| Handover No. | Read-only system identifier if implemented. |
| Sender | Read-only current authenticated employee. |
| Receiver | Data type: user reference. Required. Must be an employee of the same department on the next shift. |
| Submitted Time | Read-only server timestamp. |
| Status | Read-only enum such as Pending Acknowledgment, Acknowledged or Rejected. |
| ***Snapshot Items***  |  |
| Open Operational Tasks | Read-only snapshot of the sender's open tasks at submission time. |
| Cleaning / Rework Tasks | Read-only snapshot of open cleaning/rework work. |
| Incidents | Read-only snapshot of relevant open incidents. |
| Internal Requests | Read-only snapshot of open internal requests handled by the sender. |
| Unready Rooms | Read-only snapshot included for lead roles where applicable. |
| Item Note | Data type: multiline string per snapshot item. Optional. |
| General Note | Data type: multiline string. Optional. |
| ***Actions***  |  |
| Submit | Creates the handover as Pending Acknowledgment and notifies the receiver. |
| Acknowledge | Receiver action. Records acknowledgment time once and confirms awareness; it does not automatically reassign each source work item. |
| Reject Reason | Data type: multiline string. Required when rejecting. Minimum 10 characters under the common rejection rule. |

## **13\. Internal Request Management (FE-13)** {#13.-internal-request-management-(fe-13)-1}

### **13.1 Internal Requests** {#13.1-internal-requests}

#### ***13.1.1 Internal Request List*** 

**UI Layout**

![13.1.1.png][image54]

**Screen / Function Description**

This screen allows Housekeeping Supervisor; Housekeeping Staff; Maintenance Supervisor; Reception; Storekeeper; Operations Manager and Owner (read-only) to:

139. View requests the user sent, received or that wait for the user's role.  
140. Switch between queues: mine, waiting for me and all.  
141. Search requests and review status, queue and handler.  
142. Open the complete request history and processing timeline.

On this screen, the user can also:

143. Create a new cross-department internal request.  
144. Withdraw a request that is still Pending Acceptance when the current user is the requester.

**Mapped Use Cases: UC-114 Create Internal Request; UC-123 View Internal Request History; UC-166 Process Request Queue; UC-153 Request and Process Supply Refill**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Direction | Data type: enum/dropdown. Optional. Allowed values: Sent, Received, All. Initial value may depend on role. |
| Status | Data type: enum/dropdown. Optional. Initial value: All Statuses. |
| Request Type | Data type: reference/dropdown. Optional. |
| Priority | Data type: enum/dropdown. Optional. Allowed values: Low, Normal, High, Critical. |
| Department | Data type: department reference. Optional. |
| Handler | Data type: user-reference filter. Optional if implemented. |
| Overdue Only | Data type: boolean/toggle. A request is overdue when it is not Closed/Rejected/Cancelled and current time is after the deadline. |
| Search | Data type: string/text input. Optional. |
| ***Request List***  |  |
| Internal Request Table | Read-only table. Recommended columns: Request No., Title/Type, Requester, Receiving Department, Handler, Priority, Deadline, Status, Overdue Flag. Default sorting is by Deadline for history/list monitoring. |
| Pagination | Default 20 rows/page; maximum 100\. |
| ***Actions***  |  |
| Create Request | Action. Opens Internal Request Detail in create mode. |
| View Detail | Row action. Opens routing, decisions, handlers, handovers, progress, linked work, escalations and result. |
| Withdraw | Requester action available only while the request is Pending Acceptance. Requires a reason and changes the request to Cancelled. |

#### ***13.1.2 Internal Request Detail*** 

**UI Layout**

![13.1.2.png][image55]

**Screen / Function Description**

This screen allows Requester; receiving handler; department authority; Operations Manager and Owner as viewers to:

145. Create and process a support request between departments or users according to its type.  
146. Route, accept/reject and assign the request to a responsible handler.  
147. Update progress and attach evidence.  
148. Complete, confirm, hand over or reopen the request through controlled actions.

On this screen, the user can also:

149. Require the requester's confirmation before the request is closed.  
150. Claim or release a request that waits in a role queue.

**Mapped Use Cases: UC-114 Create Internal Request; UC-115 Route and Assign Internal Request; UC-116 Accept/Reject Internal Request; UC-117 Update Internal Request Progress; UC-118 Create Linked Operational Work; UC-119 Record Request Handover; UC-120 Complete Internal Request; UC-121 Reopen Internal Request; UC-122 Escalate Overdue Internal Request; UC-123 View Internal Request History; UC-166 Process Request Queue**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Request Information***  |  |
| Request No. | Read-only system identifier after creation. |
| Request Type | Data type: reference/dropdown. Required. Material need types must use Material Request instead of Internal Request. |
| Requesting Department | Read-only department of the requester/source context. |
| Receiving Department | Data type: department or user reference, as allowed by the request type. Required and must be active. |
| Title | Data type: string/text input. Required. Maximum length: not specified in the SRS. |
| Description | Data type: multiline string. Required. |
| Location | Data type: room/area/location reference. Optional. |
| Priority | Data type: enum/dropdown. Required. Allowed values: Low, Normal, High, Critical. |
| Desired Deadline | Data type: datetime. Required. Must satisfy server-time/deadline validation. |
| Attachments | Data type: file upload. Optional. JPG/PNG/PDF; max 10 MB/file, 5 files/upload. |
| Requester | Read-only authenticated user. |
| Handler | Data type: user reference when assigned. Must belong to the current receiving department. |
| Status | Read-only workflow enum: Draft, Submitted, Pending Acceptance, Accepted, In Progress, Completed, Closed, Rejected or Cancelled. |
| ***Processing***  |  |
| Progress | Data type: integer/percentage. Range 0-100. Reaching 100 does not close the request. |
| Progress Notes | Data type: multiline string. Optional during update. |
| Linked Work | Read-only/action list of related Cleaning Task, Incident, Material Request or Operational Task. Creating linked work uses the target process and permissions and does not automatically close the request. |
| Route Target Department | Data type: department reference. Used by the department authority while the request is Submitted. |
| Reject / Route Reason | Data type: multiline string. Rejection requires a reason; common exception reason minimum is 10 characters. |
| Changed Deadline Reason | Data type: multiline string. Required when the receiving handler changes the deadline. |
| Handover Receiver | Data type: user reference. Must be an eligible handler in the receiving department. Responsibility transfers only after acknowledgment. |
| Handover Summary / Note | Data type: multiline string. Required/used to explain current status during handover. |
| Result Note | Data type: multiline string. Required when the handler completes the request. |
| Reopen Reason | Data type: multiline string. Required. Minimum 10 characters. Reopen allowed within 7 days after closure and returns the request to the last handler. |
| Escalation Changes | Controlled fields for Operations Manager on overdue/at-risk requests: new Priority, Deadline, Receiving Department or Handler. |
| Escalation Reason | Data type: multiline string. Required for escalation/manual override. |
| ***Actions***  |  |
| Accept / Reject | Handler action while Pending Acceptance. Rejection requires reason. |
| Assign / Route | Department authority action. Assigns the handler of the receiving department. |
| Update Progress | Current handler action. |
| Complete | Handler action. Allowed only when all mandatory linked work is closed and no handover is pending; the requester confirms the result. |
| Reopen / Escalate | Controlled actions subject to reopen window or overdue/at-risk eligibility. |

## **14\. Notification & Operational Dashboard (FE-14)** {#14.-notification-&-operational-dashboard-(fe-14)-1}

### **14.1 Operational Dashboard** {#14.1-operational-dashboard}

#### ***14.1.1 Dashboard*** 

**UI Layout**

![14.1.1.png][image56]

**Screen / Function Description**

This screen allows Operations Manager; Owner; Housekeeping Supervisor; Maintenance Supervisor; Storekeeper (own area) to:

151. Display role-authorized operational KPIs for rooms, tasks, incidents/maintenance and inventory/materials.  
152. Filter management metrics by branch, department and period.  
153. Use one consistent snapshot time for all figures on the dashboard.  
154. Drill down from a metric to the corresponding operational screen.

On this screen, the user can also:

155. Display N/A instead of 0 when a ratio has no denominator.  
156. Show missing-source warnings rather than silently treating unavailable data as zero.

**Mapped Use Cases: UC-131 View Room Readiness Dashboard; UC-132 View Task Workload Dashboard; UC-133 View Incident and Maintenance Dashboard; UC-134 View Inventory and Material Dashboard; UC-169 View Operations Action Center; UC-170 Monitor All Branches**

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Dashboard Filters***  |  |
| Branch | Data type: reference/dropdown. Optional. Values are limited to branches in the user's management scope. |
| Department | Data type: department-reference dropdown. Optional. |
| Period From | Data type: date/datetime. Optional. Default period is the last 30 days. |
| Period To | Data type: date/datetime. Optional. Must not be earlier than Period From. |
| Snapshot Time | Read-only server timestamp. All metrics shown together must use the same snapshot time. |
| ***Room Readiness KPIs***  |  |
| Ready Rooms | Read-only integer count. |
| Pending Cleaning | Read-only integer count. |
| Cleaning In Progress | Read-only integer count. |
| Pending Inspection | Read-only integer count. |
| Rework Required | Read-only integer count. |
| Blocked Rooms | Read-only integer count. |
| Ready Ratio | Read-only percentage \= Ready Rooms / Active Rooms. Display N/A when denominator is 0\. |
| Overdue Cleaning Tasks | Read-only integer/KPI count. |
| First-Time Inspection Pass Rate | Read-only percentage/KPI. Display N/A when denominator is 0\. |
| ***Other Operational KPIs***  |  |
| Task Workload Summary | Read-only chart/card summary by status, department, employee, priority, time and overdue status as authorized. |
| Incident & Maintenance Summary | Read-only chart/card summary of open incidents, severity, response/completion times, recurring incidents and preventive maintenance. |
| Inventory & Material Summary | Read-only chart/card summary of stock levels, below-minimum items, receipts/issues, material fulfillment and replenishment needs. |
| ***Actions***  |  |
| Drill Down | Selecting a card/chart opens the relevant operational List/Board with corresponding filters applied. |

## **15\. Operational Reports & Audit History (FE-15)** {#15.-operational-reports-&-audit-history-(fe-15)-1}

### **15.1 Reporting** {#15.1-reporting}

#### ***15.1.1 Operational Reports*** 

**UI Layout**

![15.1.1.png][image57]

**Screen / Function Description**

This screen allows Operations Manager; Owner to:

157. Select an operational report type and configure its filters.  
158. Preview report results using one consistent snapshot time.  
159. Export the same filtered snapshot.  
160. Limit report content to fields and branches the user is authorized to access.

On this screen, the user can also:

161. Refuse exports that exceed the configured row limit rather than truncating them.  
162. Record successful exports in the audit log.

**Mapped Use Cases:** UC-135 Generate and Export Operational Reports

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Report Selection and Filters***  |  |
| Report Type | Data type: enum/reference dropdown. Required. Values come from the operational report catalog (RPT-01 to RPT-07 in the SRS). |
| Period From | Data type: date/datetime. Required according to report. Default reporting period is the last 30 days. |
| Period To | Data type: date/datetime. Required according to report. Must not be earlier than Period From. |
| Branch | Data type: reference/dropdown. Optional/required according to scope. User cannot select a branch outside authorized scope. |
| Department | Data type: reference/dropdown. Optional. Must be valid for selected Branch. |
| Additional Report Filters | Report-specific fields such as Status, Priority, Room, Asset, Item or other criteria. Values must be limited to the user's scope. |
| ***Preview and Output***  |  |
| Preview | Action. Validates filters and generates the report at one Snapshot Time without changing operational data. |
| Snapshot Time | Read-only server timestamp. Preview and export must use the same snapshot and filters. |
| Report Result | Read-only table/chart. Missing values are not silently converted to 0; ratios with zero denominator display N/A. |
| Export Format | Data type: enum/dropdown. Required when exporting. Allowed values: CSV, XLSX, PDF. |
| Export | Action. Creates a file with the same filters/snapshot and records the export in the audit log. |
| Export Row Limit | Validation. Maximum 50,000 data rows per export file. Larger result sets must be refused and the user must narrow the filters. |
| No Data / Missing Data Message | Read-only informational message shown when no records match or source data is incomplete. |

### **15.2 Audit History** {#15.2-audit-history}

#### ***15.2.1 Audit Log*** 

**UI Layout**

![15.2.1.png][image58]

**Screen / Function Description**

This screen allows Administrator; Operations Manager (assigned branch) to:

163. View the history of important create, update, approval, rejection, completion and critical actions.  
164. Filter audit entries by period, actor, entity type, action and branch.  
165. Search and sort the audit trail, newest first by default.  
166. Open an audit entry to inspect detailed before/after values where available.

On this screen, the user can also:

167. Keep audit records append-only and read-only.  
168. Prevent editing or deletion of audit history through the UI.

**Mapped Use Cases:** UC-136 View Audit Logs; UC-137 Inspect Record Change History

**Field Description**

| Field Name | Description |
| :---- | :---- |
| ***Search and Filters***  |  |
| Date From | Data type: date/datetime. Optional. |
| Date To | Data type: date/datetime. Optional. Must not be earlier than Date From. |
| Actor | Data type: user-reference filter. Optional. |
| Entity Type | Data type: enum/reference dropdown. Optional. Example entity types include User, Room, Task, Incident, Asset, Stock Transaction and Material Request. |
| Action | Data type: enum/reference dropdown. Optional. Examples: Create, Update, Approve, Reject, Assign, Complete, Close, Reopen, Deactivate. |
| Branch | Data type: branch-reference dropdown. Optional and restricted to authorized scope. |
| Search | Data type: string/text input. Optional. |
| ***Audit Entries***  |  |
| Time | Read-only timestamp column. Generated by the server. Default list ordering is newest first. |
| Actor | Read-only user/reference column identifying who performed the action. |
| Action | Read-only action column. |
| Entity | Read-only affected entity/object reference. |
| Summary | Read-only brief description of the event. |
| Before / After Values | Read-only detailed values shown in the selected audit entry when available. |
| Pagination | Default 20 rows/page; maximum 100\. |
| ***Actions and Constraints***  |  |
| View Detail | Row action. Opens actor, time, action, entity and before/after change information. |
| Edit / Delete | Not available. Audit records are append-only, read-only for all users and retained for 365 days according to the SRS retention parameter. |

## **16\. Background Job Inventory** {#16.-background-job-inventory}

### **16.1 Check Overdue and At-Risk Work (JOB-01)** {#16.1-check-overdue-and-at-risk-work-(job-01)}

***Trigger***: Scheduled — every 5 minutes (SYS-PAR-15)

***Purpose***: Detects cleaning/rework tasks, incidents, maintenance occurrences, operational tasks and internal requests that become overdue or at risk, and alerts the responsible users (UC-127).

***Processing steps*****:**

1. Read the scan interval (SYS-PAR-15) and the at-risk threshold (SYS-PAR-21).

2. Find open records whose due time has passed (overdue) or whose elapsed time has reached SYS-PAR-21 of the allowed time (at risk) (GBR-055, GBR-080).

3. For each record without an open alert episode, create one in-app notification for the assignee and the responsible supervisor or manager (GBR-158).

4. Close the alert episode of records that are no longer overdue or at risk, so that a later recurrence raises a new alert.

5. Log the number of alerts created in this run.

***Failure behavior*****:**

| Scenario | System behavior |
| ----- | ----- |
| Database unreachable | The run ends without changes and logs an error. The next run checks again; no alert is lost or duplicated because episodes are checked before sending. |
| Notification cannot be created | The alert is queued and re-created by JOB-03 (GBR-010). |

### **16.2 Check Low Stock (JOB-02)** {#16.2-check-low-stock-(job-02)}

***Trigger***: Scheduled — every 5 minutes (SYS-PAR-15)

***Purpose***: Compares available stock with the minimum stock level of each warehouse and item, and alerts the responsible users (UC-128).

***Processing steps*****:**

1. Find warehouse/item pairs that have a minimum stock level (GBR-094).

2. Select the pairs whose available quantity is below the minimum level.

3. For each pair without an open low-stock episode, create one in-app notification for the responsible users (GBR-158).

4. Close the episode of pairs whose available quantity is back at or above the minimum level.

5. Log the number of alerts created in this run.

***Failure behavior*****:**

| Scenario | System behavior |
| ----- | ----- |
| Database unreachable | The run ends without changes and logs an error. The next run checks again. |
| Item without a minimum level | The item is skipped; it never raises a low-stock alert (GBR-094). |

### **16.3 Retry Failed Notifications (JOB-03)** {#16.3-retry-failed-notifications-(job-03)}

***Trigger***: Scheduled — every 5 minutes

***Purpose***: Re-creates notifications that could not be created after a successful business operation (GBR-010).

***Processing steps*****:**

1. Find queued notifications that have not been created yet.

2. Check that each recipient still has read permission on the source record (GBR-010).

3. Create the notification and remove it from the queue.

4. Log the number of notifications created and still queued.

***Failure behavior*****:**

| Scenario | System behavior |
| ----- | ----- |
| Notification still cannot be created | The item stays in the queue and is retried in the next run. The business data is not affected. |
| Recipient no longer has permission | The item is removed from the queue without creating a notification. |

### **16.4 Generate Preventive Maintenance Occurrences (JOB-04)** {#16.4-generate-preventive-maintenance-occurrences-(job-04)}

***Trigger***: Scheduled — daily at 0:30 AM

***Purpose***: Creates maintenance occurrences for Active preventive maintenance schedules before their due dates (GBR-083).

***Processing steps*****:**

1. Find Active schedules whose next due date is within SYS-PAR-16 days and that have no occurrence for that due date.

2. Create the occurrence, assigned to the schedule's default assignee or Pending Assignment if none (GBR-083).

3. Calculate the next due date from the scheduled due date, not from the completion date.

4. Send an assignment notification to the assignee (UC-124).

5. Log the number of occurrences created.

***Failure behavior*****:**

| Scenario | System behavior |
| ----- | ----- |
| Error while creating one occurrence | That schedule's transaction is rolled back and logged; other schedules continue. The next run creates it again. |
| Job runs twice for the same day | No duplicate is created because one schedule can have only one occurrence per due date. |

### **16.5 Generate Recurring Tasks (JOB-05)** {#16.5-generate-recurring-tasks-(job-05)}

***Trigger***: Scheduled — daily at 0:45 AM

***Purpose***: Creates task occurrences for Active recurring task series before they are due (GBR-124).

***Processing steps*****:**

1. Find Active task series whose next occurrence is due within SYS-PAR-17 day(s) and has not been created.

2. Create the task occurrence with the series' default assignee (GBR-124).

3. Send an assignment notification to the assignee (UC-124).

4. Log the number of tasks created.

***Failure behavior*****:**

| Scenario | System behavior |
| ----- | ----- |
| Error while creating one task | That series' transaction is rolled back and logged; other series continue. The next run creates it again. |
| Job runs twice for the same day | No duplicate is created because one series can have only one occurrence per due date. |

### **16.6 Clean Up Old Notifications and Audit Log Entries (JOB-06)** {#16.6-clean-up-old-notifications-and-audit-log-entries-(job-06)}

***Trigger***: Scheduled — daily at 2:00 AM

***Purpose***: Deletes notifications and audit records older than their retention periods to prevent unbounded database growth (GBR-160, GBR-164).

***Processing steps*****:**

1. Read the notification retention (SYS-PAR-14) and the audit log retention (SYS-PAR-13).

2. Delete notifications older than SYS-PAR-14 days in batches.

3. Delete audit records older than SYS-PAR-13 days in batches.

4. Log the number of records deleted.

***Failure behavior*****:**

| Scenario | System behavior |
| ----- | ----- |
| Database timeout during delete | The current batch is rolled back and a warning is logged. The next run continues; no data is corrupted. |
| Retention period not configured | The job uses the default of 365 days and logs a warning. |

## **17\. External API Inventory** {#17.-external-api-inventory}

### **17.1 HTTP Method: URL pattern (API-ID)** {#17.1-http-method:-url-pattern-(api-id)}

### **17.2 VnPay Webhook (API-02)** {#17.2-vnpay-webhook-(api-02)}

| *URL* | SMTP: smtp.gmail.com:587 (STARTTLS) or the configured SMTP host |
| :---- | :---- |
| ***Purpose*** | Sends the temporary password of a credential reset to the employee's stored email (UC-167) |
| ***Caller*** | HotelOps (outbound only); no external system calls HotelOps |
| ***Auth*** | Gmail address and app password entered by the Administrator for the request, or the configured SMTP account; credentials are never stored |

### **17.3 SePay Webhook (API-03)** {#17.3-sepay-webhook-(api-03)}

# **IV. Non-Functional Requirements** {#iv.-non-functional-requirements}

## **4\. Non-Functional Requirements** {#4.-non-functional-requirements}

### **4.1 Interfaces** {#4.1-interfaces}

#### **4.1.1 User Interfaces**

* The system shall provide a responsive web-based user interface for all authorized users.  
* The website shall display correctly on commonly used modern browsers, including Google Chrome, Microsoft Edge, Mozilla Firefox, and Safari.  
* The interface shall be usable on common desktop, laptop, and tablet screen sizes without broken layouts, overlapping components, or inaccessible functions.  
* Navigation, buttons, forms, tables, status indicators, search fields, filters, and confirmation dialogs shall use a consistent layout throughout the application.  
* The system shall display only menus, screens, data, and actions that the authenticated user is authorized to access.  
* Operational lists shall provide appropriate search, filtering, sorting, and pagination functions where the amount of data is large.  
* Important operational information such as room, task status, responsible person, priority, due time, inspection result, maintenance status, and stock status shall be clearly visible on relevant screens.  
* Status values shall be displayed consistently across list, detail, dashboard, and report screens.  
* Required fields shall be clearly marked and validated before data is submitted.  
* Validation messages shall identify the invalid field and provide clear information so that the user can correct the input.  
* The system shall display confirmation dialogs before important operations that can significantly affect operational data, such as cancellation, status completion, inventory adjustment, or deactivation.  
* Success and failure messages shall be displayed immediately after a user performs an operation.  
* The user interface shall use English as the primary language.  
* Terminology displayed on the user interface shall remain consistent with the terminology defined in the project's use cases and business requirements.  
* Date and time formats shall be displayed consistently throughout the system.  
* The system shall preserve the user's search and filtering context when returning from a detail screen to a list whenever applicable.

#### **4.1.2 External Interfaces**

* HotelOps shall primarily operate as an internal hotel operations web application.  
* The current system baseline shall not require direct integration with guest-facing systems, online travel agencies, payment gateways, or supplier systems.  
* Any communication between the web client and the application server shall use standard web protocols.  
* Client-server communication in the deployed environment shall use HTTPS.  
* External or infrastructure services, such as the email service used to send temporary passwords, shall not control the execution of the core hotel operational workflows.  
* Failure of a supporting external service shall not cause unrelated core operations such as housekeeping task processing, maintenance updates, inventory recording, or internal request processing to fail.  
* When a supporting service cannot be reached, the system shall display an appropriate message and record the failure for technical review where applicable.  
* Authentication credentials, service keys, or configuration secrets related to infrastructure services shall not be exposed through the user interface.

### **4.2 Quality Attributes** {#4.2-quality-attributes}

#### **4.2.1 Usability**

The system shall be designed for hotel operational users with different responsibilities and levels of technical experience. The interface shall therefore emphasize simplicity, consistency, and ease of operation.

* Users shall be able to understand and perform the main functions associated with their assigned role after a short period of system familiarization.  
* Common operations shall require as few unnecessary navigation steps as possible.  
* Screens serving similar purposes shall follow a consistent layout and interaction pattern.  
* The system shall clearly differentiate between editable data, read-only information, available actions, and current status.  
* Important actions shall be placed in visible and predictable positions on relevant screens.  
* Error messages shall be written in understandable language and shall indicate how the user can resolve the problem.  
* Users shall not be required to understand technical database identifiers or system implementation details to perform normal operations.  
* The system shall provide appropriate empty-state messages when no data matches the selected filters.  
* The system shall clearly indicate loading or processing states for operations that are not completed immediately.  
* The system shall prevent repeated submission where a repeated click could create duplicate operational records.

**Role-specific usability requirements:**

* **Housekeeping Staff** shall be able to quickly identify assigned cleaning tasks, room information, priority, current status, and required work.  
* **Housekeeping Supervisor** shall be able to monitor housekeeping work, assign tasks, review inspection information, and identify tasks requiring rework.  
* **Maintenance Supervisor shall be able to identify repairs waiting for acceptance, related room or asset information, deadlines, and current work status.**  
* **Reception shall be able to identify ready, reserved and occupied rooms and perform the permitted occupancy actions quickly.**  
* **Storekeeper shall be able to clearly distinguish stock receipt, issue, return, adjustment, transfer, current stock balance, material request and replenishment information.**  
* **Operations Manager shall be able to manage schedules, operational tasks, assets, supply configuration and approvals of replenishment and transfers.**  
* **Operations Manager** shall be able to view operational exceptions, room readiness information, overdue work, and cross-department operational status.  
* **Owner** shall be able to access summarized cross-branch operational reports, dashboards, and audit information according to granted permissions.  
* **Administrator** shall be able to manage system accounts, roles, permissions, hotel organizational structure, and authorized configuration through clearly separated administration functions.

#### **4.2.2 Reliability and Availability**

* The system shall target an availability of at least **95%**, excluding planned maintenance periods.  
* Core hotel operational data shall remain consistent when users create, update, approve, complete, or cancel operational records.  
* A failure during a multi-step update shall not leave the related business data in a partially committed state.  
* Duplicate submissions shall not create duplicate inventory transactions, task status transitions, approvals, or other critical business records.  
* Failure of a non-critical supporting function shall not make the entire application unavailable.  
* Unexpected application errors shall be logged to support troubleshooting.  
* Technical error logs shall not expose passwords, authentication tokens, or other confidential credentials.  
* The system shall preserve successfully committed business transactions if the user's connection is interrupted afterward.  
* The system shall support regular backup of operational and configuration data.  
* Backup data shall include information necessary to restore important operational records such as tasks, inspections, incidents, maintenance activities, inventory transactions, internal requests, user permissions, and audit history.  
* Restoration procedures shall maintain relationships between related business records.  
* Planned system maintenance should be performed outside periods of high hotel operational activity whenever possible.

#### **4.2.3 Performance**

The system shall provide sufficient performance for daily hotel operations across the two hotel branches.

**Page and Data Response**

* Standard pages and operational lists should normally be displayed within 3 seconds under normal operating conditions.  
* Standard create, update, assignment, approval, and status-change operations should normally return a result within 3 seconds after submission.  
* Search, filter, sorting, and pagination operations should normally return results within 3 seconds for standard operational datasets.  
* Dashboard screens should normally display their main operational information within 5 seconds.  
* Standard operational reports should normally be generated within 5 seconds for commonly used filters and reporting periods.  
* Reports that require aggregation of larger datasets may take longer, but the system shall provide an appropriate processing indicator if the user must wait for the result.

**Concurrent Operations**

* The system shall support concurrent access by users from both hotel branches.  
* Concurrent operations shall not result in incorrect stock balances, duplicated status transitions, or overwritten operational decisions.  
* When two users attempt to modify the same record, the system shall prevent an outdated update from silently overwriting a newer committed change.  
* Performance of normal transactional operations shall not significantly degrade when another user generates a report or views a dashboard.

**Database Operations**

* Frequently searched information such as branch, room, department, status, assigned user, task date, incident status, asset, material, and transaction date should be appropriately optimized for retrieval.  
* Large datasets shall use pagination or an equivalent data-loading approach instead of loading all available records at once.  
* Database operations shall retrieve only the information required by the relevant function whenever technically feasible.

#### **4.2.4 Security**

The system shall protect internal hotel operational data against unauthorized access, modification, disclosure, and loss.

**Authentication**

* Users shall authenticate before accessing protected system functions.  
* Passwords shall never be stored in plain text.  
* User passwords shall be stored using an appropriate secure one-way password hashing mechanism.  
* Authentication credentials shall not be displayed or recorded in application logs.  
* A user session shall become invalid after the user logs out, after the user changes the password or after an Administrator resets the password.  
* The system shall reject requests associated with invalid or expired authentication sessions.

**Role-Based Access Control**

* The system shall implement Role-Based Access Control (RBAC).  
* Authorization shall follow the assigned role, branch, and department scope where applicable.  
* The supported roles are:  
  * Administrator  
  * Operations Manager  
  * Housekeeping Supervisor  
  * Housekeeping Staff  
  * Maintenance Supervisor  
  * Reception  
  * Storekeeper  
  * Owner  
* Users shall only be able to view or modify records that fall within their permitted access scope.  
* Unauthorized functions shall not be displayed as available actions on the user interface.  
* Hiding a function on the user interface shall not be considered sufficient authorization protection; the server shall also validate the user's permission before executing the request.  
* A user who manually modifies a URL or request parameter shall not gain access to records outside their authorized scope.  
* Branch-scoped users shall not be able to view or modify another branch's records unless explicitly granted cross-branch permission.  
* Department-scoped users shall not be able to perform unauthorized actions on another department's operational records.

**Input and Data Protection**

* User input shall be validated before being stored or used in a business operation.  
* Database access shall use safe parameterized operations or equivalent mechanisms to reduce SQL injection risks.  
* Data displayed in web pages shall be handled appropriately to reduce Cross-Site Scripting risks.  
* Uploaded files shall be validated according to configured file type and size restrictions.  
* Unauthorized users shall not be able to access protected uploaded files by directly manipulating a file URL or identifier.  
* Client-server communication shall use HTTPS in the deployed environment.

**Audit and Traceability**

* Important operational actions shall be recorded with sufficient information to identify who performed the action and when it occurred.  
* Audit information should include the acting user, timestamp, action, affected record, and relevant status or value changes.  
* Important events such as permission changes, task assignment, inspection decisions, maintenance closure, inventory adjustment, operational status changes, and record deactivation shall be traceable.  
* Normal operational users shall not be permitted to modify or delete audit history.  
* Deactivated users shall remain identifiable in historical operational and audit records.

#### **4.2.5 Safety and Data Protection**

The system shall protect the integrity of operational information because incorrect or lost data may affect housekeeping, maintenance, room readiness, inventory, and internal hotel coordination.

* The system shall prevent incomplete or invalid operational transactions from being treated as successfully completed.  
* Critical operations shall be validated before the resulting status or inventory information is committed.  
* The system shall request confirmation before actions that may significantly change or deactivate important operational data.  
* Inventory adjustments shall retain sufficient information to identify the reason, responsible user, time, and resulting stock change.  
* Posted inventory transactions shall not be silently overwritten; corrections shall remain traceable.  
* A completed housekeeping task shall retain its historical information for subsequent inspection and audit purposes.  
* Inspection results shall remain associated with the corresponding housekeeping task and room.  
* Maintenance activities shall remain traceable to the associated incident, room, and asset where applicable.  
* Closing a maintenance incident shall not automatically change unrelated room operational information without the required business action.  
* Operational task history shall be retained after completion to support reporting and accountability.  
* Users shall receive a clear warning when an operation cannot be completed because another related record has changed or an applicable business condition has not been satisfied.  
* System failures shall not cause successfully committed operational data to disappear or revert without an explicit recovery process.  
* Backup and restoration procedures shall preserve business relationships and transaction consistency.

# **V. Requirement Appendix** {#v.-requirement-appendix}

## **1\. Business Rules** {#1.-business-rules}

| GBR-ID | Rule Statement | Applies To | Rationale | Enforced By |
| :---- | :---- | :---- | :---- | :---- |
| GBR-001 | Every request except Login and Forgot Password requires a valid, unexpired and unrevoked session. | All use cases except UC-001 | Block unauthenticated access | Server permission check |
| GBR-002 | A user may perform a UC only when one of the user's active roles grants the UC permission (Permission Matrix 4.4) and the target record belongs to the user's assigned branch/department scope. A user may hold several roles; effective permissions are the union of the roles' grants, limited by scope. | All use cases | Least privilege and data separation between branches/departments | Server permission check |
| GBR-003 | Mandatory fields must not be empty; leading and trailing spaces are trimmed from codes and names; codes are compared case-insensitively. | UC-001, UC-004, UC-005, UC-008, UC-012, UC-014, UC-015, UC-017, UC-018, UC-020, UC-021, UC-024, UC-025, UC-028, UC-033, UC-039, UC-043, UC-049, UC-051, UC-061, UC-063 to UC-066, UC-075 to UC-077, UC-102, UC-114, UC-120, UC-138 | Prevent incomplete or duplicate data | Server validation |
| GBR-004 | Every referenced record must exist within the user's scope; records selected for a new business operation must be Active. | UC-004, UC-007, UC-010, UC-014, UC-017, UC-020 to UC-022, UC-024, UC-028, UC-050, UC-056, UC-061, UC-065, UC-067 to UC-069, UC-075, UC-079, UC-083, UC-091, UC-100, UC-102, UC-114, UC-115, UC-119, UC-138, UC-140 | Keep relationships valid | Server validation |
| GBR-005 | An update is accepted only if the record's row\_version equals the version the user loaded; otherwise the update is rejected and the user must reload. | UC-005 to UC-010, UC-012, UC-015, UC-016, UC-018, UC-019, UC-021, UC-022, UC-025, UC-026, UC-029 to UC-032, UC-034 to UC-036, UC-040, UC-042, UC-044, UC-045, UC-047, UC-050, UC-052 to UC-055, UC-058, UC-059, UC-061 to UC-064, UC-066 to UC-068, UC-070, UC-074 to UC-078, UC-080 to UC-088, UC-092, UC-093, UC-095, UC-103 to UC-105, UC-107 to UC-110, UC-112, UC-115 to UC-117, UC-120, UC-122, UC-138 | Prevent lost updates by concurrent users | Server transaction |
| GBR-006 | Actions that post, approve, complete or hand over re-check the record's current status inside the same transaction; a repeated submission (double click or retry) of an action already processed is rejected and the current result is shown. | UC-080 to UC-084, UC-087, UC-088 | Prevent double posting and duplicate records | Server transaction |
| GBR-007 | A business operation, its status changes, stock ledger entries, room status recalculation and audit record are saved in one transaction; if any part fails nothing is saved. | UC-004 to UC-010, UC-012, UC-014 to UC-022, UC-024 to UC-026, UC-028 to UC-037, UC-039 to UC-047, UC-049 to UC-070, UC-074 to UC-088, UC-090 to UC-095, UC-097, UC-098, UC-100 to UC-112, UC-114 to UC-123, UC-138 to UC-140 | Keep stock, status and history consistent | Server transaction |
| GBR-008 | Every create, update, status change, approval, posting, reversal, permission change and login/logout is recorded in the audit log with actor, time (UTC), entity, action and before/after values. Passwords, password hashes and tokens are never recorded. | UC-001 to UC-010, UC-012, UC-014 to UC-022, UC-024 to UC-026, UC-028 to UC-037, UC-039 to UC-047, UC-049 to UC-070, UC-074 to UC-088, UC-090 to UC-095, UC-097 to UC-112, UC-114 to UC-123, UC-130, UC-135, UC-137 to UC-140 | Traceability and accountability | Server transaction |
| GBR-009 | Master data and business records that have been referenced are never physically deleted; they are deactivated, cancelled or reversed, and their history remains viewable. | UC-006, UC-008, UC-016, UC-019, UC-026, UC-063, UC-074, UC-076 | Preserve history and references | Server validation |
| GBR-010 | Each committed business event creates at most one in-app notification per recipient, who must have read permission on the source record. If a notification cannot be created, the business operation is still kept and the notification job retries it. | UC-029, UC-030, UC-033, UC-034, UC-036, UC-037, UC-041, UC-044 to UC-047, UC-049, UC-052, UC-053, UC-056 to UC-060, UC-069, UC-080, UC-082 to UC-084, UC-086, UC-090, UC-091, UC-093 to UC-095, UC-097, UC-098, UC-100, UC-103 to UC-107, UC-111, UC-112, UC-114 to UC-117, UC-119 to UC-128, UC-138, UC-140, JOB-03 | Reliable notifications without blocking operations | Server transaction |
| GBR-011 | Reading or acknowledging a notification never approves, accepts, closes or changes the source record. | UC-124 to UC-128, UC-130 | Separate awareness from business decisions | Server validation |
| GBR-012 | Cancellation, rejection, reversal, reopening, deactivation and manual overrides require a reason of at least 10 characters. | UC-006, UC-016, UC-019, UC-022, UC-026, UC-030, UC-037, UC-045, UC-052, UC-054, UC-056, UC-057, UC-059 to UC-062, UC-068 to UC-070, UC-074, UC-079, UC-087, UC-088, UC-093 to UC-095, UC-103, UC-105, UC-106, UC-111, UC-115, UC-121, UC-122, UC-140 | Explainable exceptions | Server validation |
| GBR-013 | The user who approves, verifies or concludes a result must not be the requester, submitter or performer of the same processing cycle. Each cycle stores submitted\_by, performed\_by and verified\_by. | UC-059, UC-087, UC-095, UC-105, UC-111 | Segregation of duties | Server validation |
| GBR-014 | All timestamps are generated by the server, stored in UTC and displayed/calculated in SYS-PAR-10. An end time must not be earlier than its start time; a deadline must not be earlier than its planned start. | UC-028, UC-029, UC-041, UC-046, UC-049, UC-052, UC-053, UC-061, UC-091, UC-102, UC-103, UC-111, UC-114, UC-116, UC-139 | Consistent time calculation | Server validation |
| GBR-015 | Lists are paginated (default SYS-PAR-11), sorted by the UC's default order with the record ID as tie-breaker, and only contain records in the user's scope. A date range end must not precede its start. | UC-013, UC-023, UC-027, UC-037, UC-038, UC-048, UC-071, UC-072, UC-089, UC-099, UC-101, UC-113, UC-123, UC-129, UC-135, UC-136, UC-141 to UC-144 | Predictable and secure queries | Server validation |
| GBR-016 | Attachments must have an allowed format (SYS-PAR-07), at most SYS-PAR-08 MB per file and SYS-PAR-09 files per upload, and must be fully uploaded before the record is saved. Files are stored privately and every download re-checks permission on the source record. | UC-032 to UC-034, UC-036, UC-038, UC-042, UC-043, UC-047 to UC-049, UC-051, UC-055, UC-058, UC-060, UC-062, UC-065, UC-069, UC-071, UC-109, UC-112, UC-114, UC-117 | Protect evidence and storage | Server validation |
| GBR-017 | HotelOps V1 does not handle guest bookings, room sales, guest payment, OTA, accounting, payroll or purchasing. Reservation, check-in, check-out and room move are recorded only as the occupancy status of a room by Reception (GBR-166 to GBR-168). PMS integration is optional and not required in V1. | UC-100, UC-138, UC-145 to UC-147, UC-165 | Keep within Report 1 scope (LI-01 to LI-12) | Process |
| GBR-018 | The system has eight operational roles: Administrator, Owner, Operations Manager, Housekeeping Supervisor, Housekeeping Staff, Maintenance Supervisor, Reception and Storekeeper. The former Department Head duties belong to the Operations Manager; Maintenance Lead and Maintenance Staff are replaced by the Maintenance Supervisor. A user may hold several roles and is still subject to segregation of duties. | UC-008, UC-010 | Fit small teams without weakening controls | Server permission check |
| GBR-019 | Login accepts a username or email with a password. Wrong password, unknown account and Inactive account all return the same message (MSG11) so that account existence is not disclosed. | UC-001, UC-003 | Prevent account enumeration | Server validation |
| GBR-020 | After SYS-PAR-01 consecutive failed attempts the account is locked until now \+ SYS-PAR-02 minutes (locked\_until). A successful login resets the counter. While locked, a correct password returns MSG12; an incorrect password returns MSG11. | UC-001 | Slow down password guessing | Server validation |
| GBR-021 | A session expires after SYS-PAR-06 minutes without activity; each valid request extends it. Logout and password change revoke the session(s). | UC-001 to UC-003, UC-006 | Limit exposure of unattended sessions | Server validation |
| GBR-022 | A password must have at least SYS-PAR-03 characters and contain an uppercase letter, a lowercase letter, a digit and a special character (SYS-PAR-04), and must differ from the current password. | UC-003 | Password strength | Server validation |
| GBR-023 | A new account receives an initial temporary password entered by the Administrator; a credential reset generates a random temporary password that is sent only to the stored email (GBR-192). Temporary passwords are valid for SYS-PAR-05 hours. A session created with a temporary password can only change the password; all other functions are blocked until it is changed. | UC-001, UC-003 to UC-005, UC-167 | Secure first login without email integration | Server validation |
| GBR-024 | Forgot Password never reveals whether an account exists; it always shows MSG14 and the user contacts the Administrator, who resets the credential in UC-005. | UC-001, UC-005 | No public reset token in V1 | Server validation |
| GBR-025 | Username and email are unique across the whole system. | UC-004, UC-005 | One identity per person | Server validation |
| GBR-026 | At least one Active account must keep an active Administrator role with permission administration; deactivating, revoking or reconfiguring that would remove the last one is rejected. | UC-006, UC-008 to UC-010 | Avoid locking the system out of administration | Server validation |
| GBR-027 | An Administrator cannot deactivate their own account or revoke their own Administrator role. | UC-006, UC-010 | Prevent accidental lock-out | Server validation |
| GBR-028 | An account with open assigned work (tasks, cleaning, rework, incidents, internal requests) or with a planned or working shift can be deactivated or moved to another scope only after that work has been reassigned and the shift cancelled or ended. | UC-006, UC-007, UC-010 | No orphan responsibilities | Server validation |
| GBR-029 | Role code is unique and cannot be changed; system roles (the eight actors) cannot be deleted, only their permissions adjusted; the Administrator role's permissions are fixed. | UC-008 | Stable role catalog | Server validation |
| GBR-030 | Permissions are chosen only from the system permission catalog, each with a data scope (Own, Branch or All, see 4.4); granting a permission does not bypass scope, shift or segregation-of-duty rules. | UC-009 | Controlled permission model | Server validation |
| GBR-031 | A user is assigned to one or more branches; within a branch, to one or more departments as employee or as department authority. The department must belong to the branch. Owner and Administrator have system-wide scope; the Operations Manager may be assigned to several branches. | UC-004, UC-007 | Correct data scope | Server validation |
| GBR-032 | Branch code is unique; branch code and name are mandatory. The default timezone is SYS-PAR-10; it cannot be changed while the branch has planned or working shifts. | UC-012 | Consistent branch master data | Server validation |
| GBR-033 | A branch can be deactivated only when it has no active rooms, active user assignments, active warehouses, active assets, open tasks, open incidents or open requests. | UC-012 | No orphan operations | Server validation |
| GBR-034 | Floor/area code is unique within its branch; an area may belong to a floor of the same branch; the parent chain must not form a cycle. | UC-014, UC-015 | Clear location hierarchy | Server validation |
| GBR-035 | A floor/area can be deactivated only when it has no active rooms, active child areas, active assets or open incidents/tasks located there. | UC-016 | No orphan locations | Server validation |
| GBR-036 | Room type code is unique within the branch; its capacity is used only for operations (amenities per cleaning), never for pricing. | UC-017, UC-018 | Operational, not sales, data | Server validation |
| GBR-037 | A room type can be deactivated only when no active room uses it. | UC-019 | Keep rooms classified | Server validation |
| GBR-038 | Room number is unique within the branch; the room's floor and room type must be active and belong to the same branch. | UC-020, UC-021 | Unambiguous room identification | Server validation |
| GBR-039 | A newly created room starts with occupancy status Dirty and readiness Pending Cleaning; it can only become Ready through a passed inspection. | UC-020, UC-022 | No room is Ready without inspection | Server validation |
| GBR-040 | A room can be deactivated only when it is neither Occupied nor Reserved and has no open cleaning task, rework, inspection, incident or effective block; its assets must be moved first. | UC-022 | No hidden open work | Server validation |
| GBR-041 | Department code is unique within the branch; a department may have one responsible user. | UC-024, UC-025 | Clear responsibility | Server validation |
| GBR-042 | A department can be deactivated only when it has no active users, warehouses, open tasks, open internal requests or assets in custody. | UC-026 | No orphan responsibilities | Server validation |
| GBR-043 | Room readiness is calculated by the system, never typed by users. It is recalculated in the same transaction as every source event (cleaning, inspection, rework, block, room activation). Occupancy status changes only through the Reception actions or the readiness evaluation, and each change is stored in room history with old/new status, source event, actor and time. | UC-020, UC-022, UC-027 to UC-031, UC-033, UC-034, UC-044, UC-145 to UC-148, UC-156 | Single trustworthy room status | Server transaction |
| GBR-044 | Room readiness is the first matching condition: (1) Inactive if the room is inactive; (2) Blocked if it has at least one effective block; (3) Pending Cleaning if the current turnover has no cleaning cycle; (4) Cleaning In Progress if its cleaning task is In Progress; (5) Rework Required if the inspection failed or a rework is open; (6) Ready if the cleaning cycle is Completed with a passed inspection; (7) Pending Inspection if cleaning has been submitted; (8) otherwise Pending Cleaning. Cancelled tasks are ignored. | UC-022, UC-027, UC-028, UC-031, UC-034, UC-036, UC-037, UC-044, UC-045, UC-047, UC-056, UC-059, UC-156 | Deterministic status for board and dashboard | Server transaction |
| GBR-045 | A room may have only one open cleaning task (any status other than Completed or Cancelled). | UC-028 | Avoid duplicate cleaning work | Server validation |
| GBR-046 | A cleaning or rework task can be assigned only to an Active user holding the Housekeeping Staff role in the room's branch who is working on the current shift (GBR-186). | UC-029, UC-030, UC-046 | Right person for the job | Server validation |
| GBR-047 | Reassignment is allowed while the cleaning task is Assigned, In Progress or On Hold; the previous assignee's open work interval is closed at the reassignment time and the task returns to Assigned. | UC-030 | Clear ownership and correct time records | Server transaction |
| GBR-048 | Only a Housekeeping Supervisor can cancel a cleaning task, and only while it is Pending Assignment or Assigned (no work started). Cancelled tasks remain in history. | UC-037 | Prevent losing evidence of work done | Server validation |
| GBR-049 | Only the current assignee can start or resume a cleaning task, and only from Assigned or On Hold. | UC-031 | Accountable execution | Server validation |
| GBR-050 | Progress is 0 to 100 percent; reaching 100 does not complete the task. | UC-032, UC-055, UC-109, UC-117 | Completion is an explicit decision | Server validation |
| GBR-051 | Reporting a blocker puts the cleaning task On Hold, closes the assignee's open work interval and notifies the Housekeeping Supervisor. The same open blocker reason cannot be reported twice for one task. | UC-033 | Visible obstacles and correct time records | Server transaction |
| GBR-052 | A cleaning task can be completed only from In Progress by its assignee with a supply reservation; it then becomes Pending Inspection. Open room issues do not prevent the completion but must be reviewed before the inspection is concluded (GBR-187). | UC-034 | Only finished rooms go to inspection | Server validation |
| GBR-053 | Only the assigned Housekeeping Staff can start a rework task; starting it records the acceptance. | UC-035 | Accountable rework | Server validation |
| GBR-054 | A rework task can be submitted only from In Progress by its assignee; it then becomes Pending Reinspection. Rework never consumes another set of amenities. | UC-036 | All defects addressed before reinspection | Server validation |
| GBR-055 | A cleaning or rework task is overdue when it is not Completed/Cancelled and the current time is after its due time. | UC-037, UC-127 | Consistent overdue definition | Server validation |
| GBR-056 | A checklist has at least one criterion; each criterion states whether it is mandatory. Only a Published checklist version can be used for electronic inspections. Paper inspections (GBR-187) do not require an electronic checklist. | UC-039 to UC-041 | Consistent inspection standard | Server validation |
| GBR-057 | A checklist version that has been used by an inspection is never edited; changes create a new version, and the previous version is Retired. Past inspections always show the version they used. | UC-018, UC-040, UC-048 | Historical results stay valid | Server validation |
| GBR-058 | A room is inspected only when its cleaning task is Pending Inspection (or its rework is Pending Reinspection), by a Housekeeping Supervisor; each submission is concluded once. | UC-041 | One clear inspector per cycle | Server validation |
| GBR-059 | The inspector must not be the person who performed the cleaning or rework being inspected. | UC-041, UC-044, UC-047 | Independent quality check | Server validation |
| GBR-060 | Only the Housekeeping Supervisor who inspects the room records the result; a Fail must have a defect note before the inspection is concluded. | UC-042, UC-045 | Complete and justified results | Server validation |
| GBR-061 | The defect note of a failed inspection is stored as a finding; it cannot be changed after the conclusion and is resolved by a passed reinspection. | UC-043 | Immutable inspection evidence | Server validation |
| GBR-062 | An inspection is concluded Passed when the Housekeeping Supervisor records Pass on the paper inspection. Passing sets the cleaning task Completed; the room becomes Ready unless it has an effective block (MSG17). | UC-044 | Readiness only after quality is confirmed | Server transaction |
| GBR-063 | An inspection concluded Failed sets the cleaning task to Rework Required and the room to Rework Required (unless Blocked). A rework request must then be created. | UC-045 | Failed rooms are never Ready | Server transaction |
| GBR-064 | A rework task is created from a failed inspection with an assignee and a time limit; one open rework task per cleaning cycle. | UC-046 | Targeted rework | Server validation |
| GBR-065 | A reinspection covers the open findings of the cleaning cycle. If it passes, the findings, the rework task and the cleaning task are completed; otherwise a new finding is recorded and a new rework task must be requested. | UC-047 | Closed quality loop | Server transaction |
| GBR-066 | A general incident must have a branch and at least one of area or asset; an asset must belong to the selected branch. Broken equipment and missing durable items of a room are reported as room issues (GBR-178). | UC-049 | Locatable incidents | Server validation |
| GBR-067 | Before saving a new incident the system shows open incidents at the same room/area/asset; the reporter may add evidence to an existing one instead. | UC-049 | Reduce duplicate incidents | Server validation |
| GBR-068 | Category and severity (Low, Normal, High, Critical) must be set before triage. Severity Critical immediately alerts the Maintenance Supervisor and Operations Manager. | UC-050 | Fast reaction to critical problems | Server transaction |
| GBR-069 | Triage is done only on new incidents and sets priority, response deadline and resolution deadline. Default deadlines are calculated from detected time and the SLA targets of the priority (reference data); changing them requires a reason. | UC-052 | Measurable service levels | Server validation |
| GBR-070 | An incident can be cancelled as Duplicate or Invalid only before triage; a duplicate must reference the original incident. | UC-052 | Clean incident statistics | Server validation |
| GBR-071 | A repair is accepted by a Maintenance Supervisor, who becomes responsible for it and supervises the external repairer. HotelOps does not manage or assign internal technicians. One open repair per room issue. | UC-053, UC-054 | Right technician | Server validation |
| GBR-072 | Only the responsible Maintenance Supervisor can start the repair; acceptance time is the response time. | UC-054 | Accurate response time | Server validation |
| GBR-073 | The responsible user can put repair work On Hold with a reason and resume it later; holding closes the open work interval. SLA time is not paused. | UC-055 | Transparent waiting time | Server transaction |
| GBR-074 | External repairs do not record material usage; missing durable items are supplied through the warehouse (GBR-181). | UC-055, UC-058, UC-158 | Material usage matches stock movements | Server validation |
| GBR-075 | A room block links one room to one incident/room issue or to a manual reason of the Operations Manager. A block of a room issue is released only when that issue passes reinspection or is rejected; releasing one block does not release the others. | UC-052, UC-056, UC-059, UC-148, UC-156, UC-159 | Precise block removal | Server transaction |
| GBR-076 | An incident can be escalated to the Operations Manager when its severity is Critical or it is at risk (SYS-PAR-21 of the resolution time used) or overdue; only one Open escalation per incident. | UC-057 | Management attention where needed | Server validation |
| GBR-077 | A repair result can be reported only by the responsible Maintenance Supervisor from In Progress with a note of at least 10 characters; the room issue then waits for reinspection and the work interval is closed. | UC-058 | Verified closure | Server transaction |
| GBR-078 | A remedied room issue is verified by a Housekeeping Supervisor who did not perform the repair; other incidents are verified by a Maintenance Supervisor who did not perform the work. A failed verification returns the work with a note. | UC-059 | Independent verification | Server validation |
| GBR-079 | A Closed incident can be reopened within SYS-PAR-19 days with a reason; it returns to Pending Triage as a new processing cycle and previous cycles are kept. | UC-060 | Handle recurring defects | Server validation |
| GBR-080 | An incident is overdue when it is not Closed/Cancelled and now is after its resolution deadline; response is overdue when it has not been accepted by the response deadline. | UC-127, UC-143 | Consistent SLA monitoring | Server validation |
| GBR-081 | A preventive maintenance schedule targets one asset, room or area, has an interval greater than 0 (days, weeks or months), a first due date and a work description; an object cannot have two Active schedules with the same title. | UC-061 | Planned, non-duplicated maintenance | Server validation |
| GBR-082 | Editing a schedule affects only future occurrences; deactivating it does not cancel occurrences already generated. | UC-061 | Do not lose planned work | Server validation |
| GBR-083 | The system generates a maintenance occurrence SYS-PAR-16 days before each due date; it is assigned to the schedule's default assignee or Pending Assignment if none. The next due date is calculated from the scheduled due date, not from the completion date. | UC-061, UC-062, JOB-04 | Fixed maintenance rhythm | Scheduled job |
| GBR-084 | Only the assignee can start and complete an occurrence; every mandatory check item needs a result. Problems found are reported as new incidents linked to the occurrence. | UC-062 | Traceable preventive work | Server validation |
| GBR-085 | Reference codes are unique within their group; used values can only be deactivated and keep their meaning in history. Priority and severity levels are fixed (GBR-194). | UC-063, UC-064 | Stable reference data | Server validation |
| GBR-086 | Asset code is unique; an asset belongs to one branch, one asset type and has exactly one current location (room or area) and at most one custodian user at a time. | UC-065 to UC-067 | One place, one owner | Server validation |
| GBR-087 | A location change is recorded as a movement with old/new location, time, actor and reason, within the same branch. An asset with an open incident or maintenance work needs a confirmation note before moving. | UC-066 to UC-068 | Full movement history | Server transaction |
| GBR-088 | A custody handover moves responsibility only when the designated receiver accepts it; until then the current custodian remains responsible. A rejected handover needs a reason and a new handover may be created. | UC-069 | No gap in responsibility | Server transaction |
| GBR-089 | Asset condition is Good, Fair, Poor, Faulty, Under Repair or Lost. Returning to Good, Fair or Poor after Faulty or Under Repair requires a verified repair performed after the failure. | UC-070 | Condition reflects reality | Server validation |
| GBR-090 | An asset can be retired only when it has no open incident, open maintenance occurrence, active schedule or pending handover; retired assets are excluded from active statistics but keep their history. | UC-073, UC-074 | Clean asset register | Server validation |
| GBR-091 | Warehouse code is unique within the branch. Each branch operates exactly one active warehouse; a second one cannot be activated and the last one cannot be deactivated. A warehouse can be deactivated only when all balances are zero and it has no open documents. | UC-075 | No stock left in inactive places | Server validation |
| GBR-092 | Item code is unique; each item has one base unit that cannot change after the first stock transaction. The item catalog is shared by all branches. | UC-076 | Stable quantities | Server validation |
| GBR-093 | Each additional unit has exactly one positive conversion factor to its base unit. All stock quantities are stored in the base unit and documents keep the factor used. | UC-077, UC-079 to UC-081, UC-083, UC-091, UC-100 | Correct unit conversion | Server validation |
| GBR-094 | Minimum stock level is ≥ 0 and set per warehouse and item; items without a minimum never raise low-stock alerts. | UC-078, UC-128, JOB-02 | Meaningful alerts | Server validation |
| GBR-095 | Requested, received, issued, transferred and returned quantities must be greater than 0; counted quantities must be ≥ 0\. | UC-078 to UC-085, UC-090, UC-091, UC-093, UC-100 | No empty transactions | Server validation |
| GBR-096 | Only Posted (or dispatched/received transfer) documents change stock; drafts, requests and approvals never change stock. | UC-079 to UC-081, UC-090 | Separation of intent and movement | Server transaction |
| GBR-097 | Available stock of a warehouse/item must never become negative after an issue, transfer dispatch, adjustment or reversal. | UC-081, UC-083, UC-087, UC-097 | Physical consistency | Server transaction |
| GBR-098 | A Posted document is never edited or deleted; corrections are made only by reversal (UC-088) or adjustment (UC-087). | UC-080, UC-088 | Audit-proof stock ledger | Server validation |
| GBR-099 | A receipt has at least one line. When posting, the received quantity of each line is entered; a difference from the expected quantity needs a reason. Rejected (damaged) quantities do not increase stock. | UC-079, UC-080 | Stock equals what was really received | Server transaction |
| GBR-100 | A Draft receipt can be edited or cancelled (with reason) by a Storekeeper; a Cancelled receipt never changes stock. | UC-079 | Correct mistakes before posting | Server validation |
| GBR-101 | Every stock issue to a department is linked to an Approved or Partially Issued material request line, and the issued quantity cannot exceed that line's remaining approved quantity. | UC-081, UC-097, UC-098 | Issue only what was approved | Server validation |
| GBR-102 | A return refers to a previous issue; the cumulative returned quantity cannot exceed the issued quantity. It is approved by a Storekeeper other than its creator and posted by a user who did not approve it. Returns do not restore the request's approved quantity. | UC-082 | Accurate returns | Server transaction |
| GBR-103 | Source and destination warehouses differ and belong to different branches. Dispatch requires an approved transfer request (GBR-184) and sufficient source stock and moves the quantity out of the source into in-transit in one transaction. | UC-083 | No stock created or lost in transit | Server transaction |
| GBR-104 | The destination confirms received, damaged and missing quantities per line, possibly in several batches; their total cannot exceed the dispatched quantity not yet confirmed. The transfer is Received when everything dispatched is confirmed, otherwise Partially Received. Damaged and missing quantities need a reason and are reported as transfer losses. | UC-084 | Explain every unit | Server transaction |
| GBR-105 | A stocktake fixes a cutoff time for one warehouse; system quantities are the balances at the cutoff, and movements after the cutoff are excluded. Only one open stocktake per warehouse. | UC-085, UC-086 | Fair comparison | Server validation |
| GBR-106 | Discrepancy \= counted quantity − system quantity at cutoff; every non-zero discrepancy needs a cause. A stocktake without discrepancies is Reconciled without an adjustment. | UC-086 | Explained differences | Server validation |
| GBR-107 | An adjustment is based on a counted stocktake, approved by a Storekeeper other than its creator and posted by a Storekeeper who did not approve it; a stocktake line can be adjusted only once and only when the balance has not changed since counting. | UC-087 | Controlled write-offs | Server validation |
| GBR-108 | Only posted documents that are not reversals and not part of an inter-branch transfer can be reversed, once, by an offsetting document approved by another Storekeeper. A reversal is rejected if it would make stock negative or if later dependent documents exist; reversing an issue reduces the request's issued quantity. | UC-088 | Safe corrections | Server transaction |
| GBR-109 | The stock ledger lists only posted movements; balance at a date \= sum of posted movements up to that date. No movement in a period does not mean zero balance. | UC-089 | Correct stock reporting | Server validation |
| GBR-110 | A material request has at least one line (item, quantity, unit), a purpose, a receiving department/location and a needed-by time. Material needs must use a material request, not an internal request. | UC-091, UC-093, UC-114 | Complete requests | Server validation |
| GBR-111 | The approver is a Storekeeper of the branch and must always differ from the requester. The same Storekeeper may approve a request created by another user and then issue it. | UC-091, UC-094, UC-095 | Every request has an independent approver | Server permission check |
| GBR-112 | Only the creator can edit a request while Draft, Pending Approval or Needs Information. Editing an Approved request that has nothing issued returns it to Pending Approval and clears approved quantities. | UC-093 | Approval always matches content | Server validation |
| GBR-113 | Only the creator can cancel a request with nothing issued (Draft, Pending Approval, Needs Information or Approved). A Partially Issued request cannot be cancelled; its remainder can be closed by the approver. | UC-093 | Issued stock remains traceable | Server validation |
| GBR-114 | Reviewing a request does not reserve stock. The approver may return it for more information; the creator then edits and resubmits it. | UC-094, UC-096 | Clear review loop | Server validation |
| GBR-115 | Approval is only from Pending Approval; each approved quantity is between 0 and the requested quantity and at least one line must be greater than 0; approving all lines with 0 is a rejection. Rejection needs a reason. | UC-095 | Valid approvals | Server validation |
| GBR-116 | Fulfillable quantity \= min(available stock, remaining approved quantity). Issuing the whole remainder sets Fully Issued; issuing less sets Partially Issued and keeps the remainder open. | UC-081, UC-096 to UC-098 | Transparent fulfillment | Server transaction |
| GBR-117 | The approver can close the unissued remainder of a Partially Issued request with a reason; issued quantities are unchanged. | UC-095 | End requests that will not be completed | Server validation |
| GBR-118 | A request can be linked only to an open work record (cleaning task, incident, maintenance occurrence or operational task) of the same branch; Cancelled or Rejected requests cannot be linked. | UC-092 | Material cost per job | Server validation |
| GBR-119 | Housekeeping Staff, Storekeeper and Operations Manager see the requests of their branch; the Owner sees all; only the creator can edit or cancel a request. | UC-099 | Need-to-know access | Server permission check |
| GBR-120 | A replenishment request is created for items below minimum stock or for shortages of approved material requests; it has lines (item, unit, quantity), the receiving warehouse and optional supplier name and expected date. The same shortage cannot be requested twice in open replenishments. | UC-100 | Lightweight, non-duplicated replenishment | Server validation |
| GBR-121 | Received quantities of a replenishment come only from receipts recorded for it; the cumulative received quantity cannot exceed the approved quantity. The request is Fulfilled automatically when everything approved has been received. | UC-080, UC-101 | Single source of truth for receipts | Server transaction |
| GBR-122 | An open replenishment can be closed by the Storekeeper with a reason when the remaining quantity will not arrive. | UC-101 | Avoid endless pending orders | Server validation |
| GBR-123 | An operational task has a title, category, location or department, expected outcome and at least one completion criterion. A need that has a specialised process (cleaning, incident, material) must use that process instead. | UC-102 | Right workflow for each need | Server validation |
| GBR-124 | A recurring task series defines a rule (daily, weekly on chosen days, or monthly on a day), a default assignee and an end date (optional). The system creates each occurrence SYS-PAR-17 days before it is due; deactivating the series stops future occurrences only. | UC-102, UC-103, JOB-05 | Routine work without manual re-entry | Scheduled job |
| GBR-125 | Priority is Low, Normal, High or Critical. Changing a deadline after assignment requires a reason and keeps the previous deadline in history. | UC-102, UC-103 | Traceable deadline changes | Server validation |
| GBR-126 | A task is assigned only to an Active user with task execution permission (Housekeeping Staff or Operations Manager) in the task's branch. | UC-102, UC-104, UC-106 | Tasks go to people who can do them | Server validation |
| GBR-127 | Reassignment is allowed before the task is Pending Verification; the previous assignee's open work interval is closed and the task returns to Assigned for the new assignee. | UC-104 | Clear ownership | Server transaction |
| GBR-128 | A task can be cancelled by the Operations Manager only while it has no recorded work time (Pending Assignment, Assigned or Accepted). | UC-103 | Do not hide work done | Server validation |
| GBR-129 | Only the assignee can accept or decline an Assigned task; declining requires a reason and returns it to Pending Assignment. | UC-107 | Explicit commitment | Server validation |
| GBR-130 | Only the assignee can start an Accepted task or resume a Paused task. | UC-108, UC-110 | Accountable execution | Server validation |
| GBR-131 | Only In Progress tasks can be paused, with a pause reason; pausing closes the work interval. | UC-110 | Paused time is not work time | Server transaction |
| GBR-132 | A task can be submitted only from In Progress by the assignee, when every mandatory completion criterion has a result; it becomes Pending Verification. | UC-112 | Verifiable results | Server validation |
| GBR-133 | The Operations Manager verifies Pending Verification tasks: Verify closes the task; Reopen requires a reason and sends it back to Accepted for the same assignee. | UC-105 | Quality of task results | Server validation |
| GBR-134 | A Closed task can be reopened by the Operations Manager with a reason and remediation instructions; it becomes Assigned (same or new assignee) as a new cycle. | UC-106 | Handle unsatisfactory results | Server validation |
| GBR-135 | A task is overdue when it is not Closed/Cancelled and now is after its deadline. | UC-113, UC-127 | Consistent overdue definition | Server validation |
| GBR-136 | A user must have a Working workday before starting or resuming any work item (cleaning, rework, maintenance, occurrence, task). | UC-031, UC-035, UC-054, UC-055, UC-062, UC-108, UC-110 | Task time always inside a working day | Server validation |
| GBR-137 | A user has at most one open work interval at any time; to start another work item the current one must be paused, put on hold or completed. | UC-031, UC-035, UC-054, UC-055, UC-062, UC-108, UC-110 | No double-counted time | Server validation |
| GBR-138 | Work intervals are opened and closed automatically by start/resume and pause/hold/complete/reassign events, using server time. Users cannot type or back-date intervals. | UC-030, UC-031, UC-033 to UC-036, UC-054, UC-055, UC-058, UC-062, UC-104, UC-108, UC-110 to UC-112, UC-139 | Objective time records | Server transaction |
| GBR-139 | An executor can request a correction of their own interval with a reason; only the Operations Manager applies it. The change keeps old and new values, must not create overlaps and is audited. | UC-111 | Fix genuine mistakes under control | Server validation |
| GBR-140 | Task effort \= sum of closed work intervals of the task; open intervals are shown separately as provisional; shift duration never replaces task time. | UC-110, UC-111, UC-113, UC-139 | Correct workload figures | Server validation |
| GBR-141 | Shift definitions belong to one department and role and have a name, start, end and capacity; an employee cannot have overlapping shift assignments. A definition with assignments cannot change its department, role or time. Shifts are for operational coordination only, not attendance or payroll. | UC-138 | Within Report 1 scope (LI-05) | Server validation |
| GBR-142 | A user can start only a shift planned for them today, within its scheduled time. A user cannot have two Working shifts. | UC-139 | Workday tied to schedule | Server validation |
| GBR-143 | A shift can be ended only by its owner while Working. For Housekeeping Staff the conditions of GBR-174 apply. | UC-139 | Complete daily records | Server validation |
| GBR-144 | A shift handover snapshots the sender's open items and notes at submission time. Handing over an individual work item becomes effective only when the receiver accepts it; cleaning work can be handed over only before it is accepted or started. | UC-140 | Continuity between shifts | Server transaction |
| GBR-145 | An internal request has a request type, receiving department, title, description, priority and desired deadline; the receiving department must be active. | UC-114 | Routable requests | Server validation |
| GBR-146 | Only the handler (or the department authority) of the receiving department can accept or reject a Pending Acceptance request; rejection needs a reason. | UC-116 | Clear responsibility at intake | Server validation |
| GBR-147 | Routing changes the receiving department; the request stays Pending Acceptance and the previous department keeps no responsibility. | UC-115 | Requests reach the right team | Server validation |
| GBR-148 | A request is assigned to a handler of the receiving department; it becomes In Progress when the handler starts it. | UC-115 | Every request has a handler | Server validation |
| GBR-149 | Only the current handler can update progress; progress 0–100 does not close the request; changing the deadline requires a reason. | UC-117 | Controlled progress updates | Server validation |
| GBR-150 | Work created from a request uses the target process and its permissions (UC-028 for cleaning, UC-049 for incidents, UC-091 for materials, UC-102 for tasks); creating linked work does not close the request. | UC-118 | One process per type of work | Server validation |
| GBR-151 | A handler handover becomes effective only when the designated new handler acknowledges it; until then the sender remains the handler. | UC-119 | No gap in responsibility | Server transaction |
| GBR-152 | A request can be reported completed only by its handler when all mandatory linked work is closed and no handover is pending; it is Closed when the requester confirms the result. | UC-120 | Close only finished requests | Server validation |
| GBR-153 | The requester can reopen a Completed or Closed request within SYS-PAR-18 days with a reason; it returns to the last handler. | UC-121 | Handle unsatisfactory results | Server validation |
| GBR-154 | The requester can withdraw a request only while it is Pending Acceptance; it becomes Cancelled. | UC-123 | Avoid useless work | Server validation |
| GBR-155 | An overdue or at-risk (SYS-PAR-21) request can be escalated by the Operations Manager, who may change priority, deadline, receiving department or handler; one Open escalation per request. | UC-122 | Management intervention | Server validation |
| GBR-156 | An internal request is overdue when it is not Closed/Rejected/Cancelled and now is after its deadline. | UC-122, UC-123, UC-127 | Consistent overdue definition | Server validation |
| GBR-157 | Users see only notifications addressed to them; opening a notification re-checks permission on the source record. | UC-124 to UC-130 | No information leak through notifications | Server permission check |
| GBR-158 | Overdue alerts are checked by the scheduled job; low stock is checked by every stock change and by the scheduled job. An alert is sent once per violation episode; a new alert is sent only after the condition has ended and occurred again. | UC-127, UC-128, JOB-01, JOB-02 | Alerts without spam | Scheduled job |
| GBR-159 | Marking read sets read time once; acknowledging is required for Critical incident alerts and escalations and records the acknowledgment time once. | UC-050, UC-124 to UC-128, UC-130 | Proof of awareness | Server validation |
| GBR-160 | Notifications are kept for SYS-PAR-14 days. | UC-129, JOB-06 | Bounded storage | Scheduled job |
| GBR-161 | A dashboard or report uses one snapshot time for all figures, counts each record once by ID, shows its filters and snapshot time, never treats missing data as 0, and shows N/A when a denominator is 0\. Period figures default to the last SYS-PAR-20 days. | UC-072, UC-073, UC-131 to UC-135 | Trustworthy metrics | Server validation |
| GBR-162 | Dashboards are available to the Operations Manager, Owner, Housekeeping Supervisor, Maintenance Supervisor and Storekeeper for their own area; reports are available to the Operations Manager and the Owner only. All are limited to the branches in their scope. | UC-131 to UC-135 | Management visibility per permission matrix 4.4 | Server permission check |
| GBR-163 | Preview and export use the same filters and snapshot; exports are CSV, XLSX or PDF, contain only permitted fields and at most SYS-PAR-12 data rows (larger results are refused, never truncated). | UC-135 | Consistent, safe exports | Server validation |
| GBR-164 | Audit records are append-only, read-only for everyone and kept for SYS-PAR-13 days. | UC-136, UC-137, JOB-06 | Tamper-proof history | Server validation |
| GBR-165 | In the Incidents List and the Maintenance List, the Maintenance Supervisor, Housekeeping Supervisor and Operations Manager see the records of the branches in scope; the Owner sees all; Housekeeping Staff and Reception see only the room issues they reported; the Storekeeper sees room issues routed to the warehouse. | UC-143, UC-144 | Each person sees the work they are responsible for | Server permission check |
| GBR-166 | Only a Reception user working on the current Reception shift of the branch can reserve, cancel, check in, check out or move a room. A room can be reserved only when it is Ready; it can be checked in only when it is Reserved and still ready. | UC-145 to UC-147 | Approved operation decisions (11/2026) | Server validation |
| GBR-167 | Check-out requires an Occupied room without open cleaning, inspection or rework; it sets the room Dirty and starts a new turnover, so that earlier cleaning results no longer count. | UC-146, UC-147 | Approved operation decisions (11/2026) | Server validation |
| GBR-168 | A move needs a reason and a different Ready room of the same branch. Moving a stay makes the source Dirty and the target Occupied; moving a reservation makes the source Ready and the target Reserved. | UC-147 | Approved operation decisions (11/2026) | Server validation |
| GBR-169 | Only the Operations Manager can block or unblock a room manually, with a reason. A room cannot be unblocked while it has an open room issue or a block whose related work is not closed. | UC-148 | Approved operation decisions (11/2026) | Server validation |
| GBR-170 | Each item or room asset has one current supply configuration per branch: group A (amenities; needs a shift quantity and a consumption per guest greater than 0), group B (durable items) or group C (equipment repaired externally; assets are never stocked). Changes create a new revision. The branch must have exactly one active warehouse. | UC-149, UC-152 | Approved operation decisions (11/2026) | Server validation |
| GBR-171 | At shift start the whole group A set is issued or nothing is issued; in the latter case the allocation is Short with its reason and the shift still starts. The allocation keeps the configuration snapshot of the shift. | UC-151, UC-152 | Approved operation decisions (11/2026) | Server validation |
| GBR-172 | Assigning a cleaning task reserves, per item, room capacity × consumption per guest from the housekeeper's available supplies; the assignment is rejected when any item is insufficient. Reassignment or cancellation releases the reservation. | UC-028 to UC-030, UC-037, UC-171 | Approved operation decisions (11/2026) | Server validation |
| GBR-173 | Completing a cleaning task converts its reservation into used supplies exactly once; it does not issue stock again. | UC-034, UC-036 | Approved operation decisions (11/2026) | Server validation |
| GBR-174 | A Housekeeping Staff shift can be ended only when no assigned work is open (work already submitted for inspection or verification is allowed), no supply is reserved and no refill request is open. Ending returns all remaining supplies to the warehouse and closes the allocation. | UC-090, UC-139, UC-154 | Approved operation decisions (11/2026) | Server validation |
| GBR-175 | A refill request covers only items of the housekeeper's current allocation; one open refill per allocation. The Housekeeping Supervisor may reduce but not remove quantities; the Storekeeper issues all approved quantities or none. | UC-153 | Approved operation decisions (11/2026) | Server validation |
| GBR-176 | A request waits in one role queue and has at most one handler. Only a user of the queue role who is on shift may claim and process it; a claim by a handler who is no longer valid can be taken over. Request status changes only through the actions of its workflow. | UC-054, UC-100, UC-153, UC-155, UC-157, UC-158, UC-166 | Approved operation decisions (11/2026) | Server validation |
| GBR-177 | A replenishment request is approved by an Operations Manager who did not create it; approved quantities are greater than 0 and not higher than requested. Approval never changes stock; an approved request cannot be rejected. | UC-100, UC-101, UC-155 | Approved operation decisions (11/2026) | Server validation |
| GBR-178 | A room issue is Broken (group C object) or Missing (group B object) and its object must belong to the room. Housekeeping Staff reports only for a room of their own current work; Reception reports only Broken and only on shift. Quantity is greater than 0 and the impact is Readiness or Safety. Every issue blocks the room. | UC-156, UC-162 | Approved operation decisions (11/2026) | Server validation |
| GBR-179 | A room issue is approved or rejected by a Housekeeping Supervisor on shift; when it is linked to a cleaning, the cleaning must have been submitted and the supervisor must not have performed it. Rejecting needs a reason and releases the block. | UC-157 | Approved operation decisions (11/2026) | Server validation |
| GBR-180 | A damage is handled by the Maintenance Supervisor who accepts it: one repair work is created, started and reported completed by the same user. The Maintenance Supervisor does not verify the result. | UC-054, UC-055, UC-058 | Approved operation decisions (11/2026) | Server validation |
| GBR-181 | A missing item is requested from the branch warehouse for the room with an explicit quantity; the remedy is reported automatically when the linked request has been fully issued. A failed reinspection needs a new request with the quantity still missing. | UC-158, UC-159 | Approved operation decisions (11/2026) | Server validation |
| GBR-182 | A room issue is reinspected by a Housekeeping Supervisor who did not perform the repair. A pass closes only this issue and releases its own block, except a block of impact Safety, which only the Operations Manager releases; it also concludes the pending inspection of the linked cleaning. A fail returns the issue to the responsible role and keeps the history. | UC-059, UC-159 | Approved operation decisions (11/2026) | Server validation |
| GBR-183 | A room becomes Ready automatically only when the current turnover has a completed cleaning with a passed inspection and no effective block, rework or open issue remains. The evaluation never changes an Occupied, Reserved or Out of Service room. | UC-044, UC-047, UC-056, UC-148, UC-157, UC-159 | Approved operation decisions (11/2026) | Server validation |
| GBR-184 | An inter-branch transfer is requested by the Operations Manager of the receiving branch and approved by the Operations Manager of the supplying branch, who must be another user; approved quantities cannot exceed the available stock. The source Storekeeper dispatches and the destination Storekeeper receives, possibly in several batches. It can be cancelled only before dispatch and cannot be reversed. | UC-083, UC-084, UC-160 | Approved operation decisions (11/2026) | Server validation |
| GBR-185 | The time limit of a cleaning or rework task is 20, 25 or 30 minutes from its assignment. Exceeding it is recorded once per assignment and does not change the task. | UC-028 to UC-030, UC-046, UC-172 | Approved operation decisions (11/2026) | Server validation |
| GBR-186 | A cleaning or rework task is created by a Housekeeping Supervisor working on the current shift and assigned to a housekeeper who is working on the current shift and has no unaccepted cleaning work. | UC-028 to UC-030, UC-046 | Approved operation decisions (11/2026) | Server validation |
| GBR-187 | Room quality is inspected with a paper checklist; HotelOps stores the overall result (Pass/Fail), the inspector, the time and a note of 1 to 2,000 characters (mandatory for Fail). The inspection cannot be concluded while a room issue of the cycle is open. | UC-042 to UC-045, UC-047, UC-059, UC-159 | Approved operation decisions (11/2026) | Server validation |
| GBR-188 | A batch assignment covers 1 to 31 different dates of one month or one week, not in the past and at most 366 days ahead, and 1 to 100 employees; all assignments are created or none. Exceeding SYS-PAR-24 minutes per day or SYS-PAR-25 minutes per week and assigning on public holidays require confirmation. | UC-138, UC-163 | Approved operation decisions (11/2026) | Server validation |
| GBR-189 | A Working shift of a role other than Housekeeping Staff is ended automatically at its scheduled end time. | UC-139, UC-164 | Approved operation decisions (11/2026) | Server validation |
| GBR-190 | An internal request type defines the allowed sender roles, receiving departments and receiving users of the branch; a request must follow its type. | UC-025, UC-114, UC-161 | Approved operation decisions (11/2026) | Server validation |
| GBR-191 | The Owner is read-only for all work. The Operations Manager is read-only for incidents and internal requests; the Operations Manager acts only on replenishment, transfers, rooms, assets, shifts, configuration and operational tasks. | UC-123, UC-166, UC-169, UC-170 | Approved operation decisions (11/2026) | Server validation |
| GBR-192 | A password reset needs the Administrator's own password and a reason, is allowed only for another Active account with a stored email, not for the last Administrator, and at most once every SYS-PAR-22 seconds per account. The temporary password is sent only to the stored email; sender credentials are never stored. | UC-005, UC-167 | Approved operation decisions (11/2026) | Server validation |
| GBR-193 | An Operations Manager may verify an operational task they executed; the self-review is recorded as a separate event. This exception does not apply to repairs, room inspections or material requests. | UC-105 | Approved operation decisions (11/2026) | Server validation |
| GBR-194 | Priority levels (Low, Normal, High, Critical) and severity levels (Low, Normal, High, Critical) are fixed and cannot be created, changed or deactivated in the application. | UC-063, UC-064 | Approved operation decisions (11/2026) | Server validation |

## **2\. System Messages** {#2.-system-messages}

| \# | Message code | Message Type | Context | Content |
| :---: | :---- | :---- | :---- | :---- |
| 1 | MSG01 | Dialog | Session missing, expired or revoked | *Your session has expired. Please log in again.* |
| 2 | MSG02 | Toast message | Missing permission or record outside the user's scope | *You do not have permission to perform this action.* |
| 3 | MSG03 | In red, under the text box | A field or business rule is violated | *{Field}: {reason}. Please check and try again.* |
| 4 | MSG04 | Toast message | Screen or data cannot be loaded | *Unable to load data. Please try again.* |
| 5 | MSG05 | Dialog | Record changed by someone else since it was loaded (row\_version mismatch) | *This record has been changed by another user. Please reload and try again.* |
| 6 | MSG06 | Toast message | Transaction rolled back | *Unable to save. No data has been changed.* |
| 7 | MSG07 | Dialog | Result of a write is unknown or still processing | *The result is not confirmed yet. Please reload the record before trying again.* |
| 8 | MSG08 | Toast message | Create/update/status change saved | *{Object} has been saved successfully.* |
| 9 | MSG09 | Toast message | Record submitted and waiting for another person | *{Object} has been submitted and is waiting for {next step}.* |
| 10 | MSG10 | In line | Query returns no record | *No matching results.* |
| 11 | MSG11 | In line | Wrong credentials, unknown or inactive account | *Invalid username/email or password.* |
| 12 | MSG12 | In line | Correct credentials but account still locked | *Your account is temporarily locked. Please try again after {time}.* |
| 13 | MSG13 | In line | Temporary password expired | *Your temporary password has expired. Please contact the Administrator.* |
| 14 | MSG14 | In line | Forgot Password | *If you need your password reset, please contact the Administrator.* |
| 15 | MSG15 | Dialog | Temporary password generated (retired: reset passwords are sent by email, MSG36) | *Temporary password: {password}. It is shown only once and expires in {hours} hours.* |
| 16 | MSG16 | In red, under the text box | Available stock is lower than the quantity to issue/dispatch | *Insufficient stock for {item}: available {available}, requested {quantity}.* |
| 17 | MSG17 | Toast message | Inspection passed but the room still has an effective block | *Inspection passed. The room remains Blocked until incident {incident} is resolved.* |
| 18 | MSG18 | Toast message | Partial quantity recorded | *Recorded {quantity}. Remaining: {remaining}.* |
| 19 | MSG19 | Toast message | Rejection or decline saved | *{Object} has been rejected. The reason has been recorded.* |
| 20 | MSG20 | Toast message | Record returned for rework or more information | *{Object} has been returned to {person} for {action}.* |
| 21 | MSG21 | Toast message | Business data saved but notification creation failed (will retry) | *The data has been saved, but the notification has not been sent yet. The system will retry.* |
| 22 | MSG22 | Dialog | Segregation-of-duties violation | *You cannot approve or verify a result that you requested, submitted or performed.* |
| 23 | MSG23 | In red, under the text box | Attachment violates format, size or count limits | *Invalid file. Only JPG, PNG or PDF files up to 10 MB each and 5 files per upload are accepted.* |
| 24 | MSG24 | Toast message | Action not allowed in the record's current status | *{Object} is {status} and can no longer be changed by this action.* |
| 25 | MSG25 | Toast message | Report file created | *The report has been exported with the selected filters.* |
| 26 | MSG26 | In line | Export exceeds the row limit | *The report has more than 50,000 rows. Please narrow the filters.* |
| 27 | MSG27 | Toast message | Export file could not be created | *Unable to create the report file. Please try again.* |
| 28 | MSG28 | Toast message | Action already processed (double submission) | *This action has already been processed. Please reload to see the current result.* |
| 29 | MSG29 | In line | Some source data is missing or not yet updated | *Data as of {snapshot}. Missing data: {sources}.* |
| 30 | MSG30 | Dialog | User starts work without a working shift | *Please start your shift before starting work.* |
| 31 | MSG31 | Dialog | User already has an open work interval | *You are working on {item}. Pause, hold or complete it before starting another item.* |
| 32 | MSG32 | Dialog | Similar open incidents found | *Open incidents already exist at this location: {list}. Add information to an existing incident or continue creating a new one.* |
| 33 | MSG33 | Dialog | Before deactivate, cancel, reject, reverse, retire or close | *Are you sure you want to {action} {object}? This cannot be undone.* |
| 34 | MSG34 | Dialog | Deactivation/closing blocked by dependent records | *{Object} cannot be {action} because it still has {dependencies}.* |
| 35 | MSG35 | In red, under the text box | Unique code/number/name already exists | *{Field} '{value}' already exists.* |
| 36 | MSG36 | Toast message | Temporary password sent by email | *A temporary password has been sent to {email}. It expires in {hours} hours.* |
| 37 | MSG37 | Dialog | Email not configured or rejected | *The email could not be sent. The current password has not been changed.* |
| 38 | MSG38 | Dialog | Housekeeper's supplies do not cover the room | *{Employee} does not have enough supplies for this room.* |
| 39 | MSG39 | Dialog | Inspection concluded while a room issue is open | *Please review the open room issue before concluding the inspection.* |
| 40 | MSG40 | Toast message | Shift cannot be started | *You have no planned shift that can be started now.* |
| 41 | MSG41 | Dialog | Hour warning or public holiday needs confirmation | *The selected assignments exceed the working-hour limit or include public holidays. Please confirm to continue.* |

## **3\. Other Requirements** {#3.-other-requirements}

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]

[embedded image omitted from text; see original document]