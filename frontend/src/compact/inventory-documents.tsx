import type { MaterialReturn } from "./material-handovers";
import { mergeReturns, returnStatuses, returnTickets, ReturnTicketDialog, ReturnTicketRow, type MaterialRow } from "./material-return-tickets";
import { usePagedRows } from "./use-paged-rows";
import { MaterialRejection } from "./material-request-history";
import { AlertPopup } from "./alert-popup";
import { useRef, useState } from "react";
import ReceiptDraftHeader, {
  type ReceiptDraftHandle,
} from "./receipt-draft-header";
import ReceiptMaterialPicker from "./receipt-material-picker";
import DocumentListActions from "./document-list-actions";
import { MaterialRequestCells, MaterialRequestHeadings, MaterialRequestStatusNote, MaterialStatuses, materialStatusFilter } from "./material-request-summary";
import "./document-actions.css";
import { compareStocktakeItems, StocktakeItems, StocktakeCount } from "./stocktake-items";
import { SlidersHorizontal, Plus } from "lucide-react";
import { useAuth } from "./auth";
import { detailText } from "./detail-text";
import { calendarDate } from "./date-display";
import { api, fields, message, timestamp, type Row, type Page } from "./api";
import {
  Badge,
  Dialog,
  Empty,
  Pager,
  State,
  useQuery,
  label,
} from "./ui";
import PageTitle from "./page-title";
import PageToolbar from "./page-toolbar";
import {
  documentNames,
  documentTitle,
  documentItemName,
  documentPermission,
  documentHref,
  materialStatusLabel,
  inventoryGroups,
  materialRequestProgress,
  requestNumber,
  type InventoryGroup,
} from "./inventory-document-model";
import InventoryDocumentForm from "./inventory-document-form";
import TransferCreateForm from "./transfer-create-form";
import BatchAdjustment from "./batch-adjustment";
import ConfirmPersonalIssue from "./confirm-personal-issue";
import MaterialRequestDecision from "./material-request-decision";
import InitialIssue from "./initial-issue";

const staffIssueKind = "STAFF_ISSUE";
const kindName = (kind: string) =>
  kind === staffIssueKind ? "Cấp vật tư" : documentNames[kind];

const titles = {
  transactions: "Nhập / Xuất / Chuyển kho",
  fulfillment: "Yêu cầu vật tư",
  stocktaking: "Kiểm kê & Điều chỉnh",
  replenishment: "Bổ sung vật tư",
  history: "Lịch sử & Chứng từ",
};
export default function InventoryDocuments({
  group,
  refresh = 0,
}: {
  group: InventoryGroup;
  /** Bumped by the page around it to re-read the list. */
  refresh?: number;
}) {
  const { branch, can, profile } = useAuth();
  const allowed = [
    ...inventoryGroups[group],
    ...(group === "transactions" ? [staffIssueKind] : []),
  ].filter((k) =>
    can(
      k === "MATERIAL_REQUEST"
        ? "MR_VIEW"
        : k === "REPLENISHMENT"
          ? "REPLENISHMENT_VIEW"
          : "INVENTORY_VIEW",
    ),
  );
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const [kind, setKind] = useState(
    allowed.includes(params.get("kind") || "")
      ? params.get("kind")!
      : allowed[0],
  );
  const [id, setId] = useState<number | null>(Number(params.get("id")) || null);
  const [issueId, setIssueId] = useState<string | null>(null);
  const staffIssues = kind === staffIssueKind;
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(() => !!materialStatusFilter(kind));
  const [status, setStatus] = useState(() => materialStatusFilter(kind));
  const [sort, setSort] = useState("latest");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [revision, bump] = useState(0);
  const [form, setForm] = useState<{
    type: string;
    line?: Row;
    target?: string;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const header = useRef<ReceiptDraftHandle>(null);
  const [actionDetail, setActionDetail] = useState<Row | null>(null);
  const [receiptItems, setReceiptItems] = useState(false);
  const [selectItems, setSelectItems] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [ticketNumber, setTicketNumber] = useState<string | null>(null);
  // Staff returns are not RETURN documents: the storekeeper sees their tickets next to
  // the requests and under the "Trả vật tư" stock documents.
  const withReturns = (group === "fulfillment" || (group === "transactions" && kind === "RETURN")) && can("STOCK_RETURN_POST") &&
    profile.roles.some((role) => role.code === "STOREKEEPER" &&
      (role.branchId == null || role.branchId === branch));
  const filter = `&search=${encodeURIComponent(search)}&status=${status}&sort=${sort}${from ? `&from=${encodeURIComponent(new Date(`${from}T00:00:00`).toISOString())}` : ""}${to ? `&to=${encodeURIComponent(new Date(`${to}T23:59:59.999`).toISOString())}` : ""}`;
  const query = useQuery<Page>(
    kind && !withReturns
      ? `documents${staffIssues ? "/staff-issues/documents" : ""}?branchId=${branch}&kind=${kind}&page=${page}&pageSize=25${filter}`
      : null,
    revision + refresh,
  );
  // Two sources can only be ordered and paged together once both are complete.
  const requests = usePagedRows(
    withReturns && !returnStatuses[status] ? `documents?branchId=${branch}&kind=${kind}${filter}` : null,
    revision + refresh,
  );
  const returns = useQuery<MaterialReturn[]>(
    withReturns ? `supplies/returns?branchId=${branch}` : null,
    revision + refresh,
  );
  const tickets = returnTickets(returns.data || []);
  const ticket = tickets.find((t) => t.number === ticketNumber);
  const merged = withReturns
    ? mergeReturns(requests.data || [], tickets, { search, status, sort, from, to })
    : [];
  const total = withReturns ? merged.length : query.data?.total || 0;
  const currentPage = withReturns ? Math.min(page, Math.max(1, Math.ceil(total / 25))) : page;
  const rows: MaterialRow[] = withReturns
    ? merged.slice((currentPage - 1) * 25, currentPage * 25)
    : fields(query.data?.items).map((document) => ({ document }));
  const listState = withReturns
    ? {
        loading: requests.loading || returns.loading,
        error: requests.error || returns.error,
        data: returns.data && (requests.data || returnStatuses[status]) ? merged : undefined,
      }
    : query;
  const detail = useQuery(
    !staffIssues && id ? `documents/${id}` : null,
    revision,
  );
  const issueDetail = useQuery(
    staffIssues && issueId
      ? `documents/staff-issues/documents/${encodeURIComponent(issueId)}?branchId=${branch}`
      : null,
    revision,
  );
  const options = useQuery(`workspace/options?branchId=${branch}`, revision);
  const activeDetail = actionDetail || detail.data;
  const doc = activeDetail?.document.fields;
  const context = activeDetail?.inventory;
  const initial = !staffIssues && doc?.kind === "MATERIAL_REQUEST" && doc.branchId === branch && context?.isInitial === true;
  const lineInfo = new Map<number, Row>(
    (context?.lines ?? detail.data?.history?.lines ?? []).map((info: Row) => [info.lineId, info]),
  );
  const displayLines = fields(detail.data?.lines);
  const progress = doc?.kind === "MATERIAL_REQUEST"
    ? materialRequestProgress(doc.status, displayLines, fields(detail.data?.fulfillment))
    : null;
  const showExpiration = doc?.kind === "RECEIPT" && displayLines.some((line) => line.expiresOn);
  if (doc?.kind === "STOCKTAKE") {
    displayLines.sort((a, b) => compareStocktakeItems(lineInfo.get(a.lineId) ?? a, lineInfo.get(b.lineId) ?? b));
  }
  const canCreate =
    kind &&
    ["RECEIPT", "TRANSFER", "STOCKTAKE", "REPLENISHMENT"].includes(kind) &&
    can(documentPermission[kind]);
  async function mutate(path: string, body: Row, method = "POST") {
    if (pending) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const result = await api(path, body, method);
      if (path === "documents/receipts" && (result?.fields?.status !== "POSTED" || !result.fields.documentId)) {
        setError("Chưa xác nhận được kết quả nhập kho. Thử lưu lại phiếu này.");
        return;
      }
      setForm(null);
      setActionDetail(null);
      bump((x) => x + 1);
      if (
        result.fields?.documentId &&
        (form?.type === "create" || form?.type === "derive")
      ) {
        if (form?.type === "create" && kind === "RECEIPT")
          setId(result.fields.documentId);
        else location.hash = documentHref(result.fields);
      }
      setNotice(
        path === "documents/receipts"
          ? "Đã ghi sổ phiếu nhập kho."
          : form?.type === "derive" || form?.type === "create"
          ? "Đã tạo bản nháp. Kiểm tra và xác nhận ghi sổ để cập nhật tồn kho."
          : "Đã lưu thay đổi.",
      );
    } catch (e) {
      setError(message(e));
      if (path !== "documents/receipts") bump((x) => x + 1);
    } finally {
      setPending(false);
    }
  }
  const commands: [string, string][] = [];
  if (doc && context) {
    const hasLines = activeDetail.lines.length > 0;
    if (doc.kind !== "MATERIAL_REQUEST" && context.canApprove && hasLines)
      commands.push(["approve", "Duyệt chứng từ"]);
    if (doc.kind !== "MATERIAL_REQUEST" && context.canReject && hasLines)
      commands.push(["reject", "Từ chối đề nghị"]);
    if (context.canPost && hasLines) commands.push(["post", "Xác nhận ghi sổ"]);
    if (
      doc.kind === "STOCKTAKE" &&
      doc.status === "IN_PROGRESS" &&
      hasLines &&
      fields(activeDetail.lines).every((l) => l.countedQty != null) &&
      can("STOCKTAKE_PERFORM")
    )
      commands.push(["count", "Chốt kiểm kê"]);
    if (
      doc.kind === "REPLENISHMENT" &&
      !context.workflowLinked &&
      can("REPLENISHMENT_CLOSE") &&
      hasLines &&
      ["REQUESTED", "PARTIALLY_RECEIVED", "FULLY_RECEIVED"].includes(doc.status)
    )
      commands.push(["close", "Đóng yêu cầu"]);
  }
  async function openForm(value: typeof form) {
    if (pending) return;
    if (value?.type === "create" && kind === "RECEIPT" && options.data?.warehouses?.length !== 1) {
      setError("Cần cấu hình đúng một kho hoạt động trong chi nhánh trước khi tạo nhập kho.");
      return;
    }
    setError("");
    try {
      await header.current?.flush();
      if (doc && value?.type !== "create") {
        const fresh = await api(`documents/${doc.documentId}`);
        if (doc.kind === "RECEIPT" && value?.line) {
          const lineId = value.line.lineId;
          const current = fields(fresh.lines).find((line) => line.lineId === lineId);
          if (!current) {
            setError("Dòng vật tư đã thay đổi. Mở lại phiếu để kiểm tra.");
            return;
          }
          value = { ...value, line: current };
        }
        setActionDetail(fresh);
      } else setActionDetail(null);
      setForm(value);
    } catch (e) {
      setError(message(e));
    }
  }
  async function listAction(d: Row, type: string) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const fresh = await api(`documents/${d.documentId}`);
      if (type === "count" && (!fresh.inventory.canEdit || fresh.document.fields.status !== "IN_PROGRESS" ||
          !fresh.lines.length || fields(fresh.lines).some((line) => line.countedQty == null)))
        throw new Error("Cần nhập và lưu đủ số thực đếm trước khi chốt kiểm kê.");
      if (type === "post" && (!fresh.inventory.canPost || !fresh.lines.length))
        throw new Error("Phiếu cần có vật tư và đủ điều kiện ghi sổ.");
      if (type === "cancel" && !fresh.inventory.canEdit)
        throw new Error("Phiếu không còn được phép hủy.");
      setActionDetail(fresh);
      setForm({ type });
    } catch (e) {
      setError(e instanceof Error && !("code" in e) ? e.message : message(e));
    } finally {
      setPending(false);
    }
  }
  async function addItems() {
    if (pending) return;
    try {
      await header.current?.flush();
      const fresh = await api(`documents/${doc.documentId}`);
      setActionDetail(fresh);
      setReceiptItems(true);
    } catch (e) {
      setError(message(e));
    }
  }
  if (!allowed.length) return <Empty>Không có quyền truy cập chứng từ.</Empty>;
  const DocumentForm = form?.type === "create" && kind === "TRANSFER"
    ? TransferCreateForm
    : InventoryDocumentForm;
  return (
    <>
      <PageTitle>
        <h1>{titles[group]}</h1>
      </PageTitle>
      {group === "transactions" && (
        <p>
          <a className="button-link" href="#documents?transfer=1">
            Điều chuyển vật tư giữa cơ sở
          </a>
        </p>
      )}
      <PageToolbar>
        {allowed.length > 1 && (
          <label>
            Loại chứng từ
            <select
              aria-label="Loại chứng từ"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setPage(1);
                setId(null);
                setIssueId(null);
                setStatus("");
              }}
            >
              {allowed.map((k) => (
                <option key={k} value={k}>
                  {kindName(k)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Tìm chứng từ
          <input
            type="search"
            value={search}
            placeholder={
              staffIssues
                ? "Chứng từ, người nhận, vật tư, kho…"
                : "Mã chứng từ, lý do…"
            }
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <button aria-expanded={filters} onClick={() => setFilters(!filters)}>
          <SlidersHorizontal size={16} /> Bộ lọc
        </button>
        {canCreate && group !== "history" && (
          <button
            className="primary"
            disabled={pending || options.loading}
            onClick={() => openForm({ type: "create" })}
          >
            <Plus size={16} /> Tạo {documentNames[kind].toLocaleLowerCase()}
          </button>
        )}
      </PageToolbar>
      {filters && (
        <PageToolbar>
          <label>
            Trạng thái
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              {withReturns && Object.entries(returnStatuses).map(([value, name]) => (
                <option key={value} value={value}>{name}</option>
              ))}
              {kind === "MATERIAL_REQUEST" ? <MaterialStatuses /> : (staffIssues
                ? ["POSTED"]
                : [
                    "DRAFT",
                    "REQUESTED",
                    "PENDING_APPROVAL",
                    "APPROVED",
                    ...(kind === "TRANSFER_REQUEST" ? ["PREPARING", "COMPLETED"] : []),
                    "PARTIALLY_ISSUED",
                    "FULLY_ISSUED",
                    "IN_PROGRESS",
                    "COUNTED",
                    "POSTED",
                    "IN_TRANSIT",
                    "PARTIALLY_RECEIVED",
                    "RECEIVED",
                    ...(kind === "TRANSFER" ? ["REVERSED"] : []),
                    "FULLY_RECEIVED",
                    "CLOSED",
                    "CANCELLED",
                  ]
              ).map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Từ ngày
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label>
            Đến ngày
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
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
              <option value="number">Mã chứng từ</option>
            </select>
          </label>
          <button
            onClick={() => {
              setSearch("");
              setStatus("");
              setFrom("");
              setTo("");
              setSort("latest");
              setPage(1);
            }}
          >
            Đặt lại
          </button>
        </PageToolbar>
      )}
      {notice && <AlertPopup tone="success">{notice}</AlertPopup>}
      {error && !form && <AlertPopup>{error}</AlertPopup>}
      <State {...listState} retry={() => bump((x) => x + 1)}>
        <div className="table-scroll">
          <table className={kind === "MATERIAL_REQUEST" ? "mobile-records material-requests" : "mobile-records"}>
            <thead>
              <tr>
                {group === "transactions" && <th>Mã phiếu</th>}
                {kind === "MATERIAL_REQUEST" ? <MaterialRequestHeadings /> : <th>Chứng từ</th>}
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                if ("ticket" in row)
                  return <ReturnTicketRow key={row.ticket.number} ticket={row.ticket} stock={group === "transactions"} open={() => setTicketNumber(row.ticket.number)} />;
                const d = row.document;
                return <tr key={d.documentId}>
                  {group === "transactions" && <td data-label="Mã phiếu">{requestNumber(d)}</td>}
                  {kind === "MATERIAL_REQUEST" ? <MaterialRequestCells row={d} /> : <td data-label="Chứng từ">
                    <strong>{documentTitle(d)}</strong>
                    <small>{detailText(d.reason) || kindName(d.kind)}</small>
                  </td>}
                  <td data-label="Trạng thái">
                    <Badge value={d.workflowStatus || d.status} text={materialStatusLabel(d.status, d)} />
                    {kind === "MATERIAL_REQUEST" && <MaterialRequestStatusNote row={d} />}
                  </td>
                  <td data-label="Ngày tạo">{timestamp(d.createdAt)}</td>
                  <td data-label="Thao tác" className="document-list-actions">
                    <button
                      onClick={() => {
                        if (staffIssues) setIssueId(d.documentId);
                        else setId(d.documentId);
                        setForm(null);
                        setActionDetail(null);
                        setError("");
                      }}
                    >
                      Chi tiết
                    </button>
                    {!staffIssues && (
                      <DocumentListActions
                        document={d}
                        enabled={
                          group !== "history" && can(documentPermission[d.kind])
                        }
                        pending={pending}
                        revision={revision}
                        run={(row, type) => void listAction(row, type)}
                      />
                    )}
                  </td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        {!total && <Empty />}
        <Pager
          page={currentPage}
          total={total}
          pageSize={25}
          onPage={setPage}
        />
      </State>
      {ticket && (
        <ReturnTicketDialog
          key={ticket.number}
          ticket={ticket}
          close={() => setTicketNumber(null)}
          saved={() => bump((n) => n + 1)}
        />
      )}
      {(staffIssues ? issueId : id) && (
        <Dialog
          title={kindName(staffIssues ? staffIssueKind : doc?.kind ?? kind) || "Chi tiết chứng từ"}
          className={initial ? "room-drawer inventory-document initial-issue-drawer" : "room-drawer inventory-document"}
          close={() => {
            if (!pending) {
              void (async () => {
                try {
                  await header.current?.flush();
                  setId(null);
                  setIssueId(null);
                  setForm(null);
                  setActionDetail(null);
                  bump((n) => n + 1);
                } catch (e) {
                  setError(message(e));
                }
              })();
            }
          }}
        >
          {initial ? (
            <InitialIssue key={doc.rowVersion} detail={activeDetail} busy={pending || detail.loading}
              setBusy={setPending} refresh={() => { setActionDetail(null); bump(n => n + 1); }} />
          ) : <>
          {kind === "MATERIAL_REQUEST" && (
            <MaterialRequestDecision
              key={id}
              detail={detail.data}
              disabled={pending || detail.loading}
              refresh={() => {
                setActionDetail(null);
                bump((value) => value + 1);
              }}
            />
          )}
          {staffIssues ? (
            <State {...issueDetail} retry={() => bump((x) => x + 1)}>
              {issueDetail.data && (
                <>
                  <Badge value="POSTED" />
                  <dl className="inventory-context">
                    {detailText(issueDetail.data.recipient) && (
                      <>
                        <dt>Người nhận</dt>
                        <dd>{issueDetail.data.recipient}</dd>
                      </>
                    )}
                    {detailText(issueDetail.data.warehouse) && (
                      <>
                        <dt>Kho xuất</dt>
                        <dd>{issueDetail.data.warehouse}</dd>
                      </>
                    )}
                  </dl>
                  <div className="table-scroll">
                    <table className="mobile-records">
                      <thead>
                        <tr>
                          <th>Vật tư / đơn vị</th>
                          <th>Số lượng thực cấp</th>
                          <th>Loại cấp</th>
                          <th>Thời điểm cấp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {issueDetail.data.items.map((line: Row) => (
                          <tr
                            key={`${line.reusable ? "reusable" : "supply"}-${line.id}`}
                          >
                            <td data-label="Vật tư / đơn vị">
                              {line.item}
                              {line.unit && <small>{line.unit}</small>}
                            </td>
                            <td data-label="Số lượng thực cấp">{line.quantity}</td>
                            <td data-label="Loại cấp">
                              {line.reusable
                                ? "Vật tư tái sử dụng"
                                : line.kind === "INITIAL"
                                  ? "Bộ đầu ca"
                                  : "Cấp bổ sung"}
                            </td>
                            <td data-label="Thời điểm cấp">{timestamp(line.occurredAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </State>
          ) : (
            <State {...detail} retry={() => bump((x) => x + 1)}>
              {doc && (
                <>
                  <div className="status-actions">
                    <Badge value={doc.workflowStatus || doc.status} text={materialStatusLabel(doc.status, detail.data?.history ?? doc)} />
                    {context && (
                      <>
                        {doc.kind === "MATERIAL_REQUEST" && <ConfirmPersonalIssue key={doc.documentId} doc={doc} work={detail.data?.history?.workRequest === true} allowed={context.canConfirmIssue === true} saved={() => { setActionDetail(null); bump(value => value + 1); setNotice("Xuất kho thành công"); }} />}
                        {commands
                          .filter(([command]) => command !== "post")
                          .map(([command, name]) => (
                            <button
                              key={command}
                              disabled={pending}
                              onClick={() => openForm({ type: command })}
                            >
                              {name}
                            </button>
                          ))}
                        {context.derivations
                          .filter((target: string) => !(target === "ISSUE" && context.canConfirmIssue))
                          .filter((target: string) =>
                            context.lines.some(
                              (line: Row) => line.remaining[target] > 0,
                            ),
                          )
                          .map((target: string) => (
                            <button
                              className="primary"
                              key={target}
                              disabled={pending}
                              onClick={() =>
                                openForm({ type: "derive", target })
                              }
                            >
                              {target === "ISSUE"
                                ? "Cấp phát vật tư"
                                : target === "RECEIPT"
                                  ? "Tiếp nhận hàng"
                                  : documentNames[target]}
                            </button>
                          ))}
                      </>
                    )}
                  </div>
                  {doc.status === "REJECTED" && <MaterialRejection history={detail.data?.history} />}
                  {doc.kind === "RECEIPT" && context?.canEdit && (
                    <ReceiptDraftHeader
                      ref={header}
                      key={doc.documentId}
                      doc={doc}
                      pending={pending || !!form || receiptItems}
                    />
                  )}
                  {context && (
                    <>
                      <dl className="inventory-context">
                        {detailText(context.creator) && (
                          <>
                            <dt>Người tạo</dt>
                            <dd>{context.creator}</dd>
                          </>
                        )}
                        {detailText(context.documentCreator) &&
                          context.documentCreator !== context.creator && (
                            <>
                              <dt>Người lập chứng từ</dt>
                              <dd>{context.documentCreator}</dd>
                            </>
                          )}
                        {doc.status !== "REJECTED" && detailText(context.approver) && <>
                          <dt>Người duyệt</dt>
                          <dd>{context.approver}</dd>
                        </>}
                        {detailText(context.receivingRoom) && (
                          <>
                            <dt>Địa điểm cấp</dt>
                            <dd>
                              <strong>{context.receivingRoom}</strong>
                            </dd>
                          </>
                        )}
                        {detailText(context.sourceWarehouse) && (
                          <>
                            <dt>Kho xuất</dt>
                            <dd>{context.sourceWarehouse}</dd>
                          </>
                        )}
                        {detailText(context.destinationWarehouse) && (
                          <>
                            <dt>Kho nhận</dt>
                            <dd>{context.destinationWarehouse}</dd>
                          </>
                        )}
                      </dl>
                      {["ADJUSTMENT", "RETURN", "REVERSAL"].includes(
                        doc.kind,
                      ) &&
                        !doc.postedAt &&
                        !context.canPost && (
                          <p>
                            Chứng từ cần người khác duyệt. Người ghi sổ phải khác người duyệt.
                          </p>
                        )}
                    </>
                  )}
                  <div className="table-scroll">
                    <table className="mobile-records">
                      <thead>
                        <tr>
                          <th>Vật tư / đơn vị</th>
                          {doc.kind === "TRANSFER_REQUEST" ? (
                            <><th>Đề nghị</th><th>Được duyệt</th></>
                          ) : doc.kind !== "STOCKTAKE" && <th>Số lượng</th>}
                          {showExpiration && <th>Hạn sử dụng</th>}
                          {doc.kind === "MATERIAL_REQUEST" ? (
                            <><th>Đã cấp</th><th>Còn lại</th></>
                          ) : doc.kind === "STOCKTAKE" ? (
                            <>
                              <th>Tồn hệ thống</th>
                              <th>Thực đếm</th>
                              <th>Chênh lệch</th>
                            </>
                          ) : (
                            <th>Tồn hiện tại</th>
                          )}
                          {context?.canEdit && doc.kind !== "STOCKTAKE" && <th>Thao tác</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {displayLines.map((line) => {
                          const info = lineInfo.get(line.lineId);
                          const fulfill = progress?.get(line.lineId);
                          return (
                            <tr key={line.lineId}>
                              <td data-label="Vật tư / đơn vị">
                                {documentItemName(info, options.data?.items.find((i: Row) => i.itemId === line.itemId))}
                                {doc.kind === "STOCKTAKE" ? (
                                  <small>
                                    {info?.categoryName || "Chưa phân nhóm"}
                                    {info?.unit && ` · ${info.unit}`}
                                  </small>
                                ) : (
                                  info?.unit && <small>{info.unit}</small>
                                )}
                              </td>
                              {doc.kind === "TRANSFER_REQUEST" ? (
                                <>
                                  <td data-label="Đề nghị">{line.requestedQty ?? line.actualQty}</td>
                                  <td data-label="Được duyệt">{line.approvedQty ?? "—"}</td>
                                </>
                              ) : doc.kind !== "STOCKTAKE" && (
                                <td data-label="Số lượng">{line.requestedQty ?? line.actualQty}</td>
                              )}
                              {showExpiration && (
                                <td data-label="Hạn sử dụng">{calendarDate(line.expiresOn)}</td>
                              )}
                              {doc.kind === "MATERIAL_REQUEST" ? (
                                <>
                                  <td data-label="Đã cấp">{fulfill?.issued}</td>
                                  <td data-label="Còn lại">{fulfill?.remaining}</td>
                                </>
                              ) : doc.kind === "STOCKTAKE" ? (
                                <>
                                  <td data-label="Tồn hệ thống">{line.expectedQty}</td>
                                  <td data-label="Thực đếm">
                                    {context?.canEdit ? (
                                      <StocktakeCount
                                        key={`${line.lineId}-${line.countedQty}`}
                                        doc={doc}
                                        line={line}
                                        pending={pending || detail.loading}
                                        submit={mutate}
                                      />
                                    ) : (
                                      line.countedQty
                                    )}
                                  </td>
                                  <td data-label="Chênh lệch">
                                    {line.countedQty == null ||
                                    line.expectedQty == null
                                      ? null
                                      : line.countedQty - line.expectedQty}
                                  </td>
                                </>
                              ) : (
                                <td data-label="Tồn hiện tại">{info?.balance}</td>
                              )}
                              {context?.canEdit && doc.kind !== "STOCKTAKE" && (
                                <td data-label="Thao tác">
                                  <button
                                    disabled={pending}
                                    onClick={() =>
                                      openForm({ type: "line", line })
                                    }
                                  >
                                    Sửa
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {context?.canEdit && !doc.sourceDocumentId && (
                    <button
                      onClick={() =>
                        doc.kind === "STOCKTAKE"
                          ? setSelectItems(true)
                          : doc.kind === "RECEIPT"
                            ? void addItems()
                            : void openForm({ type: "line" })
                      }
                    >
                      + Thêm vật tư
                    </button>
                  )}
                  {context?.children.length > 0 && (
                    <section>
                      <h3>Chứng từ liên quan</h3>
                      {context.children.map((child: Row) => (
                        <a
                          className="overview-task"
                          key={child.documentId}
                          href={documentHref(
                            child as { kind: string; documentId: number },
                          )}
                        >
                          <span>
                            {documentNames[child.kind]}
                          </span>
                          <Badge value={child.workflowStatus || child.status} />
                        </a>
                      ))}
                    </section>
                  )}
                  {context?.adjustmentBatches && (
                    <BatchAdjustment
                      document={doc}
                      plan={context.adjustmentBatches}
                      editable={context.canEdit}
                      changed={() => bump((n) => n + 1)}
                    />
                  )}
                </>
              )}
            </State>
          )}
          </>}
        </Dialog>
      )}
      {selectItems && doc && (
        <StocktakeItems
          doc={doc}
          items={options.data?.items || []}
          existing={fields(detail.data?.lines)}
          close={() => {
            setSelectItems(false);
            bump((n) => n + 1);
          }}
          saved={() => {
            setSelectItems(false);
            bump((n) => n + 1);
          }}
        />
      )}
      {receiptItems && doc && (
        <ReceiptMaterialPicker
          doc={doc}
          items={options.data?.items || []}
          references={options.data?.references || []}
          existing={fields(activeDetail?.lines)}
          close={() => {
            setReceiptItems(false);
            setActionDetail(null);
            bump((n) => n + 1);
          }}
          changed={() => bump((n) => n + 1)}
        />
      )}
      {form && (
        <Dialog
          className={
            ["create", "derive", "line"].includes(form.type)
              ? undefined
              : "confirmation-popup"
          }
          title={
            form.type === "create"
              ? `Tạo ${documentNames[kind].toLowerCase()}`
              : form.type === "derive"
                ? documentNames[form.target!]
                : form.type === "line"
                  ? "Ghi nhận vật tư"
                  : form.type === "cancel"
                    ? "Hủy bản nháp"
                    : commands.find((c) => c[0] === form.type)?.[1] ||
                      "Xác nhận"
          }
          close={() => {
            if (!pending) {
              setForm(null);
              setActionDetail(null);
            }
          }}
        >
          <State {...options}>
            <DocumentForm
              key={`${branch}-${form.type}-${form.line?.lineId || "new"}-${form.target || ""}`}
              {...(DocumentForm === TransferCreateForm && { revision })}
              form={form}
              kind={kind}
              doc={doc}
              context={context}
              lines={fields(activeDetail?.lines)}
              options={options.data}
              pending={pending}
              submit={mutate}
              cancel={() => {
                setForm(null);
                setActionDetail(null);
              }}
            />
          </State>
          {error && <AlertPopup>{error}</AlertPopup>}
        </Dialog>
      )}
    </>
  );
}
