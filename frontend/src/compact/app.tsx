import { AlertPopup } from "./alert-popup";
import ShiftCommandGuard from "./shift-command-guard";
import { useNotificationRealtime } from "./notification-realtime";
import PageTitle, { PageTitleTarget } from "./page-title";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  BedDouble,
  ClipboardList,
  CalendarDays,
  Package,
  Boxes,
  ChartNoAxesCombined,
  Users,
  Settings,
  Bell,
  LogOut,
  Menu,
  LayoutDashboard,
  ChevronLeft,
  Building2,
  ListChecks,
  Inbox,
  Wrench,
  ListTodo,
  ArrowLeftRight,
  ClipboardCheck,
  Truck,
  History,
  PackageSearch,
  TriangleAlert,
} from "lucide-react";
import { Auth, useAuth } from "./auth";
import { useTransferReviewAccess } from "./use-domain-requests";
import { materialRequestCreateRoute } from "./shift-reminders";
import { useVietnameseValidation } from "./form-validation";
import SetupPassword from "./setup-password";
import { message } from "./api";
import { kinds } from "./workflow";
import { useStickyHeaders } from "./use-sticky-headers";
import BranchContext from "./branch-context";
import "./compact.css";
import "./back-navigation.css";
import "./task-ux.css";
import "./inventory.css";
import "./responsive.css";
import { documentRoute } from "./inventory-document-model";
const Workday = lazy(() => import("./workday")),
  Rooms = lazy(() => import("./rooms")),
  Work = lazy(() => import("./work")),
  Documents = lazy(() => import("./documents")),
  Assets = lazy(() => import("./assets")),
  Insights = lazy(() => import("./insights")),
  Admin = lazy(() => import("./admin")),
  Management = lazy(() => import("./management")),
  HotelWorkspace = lazy(() => import("./hotel-workspace")),
  Catalog = lazy(() => import("./catalog")),
  Stock = lazy(() => import("./stock"));
const PersonalOverview = lazy(() => import("./personal-overview"));
const MaterialRequestHistory = lazy(() => import("./material-request-history"));
const HousekeepingPersonal = lazy(() => import("./housekeeping-personal"));
const RoomIssues = lazy(() => import("./room-issues"));
const HousekeepingIssues = lazy(() => import("./housekeeping-issues"));
const MaintenanceWorkspace = lazy(() => import("./maintenance-workspace"));
const InventoryDashboard = lazy(() => import("./inventory-dashboard"));
const InventoryDocuments = lazy(() => import("./inventory-documents"));
const MaintenanceOverview = lazy(() => import("./maintenance-overview"));
const OwnerWorkspace = lazy(() => import("./owner-workspace"));
const HousekeepingWorkspace = lazy(() => import("./housekeeping-workspace"));
const CleaningPersonal = lazy(() => import("./cleaning-personal"));
const PersonalProfile = lazy(() => import("./personal-profile"));
const PersonalMaterials = lazy(() => import("./personal-materials"));
const ShiftClose = lazy(() => import("./shift-close"));
const OperationsWorkspace = lazy(() => import("./operations-workspace"));
const AttendanceSummary = lazy(() => import("./attendance-summary"));
const SupplyConfiguration = lazy(() => import("./supply-configuration"));
const Requests = lazy(() => import("./requests"));
const InternalSettings = lazy(() => import("./internal-settings"));
const OperationsConfiguration = lazy(
  () => import("./operations-configuration"),
);
function Shell() {
  useEffect(() => {
    const drafts = new Set<Element>();
    const changed = (e: Event) => {
      const field = e.target;
      if (!(field instanceof HTMLElement) || field.matches('input[type="search"], input[type="password"]')) return;
      const scope = field.closest('form, [role="dialog"], dialog');
      if (scope && !scope.closest(".login-page")) drafts.add(scope);
    };
    const warn = (event: BeforeUnloadEvent) => {
      if (![...drafts].some(scope => scope.isConnected)) return;
      event.preventDefault();
      event.returnValue = true;
    };
    const reset = (event: Event) => {
      if (event.target instanceof Element) drafts.delete(event.target);
    };
    const prune = new MutationObserver(() => {
      for (const scope of drafts) if (!scope.isConnected) drafts.delete(scope);
    });
    document.addEventListener("input", changed, true);
    document.addEventListener("reset", reset, true);
    window.addEventListener("beforeunload", warn);
    prune.observe(document.body, { childList: true, subtree: true });
    return () => {
      prune.disconnect();
      document.removeEventListener("input", changed, true);
      document.removeEventListener("reset", reset, true);
      window.removeEventListener("beforeunload", warn);
    };
  }, []);
  const [profileOpen, setProfileOpen] = useState(false);
  const { profile, branch, setBranch, can, canGlobal, logout } = useAuth();
  const canReviewTransfers = useTransferReviewAccess();
  const realtime = useNotificationRealtime(branch);
  const [ownerScope, setOwnerScope] = useState(0);
  useStickyHeaders();
  const [titleTarget, setTitleTarget] = useState<HTMLDivElement | null>(null);
  const management = ["USER_VIEW", "MASTER_DATA_MANAGE", "ROLE_MANAGE"].some(
    canGlobal,
  );
  const ownerOnly =
    profile.roles.length > 0 && profile.roles.every((r) => r.code === "OWNER");
  const currentBranch = profile.branches.find(b => b.branchId === (ownerOnly ? ownerScope : branch));
  const branchLabel = ownerOnly && !ownerScope ? "Tất cả chi nhánh"
    : profile.roles.some(role => role.code === "SYS_ADMIN") ? null
    : currentBranch && [currentBranch.name, currentBranch.code].filter(Boolean).join(" · ");
  const branchRoles = profile.roles.filter(
    (r) => r.branchId === null || r.branchId === branch,
  );
  const receptionOnly =
    branchRoles.length > 0 && branchRoles.every((r) => r.code === "RECEPTION");
  // A presentation profile, never a substitute for permission guards.
  const operationsManager =
    branchRoles.length > 0 &&
    branchRoles.every((r) => r.code === "OPERATION_MANAGER");
  const housekeepingStaff =
    branchRoles.length > 0 && branchRoles.every((r) => r.code === "HK_STAFF");
  const personalMaterials = branchRoles.some(r => r.code === "HK_STAFF") &&
    !branchRoles.some(r => r.code === "OPERATION_MANAGER") && can("MR_VIEW");
  const housekeepingSupervisor =
    branchRoles.length > 0 &&
    branchRoles.every((r) => r.code === "HOUSEKEEPING_SUPERVISOR");
  const maintenanceSupervisor =
    branchRoles.length > 0 &&
    branchRoles.every((r) => r.code === "MAINTENANCE_SUPERVISOR");
  const teamMaintenance = maintenanceSupervisor && can("MAINTENANCE_VIEW", false) && can("INCIDENT_VIEW", false);
  const maintenanceStaff =
    branchRoles.length > 0 &&
    branchRoles.every((r) => r.code === "MAINTENANCE_STAFF");
  const storekeeper =
    branchRoles.length > 0 &&
    branchRoles.every((r) => r.code === "STOREKEEPER");
  const [page, setPage] = useState(location.hash.slice(1).split("?")[0]),
    [route, setRoute] = useState(location.hash),
    [open, setOpen] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [error, setError] = useState("");
  const nav = (
    ownerOnly
      ? [
          {
            id: "dashboard",
            name: "Tổng quan hệ thống",
            icon: LayoutDashboard,
            show: canGlobal("DASHBOARD_VIEW"),
          },
          {
            id: "branches",
            name: "Chi nhánh",
            icon: Building2,
            show: canGlobal("DASHBOARD_VIEW"),
          },
          {
            id: "rooms",
            name: "Tình trạng phòng",
            icon: BedDouble,
            show: canGlobal("ROOM_VIEW"),
          },
          {
            id: "work",
            name: "Công việc & Vận hành",
            icon: ClipboardList,
            show: [
              "CLEANING_VIEW",
              "INSPECTION_VIEW",
              "TASK_VIEW",
              "IR_VIEW",
            ].some(canGlobal),
          },
          {
            id: "technical",
            name: "Sự cố & Bảo trì",
            icon: TriangleAlert,
            show: canGlobal("INCIDENT_VIEW") || canGlobal("MAINTENANCE_VIEW"),
          },
          {
            id: "resources",
            name: "Tài sản & Kho",
            icon: PackageSearch,
            show: ["ASSET_VIEW", "INVENTORY_VIEW", "MR_VIEW"].some(canGlobal),
          },
          {
            id: "reports",
            name: "Báo cáo & Phân tích",
            icon: ChartNoAxesCombined,
            show: canGlobal("REPORT_VIEW"),
          },
          {
            id: "audit",
            name: "Nhật ký hoạt động",
            icon: History,
            show: canGlobal("AUDIT_VIEW"),
          },
        ]
      : maintenanceStaff
        ? [
            {
              id: "dashboard",
              name: "Tổng quan cá nhân",
              icon: LayoutDashboard,
              show: true,
            },
            {
              id: "work",
              name: "Công việc sửa chữa",
              icon: Wrench,
              show: can("MAINTENANCE_VIEW"),
            },
            {
              id: "history",
              name: "Lịch sử sửa chữa",
              icon: History,
              show: can("MAINTENANCE_VIEW"),
            },
            {
              id: "requests",
              name: "Yêu cầu nội bộ",
              icon: Inbox,
              show: can("IR_VIEW"),
            },
            {
              id: "workday",
              name: "Lịch làm việc",
              icon: CalendarDays,
              show: can("ATTENDANCE_RECORD"),
            },
          ]
        : maintenanceSupervisor
          ? [
              {
                id: "dashboard",
                name: "Tổng quan bảo trì",
                icon: LayoutDashboard,
                show: can("DASHBOARD_VIEW") && can("MAINTENANCE_VIEW"),
              },
              {
                id: "work",
                name: "Công việc bảo trì",
                icon: Wrench,
                show: can("MAINTENANCE_VIEW"),
              },
              {
                id: "history",
                name: "Lịch sử sửa chữa",
                icon: History,
                show: can("MAINTENANCE_VIEW"),
              },
              {
                id: "workday",
                name: "Lịch làm việc",
                icon: CalendarDays,
                show: can("ATTENDANCE_RECORD"),
              },
            ]
          : storekeeper
            ? [
                {
                  id: "dashboard",
                  name: "Tổng quan kho",
                  icon: LayoutDashboard,
                  show: can("INVENTORY_VIEW", false),
                },
                {
                  id: "stock",
                  name: "Tồn kho",
                  icon: PackageSearch,
                  show: can("INVENTORY_VIEW", false),
                },
                {
                  id: "transactions",
                  name: "Nhập / Xuất / Chuyển kho",
                  icon: ArrowLeftRight,
                  show: can("INVENTORY_VIEW", false),
                },
                {
                  id: "stocktaking",
                  name: "Kiểm kê & Điều chỉnh",
                  icon: ClipboardCheck,
                  show: can("INVENTORY_VIEW", false),
                },
                {
                  id: "replenishment",
                  name: "Bổ sung vật tư",
                  icon: Truck,
                  show: false,
                },
                {
                  id: "history",
                  name: "Lịch sử & Chứng từ",
                  icon: History,
                  show: false,
                },
              ]
            : housekeepingSupervisor
              ? [
                  {
                    id: "dashboard",
                    name: "Tổng quan buồng phòng",
                    icon: LayoutDashboard,
                    show: can("DASHBOARD_VIEW", false),
                  },
                  {
                    id: "rooms",
                    name: "Tình trạng phòng",
                    icon: BedDouble,
                    show: false,
                  },
                  {
                    id: "work",
                    name: "Công việc",
                    icon: ClipboardList,
                    show: can("CLEANING_VIEW") || can("INSPECTION_VIEW"),
                  },
                  {
                    id: "workday",
                    name: "Lịch làm việc",
                    icon: CalendarDays,
                    show: can("ATTENDANCE_RECORD"),
                  },
                  {
                    id: "staff",
                    name: "Lịch sử vệ sinh",
                    icon: History,
                    show: false,
                  },
                  {
                    id: "incidents",
                    name: "Sự cố & Thông báo",
                    icon: Bell,
                    show: false,
                  },
                ]
              : housekeepingStaff
                ? [
                    {
                      id: "dashboard",
                      name: "Tổng quan cá nhân",
                      icon: LayoutDashboard,
                      show: [
                        "CLEANING_VIEW",
                        "TASK_VIEW",
                        "ATTENDANCE_RECORD",
                      ].some((p) => can(p)),
                    },
                    {
                      id: "cleaning",
                      name: "Công việc dọn phòng",
                      icon: ClipboardList,
                      show: can("CLEANING_VIEW"),
                    },
                    {
                      id: "work",
                      name: "Công việc khác",
                      icon: ListTodo,
                      show: false,
                    },
                    {
                      id: "requests",
                      name: "Yêu cầu nội bộ",
                      icon: Package,
                      show: can("IR_VIEW"),
                    },
                    {
                      id: "workday",
                      name: "Lịch làm việc",
                      icon: CalendarDays,
                      show: can("ATTENDANCE_RECORD"),
                    },
                    {
                      id: "incidents",
                      name: "Thông báo",
                      icon: Bell,
                      show: false,
                    },
                  ]
                : operationsManager
                  ? [
                      {
                        id: "dashboard",
                        name: "Tổng quan vận hành",
                        icon: LayoutDashboard,
                        show: can("DASHBOARD_VIEW", false),
                      },
                      {
                        id: "rooms",
                        name: "Tình trạng phòng",
                        icon: BedDouble,
                        show: can("ROOM_VIEW", false),
                      },
                      {
                        id: "workday",
                        name: "Lịch làm việc",
                        icon: CalendarDays,
                        show: can("SHIFT_MANAGE", false),
                      },
                      {
                        id: "work",
                        name: "Nhân sự",
                        icon: Users,
                        show: can("SHIFT_MANAGE", false),
                      },
                      {
                        id: "housekeeping",
                        name: "Buồng phòng & Bảo trì",
                        icon: ListChecks,
                        show: [
                          "CLEANING_VIEW",
                          "INSPECTION_VIEW",
                          "MAINTENANCE_VIEW",
                          "INCIDENT_VIEW",
                        ].some((p) => can(p, false)),
                      },
                      {
                        id: "requests",
                        name: "Yêu cầu nội bộ",
                        icon: Inbox,
                        show: can("IR_VIEW", false) || canReviewTransfers,
                      },
                      {
                        id: "assets",
                        name: "Tài sản",
                        icon: Boxes,
                        show: can("ASSET_VIEW", false),
                      },
                      {
                        id: "stock",
                        name: "Kho & Vật tư",
                        icon: Package,
                        show: can("INVENTORY_VIEW", false),
                      },
                      {
                        id: "documents",
                        name: "Lịch sử yêu cầu vật tư",
                        icon: ClipboardList,
                        show:
                          can("MR_VIEW", false) || can("INVENTORY_VIEW", false),
                      },
                      {
                        id: "reports",
                        name: "Báo cáo & Nhật ký",
                        icon: ChartNoAxesCombined,
                        show:
                          can("REPORT_VIEW", false) || can("AUDIT_VIEW", false),
                      },
                    ]
                  : [
                      {
                        id: "dashboard",
                        name: "Tổng quan",
                        icon: LayoutDashboard,
                        show: !receptionOnly || can("ATTENDANCE_RECORD"),
                      },
                      {
                        id: "rooms",
                        name: "Phòng",
                        icon: BedDouble,
                        show: can("ROOM_VIEW"),
                      },
                      {
                        id: receptionOnly ? "requests" : "work",
                        name: receptionOnly ? "Yêu cầu nội bộ" : "Công việc & yêu cầu",
                        icon: ClipboardList,
                        show: receptionOnly
                          ? can("IR_VIEW")
                          : kinds.some((k) => can(k[2])),
                      },
                      {
                        id: "workday",
                        name: "Lịch làm việc",
                        icon: CalendarDays,
                        show: can("SHIFT_MANAGE") || can("ATTENDANCE_RECORD"),
                      },
                      {
                        id: "documents",
                        name: "Vật tư & chứng từ",
                        icon: Package,
                        show: [
                          "INVENTORY_VIEW",
                          "MR_VIEW",
                          "REPLENISHMENT_VIEW",
                        ].some((x) => can(x)),
                      },
                      {
                        id: "assets",
                        name: "Tài sản",
                        icon: Boxes,
                        show: can("ASSET_VIEW"),
                      },
                      {
                        id: "stock",
                        name: "Tồn kho",
                        icon: Package,
                        show: can("INVENTORY_VIEW", false),
                      },
                      {
                        id: "catalog",
                        name: "Cấu trúc khách sạn",
                        icon: Building2,
                        show: can("MASTER_DATA_MANAGE", false),
                      },
                      {
                        id: "settings",
                        name: "Cấu hình hệ thống",
                        icon: Settings,
                        show: ["MASTER_DATA_MANAGE", "ROLE_MANAGE"].some((p) =>
                          can(p, false),
                        ),
                      },
                      {
                        id: "supplies",
                        name: "Danh mục vật tư & tài sản",
                        icon: Boxes,
                        show: ["ITEM_MASTER_MANAGE", "ASSET_MANAGE"].some((p) =>
                          can(p, false),
                        ),
                      },
                      {
                        id: "configuration",
                        name: "Cấu hình",
                        icon: ListChecks,
                        show: ["CHECKLIST_MANAGE", "PM_MANAGE"].some((p) =>
                          can(p, false),
                        ),
                      },
                      {
                        id: "reports",
                        name: "Báo cáo",
                        icon: ChartNoAxesCombined,
                        show: can("REPORT_VIEW"),
                      },
                      {
                        id: "users",
                        name: "Nhân sự & truy cập",
                        icon: Users,
                        show: can("USER_VIEW"),
                      },
                    ]
  ).filter(
    (n) =>
      n.show &&
      (n.id !== "workday" || can("SHIFT_MANAGE", false)) &&
      (n.id !== "configuration" || !maintenanceSupervisor),
  );
  if (personalMaterials) nav.push(
    { id: "my-materials", name: "Vật tư của tôi", icon: Package, show: true },
    { id: "request-history", name: "Lịch sử yêu cầu", icon: History, show: true },
  );
  if (
    !maintenanceSupervisor &&
    can("CHECKLIST_MANAGE", false) &&
    !nav.some((n) => n.id === "configuration")
  )
    nav.push({
      id: "configuration",
      name: "Cấu hình danh mục kiểm tra",
      icon: ListChecks,
      show: true,
    });
  if (
    operationsManager &&
    !nav.some((n) => n.id === "configuration") &&
    ["SHIFT_MANAGE", "ROOM_SUPPLY_CONFIG", "IR_VIEW"].some((p) => can(p, false))
  )
    nav.push({
      id: "configuration",
      name: "Cấu hình",
      icon: Settings,
      show: true,
    });
  if (!operationsManager && can("ROOM_SUPPLY_CONFIG", false))
    nav.push({
      id: "supply-config",
      name: "Cấu hình vật tư",
      icon: Settings,
      show: true,
    });
  if (
    (canReviewTransfers && !nav.some(item => item.id === "requests")) ||
    (storekeeper && (can("IR_VIEW") || can("MR_VIEW", false)))
  )
    nav.push({
      id: "requests",
      name: "Yêu cầu nội bộ",
      icon: Inbox,
      show: true,
    });
  if (
    !housekeepingStaff &&
    !maintenanceSupervisor &&
    !storekeeper &&
    (can("INCIDENT_VIEW", false) ||
      (receptionOnly && can("IR_CREATE")) ||
      (storekeeper && can("MR_FULFILL", false)))
  )
    nav.push({
      id: "room-issues",
      name: "Sự cố phòng",
      icon: TriangleAlert,
      show: true,
    });
  const preferred =
    receptionOnly && can("ROOM_VIEW") ? "rooms" : nav[0]?.id || "dashboard";
  const params = new URLSearchParams(route.split("?")[1]);
  const kind = params.get("kind");
  let requestedPage = page;
  if (
    page === "templates" &&
    (can("CHECKLIST_MANAGE", false) || can("PM_MANAGE", false))
  )
    requestedPage = "configuration";
  if (operationsManager && page === "documents" && kind === "ADJUSTMENT")
    requestedPage = "stocktaking";
  if (maintenanceSupervisor && ["room-issues", "in-progress"].includes(page))
    requestedPage = "work";
  // These roles work from their issue lists; links to one specific request still open it.
  const plainRequests = page === "requests" && ![...params.keys()].length;
  if (maintenanceSupervisor && plainRequests) requestedPage = "work";
  if (housekeepingSupervisor && (plainRequests || (page === "work" && kind === "INCIDENT")))
    requestedPage = "room-issues";
  if ((maintenanceStaff || maintenanceSupervisor) && page === "assets") requestedPage = "work";
  if (
    operationsManager &&
    ["supply-config", "internal-settings"].includes(page)
  )
    requestedPage = "configuration";
  if (receptionOnly && page === "work" && can("IR_VIEW"))
    requestedPage = "requests";
  if (
    housekeepingSupervisor &&
    ["cleaning", "inspection", "rework"].includes(page)
  )
    requestedPage = "work";
  if (ownerOnly && ["assets", "stock", "documents"].includes(page))
    requestedPage = "resources";
  if (
    ownerOnly &&
    page === "work" &&
    ["INCIDENT", "MAINTENANCE"].includes(kind || "")
  )
    requestedPage = "technical";
  if (storekeeper && page === "documents" && params.get("transfer") !== "1")
    requestedPage = documentRoute(params.get("kind") || "RECEIPT");
  if (
    housekeepingStaff &&
    page === "work" &&
    ["CLEANING", "REWORK"].includes(kind || "")
  )
    requestedPage = "cleaning";
  if (page === "work" && kind === "INTERNAL_REQUEST" && can("IR_VIEW"))
    requestedPage = "requests";
  if (
    operationsManager &&
    (page === "technical" ||
      (page === "work" &&
        [
          "CLEANING",
          "REWORK",
          "INSPECTION",
          "INCIDENT",
          "MAINTENANCE",
        ].includes(kind || "")))
  )
    requestedPage = "housekeeping";
  const materialRequestAccess = can("MR_VIEW") || housekeepingSupervisor && can("CLEANING_ASSIGN");
  const extraPages: Record<string, boolean> = {
    configuration:
      !maintenanceSupervisor &&
      (can("CHECKLIST_MANAGE", false) ||
        can("PM_MANAGE", false) ||
        (operationsManager &&
          ["SHIFT_MANAGE", "ROOM_SUPPLY_CONFIG", "IR_VIEW"].some((p) =>
            can(p, false),
          ))),
    "room-issues":
      can("INCIDENT_VIEW") ||
      can("IR_CREATE") ||
      (storekeeper && can("MR_FULFILL", false)),
    "supply-config": can("ROOM_SUPPLY_CONFIG", false),
    "internal-settings": operationsManager && can("IR_VIEW", false),
    notifications: true,
    documents: can("MR_VIEW") || can("INVENTORY_VIEW", false),
    audit: can("AUDIT_VIEW", false),
    stocktaking:
      operationsManager &&
      can("INVENTORY_VIEW", false) &&
      can("ROOM_SUPPLY_CONFIG", false),
    staff: operationsManager && can("SHIFT_MANAGE", false),
    workday: can("SHIFT_MANAGE", false),
    requests: can("IR_VIEW") || materialRequestAccess || canReviewTransfers,
    history: housekeepingStaff && can("CLEANING_VIEW"),
  };
  const legacyFulfillment =
    page === "fulfillment" ||
    (storekeeper &&
      page === "documents" &&
      params.get("kind") === "MATERIAL_REQUEST");
  const legacyPersonalMaterials = housekeepingStaff && personalMaterials && (
    page === "fulfillment" ||
    (page === "requests" && (params.get("tab") === "materials" || kind === "MATERIAL_REQUEST" || !can("IR_VIEW")))
  );
  let materialRedirect = "";
  if (legacyPersonalMaterials) {
    if (params.has("id") || params.has("status")) {
      requestedPage = "documents";
      params.delete("tab");
      params.delete("create");
      params.set("kind", "MATERIAL_REQUEST");
      materialRedirect = `#documents?${params}`;
    } else {
      requestedPage = "my-materials";
      materialRedirect = params.get("create") === "1" ? materialRequestCreateRoute : "#my-materials";
    }
  } else if (legacyFulfillment && materialRequestAccess) {
    requestedPage = "requests";
    params.set("tab", "materials");
    materialRedirect = `#requests?${params}`;
  }
  useEffect(() => {
    if (materialRedirect) location.replace(materialRedirect);
  }, [materialRedirect]);
  const active =
    nav.some((n) => n.id === requestedPage) || extraPages[requestedPage]
      ? requestedPage
      : preferred;
  useEffect(() => {
    const handler = () => {
      setPage(location.hash.slice(1).split("?")[0]);
      setRoute(location.hash);
    };
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);
  useEffect(() => {
    // A different route/branch must not inherit the previous page's scroll.
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    setOpen(false);
  }, [route, branch, ownerScope]);
  function navigate(id: string) {
    location.hash = id;
    setPage(id);
    setOpen(false);
    setError("");
  }
  return (
    <PageTitleTarget.Provider value={titleTarget}>
      <div className={`app-shell ${collapsed ? "collapsed" : ""}`}>
        <a
          className="skip-link"
          href="#main-content"
          onClick={(event) => {
            event.preventDefault();
            document.getElementById("main-content")?.focus();
          }}
        >
          Bỏ qua điều hướng
        </a>
        <aside id="app-navigation" className={open ? "sidebar open" : "sidebar"}>
          <a
            className="brand"
            href={`#${preferred}`}
            onClick={() => navigate(preferred)}
          >
            <img
              className="brand-logo"
              src="/duc-vuong-logo.jpg"
              alt="Đức Vượng"
            />
            <span className="brand-text">
              HotelOps<small>DUC VUONG HOTEL</small>
            </span>
          </a>
          {ownerOnly ? (
            <div className="branch-context">
              <label className="branch-current">
                <Building2 size={17} />
                <span>
                  Phạm vi giám sát
                  <select
                    aria-label="Chi nhánh giám sát"
                    value={ownerScope}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      setOwnerScope(id);
                      if (id) setBranch(id);
                    }}
                  >
                    <option value={0}>Tất cả chi nhánh</option>
                    {profile.branches.map((b) => (
                      <option key={b.branchId} value={b.branchId}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </span>
              </label>
            </div>
          ) : (
            <BranchContext />
          )}
          <nav aria-label="Điều hướng chính">
            {nav.map((n) => (
              <button
                key={n.id}
                title={n.name}
                aria-label={n.name}
                aria-current={
                  active === n.id ||
                  (operationsManager &&
                    ((active === "staff" && n.id === "work") ||
                      (active === "audit" && n.id === "reports")))
                    ? "page"
                    : undefined
                }
                onClick={() => navigate(n.id)}
              >
                <n.icon size={19} />
                <span>{n.name}</span>
              </button>
            ))}
          </nav>
          <button
            className="collapse-toggle"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Mở rộng điều hướng" : "Thu gọn điều hướng"}
          >
            <ChevronLeft size={18} />
            <span>Thu gọn</span>
          </button>
        </aside>
        {open && (
          <button
            className="nav-backdrop"
            aria-label="Đóng điều hướng"
            onClick={() => setOpen(false)}
          />
        )}
        <div className="workspace">
          <header className="topbar topbar-page">
            <button
              className="mobile-menu"
              aria-label="Mở điều hướng"
              aria-controls="app-navigation"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              <Menu size={21} />
            </button>
            <div className="topbar-heading">
              {branchLabel && (
                <div className="topbar-branch" aria-label={ownerOnly ? "Phạm vi giám sát hiện tại" : "Chi nhánh hiện tại"}>
                  <Building2 size={15} aria-hidden="true" />
                  <span>{branchLabel}</span>
                </div>
              )}
              <div ref={setTitleTarget} />
            </div>
            <div className="topbar-account">
              {branchRoles.some((role) => role.code === "HK_STAFF") && (
                <Suspense fallback={null}>
                  <ShiftClose key={`${profile.user.fields.userId}-${branch}`} />
                </Suspense>
              )}
              <button
                className="notification-bell"
                aria-label="Thông báo"
                onClick={() => navigate("notifications")}
              >
                <Bell size={20} />
                {realtime.count > 0 && (
                  <span aria-label={`${realtime.count} thông báo chưa đọc`}>
                    {realtime.count > 99 ? "99+" : realtime.count}
                  </span>
                )}
              </button>
              <button
                className="account account-profile-button"
                aria-label="Thông tin cá nhân"
                onClick={() => setProfileOpen(true)}
              >
                <strong>{profile.user.fields.fullName}</strong>
                <small>
                  {profile.roles
                    .filter((r) => r.branchId === null || r.branchId === branch)
                    .map((r) => r.name)
                    .join(" · ")}
                </small>
              </button>
              <button
                aria-label="Đăng xuất"
                title="Đăng xuất"
                onClick={() => logout().catch((e) => setError(message(e)))}
              >
                <LogOut size={19} />
              </button>
            </div>
          </header>
          <div id="shift-notices" />
          {realtime.popup}
          <main
            id="main-content"
            tabIndex={-1}
            key={`${branch}-${ownerOnly ? ownerScope : ""}-${active}-${location.hash.split("?")[1] || ""}`}
          >
            <ShiftCommandGuard page={active} />
            {error && <AlertPopup tone="error">{error}</AlertPopup>}
            {!branch &&
            !ownerOnly &&
            !(
              [
                "dashboard",
                "catalog",
                "settings",
                "users",
                "notifications",
              ].includes(active) && management
            ) ? (
              <div className="empty">
                Tài khoản chưa được gán chi nhánh. Liên hệ quản trị để cấp phạm
                vi truy cập.
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="empty" role="status">
                    Đang mở không gian làm việc…
                  </div>
                }
              >
                {operationsManager && ["reports", "audit"].includes(active) && (
                  <div className="tabs" aria-label="Nội dung">
                    {[
                      ["reports", "Báo cáo", "REPORT_VIEW"],
                      ["audit", "Nhật ký", "AUDIT_VIEW"],
                    ]
                      .filter(([, , permission]) => can(permission, false))
                      .map(([id, name]) => (
                        <a
                          className="button-link"
                          key={id}
                          href={"#" + id}
                          aria-current={active === id ? "page" : undefined}
                        >
                          {name}
                        </a>
                      ))}
                  </div>
                )}
                {active === "room-issues" ? (
                  housekeepingSupervisor && can("INCIDENT_VIEW", false) ? <HousekeepingIssues key={route} /> : <RoomIssues />
                ) : ownerOnly ? (
                  <OwnerWorkspace page={active} scope={ownerScope} />
                ) : active === "requests" ? (
                  <Requests />
                ) : active === "configuration" ? (
                  <OperationsConfiguration />
                ) : active === "internal-settings" ? (
                  <InternalSettings />
                ) : active === "supply-config" ? (
                  <SupplyConfiguration />
                ) : housekeepingSupervisor ? (
                  <HousekeepingWorkspace page={active} />
                ) : operationsManager &&
                  ["work", "staff", "housekeeping"].includes(active) ? (
                  <OperationsWorkspace page={active} />
                ) : maintenanceSupervisor && active === "dashboard" ? (
                  <MaintenanceOverview />
                ) : maintenanceSupervisor && active === "work" ? (
                  <MaintenanceWorkspace />
                ) : maintenanceStaff && active === "work" ? (
                  <Work
                    onlyKind="MAINTENANCE"
                    personal
                    technicalStaff
                    title="Công việc sửa chữa"
                  />
                ) : teamMaintenance && active === "history" ? (
                  <MaintenanceWorkspace historyPage />
                ) : (maintenanceStaff || maintenanceSupervisor) && active === "history" ? (
                  <Work
                    onlyKind="MAINTENANCE"
                    personal
                    technicalStaff
                    historyMine
                    initialStatus="CLOSED"
                    title="Lịch sử sửa chữa"
                  />
                ) : housekeepingStaff && active === "history" ? (
                  <CleaningPersonal historyPage />
                ) : active === "my-materials" && personalMaterials ? (
                  <><PageTitle><h1>Vật tư của tôi</h1></PageTitle><PersonalMaterials key={branch} /></>
                ) : active === "request-history" && personalMaterials ? (
                  <MaterialRequestHistory key={branch} />
                ) : active === "dashboard" && housekeepingStaff ? (
                  <HousekeepingPersonal />
                ) : active === "dashboard" && storekeeper ? (
                  <InventoryDashboard />
                ) : active === "dashboard" && receptionOnly ? (
                  <>
                    <PageTitle>
                      <h1>Tổng quan cá nhân</h1>
                    </PageTitle>
                    <AttendanceSummary />
                  </>
                ) : active === "dashboard" && management ? (
                  <Management />
                ) : active === "dashboard" && !can("DASHBOARD_VIEW", false) ? (
                  <PersonalOverview />
                ) : (storekeeper ||
                    (operationsManager && active === "stocktaking")) &&
                  [
                    "transactions",
                    "fulfillment",
                    "stocktaking",
                    "replenishment",
                    "history",
                  ].includes(active) ? (
                  <InventoryDocuments
                    group={
                      active as
                        | "transactions"
                        | "fulfillment"
                        | "stocktaking"
                        | "replenishment"
                        | "history"
                    }
                  />
                ) : active === "catalog" ? (
                  <HotelWorkspace />
                ) : active === "settings" ? (
                  <Catalog mode="settings" />
                ) : active === "supplies" ? (
                  <Catalog mode="supplies" inventoryMode={storekeeper} />
                ) : active === "stock" ? (
                  can("INVENTORY_VIEW", false) ? (
                    <Stock />
                  ) : (
                    <Documents materialOnly />
                  )
                ) : active === "rooms" ? (
                  <Rooms />
                ) : active === "workday" ? (
                  <Workday />
                ) : active === "cleaning" ? (
                  <CleaningPersonal />
                ) : active === "work" ? (
                  <Work
                    personal={housekeepingStaff}
                    onlyKind={
                      housekeepingStaff
                        ? "OPERATIONAL"
                        : receptionOnly
                          ? "INTERNAL_REQUEST"
                          : undefined
                    }
                  />
                ) : active === "incidents" ? (
                  <Insights mode="notifications" />
                ) : active === "documents" ? (
                  <Documents
                    materialOnly={housekeepingStaff}
                    historyTitle={operationsManager}
                  />
                ) : active === "assets" ? (
                  <Assets />
                ) : active === "users" ? (
                  <Admin />
                ) : (
                  <Insights
                    mode={
                      (active === "reports" && !can("REPORT_VIEW", false)
                        ? "audit"
                        : active) as
                        "dashboard" | "reports" | "notifications" | "audit"
                    }
                  />
                )}
              </Suspense>
            )}
          </main>
        </div>
      </div>
      {profileOpen && (
        <Suspense fallback={<p role="status">Đang tải hồ sơ…</p>}>
          <PersonalProfile close={() => setProfileOpen(false)} />
        </Suspense>
      )}
    </PageTitleTarget.Provider>
  );
}
export default function App() {
  useVietnameseValidation();
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const changed = () => setRoute(location.hash);
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  if (route.split("?")[0] === "#setup-password") return <SetupPassword />;
  return (
    <Auth>
      <Shell />
    </Auth>
  );
}
