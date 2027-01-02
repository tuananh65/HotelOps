import { ClipboardCheck, FilePlus2, Inbox, LockKeyhole } from "lucide-react";
import { matchesDocumentNumber, searchText } from "./inventory-search";
import RequestCatalog, { type RequestForm } from "./request-catalog";
import RoomAllocation from "./room-allocation";
import { Bf04Create, Bf04Command, Bf04DeliveryPlan } from "./bf04-replenishment";
import { usePagedRows } from "./use-paged-rows";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, message, timestamp, type Row } from "./api";
import { useAuth } from "./auth";
import { Badge, ConfirmationActions, Dialog, Empty, State, useQuery } from "./ui";
import { AlertPopup } from "./alert-popup";
import PageTitle, { PageTitleTarget } from "./page-title";
import Work, { OrdinaryRequestContent } from "./work";
import Documents from "./documents";
import InventoryDocuments from "./inventory-documents";
import RoomIssues from "./room-issues";
import ReusableInventory from "./reusable-inventory";
import ReplacementQueue, { ReplacementPanel } from "./asset-replacement";
import { useDomainRequests, useTransferReviewAccess } from "./use-domain-requests";
import { groupMaterialSubmissions, materialRequestRepresented } from "./material-request-inbox";
import { documentItemName, documentNumber } from "./inventory-document-model";
import MaterialRequestSummary, { MaterialStatuses, waitStart } from "./material-request-summary";
import { reportTitle } from "./incident-fields";
import "./requests.css";

const types: Record<string, string> = {
  MATERIAL_REQUEST: "Yêu cầu vật tư",
  TRANSFER_REQUEST: "Đề nghị điều chuyển",
  CONSUMABLE_REFILL_REQUEST: "Bổ sung vật tư giữa ca",
  WAREHOUSE_REPLENISHMENT_REQUEST: "Bổ sung hàng cho kho",
  GENERAL_INTERNAL_REQUEST: "Yêu cầu nội bộ",
  INCIDENT: "Sự cố phòng",
};
const actions: Record<string, string> = {
  claim: "Nhận xử lý",
  release: "Trả về hàng đợi",
  approve: "Xác nhận yêu cầu",
  reject: "Từ chối",
  issue: "Xác nhận cấp phát",
  receive: "Ghi nhận hàng thực nhận",
  "delivery-plan": "Cập nhật kế hoạch giao hàng",
};
const roles: Record<string, string> = {
  HOUSEKEEPING_SUPERVISOR: "Giám sát buồng phòng",
  STOREKEEPER: "Thủ kho",
  OPERATION_MANAGER: "Quản lý vận hành",
  HK_STAFF: "Nhân viên buồng phòng",
  MAINTENANCE_SUPERVISOR: "Trưởng đội bảo trì",
  RECEPTION: "Lễ tân",
};
const queues = [
  ["all", "Tất cả"],
  ["mine", "Đã gửi"],
  ["action", "Cần xử lý"],
  ["progress", "Đang xử lý"],
  ["completed", "Hoàn thành"],
  ["rejected", "Từ chối"],
];
const roomTypes: Record<string, string> = {
  ROOM_DURABLE_ITEM_MISSING: "Báo thiếu đồ dùng",
  ROOM_EQUIPMENT_DAMAGE: "Báo thiết bị hỏng",
  DURABLE_ITEM_REMEDIATION: "Bổ sung đồ dùng cho phòng",
  MAINTENANCE_REMEDIATION: "Khắc phục thiết bị",
  ROOM_REINSPECTION: "Kiểm tra lại phòng",
};
Object.assign(types, roomTypes);
Object.assign(types, {
  REUSABLE_WRITE_OFF: "Ghi giảm vật tư tái sử dụng",
  ASSET_REPLACEMENT: "Thay mới tài sản",
});
Object.assign(types, {
  MISSING_ASSET_PURCHASE: "Mua bổ sung tài sản bị thiếu",
});
const replenishmentStatuses: Record<string, string> = {
  PENDING_STOREKEEPER: "Chờ lập kế hoạch giao",
  PENDING_RECEIPT: "Chờ giao hàng",
  FULFILLED: "FULLY_RECEIVED",
};
const incidentStatuses: Record<string, string> = {
  COMPLETED: "ROOM_ISSUE_INSPECTION_PASSED",
  REJECTED: "ROOM_ISSUE_REJECTED",
  IN_PROGRESS: "ROOM_ISSUE_REPAIR_CREATED",
  REWORK_REQUIRED: "ROOM_ISSUE_INSPECTION_FAILED",
};
function repairStage(row: Row) {
  return ["ROOM_ISSUE_REPAIR_CREATED", "ROOM_ISSUE_REPAIR_REVIEW", "ROOM_ISSUE_REPAIR_APPROVED",
    "ROOM_ISSUE_HOUSEKEEPING_ASSIGNED", "ROOM_ISSUE_HOUSEKEEPING_REWORK", "ROOM_ISSUE_HOUSEKEEPING_DONE"].includes(row.roomIssueStage)
    ? row.roomIssueStage
    : undefined;
}
function RequestStatus({ row, member = false }: { row: Row; member?: boolean }) {
  let value = row.status;
  const stage = repairStage(row);
  if (stage) {
    value = stage;
  } else if (row.requestType === "WAREHOUSE_REPLENISHMENT_REQUEST") {
    value = replenishmentStatuses[value] ?? value;
  } else if (row.requestType === "ROOM_EQUIPMENT_DAMAGE" || row.requestType === "ROOM_DURABLE_ITEM_MISSING") {
    value = incidentStatuses[value] ?? value;
  }
  if (row.domain === "write-offs" && row.completed) value = "WRITTEN_OFF";
  return (
    <Badge
      className={member ? "" : "request-status"}
      value={value}
      text={stage ? undefined : row.statusLabel}
    />
  );
}
const completedRequestStatuses = ["FULFILLED", "COMPLETED", "CLOSED"];
function requestHandlerText(row: Row) {
  return [
    row.queueLabel || roles[row.queueRole],
    row.handlerName || (row.handlerUserId ? "Nhân viên " + row.handlerUserId : ""),
  ].filter(Boolean).join(" · ");
}
const queueDepartments: Record<string, string> = {
  HOUSEKEEPING_SUPERVISOR: "Buồng phòng",
  HK_STAFF: "Buồng phòng",
  STOREKEEPER: "Kho vật tư",
  MAINTENANCE_SUPERVISOR: "Kỹ thuật",
};
/** "Department - name"; only the department while nobody has taken the request. */
function requestHandlerCell(row: Row) {
  const department = row.queueLabel ||
    (row.queueRole === "OPERATION_MANAGER" ? roles.OPERATION_MANAGER : row.handlerDepartment) ||
    queueDepartments[row.queueRole] || roles[row.queueRole];
  return [department, row.handlerName].filter(Boolean).join(" - ") || "—";
}
function requestTone(status: string, completed = false) {
  if (status === "APPROVED") return completed ? "done" : "progress";
  if (
    [
      ...completedRequestStatuses,
      "REPLACEMENT_INSTALLED",
      "ROOM_ISSUE_INSPECTION_PASSED",
      "ROOM_ISSUE_REPAIR_APPROVED",
      "FULLY_ISSUED",
      "REMAINDER_CLOSED",
    ].includes(status)
  )
    return "done";
  if (
    [
      "REJECTED",
      "CANCELLED",
      "REPLACEMENT_REJECTED",
      "ROOM_ISSUE_ASSET_PURCHASE_REJECTED",
      "ROOM_ISSUE_REJECTED",
    ].includes(status)
  )
    return "closed";
  if (
    [
      "IN_PROGRESS",
      "ROOM_ISSUE_REPAIR_CREATED",
      "ACCEPTED",
      "REPLACEMENT_APPROVED",
      "ROOM_ISSUE_ASSET_PURCHASE_APPROVED",
      "ROOM_ISSUE_ASSET_DELIVERED",
      "PARTIALLY_ISSUED",
    ].includes(status)
  )
    return "progress";
  return "pending";
}
function requestError(error: unknown) {
  const labels: Record<string, string> = {
    SUPPLY_WHOLE_QUANTITY_REQUIRED:
      "Số lượng vật tư bổ sung phải là số nguyên.",
    APPROVED_LINES_MISMATCH:
      "Số lượng cấp phải khớp đầy đủ từng mặt hàng đã đề nghị. Tải lại yêu cầu trước khi xác nhận.",
    REQUEST_ALREADY_CLAIMED:
      "Yêu cầu đã được người khác tiếp nhận. Tải lại để xem người đang xử lý.",
    ACTIVE_SHIFT_REQUIRED:
      "Ca không còn hoạt động hợp lệ; không thể cấp thêm vật tư vào ca này.",
    STOCK_INSUFFICIENT: "Kho không đủ số lượng để cấp phát.",
    INVALID_REQUEST_QUANTITIES:
      "Chọn ít nhất một vật tư với số lượng lớn hơn 0.",
    IDEMPOTENCY_KEY_REUSED:
      "Nội dung lần gửi lại đã thay đổi. Đóng và mở lại biểu mẫu trước khi gửi.",
    REQUEST_READ_ONLY: "Bạn chỉ được xem yêu cầu này.",
    USE_REQUEST_WORKFLOW:
      "Mở yêu cầu trong hộp yêu cầu để xử lý đúng quy trình.",
  };
  return error instanceof ApiError && labels[error.code]
    ? labels[error.code]
    : message(error);
}

export default function Requests() {
  const { branch, can, profile } = useAuth();
  const manager = profile.roles.some(
    (r) =>
      r.code === "OPERATION_MANAGER" &&
      (r.branchId === branch || r.branchId === null),
  );
  const requestAccess = can("IR_VIEW");
  const branchRoles = profile.roles.filter(
    (r) => r.branchId === branch || r.branchId === null,
  );
  const storekeeper =
    branchRoles.length > 0 &&
    branchRoles.every((r) => r.code === "STOREKEEPER");
  const housekeeping = branchRoles.length > 0 && branchRoles.every((role) => role.code === "HK_STAFF");
  const inboxAccess = requestAccess || (!housekeeping && can("MR_VIEW"));
  const materialAccess = !housekeeping && (can("MR_VIEW") ||
    profile.roles.some(r => r.branchId === branch && r.code === "HOUSEKEEPING_SUPERVISOR") && can("CLEANING_ASSIGN"));
  const hasRole = (code: string) => branchRoles.some((role) => role.code === code);
  const owner = hasRole("OWNER");
  const canCreateOrdinary = requestAccess && can("IR_CREATE") && !owner && !manager;
  const canCreateMaterialRequest = (!hasRole("HK_STAFF") || manager) &&
    !storekeeper && !owner && can("MR_VIEW") && can("MR_CREATE");
  const canAllocate = profile.roles.some((role) => role.branchId === branch && (
    (role.code === "OPERATION_MANAGER" && can("MR_VIEW", false)) ||
    (role.code === "HOUSEKEEPING_SUPERVISOR" && can("CLEANING_ASSIGN", false))
  ));
  const materialStorekeeper = can("MR_VIEW") && hasRole("STOREKEEPER");
  const materialActions = {
    userId: profile.user.fields.userId,
    canCreate: can("MR_CREATE"),
    canApprove: materialStorekeeper && can("MR_APPROVE_L1", false),
    canFulfill: materialStorekeeper && can("MR_FULFILL", false) &&
      can("STOCK_ISSUE_POST", false) && can("INVENTORY_VIEW", false),
  };
  const canReviewMaterials = materialActions.canApprove || materialActions.canFulfill;
  const canReviewSupply = requestAccess && manager && can("REPLENISHMENT_APPROVE", false);
  const canReviewRooms = requestAccess && !manager && hasRole("HOUSEKEEPING_SUPERVISOR") && can("IR_PROCESS", false);
  const repairLead = requestAccess && !manager && hasRole("MAINTENANCE_SUPERVISOR");
  const canReviewRepairs = repairLead && can("MAINTENANCE_EXECUTE", false);
  const canConfirmRepair = repairLead && can("MAINTENANCE_REVIEW", false);
  const canReviewWriteOffs = profile.roles.some((role) => role.code === "OPERATION_MANAGER" && role.branchId === branch);
  const canReviewTransfers = useTransferReviewAccess();
  const canReview = canReviewTransfers || (!owner && (requestAccess || materialAccess) &&
    (canReviewMaterials || canReviewSupply || canReviewRooms || canReviewRepairs || canConfirmRepair || canReviewWriteOffs));
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const defaultQueue = profile.roles.some(
    (r) =>
      r.code === "MAINTENANCE_SUPERVISOR" &&
      (r.branchId === branch || r.branchId === null),
  )
    ? "action"
    : "all";
  // The storekeeper starts from the material list; links to one request still open the inbox.
  const materialsFirst = storekeeper && materialAccess;
  const [tab, setTab] = useState(
      params.get("tab") ||
        (location.hash.startsWith("#fulfillment") || !inboxAccess ||
          (materialsFirst && !params.has("id") && !params.has("domain"))
          ? "materials"
          : "inbox"),
    ),
    [selectedQueue, setQueue] = useState(defaultQueue),
    [search, setSearch] = useState(""),
    [filters, setFilters] = useState(false),
    [page, setPage] = useState(1),
    [revision, bump] = useState(0);
  const reviewing = canReview && (tab === "review" || (!inboxAccess && !materialAccess));
  const queue = reviewing ? "action" : selectedQueue;
  const [id, setId] = useState(
      !["replacement", "missing-assets"].includes(params.get("domain") || "") &&
        (params.get("tab") || "inbox") === "inbox" &&
        !location.hash.startsWith("#fulfillment")
        ? Number(params.get("id")) || 0
        : 0,
    ),
    [create, setCreate] = useState(params.get("create") || ""),
    [command, setCommand] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);
  const [sort, setSort] = useState("latest");
  const [materialStatus, setMaterialStatus] = useState("");
  const [requestType, setRequestType] = useState("");
  useEffect(() => {
    const refresh = () => bump((n) => n + 1);
    const timer = window.setInterval(() => {
      if (!pending && document.visibilityState === "visible") refresh();
    }, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener("compact:materials-changed", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("compact:materials-changed", refresh);
    };
  }, [pending]);
  // Filter the keeper's combined inbox once, before grouping and pagination.
  const querySearch = storekeeper ? "" : search;
  const keeperTerm = storekeeper ? searchText(search) : "";
  const list = usePagedRows(
    requestAccess
      ? `requests?branchId=${branch}&queue=${queue}&search=${encodeURIComponent(querySearch)}`
      : null,
    revision,
  );
  // Workflow ownership still applies when the current queue/search hides its row.
  const needsWorkflowIndex =
    !housekeeping && requestAccess && can("MR_VIEW") && (queue !== "all" || !!querySearch.trim());
  const workflowIndex = usePagedRows(
    needsWorkflowIndex ? `requests?branchId=${branch}&queue=all` : null,
    revision,
  );
  const representedRequests = needsWorkflowIndex
    ? workflowIndex.data || []
    : list.data || [];
  const domains = useDomainRequests(revision, queue, querySearch, reviewing && canReviewTransfers, materialActions);
  const [replacement, setReplacement] = useState<number | null>(
    params.get("domain") === "replacement"
      ? Number(params.get("id")) || null
      : null,
  );
  const [missingAsset, setMissingAsset] = useState<number | null>(
    params.get("domain") === "missing-assets"
      ? Number(params.get("id")) || null
      : null,
  );
  const previousBranch = useRef(branch);
  useEffect(() => {
    if (previousBranch.current === branch) return;
    previousBranch.current = branch;
    setId(0);
    setReplacement(null);
    setMissingAsset(null);
    setCommand("");
    setCreate("");
    setError("");
    setPage(1);
  }, [branch]);
  const inbox = {
    loading: list.loading || domains.loading || workflowIndex.loading,
    error: list.error || domains.error || workflowIndex.error,
  };
  // The action queue also contains draft corrections and fulfilment tasks.
  function needsReview(row: Row) {
    if (row.domain === "transfers") return canReviewTransfers && row.actionable;
    if (row.domain === "materials") {
      return row.actionable &&
        (row.status === "PENDING_APPROVAL" ||
          ((row.initial || row.workRequest) && ["APPROVED", "PARTIALLY_ISSUED"].includes(row.status)));
    }
    if (row.domain === "write-offs") return canReviewWriteOffs && row.status === "PENDING" && row.actionable;
    if (row.domain === "replacement") return row.canDecide === true;
    if (row.domain === "missing-assets") return row.canDecide !== false && row.status === "ROOM_ISSUE_ASSET_PURCHASE_REQUESTED";
    if (row.roomIssueStage === "ROOM_ISSUE_REPAIR_REVIEW") return canConfirmRepair;
    if (!row.structured) return false;
    if (row.queueRole === "HOUSEKEEPING_SUPERVISOR") return canReviewRooms && row.status === "PENDING_SUPERVISOR";
    if (row.queueRole === "MAINTENANCE_SUPERVISOR") return canReviewRepairs && row.status === "PENDING_MAINTENANCE_SUPERVISOR";
    return canReviewSupply && row.queueRole === "OPERATION_MANAGER" && row.status === "PENDING_OPERATIONS_MANAGER";
  }
  const visibleType = (code: string) =>
    !housekeeping || (code !== "MATERIAL_REQUEST" && code !== "CONSUMABLE_REFILL_REQUEST");
  // Older refills can also appear as ordinary work, identified only by workId.
  const materialWorkIds = new Set((list.data || [])
    .filter(row => !visibleType(row.requestType))
    .map(row => row.workId));
  const isLinenCoordination = (row: Row) =>
    row.requestType === "GENERAL_INTERNAL_REQUEST" && !!domains.isLinenCoordination?.(row);
  const ordered = groupMaterialSubmissions([
    ...(list.data || []).filter((row) =>
      visibleType(row.requestType) && !isLinenCoordination(row),
    ),
    ...domains.data.filter(
      (row) =>
        row.domain !== "materials" ||
        (housekeeping
          ? row.createdBy === profile.user.fields.userId && row.status !== "DRAFT"
          : !materialRequestRepresented(row, representedRequests)),
    ),
  ]
    .filter((row) => !keeperTerm || searchText(row.title).includes(keeperTerm) ||
      searchText(row.reason).includes(keeperTerm) ||
      matchesDocumentNumber(keeperTerm, row.documentId ?? row.workId, row.number ?? row.workNo))
    .filter((row) => !reviewing || needsReview(row))
    .filter((row) => !requestType || row.requestType === requestType)
    .filter((row) => !materialStatus || (row.domain === "materials" && row.status === materialStatus))
    .sort((a, b) =>
      sort === "waiting" ? Number(b.status === "PENDING_APPROVAL") - Number(a.status === "PENDING_APPROVAL") ||
        waitStart(a) - waitStart(b)
      : sort === "status" ? a.status.localeCompare(b.status)
      : sort === "title"
        ? a.title.localeCompare(b.title, "vi")
        : (sort === "oldest" ? 1 : -1) *
          (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()),
    ));
  const pageCount = Math.max(1, Math.ceil(ordered.length / 25));
  const currentPage = Math.min(page, pageCount);
  const pageRows = ordered.slice((currentPage - 1) * 25, currentPage * 25);
  const allowed = useQuery(
    requestAccess && hasRole("STOREKEEPER") && can("REPLENISHMENT_CREATE", false)
      ? `requests/types?branchId=${branch}` : null,
    revision,
  );
  const canReplenish = Array.isArray(allowed.data) && allowed.data.some((type: Row) => type.code === "WAREHOUSE_REPLENISHMENT_REQUEST");
  const forms: RequestForm[] = [];
  if (canCreateOrdinary) forms.push({
    name: "Yêu cầu thông thường",
    description: "Đề nghị hỗ trợ hoặc phối hợp với người nhận tại chi nhánh.",
    open: () => navigate("ordinary", "&create=1"),
  });
  if (canCreateMaterialRequest) forms.push({
    name: types.MATERIAL_REQUEST,
    description: "Lập phiếu đề nghị kho cấp vật tư cho bộ phận.",
    open: () => navigate("materials", "&kind=MATERIAL_REQUEST&create=1"),
  });
  if (canAllocate) forms.push({
    name: "Cấp đồ dùng cho phòng",
    description: "Chọn các phòng cần bổ sung đồ dùng theo định mức.",
    open: () => setCreate("room-allocation"),
  });
  if (canReplenish) forms.push({
    name: types.WAREHOUSE_REPLENISHMENT_REQUEST,
    description: "Ghi nhu cầu nhập thêm hàng, kho nhận và nguồn cung cấp.",
    open: () => setCreate("WAREHOUSE_REPLENISHMENT_REQUEST"),
  });
  const groups = [
    ...(inboxAccess ? [["inbox", "Tất cả nhóm đơn"]] : []),
    ...(requestAccess ? [["ordinary", "Yêu cầu thông thường"]] : []),
    ...(materialAccess ? [["materials", "Yêu cầu vật tư"]] : []),
    ...(can("INCIDENT_VIEW") || can("IR_CREATE") ? [["rooms", "Sự cố phòng"]] : []),
    ...(domains.writeOffAccess ? [["write-offs", "Ghi giảm vật tư"]] : []),
    ...(domains.replacementAccess ? [["replacements", "Thay tài sản"]] : []),
  ];
  const group = groups.find(([key]) => key === tab)?.[0] || groups[0]?.[0];
  const catalog = tab === "create" && forms.length > 0;
  const shiftTabs = [forms.length > 0 && "Tạo đơn", canReview && "Duyệt đơn"]
    .filter(Boolean)
    .join(" và ");
  const viewing = !reviewing && !catalog;
  const showList = reviewing || (viewing && group === "inbox");
  const detail = useQuery(
    requestAccess && showList && id ? `requests/${id}` : null,
    revision,
  );
  const [operationKey, setKey] = useState(() => crypto.randomUUID());
  const hiddenRequest = detail.data?.request && isLinenCoordination(detail.data.request);
  const data = hiddenRequest ? undefined : detail.data;
  const requestMeta = data?.request && (
    requestHandlerText(data.request) ||
    (completedRequestStatuses.includes(data.request.status) ? "Đã kết thúc xử lý" : "")
  );
  const currentDecision = data?.history?.at(-1);
  const currentReason = data?.currentReason ?? (currentDecision?.newStatus === data?.request?.status ? currentDecision?.reason : null);
  useEffect(() => {
    if (command && !detail.loading && data && !data.replenishment && !data.actions.includes(command))
      setCommand("");
  }, [command, detail.loading, data]);
  const refillIssue =
    command === "issue" &&
    data?.request.requestType === "CONSUMABLE_REFILL_REQUEST";
  const insufficientRefill =
    refillIssue &&
    data.items.some(
      (item: Row) =>
        typeof item.currentStock === "number" &&
        item.currentStock < item.requestedQuantity,
    );
  const roomDomain = !!data && !!roomTypes[data.request.requestType];
  const roomRoot =
    roomDomain && data.parentRequestWorkId ? data.parentRequestWorkId : id;
  function openAction(value: string) {
    setCommand(value);
    setKey(crypto.randomUUID());
    setError("");
  }
  async function act(body: Row) {
    if (pending) return;
    if (insufficientRefill) {
      setError(
        "Kho không đủ toàn bộ vật tư đã đề nghị. Đóng hộp xác nhận và chọn Từ chối, ghi rõ vật tư thiếu.",
      );
      return;
    }
    setPending(true);
    setError("");
    try {
      await api(
        `requests/${id}/${command === "receive" ? "receive" : `actions/${command}`}`,
        { rowVersion: data.request.rowVersion, operationKey, ...body },
      );
      setCommand("");
      bump((n) => n + 1);
    } catch (e) {
      setError(requestError(e));
      bump((n) => n + 1);
    } finally {
      setPending(false);
    }
  }
  function navigate(next: string, extra = "") {
    setTab(next);
    setId(0);
    setCreate("");
    setCommand("");
    setError("");
    setSearch("");
    setFilters(false);
    setRequestType("");
    setMaterialStatus("");
    setSort("latest");
    setQueue(defaultQueue);
    setPage(1);
    location.hash = `requests?tab=${next}${extra}`;
  }
  function open(row: Row) {
    if (row.domain === "transfers") {
      location.hash = `documents?kind=TRANSFER_REQUEST&id=${row.documentId}&transfer=1`;
      return;
    }
    if (row.domain === "materials") {
      if (housekeeping) {
        location.hash = `documents?kind=MATERIAL_REQUEST&id=${row.documentId}`;
        return;
      }
      location.hash = `requests?tab=materials&kind=MATERIAL_REQUEST&id=${row.documentId}`;
      setId(0);
      setTab("materials");
      return;
    }
    if (row.domain === "missing-assets") {
      setMissingAsset(row.workId);
      return;
    }
    if (row.domain === "replacement") {
      setReplacement(row.workId);
      return;
    }
    if (row.domain === "write-offs") {
      navigate("write-offs", `&writeOffId=${row.workId}`);
      return;
    }
    if (row.structured) {
      setId(row.workId);
      return;
    }
    location.hash =
      row.requestType === "INCIDENT"
        ? `work?kind=INCIDENT&id=${row.workId}`
        : `requests?tab=ordinary&id=${row.workId}&legacy=1`;
  }
  const requestMembers = (r: Row) => r.members?.filter((member: Row) => member.requestKey !== r.requestKey).map((member: Row) => (
                            <div className="request-member" key={member.requestKey || `work:${member.workId}`}>
                              <div>
                                <button className="request-title" onClick={() => open(member)}>
                                  {member.domain === "materials" && member.requester && member.requester === r.requester
                                    ? documentNumber(member)
                                    : reportTitle(member.title)}
                                </button>
                                <small><RequestStatus row={member} member /></small>
                              </div>
                              <button type="button" title={reportTitle(member.title)} onClick={() => open(member)}>Chi tiết</button>
                            </div>
                          ));
  return (
    <div className={housekeeping ? "request-workspace housekeeping-requests" : "request-workspace"}>
      <PageTitle>
        <h1>Yêu cầu nội bộ</h1>
      </PageTitle>
      <div className="request-navigation">
        <nav className="request-tabs" aria-label="Yêu cầu nội bộ">
          {(inboxAccess || materialAccess) && (
            <button aria-pressed={viewing} onClick={() => navigate(inboxAccess && !materialsFirst ? "inbox" : "materials")}>
              <Inbox aria-hidden="true" /> Xem đơn
            </button>
          )}
          {forms.length > 0 && (
            <button aria-pressed={catalog} onClick={() => navigate("create")}>
              <FilePlus2 aria-hidden="true" /> Tạo đơn
            </button>
          )}
          {canReview && (
            <button aria-pressed={reviewing} onClick={() => navigate("review")}>
              <ClipboardCheck aria-hidden="true" /> Duyệt đơn
            </button>
          )}
        </nav>
        {shiftTabs && (
          <div className="request-shift-hint" role="note">
            <LockKeyhole size={16} aria-hidden="true" />
            <span><strong>{shiftTabs}</strong> chỉ mở trong ca làm việc tại chi nhánh này.</span>
          </div>
        )}
        {viewing && groups.length > 1 && (
          <select aria-label="Nhóm đơn" value={group} onChange={(e) => navigate(e.target.value)}>
            {groups.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        )}
      </div>
      <PageTitleTarget.Provider value={null}>
        {!!allowed.error && <State {...allowed} retry={() => bump(n => n + 1)}>{null}</State>}
        {catalog ? (
          <RequestCatalog forms={forms} />
        ) : !reviewing && group === "ordinary" ? (
          <Work
            onlyKind="INTERNAL_REQUEST"
            personal={!manager}
            requestSummaries={representedRequests}
            hideOrdinaryRequest={materialWorkIds.size
              ? row => materialWorkIds.has(row.workId) || !!domains.isLinenCoordination?.(row)
              : domains.isLinenCoordination}
          />
        ) : !reviewing && group === "materials" ? (
          storekeeper ? (
            <InventoryDocuments key={branch} group="fulfillment" refresh={revision} />
          ) : (
            <Documents materialOnly allowMaterialRequest={canCreateMaterialRequest} />
          )
        ) : !reviewing && group === "rooms" ? (
          <RoomIssues requestView />
        ) : !reviewing && group === "write-offs" ? (
          <ReusableInventory
            key={branch}
            branch={branch}
            initialTab="write-offs"
            selectedWriteOffId={Number(params.get("writeOffId")) || undefined}
          />
        ) : !reviewing && group === "replacements" ? (
          <ReplacementQueue key={branch} branch={branch} />
        ) : (
          <section className="panel request-panel">
            <div className="request-bar">
            {!reviewing && <nav className="request-queues" aria-label="Trạng thái xử lý">
              {queues.map(([key, name]) => (
                <button
                  key={key}
                  className={`request-queue request-queue-${key}`}
                  aria-pressed={queue === key}
                  onClick={() => {
                    setQueue(key);
                    setPage(1);
                  }}
                >
                  {name}
                </button>
              ))}
            </nav>}
            <div className="toolbar request-search">
                <input
                  type="search"
                  aria-label="Tìm yêu cầu"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Tìm yêu cầu…"
                />
              <button
                aria-expanded={filters}
                onClick={() => setFilters(!filters)}
              >
                Bộ lọc
              </button>
            </div>
            </div>
            {filters && (
              <div className="toolbar request-filters">
                {!domains.transferOnly && <label>
                  Loại yêu cầu
                  <select
                    value={requestType}
                    onChange={(e) => {
                      setRequestType(e.target.value);
                      setMaterialStatus("");
                      setSort("latest");
                      setPage(1);
                    }}
                  >
                    <option value="">Tất cả loại yêu cầu</option>
                    {Object.entries(types)
                      .filter(
                        ([code]) =>
                          visibleType(code) && (code !== "MATERIAL_REQUEST" || domains.materialAccess) &&
                          (code !== "TRANSFER_REQUEST" || (reviewing && canReviewTransfers)),
                      )
                      .map(([code, name]) => (
                        <option key={code} value={code}>
                          {name}
                        </option>
                      ))}
                  </select>
                </label>}
                {requestType === "MATERIAL_REQUEST" && (
                  <label>Trạng thái phiếu
                    <select value={materialStatus} onChange={e => { setMaterialStatus(e.target.value); setPage(1); }}>
                      <option value="">Tất cả trạng thái</option>
                      <MaterialStatuses />
                    </select>
                  </label>
                )}
                <label>
                  Sắp xếp
                  <select
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="latest">Mới nhất</option>
                    <option value="oldest">Cũ nhất</option>
                    <option value="title">Tên yêu cầu</option>
                    {requestType === "MATERIAL_REQUEST" && <>
                      <option value="waiting">Chờ duyệt lâu nhất</option>
                      <option value="status">Trạng thái</option>
                    </>}
                  </select>
                </label>
                <button
                  onClick={() => {
                    setSearch("");
                    setQueue(defaultQueue);
                    setSort("latest");
                    setRequestType("");
                    setMaterialStatus("");
                    setPage(1);
                  }}
                >
                  Đặt lại
                </button>
              </div>
            )}
            {error && <AlertPopup tone="error">{error}</AlertPopup>}
            <State {...inbox} retry={() => bump((n) => n + 1)}>
              {pageRows.length ? (
                <table className="request-table request-list">
                  <thead>
                    <tr>
                      {!housekeeping && <th className="request-col-content">Nội dung đơn</th>}
                      <th className="request-col-type">Đơn</th>
                      <th className="request-col-handler">Người / bộ phận xử lý</th>
                      <th>Ngày tạo</th>
                      <th>Cập nhật</th>
                      <th className="request-col-status">Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((r: Row) => (
                      <tr
                        className={`request-row request-row-${requestTone(repairStage(r) || r.status, r.completed)}`}
                        key={r.requestKey || `request:${r.workId}`}
                      >
                        {!housekeeping && <td data-label="Yêu cầu">
                          <button
                            className="request-title"
                            onClick={() => open(r)}
                          >
                            {reportTitle(r.title)}
                          </button>
                          {r.createdByName && r.domain !== "materials" && <small>{r.createdByName}</small>}
                          {r.domain === "transfers" && r.reason && <small>{r.reason}</small>}
                          {r.domain === "materials" && <MaterialRequestSummary row={r} titled={!!r.requester} />}
                          {requestMembers(r)}
                        </td>}
                        <td data-label="Đơn">
                          {types[r.requestType] || r.requestType}
                          {housekeeping && requestMembers(r)}
                        </td>
                        <td data-label="Xử lý">{requestHandlerCell(r)}</td>
                        <td data-label="Ngày tạo">{timestamp(r.createdAt)}</td>
                        <td data-label="Cập nhật">{timestamp(r.updatedAt)}</td>
                        <td data-label="Trạng thái">
                          <RequestStatus row={r} />
                          {r.decisionReason && <small>{r.decisionReason}</small>}
                        </td>
                        <td className="request-detail">
                          <button type="button" title={reportTitle(r.title)} onClick={() => open(r)}>Chi tiết</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Empty>{reviewing ? "Không có đơn chờ duyệt trong phạm vi đã chọn." : "Chưa có yêu cầu trong phạm vi đã chọn."}</Empty>
              )}
              <div className="toolbar request-pager">
                <span>
                  {ordered.length} yêu cầu · Trang {currentPage}/{pageCount}
                </span>
                <button
                  disabled={currentPage <= 1 || inbox.loading}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Trước
                </button>
                <button
                  disabled={currentPage >= pageCount || inbox.loading}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Tiếp
                </button>
              </div>
            </State>
          </section>
        )}
        {missingAsset && domains.replacementAccess && (
          <RoomIssues
            key={`${branch}:missing:${missingAsset}`}
            detailOnly
            requestView
            selectedId={missingAsset}
            onClose={() => setMissingAsset(null)}
            onChanged={() => bump((n) => n + 1)}
          />
        )}
        {replacement && domains.replacementAccess && (
          <Dialog
            title="Đề xuất thay tài sản"
            close={() => setReplacement(null)}
          >
            <ReplacementPanel
              key={`${branch}:${replacement}`}
              id={replacement}
              showHistory={false}
              onSaved={() => bump((n) => n + 1)}
            />
          </Dialog>
        )}
        {create === "room-allocation" && canAllocate && (
          <RoomAllocation branch={branch} close={() => { setCreate(""); bump(n => n + 1); }} />
        )}
        {create === "WAREHOUSE_REPLENISHMENT_REQUEST" && canReplenish && (
          <Bf04Create
            close={() => setCreate("")}
            saved={(workId) => {
              navigate("inbox", `&id=${workId}`);
              setId(workId);
              bump((n) => n + 1);
            }}
          />
        )}
        {!!id && showList && roomDomain && (
          <div className="request-room-workflow">
            <RoomIssues
              key={`${branch}:${roomRoot}`}
              detailOnly
              requestView
              selectedId={roomRoot}
              onClose={() => setId(0)}
              onChanged={() => bump((n) => n + 1)}
            />
          </div>
        )}
        {!!id && showList && !roomDomain && !hiddenRequest && (
          <Dialog
            title={reportTitle(data?.request?.title) || "Chi tiết yêu cầu"}
            className="request-dialog"
            close={() => !pending && setId(0)}
          >
            <State {...detail} retry={() => bump((n) => n + 1)}>
              {data && (
                <>
                  <div className="request-actions status-actions">
                    <RequestStatus row={data.request} />
                    {data.actions
                      .filter((a: string) => a !== "cancel")
                      .map((a: string) => (
                        <button
                          key={a}
                          className={
                            ["claim", "issue", "approve", "receive", "delivery-plan"].includes(a)
                              ? "primary"
                              : a === "reject"
                                ? "danger"
                                : undefined
                          }
                          disabled={pending || detail.loading}
                          onClick={() => openAction(a)}
                        >
                          {actions[a] || a}
                        </button>
                      ))}
                  </div>
                  <OrdinaryRequestContent description={data.description} requestType={data.request.requestType} />
                  {requestMeta && <p className="request-meta">{requestMeta}</p>}
                  {currentReason && currentReason !== data.description && (
                      <p>Ghi chú xử lý: {currentReason}</p>
                    )}
                  {data.parentRequestWorkId && (
                    <a href={`#requests?id=${data.parentRequestWorkId}`}>
                      Yêu cầu liên quan
                    </a>
                  )}
                  {!data.request.structured && (
                    <a
                      href={
                        data.request.requestType === "INCIDENT"
                          ? `#work?kind=INCIDENT&id=${id}`
                          : `#requests?tab=ordinary&id=${id}&legacy=1`
                      }
                    >
                      Mở chi tiết yêu cầu
                    </a>
                  )}
                  <div className="request-lines">
                    {data.items.map((r: Row) => (
                      <div className="panel" key={r.itemId}>
                        <strong>{documentItemName(r)}</strong>
                        <p>
                          {data.replenishment
                            ? `Yêu cầu: ${r.requestedQuantity} · Đã nhận: ${r.receivedQuantity} · Còn chờ: ${Math.max(0, r.requestedQuantity - r.receivedQuantity)}`
                            : data.request.requestType ===
                          "CONSUMABLE_REFILL_REQUEST"
                            ? `Đề nghị: ${r.requestedQuantity} · Đã cấp: ${r.receivedQuantity} · Chưa cấp: ${Math.max(0, r.requestedQuantity - r.receivedQuantity)}`
                            : `Đề nghị: ${r.requestedQuantity} · Đã nhận: ${r.receivedQuantity}`}
                        </p>
                        {r.currentStock != null && (
                          <p>Tồn kho hiện tại: {r.currentStock}</p>
                        )}
                      </div>
                    ))}
                  </div>
                  {data.request.requestType === "CONSUMABLE_REFILL_REQUEST" &&
                    data.request.status === "FULFILLED" &&
                    data.items.some(
                      (r: Row) => r.receivedQuantity < r.requestedQuantity,
                    ) && (
                      <p>
                        Yêu cầu này từng được cấp một phần theo quy
                        trình cũ. Số đã cấp được giữ nguyên; yêu cầu mới phải
                        được cấp đủ hoặc từ chối.
                      </p>
                    )}
                  {data.replenishment && <Bf04DeliveryPlan detail={data} />}
                </>
              )}
            </State>
          </Dialog>
        )}
        {command && data?.replenishment && <Bf04Command key={`${id}:${command}`} detail={data} command={command} close={() => setCommand("")} saved={() => { setCommand(""); bump(n => n + 1); }} />}
        {command && data && !data.replenishment && (
          <Dialog
            className="confirmation-popup"
            title={actions[command] || command}
            close={() => !pending && setCommand("")}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                act({
                  reason: f.get("reason") || null,
                  ...(command === "receive"
                    ? {
                        note: f.get("reason") || null,
                        supplierName: f.get("supplierName") || null,
                        items: data.items
                          .map((r: Row) => ({
                            itemId: r.itemId,
                            quantity: Number(f.get(`qty-${r.itemId}`)),
                          }))
                          .filter((r: Row) => r.quantity > 0),
                      }
                    : ["approve", "issue"].includes(command)
                      ? {
                          approvedItems: data.items.map((r: Row) => ({
                            itemId: r.itemId,
                            quantity: refillIssue
                              ? r.requestedQuantity
                              : Number(f.get(`qty-${r.itemId}`)),
                          })),
                        }
                      : {}),
                });
              }}
            >
              {command === "claim" && (
                <p>
                  Nhận trách nhiệm xử lý yêu cầu. Thao tác này chưa cấp vật tư
                  và không thay đổi tồn kho.
                </p>
              )}
              {command === "approve" && (
                <p>
                  Xác nhận số lượng cần xử lý. Thao tác này chưa làm tăng tồn
                  kho.
                </p>
              )}
              {command === "issue" && (
                <p>
                  Xác nhận cấp đủ tất cả vật tư đã đề nghị. Nếu thiếu bất kỳ mặt
                  hàng nào, đóng hộp xác nhận và chọn Từ chối. Kho và số dư nhân
                  viên chỉ thay đổi khi cấp đủ thành công.
                </p>
              )}
              {insufficientRefill && (
                <p role="alert">
                  Kho không đủ toàn bộ vật tư đã đề nghị. Không thể cấp một
                  phần; hãy từ chối và ghi rõ vật tư thiếu.
                </p>
              )}
              {command === "receive" && (
                <>
                  <p>
                    Chỉ nhập số lượng hàng đã nhận thực tế. Để 0 với mặt hàng
                    chưa nhận.
                  </p>
                  <label>
                    Nguồn giao hàng
                    <input name="supplierName" maxLength={200} />
                  </label>
                </>
              )}
              {["approve", "receive", "issue"].includes(command) &&
                data.items.map((r: Row) => {
                  if (refillIssue)
                    return (
                      <div className="request-line" key={r.itemId}>
                        <strong>{r.name}</strong>
                        <span>Số lượng cấp: {r.requestedQuantity}</span>
                        {typeof r.currentStock === "number" && (
                          <span>
                            Tồn kho: {r.currentStock}
                            {r.currentStock < r.requestedQuantity
                              ? " · Không đủ"
                              : ""}
                          </span>
                        )}
                      </div>
                    );
                  const max =
                    command === "receive"
                      ? (r.approvedQuantity ?? r.requestedQuantity) -
                        r.receivedQuantity
                      : command === "issue"
                        ? (r.approvedQuantity ?? r.requestedQuantity)
                        : r.requestedQuantity;
                  return (
                    <label className="request-line" key={r.itemId}>
                      {r.name}
                      <input
                        name={`qty-${r.itemId}`}
                        type="number"
                        min={command === "approve" ? 1 : 0}
                        max={max}
                        step={1}
                        required
                        defaultValue={
                          command === "receive"
                            ? 0
                            : command === "issue"
                              ? Math.floor(Math.min(max, r.currentStock ?? max))
                              : max
                        }
                      />
                    </label>
                  );
                })}
              <label>
                {command === "reject" ? "Lý do từ chối" : "Ghi chú"}
                <textarea
                  name="reason"
                  required={command === "reject"}
                  maxLength={2000}
                />
              </label>
              {error && <AlertPopup tone="error">{error}</AlertPopup>}
              <ConfirmationActions
                pending={pending}
                disabled={insufficientRefill}
                cancel={() => setCommand("")}
              />
            </form>
          </Dialog>
        )}
      </PageTitleTarget.Provider>
    </div>
  );
}
