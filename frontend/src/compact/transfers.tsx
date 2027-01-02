import { wholeStep } from "./whole-number";
﻿import { useState } from "react";
import { api, fields, message, timestamp, type Row } from "./api";
import { useAuth } from "./auth";
import { matchesDocumentNumber, searchText } from "./inventory-search";
import { documentTitle, documentItemName } from "./inventory-document-model";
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
import { AlertPopup } from "./alert-popup";
import { usePagedRows } from "./use-paged-rows";
import PageTitle from "./page-title";
import { TransferProgress } from "./transfer-progress";
import "./requests.css";

const labels: Record<string, string> = {
  submit: "Gửi yêu cầu",
  approve: "Duyệt điều chuyển",
  reject: "Từ chối",
  cancel: "Hủy đề nghị",
  post: "Xác nhận ghi sổ",
  line: "Thêm vật tư",
  TRANSFER: "Chuẩn bị xuất kho",
  TRANSFER_RECEIPT: "Ghi nhận hàng thực nhận",
};
export default function Transfers() {
  const { branch, can } = useAuth();
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const [tab, setTab] = useState("sent"),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState("latest"),
    [filters, setFilters] = useState(false),
    [page, setPage] = useState(1),
    [revision, bump] = useState(0),
    [id, setId] = useState(Number(params.get("id")) || 0),
    [command, setCommand] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID());
  const requests = usePagedRows(
    `documents?branchId=${branch}&kind=TRANSFER_REQUEST`,
    revision,
  );
  const dispatches = usePagedRows(
    tab === "history" ? `documents?branchId=${branch}&kind=TRANSFER` : null,
    revision,
  );
  const receipts = usePagedRows(
    tab === "history"
      ? `documents?branchId=${branch}&kind=TRANSFER_RECEIPT`
      : null,
    revision,
  );
  const term = searchText(search);
  const rows = [
    ...(requests.data || []),
    ...(tab === "history" ? dispatches.data || [] : []),
    ...(tab === "history" ? receipts.data || [] : []),
  ]
    .filter(
      (r) =>
        tab === "history" ||
        (tab === "sent"
          ? r.destinationBranchId === branch
          : r.branchId === branch),
    )
    .filter((r) => searchText(documentTitle(r)).includes(term) ||
      searchText(r.reason).includes(term) ||
      matchesDocumentNumber(term, r.documentId, r.documentNo))
    .sort((a, b) =>
      sort === "oldest"
        ? a.documentId - b.documentId
        : b.documentId - a.documentId,
    );
  const detail = useQuery(id ? `documents/${id}` : null, revision);
  const d = detail.data?.document.fields,
    t = detail.data?.transfer,
    inv = detail.data?.inventory,
    lines = fields(detail.data?.lines);
  const catalog = useQuery(
    can("TRANSFER_REQUEST_CREATE", false)
      ? `documents/transfer-catalog?branchId=${branch}`
      : null,
    revision,
  );
  const query = {
    loading: requests.loading || dispatches.loading || receipts.loading,
    error: requests.error || dispatches.error || receipts.error,
  };
  function open(value: string) {
    setCommand(value);
    setKey(crypto.randomUUID());
    setError("");
  }
  async function submit(f: FormData) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const base = {
        rowVersion: d?.rowVersion,
        operationKey: key,
        reason: f.get("reason") || null,
      };
      let result;
      if (command === "create") {
        const warehouse = (catalog.data.warehouses as Row[]).find(
          (w) => w.warehouseId === Number(f.get("source")),
        )!;
        result = await api("documents", {
          kind: "TRANSFER_REQUEST",
          branchId: warehouse.branchId,
          destinationBranchId: branch,
          sourceWarehouseId: warehouse.warehouseId,
          destinationWarehouseId: Number(f.get("destination")),
          reason: f.get("reason"),
          operationKey: key,
        });
        setId(result.fields.documentId);
      } else if (command === "line") {
        const item = catalog.data.items.find(
          (i: Row) => i.itemId === Number(f.get("item")),
        );
        await api(`documents/${id}/lines`, {
          rowVersion: d.rowVersion,
          itemId: item.itemId,
          unitId: item.baseUnitId,
          quantity: Number(f.get("quantity")),
        });
      } else if (["TRANSFER", "TRANSFER_RECEIPT"].includes(command)) {
        result = await api(`documents/${id}/derive`, {
          ...base,
          kind: command,
          lines: (inv.lines as Row[])
            .filter((l) => Number(f.get(`qty-${l.lineId}`)) > 0)
            .map((l) => ({
              lineId: l.lineId,
              quantity: Number(f.get(`qty-${l.lineId}`)),
            })),
        });
        setId(result.fields.documentId);
      } else
        await api(`documents/${id}/actions/${command}`, {
          ...base,
          ...(command === "approve"
            ? {
                approvedLines: lines.map((l) => ({
                  lineId: l.lineId,
                  quantity: Number(f.get(`qty-${l.lineId}`)),
                })),
              }
            : {}),
        });
      setCommand("");
      bump((n) => n + 1);
    } catch (e) {
      setError(message(e));
      bump((n) => n + 1);
    } finally {
      setPending(false);
    }
  }
  const workflowStatus = t?.workflowStatus || d?.workflowStatus || d?.status;
  const supplying = branch === (t?.sourceBranchId ?? d?.branchId);
  const receiving = branch === (t?.destinationBranchId ?? d?.destinationBranchId ?? d?.branchId);
  const actions: string[] = d && t
    ? [
        ...(receiving && t.canSubmit && lines.length ? ["submit"] : []),
        ...(supplying && t.canApprove ? ["approve"] : []),
        ...(supplying && t.canReject ? ["reject"] : []),
        ...(receiving && t.canEdit ? ["line"] : []),
        ...(receiving && t.canCancel ? ["cancel"] : []),
        ...(branch === d.branchId && inv?.canPost ? ["post"] : []),
        ...(inv?.derivations || []).filter((target: string) => {
          if (["COMPLETED", "RECEIVED", "REVERSED", "CANCELLED"].includes(workflowStatus)) return false;
          const allowed = (target === "TRANSFER" && supplying) ||
            (target === "TRANSFER_RECEIPT" && receiving);
          return allowed && inv.lines.some((line: Row) => line.remaining?.[target] > 0);
        }),
      ]
    : [];
  return (
    <div className="request-workspace">
      <PageTitle>
        <h1>Điều chuyển vật tư</h1>
      </PageTitle>
      <nav className="request-tabs" aria-label="Điều chuyển">
        {[
          ["sent", "Yêu cầu đã gửi"],
          ["received", "Yêu cầu nhận được"],
          ["history", "Lịch sử điều chuyển"],
        ].map(([v, n]) => (
          <button
            key={v}
            aria-pressed={v === tab}
            onClick={() => {
              setTab(v);
              setPage(1);
            }}
          >
            {n}
          </button>
        ))}
      </nav>
      <div className="toolbar">
        <label>
          Tìm chứng từ
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <button aria-expanded={filters} onClick={() => setFilters(!filters)}>
          Bộ lọc
        </button>
        {can("TRANSFER_REQUEST_CREATE", false) && (
          <button className="primary" onClick={() => open("create")}>
            Đề nghị điều chuyển
          </button>
        )}
      </div>
      {filters && (
        <div className="toolbar">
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
            </select>
          </label>
          <button
            onClick={() => {
              setSearch("");
              setSort("latest");
              setPage(1);
            }}
          >
            Đặt lại
          </button>
        </div>
      )}
      <State {...query} retry={() => bump((n) => n + 1)}>
        {rows.length ? (
          <table>
            <thead>
              <tr>
                <th>Chứng từ</th>
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice((page - 1) * 25, page * 25).map((r) => (
                <tr key={r.documentId}>
                  <td data-label="Chứng từ">
                    <button
                      className="request-title"
                      onClick={() => {
                        setId(r.documentId);
                        setError("");
                      }}
                    >
                      {documentTitle(r)}
                    </button>
                    {r.reason && <small>{r.reason}</small>}
                  </td>
                  <td data-label="Trạng thái">
                    <Badge value={r.workflowStatus || r.status} />
                  </td>
                  <td data-label="Ngày tạo">{timestamp(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty />
        )}
        <Pager page={page} total={rows.length} onPage={setPage} />
      </State>
      {!!id && (
        <Dialog
          title={d ? documentTitle(d) : "Điều chuyển"}
          className="room-drawer"
          close={() => !pending && setId(0)}
        >
          <State {...detail} retry={() => bump((n) => n + 1)}>
            {d && (
              <>
                <div className="request-actions status-actions">
                  <Badge value={workflowStatus} />
                  {actions.map((a) => (
                    <button key={a} onClick={() => open(a)}>
                      {labels[a]}
                    </button>
                  ))}
                </div>
                <dl className="inventory-context">
                  {detailText(inv?.creator) && <><dt>Người tạo</dt><dd>{inv.creator}</dd></>}
                  {detailText(inv?.approver) && <><dt>Người duyệt</dt><dd>{inv.approver}</dd></>}
                  {detailText(inv?.sourceWarehouse) && <><dt>Kho xuất</dt><dd>{inv.sourceWarehouse}</dd></>}
                  {detailText(inv?.destinationWarehouse) && <><dt>Kho nhận</dt><dd>{inv.destinationWarehouse}</dd></>}
                </dl>
                <div className="request-lines">
                  {lines.map((l) => (
                    <div className="panel" key={l.lineId}>
                      <strong>
                        {documentItemName(inv?.lines.find((x: Row) => x.lineId === l.lineId))}
                      </strong>
                      <p>
                        Đề nghị: {l.requestedQty ?? l.actualQty}
                        {" · "}{d.kind === "TRANSFER_REQUEST"
                          ? `Được duyệt: ${l.approvedQty ?? "—"}`
                          : `Chứng từ này: ${l.actualQty}`}
                      </p>
                    </div>
                  ))}
                </div>
                <TransferProgress rows={t?.progress || []} request={d.kind === "TRANSFER_REQUEST"} />
                {d.sourceDocumentId && (
                  <button onClick={() => setId(d.sourceDocumentId)}>
                    Mở chứng từ nguồn
                  </button>
                )}
                {fields(t?.children || []).map((c) => (
                  <p key={c.documentId}>
                    <button onClick={() => setId(c.documentId)}>
                      {documentTitle(c)}
                    </button>{" "}
                    <Badge value={c.workflowStatus || c.status} />
                  </p>
                ))}
              </>
            )}
          </State>
        </Dialog>
      )}
      {command && (
        <Dialog
          className={
            ["create", "line"].includes(command)
              ? undefined
              : "confirmation-popup"
          }
          title={labels[command] || "Đề nghị điều chuyển"}
          close={() => !pending && setCommand("")}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(new FormData(e.currentTarget));
            }}
          >
            {command === "create" && (
              <State {...catalog}>
                <label>
                  Kho cung cấp
                  <select
                    name="source"
                    required
                    defaultValue={params.get("sourceWarehouseId") || ""}
                  >
                    <option value="">Chọn cơ sở cung cấp</option>
                    {catalog.data?.warehouses
                      .filter((w: Row) => w.branchId !== branch)
                      .map((w: Row) => (
                        <option key={w.warehouseId} value={w.warehouseId}>
                          {w.branchName} · {w.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Kho nhận
                  <select name="destination" required>
                    {catalog.data?.warehouses
                      .filter((w: Row) => w.branchId === branch)
                      .map((w: Row) => (
                        <option key={w.warehouseId} value={w.warehouseId}>
                          {w.name}
                        </option>
                      ))}
                  </select>
                </label>
              </State>
            )}
            {command === "line" && (
              <State {...catalog}>
                <label>
                  Vật tư
                  <select name="item" required>
                    {catalog.data?.items.map((i: Row) => (
                      <option key={i.itemId} value={i.itemId}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Số lượng theo đơn vị cơ sở
                  <input
                    name="quantity"
                    type="number"
                    required
                    min={1}
                    step={1}
                  />
                </label>
              </State>
            )}
            {command === "approve" &&
              lines.map((l) => (
                <label key={l.lineId}>
                  {inv.lines.find((x: Row) => x.lineId === l.lineId)?.name}
                  <input
                    name={`qty-${l.lineId}`}
                    type="number"
                    min="0"
                    max={l.requestedQty ?? l.actualQty}
                    defaultValue={l.requestedQty ?? l.actualQty}
                    step={wholeStep(l.requestedQty ?? l.actualQty)}
                    required
                  />
                </label>
              ))}
            {["TRANSFER", "TRANSFER_RECEIPT"].includes(command) && (
              <>
                <p>
                  {command === "TRANSFER_RECEIPT"
                    ? "Chỉ ghi số lượng hàng đã nhận thực tế. Phần chưa nhận tiếp tục được theo dõi."
                    : "Chọn số lượng thực xuất. Tồn kho chỉ thay đổi sau khi ghi sổ."}
                </p>
                {inv.lines
                  .filter((l: Row) => l.remaining[command] > 0)
                  .map((l: Row) => (
                    <label key={l.lineId}>
                      {l.name} · Còn {l.remaining[command]} {l.unit}
                      <input
                        name={`qty-${l.lineId}`}
                        type="number"
                        min="0"
                        max={l.remaining[command]}
                        defaultValue={0}
                        step={wholeStep(l.remaining[command])}
                        required
                      />
                    </label>
                  ))}
              </>
            )}
            {command !== "line" && (
              <label>
                {command === "reject" ? "Lý do từ chối" : command === "cancel" ? "Lý do hủy" : "Ghi chú"}
                <textarea
                  name="reason"
                  required={command !== "approve"}
                  maxLength={2000}
                />
              </label>
            )}
            {error && <AlertPopup>{error}</AlertPopup>}
            <ConfirmationActions
              pending={pending}
              disabled={
                ["create", "line"].includes(command) &&
                (catalog.loading || !!catalog.error)
              }
              cancel={() => setCommand("")}
            />
          </form>
        </Dialog>
      )}
    </div>
  );
}
