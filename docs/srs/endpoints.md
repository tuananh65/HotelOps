# 8A. Endpoint Compact và ánh xạ FR

[Mục truy vết](traceability.md) · Snapshot khảo sát `189630a48290dfac867e80fb39e5b119577b0686`; tái đối chiếu tại `ef653aae11d6ece87f7cf7a197d972babb8c97a7`, API không đổi.

164 cặp method + route template thuộc controller Compact. A = anonymous; S = session hợp lệ, sau đó kiểm quyền/scope/role/ca ở service. Chỉ login/setup-password/forgot-password anonymous. `/health`, hub SignalR và OpenAPI development không nằm trong số này. Đây là phụ lục truy vết SRS; request/response và lỗi được bổ sung ở [thiết kế API SDS](../sds/api.md).

| ID | Method | Route | Action | Auth | FR | Nguồn |
|---|---|---|---|---|---|---|
| E001 | POST | `/api/v2/advisory` | AdvisoryController.Analyze | S | FR-ADV-001 | [src](../../src/HotelOps.Api/Compact/Controllers/AdvisoryController.cs) |
| E002 | POST | `/api/v2/auth/login` | AuthController.Login | A | FR-AUTH-001 | [src](../../src/HotelOps.Api/Compact/Controllers/AuthController.cs) |
| E003 | GET | `/api/v2/auth/me` | AuthController.Me | S | FR-AUTH-001 | [src](../../src/HotelOps.Api/Compact/Controllers/AuthController.cs) |
| E004 | POST | `/api/v2/auth/logout` | AuthController.Logout | S | FR-AUTH-001 | [src](../../src/HotelOps.Api/Compact/Controllers/AuthController.cs) |
| E005 | POST | `/api/v2/auth/password` | AuthController.Password | S | FR-AUTH-002 | [src](../../src/HotelOps.Api/Compact/Controllers/AuthController.cs) |
| E006 | GET | `/api/v2/auth/profile` | AuthController.Profile | S | FR-AUTH-002 | [src](../../src/HotelOps.Api/Compact/Controllers/AuthController.cs) |
| E007 | PUT | `/api/v2/auth/profile` | AuthController.Profile | S | FR-AUTH-002 | [src](../../src/HotelOps.Api/Compact/Controllers/AuthController.cs) |
| E008 | GET | `/api/v2/catalog/{resource}` | CatalogController.List | S | FR-CAT-001, FR-CAT-002 | [src](../../src/HotelOps.Api/Compact/Controllers/CatalogController.cs) |
| E009 | POST | `/api/v2/catalog/{resource}` | CatalogController.Create | S | FR-CAT-001, FR-CAT-002 | [src](../../src/HotelOps.Api/Compact/Controllers/CatalogController.cs) |
| E010 | PUT | `/api/v2/catalog/{resource}/{id:long}` | CatalogController.Update | S | FR-CAT-001, FR-CAT-002 | [src](../../src/HotelOps.Api/Compact/Controllers/CatalogController.cs) |
| E011 | PUT | `/api/v2/documents/{id:long}/receipt-draft` | InventoryDraftController.Receipt | S | FR-INV-001 | [src](../../src/HotelOps.Api/Compact/Controllers/InventoryDraftController.cs) |
| E012 | POST | `/api/v2/documents/{id:long}/stocktake-items` | InventoryDraftController.Stocktake | S | FR-INV-004 | [src](../../src/HotelOps.Api/Compact/Controllers/InventoryDraftController.cs) |
| E013 | GET | `/api/v2/inventory-lifecycle/profiles` | InventoryLifecycleController.Profiles | S | FR-INV-005 | [src](../../src/HotelOps.Api/Compact/Controllers/InventoryLifecycleController.cs) |
| E014 | PUT | `/api/v2/inventory-lifecycle/profiles` | InventoryLifecycleController.Configure | S | FR-INV-005 | [src](../../src/HotelOps.Api/Compact/Controllers/InventoryLifecycleController.cs) |
| E015 | GET | `/api/v2/inventory-lifecycle/batches` | InventoryLifecycleController.Batches | S | FR-INV-005 | [src](../../src/HotelOps.Api/Compact/Controllers/InventoryLifecycleController.cs) |
| E016 | PUT | `/api/v2/inventory-lifecycle/batches/{id:long}` | InventoryLifecycleController.Verify | S | FR-INV-005 | [src](../../src/HotelOps.Api/Compact/Controllers/InventoryLifecycleController.cs) |
| E017 | GET | `/api/v2/inventory-lifecycle/batches/{id:long}/history` | InventoryLifecycleController.History | S | FR-INV-005 | [src](../../src/HotelOps.Api/Compact/Controllers/InventoryLifecycleController.cs) |
| E018 | GET | `/api/v2/invitations/users/{id:long}` | InvitationsController.Status | S | FR-AUTH-005 | [src](../../src/HotelOps.Api/Compact/Controllers/InvitationsController.cs) |
| E019 | POST | `/api/v2/invitations/users/{id:long}/resend` | InvitationsController.Resend | S | FR-AUTH-005 | [src](../../src/HotelOps.Api/Compact/Controllers/InvitationsController.cs) |
| E020 | POST | `/api/v2/invitations/setup-password` | InvitationsController.Setup | A | FR-AUTH-005 | [src](../../src/HotelOps.Api/Compact/Controllers/InvitationsController.cs) |
| E021 | POST | `/api/v2/invitations/forgot-password` | InvitationsController.Forgot | A | FR-AUTH-005 | [src](../../src/HotelOps.Api/Compact/Controllers/InvitationsController.cs) |
| E022 | GET | `/api/v2/work/replacements` | WorkController.Replacements | S | FR-MT-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E023 | GET | `/api/v2/work/{id:long}/replacement` | WorkController.Replacement | S | FR-MT-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E024 | POST | `/api/v2/work/{id:long}/replacement/{command}` | WorkController.ReplaceAsset | S | FR-MT-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E025 | GET | `/api/v2/work/internal-request-types` | WorkController.InternalRequestTypes | S | FR-REQ-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E026 | POST | `/api/v2/work/internal-request-types` | WorkController.CreateInternalRequestType | S | FR-REQ-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E027 | PUT | `/api/v2/work/internal-request-types/{id:long}` | WorkController.UpdateInternalRequestType | S | FR-REQ-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E028 | GET | `/api/v2/work/room-issue-types` | WorkController.RoomIssueTypes | S | FR-INC-001, FR-INC-004 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E029 | PUT | `/api/v2/work/room-issue-types` | WorkController.RoomIssueType | S | FR-INC-004 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E030 | GET | `/api/v2/work/room-issue-objects` | WorkController.RoomIssueObjects | S | FR-INC-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E031 | GET | `/api/v2/work/room-issues` | WorkController.RoomIssues | S | FR-INC-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E032 | GET | `/api/v2/work/maintenance-inbox` | WorkController.MaintenanceInbox | S | FR-MT-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E033 | POST | `/api/v2/work/room-issues/batch` | WorkController.CreateRoomIssues | S | FR-INC-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E034 | GET | `/api/v2/work/missing-asset-purchases` | WorkController.MissingAssetPurchases | S | FR-INC-004 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E035 | POST | `/api/v2/work/room-issues` | WorkController.CreateRoomIssue | S | FR-INC-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E036 | GET | `/api/v2/work/room-issues/{id:long}` | WorkController.RoomIssueDetail | S | FR-INC-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E037 | POST | `/api/v2/work/room-issues/{id:long}/recover` | WorkController.RecoverRoomIssue | S | FR-INC-004 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E038 | POST | `/api/v2/work/room-issues/{id:long}/{command}` | WorkController.RoomIssueAction | S | FR-INC-002, FR-INC-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E039 | POST | `/api/v2/work/{id:long}/inspection-result` | WorkController.InspectionResult | S | FR-HK-003, FR-INC-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E040 | POST | `/api/v2/work/{id:long}/confirm-room-issue` | WorkController.ConfirmRoomIssue | S | FR-INC-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E041 | GET | `/api/v2/work/housekeeping-history` | WorkController.HousekeepingHistory | S | FR-HK-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E042 | GET | `/api/v2/work/cleaning-queue` | WorkController.CleaningQueue | S | FR-HK-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E043 | GET | `/api/v2/work/cleaning-rooms` | WorkController.CleaningRooms | S | FR-HK-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E044 | GET | `/api/v2/work/housekeepers` | WorkController.Housekeepers | S | FR-HK-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E045 | GET | `/api/v2/work/inspection-queue` | WorkController.InspectionQueue | S | FR-HK-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E046 | GET | `/api/v2/work/defects` | WorkController.Defects | S | FR-WORK-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E047 | GET | `/api/v2/work/{id:long}/related` | WorkController.Related | S | FR-WORK-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E048 | GET | `/api/v2/work` | WorkController.List | S | FR-WORK-001, FR-REQ-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E049 | GET | `/api/v2/work/{id:long}` | WorkController.Detail | S | FR-WORK-001, FR-REQ-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E050 | GET | `/api/v2/work/candidates` | WorkController.Candidates | S | FR-HK-001, FR-WORK-001, FR-MT-001, FR-REQ-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E051 | GET | `/api/v2/work/cleaning-creation-options` | WorkController.CleaningCreationOptions | S | FR-HK-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E052 | GET | `/api/v2/work/technicians` | WorkController.Technicians | S | FR-MT-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E053 | POST | `/api/v2/work/{id:long}/maintenance` | WorkController.Maintenance | S | FR-INC-002, FR-MT-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E054 | POST | `/api/v2/work` | WorkController.Create | S | FR-HK-001, FR-WORK-001, FR-MT-001, FR-REQ-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E055 | POST | `/api/v2/work/{id:long}/actions/{command}` | WorkController.Act | S | FR-HK-001, FR-HK-002, FR-WORK-001, FR-MT-001, FR-SUP-002, FR-REQ-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E056 | PUT | `/api/v2/work/{id:long}/checklist/{itemId:long}` | WorkController.Checklist | S | FR-WORK-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E057 | GET | `/api/v2/work/{id:long}/execution-checklists` | WorkController.ExecutionChecklists | S | FR-WORK-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E058 | POST | `/api/v2/work/{id:long}/execution-checklist` | WorkController.AttachChecklist | S | FR-WORK-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E059 | POST | `/api/v2/work/{id:long}/findings` | WorkController.Finding | S | FR-WORK-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E060 | POST | `/api/v2/work/{id:long}/findings/{findingId:long}/resolve` | WorkController.Resolve | S | FR-WORK-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E061 | POST | `/api/v2/work/{id:long}/links` | WorkController.Link | S | FR-WORK-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E062 | GET | `/api/v2/rooms/{id:long}/workflow` | RoomsController.Workflow | S | FR-ROOM-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E063 | GET | `/api/v2/rooms` | RoomsController.List | S | FR-ROOM-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E064 | GET | `/api/v2/rooms/{id:long}/history` | RoomsController.History | S | FR-ROOM-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E065 | POST | `/api/v2/rooms/{id:long}/actions/{command}` | RoomsController.Act | S | FR-ROOM-002, FR-ROOM-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E066 | GET | `/api/v2/documents/transfer-catalog` | DocumentsController.TransferCatalog | S | FR-INV-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E067 | GET | `/api/v2/documents` | DocumentsController.List | S | FR-INV-001, FR-INV-002, FR-INV-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E068 | GET | `/api/v2/documents/{id:long}` | DocumentsController.Detail | S | FR-INV-001, FR-INV-002, FR-INV-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E069 | POST | `/api/v2/documents` | DocumentsController.Create | S | FR-INV-001, FR-INV-002, FR-INV-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E070 | POST | `/api/v2/documents/{id:long}/lines` | DocumentsController.AddLine | S | FR-INV-001, FR-INV-002, FR-INV-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E071 | PUT | `/api/v2/documents/{id:long}/lines/{lineId:long}` | DocumentsController.Line | S | FR-INV-001, FR-INV-002, FR-INV-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E072 | POST | `/api/v2/documents/{id:long}/actions/{command}` | DocumentsController.Act | S | FR-INV-002, FR-INV-003, FR-INV-004 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E073 | POST | `/api/v2/documents/{id:long}/derive` | DocumentsController.Derive | S | FR-INV-002, FR-INV-003, FR-INV-004 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E074 | PUT | `/api/v2/documents/{id:long}/adjustment-batches` | DocumentsController.SelectBatches | S | FR-INV-004 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E075 | GET | `/api/v2/assets` | AssetsController.List | S | FR-AST-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E076 | GET | `/api/v2/assets/{id:long}` | AssetsController.Detail | S | FR-AST-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E077 | POST | `/api/v2/assets/{id:long}/actions/{command}` | AssetsController.Act | S | FR-AST-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E078 | GET | `/api/v2/templates` | TemplatesController.List | S | FR-TPL-001, FR-TPL-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E079 | POST | `/api/v2/templates/checklists` | TemplatesController.Checklist | S | FR-TPL-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E080 | GET | `/api/v2/templates/checklists/{id:long}` | TemplatesController.ChecklistDetail | S | FR-TPL-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E081 | POST | `/api/v2/templates/schedules` | TemplatesController.Schedule | S | FR-TPL-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E082 | GET | `/api/v2/templates/schedules/{id:long}` | TemplatesController.Detail | S | FR-TPL-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E083 | PUT | `/api/v2/templates/schedules/{id:long}` | TemplatesController.Update | S | FR-TPL-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E084 | POST | `/api/v2/templates/schedules/{id:long}/disable` | TemplatesController.Disable | S | FR-TPL-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E085 | GET | `/api/v2/insights/owner` | InsightsController.Owner | S | FR-INS-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E086 | GET | `/api/v2/insights/owner/rooms` | InsightsController.OwnerRooms | S | FR-INS-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E087 | GET | `/api/v2/insights/owner/assets` | InsightsController.OwnerAssets | S | FR-INS-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E088 | GET | `/api/v2/insights/owner/stock` | InsightsController.OwnerStock | S | FR-INS-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E089 | GET | `/api/v2/insights/owner/room-links/{id:long}` | InsightsController.OwnerRoomLinks | S | FR-INS-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E090 | GET | `/api/v2/insights/owner/preventive/{id:long}` | InsightsController.OwnerPreventive | S | FR-INS-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E091 | GET | `/api/v2/insights/owner/reports/{report}` | InsightsController.OwnerReport | S | FR-INS-002 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E092 | GET | `/api/v2/insights/personal` | InsightsController.Personal | S | FR-INS-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E093 | GET | `/api/v2/insights/administration` | InsightsController.Administration | S | FR-INS-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E094 | GET | `/api/v2/insights/stock` | InsightsController.Stock | S | FR-INS-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E095 | GET | `/api/v2/insights/inventory` | InsightsController.Inventory | S | FR-INS-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E096 | GET | `/api/v2/insights/maintenance` | InsightsController.Maintenance | S | FR-INS-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E097 | GET | `/api/v2/insights/housekeeping` | InsightsController.Housekeeping | S | FR-INS-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E098 | GET | `/api/v2/insights/ledger` | InsightsController.Ledger | S | FR-INS-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E099 | GET | `/api/v2/insights/dashboard` | InsightsController.Dashboard | S | FR-INS-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E100 | GET | `/api/v2/insights/reports/{report}` | InsightsController.Report | S | FR-INS-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E101 | GET | `/api/v2/insights/audit` | InsightsController.Audit | S | FR-INS-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E102 | GET | `/api/v2/insights/time` | InsightsController.Time | S | FR-INS-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E103 | GET | `/api/v2/notifications/unread` | NotificationsController.Unread | S | FR-NOT-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E104 | GET | `/api/v2/notifications` | NotificationsController.Inbox | S | FR-NOT-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E105 | POST | `/api/v2/notifications/{id:long}/read` | NotificationsController.Read | S | FR-NOT-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E106 | POST | `/api/v2/notifications/{id:long}/acknowledge` | NotificationsController.Acknowledge | S | FR-NOT-001 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E107 | POST | `/api/v2/evidence` | EvidenceController.Upload | S | FR-HK-002, FR-WORK-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E108 | GET | `/api/v2/evidence/{id:long}` | EvidenceController.Download | S | FR-WORK-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E109 | POST | `/api/v2/evidence/{id:long}/invalidate` | EvidenceController.Invalidate | S | FR-WORK-003 | [src](../../src/HotelOps.Api/Compact/Controllers/OperationsControllers.cs) |
| E110 | GET | `/api/v2/requests/refill-options` | RequestWorkflowsController.RefillOptions | S | FR-REQ-003 | [src](../../src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs) |
| E111 | GET | `/api/v2/requests` | RequestWorkflowsController.List | S | FR-REQ-005 | [src](../../src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs) |
| E112 | GET | `/api/v2/requests/types` | RequestWorkflowsController.Types | S | FR-REQ-001 | [src](../../src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs) |
| E113 | GET | `/api/v2/requests/{id:long}` | RequestWorkflowsController.Detail | S | FR-REQ-005 | [src](../../src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs) |
| E114 | POST | `/api/v2/requests/refills` | RequestWorkflowsController.Refill | S | FR-REQ-003 | [src](../../src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs) |
| E115 | POST | `/api/v2/requests/replenishments` | RequestWorkflowsController.Replenish | S | FR-REQ-004 | [src](../../src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs) |
| E116 | POST | `/api/v2/requests/{id:long}/actions/{command}` | RequestWorkflowsController.Act | S | FR-REQ-003, FR-REQ-004, FR-REQ-005 | [src](../../src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs) |
| E117 | POST | `/api/v2/requests/{id:long}/receive` | RequestWorkflowsController.Receive | S | FR-REQ-004 | [src](../../src/HotelOps.Api/Compact/Controllers/RequestWorkflowsController.cs) |
| E118 | GET | `/api/v2/reusable-inventory` | ReusableInventoryController.List | S | FR-INV-006 | [src](../../src/HotelOps.Api/Compact/Controllers/ReusableInventoryController.cs) |
| E119 | GET | `/api/v2/reusable-inventory/destinations` | ReusableInventoryController.Destinations | S | FR-INV-006 | [src](../../src/HotelOps.Api/Compact/Controllers/ReusableInventoryController.cs) |
| E120 | GET | `/api/v2/reusable-inventory/history` | ReusableInventoryController.History | S | FR-INV-006 | [src](../../src/HotelOps.Api/Compact/Controllers/ReusableInventoryController.cs) |
| E121 | POST | `/api/v2/reusable-inventory/positions/{id:long}/move` | ReusableInventoryController.Move | S | FR-INV-006 | [src](../../src/HotelOps.Api/Compact/Controllers/ReusableInventoryController.cs) |
| E122 | POST | `/api/v2/reusable-inventory/positions/{id:long}/write-off` | ReusableInventoryController.Propose | S | FR-INV-006 | [src](../../src/HotelOps.Api/Compact/Controllers/ReusableInventoryController.cs) |
| E123 | GET | `/api/v2/reusable-inventory/write-offs` | ReusableInventoryController.WriteOffs | S | FR-INV-006 | [src](../../src/HotelOps.Api/Compact/Controllers/ReusableInventoryController.cs) |
| E124 | POST | `/api/v2/reusable-inventory/write-offs/{id:long}/decision` | ReusableInventoryController.Decide | S | FR-INV-006 | [src](../../src/HotelOps.Api/Compact/Controllers/ReusableInventoryController.cs) |
| E125 | GET | `/api/v2/documents/staff-issues` | StaffIssuesController.List | S | FR-SUP-004 | [src](../../src/HotelOps.Api/Compact/Controllers/StaffIssuesController.cs) |
| E126 | GET | `/api/v2/documents/staff-issues/documents` | StaffIssuesController.Documents | S | FR-SUP-004 | [src](../../src/HotelOps.Api/Compact/Controllers/StaffIssuesController.cs) |
| E127 | GET | `/api/v2/documents/staff-issues/documents/{key}` | StaffIssuesController.Detail | S | FR-SUP-004 | [src](../../src/HotelOps.Api/Compact/Controllers/StaffIssuesController.cs) |
| E128 | GET | `/api/v2/supplies/configuration` | SuppliesController.Configuration | S | FR-SUP-001 | [src](../../src/HotelOps.Api/Compact/Controllers/SuppliesController.cs) |
| E129 | PUT | `/api/v2/supplies/configuration` | SuppliesController.Save | S | FR-SUP-001 | [src](../../src/HotelOps.Api/Compact/Controllers/SuppliesController.cs) |
| E130 | GET | `/api/v2/supplies/allocations` | SuppliesController.Allocations | S | FR-SUP-002, FR-SUP-004 | [src](../../src/HotelOps.Api/Compact/Controllers/SuppliesController.cs) |
| E131 | GET | `/api/v2/supplies/allocations/{id:long}/history` | SuppliesController.History | S | FR-SUP-004 | [src](../../src/HotelOps.Api/Compact/Controllers/SuppliesController.cs) |
| E132 | GET | `/api/v2/supplies/documents/{id:long}` | SuppliesController.Document | S | FR-SUP-004 | [src](../../src/HotelOps.Api/Compact/Controllers/SuppliesController.cs) |
| E133 | GET | `/api/v2/supplies/room-assessments/{id:long}` | SuppliesController.RoomAssessment | S | FR-SUP-002, FR-SUP-004 | [src](../../src/HotelOps.Api/Compact/Controllers/SuppliesController.cs) |
| E134 | GET | `/api/v2/supplies/minimum` | SuppliesController.Minimum | S | FR-SUP-001 | [src](../../src/HotelOps.Api/Compact/Controllers/SuppliesController.cs) |
| E135 | PUT | `/api/v2/supplies/minimum` | SuppliesController.SaveMinimum | S | FR-SUP-001 | [src](../../src/HotelOps.Api/Compact/Controllers/SuppliesController.cs) |
| E136 | GET | `/api/v2/users/roles/{id:long}/permissions` | UsersController.RolePermissions | S | FR-AUTH-004 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E137 | GET | `/api/v2/users` | UsersController.List | S | FR-AUTH-003 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E138 | GET | `/api/v2/users/creation-options` | UsersController.CreationOptions | S | FR-AUTH-003 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E139 | GET | `/api/v2/users/{id:long}` | UsersController.Detail | S | FR-AUTH-003 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E140 | PUT | `/api/v2/users/{id:long}` | UsersController.Update | S | FR-AUTH-003 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E141 | POST | `/api/v2/users/{id:long}/reset-password` | UsersController.ResetPassword | S | FR-AUTH-003 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E142 | POST | `/api/v2/users` | UsersController.Create | S | FR-AUTH-003 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E143 | POST | `/api/v2/users/{id:long}/{command:regex(^(activate\|deactivate)$)}` | UsersController.Status | S | FR-AUTH-003 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E144 | POST | `/api/v2/users/{id:long}/memberships` | UsersController.Membership | S | FR-AUTH-004 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E145 | POST | `/api/v2/users/memberships/{id:long}/revoke` | UsersController.RevokeMembership | S | FR-AUTH-004 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E146 | POST | `/api/v2/users/{id:long}/roles` | UsersController.Role | S | FR-AUTH-004 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E147 | POST | `/api/v2/users/role-assignments/{id:long}/revoke` | UsersController.RevokeRole | S | FR-AUTH-004 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E148 | PUT | `/api/v2/users/roles/{id:long}/permissions` | UsersController.Permissions | S | FR-AUTH-004 | [src](../../src/HotelOps.Api/Compact/Controllers/UsersController.cs) |
| E149 | GET | `/api/v2/workday/command-access` | WorkdayController.CommandAccess | S | FR-WD-003 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E150 | GET | `/api/v2/workday/personnel` | WorkdayController.Personnel | S | FR-WD-002 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E151 | GET | `/api/v2/workday/personal-summary` | WorkdayController.PersonalSummary | S | FR-WD-003 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E152 | GET | `/api/v2/workday` | WorkdayController.Week | S | FR-WD-002 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E153 | GET | `/api/v2/workday/candidates` | WorkdayController.Candidates | S | FR-WD-002 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E154 | GET | `/api/v2/workday/candidates/batch` | WorkdayController.BatchCandidates | S | FR-WD-002 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E155 | POST | `/api/v2/workday/assignments/batch` | WorkdayController.AssignBatch | S | FR-WD-002 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E156 | GET | `/api/v2/workday/configuration` | WorkdayController.Configuration | S | FR-WD-001 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E157 | POST | `/api/v2/workday/shifts` | WorkdayController.CreateShift | S | FR-WD-001 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E158 | PUT | `/api/v2/workday/shifts/{id:long}` | WorkdayController.UpdateShift | S | FR-WD-001 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E159 | GET | `/api/v2/workday/calendar` | WorkdayController.Calendar | S | FR-WD-002 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E160 | POST | `/api/v2/workday/assignments` | WorkdayController.Assign | S | FR-WD-002 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E161 | POST | `/api/v2/workday/assignments/{id:long}/end` | WorkdayController.End | S | FR-SUP-003, FR-WD-003 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E162 | POST | `/api/v2/workday/assignments/{id:long}/cancel` | WorkdayController.Cancel | S | FR-WD-003 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E163 | GET | `/api/v2/workday/assignments/{id:long}/history` | WorkdayController.History | S | FR-WD-003 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkdayController.cs) |
| E164 | GET | `/api/v2/workspace/options` | WorkspaceController.Options | S | FR-CAT-003 | [src](../../src/HotelOps.Api/Compact/Controllers/WorkspaceController.cs) |

