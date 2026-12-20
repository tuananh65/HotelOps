import { MaterialReturns } from "./material-handovers";
import { AlertPopup } from "./alert-popup";
import { useRef, useState } from "react";
import ReceiptDraftHeader, {
  type ReceiptDraftHandle,
} from "./receipt-draft-header";
import ReceiptMaterialPicker from "./receipt-material-picker";
import DocumentListActions from "./document-list-actions";
import MaterialRequestSummary, { MaterialStatuses, materialStatusFilter } from "./material-request-summary";
import "./document-actions.css";
import { StocktakeItems, StocktakeCount } from "./stocktake-items";
import { SlidersHorizontal, Plus } from "lucide-react";
import { useAuth } from "./auth";
import { api, fields, message, timestamp, type Row, type Page } from "./api";
import {
  Badge,
  itemName,
  Dialog,
  Empty,
  History,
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
  documentNumber,
  inventoryEvents,
  documentPermission,
  documentHref,
  inventoryGroups,
  type InventoryGroup,
} from "./inventory-document-model";
import InventoryDocumentForm from "./inventory-document-form";
import BatchAdjustment from "./batch-adjustment";
import ConfirmPersonalIssue from "./confirm-personal-issue";
import MaterialRequestDecision from "./material-request-decision";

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
}: {
  group: InventoryGroup;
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
  const query = useQuery<Page>(
    kind
      ? `documents${staffIssues ? "/staff-issues/documents" : ""}?branchId=${branch}&kind=${kind}&page=${page}&pageSize=25&search=${encodeURIComponent(search)}&status=${status}&sort=${sort}${from ? `&from=${encodeURIComponent(new Date(`${from}T00:00:00`).toISOString())}` : ""}${to ? `&to=${encodeURIComponent(new Date(`${to}T23:59:59.999`).toISOString())}` : ""}`
      : null,
    revision,
  );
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
        form?.type === "derive" || form?.type === "create"
          ? "Đã tạo bản nháp. Kiểm tra và xác nhận ghi sổ để cập nhật tồn kho."
          : "Đã lưu thay đổi.",
      );
    } catch (e) {
      setError(message(e));
      bump((x) => x + 1);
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
      context.canEdit &&
      !doc.postedAt &&
      hasLines &&
      ["DRAFT", "IN_PROGRESS"].includes(doc.status)
    )
      commands.push(["cancel", "Hủy bản nháp"]);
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
      if (doc && value?.type !== "create")
        setActionDetail(await api(`documents/${doc.documentId}`));
      else setActionDetail(null);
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
  return (
    <>
      <PageTitle>
        <h1>{titles[group]}</h1>
        <p>Chứng từ và số lượng trong chi nhánh</p>
      </PageTitle>
      {group === "transactions" && (
        <p>
          <a className="button-link" href="#documents?transfer=1">
            Điều chuyển vật tư giữa cơ sở
          </a>
        </p>
      )}
      {group === "fulfillment" && can("STOCK_RETURN_POST") &&
        profile.roles.some((role) => role.code === "STOREKEEPER" &&
          (role.branchId == null || role.branchId === branch)) && (
          <MaterialReturns key={branch} branch={branch} revision={revision} storekeeper />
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
              {kind === "MATERIAL_REQUEST" ? <MaterialStatuses /> : (staffIssues
                ? ["POSTED"]
                : [
                    "DRAFT",
                    "REQUESTED",
                    "PENDING_APPROVAL",
                    "APPROVED",
                    "PARTIALLY_ISSUED",
                    "FULLY_ISSUED",
                    "IN_PROGRESS",
                    "COUNTED",
                    "POSTED",
                    "IN_TRANSIT",
                    "PARTIALLY_RECEIVED",
                    "RECEIVED",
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
      <State {...query} retry={() => bump((x) => x + 1)}>
        <div className="table-scroll">
          <table className="mobile-records">
            <thead>
              <tr>
                <th>Chứng từ</th>
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {fields(query.data?.items).map((d) => (
                <tr key={d.documentId}>
                  <td data-label="Chứng từ">
                    {d.kind === "MATERIAL_REQUEST" ? <MaterialRequestSummary row={d} /> : <strong>{documentTitle(d)}</strong>}
                    <small>{d.reason || kindName(d.kind)}</small>
                  </td>
                  <td data-label="Trạng thái">
                    <Badge value={d.status} />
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!query.data?.total && <Empty />}
        <Pager
          page={page}
          total={query.data?.total || 0}
          pageSize={25}
          onPage={setPage}
        />
      </State>
      {(staffIssues ? issueId : id) && (
        <Dialog
          title={
            staffIssues
              ? "Cấp vật tư"
              : doc
                ? documentTitle(doc)
                : `Chứng từ #${id}`
          }
          className="room-drawer inventory-document"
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
                  <p>Cấp vật tư · {timestamp(issueDetail.data.occurredAt)}</p>
                  <dl className="inventory-context">
                    <dt>Người nhận</dt>
                    <dd>{issueDetail.data.recipient}</dd>
                    <dt>Kho xuất</dt>
                    <dd>{issueDetail.data.warehouse}</dd>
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
                              <small>{line.unit}</small>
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
                  <Badge value={doc.status} />
                  {detail.data?.history?.events?.filter((event: Row) => event.eventType === "REJECT")
                    .map((event: Row) => <p key={event.documentEventId}>Thủ kho {event.actor} từ chối · {timestamp(event.occurredAt)} · {event.reason}</p>)}
                  <p>
                    {documentNames[doc.kind]} · {timestamp(doc.createdAt)}
                  </p>
                  {doc.kind === "RECEIPT" && context?.canEdit ? (
                    <ReceiptDraftHeader
                      ref={header}
                      key={doc.documentId}
                      doc={doc}
                      pending={pending || !!form || receiptItems}
                    />
                  ) : (
                    <p>{detail.data?.history?.reason ?? doc.reason}</p>
                  )}
                  {context && (
                    <>
                      <dl className="inventory-context">
                        <dt>Người tạo</dt>
                        <dd>{context.creator}</dd>
                        {context.documentCreator &&
                          context.documentCreator !== context.creator && (
                            <>
                              <dt>Người lập chứng từ</dt>
                              <dd>{context.documentCreator}</dd>
                            </>
                          )}
                        {doc.status !== "REJECTED" && <>
                          <dt>Người duyệt</dt>
                          <dd>{context.approver || "Chưa duyệt"}</dd>
                        </>}
                        {context.receivingRoom && (
                          <>
                            <dt>Địa điểm cấp</dt>
                            <dd>
                              <strong>{context.receivingRoom}</strong>
                            </dd>
                          </>
                        )}
                        <dt>Kho xuất</dt>
                        <dd>{context.sourceWarehouse || "—"}</dd>
                        <dt>Kho nhận</dt>
                        <dd>{context.destinationWarehouse || "—"}</dd>
                        {doc.sourceDocumentId && (
                          <>
                            <dt>Chứng từ nguồn</dt>
                            <dd>{documentNumber({documentNo: context.sourceNumber, documentId: doc.sourceDocumentId})}</dd>
                          </>
                        )}
                      </dl>
                      <div className="toolbar">
                        {doc.kind === "MATERIAL_REQUEST" && <ConfirmPersonalIssue key={doc.documentId} doc={doc} allowed={context.canConfirmIssue === true} saved={() => { setActionDetail(null); bump(value => value + 1); setNotice("Xuất kho thành công"); }} />}
                        {commands
                          .filter(
                            ([command]) =>
                              !["post", "cancel"].includes(command),
                          )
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
                      </div>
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
                          {doc.kind !== "STOCKTAKE" && <th>Số lượng</th>}
                          {doc.kind === "MATERIAL_REQUEST" ? (
                            <>
                              <th>Được duyệt</th>
                              <th>Đã cấp / còn lại</th>
                            </>
                          ) : doc.kind === "STOCKTAKE" ? (
                            <>
                              <th>Tồn hệ thống</th>
                              <th>Thực đếm</th>
                              <th>Chênh lệch</th>
                            </>
                          ) : (
                            <th>Tồn hiện tại (cơ sở)</th>
                          )}
                          {context?.canEdit && doc.kind !== "STOCKTAKE" && <th>Thao tác</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {fields(detail.data?.lines).map((line) => {
                          const info = (
                            context?.lines ?? detail.data?.history?.lines
                          )?.find((l: Row) => l.lineId === line.lineId);
                          const fulfill = fields(detail.data?.fulfillment).find(
                            (l) => l.lineId === line.lineId,
                          );
                          return (
                            <tr key={line.lineId}>
                              <td data-label="Vật tư / đơn vị">
                                {itemName(info?.name || options.data?.items.find((i: Row) => i.itemId === line.itemId)?.name,
                                  info?.code || options.data?.items.find((i: Row) => i.itemId === line.itemId)?.code, line.itemId)}
                                <small>{info?.unit || "—"}</small>
                              </td>
                              {doc.kind !== "STOCKTAKE" && (
                                <td data-label="Số lượng">{line.requestedQty ?? line.actualQty}</td>
                              )}
                              {doc.kind === "MATERIAL_REQUEST" ? (
                                <>
                                  <td data-label="Được duyệt">{line.approvedQty ?? "—"}</td>
                                  <td data-label="Đã cấp / còn lại">
                                    {(fulfill?.issuedBaseQty || 0) /
                                      line.conversionFactor}{" "}
                                    /{" "}
                                    {(fulfill?.missingBaseQty || 0) /
                                      line.conversionFactor}
                                  </td>
                                </>
                              ) : doc.kind === "STOCKTAKE" ? (
                                <>
                                  <td data-label="Tồn hệ thống">{line.expectedQty ?? "—"}</td>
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
                                      (line.countedQty ?? "—")
                                    )}
                                  </td>
                                  <td data-label="Chênh lệch">
                                    {line.countedQty == null ||
                                    line.expectedQty == null
                                      ? "—"
                                      : line.countedQty - line.expectedQty}
                                  </td>
                                </>
                              ) : (
                                <td data-label="Tồn hiện tại (cơ sở)">{info?.balance ?? "—"}</td>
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
                            <small>{documentNumber(child)}</small>
                          </span>
                          <Badge value={child.status} />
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
                  <h3>Lịch sử chứng từ</h3>
                  <History rows={inventoryEvents(fields(detail.data?.events))} />
                </>
              )}
            </State>
          )}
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
            <InventoryDocumentForm
              key={`${form.type}-${form.line?.lineId || "new"}-${form.target || ""}`}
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
