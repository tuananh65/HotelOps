import Transfers from "./transfers";
import { MaterialRequestCells, MaterialRequestHeadings, MaterialRequestStatusNote, MaterialStatuses, materialStatusFilter } from "./material-request-summary";
import { documentNames, documentItemName, documentTitle, materialStatusLabel, materialRequestProgress } from "./inventory-document-model";
import { MaterialEvents, MaterialRejection } from "./material-request-history";
import ConfirmPersonalIssue from "./confirm-personal-issue";
import MaterialRequestDecision from "./material-request-decision";
import InitialIssue from "./initial-issue";
import RoomAllocation from "./room-allocation";
import { MaterialReturns } from "./material-handovers";
import { AlertPopup } from "./alert-popup";
import PageTitle from "./page-title";
import PageToolbar from "./page-toolbar";
import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import {
  api,
  action,
  fields,
  message,
  type Row,
  type Page,
  timestamp,
} from "./api";
import { useAuth } from "./auth";
import { detailText } from "./detail-text";
import {
  Badge,
  ConfirmationActions,
  Dialog,
  Empty,
  Pager,
  State,
  useQuery,
} from "./ui";
const types = [
  ["MATERIAL_REQUEST", "Yêu cầu vật tư", "MR_VIEW", "MR_CREATE"],
  [
    "REPLENISHMENT",
    "Bổ sung hàng",
    "REPLENISHMENT_VIEW",
    "REPLENISHMENT_CREATE",
  ],
  ["RECEIPT", "Nhập kho", "INVENTORY_VIEW", "STOCK_RECEIPT_POST"],
  ["ISSUE", "Xuất kho", "INVENTORY_VIEW", "STOCK_ISSUE_POST"],
  ["RETURN", "Hoàn kho", "INVENTORY_VIEW", "STOCK_RETURN_POST"],
  ["TRANSFER", "Chuyển kho", "INVENTORY_VIEW", "STOCK_TRANSFER_POST"],
  [
    "TRANSFER_REQUEST",
    "Đề nghị chuyển",
    "INVENTORY_VIEW",
    "STOCK_TRANSFER_POST",
  ],
  [
    "TRANSFER_RECEIPT",
    "Nhận chuyển kho",
    "INVENTORY_VIEW",
    "STOCK_TRANSFER_POST",
  ],
  ["STOCKTAKE", "Kiểm kê", "INVENTORY_VIEW", "STOCKTAKE_PERFORM"],
  ["ADJUSTMENT", "Điều chỉnh", "INVENTORY_VIEW", "STOCK_ADJUST_POST"],
  ["REVERSAL", "Đảo chứng từ", "INVENTORY_VIEW", "STOCK_REVERSE"],
];
type DocumentListProps = {
  materialOnly?: boolean;
  allowMaterialRequest?: boolean;
  readScope?: number;
  historyTitle?: boolean;
};
export default function Documents(props: DocumentListProps) {
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const transfer = params.get("transfer") === "1" ||
    (params.get("kind") === "TRANSFER_REQUEST" && !!params.get("id"));
  return transfer && props.readScope === undefined && !props.materialOnly ? (
    <Transfers />
  ) : (
    <DocumentList {...props} />
  );
}
function DocumentList({
  materialOnly = false,
  allowMaterialRequest = false,
  readScope,
  historyTitle = false,
}: DocumentListProps) {
  const [roomAllocation, setRoomAllocation] = useState(false);
  const { branch, can, profile } = useAuth(),
    roomCreator = profile.roles.some(r => r.branchId === branch && (r.code === "OPERATION_MANAGER" && can("MR_VIEW") || r.code === "HOUSEKEEPING_SUPERVISOR" && can("CLEANING_ASSIGN"))),
    visible = types.filter(
      (t) => (can(t[2]) || t[0] === "MATERIAL_REQUEST" && roomCreator) && (!materialOnly || t[0] === "MATERIAL_REQUEST"),
    );
  const [kind, setKind] = useState(
      visible.find(
        (t) =>
          t[0] === new URLSearchParams(location.hash.split("?")[1]).get("kind"),
      )?.[0] ||
        (readScope !== undefined && !materialOnly
          ? "RECEIPT"
          : visible[0]?.[0]) ||
        "RECEIPT",
    ),
    [revision, bump] = useState(0),
    [page, setPage] = useState(1),
    [id, setId] = useState<number | null>(
      Number(new URLSearchParams(location.hash.split("?")[1]).get("id")) ||
        null,
    ),
    [creating, setCreating] = useState(
      new URLSearchParams(location.hash.split("?")[1]).get("create") === "1",
    ),
    [adding, setAdding] = useState(false),
    [command, setCommand] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);
  const [search, setSearch] = useState(""),
    [filterStatus, setFilterStatus] = useState(() => materialStatusFilter(kind)),
    [filters, setFilters] = useState(() => !!materialStatusFilter(kind));
  const [sort, setSort] = useState("latest");
  const [notice, setNotice] = useState("");
  const [createKey, setCreateKey] = useState(() => crypto.randomUUID());
  const query = useQuery<Page>(
      `documents?${readScope === 0 ? "" : `branchId=${readScope ?? branch}&`}kind=${kind}&page=${page}${historyTitle || materialOnly || readScope !== undefined ? `&search=${encodeURIComponent(search)}&sort=${sort}${filterStatus ? `&status=${filterStatus}` : ""}` : ""}`,
      revision,
    ),
    options = useQuery(`workspace/options?branchId=${branch}`),
    detail = useQuery(id ? `documents/${id}` : null, revision);
  const doc = detail.data?.document.fields,
    genericWrite = can(visible.find((t) => t[0] === kind)?.[3] || ""),
    write = genericWrite || kind === "MATERIAL_REQUEST" && roomCreator && !!doc?.receivingRoomId;
  const canCreate = readScope === undefined && genericWrite;
  const canCreateStockDocument =
    canCreate && can("INVENTORY_VIEW", false) &&
    types.some(([, , view, create]) => view === "INVENTORY_VIEW" && can(create, false));
  const showCreateForm = creating && (
    canCreateStockDocument || (canCreate && kind === "MATERIAL_REQUEST" && allowMaterialRequest)
  );
  const roomOptions = useQuery(kind === "MATERIAL_REQUEST" && roomCreator && doc?.receivingRoomId
    ? `documents/room-allocation/options?branchId=${branch}` : null);
  const lineItems = roomOptions.data?.items ?? options.data?.items ?? [];
  const documentLines = fields(detail.data?.lines);
  const initial = readScope === undefined && doc?.kind === "MATERIAL_REQUEST" && doc.branchId === branch && detail.data?.inventory?.isInitial === true;
  const fulfillment = fields(detail.data?.fulfillment);
  const progress = materialOnly && doc?.kind === "MATERIAL_REQUEST" &&
    (fulfillment.length > 0 || doc.status === "PENDING_APPROVAL")
    ? materialRequestProgress(doc.status, documentLines, fulfillment)
    : null;
  const materialLines = detail.data?.inventory?.lines ?? detail.data?.history?.lines;
  const maintenanceSources = useQuery<Page>(
    showCreateForm && kind === "MATERIAL_REQUEST" && can("MAINTENANCE_VIEW")
      ? `work?branchId=${branch}&kind=MAINTENANCE&assignedToMe=true&pageSize=100`
      : null,
  );
  async function mutate(path: string, body: Row) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const r = await api(path, body);
      if (path === "documents") setId(r.fields.documentId);
      setCreating(false);
      setAdding(false);
      setCommand("");
      bump((x) => x + 1);
    } catch (e) {
      setError(message(e));
      bump((x) => x + 1);
    } finally {
      setPending(false);
    }
  }
  const actions: [string, string][] = [];
  const ownsDocument =
    !doc ||
    kind !== "MATERIAL_REQUEST" ||
    doc.createdBy === profile.user.fields.userId;
  if (doc) {
    if (
      write &&
      ownsDocument &&
      ["DRAFT", "NEEDS_INFORMATION"].includes(doc.status) &&
      ["MATERIAL_REQUEST", "TRANSFER_REQUEST"].includes(kind)
    )
      actions.push(["submit", "Gửi duyệt"]);
    if (
      doc.createdBy !== profile.user.fields.userId &&
      write &&
      doc.kind !== "MATERIAL_REQUEST" &&
      ["PENDING_APPROVAL", "DRAFT"].includes(doc.status) &&
      ["TRANSFER_REQUEST", "RETURN", "ADJUSTMENT", "REVERSAL"].includes(kind)
    )
      actions.push(["approve", "Duyệt"]);
    if (
      doc.status === "PENDING_APPROVAL" &&
      doc.kind !== "MATERIAL_REQUEST" &&
      kind !== "MATERIAL_REQUEST" &&
      genericWrite
    )
      actions.push(["reject", "Từ chối"]);
    if (
      write &&
      ownsDocument &&
      !doc.postedAt &&
      ["DRAFT", "APPROVED", "COUNTED"].includes(doc.status) &&
      ![
        "MATERIAL_REQUEST",
        "REPLENISHMENT",
        "TRANSFER_REQUEST",
        "STOCKTAKE",
      ].includes(kind)
    )
      actions.push(["post", "Ghi sổ kho"]);
    if (write && kind === "STOCKTAKE" && doc.status === "IN_PROGRESS")
      actions.push(["count", "Chốt kiểm kê"]);
    if (
      ["MATERIAL_REQUEST", "REPLENISHMENT"].includes(kind) &&
      (kind === "MATERIAL_REQUEST"
        ? detail.data?.canApprove === true &&
          ["APPROVED", "PARTIALLY_ISSUED"].includes(doc.status)
        : can("REPLENISHMENT_CLOSE") && !detail.data?.inventory?.workflowLinked) &&
      !["CLOSED", "REMAINDER_CLOSED", "CANCELLED"].includes(doc.status)
    )
      actions.push(["close", "Đóng phần còn lại"]);
  }
  return (
    <>
      {notice && <AlertPopup tone="success">{notice}</AlertPopup>}
      {roomAllocation && (
        <RoomAllocation
          key={branch}
          branch={branch}
          close={() => {
            setRoomAllocation(false);
            bump((n) => n + 1);
          }}
        />
      )}
      {readScope === undefined &&
        roomCreator && (
          <button onClick={() => setRoomAllocation(true)}>
            Yêu cầu cấp đồ dùng cho nhiều phòng
          </button>
        )}
      <div className="page-heading">
        <PageTitle>
          <h1>
            {historyTitle
              ? "Lịch sử yêu cầu vật tư"
              : materialOnly
                ? "Yêu cầu vật tư"
                : "Vật tư & chứng từ"}
          </h1>
        </PageTitle>
      </div>
      {!materialOnly &&
        readScope === undefined &&
        can("STOCK_RETURN_POST") &&
        profile.roles.some(
          (role) =>
            role.code === "STOREKEEPER" &&
            (role.branchId == null || role.branchId === branch),
        ) && (
          <MaterialReturns
            key={branch}
            branch={branch}
            revision={revision}
            storekeeper
          />
        )}
      {!materialOnly &&
        readScope === undefined &&
        can("INVENTORY_VIEW", false) && (
          <p>
            <a className="button-link" href="#documents?transfer=1">
              Điều chuyển vật tư giữa chi nhánh
            </a>
          </p>
        )}
      <PageToolbar
        actions={
          canCreateStockDocument && (
            <button
              className="primary"
              onClick={() => {
                setCreating(true);
                setCreateKey(crypto.randomUUID());
                setError("");
              }}
            >
              + Tạo chứng từ
            </button>
          )
        }
      >
        {readScope !== undefined && !materialOnly && (
          <label>
            Loại chứng từ
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setPage(1);
                setId(null);
                setFilterStatus("");
                setSort("latest");
              }}
            >
              {visible.map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
        {historyTitle || materialOnly || readScope !== undefined ? (
          <>
            <label className="search">
              Tìm yêu cầu vật tư
              <input
                value={search}
                placeholder="Mã hoặc lý do yêu cầu"
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <button
              aria-expanded={filters}
              onClick={() => setFilters(!filters)}
            >
              <SlidersHorizontal size={18} /> Bộ lọc{filterStatus ? " •" : ""}
            </button>
          </>
        ) : (
          <div className="tabs">
            {visible.map((t) => (
              <button
                key={t[0]}
                aria-pressed={kind === t[0]}
                onClick={() => {
                  setKind(t[0]);
                  setPage(1);
                  setId(null);
                }}
              >
                {t[1]}
              </button>
            ))}
          </div>
        )}
      </PageToolbar>
      {(historyTitle || materialOnly || readScope !== undefined) && filters && (
        <PageToolbar>
          <label>
            Trạng thái
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả yêu cầu</option>
              {kind === "MATERIAL_REQUEST" ? <MaterialStatuses /> : <option value="PENDING_APPROVAL">Chờ phê duyệt</option>}
            </select>
          </label>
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
              {kind === "MATERIAL_REQUEST" && <>
                <option value="waiting">Chờ duyệt lâu nhất</option>
                <option value="status">Trạng thái</option>
              </>}
            </select>
          </label>
          <button
            onClick={() => {
              setFilterStatus("");
              setSort("latest");
              setSearch("");
              setPage(1);
            }}
          >
            Đặt lại
          </button>
        </PageToolbar>
      )}
      <State {...query} retry={() => bump((x) => x + 1)}>
        <div className="table-scroll">
          <table className={kind === "MATERIAL_REQUEST" ? "mobile-records material-requests" : "mobile-records"}>
            <thead>
              <tr>
                {kind === "MATERIAL_REQUEST" ? <MaterialRequestHeadings /> : <th>Chứng từ</th>}
                {readScope !== undefined && <th>Chi nhánh</th>}
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {fields(query.data?.items).map((d) => (
                <tr key={d.documentId}>
                  {kind === "MATERIAL_REQUEST" ? <MaterialRequestCells row={d} /> : <td data-label="Chứng từ">
                      <strong>{d.kind.startsWith("TRANSFER") ? documentTitle(d) : `#${d.documentId}`}</strong>
                    <small>
                      {detailText(d.supplierName) ||
                        detailText(d.reason) ||
                        visible.find((t) => t[0] === kind)?.[1]}
                    </small>
                  </td>}
                  {readScope !== undefined && (
                    <td data-label="Chi nhánh">
                      {profile.branches.find((b) => b.branchId === d.branchId)
                        ?.name}
                    </td>
                  )}
                  <td data-label="Trạng thái">
                    <Badge value={d.workflowStatus || d.status} text={materialStatusLabel(d.status, d, d.createdBy === profile.user.fields.userId)} />
                    {kind === "MATERIAL_REQUEST" && <MaterialRequestStatusNote row={d} />}
                  </td>
                  <td data-label="Ngày tạo">{timestamp(d.createdAt)}</td>
                  <td data-label="Thao tác">
                    <button
                      onClick={() => {
                        if (d.kind === "TRANSFER_REQUEST" && readScope === undefined) {
                          location.hash = `documents?kind=TRANSFER_REQUEST&id=${d.documentId}&transfer=1`;
                          return;
                        }
                        setId(d.documentId);
                        setCommand("");
                        setAdding(false);
                        setError("");
                      }}
                    >
                      Chi tiết
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!query.data?.total && <Empty />}
        <Pager page={page} total={query.data?.total || 0} onPage={setPage} />
      </State>
      {showCreateForm && (
        <Dialog
          title="Tạo chứng từ"
          close={() => {
            if (!pending) setCreating(false);
          }}
        >
          <State {...options}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const num = (k: string) => (f.get(k) ? Number(f.get(k)) : null);
                mutate("documents", {
                  branchId: branch,
                  operationKey: createKey,
                  kind,
                  departmentId: num("departmentId"),
                  sourceWarehouseId: num("sourceWarehouseId"),
                  destinationWarehouseId: num("destinationWarehouseId"),
                  sourceDocumentId: num("sourceDocumentId"),
                  sourceWorkId: num("sourceWorkId"),
                  receivingRoomId: num("receivingRoomId"),
                  supplierName: f.get("supplierName") || null,
                  reason: f.get("reason") || null,
                  expectedOn: f.get("expectedOn") || null,
                });
              }}
            >
              <label>
                Bộ phận
                <select
                  name="departmentId"
                  required={kind === "MATERIAL_REQUEST"}
                  defaultValue=""
                >
                  <option value="">Chọn bộ phận</option>
                  {options.data?.departments
                    .filter(
                      (d: Row) =>
                        kind !== "MATERIAL_REQUEST" ||
                        profile.memberships.some(
                          (m) =>
                            m.branchId === branch &&
                            m.departmentId === d.departmentId &&
                            m.kind === "EMPLOYMENT",
                        ),
                    )
                    .map((d: Row) => (
                      <option key={d.departmentId} value={d.departmentId}>
                        {d.name}
                      </option>
                    ))}
                </select>
              </label>
              {kind === "MATERIAL_REQUEST" && can("ROOM_VIEW") && (
                <label>
                  Phòng nhận vật tư tái sử dụng
                  <select name="receivingRoomId" defaultValue="">
                    <option value="">Không chỉ định phòng</option>
                    {options.data?.rooms?.map((r: Row) => (
                      <option key={r.roomId} value={r.roomId}>
                        {r.code}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {kind === "MATERIAL_REQUEST" && can("MAINTENANCE_VIEW") && (
                <State {...maintenanceSources}>
                  <label>
                    Công việc bảo trì liên quan
                    <select
                      name="sourceWorkId"
                      defaultValue={
                        new URLSearchParams(location.hash.split("?")[1]).get(
                          "sourceWorkId",
                        ) || ""
                      }
                    >
                      <option value="">Không liên kết công việc</option>
                      {fields(maintenanceSources.data?.items)
                        .filter(
                          (w) =>
                            !["CLOSED", "COMPLETED", "CANCELLED"].includes(
                              w.status,
                            ),
                        )
                        .map((w) => (
                          <option key={w.workId} value={w.workId}>
                            {w.title}
                          </option>
                        ))}
                    </select>
                  </label>
                </State>
              )}
              {[
                ["sourceWarehouseId", "Kho xuất / kiểm kê"],
                ["destinationWarehouseId", "Kho nhận"],
              ].map(([k, n]) => (
                <label key={k}>
                  {n}
                  <select name={k} defaultValue="">
                    <option value="">Không chọn</option>
                    {options.data?.warehouses.map((w: Row) => (
                      <option key={w.warehouseId} value={w.warehouseId}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label>
                Mã chứng từ nguồn (nếu có)
                <input name="sourceDocumentId" type="number" min={1} />
              </label>
              <label>
                Nhà cung cấp
                <input name="supplierName" maxLength={200} />
              </label>
              <label>
                Ngày dự kiến
                <input name="expectedOn" type="date" />
              </label>
              <label>
                Lý do
                <textarea name="reason" maxLength={2000} />
              </label>
              <button className="primary" disabled={pending}>
                Tạo bản nháp
              </button>
            </form>
          </State>
          {error && <AlertPopup>{error}</AlertPopup>}
        </Dialog>
      )}
      {id && (
        <Dialog
          title={documentNames[doc?.kind ?? kind] || "Chi tiết chứng từ"}
          className={
            initial ? "room-drawer initial-issue-drawer" : materialOnly || readScope !== undefined ? "room-drawer" : undefined
          }
          close={() => {
            if (!pending) setId(null);
          }}
        >
          {initial ? (
            <InitialIssue key={doc.rowVersion} detail={detail.data!} busy={pending || detail.loading}
              setBusy={setPending} refresh={() => bump(n => n + 1)} />
          ) : <>
          {kind === "MATERIAL_REQUEST" && readScope === undefined && (
            <MaterialRequestDecision
              key={id}
              detail={detail.data}
              disabled={pending || detail.loading}
              refresh={() => bump((value) => value + 1)}
            />
          )}
          <State {...detail}>
            {doc && (
              <>
                <div className="status-actions">
                  <Badge value={doc.workflowStatus || doc.status} text={materialStatusLabel(doc.status, detail.data?.history ?? doc, doc.createdBy === profile.user.fields.userId)} />
                  {kind === "MATERIAL_REQUEST" && readScope === undefined && <ConfirmPersonalIssue key={doc.documentId} doc={doc} linen={detail.data?.inventory?.isLinenSupply === true} work={detail.data?.history?.workRequest === true} allowed={detail.data?.inventory?.canConfirmIssue === true} saved={() => { bump(value => value + 1); setNotice("Xuất kho thành công"); }} />}
                  {actions.map(([a, n]) => (
                    <button
                      key={a}
                      disabled={pending}
                      onClick={() => {
                        setAdding(false);
                        setCommand(a);
                        setError("");
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {doc.status === "REJECTED" && <MaterialRejection history={detail.data?.history} />}
                <div className="table-scroll">
                  <table className="document-quantities">
                    <thead>
                      <tr>
                        <th>Vật tư</th>
                        <th>{doc.kind === "TRANSFER_REQUEST" ? "Đề nghị" : "Số lượng"}</th>
                        {doc.kind === "TRANSFER_REQUEST" && <th>Được duyệt</th>}
                        {progress && (
                          <>
                            <th>Đã cấp</th>
                            <th>Còn thiếu</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {documentLines.map((l) => (
                        <tr key={l.lineId}>
                          <td data-label="Vật tư">
                            {documentItemName(
                              materialLines?.find((line: Row) => line.lineId === l.lineId),
                              lineItems.find((i: Row) => i.itemId === l.itemId),
                            )}
                          </td>
                          <td data-label={doc.kind === "TRANSFER_REQUEST" ? "Đề nghị" : "Số lượng"}>
                            {["MATERIAL_REQUEST", "TRANSFER_REQUEST"].includes(doc.kind)
                              ? l.requestedQty ?? l.actualQty
                              : l.actualQty}
                          </td>
                          {doc.kind === "TRANSFER_REQUEST" && <td data-label="Được duyệt">{l.approvedQty ?? "—"}</td>}
                          {progress && (
                            <>
                              <td data-label="Đã cấp">
                                {progress.get(l.lineId)?.issued}
                              </td>
                              <td data-label="Còn thiếu">
                                {progress.get(l.lineId)?.remaining}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {write &&
                  ownsDocument &&
                  [
                    "DRAFT",
                    "NEEDS_INFORMATION",
                    "REQUESTED",
                    "IN_PROGRESS",
                  ].includes(doc.status) && (
                    <button
                      disabled={pending}
                      onClick={() => {
                        setCommand("");
                        setAdding(!adding);
                      }}
                    >
                      + Thêm vật tư
                    </button>
                  )}
                {adding && (
                  <Dialog
                    title="Thêm vật tư"
                    close={() => {
                      if (!pending) setAdding(false);
                    }}
                  >
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        const item = lineItems.find(
                          (i: Row) => i.itemId === Number(f.get("itemId")),
                        );
                        mutate(`documents/${id}/lines`, {
                          rowVersion: doc.rowVersion,
                          itemId: item.itemId,
                          unitId: item.baseUnitId,
                          quantity: Number(f.get("quantity")),
                          unitCost: f.get("unitCost")
                            ? Number(f.get("unitCost"))
                            : null,
                          countedQty: f.get("countedQty")
                            ? Number(f.get("countedQty"))
                            : null,
                          sourceLineId: f.get("sourceLineId")
                            ? Number(f.get("sourceLineId"))
                            : null,
                        });
                      }}
                    >
                      <label>
                        Vật tư
                        <select name="itemId" defaultValue="" required>
                          <option value="">Chọn vật tư (đơn vị cơ sở)</option>
                          {lineItems.map((i: Row) => (
                            <option key={i.itemId} value={i.itemId}>
                              {i.name} · {i.code}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="form-grid">
                        <label>
                          Số lượng
                          <input
                            type="number"
                            name="quantity"
                            min={1}
                            step={1}
                            required
                          />
                        </label>
                        <label>
                          Đơn giá
                          <input
                            name="unitCost"
                            type="number"
                            min={0}
                            step={1}
                          />
                        </label>
                      </div>
                      {kind === "STOCKTAKE" && (
                        <label>
                          Số lượng đếm
                          <input
                            name="countedQty"
                            type="number"
                            min={0}
                            step={1}
                            required
                          />
                        </label>
                      )}
                      <label>
                        Mã dòng nguồn (nếu có)
                        <input name="sourceLineId" type="number" min={1} />
                      </label>
                      <button disabled={pending}>Lưu vật tư</button>
                      {error && <AlertPopup>{error}</AlertPopup>}
                    </form>
                  </Dialog>
                )}
                {command && (
                  <Dialog
                    className="confirmation-popup"
                    title={
                      actions.find(([key]) => key === command)?.[1] ||
                      "Xác nhận"
                    }
                    close={() => {
                      if (!pending) setCommand("");
                    }}
                  >
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        mutate(
                          `documents/${id}/actions/${command}`,
                          action(doc.rowVersion, {
                            reason:
                              new FormData(e.currentTarget).get("reason") ||
                              null,
                          }),
                        );
                      }}
                    >
                      <h3>{actions.find((a) => a[0] === command)?.[1]}</h3>
                      {command === "post" && (
                        <p>
                          Ghi sổ sẽ thay đổi tồn kho. Chứng từ đã ghi sổ không
                          được sửa trực tiếp.
                        </p>
                      )}
                      <label>
                        Lý do / ghi chú
                        <textarea
                          name="reason"
                          required={["close", "reject"].includes(
                            command,
                          )}
                        />
                      </label>
                      <ConfirmationActions
                        pending={pending}
                        cancel={() => setCommand("")}
                      />
                      {error && <AlertPopup>{error}</AlertPopup>}
                    </form>
                  </Dialog>
                )}
                {error && !adding && !command && (
                  <AlertPopup>{error}</AlertPopup>
                )}
              </>
            )}
          </State>
          </>}
          <MaterialEvents events={detail.data?.history?.events} />
        </Dialog>
      )}
    </>
  );
}
