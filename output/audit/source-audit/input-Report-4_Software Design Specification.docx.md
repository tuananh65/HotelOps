

![][image1]

**CAPSTONE PROJECT REPORT**

**Report 4 – Software Design Specification**

– Hanoi, Aug 2026 –

**Table of Contents**  
[Change Log	7](#change-log)

[I. High Level Design	8](#i.-high-level-design)

[1\. Software Architecture	8](#1.-software-architecture)

[2\. Package Diagram	10](#2.-package-diagram)

[3\. Database Design	12](#bookmark=id.vdqaba4vwfnl)

[3.1 branches	16](#3.1-branches)

[3.2 departments	17](#3.2-departments)

[3.3 users	17](#3.3-users)

[3.4 roles	18](#3.4-roles)

[3.5 permissions	18](#3.5-permissions)

[3.6 role\_permissions	18](#3.6-role_permissions)

[3.7 user\_roles	18](#3.7-user_roles)

[3.8 memberships	19](#3.8-memberships)

[3.9 user\_sessions	19](#3.9-user_sessions)

[3.10 reference\_values	20](#3.10-reference_values)

[3.11 audit\_logs	21](#3.11-audit_logs)

[3.12 attachments	21](#3.12-attachments)

[3.13 notifications	22](#3.13-notifications)

[3.14 locations	23](#3.14-locations)

[3.15 room\_types	24](#3.15-room_types)

[3.16 rooms	24](#3.16-rooms)

[3.17 room\_blocks	25](#3.17-room_blocks)

[3.18 room\_events	25](#3.18-room_events)

[3.19 checklist\_templates	27](#3.19-checklist_templates)

[3.20 checklist\_items	28](#3.20-checklist_items)

[3.21 work\_checklist\_items	28](#3.21-work_checklist_items)

[3.22 inspection\_findings	29](#3.22-inspection_findings)

[3.23 work\_items	30](#3.23-work_items)

[3.24 work\_assignments	32](#3.24-work_assignments)

[3.25 work\_events	33](#3.25-work_events)

[3.26 work\_intervals	34](#3.26-work_intervals)

[3.27 work\_links	34](#3.27-work_links)

[3.28 work\_templates	35](#3.28-work_templates)

[3.29 assets	36](#3.29-assets)

[3.30 asset\_events	37](#3.30-asset_events)

[3.31 warehouses	38](#3.31-warehouses)

[3.32 inventory\_items	39](#3.32-inventory_items)

[3.33 inventory\_policies	39](#3.33-inventory_policies)

[3.34 inventory\_documents	40](#3.34-inventory_documents)

[3.35 inventory\_document\_lines	41](#3.35-inventory_document_lines)

[3.36 document\_events	42](#3.36-document_events)

[3.37 stock\_movements	43](#3.37-stock_movements)

[3.38 supply\_configurations	45](#3.38-supply_configurations)

[3.39 staff\_supply\_allocations	45](#3.39-staff_supply_allocations)

[3.40 staff\_supply\_balances	46](#3.40-staff_supply_balances)

[3.41 staff\_supply\_ledger	46](#3.41-staff_supply_ledger)

[3.42 supply\_reservations	47](#3.42-supply_reservations)

[3.43 supply\_stock\_documents	47](#3.43-supply_stock_documents)

[3.44 request\_workflows	48](#3.44-request_workflows)

[3.45 request\_workflow\_lines	49](#3.45-request_workflow_lines)

[3.46 request\_workflow\_events	50](#3.46-request_workflow_events)

[3.47 workday\_shifts	51](#3.47-workday_shifts)

[3.48 workday\_assignments	52](#3.48-workday_assignments)

[3.49 workday\_events	52](#3.49-workday_events)

[II. Detailed Code Design	53](#ii.-detailed-code-design)

[1\. AuthController	53](#1.-authcontroller)

[1.1 Class Diagram	53](#1.1-class-diagram)

[1.2 Login() \- POST /api/v2/auth/login	54](#1.2-login\(\)---post-/api/v2/auth/login)

[1.3 Me() \- GET /api/v2/auth/me	55](#1.3-me\(\)---get-/api/v2/auth/me)

[1.4 Logout() \- POST /api/v2/auth/logout	55](#1.4-logout\(\)---post-/api/v2/auth/logout)

[1.5 Password() \- POST /api/v2/auth/password	56](#1.5-password\(\)---post-/api/v2/auth/password)

[1.6 Profile() \- PUT /api/v2/auth/profile	57](#1.6-profile\(\)---put-/api/v2/auth/profile)

[1.7 UsersController.ResetPassword() \- POST /api/v2/users/{id}/reset-password	58](#1.7-userscontroller.resetpassword\(\)---post-/api/v2/users/{id}/reset-password)

[2\. DocumentsController	59](#2.-documentscontroller)

[2.1 Class Diagram	59](#2.1-class-diagram)

[2.2 List() \- GET /api/v2/documents?kind=MATERIAL\_REQUEST	60](#2.2-list\(\)---get-/api/v2/documents?kind=material_request)

[2.3 Detail() \- GET /api/v2/documents/{id}	61](#2.3-detail\(\)---get-/api/v2/documents/{id})

[2.4 Create() \- POST /api/v2/documents	62](#2.4-create\(\)---post-/api/v2/documents)

[2.5 AddLine() / Line() \- POST\|PUT /api/v2/documents/{id}/lines	63](#2.5-addline\(\)-/-line\(\)---post|put-/api/v2/documents/{id}/lines)

[2.6 Act() \- submit \- POST /api/v2/documents/{id}/actions/submit	64](#2.6-act\(\)---submit---post-/api/v2/documents/{id}/actions/submit)

[2.7 Act() \- request-information \- POST /api/v2/documents/{id}/actions/request-information	65](#2.7-act\(\)---request-information---post-/api/v2/documents/{id}/actions/request-information)

[2.8 Act() \- approve \- POST /api/v2/documents/{id}/actions/approve	66](#2.8-act\(\)---approve---post-/api/v2/documents/{id}/actions/approve)

[2.9 Act() \- reject \- POST /api/v2/documents/{id}/actions/reject	67](#2.9-act\(\)---reject---post-/api/v2/documents/{id}/actions/reject)

[2.10 Act() \- cancel \- POST /api/v2/documents/{id}/actions/cancel	68](#2.10-act\(\)---cancel---post-/api/v2/documents/{id}/actions/cancel)

[2.11 Act() \- close \- POST /api/v2/documents/{id}/actions/close	69](#2.11-act\(\)---close---post-/api/v2/documents/{id}/actions/close)

[2.12 Derive() \- POST /api/v2/documents/{id}/derive	70](#2.12-derive\(\)---post-/api/v2/documents/{id}/derive)

[2.13 Act() \- post \- POST /api/v2/documents/{id}/actions/post	71](#2.13-act\(\)---post---post-/api/v2/documents/{id}/actions/post)

[2.14 Create() \- TRANSFER\_REQUEST \- POST /api/v2/documents	72](#2.14-create\(\)---transfer_request---post-/api/v2/documents)

[2.15 Act() \- post (TRANSFER) \- POST /api/v2/documents/{id}/actions/post (TRANSFER)	73](#2.15-act\(\)---post-\(transfer\)---post-/api/v2/documents/{id}/actions/post-\(transfer\))

[2.16 Act() \- post (TRANSFER\_RECEIPT) \- POST /api/v2/documents/{id}/actions/post (TRANSFER\_RECEIPT)	74](#2.16-act\(\)---post-\(transfer_receipt\)---post-/api/v2/documents/{id}/actions/post-\(transfer_receipt\))

[2.17 Act() \- count / approve / post \- POST /api/v2/documents/{id}/actions/count / approve / post	75](#2.17-act\(\)---count-/-approve-/-post---post-/api/v2/documents/{id}/actions/count-/-approve-/-post)

[3\. RequestWorkflowsController	76](#3.-requestworkflowscontroller)

[3.1 Class Diagram	76](#3.1-class-diagram)

[3.2 List() \- GET /api/v2/requests	76](#3.2-list\(\)---get-/api/v2/requests)

[3.3 Detail() \- GET /api/v2/requests/{id}	77](#3.3-detail\(\)---get-/api/v2/requests/{id})

[3.4 Replenish() \- POST /api/v2/requests/replenishments	78](#3.4-replenish\(\)---post-/api/v2/requests/replenishments)

[3.5 Refill() \- POST /api/v2/requests/refills	79](#3.5-refill\(\)---post-/api/v2/requests/refills)

[3.6 Act() \- claim / release \- POST /api/v2/requests/{id}/actions/claim	80](#3.6-act\(\)---claim-/-release---post-/api/v2/requests/{id}/actions/claim)

[3.7 Act() \- approve \- POST /api/v2/requests/{id}/actions/approve	81](#3.7-act\(\)---approve---post-/api/v2/requests/{id}/actions/approve)

[3.8 Act() \- reject \- POST /api/v2/requests/{id}/actions/reject	82](#3.8-act\(\)---reject---post-/api/v2/requests/{id}/actions/reject)

[3.9 Act() \- issue \- POST /api/v2/requests/{id}/actions/issue	83](#3.9-act\(\)---issue---post-/api/v2/requests/{id}/actions/issue)

[3.10 Receive() \- POST /api/v2/requests/{id}/receive	84](#3.10-receive\(\)---post-/api/v2/requests/{id}/receive)

[4\. WorkController	85](#4.-workcontroller)

[4.1 Class Diagram	85](#4.1-class-diagram)

[4.2 Create() \- CLEANING \- POST /api/v2/work	86](#4.2-create\(\)---cleaning---post-/api/v2/work)

[4.3 Act() \- start \- POST /api/v2/work/{id}/actions/start	87](#4.3-act\(\)---start---post-/api/v2/work/{id}/actions/start)

[4.4 Act() \- complete \- POST /api/v2/work/{id}/actions/complete	88](#4.4-act\(\)---complete---post-/api/v2/work/{id}/actions/complete)

[4.5 InspectionResult() \- POST /api/v2/work/{id}/inspection-result	89](#4.5-inspectionresult\(\)---post-/api/v2/work/{id}/inspection-result)

[4.6 CreateRoomIssue() \- POST /api/v2/work/room-issues	90](#4.6-createroomissue\(\)---post-/api/v2/work/room-issues)

[4.7 RoomIssueAction() \- approve / reject \- POST /api/v2/work/room-issues/{id}/{command}	91](#4.7-roomissueaction\(\)---approve-/-reject---post-/api/v2/work/room-issues/{id}/{command})

[4.8 RoomIssueAction() \- create-repair / report-remedy \- POST /api/v2/work/room-issues/{id}/{command}	92](#4.8-roomissueaction\(\)---create-repair-/-report-remedy---post-/api/v2/work/room-issues/{id}/{command})

[4.9 RoomIssueAction() \- request-material \- POST /api/v2/work/room-issues/{id}/request-material	93](#4.9-roomissueaction\(\)---request-material---post-/api/v2/work/room-issues/{id}/request-material)

[4.10 RoomIssueAction() \- inspection-pass / inspection-fail \- POST /api/v2/work/room-issues/{id}/{command}	94](#4.10-roomissueaction\(\)---inspection-pass-/-inspection-fail---post-/api/v2/work/room-issues/{id}/{command})

[4.11 Create() / Act() \- OPERATIONAL \- POST /api/v2/work, POST /api/v2/work/{id}/actions/{command}	95](#4.11-create\(\)-/-act\(\)---operational---post-/api/v2/work,-post-/api/v2/work/{id}/actions/{command})

[4.12 Create() / Act() \- INTERNAL\_REQUEST \- POST /api/v2/work, POST /api/v2/work/{id}/actions/{command}	96](#4.12-create\(\)-/-act\(\)---internal_request---post-/api/v2/work,-post-/api/v2/work/{id}/actions/{command})

[5\. RoomsController	97](#5.-roomscontroller)

[5.1 Class Diagram	97](#5.1-class-diagram)

[5.2 Act() \- reserve / cancel-reservation \- POST /api/v2/rooms/{id}/actions/{command}	98](#5.2-act\(\)---reserve-/-cancel-reservation---post-/api/v2/rooms/{id}/actions/{command})

[5.3 Act() \- check-in / check-out \- POST /api/v2/rooms/{id}/actions/{command}	99](#5.3-act\(\)---check-in-/-check-out---post-/api/v2/rooms/{id}/actions/{command})

[5.4 Act() \- move \- POST /api/v2/rooms/{id}/actions/{command}	100](#5.4-act\(\)---move---post-/api/v2/rooms/{id}/actions/{command})

[5.5 Act() \- block / unblock \- POST /api/v2/rooms/{id}/actions/{command}	101](#5.5-act\(\)---block-/-unblock---post-/api/v2/rooms/{id}/actions/{command})

[6\. WorkdayController	102](#6.-workdaycontroller)

[6.1 Class Diagram	102](#6.1-class-diagram)

[6.2 AssignBatch() \- POST /api/v2/workday/assignments/batch	103](#6.2-assignbatch\(\)---post-/api/v2/workday/assignments/batch)

[6.3 Action() \- start \- POST /api/v2/workday/assignments/{id}/start	104](#6.3-action\(\)---start---post-/api/v2/workday/assignments/{id}/start)

[6.4 Action() \- end \- POST /api/v2/workday/assignments/{id}/end	105](#6.4-action\(\)---end---post-/api/v2/workday/assignments/{id}/end)

[7\. Background Workers	106](#7.-background-workers)

[7.1 ShiftExpiryWorker \- automatic end of shift	106](#7.1-shiftexpiryworker---automatic-end-of-shift)

[7.2 OperationsWorker \- recurring work, overdue and low stock	107](#7.2-operationsworker---recurring-work,-overdue-and-low-stock)

[III. Design for Non-Functional Requirements	107](#iii.-design-for-non-functional-requirements)

[1\. Security Design	108](#1.-security-design)

[1.1 Authentication Flow	108](#1.1-authentication-flow)

[1.2 Authorization & RBAC Implementation	109](#1.2-authorization-&-rbac-implementation)

[1.3 Data Protection	110](#1.3-data-protection)

[2\. Performance & Scalability Design	110](#2.-performance-&-scalability-design)

[2.1 Caching Strategy	110](#2.1-caching-strategy)

[2.2 Database Query Optimization	111](#2.2-database-query-optimization)

[2.3 Concurrency, Async Processing and Scalability	111](#2.3-concurrency,-async-processing-and-scalability)

[IV. Other Design Specifications	111](#iv.-other-design-specifications)

# **Change Log** {#change-log}

| Date | A\*
M, D | In charge | Change Description |
| ----- | ----- | ----- | ----- |
| 09/11/2026 | A |  | Completed sections I-IV (architecture, packages, database, detailed design, NFR design, other specifications) from the HotelOps.Api source code and SQL release scripts. |
| 25/11/2026 | M |  | Update sections I-IV to the implemented Compact v2 system (single host /api/v2, React SPA, schema 3.0.0): architecture, packages, database (49 tables), controllers, security, performance and other designs. |
| 25/11/2026 | A |  | Add detailed design of UsersController (password reset), WorkController, RoomsController, WorkdayController and the background workers; add diagrams 08-10, A6-A7, M16-M20, O01-O04, R04-R09, T01-T05 and W01-W11. |
| 25/11/2026 | D |  | Remove the design of the retired cookie/CSRF authentication, MaterialRequestsController, ReplenishmentsController and the 82-table baseline. |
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

# **I. High Level Design** {#i.-high-level-design}

## **1\. Software Architecture** {#1.-software-architecture}

HotelOps is a web application. A React 19 single-page application (frontend/src/compact, TypeScript, Vite) calls the JSON REST API under /api/v2 of one ASP.NET Core project (src/HotelOps.Api, .NET 10). The API is organised in layers inside one deployable unit: the request pipeline and controllers, security components, business services, contracts (DTO) and an EF Core 10 data-access layer built Database First on SQL Server. Program.cs starts CompactHost, which registers only the controllers of the namespace HotelOps.Api.Compact.Controllers; the older classes outside this namespace are not exposed.

Users authenticate with a server-side session stored in SQL Server; the client sends its random token as a Bearer token. Services own business rules, data scope, transactions (serializable), application locks, row-version checks and audit records. Two hosted services run scheduled work. Evidence files are stored on the local file system, and temporary passwords are sent through an SMTP server.

![01\_architecture.png][image2]

***Figure 1\. HotelOps overall software architecture***

***Architecture component descriptions***

| No | Component | Description |
| :---- | :---- | :---- |
| **Client Tier** |  |  |
| 01 | React SPA | Single-page application in Vietnamese (React 19, TypeScript, Vite). Pages are loaded on demand from app.tsx; auth.tsx keeps the Bearer token in sessionStorage and shows menus by the permissions returned by GET /api/v2/auth/me. |
| **Application Tier (HotelOps.Api)** |  |  |
| 01 | CompactHost pipeline | Order: UseForwardedHeaders \-\> ErrorMiddleware \-\> UseHttpsRedirection (outside Development) \-\> UseCors \-\> UseRateLimiter \-\> UseAuthentication \-\> restricted-session check and Cache-Control: no-store \-\> UseAuthorization \-\> MapControllers. GET /health reports the schema version. OpenAPI is mapped only in Development. |
| 02 | Controllers | 16 \[ApiController\] classes under /api/v2 with 128 endpoints. A controller binds the request contract and calls one service. |
| 03 | Security | SessionAuthentication validates the Bearer token against user\_sessions on every request; Access evaluates permission codes with ALL, BRANCH or OWN scope, active role assignments and branch membership; PermissionCatalog lists the permission codes. |
| 04 | Services | Business logic: AuthService, AccountManagementService, UserService, CatalogService, RoomService, RoomReadinessService, WorkService, DocumentService, RequestWorkflowService, StaffSupplyService, SupplyConfigurationService, WorkdayService, ShiftExpiryService, AssetService, TemplateService, InsightService, NotificationService, EvidenceService, LowStockService and WorkspaceService. |
| 05 | Background workers | OperationsWorker (every 30 seconds: overdue cleaning, recurring work, overdue alerts, low stock) and ShiftExpiryWorker (every 30 seconds: automatic end of shift). |
| 06 | Contracts | Request and response records in HotelOps.Api.Compact.Contracts. Entities are converted by Output.Record to ResourceDto without secret fields. |
| 07 | Infrastructure | Atomic (serializable transaction), Audit, Actor, Output, ApiException, ErrorMiddleware, SchemaGate, Bootstrap and ProxyConfiguration. |
| 08 | Data access | HotelOpsCompactDbContext (EF Core 10, SQL Server) maps 49 tables and 6 views. EF migrations are not used. |
| **Data & Infrastructure Tier** |  |  |
| 01 | SQL Server 2022 | Schema 3.0.0: 49 tables, 601 columns, 205 foreign keys, 97 CHECK constraints, 38 triggers and 6 views. The database name starts with HotelOpsCompact. ConnectionStrings:HotelOpsDb comes from User Secrets or the environment. |
| 02 | Nginx | Serves the built SPA and forwards /api to the API container (deployment/nginx.conf, docker-compose.yml). |
| 03 | Evidence storage | Directory Compact:EvidenceDirectory (default App\_Data/compact-evidence). Stores PNG, JPEG and PDF files up to 10 MB under random names; metadata and SHA-256 are in attachments. |
| 04 | SMTP server | Used only for temporary-password e-mails (PasswordResetEmail section or a Gmail app password entered per request). |

## **2\. Package Diagram** {#2.-package-diagram}

![][image3]

***Figure 2\. Package diagram of HotelOps.Api*** 

***Package descriptions***

| No | Package | Description |
| :---- | :---- | :---- |
| 01 | HotelOps.Api.Controllers | HTTP endpoints. One class per resource or use-case group, named {Resource}Controller (e.g. MaterialRequestsController, UserRoleAssignmentController). Routes use attribute routing under api/... Controllers depend on services through constructor injection and contain no persistence code. |
| 02 | HotelOps.Api.Controllers.Filters | MVC filters used by user-directory endpoints: UserDirectoryReadFilter and UserAccessReviewAttribute. |
| 03 | HotelOps.Api.Middleware | Request pipeline components named {Purpose}Middleware: AuthenticationExceptionMiddleware, InvalidCookieMiddleware, ApiCsrfMiddleware, RestrictedSessionMiddleware, SessionTouchMiddleware. |
| 04 | HotelOps.Api.Security | Authentication infrastructure: HotelOpsCookieInfrastructure (DI registration), HotelOpsCookieTicket, HotelOpsCookieEvents, CookieSessionValidator, CookieRequestRules, HotelOpsAntiforgery, SessionAntiforgeryAdditionalDataProvider, AuthenticationProblem, AuthenticationApiBehavior. |
| 05 | HotelOps.Api.Security.Authorization (+ .Resources) | Permission-based authorization: PermissionPolicy/PermissionRequirement, PermissionPolicyProvider, PermissionAuthorizationHandler, PermissionService, EfPermissionDataSource, PermissionGrantRules, CurrentUserAccessor; Resources holds resource resolvers (CleaningTaskResourceResolver, EfCleaningTaskAccessReader). Interfaces use the I prefix. |
| 06 | HotelOps.Api.Services.Authentication | Login, logout, password change, lockout, temporary credentials, SQL sessions and admin re-authentication: AuthenticationLoginService, AuthenticationCredentialWorkflow, CredentialLockoutService/Policy, PasswordCredentialService, SqlSessionService/Policy, SessionCredential, TemporaryCredentialService, ReauthenticationProofStore. Policies are static classes named \*Policy. |
| 07 | HotelOps.Api.Services.Users | User directory, account creation/activation, profile, branch and role assignment, credential reset, access review and deactivation queries (e.g. UserDirectoryService, UserAccountCreationService, UserRoleAssignmentService, UserEligibilityLock). Access-rule helpers are named \*Access. |
| 08 | HotelOps.Api.Services.HotelStructure | Branch structure, floors, areas, rooms, departments, room types (UC017), inspection checklists, operational history and evidence download. Housekeeping services cover planning, assignments, inspection execution and work progress. |
| 09 | HotelOps.Api.Services.Rooms | RoomDirectoryService: branch-scoped room queries. |
| 10 | HotelOps.Api.Services.Incidents | IIncidentService/IncidentService: incident reporting, queries and status changes. |
| 11 | HotelOps.Api.Services.Maintenance | IMaintenanceWorkService/MaintenanceWorkService : maintenance work orders and material usage. |
| 12 | HotelOps.Api.Services.Assets | IAssetService/AssetService (partial files per concern: Create, Update, Condition, Location, Handover, Retirement, MaintenanceHistory, Statistics, Queries, Validation, Auditing). |
| 13 | HotelOps.Api.Services.Inventory | InventoryService  and InventoryAccess. Exposes integration primitives IInventoryIssuePosting, IInventoryReceiptPosting, IInventoryQuantityContext and IInventoryIssueCapacity to other modules. |
| 14 | HotelOps.Api.Services.MaterialRequests | MaterialRequestService : request drafting, approval cycles and issue through IInventoryIssuePosting. |
| 15 | HotelOps.Api.Services.Replenishments | ReplenishmentService and ReplenishmentRules (internal static shared rules, also used by Inventory to reverse linked receipts). |
| 16 | HotelOps.Api.DTOs.\* | Request and response contracts grouped by module (Assets, Authentication, HotelStructure, Housekeeping, Incidents, Inventory, Maintenance, MaterialRequests, Replenishments, Rooms, Users). Naming: \*Request/\*Dto/\*Write/\*Command (requests), \*Dto/\*Summary/\*Paged (responses). |
| 17 | HotelOps.Api.Data | HotelOpsDbContext (generated) with partial files HotelOpsDbContext.RoomTypes.cs and HotelOpsDbContext.Checklists.cs, StartupSchemaValidator and \*Schema compatibility gates. |
| 18 | HotelOps.Api.Entities | Database entity classes mapped from the approved schema (singular PascalCase names mapped to snake\_case plural tables, e.g. MaterialRequest \-\> material\_requests) plus V1 read-only projections (RoomTypeBranchV1, ChecklistScopeV1, ...). Database-first entity mappings should be regenerated after approved schema changes. |

## **3\. Database Design**

***Figure 3\. Database overview: tables grouped by functional module***

***Inter-module foreign keys (count of FK constraints from tables of one module to tables of another)***

| No | From module \-\> To module | Foreign keys |
| :---- | :---- | :---- |
| 01 | Asset Management \-\> Hotel Structure & Room Operations | 6 |
| 02 | Asset Management \-\> Organization, Identity & Access | 8 |
| 03 | Asset Management \-\> Reference Data, Audit, Attachments & Notifications | 1 |
| 04 | Asset Management \-\> Work Core | 1 |
| 05 | Checklists & Inspection \-\> Organization, Identity & Access | 6 |
| 06 | Checklists & Inspection \-\> Reference Data, Audit, Attachments & Notifications | 1 |
| 07 | Checklists & Inspection \-\> Work Core | 4 |
| 08 | Hotel Structure & Room Operations \-\> Organization, Identity & Access | 9 |
| 09 | Hotel Structure & Room Operations \-\> Work Core | 4 |
| 10 | Inventory, Material Request, Replenishment & Transfer Documents \-\> Hotel Structure & Room Operations | 2 |
| 11 | Inventory, Material Request, Replenishment & Transfer Documents \-\> Organization, Identity & Access | 14 |
| 12 | Inventory, Material Request, Replenishment & Transfer Documents \-\> Reference Data, Audit, Attachments & Notifications | 3 |
| 13 | Inventory, Material Request, Replenishment & Transfer Documents \-\> Work Core | 1 |
| 14 | Reference Data, Audit, Attachments & Notifications \-\> Asset Management | 1 |
| 15 | Reference Data, Audit, Attachments & Notifications \-\> Checklists & Inspection | 1 |
| 16 | Reference Data, Audit, Attachments & Notifications \-\> Hotel Structure & Room Operations | 1 |
| 17 | Reference Data, Audit, Attachments & Notifications \-\> Inventory, Material Request, Replenishment & Transfer Documents | 2 |
| 18 | Reference Data, Audit, Attachments & Notifications \-\> Organization, Identity & Access | 6 |
| 19 | Reference Data, Audit, Attachments & Notifications \-\> Work Core | 2 |
| 20 | Request Workflows \-\> Inventory, Material Request, Replenishment & Transfer Documents | 5 |
| 21 | Request Workflows \-\> Organization, Identity & Access | 8 |
| 22 | Request Workflows \-\> Reference Data, Audit, Attachments & Notifications | 1 |
| 23 | Request Workflows \-\> Room and Staff Supplies | 1 |
| 24 | Request Workflows \-\> Work Core | 1 |
| 25 | Room and Staff Supplies \-\> Asset Management | 1 |
| 26 | Room and Staff Supplies \-\> Hotel Structure & Room Operations | 1 |
| 27 | Room and Staff Supplies \-\> Inventory, Material Request, Replenishment & Transfer Documents | 7 |
| 28 | Room and Staff Supplies \-\> Organization, Identity & Access | 5 |
| 29 | Room and Staff Supplies \-\> Reference Data, Audit, Attachments & Notifications | 2 |
| 30 | Room and Staff Supplies \-\> Work Core | 3 |
| 31 | Room and Staff Supplies \-\> Work-Time & Shifts | 1 |
| 32 | Work Core \-\> Asset Management | 2 |
| 33 | Work Core \-\> Checklists & Inspection | 2 |
| 34 | Work Core \-\> Hotel Structure & Room Operations | 5 |
| 35 | Work Core \-\> Organization, Identity & Access | 20 |
| 36 | Work Core \-\> Reference Data, Audit, Attachments & Notifications | 3 |
| 37 | Work-Time & Shifts \-\> Organization, Identity & Access | 6 |

![04\_erd\_01\_org.png][image4]

***Figure 4\. Entity relationship diagram \- Organization, Identity & Access (FE-01, FE-02)***

### **3.1 branches** {#3.1-branches}

Hotel branch; root of the branch data scope. Module: Organization, Identity & Access. Source: schema 3.0.0.

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| branch\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| code | VARCHAR(30) | NOT NULL, UNIQUE |  |
| name | NVARCHAR(150) | NOT NULL |  |
| address | NVARCHAR(500) | NULL |  |
| phone | VARCHAR(30) | NULL |  |
| timezone | VARCHAR(80) | NOT NULL, DEFAULT 'Asia/Ho\_Chi\_Minh' |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.2 departments** {#3.2-departments}

Departments of a branch. Module: Organization, Identity & Access. Source: schema 3.0.0.

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| department\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| code | VARCHAR(30) | NOT NULL |  |
| name | NVARCHAR(150) | NOT NULL |  |
| manager\_user\_id | BIGINT | NULL, FK \-\> users(user\_id) |  |
| description | NVARCHAR(2000) | NULL |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.3 users** {#3.3-users}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| user\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| employee\_code | VARCHAR(30) | NOT NULL, UNIQUE |  |
| username | NVARCHAR(100) | NOT NULL, UNIQUE |  |
| email | NVARCHAR(254) | NULL |  |
| full\_name | NVARCHAR(200) | NOT NULL |  |
| phone | VARCHAR(30) | NULL |  |
| password\_hash | NVARCHAR(500) | NULL |  |
| security\_stamp | UNIQUEIDENTIFIER | NOT NULL, DEFAULT newid() |  |
| failed\_login\_count | INT | NOT NULL, DEFAULT 0 | CHECK: failed\_login\_count\>=(0) |
| locked\_until | DATETIME2(7) | NULL |  |
| temporary\_password\_expires\_at | DATETIME2(7) | NULL |  |
| manager\_user\_id | BIGINT | NULL, FK \-\> users(user\_id) |  |
| employment\_status | VARCHAR(30) | NOT NULL |  |
| account\_status | VARCHAR(30) | NOT NULL |  |
| last\_login\_at | DATETIME2(7) | NULL |  |
| deleted\_at | DATETIME2(7) | NULL |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.4 roles** {#3.4-roles}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| role\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| code | VARCHAR(60) | NOT NULL, UNIQUE |  |
| name | NVARCHAR(150) | NOT NULL |  |
| description | NVARCHAR(1000) | NULL |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.5 permissions** {#3.5-permissions}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| permission\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| code | VARCHAR(100) | NOT NULL, UNIQUE |  |
| module\_code | VARCHAR(30) | NOT NULL |  |
| description | NVARCHAR(1000) | NULL |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.6 role\_permissions** {#3.6-role_permissions}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| grant\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| role\_id | BIGINT | NOT NULL, FK \-\> roles(role\_id) |  |
| permission\_id | BIGINT | NOT NULL, FK \-\> permissions(permission\_id) |  |
| data\_scope | VARCHAR(20) | NOT NULL | CHECK: data\_scope IN ('OWN', 'DEPARTMENT', 'BRANCH', 'ALL') |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.7 user\_roles** {#3.7-user_roles}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| user\_role\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| role\_id | BIGINT | NOT NULL, FK \-\> roles(role\_id) |  |
| branch\_id | BIGINT | NULL, FK \-\> branches(branch\_id) |  |
| assigned\_by | BIGINT | NULL, FK \-\> users(user\_id) |  |
| assigned\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| expires\_at | DATETIME2(7) | NULL |  |
| revoked\_at | DATETIME2(7) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.8 memberships** {#3.8-memberships}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| membership\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| department\_id | BIGINT | NULL |  |
| kind | VARCHAR(24) | NOT NULL |  |
| access\_level | VARCHAR(30) | NULL |  |
| is\_primary | BIT | NOT NULL, DEFAULT 0 |  |
| valid\_from | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| valid\_to | DATETIME2(7) | NULL |  |
| recorded\_by | BIGINT | NULL, FK \-\> users(user\_id) |  |
| provenance | NVARCHAR(500) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.9 user\_sessions** {#3.9-user_sessions}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| session\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| token\_hash | BINARY(32) | NOT NULL, UNIQUE |  |
| security\_stamp | UNIQUEIDENTIFIER | NOT NULL |  |
| expires\_at | DATETIME2(7) | NOT NULL |  |
| revoked\_at | DATETIME2(7) | NULL |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

![04\_erd\_02\_common.png][image5]

***Figure 5\. Entity relationship diagram \- Reference Data, Audit, Attachments & Notifications (FE-14, FE-15)***

### **3.10 reference\_values** {#3.10-reference_values}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| reference\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| kind | VARCHAR(40) | NOT NULL |  |
| code | VARCHAR(60) | NOT NULL |  |
| name | NVARCHAR(150) | NOT NULL |  |
| parent\_id | BIGINT | NULL, FK \-\> reference\_values(reference\_id) |  |
| base\_unit\_id | BIGINT | NULL, FK \-\> reference\_values(reference\_id) |  |
| conversion\_factor | DECIMAL(19,8) | NULL |  |
| settings\_json | NVARCHAR(MAX) | NULL | CHECK: settings\_json IS NULL OR isjson(settings\_json)=(1) |
| sort\_order | INT | NOT NULL, DEFAULT 0 |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.11 audit\_logs** {#3.11-audit_logs}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| audit\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NULL, FK \-\> branches(branch\_id) |  |
| actor\_user\_id | BIGINT | NULL, FK \-\> users(user\_id) |  |
| operation\_key | UNIQUEIDENTIFIER | NOT NULL |  |
| entity\_type | VARCHAR(80) | NOT NULL |  |
| entity\_key | NVARCHAR(150) | NOT NULL |  |
| action | VARCHAR(80) | NOT NULL |  |
| before\_json | NVARCHAR(MAX) | NULL | CHECK: before\_json IS NULL OR isjson(before\_json)=(1) |
| after\_json | NVARCHAR(MAX) | NULL | CHECK: after\_json IS NULL OR isjson(after\_json)=(1) |
| occurred\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |

### **3.12 attachments** {#3.12-attachments}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| attachment\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| work\_id | BIGINT | NULL |  |
| finding\_id | BIGINT | NULL |  |
| document\_id | BIGINT | NULL |  |
| asset\_id | BIGINT | NULL |  |
| storage\_key | NVARCHAR(450) | NOT NULL, UNIQUE |  |
| original\_name | NVARCHAR(255) | NOT NULL |  |
| mime\_type | VARCHAR(150) | NOT NULL |  |
| byte\_length | BIGINT | NOT NULL | CHECK: byte\_length\>=(0) |
| sha256 | BINARY(32) | NOT NULL |  |
| uploaded\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| invalidated\_at | DATETIME2(7) | NULL |  |
| invalidation\_reason | NVARCHAR(2000) | NULL |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.13 notifications** {#3.13-notifications}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| notification\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| recipient\_user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| work\_id | BIGINT | NULL |  |
| document\_id | BIGINT | NULL |  |
| room\_id | BIGINT | NULL |  |
| event\_key | UNIQUEIDENTIFIER | NOT NULL |  |
| notification\_type | VARCHAR(60) | NOT NULL |  |
| title | NVARCHAR(250) | NOT NULL |  |
| message | NVARCHAR(MAX) | NOT NULL |  |
| requires\_acknowledgment | BIT | NOT NULL, DEFAULT 0 |  |
| available\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| lease\_id | UNIQUEIDENTIFIER | NULL |  |
| lease\_until | DATETIME2(7) | NULL |  |
| attempt\_count | INT | NOT NULL, DEFAULT 0 | CHECK: attempt\_count\>=(0) |
| delivered\_at | DATETIME2(7) | NULL |  |
| read\_at | DATETIME2(7) | NULL |  |
| acknowledged\_at | DATETIME2(7) | NULL |  |
| expires\_at | DATETIME2(7) | NULL |  |
| last\_error | NVARCHAR(2000) | NULL |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

![04\_erd\_03\_struct.png][image6]

***Figure 6\. Entity relationship diagram \- Hotel Structure & Room Operations (FE-02, FE-03)***

### **3.14 locations** {#3.14-locations}

Floors and areas of a branch. Module: Hotel Structure & Room Operations. Source: schema 3.0.0.

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| location\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| parent\_location\_id | BIGINT | NULL |  |
| kind | VARCHAR(10) | NOT NULL | CHECK: kind IN ('FLOOR', 'AREA') |
| code | VARCHAR(30) | NOT NULL |  |
| name | NVARCHAR(150) | NOT NULL |  |
| floor\_number | INT | NULL |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.15 room\_types** {#3.15-room_types}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| room\_type\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| code | VARCHAR(30) | NOT NULL |  |
| name | NVARCHAR(150) | NOT NULL |  |
| capacity | INT | NOT NULL | CHECK: capacity\>(0) |
| description | NVARCHAR(2000) | NULL |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.16 rooms** {#3.16-rooms}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| room\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| location\_id | BIGINT | NOT NULL |  |
| room\_type\_id | BIGINT | NOT NULL |  |
| department\_id | BIGINT | NULL |  |
| code | VARCHAR(30) | NOT NULL |  |
| operational\_status | VARCHAR(30) | NOT NULL, DEFAULT 'DIRTY' | CHECK: operational\_status IN ('AVAILABLE', 'OCCUPIED', 'DIRTY', 'CLEANING', 'INSPECTION', 'READY', 'OUT\_OF\_SERVICE', 'RESERVED') |
| turnover\_no | INT | NOT NULL, DEFAULT 0 | CHECK: turnover\_no\>=(0) |
| current\_cleaning\_work\_id | BIGINT | NULL |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.17 room\_blocks** {#3.17-room_blocks}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| block\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| room\_id | BIGINT | NOT NULL |  |
| source\_work\_id | BIGINT | NULL |  |
| reason | NVARCHAR(2000) | NOT NULL |  |
| blocked\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| blocked\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| expected\_release\_at | DATETIME2(7) | NULL |  |
| released\_by | BIGINT | NULL, FK \-\> users(user\_id) |  |
| released\_at | DATETIME2(7) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.18 room\_events** {#3.18-room_events}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| room\_event\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| room\_id | BIGINT | NOT NULL |  |
| source\_work\_id | BIGINT | NULL |  |
| turnover\_no | INT | NOT NULL | CHECK: turnover\_no\>=(0) |
| event\_type | VARCHAR(40) | NOT NULL |  |
| from\_status | VARCHAR(30) | NULL |  |
| to\_status | VARCHAR(30) | NULL |  |
| actor\_user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| operation\_key | UNIQUEIDENTIFIER | NOT NULL |  |
| reason | NVARCHAR(2000) | NULL |  |
| occurred\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |

![04\_erd\_04\_hk.png][image7]

***Figure 7\. Entity relationship diagram \- Checklists & Inspection (FE-04, FE-05)***

### **3.19 checklist\_templates** {#3.19-checklist_templates}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| checklist\_template\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| code | VARCHAR(60) | NOT NULL |  |
| version\_no | INT | NOT NULL | CHECK: version\_no\>(0) |
| name | NVARCHAR(200) | NOT NULL |  |
| kind | VARCHAR(20) | NOT NULL | CHECK: kind IN ('CLEANING', 'INSPECTION', 'MAINTENANCE', 'OPERATIONAL') |
| published\_at | DATETIME2(7) | NULL |  |
| created\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.20 checklist\_items** {#3.20-checklist_items}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| checklist\_item\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| checklist\_template\_id | BIGINT | NOT NULL, FK \-\> checklist\_templates(checklist\_template\_id) |  |
| line\_no | INT | NOT NULL |  |
| description | NVARCHAR(2000) | NOT NULL |  |
| is\_required | BIT | NOT NULL, DEFAULT 1 |  |
| weight | DECIMAL(9,3) | NOT NULL, DEFAULT 1 |  |

### **3.21 work\_checklist\_items** {#3.21-work_checklist_items}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| work\_checklist\_item\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| work\_id | BIGINT | NOT NULL |  |
| checklist\_template\_id | BIGINT | NOT NULL |  |
| checklist\_item\_id | BIGINT | NOT NULL |  |
| description\_snapshot | NVARCHAR(2000) | NOT NULL |  |
| required\_snapshot | BIT | NOT NULL |  |
| weight\_snapshot | DECIMAL(9,3) | NOT NULL | CHECK: weight\_snapshot\>=(0) |
| outcome | VARCHAR(10) | NULL |  |
| note | NVARCHAR(2000) | NULL |  |
| checked\_by | BIGINT | NULL, FK \-\> users(user\_id) |  |
| checked\_at | DATETIME2(7) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.22 inspection\_findings** {#3.22-inspection_findings}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| finding\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| inspection\_work\_id | BIGINT | NOT NULL |  |
| work\_checklist\_item\_id | BIGINT | NULL |  |
| rework\_work\_id | BIGINT | NULL |  |
| severity\_id | BIGINT | NULL |  |
| description | NVARCHAR(2000) | NOT NULL |  |
| status | VARCHAR(20) | NOT NULL, DEFAULT 'OPEN' | CHECK: status IN ('OPEN', 'IN\_PROGRESS', 'RESOLVED', 'CANCELLED') |
| assigned\_to | BIGINT | NULL, FK \-\> users(user\_id) |  |
| resolved\_at | DATETIME2(7) | NULL |  |
| resolution\_note | NVARCHAR(2000) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |
| severity\_kind | VARCHAR(40) | NOT NULL, DEFAULT 'SEVERITY' | CHECK: severity\_kind='SEVERITY' |

![04\_erd\_05\_work.png][image8]

***Figure 8\. Entity relationship diagram \- Work Core (cleaning, inspection, incident, maintenance, task, internal request) (FE-04 to FE-06, FE-11, FE-13)***

### **3.23 work\_items** {#3.23-work_items}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| work\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| work\_no | VARCHAR(60) | NOT NULL |  |
| kind | VARCHAR(24) | NOT NULL |  |
| status | VARCHAR(30) | NOT NULL |  |
| title | NVARCHAR(250) | NOT NULL |  |
| description | NVARCHAR(MAX) | NULL |  |
| department\_id | BIGINT | NULL |  |
| requester\_department\_id | BIGINT | NULL |  |
| room\_id | BIGINT | NULL |  |
| location\_id | BIGINT | NULL |  |
| asset\_id | BIGINT | NULL |  |
| category\_id | BIGINT | NULL |  |
| priority\_id | BIGINT | NULL |  |
| severity\_id | BIGINT | NULL |  |
| work\_template\_id | BIGINT | NULL |  |
| checklist\_template\_id | BIGINT | NULL |  |
| parent\_work\_id | BIGINT | NULL |  |
| turnover\_no | INT | NULL |  |
| occurrence\_at | DATETIME2(7) | NULL |  |
| progress\_percent | DECIMAL(5,2) | NOT NULL, DEFAULT 0 | CHECK: progress\_percent\>=(0) AND progress\_percent\<=(100) |
| planned\_start\_at | DATETIME2(7) | NULL |  |
| due\_at | DATETIME2(7) | NULL |  |
| response\_deadline\_at | DATETIME2(7) | NULL |  |
| actual\_start\_at | DATETIME2(7) | NULL |  |
| completed\_at | DATETIME2(7) | NULL |  |
| closed\_at | DATETIME2(7) | NULL |  |
| verified\_by | BIGINT | NULL, FK \-\> users(user\_id) |  |
| verified\_at | DATETIME2(7) | NULL |  |
| result | VARCHAR(20) | NULL |  |
| completion\_note | NVARCHAR(MAX) | NULL |  |
| created\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |
| category\_kind | VARCHAR(40) | NOT NULL, DEFAULT 'WORK\_CATEGORY' | CHECK: category\_kind='WORK\_CATEGORY' |
| priority\_kind | VARCHAR(40) | NOT NULL, DEFAULT 'PRIORITY' | CHECK: priority\_kind='PRIORITY' |
| severity\_kind | VARCHAR(40) | NOT NULL, DEFAULT 'SEVERITY' | CHECK: severity\_kind='SEVERITY' |

### **3.24 work\_assignments** {#3.24-work_assignments}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| assignment\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| work\_id | BIGINT | NOT NULL |  |
| assignee\_user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| assigned\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| assignment\_status | VARCHAR(20) | NOT NULL, DEFAULT 'ACTIVE' |  |
| assigned\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| accepted\_at | DATETIME2(7) | NULL |  |
| ended\_at | DATETIME2(7) | NULL |  |
| reason | NVARCHAR(2000) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.25 work\_events** {#3.25-work_events}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| work\_event\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| work\_id | BIGINT | NOT NULL |  |
| event\_type | VARCHAR(60) | NOT NULL |  |
| recipient\_user\_id | BIGINT | NULL, FK \-\> users(user\_id) |  |
| related\_event\_id | BIGINT | NULL |  |
| actor\_user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| operation\_key | UNIQUEIDENTIFIER | NOT NULL |  |
| from\_status | VARCHAR(30) | NULL |  |
| to\_status | VARCHAR(30) | NULL |  |
| progress\_percent | DECIMAL(5,2) | NULL | CHECK: progress\_percent IS NULL OR progress\_percent\>=(0) AND progress\_percent\<=(100) |
| reason | NVARCHAR(MAX) | NULL |  |
| snapshot\_json | NVARCHAR(MAX) | NULL | CHECK: snapshot\_json IS NULL OR isjson(snapshot\_json)=(1) |
| occurred\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |

### **3.26 work\_intervals** {#3.26-work_intervals}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| interval\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| work\_id | BIGINT | NOT NULL |  |
| assignment\_id | BIGINT | NOT NULL |  |
| user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| opened\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| opened\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| closed\_by | BIGINT | NULL, FK \-\> users(user\_id) |  |
| closed\_at | DATETIME2(7) | NULL |  |
| close\_reason | VARCHAR(20) | NULL | CHECK: close\_reason IS NULL OR (close\_reason='CANCEL' OR close\_reason='REASSIGN' OR close\_reason='COMPLETE' OR close\_reason='PAUSE') |
| effective\_started\_at | DATETIME2(7) | NOT NULL |  |
| effective\_ended\_at | DATETIME2(7) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.27 work\_links** {#3.27-work_links}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| work\_link\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| source\_work\_id | BIGINT | NOT NULL |  |
| target\_work\_id | BIGINT | NOT NULL |  |
| relation | VARCHAR(30) | NOT NULL | CHECK: relation IN ('SOURCE', 'DEPENDS\_ON', 'REWORK\_OF', 'REINSPECTION\_OF', 'RELATED', 'BLOCKS') |
| created\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |

### **3.28 work\_templates** {#3.28-work_templates}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| work\_template\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| code | VARCHAR(60) | NOT NULL |  |
| kind | VARCHAR(24) | NOT NULL | CHECK: kind IN ('CLEANING', 'REWORK', 'INSPECTION', 'MAINTENANCE', 'OPERATIONAL', 'INTERNAL\_REQUEST') |
| title | NVARCHAR(200) | NOT NULL |  |
| instruction | NVARCHAR(MAX) | NULL |  |
| department\_id | BIGINT | NULL |  |
| asset\_id | BIGINT | NULL |  |
| room\_id | BIGINT | NULL |  |
| location\_id | BIGINT | NULL |  |
| room\_type\_id | BIGINT | NULL |  |
| checklist\_template\_id | BIGINT | NULL |  |
| frequency | VARCHAR(30) | NULL |  |
| frequency\_interval | INT | NULL | CHECK: frequency\_interval IS NULL OR frequency\_interval\>(0) |
| schedule\_json | NVARCHAR(MAX) | NULL | CHECK: schedule\_json IS NULL OR isjson(schedule\_json)=(1) |
| next\_due\_at | DATETIME2(7) | NULL |  |
| created\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

![04\_erd\_06\_asset.png][image9]

***Figure 9\. Entity relationship diagram \- Asset Management (FE-07)***

### **3.29 assets** {#3.29-assets}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| asset\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| asset\_code | VARCHAR(60) | NOT NULL, UNIQUE |  |
| name | NVARCHAR(200) | NOT NULL |  |
| asset\_type\_id | BIGINT | NULL |  |
| location\_id | BIGINT | NULL |  |
| room\_id | BIGINT | NULL |  |
| department\_id | BIGINT | NULL |  |
| custodian\_user\_id | BIGINT | NULL, FK \-\> users(user\_id) |  |
| serial\_number | NVARCHAR(100) | NULL |  |
| condition\_code | VARCHAR(40) | NOT NULL |  |
| purchased\_on | DATE | NULL |  |
| warranty\_until | DATE | NULL |  |
| retired\_at | DATETIME2(7) | NULL |  |
| retirement\_reason | NVARCHAR(2000) | NULL |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |
| asset\_type\_kind | VARCHAR(40) | NOT NULL, DEFAULT 'ASSET\_TYPE' | CHECK: asset\_type\_kind='ASSET\_TYPE' |

### **3.30 asset\_events** {#3.30-asset_events}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| asset\_event\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| asset\_id | BIGINT | NOT NULL, FK \-\> assets(asset\_id) |  |
| event\_type | VARCHAR(30) | NOT NULL |  |
| source\_work\_id | BIGINT | NULL |  |
| from\_branch\_id | BIGINT | NULL, FK \-\> branches(branch\_id) |  |
| from\_location\_id | BIGINT | NULL |  |
| to\_location\_id | BIGINT | NULL |  |
| from\_room\_id | BIGINT | NULL |  |
| to\_room\_id | BIGINT | NULL |  |
| from\_user\_id | BIGINT | NULL, FK \-\> users(user\_id) |  |
| to\_user\_id | BIGINT | NULL, FK \-\> users(user\_id) |  |
| old\_condition | VARCHAR(40) | NULL |  |
| new\_condition | VARCHAR(40) | NULL |  |
| handover\_status | VARCHAR(30) | NULL |  |
| accepted\_at | DATETIME2(7) | NULL |  |
| actor\_user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| operation\_key | UNIQUEIDENTIFIER | NOT NULL |  |
| note | NVARCHAR(2000) | NULL |  |
| occurred\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |

![04\_erd\_07\_inv.png][image10]

***Figure 10\. Entity relationship diagram \- Inventory, Material Request, Replenishment & Transfer Documents (FE-08 to FE-10)***

### **3.31 warehouses** {#3.31-warehouses}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| warehouse\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| code | VARCHAR(30) | NOT NULL |  |
| name | NVARCHAR(150) | NOT NULL |  |
| location\_id | BIGINT | NULL |  |
| department\_id | BIGINT | NULL |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.32 inventory\_items** {#3.32-inventory_items}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| item\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| code | VARCHAR(60) | NOT NULL, UNIQUE |  |
| name | NVARCHAR(200) | NOT NULL |  |
| category\_id | BIGINT | NULL |  |
| base\_unit\_id | BIGINT | NOT NULL |  |
| description | NVARCHAR(2000) | NULL |  |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |
| category\_kind | VARCHAR(40) | NOT NULL, DEFAULT 'ITEM\_CATEGORY' | CHECK: category\_kind='ITEM\_CATEGORY' |
| base\_unit\_kind | VARCHAR(40) | NOT NULL, DEFAULT 'UOM' | CHECK: base\_unit\_kind='UOM' |

### **3.33 inventory\_policies** {#3.33-inventory_policies}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| inventory\_policy\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| warehouse\_id | BIGINT | NOT NULL |  |
| item\_id | BIGINT | NOT NULL, FK \-\> inventory\_items(item\_id) |  |
| minimum\_qty | DECIMAL(19,6) | NOT NULL, DEFAULT 0 |  |
| target\_qty | DECIMAL(19,6) | NOT NULL, DEFAULT 0 |  |
| low\_stock\_episode | UNIQUEIDENTIFIER | NULL |  |
| alerted\_at | DATETIME2(7) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.34 inventory\_documents** {#3.34-inventory_documents}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| document\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| document\_no | VARCHAR(60) | NOT NULL |  |
| kind | VARCHAR(30) | NOT NULL |  |
| status | VARCHAR(30) | NOT NULL |  |
| department\_id | BIGINT | NULL |  |
| source\_warehouse\_id | BIGINT | NULL |  |
| destination\_warehouse\_id | BIGINT | NULL |  |
| destination\_branch\_id | BIGINT | NULL, FK \-\> branches(branch\_id) |  |
| source\_document\_id | BIGINT | NULL, FK \-\> inventory\_documents(document\_id) |  |
| source\_work\_id | BIGINT | NULL |  |
| receiving\_room\_id | BIGINT | NULL |  |
| supplier\_name | NVARCHAR(200) | NULL |  |
| expected\_on | DATE | NULL |  |
| reason | NVARCHAR(2000) | NULL |  |
| created\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| approved\_by | BIGINT | NULL, FK \-\> users(user\_id) |  |
| approved\_at | DATETIME2(7) | NULL |  |
| posted\_by | BIGINT | NULL, FK \-\> users(user\_id) |  |
| posted\_at | DATETIME2(7) | NULL |  |
| closed\_at | DATETIME2(7) | NULL |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.35 inventory\_document\_lines** {#3.35-inventory_document_lines}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| line\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| document\_id | BIGINT | NOT NULL |  |
| line\_no | INT | NOT NULL |  |
| item\_id | BIGINT | NOT NULL, FK \-\> inventory\_items(item\_id) |  |
| unit\_id | BIGINT | NOT NULL |  |
| conversion\_factor | DECIMAL(19,8) | NOT NULL |  |
| requested\_qty | DECIMAL(19,6) | NULL |  |
| approved\_qty | DECIMAL(19,6) | NULL |  |
| actual\_qty | DECIMAL(19,6) | NOT NULL, DEFAULT 0 |  |
| base\_qty | DECIMAL(19,6) | NULL | Computed: (CONVERT(\[decimal\](19,6),\[actual\_qty\]\*\[conversion\_factor\])) |
| counted\_qty | DECIMAL(19,6) | NULL |  |
| expected\_qty | DECIMAL(19,6) | NULL |  |
| damaged\_qty | DECIMAL(19,6) | NOT NULL, DEFAULT 0 |  |
| missing\_qty | DECIMAL(19,6) | NOT NULL, DEFAULT 0 |  |
| unit\_cost | DECIMAL(19,4) | NULL |  |
| source\_line\_id | BIGINT | NULL |  |
| note | NVARCHAR(2000) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |
| unit\_kind | VARCHAR(40) | NOT NULL, DEFAULT 'UOM' | CHECK: unit\_kind='UOM' |

### **3.36 document\_events** {#3.36-document_events}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| document\_event\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| document\_id | BIGINT | NOT NULL |  |
| line\_id | BIGINT | NULL |  |
| event\_type | VARCHAR(60) | NOT NULL |  |
| revision\_no | INT | NOT NULL, DEFAULT 1 | CHECK: revision\_no\>(0) |
| actor\_user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| operation\_key | UNIQUEIDENTIFIER | NOT NULL |  |
| quantity\_snapshot | DECIMAL(19,6) | NULL |  |
| reason | NVARCHAR(2000) | NULL |  |
| snapshot\_json | NVARCHAR(MAX) | NULL | CHECK: snapshot\_json IS NULL OR isjson(snapshot\_json)=(1) |
| occurred\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |

### **3.37 stock\_movements** {#3.37-stock_movements}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| movement\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| line\_id | BIGINT | NOT NULL |  |
| warehouse\_id | BIGINT | NOT NULL |  |
| item\_id | BIGINT | NOT NULL |  |
| signed\_base\_qty | DECIMAL(19,6) | NOT NULL |  |
| unit\_cost | DECIMAL(19,4) | NULL |  |
| reversal\_of\_movement\_id | BIGINT | NULL, FK \-\> stock\_movements(movement\_id) |  |
| created\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| occurred\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |

![04\_erd\_08\_supplies.png][image11]

***Figure 11\. Entity relationship diagram \- Room and Staff Supplies (FE-08, FE-12)***

### **3.38 supply\_configurations** {#3.38-supply_configurations}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| configuration\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| item\_id | BIGINT | NULL, FK \-\> inventory\_items(item\_id) |  |
| asset\_id | BIGINT | NULL |  |
| supply\_group | VARCHAR(1) | NOT NULL |  |
| warehouse\_id | BIGINT | NULL |  |
| unit\_id | BIGINT | NULL, FK \-\> reference\_values(reference\_id) |  |
| initial\_quantity | DECIMAL(18,4) | NOT NULL |  |
| minimum\_stock | DECIMAL(18,4) | NOT NULL |  |
| per\_guest\_quantity | DECIMAL(18,4) | NOT NULL |  |
| is\_active | BIT | NOT NULL |  |
| revision | INT | NOT NULL |  |
| is\_current | BIT | NOT NULL |  |
| updated\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| updated\_at | DATETIME2(7) | NOT NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.39 staff\_supply\_allocations** {#3.39-staff_supply_allocations}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| allocation\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| assignment\_id | BIGINT | NOT NULL, UNIQUE, FK \-\> workday\_assignments(assignment\_id) |  |
| status | VARCHAR(20) | NOT NULL |  |
| shortage\_reason | NVARCHAR(2000) | NULL |  |
| created\_at | DATETIME2(7) | NOT NULL |  |
| closed\_at | DATETIME2(7) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.40 staff\_supply\_balances** {#3.40-staff_supply_balances}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| balance\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| allocation\_id | BIGINT | NOT NULL, FK \-\> staff\_supply\_allocations(allocation\_id) |  |
| configuration\_id | BIGINT | NOT NULL, FK \-\> supply\_configurations(configuration\_id) |  |
| item\_id | BIGINT | NOT NULL, FK \-\> inventory\_items(item\_id) |  |
| warehouse\_id | BIGINT | NOT NULL, FK \-\> warehouses(warehouse\_id) |  |
| unit\_id | BIGINT | NOT NULL, FK \-\> reference\_values(reference\_id) |  |
| initial\_target | DECIMAL(18,4) | NOT NULL |  |
| per\_guest\_quantity | DECIMAL(18,4) | NOT NULL |  |
| initial\_issued | DECIMAL(18,4) | NOT NULL, DEFAULT 0 |  |
| additional\_issued | DECIMAL(18,4) | NOT NULL, DEFAULT 0 |  |
| reserved | DECIMAL(18,4) | NOT NULL, DEFAULT 0 |  |
| used | DECIMAL(18,4) | NOT NULL, DEFAULT 0 |  |
| returned | DECIMAL(18,4) | NOT NULL, DEFAULT 0 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.41 staff\_supply\_ledger** {#3.41-staff_supply_ledger}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| ledger\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| balance\_id | BIGINT | NOT NULL, FK \-\> staff\_supply\_balances(balance\_id) |  |
| kind | VARCHAR(20) | NOT NULL |  |
| quantity | DECIMAL(18,4) | NOT NULL |  |
| work\_id | BIGINT | NULL, FK \-\> work\_items(work\_id) |  |
| reservation\_id | BIGINT | NULL, FK \-\> supply\_reservations(reservation\_id) |  |
| document\_line\_id | BIGINT | NULL, FK \-\> inventory\_document\_lines(line\_id) |  |
| operation\_key | UNIQUEIDENTIFIER | NOT NULL |  |
| actor\_user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| occurred\_at | DATETIME2(7) | NOT NULL |  |

### **3.42 supply\_reservations** {#3.42-supply_reservations}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| reservation\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| balance\_id | BIGINT | NOT NULL, FK \-\> staff\_supply\_balances(balance\_id) |  |
| work\_id | BIGINT | NOT NULL, FK \-\> work\_items(work\_id) |  |
| room\_id | BIGINT | NOT NULL, FK \-\> rooms(room\_id) |  |
| capacity | INT | NOT NULL |  |
| per\_guest\_quantity | DECIMAL(18,4) | NOT NULL |  |
| quantity | DECIMAL(18,4) | NOT NULL |  |
| status | VARCHAR(20) | NOT NULL |  |
| created\_at | DATETIME2(7) | NOT NULL |  |
| resolved\_at | DATETIME2(7) | NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.43 supply\_stock\_documents** {#3.43-supply_stock_documents}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| document\_id | BIGINT | PK, NOT NULL, FK \-\> inventory\_documents(document\_id) |  |
| allocation\_id | BIGINT | NOT NULL, FK \-\> staff\_supply\_allocations(allocation\_id) |  |
| warehouse\_id | BIGINT | NOT NULL, FK \-\> warehouses(warehouse\_id) |  |
| purpose | VARCHAR(20) | NOT NULL |  |
| operation\_key | UNIQUEIDENTIFIER | NOT NULL |  |
| request\_work\_id | BIGINT | NULL, FK \-\> work\_items(work\_id) |  |

![04\_erd\_09\_requests.png][image12]

***Figure 12\. Entity relationship diagram \- Request Workflows (FE-06, FE-09, FE-10, FE-13)***

### **3.44 request\_workflows** {#3.44-request_workflows}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| work\_id | BIGINT | PK, NOT NULL |  |
| branch\_id | BIGINT | NOT NULL |  |
| request\_type | VARCHAR(50) | NOT NULL | CHECK: request\_type IN ('GENERAL\_INTERNAL\_REQUEST', 'CONSUMABLE\_REFILL\_REQUEST', 'WAREHOUSE\_REPLENISHMENT\_REQUEST', 'ROOM\_DURABLE\_ITEM\_MISSING', 'ROOM\_EQUIPMENT\_DAMAGE', 'DURABLE\_ITEM\_REMEDIATION', 'MAINTENANCE\_REMEDIATION', 'ROOM\_REINSPECTION') |
| status | VARCHAR(40) | NOT NULL |  |
| queue\_role\_id | BIGINT | NULL, FK \-\> roles(role\_id) |  |
| handler\_user\_id | BIGINT | NULL, FK \-\> users(user\_id) |  |
| allocation\_id | BIGINT | NULL, FK \-\> staff\_supply\_allocations(allocation\_id) |  |
| warehouse\_id | BIGINT | NULL |  |
| document\_id | BIGINT | NULL |  |
| parent\_request\_work\_id | BIGINT | NULL |  |
| correlation\_id | UNIQUEIDENTIFIER | NOT NULL |  |
| updated\_at | DATETIME2(7) | NOT NULL |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.45 request\_workflow\_lines** {#3.45-request_workflow_lines}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| request\_line\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| work\_id | BIGINT | NOT NULL, FK \-\> request\_workflows(work\_id) |  |
| item\_id | BIGINT | NOT NULL, FK \-\> inventory\_items(item\_id) |  |
| unit\_id | BIGINT | NOT NULL, FK \-\> reference\_values(reference\_id) |  |
| requested\_quantity | DECIMAL(18,4) | NOT NULL |  |
| approved\_quantity | DECIMAL(18,4) | NULL |  |
| stock\_at\_request | DECIMAL(18,4) | NOT NULL |  |
| minimum\_at\_request | DECIMAL(18,4) | NOT NULL |  |
| document\_line\_id | BIGINT | NULL, FK \-\> inventory\_document\_lines(line\_id) |  |

### **3.46 request\_workflow\_events** {#3.46-request_workflow_events}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| request\_event\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| work\_id | BIGINT | NOT NULL |  |
| branch\_id | BIGINT | NOT NULL |  |
| action | VARCHAR(40) | NOT NULL |  |
| previous\_status | VARCHAR(40) | NULL |  |
| new\_status | VARCHAR(40) | NOT NULL |  |
| previous\_queue\_role\_id | BIGINT | NULL, FK \-\> roles(role\_id) |  |
| new\_queue\_role\_id | BIGINT | NULL, FK \-\> roles(role\_id) |  |
| previous\_handler\_user\_id | BIGINT | NULL, FK \-\> users(user\_id) |  |
| new\_handler\_user\_id | BIGINT | NULL, FK \-\> users(user\_id) |  |
| actor\_user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| actor\_role\_id | BIGINT | NOT NULL, FK \-\> roles(role\_id) |  |
| occurred\_at | DATETIME2(7) | NOT NULL |  |
| reason | NVARCHAR(2000) | NULL |  |
| related\_document\_id | BIGINT | NULL |  |
| correlation\_id | UNIQUEIDENTIFIER | NOT NULL |  |
| operation\_key | UNIQUEIDENTIFIER | NOT NULL |  |
| payload\_hash | VARCHAR(64) | NOT NULL | CHECK: len(payload\_hash)=(64) |
| previous\_version | BINARY(8) | NULL |  |

![04\_erd\_10\_workday.png][image13]

***Figure 13\. Entity relationship diagram \- Work-Time & Shifts (FE-12)***

### **3.47 workday\_shifts** {#3.47-workday_shifts}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| shift\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| branch\_id | BIGINT | NOT NULL, FK \-\> branches(branch\_id) |  |
| department\_id | BIGINT | NOT NULL, FK \-\> departments(department\_id) |  |
| role\_id | BIGINT | NOT NULL, FK \-\> roles(role\_id) |  |
| name | NVARCHAR(150) | NOT NULL |  |
| start\_minute | INT | NOT NULL |  |
| end\_minute | INT | NOT NULL |  |
| capacity | INT | NOT NULL | CHECK: capacity\>=(1) AND capacity\<=(100) |
| is\_active | BIT | NOT NULL, DEFAULT 1 |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.48 workday\_assignments** {#3.48-workday_assignments}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| assignment\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| shift\_id | BIGINT | NOT NULL, FK \-\> workday\_shifts(shift\_id) |  |
| user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| work\_date | DATE | NOT NULL |  |
| status | VARCHAR(20) | NOT NULL, DEFAULT 'PLANNED' | CHECK: status IN ('PLANNED', 'WORKING', 'ENDED', 'CANCELLED') |
| started\_at | DATETIME2(7) | NULL |  |
| ended\_at | DATETIME2(7) | NULL |  |
| created\_by | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| created\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |
| row\_version | ROWVERSION | NOT NULL | Optimistic concurrency token |

### **3.49 workday\_events** {#3.49-workday_events}

| Column | Type | Constraints | Notes |
| :---- | :---- | :---- | :---- |
| event\_id | BIGINT | PK, IDENTITY(1,1), NOT NULL |  |
| assignment\_id | BIGINT | NOT NULL, FK \-\> workday\_assignments(assignment\_id) |  |
| actor\_user\_id | BIGINT | NOT NULL, FK \-\> users(user\_id) |  |
| action | VARCHAR(20) | NOT NULL | CHECK: action IN ('ASSIGN', 'START', 'END', 'CANCEL') |
| operation\_key | UNIQUEIDENTIFIER | NOT NULL, UNIQUE |  |
| reason | NVARCHAR(2000) | NULL |  |
| occurred\_at | DATETIME2(7) | NOT NULL, DEFAULT sysutcdatetime() |  |

# **II. Detailed Code Design** {#ii.-detailed-code-design}

## **1\. AuthController** {#1.-authcontroller}

### **1.1 Class Diagram** {#1.1-class-diagram}

![05\_class\_authentication.png][image14]

***Figure 14\. Class diagram \- AuthController and account management***

### **1.2 Login() \- POST /api/v2/auth/login** {#1.2-login()---post-/api/v2/auth/login}

![A1\_seq\_login.png][image15]

***Figure 15\. Sequence diagram \- AuthController.Login() : POST /api/v2/auth/login***

### **1.3 Me() \- GET /api/v2/auth/me** {#1.3-me()---get-/api/v2/auth/me}

![A2\_seq\_session.png][image16]

***Figure 16\. Sequence diagram \- AuthController.Me() : GET /api/v2/auth/me***

### **1.4 Logout() \- POST /api/v2/auth/logout** {#1.4-logout()---post-/api/v2/auth/logout}

![A3\_seq\_logout.png][image17]

***Figure 17\. Sequence diagram \- AuthController.Logout() : POST /api/v2/auth/logout***

### **1.5 Password() \- POST /api/v2/auth/password** {#1.5-password()---post-/api/v2/auth/password}

![A4\_seq\_change\_password.png][image18]

***Figure 18\. Sequence diagram \- AuthController.Password() : POST /api/v2/auth/password***

### **1.6 Profile() \- PUT /api/v2/auth/profile** {#1.6-profile()---put-/api/v2/auth/profile}

![A6\_seq\_profile.png][image19]

***Figure 19\. Sequence diagram \- AuthController.Profile() : PUT /api/v2/auth/profile***

### **1.7 UsersController.ResetPassword() \- POST /api/v2/users/{id}/reset-password** {#1.7-userscontroller.resetpassword()---post-/api/v2/users/{id}/reset-password}

![A7\_seq\_reset\_password.png][image20]

***Figure 20\. Sequence diagram \- UsersController.ResetPassword() : POST /api/v2/users/{id}/reset-password***

## **2\. DocumentsController** {#2.-documentscontroller}

### **2.1 Class Diagram** {#2.1-class-diagram}

![06\_class\_material\_request.png][image21]

***Figure 21\. Class diagram \- DocumentsController***

### **2.2 List() \- GET /api/v2/documents?kind=MATERIAL\_REQUEST** {#2.2-list()---get-/api/v2/documents?kind=material_request}

![M01\_seq\_mr\_list.png][image22]

***Figure 22\. Sequence diagram \- DocumentsController.List() : GET /api/v2/documents?kind=MATERIAL\_REQUEST***

### **2.3 Detail() \- GET /api/v2/documents/{id}** {#2.3-detail()---get-/api/v2/documents/{id}}

![M02\_seq\_mr\_get.png][image23]

***Figure 23\. Sequence diagram \- DocumentsController.Detail() : GET /api/v2/documents/{id}***

### **2.4 Create() \- POST /api/v2/documents** {#2.4-create()---post-/api/v2/documents}

![M07\_seq\_mr\_create.png][image24]

***Figure 24\. Sequence diagram \- DocumentsController.Create() : POST /api/v2/documents***

### **2.5 AddLine() / Line() \- POST\|PUT /api/v2/documents/{id}/lines** {#2.5-addline()-/-line()---post|put-/api/v2/documents/{id}/lines}

![M08\_seq\_mr\_edit.png][image25]

***Figure 25\. Sequence diagram \- DocumentsController.AddLine() / Line() : POST\|PUT /api/v2/documents/{id}/lines***

### **2.6 Act() \- submit \- POST /api/v2/documents/{id}/actions/submit** {#2.6-act()---submit---post-/api/v2/documents/{id}/actions/submit}

![M09\_seq\_mr\_submit.png][image26]

***Figure 26\. Sequence diagram \- DocumentsController.Act() \- submit : POST /api/v2/documents/{id}/actions/submit***

### **2.7 Act() \- request-information \- POST /api/v2/documents/{id}/actions/request-information** {#2.7-act()---request-information---post-/api/v2/documents/{id}/actions/request-information}

![M10\_seq\_mr\_request\_information.png][image27]

***Figure 27\. Sequence diagram \- DocumentsController.Act() \- request-information : POST /api/v2/documents/{id}/actions/request-information***

### **2.8 Act() \- approve \- POST /api/v2/documents/{id}/actions/approve** {#2.8-act()---approve---post-/api/v2/documents/{id}/actions/approve}

![M11\_seq\_mr\_approve.png][image28]

***Figure 28\. Sequence diagram \- DocumentsController.Act() \- approve : POST /api/v2/documents/{id}/actions/approve***

### **2.9 Act() \- reject \- POST /api/v2/documents/{id}/actions/reject** {#2.9-act()---reject---post-/api/v2/documents/{id}/actions/reject}

![M12\_seq\_mr\_reject.png][image29]

***Figure 29\. Sequence diagram \- DocumentsController.Act() \- reject : POST /api/v2/documents/{id}/actions/reject***

### **2.10 Act() \- cancel \- POST /api/v2/documents/{id}/actions/cancel** {#2.10-act()---cancel---post-/api/v2/documents/{id}/actions/cancel}

![M13\_seq\_mr\_cancel.png][image30]

***Figure 30\. Sequence diagram \- DocumentsController.Act() \- cancel : POST /api/v2/documents/{id}/actions/cancel***

### **2.11 Act() \- close \- POST /api/v2/documents/{id}/actions/close** {#2.11-act()---close---post-/api/v2/documents/{id}/actions/close}

![M14\_seq\_mr\_close\_remainder.png][image31]

***Figure 31\. Sequence diagram \- DocumentsController.Act() \- close : POST /api/v2/documents/{id}/actions/close***

### **2.12 Derive() \- POST /api/v2/documents/{id}/derive** {#2.12-derive()---post-/api/v2/documents/{id}/derive}

![M16\_seq\_document\_derive.png][image32]

***Figure 32\. Sequence diagram \- DocumentsController.Derive() : POST /api/v2/documents/{id}/derive***

### **2.13 Act() \- post \- POST /api/v2/documents/{id}/actions/post** {#2.13-act()---post---post-/api/v2/documents/{id}/actions/post}

![M15\_seq\_mr\_issue.png][image33]

***Figure 33\. Sequence diagram \- DocumentsController.Act() \- post : POST /api/v2/documents/{id}/actions/post***

### **2.14 Create() \- TRANSFER\_REQUEST \- POST /api/v2/documents** {#2.14-create()---transfer_request---post-/api/v2/documents}

![M17\_seq\_transfer\_request.png][image34]

***Figure 34\. Sequence diagram \- DocumentsController.Create() \- TRANSFER\_REQUEST : POST /api/v2/documents***

### **2.15 Act() \- post (TRANSFER) \- POST /api/v2/documents/{id}/actions/post (TRANSFER)** {#2.15-act()---post-(transfer)---post-/api/v2/documents/{id}/actions/post-(transfer)}

![M18\_seq\_transfer\_dispatch.png][image35]

***Figure 35\. Sequence diagram \- DocumentsController.Act() \- post (TRANSFER) : POST /api/v2/documents/{id}/actions/post (TRANSFER)***

### **2.16 Act() \- post (TRANSFER\_RECEIPT) \- POST /api/v2/documents/{id}/actions/post (TRANSFER\_RECEIPT)** {#2.16-act()---post-(transfer_receipt)---post-/api/v2/documents/{id}/actions/post-(transfer_receipt)}

![M19\_seq\_transfer\_receive.png][image36]

***Figure 36\. Sequence diagram \- DocumentsController.Act() \- post (TRANSFER\_RECEIPT) : POST /api/v2/documents/{id}/actions/post (TRANSFER\_RECEIPT)***

### **2.17 Act() \- count / approve / post \- POST /api/v2/documents/{id}/actions/count / approve / post** {#2.17-act()---count-/-approve-/-post---post-/api/v2/documents/{id}/actions/count-/-approve-/-post}

![M20\_seq\_stock\_adjust.png][image37]

***Figure 37\. Sequence diagram \- DocumentsController.Act() \- count / approve / post : POST /api/v2/documents/{id}/actions/count / approve / post***

## **3\. RequestWorkflowsController** {#3.-requestworkflowscontroller}

### **3.1 Class Diagram** {#3.1-class-diagram}

![07\_class\_replenishment.png][image38]

***Figure 38\. Class diagram \- RequestWorkflowsController***

### **3.2 List() \- GET /api/v2/requests** {#3.2-list()---get-/api/v2/requests}

![R01\_seq\_rpl\_list.png][image39]

***Figure 39\. Sequence diagram \- RequestWorkflowsController.List() : GET /api/v2/requests***

### **3.3 Detail() \- GET /api/v2/requests/{id}** {#3.3-detail()---get-/api/v2/requests/{id}}

![R02\_seq\_rpl\_get.png][image40]

***Figure 40\. Sequence diagram \- RequestWorkflowsController.Detail() : GET /api/v2/requests/{id}***

### **3.4 Replenish() \- POST /api/v2/requests/replenishments** {#3.4-replenish()---post-/api/v2/requests/replenishments}

![R07\_seq\_rpl\_create.png][image41]

***Figure 41\. Sequence diagram \- RequestWorkflowsController.Replenish() : POST /api/v2/requests/replenishments***

### **3.5 Refill() \- POST /api/v2/requests/refills** {#3.5-refill()---post-/api/v2/requests/refills}

![R08\_seq\_refill\_create.png][image42]

***Figure 42\. Sequence diagram \- RequestWorkflowsController.Refill() : POST /api/v2/requests/refills***

### **3.6 Act() \- claim / release \- POST /api/v2/requests/{id}/actions/claim** {#3.6-act()---claim-/-release---post-/api/v2/requests/{id}/actions/claim}

![R09\_seq\_request\_claim.png][image43]

***Figure 43\. Sequence diagram \- RequestWorkflowsController.Act() \- claim / release : POST /api/v2/requests/{id}/actions/claim***

### **3.7 Act() \- approve \- POST /api/v2/requests/{id}/actions/approve** {#3.7-act()---approve---post-/api/v2/requests/{id}/actions/approve}

![R04\_seq\_rpl\_approve.png][image44]

***Figure 44\. Sequence diagram \- RequestWorkflowsController.Act() \- approve : POST /api/v2/requests/{id}/actions/approve***

### **3.8 Act() \- reject \- POST /api/v2/requests/{id}/actions/reject** {#3.8-act()---reject---post-/api/v2/requests/{id}/actions/reject}

![R05\_seq\_rpl\_reject.png][image45]

***Figure 45\. Sequence diagram \- RequestWorkflowsController.Act() \- reject : POST /api/v2/requests/{id}/actions/reject***

### **3.9 Act() \- issue \- POST /api/v2/requests/{id}/actions/issue** {#3.9-act()---issue---post-/api/v2/requests/{id}/actions/issue}

![R06\_seq\_refill\_issue.png][image46]

***Figure 46\. Sequence diagram \- RequestWorkflowsController.Act() \- issue : POST /api/v2/requests/{id}/actions/issue***

### **3.10 Receive() \- POST /api/v2/requests/{id}/receive** {#3.10-receive()---post-/api/v2/requests/{id}/receive}

![R10\_seq\_rpl\_receipt\_post.png][image47]

***Figure 47\. Sequence diagram \- RequestWorkflowsController.Receive() : POST /api/v2/requests/{id}/receive***

## **4\. WorkController** {#4.-workcontroller}

### **4.1 Class Diagram** {#4.1-class-diagram}

![08\_class\_work.png][image48]

***Figure 48\. Class diagram \- WorkController***

### **4.2 Create() \- CLEANING \- POST /api/v2/work** {#4.2-create()---cleaning---post-/api/v2/work}

![W01\_seq\_cleaning\_create.png][image49]

***Figure 49\. Sequence diagram \- WorkController.Create() \- CLEANING : POST /api/v2/work***

### **4.3 Act() \- start \- POST /api/v2/work/{id}/actions/start** {#4.3-act()---start---post-/api/v2/work/{id}/actions/start}

![W02\_seq\_cleaning\_start.png][image50]

***Figure 50\. Sequence diagram \- WorkController.Act() \- start : POST /api/v2/work/{id}/actions/start***

### **4.4 Act() \- complete \- POST /api/v2/work/{id}/actions/complete** {#4.4-act()---complete---post-/api/v2/work/{id}/actions/complete}

![W03\_seq\_cleaning\_complete.png][image51]

***Figure 51\. Sequence diagram \- WorkController.Act() \- complete : POST /api/v2/work/{id}/actions/complete***

### **4.5 InspectionResult() \- POST /api/v2/work/{id}/inspection-result** {#4.5-inspectionresult()---post-/api/v2/work/{id}/inspection-result}

![W04\_seq\_paper\_inspection.png][image52]

***Figure 52\. Sequence diagram \- WorkController.InspectionResult() : POST /api/v2/work/{id}/inspection-result***

### **4.6 CreateRoomIssue() \- POST /api/v2/work/room-issues** {#4.6-createroomissue()---post-/api/v2/work/room-issues}

![W05\_seq\_room\_issue\_create.png][image53]

***Figure 53\. Sequence diagram \- WorkController.CreateRoomIssue() : POST /api/v2/work/room-issues***

### **4.7 RoomIssueAction() \- approve / reject \- POST /api/v2/work/room-issues/{id}/{command}** {#4.7-roomissueaction()---approve-/-reject---post-/api/v2/work/room-issues/{id}/{command}}

![W06\_seq\_room\_issue\_verify.png][image54]

***Figure 54\. Sequence diagram \- WorkController.RoomIssueAction() \- approve / reject : POST /api/v2/work/room-issues/{id}/{command}***

### **4.8 RoomIssueAction() \- create-repair / report-remedy \- POST /api/v2/work/room-issues/{id}/{command}** {#4.8-roomissueaction()---create-repair-/-report-remedy---post-/api/v2/work/room-issues/{id}/{command}}

![W07\_seq\_room\_issue\_repair.png][image55]

***Figure 55\. Sequence diagram \- WorkController.RoomIssueAction() \- create-repair / report-remedy : POST /api/v2/work/room-issues/{id}/{command}***

### **4.9 RoomIssueAction() \- request-material \- POST /api/v2/work/room-issues/{id}/request-material** {#4.9-roomissueaction()---request-material---post-/api/v2/work/room-issues/{id}/request-material}

![W08\_seq\_room\_issue\_material.png][image56]

***Figure 56\. Sequence diagram \- WorkController.RoomIssueAction() \- request-material : POST /api/v2/work/room-issues/{id}/request-material***

### **4.10 RoomIssueAction() \- inspection-pass / inspection-fail \- POST /api/v2/work/room-issues/{id}/{command}** {#4.10-roomissueaction()---inspection-pass-/-inspection-fail---post-/api/v2/work/room-issues/{id}/{command}}

![W09\_seq\_room\_issue\_reinspect.png][image57]

***Figure 57\. Sequence diagram \- WorkController.RoomIssueAction() \- inspection-pass / inspection-fail : POST /api/v2/work/room-issues/{id}/{command}***

### **4.11 Create() / Act() \- OPERATIONAL \- POST /api/v2/work, POST /api/v2/work/{id}/actions/{command}** {#4.11-create()-/-act()---operational---post-/api/v2/work,-post-/api/v2/work/{id}/actions/{command}}

![W10\_seq\_task\_lifecycle.png][image58]

***Figure 58\. Sequence diagram \- WorkController.Create() / Act() \- OPERATIONAL : POST /api/v2/work, POST /api/v2/work/{id}/actions/{command}***

### **4.12 Create() / Act() \- INTERNAL\_REQUEST \- POST /api/v2/work, POST /api/v2/work/{id}/actions/{command}** {#4.12-create()-/-act()---internal_request---post-/api/v2/work,-post-/api/v2/work/{id}/actions/{command}}

![W11\_seq\_internal\_request.png][image59]

***Figure 59\. Sequence diagram \- WorkController.Create() / Act() \- INTERNAL\_REQUEST : POST /api/v2/work, POST /api/v2/work/{id}/actions/{command}***

## **5\. RoomsController** {#5.-roomscontroller}

### **5.1 Class Diagram** {#5.1-class-diagram}

![09\_class\_room.png][image60]

***Figure 60\. Class diagram \- RoomsController***

### **5.2 Act() \- reserve / cancel-reservation \- POST /api/v2/rooms/{id}/actions/{command}** {#5.2-act()---reserve-/-cancel-reservation---post-/api/v2/rooms/{id}/actions/{command}}

![O01\_seq\_room\_reserve.png][image61]

***Figure 61\. Sequence diagram \- RoomsController.Act() \- reserve / cancel-reservation : POST /api/v2/rooms/{id}/actions/{command}***

### **5.3 Act() \- check-in / check-out \- POST /api/v2/rooms/{id}/actions/{command}** {#5.3-act()---check-in-/-check-out---post-/api/v2/rooms/{id}/actions/{command}}

![O02\_seq\_room\_checkin\_out.png][image62]

***Figure 62\. Sequence diagram \- RoomsController.Act() \- check-in / check-out : POST /api/v2/rooms/{id}/actions/{command}***

### **5.4 Act() \- move \- POST /api/v2/rooms/{id}/actions/{command}** {#5.4-act()---move---post-/api/v2/rooms/{id}/actions/{command}}

![O03\_seq\_room\_move.png][image63]

***Figure 63\. Sequence diagram \- RoomsController.Act() \- move : POST /api/v2/rooms/{id}/actions/{command}***

### **5.5 Act() \- block / unblock \- POST /api/v2/rooms/{id}/actions/{command}** {#5.5-act()---block-/-unblock---post-/api/v2/rooms/{id}/actions/{command}}

![O04\_seq\_room\_block.png][image64]

***Figure 64\. Sequence diagram \- RoomsController.Act() \- block / unblock : POST /api/v2/rooms/{id}/actions/{command}***

## **6\. WorkdayController** {#6.-workdaycontroller}

### **6.1 Class Diagram** {#6.1-class-diagram}

![10\_class\_workday.png][image65]

***Figure 65\. Class diagram \- WorkdayController***

### **6.2 AssignBatch() \- POST /api/v2/workday/assignments/batch** {#6.2-assignbatch()---post-/api/v2/workday/assignments/batch}

![T01\_seq\_shift\_assign.png][image66]

***Figure 66\. Sequence diagram \- WorkdayController.AssignBatch() : POST /api/v2/workday/assignments/batch***

### **6.3 Action() \- start \- POST /api/v2/workday/assignments/{id}/start** {#6.3-action()---start---post-/api/v2/workday/assignments/{id}/start}

![T02\_seq\_shift\_start.png][image67]

***Figure 67\. Sequence diagram \- WorkdayController.Action() \- start : POST /api/v2/workday/assignments/{id}/start***

### **6.4 Action() \- end \- POST /api/v2/workday/assignments/{id}/end** {#6.4-action()---end---post-/api/v2/workday/assignments/{id}/end}

![T03\_seq\_shift\_end.png][image68]

***Figure 68\. Sequence diagram \- WorkdayController.Action() \- end : POST /api/v2/workday/assignments/{id}/end***

## **7\. Background Workers** {#7.-background-workers}

### **7.1 ShiftExpiryWorker \- automatic end of shift** {#7.1-shiftexpiryworker---automatic-end-of-shift}

![T04\_seq\_shift\_expiry\_worker.png][image69]

***Figure 69\. Sequence diagram \- ShiftExpiryWorker \- automatic end of shift***

### **7.2 OperationsWorker \- recurring work, overdue and low stock** {#7.2-operationsworker---recurring-work,-overdue-and-low-stock}

![T05\_seq\_operations\_worker.png][image70]

***Figure 70\. Sequence diagram \- OperationsWorker \- recurring work, overdue and low stock***

# **III. Design for Non-Functional Requirements** {#iii.-design-for-non-functional-requirements}

This section describes the security, performance and scalability mechanisms that are implemented in the source code and configuration. Mechanisms present in the template but absent from the code are marked Not Implemented.

## **1\. Security Design** {#1.-security-design}

### **1.1  Authentication Flow** {#1.1-authentication-flow}

HotelOps does not use JWT. Authentication uses opaque Bearer tokens with server-side sessions in SQL Server (user\_sessions), implemented by SessionAuthentication:

* **Login:** POST /api/v2/auth/login (username \+ password) verifies the PBKDF2 hash, counts failures (5 consecutive failures \-\> locked for 15 minutes), creates a user\_sessions row and returns the token. Error codes: 401 INVALID\_CREDENTIALS, 403 TEMPORARY\_PASSWORD\_EXPIRED, 423 ACCOUNT\_LOCKED; 429 above 15 attempts per minute per IP address.  
* **Per-request validation:** SessionAuthentication hashes the token and re-reads the session and user on every request; revoked or expired sessions, a changed security stamp or an inactive user give 401\.  
* **Restricted sessions:** A user with a temporary password may only call GET /api/v2/auth/me, POST /api/v2/auth/password and POST /api/v2/auth/logout; other calls return 403 PASSWORD\_CHANGE\_REQUIRED. Temporary passwords are valid for 24 hours.  
* **Password change:** POST /api/v2/auth/password checks the current password and AccountPasswordPolicy, changes the security stamp and revokes all sessions; the user signs in again.  
* **Logout:** POST /api/v2/auth/logout sets user\_sessions.revoked\_at of the current session.  
* **Administrative reset:** POST /api/v2/users/{id}/reset-password requires the administrator's own password, sends a temporary password by e-mail and revokes the sessions of the user; 5 requests per minute per IP address and one reset per user per minute.

![A5\_seq\_request\_pipeline.png][image71]

***Figure 71\. Sequence diagram \- Per-request session authentication and permission check***

#### ***a. Session Token Design***

| Aspect | Design Decision |
| :---- | :---- |
| Token format | Not JWT. 32 random bytes sent as 64 hexadecimal characters in Authorization: Bearer. No role or permission claims are stored in the token. |
| Server-side state | user\_sessions row with token\_hash \= SHA-256(token), security\_stamp, created\_at, expires\_at and revoked\_at. The raw token is never stored in SQL. |
| Client storage | sessionStorage of the browser tab; no cookie is used. |
| Idle timeout | Not implemented. The requirement (GBR-021, SYS-PAR-06) is tracked as DEF-ST-14. |
| Absolute lifetime | 8 hours from login. |
| Refresh token | Not implemented. |
| Revocation | Logout revokes the current session; password change, password reset and account deactivation revoke all sessions of the user. |
| Key management | No signing key is required; the token is an opaque random value. |

#### ***b. CORS Configuration***

CORS allows only the origins listed in Compact:CorsOrigins. When the list is empty, no cross-origin request is allowed; the SPA is served from the same origin through Nginx.

| Environment | Allowed Origins | Allowed Methods | Allow Credentials | Max Age |
| :---- | :---- | :---- | ----- | :---- |
| Default | None (same origin) | \- | Not configured | Not configured |
| Configured | Compact:CorsOrigins | Any header and method | Not configured | Not configured |

#### ***c. CSRF and Cookie Protection***

| Aspect | Design Decision |
| :---- | :---- |
| Mechanism | Requests are authenticated by the Authorization header, which a browser does not add automatically; no authentication cookie exists, therefore no antiforgery token is used. |
| Token exposure | The token is kept in sessionStorage; React escapes rendered values and no HTML from users is rendered. |
| Response caching | Cache-Control: no-store on every API response. |
| Rate limiting | Fixed window per IP address: login 15/minute, password reset 5/minute (429). |
| Proxy headers | X-Forwarded-For and X-Forwarded-Proto are accepted only from Compact:KnownProxies (ForwardLimit 1). |

### **1.2  Authorization & RBAC Implementation** {#1.2-authorization-&-rbac-implementation}

| Aspect | Decision |
| :---- | :---- |
| RBAC implementation | Services call Access.Require / Allows with a permission code. RequireRolePermission additionally requires that one given role provides the permission (e.g. STOREKEEPER \+ STOCK\_ISSUE\_POST). Controllers only carry \[Authorize\]. |
| Role model | 8 roles: SYS\_ADMIN, OPERATION\_MANAGER, OWNER, HOUSEKEEPING\_SUPERVISOR, HK\_STAFF, MAINTENANCE\_SUPERVISOR, RECEPTION, STOREKEEPER. user\_roles assigns a role globally or per branch with a validity window; role\_permissions holds 113 grants with a data scope. There is no role hierarchy. |
| Data scope | ALL (global assignment), BRANCH (assignment branch equals the target branch) and OWN (branch matches and the actor owns the record). BRANCH and OWN also require an active BRANCH\_ACCESS membership. |
| Additional checks | Independence (approver \<\> requester, inspector \<\> cleaner), working shift (WorkdayAuthority, RECEPTION\_NOT\_ON\_SHIFT) and operation keys for idempotency. |
| Policy caching | None; grants are read from SQL on each evaluation, so revocations take effect immediately. |
| Failure behaviour | 401 for a missing or invalid session; 403 with a code such as PERMISSION\_DENIED, ROLE\_PERMISSION\_PATH\_REQUIRED or PASSWORD\_CHANGE\_REQUIRED. |
| Coverage | All controllers require authentication except POST /api/v2/auth/login and GET /health. |
| Known deviations | Grants that differ from the SRS permission matrix are listed in SRS V.3.7 (DEF-ST-18, 20, 21, 22, 37, 41). |

### **1.3  Data Protection** {#1.3-data-protection}

| Data Category | At Rest | In Transit | Notes |
| :---- | :---- | :---- | :---- |
| Passwords | ASP.NET Core Identity PasswordHasher (PBKDF2), 210,000 iterations; rehashed on login when parameters change | HTTPS | Never returned by the API; a dummy hash is verified for unknown users. |
| Session token | Only SHA-256 hash in user\_sessions | HTTPS, Authorization header | The raw token exists only in the browser tab. |
| Temporary password | Only the hash is stored; valid 24 hours | SMTP with TLS | Gmail credentials entered for a reset are not stored or logged. |
| Connection string / secrets | User Secrets or environment variables (appsettings.json keeps an empty value) | SQL Server client connection | No secret is stored in the repository. |
| Evidence files | Local file system, random names, type verified by magic bytes, SHA-256 checked on download | HTTPS (multipart) | A download requires permission on the owning record. |
| Audit data | audit\_logs stores before/after values as JSON; append-only trigger | \- | Secret fields are removed by Output.Record. Login and logout are not audited (DEF-ST-13). |

## **2\. Performance & Scalability Design** {#2.-performance-&-scalability-design}

### **2.1  Caching Strategy** {#2.1-caching-strategy}

Server-side caching is not implemented. Permissions are read for each check so that changes apply immediately. API responses are sent with Cache-Control: no-store; hashed static files of the SPA are served by Nginx.

| What is Cached | Cache Key | TTL | Invalidation Trigger | NFR |
| ----- | ----- | ----- | ----- | ----- |
| Application data | N/A | N/A | N/A | Not Implemented |
| Permissions | N/A | Not cached | Read on each check | Security over performance |
| API responses | N/A | Cache-Control: no-store | \- | Prevents caching of operational data |

### **2.2  Database Query Optimization** {#2.2-database-query-optimization}

* **Asynchronous data access:** All EF Core operations use async APIs with CancellationToken propagated from the request.  
* **No-tracking reads:** Read-only queries use AsNoTracking() (308 occurrences) and project to anonymous objects or records.  
* **Indexes:** The schema defines 106 non-primary indexes (92 unique, 26 filtered) and 9 unique constraints in addition to the primary keys.  
* **Views:** v\_room\_readiness, v\_stock\_balances and v\_material\_fulfillment hold the shared calculations used by services and triggers.  
* **Pagination:** List endpoints of work, documents and requests accept page and pageSize (max 100). The user list and room list are returned in full (DEF-ST-48).  
* **Stock balance:** On-hand quantity is SUM(stock\_movements.signed\_base\_qty) per warehouse and item; there is no materialised balance table.

### **2.3  Concurrency, Async Processing and Scalability** {#2.3-concurrency,-async-processing-and-scalability}

* **Concurrency control:** ROWVERSION sent as RowVersion (409 STALE\_ROW\_VERSION) and an OperationKey per command (409 OPERATION\_ALREADY\_APPLIED or the previous result).  
* **Transactions:** Atomic.Run opens one SERIALIZABLE transaction per command; nested calls join it. A deadlock is returned as 409 TRANSACTION\_RETRY\_REQUIRED.  
* **Application locks:** sp\_getapplock serialises shift, staff supply, low-stock and worker processing.  
* **Background jobs:** Two hosted services run every 30 seconds. An application lock prevents two instances from processing the same schedule.  
* **Horizontal scaling:** Session state is in SQL Server. Evidence files are on the local disk, so several instances need a shared directory.  
* **Request size limits:** Evidence upload is limited to 11 MB per request and 10 MB per file.  
* **Measured limits:** Under 20 concurrent writers deadlocks occur and response time rises (DEF-ST-47; Report 5.4).

# **IV. Other Design Specifications** {#iv.-other-design-specifications}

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