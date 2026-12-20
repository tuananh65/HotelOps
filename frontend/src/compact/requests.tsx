import { Bf04Create, Bf04Command, Bf04History } from "./bf04-replenishment";
import { auditTime } from "./date-display";
import PersonalMaterials from "./personal-materials";
import PersonalMaterialRequest from "./personal-material-request";
import { usePagedRows } from "./use-paged-rows";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, message, timestamp, type Row } from "./api";
import { useAuth } from "./auth";
import { ConfirmationActions, Dialog, Empty, State, useQuery, itemName, personName } from "./ui";
import { AlertPopup } from "./alert-popup";
import PageTitle, { PageTitleTarget } from "./page-title";
import Work from "./work";
import Documents from "./documents";
import { openMaterialRequest } from "./shift-reminders";
import InventoryDocuments from "./inventory-documents";
import RoomIssues from "./room-issues";
import ReusableInventory from "./reusable-inventory";
import ReplacementQueue, { ReplacementPanel } from "./asset-replacement";
import { useDomainRequests } from "./use-domain-requests";
import { groupMaterialSubmissions, materialRequestRepresented } from "./material-request-inbox";
import MaterialRequestSummary, { MaterialStatuses, waitStart } from "./material-request-summary";
import "./requests.css";

const types: Record<string, string> = {
  MATERIAL_REQUEST: "Yêu cầu vật tư",
  CONSUMABLE_REFILL_REQUEST: "Bổ sung vật tư giữa ca",
  WAREHOUSE_REPLENISHMENT_REQUEST: "Bổ sung hàng cho kho",
  GENERAL_INTERNAL_REQUEST: "Yêu cầu nội bộ",
  INCIDENT: "Sự cố phòng",
};
const statuses: Record<string, string> = {
  PENDING_ACCEPTANCE: "Chờ nhận",
  ACCEPTED: "Đã nhận",
  SUBMITTED: "Đã gửi",
  DRAFT: "Bản nháp",
  ASSIGNED: "Đã giao",
  PENDING_SUPERVISOR: "Chờ giám sát xác nhận",
  PENDING_STOREKEEPER: "Chờ kho cấp phát",
  PENDING_OPERATIONS_MANAGER: "Chờ quản lý vận hành xác nhận",
  PENDING_RECEIPT: "Chờ nhận hàng thực tế",
  FULFILLED: "Đã cấp phát",
  COMPLETED: "Đã hoàn thành",
  REJECTED: "Đã từ chối",
  CANCELLED: "Đã hủy",
};
const actions: Record<string, string> = {
  claim: "Nhận xử lý",
  release: "Trả về hàng đợi",
  approve: "Xác nhận yêu cầu",
  reject: "Từ chối",
  issue: "Xác nhận cấp phát",
  cancel: "Hủy yêu cầu",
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
const queueHelp: Record<string, string> = {
  all: "Tất cả yêu cầu trong phạm vi bạn được phép xem.",
  mine: "Yêu cầu do bạn tạo, ở mọi trạng thái, bao gồm cả yêu cầu đã hoàn thành.",
  action: "Yêu cầu đang chờ bạn hoặc vai trò của bạn xử lý.",
  progress: "Yêu cầu chưa kết thúc và đang trong quy trình xử lý.",
  completed: "Yêu cầu đã hoàn tất xử lý, không phân biệt người tạo.",
  rejected: "Yêu cầu đã bị từ chối hoặc hủy.",
};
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
Object.assign(statuses, {
  ROOM_ISSUE_ASSET_PURCHASE_REQUESTED: "Chờ OM mua bổ sung",
  ROOM_ISSUE_ASSET_PURCHASE_APPROVED: "Đã duyệt mua bổ sung",
  ROOM_ISSUE_ASSET_PURCHASE_REJECTED: "OM từ chối mua bổ sung",
});
Object.assign(statuses, {
  ROOM_ISSUE_ASSET_DELIVERED: "Đã bổ sung — chờ kiểm tra",
  ROOM_ISSUE_ASSET_DELIVERY_REJECTED: "Cần bổ sung lại tài sản",
  ROOM_ISSUE_INSPECTION_PASSED: "Đã kiểm tra đạt",
  ROOM_ISSUE_REJECTED: "Báo cáo đã bị từ chối",
});
Object.assign(statuses, {
  APPROVED: "Đã duyệt · Chờ thủ kho xử lý",
  REPLACEMENT_CONFIRMED: "Chờ OM xử lý",
  REPLACEMENT_APPROVED: "Đã đồng ý thay mới",
  REPLACEMENT_REJECTED: "Đã từ chối",
  REPLACEMENT_INSTALLED: "Đã thay thực tế",
  REPLACEMENT_PROPOSED: "Chờ giám sát xác nhận",
});
Object.assign(statuses, {
  ACCEPTED: "Đã tiếp nhận",
  PENDING_MAINTENANCE_SUPERVISOR: "Chờ trưởng đội bảo trì",
  PENDING_REINSPECTION: "Chờ kiểm tra lại",
  REWORK_REQUIRED: "Cần khắc phục lại",
});
const textStatus = (value: string, type?: string) =>
  (type === "WAREHOUSE_REPLENISHMENT_REQUEST" ? ({ PENDING_STOREKEEPER: "Chờ lập kế hoạch giao", PENDING_RECEIPT: "Chờ giao hàng", FULFILLED: "Đã nhận đủ" } as Record<string, string>)[value] : null) ||
  statuses[value] ||
  (
    {
      OPEN: "Mới",
      IN_PROGRESS: "Đang xử lý",
      CLOSED: "Đã đóng",
      PENDING: "Chờ xử lý",
    } as Record<string, string>
  )[value] ||
  value;
function requestTone(status: string, completed = false) {
  if (status === "APPROVED") return completed ? "done" : "progress";
  if (
    [
      "FULFILLED",
      "COMPLETED",
      "CLOSED",
      "REPLACEMENT_INSTALLED",
      "ROOM_ISSUE_INSPECTION_PASSED",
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
  const inboxAccess = requestAccess || can("MR_VIEW");
  const materialAccess = can("MR_VIEW") || profile.roles.some(r => r.branchId === branch && r.code === "HOUSEKEEPING_SUPERVISOR") && can("CLEANING_ASSIGN");
  const branchRoles = profile.roles.filter(
    (r) => r.branchId === branch || r.branchId === null,
  );
  const storekeeper =
    branchRoles.length > 0 &&
    branchRoles.every((r) => r.code === "STOREKEEPER");
  const housekeeping = !manager && profile.roles.some((role) => role.branchId === branch && role.code === "HK_STAFF");
  const canCreateHousekeepingMaterials =
    housekeeping && can("MR_VIEW") && can("MR_CREATE", true) && can("IR_CREATE", true);
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const defaultQueue = profile.roles.some(
    (r) =>
      r.code === "MAINTENANCE_SUPERVISOR" &&
      (r.branchId === branch || r.branchId === null),
  )
    ? "action"
    : "all";
  const [tab, setTab] = useState(
      params.get("tab") ||
        (location.hash.startsWith("#fulfillment") || !inboxAccess
          ? "materials"
          : "inbox"),
    ),
    [queue, setQueue] = useState(defaultQueue),
    [search, setSearch] = useState(""),
    [filters, setFilters] = useState(false),
    [page, setPage] = useState(1),
    [revision, bump] = useState(0);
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
  const list = usePagedRows(
    requestAccess
      ? `requests?branchId=${branch}&queue=${queue}&search=${encodeURIComponent(search)}`
      : null,
    revision,
  );
  // Workflow ownership still applies when the current queue/search hides its row.
  const needsWorkflowIndex =
    requestAccess && can("MR_VIEW") && (queue !== "all" || !!search.trim());
  const workflowIndex = usePagedRows(
    needsWorkflowIndex ? `requests?branchId=${branch}&queue=all` : null,
    revision,
  );
  const representedRequests = needsWorkflowIndex
    ? workflowIndex.data || []
    : list.data || [];
  const domains = useDomainRequests(revision, queue, search);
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
  const ordered = groupMaterialSubmissions([
    ...(list.data || []),
    ...domains.data.filter(
      (row) =>
        row.domain !== "materials" ||
        !materialRequestRepresented(row, representedRequests),
    ),
  ]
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
  const pageRows = ordered.slice((page - 1) * 25, page * 25);
  const allowed = useQuery(
    requestAccess ? `requests/types?branchId=${branch}` : null,
    revision,
  );
  const detail = useQuery(
    requestAccess && tab === "inbox" && id ? `requests/${id}` : null,
    revision,
  );
  const [operationKey, setKey] = useState(() => crypto.randomUUID());
  const data = detail.data;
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
  function open(row: Row) {
    if (row.domain === "materials") {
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
      setTab("write-offs");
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
  return (
    <div className="request-workspace">
      <PageTitle>
        <h1>Yêu cầu nội bộ</h1>
        <p>Theo dõi người xử lý, cấp phát và kết quả trong cùng một nơi</p>
      </PageTitle>
      <nav className="request-tabs" aria-label="Nhóm yêu cầu">
        {[
          ...(inboxAccess ? [["inbox", "Hộp yêu cầu"]] : []),
          ...(requestAccess ? [["ordinary", "Yêu cầu thông thường"]] : []),
          ...(materialAccess ? [["materials", "Yêu cầu vật tư"]] : []),
          ...(can("INCIDENT_VIEW") || can("IR_CREATE")
            ? [["rooms", "Sự cố phòng"]]
            : []),
          ...(domains.writeOffAccess
            ? [["write-offs", "Ghi giảm vật tư"]]
            : []),
          ...(domains.replacementAccess
            ? [["replacements", "Thay tài sản"]]
            : []),
        ].map(([key, name]) => (
          <button
            key={key}
            aria-pressed={tab === key}
            onClick={() => {
              setTab(key);
              setId(0);
              setCreate("");
              location.hash = `requests?tab=${key}`;
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      <PageTitleTarget.Provider value={null}>
        {tab === "ordinary" && requestAccess ? (
          <>
            <p>Yêu cầu thông thường: hỗ trợ hoặc phối hợp công việc nội bộ theo loại và nơi nhận đã cấu hình. Việc tạo hoặc duyệt yêu cầu không xuất kho. Báo lỗi phòng và tài sản tại Sự cố phòng.</p>
            <Work onlyKind="INTERNAL_REQUEST" personal={!manager} />
          </>
        ) : tab === "materials" && materialAccess ? (
          <>
            <p className="request-context">
              Yêu cầu vật tư cá nhân và cấp đồ dùng cho phòng theo chứng từ.
              Khi thủ kho xác nhận duyệt, hệ thống xuất đủ vật tư và trừ tồn kho ngay.
            </p>
            {housekeeping && !Number(params.get("id")) ? <PersonalMaterials key={branch} /> : storekeeper ? (
              <InventoryDocuments key={branch} group="fulfillment" />
            ) : (
              <Documents materialOnly />
            )}
          </>
        ) : tab === "rooms" ? (
          <RoomIssues />
        ) : tab === "write-offs" && domains.writeOffAccess ? (
          <ReusableInventory
            key={branch}
            branch={branch}
            initialTab="write-offs"
          />
        ) : tab === "replacements" && domains.replacementAccess ? (
          <ReplacementQueue key={branch} branch={branch} />
        ) : (
          <>
            <div className="toolbar">
              <label>
                Tìm yêu cầu
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Tên yêu cầu…"
                />
              </label>
              <button
                aria-expanded={filters}
                onClick={() => setFilters(!filters)}
              >
                Bộ lọc
              </button>
              {(housekeeping
                ? canCreateHousekeepingMaterials
                : (allowed.data || []).length > 0) && (
                <button
                  className="primary"
                  onClick={() => {
                    if (canCreateHousekeepingMaterials) {
                      openMaterialRequest();
                      return;
                    }
                    setCreate(allowed.data[0].code);
                    setError("");
                  }}
                >
                  Tạo yêu cầu vật tư
                </button>
              )}
              {can("IR_CREATE") && !manager && (
                <button
                  onClick={() => {
                    location.hash = "requests?tab=ordinary&create=1";
                    setTab("ordinary");
                    setCreate("");
                  }}
                >
                  Tạo yêu cầu thông thường
                </button>
              )}
            </div>
            <nav className="request-queues" aria-label="Trạng thái xử lý">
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
            </nav>
            <p className="request-context" role="status">
              {queueHelp[queue]}
            </p>
            {filters && (
              <div className="toolbar">
                <label>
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
                          code !== "MATERIAL_REQUEST" || domains.materialAccess,
                      )
                      .map(([code, name]) => (
                        <option key={code} value={code}>
                          {name}
                        </option>
                      ))}
                  </select>
                </label>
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
                <table>
                  <thead>
                    <tr>
                      <th>Yêu cầu</th>
                      <th>Loại</th>
                      <th>Trạng thái</th>
                      <th>Người / bộ phận xử lý</th>
                      <th>Cập nhật</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((r: Row) => (
                      <tr
                        className={`request-row request-row-${requestTone(r.status, r.completed)}`}
                        key={r.requestKey || `request:${r.workId}`}
                      >
                        <td data-label="Yêu cầu">
                          <button
                            className="request-title"
                            onClick={() => open(r)}
                          >
                            {r.title}
                          </button>
                          {r.domain === "materials" && <MaterialRequestSummary row={r} />}
                          {r.members?.filter((member: Row) => member.requestKey !== r.requestKey).map((member: Row) => (
                            <div key={member.requestKey || `work:${member.workId}`}>
                              <button className="request-title" onClick={() => open(member)}>
                                {member.title}
                              </button>
                              <small>{member.statusLabel || textStatus(member.status, member.requestType)}</small>
                            </div>
                          ))}
                        </td>
                        <td data-label="Loại">
                          {types[r.requestType] || r.requestType}
                        </td>
                        <td data-label="Trạng thái">
                          <span
                            className={`badge request-status request-status-${requestTone(r.status, r.completed)}`}
                          >
                            {r.statusLabel || textStatus(r.status, r.requestType)}
                          </span>
                        </td>
                        <td data-label="Xử lý">
                          {r.queueLabel || roles[r.queueRole] || "—"}
                          {r.handlerUserId
                            ? ` · ${r.handlerName || "Nhân viên " + r.handlerUserId}`
                            : ""}
                        </td>
                        <td data-label="Cập nhật">{timestamp(r.updatedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Empty>Chưa có yêu cầu trong phạm vi đã chọn.</Empty>
              )}
              <div className="toolbar">
                <span>
                  {ordered.length} yêu cầu · Trang {page}/
                  {Math.max(1, Math.ceil(ordered.length / 25))}
                </span>
                <button
                  disabled={page <= 1 || inbox.loading}
                  onClick={() => setPage(page - 1)}
                >
                  Trước
                </button>
                <button
                  disabled={page * 25 >= ordered.length || inbox.loading}
                  onClick={() => setPage(page + 1)}
                >
                  Tiếp
                </button>
              </div>
            </State>
          </>
        )}
        {missingAsset && domains.replacementAccess && (
          <RoomIssues
            key={`${branch}:missing:${missingAsset}`}
            detailOnly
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
              onSaved={() => bump((n) => n + 1)}
            />
          </Dialog>
        )}
        {create === "CONSUMABLE_REFILL_REQUEST" && tab === "inbox" && requestAccess && (
          <PersonalMaterialRequest key={branch} initial={false} close={() => setCreate("")} saved={() => { setCreate(""); setTab("materials"); bump(n => n + 1); }} />
        )}
        {create && create !== "CONSUMABLE_REFILL_REQUEST" && tab === "inbox" && requestAccess && (
          <CreateRequest
            key={create}
            type={create}
            choices={allowed.data || []}
            change={setCreate}
            close={() => setCreate("")}
            saved={(workId) => {
              setCreate("");
              setId(workId);
              bump((n) => n + 1);
            }}
          />
        )}
        {!!id && tab === "inbox" && roomDomain && (
          <div className="request-room-workflow">
            <RoomIssues
              key={`${branch}:${roomRoot}`}
              detailOnly
              selectedId={roomRoot}
              onClose={() => setId(0)}
              onChanged={() => bump((n) => n + 1)}
            />
          </div>
        )}
        {!!id && tab === "inbox" && !roomDomain && (
          <Dialog
            title={data?.request?.title || "Chi tiết yêu cầu"}
            className="request-dialog"
            close={() => !pending && setId(0)}
          >
            <State {...detail} retry={() => bump((n) => n + 1)}>
              {data && (
                <>
                  <p>
                    <span
                      className={`badge request-status request-status-${requestTone(data.request.status)}`}
                    >
                      {textStatus(data.request.status, data.request.requestType)}
                    </span>
                  </p>
                  <p className="request-meta">
                    {roles[data.request.queueRole] || "Đã kết thúc xử lý"}
                    {data.request.handlerUserId
                      ? ` · ${data.request.handlerName || "Nhân viên " + data.request.handlerUserId}`
                      : ""}
                  </p>
                  {data.description && <p>{data.description}</p>}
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
                  {!data.replenishment && data.actions.some((a: string) =>
                    ["claim", "issue"].includes(a),
                  ) && (
                    <p className="request-context">
                      Nhận xử lý ghi nhận bạn là người phụ trách; chưa xuất kho
                      hoặc tăng vật tư đang giữ. Xác nhận cấp phát mới chuyển
                      vật tư từ kho cho nhân viên.
                    </p>
                  )}
                  <div className="request-actions">
                    {data.actions
                      .filter(
                        (a: string) =>
                          !roomDomain || ["claim", "release"].includes(a),
                      )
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
                  <div className="request-lines">
                    {data.items.map((r: Row) => (
                      <div className="panel" key={r.itemId}>
                        <strong>{itemName(r.name, r.code, r.itemId)}</strong>
                        <p>
                          {data.replenishment
                            ? `Yêu cầu: ${r.requestedQuantity} · Đã nhận: ${r.receivedQuantity} · Còn chờ: ${Math.max(0, r.requestedQuantity - r.receivedQuantity)}`
                            : data.request.requestType ===
                          "CONSUMABLE_REFILL_REQUEST"
                            ? `Đề nghị: ${r.requestedQuantity} · Đã cấp: ${r.receivedQuantity} · Chưa cấp: ${Math.max(0, r.requestedQuantity - r.receivedQuantity)}`
                            : `Đề nghị: ${r.requestedQuantity} · Được duyệt: ${r.approvedQuantity ?? "Chưa duyệt"} · Đã nhận: ${r.receivedQuantity}`}
                        </p>
                        {r.currentStock !== null && (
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
                        Lịch sử: yêu cầu này từng được cấp một phần theo quy
                        trình cũ. Số đã cấp được giữ nguyên; yêu cầu mới phải
                        được cấp đủ hoặc từ chối.
                      </p>
                    )}
                  {!data.actions.length && (
                    <p>
                      {roomDomain
                        ? "Xem kết quả và thao tác được phép trong quy trình phòng."
                        : "Chỉ xem tại bước này."}
                    </p>
                  )}
                  {data.replenishment && <Bf04History detail={data} />}
                  <h3>Lịch sử xử lý</h3>
                  <ol className="request-timeline">
                    {data.history.map((h: Row) => (
                      <li key={h.eventId}>
                        <strong>{textStatus(h.newStatus, data.request.requestType)}</strong>
                        <small>
                          {auditTime(h.at)} ·{" "}
                          {roles[h.actorRole] || h.actorRole} · {personName(h.actorName, h.actorUserId)}
                        </small>
                        {h.newQueue && (
                          <p>Chuyển đến: {roles[h.newQueue] || h.newQueue}</p>
                        )}
                        {h.reason && <p>{h.reason}</p>}
                      </li>
                    ))}
                  </ol>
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
                        min={command === "approve" ? 0.0001 : 0}
                        max={max}
                        step={command === "issue" ? 1 : 0.0001}
                        required
                        defaultValue={
                          command === "receive"
                            ? 0
                            : command === "issue"
                              ? Math.min(max, r.currentStock ?? max)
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

function CreateRequest({ close, saved }: { type: string; choices: Row[]; change: (v: string) => void; close: () => void; saved: (id: number) => void }) {
  return <Bf04Create close={close} saved={saved} />;
}
