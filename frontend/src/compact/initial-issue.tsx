import { useRef, useState } from "react";
import { api, ApiError, message, type Row } from "./api";
import { Badge, ConfirmPopup } from "./ui";
import { materialStatusLabel } from "./inventory-document-model";
import "./initial-issue.css";

type Props = {
  detail: Row;
  busy: boolean;
  setBusy: (locked: boolean) => void;
  refresh: () => void;
};

type Item = {
  itemId: number;
  name: string;
  unit: string;
  requested: number;
  issued: number;
  balance: number;
  availableQty: number;
  classification: string;
  extra?: boolean;
};

const round = (value: number) => Number(value.toFixed(4));

export default function InitialIssue({ detail, busy, setBusy, refresh }: Props) {
  const { inventory, history } = detail;
  const doc = detail.document.fields;
  const pending = doc.status === "PENDING_APPROVAL";
  // Approval only starts the preparation; stock moves when the goods are handed over.
  const canApprove = pending && detail.canApprove && !doc.approvedBy && !doc.closedAt;
  const canIssue = !pending && inventory.canConfirmIssue;
  const [adding, setAdding] = useState(false);
  const [extras, setExtras] = useState<Item[]>([]);
  const [edited, setEdited] = useState<Record<number, string>>({});
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const retry = useRef({ payload: "", key: "" });
  const items: Item[] = inventory.lines.map((stock: Row) => {
    const line = history.lines.find((l: Row) => l.lineId === stock.lineId);
    return { ...stock, balance: stock.beforeIssue ?? stock.balance, itemId: line.itemId,
      requested: line.requested, issued: line.issued };
  });
  const choices: Item[] = (inventory.extraItems || []).filter((option: Item) =>
    !extras.some(item => item.itemId === option.itemId));
  const rows = [...items, ...extras].map(item => {
    const remaining = round(item.requested - item.issued);
    const maximum = Math.max(0, Math.floor(Math.min(remaining, item.availableQty ?? 0)));
    const value = edited[item.itemId] ?? String(maximum);
    const quantity = canIssue ? Number(value) : 0;
    const invalid = canIssue && (value === "" || quantity < 0 || quantity > maximum || !Number.isInteger(quantity));
    const missing = Math.max(0, round(remaining - quantity));
    return { ...item, maximum, value, quantity, invalid, missing };
  });
  const validExtras = extras.every(l => l.requested > 0 && l.requested < 1e13);
  const issuable = validExtras && !rows.some(l => l.invalid) && rows.some(l => l.quantity > 0);

  function edit(itemId: number, value: string) {
    setEdited(current => ({ ...current, [itemId]: value }));
  }

  const ready = canApprove ? validExtras : canIssue && issuable;

  async function save() {
    if (busy || locked.current || !ready) return;
    const body = {
      rowVersion: doc.rowVersion, wait: pending,
      lines: pending ? [] : rows.map(({ itemId, quantity }) => ({ itemId, quantity })),
      extraItems: extras.map(item => ({ itemId: item.itemId, quantity: item.requested })),
    };
    const payload = JSON.stringify(body);
    if (retry.current.payload !== payload) retry.current = { payload, key: crypto.randomUUID() };
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await api(`documents/${doc.documentId}/initial-issue`, { ...body, operationKey: retry.current.key });
      setConfirming(false);
      refresh();
      window.dispatchEvent(new Event("compact:materials-changed"));
    } catch (e) {
      setConfirming(false);
      setError(message(e));
      if (e instanceof ApiError && e.code === "STALE_ROW_VERSION") refresh();
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return <section className="initial-issue">
    <div className="initial-issue-actions">
      <Badge value={doc.status} text={materialStatusLabel(doc.status, { initial: true, awaitingReceipt: history.awaitingReceipt })} />
      {(canApprove || canIssue) && <button className="primary" disabled={busy || !ready}
        onClick={() => setConfirming(true)}>{pending ? "Duyệt" : "Xác nhận cấp"}</button>}
      {canApprove && <button aria-expanded={adding} disabled={busy || !choices.length || rows.length >= 100}
        onClick={() => setAdding(!adding)}>Thêm vật tư</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {!validExtras && <p role="alert">Nhập số lượng bổ sung lớn hơn 0 và tối đa 13 chữ số.</p>}
    <dl className="inventory-context">
      <dt>Người nhận</dt><dd>{history.requester || inventory.creator}</dd>
      <dt>Kho xuất</dt><dd>{inventory.sourceWarehouse}</dd>
      {inventory.approver && <><dt>Người duyệt</dt><dd>{inventory.approver}</dd></>}
    </dl>
    {adding && canApprove && <label>Chọn vật tư bổ sung
      <select value="" disabled={busy} onChange={event => {
        const choice = choices.find(item => item.itemId === Number(event.target.value));
        if (!choice) return;
        setExtras([...extras, { ...choice, requested: 1, issued: 0, extra: true }]);
        setAdding(false);
      }}>
        <option value="">Chọn vật tư</option>
        {choices.map(item => <option value={item.itemId} key={item.itemId}>{item.name} · {item.unit}</option>)}
      </select>
    </label>}
    <div className="initial-issue-table">
      <table>
        <thead><tr>
          <th>Tên vật tư</th><th>Đơn vị</th><th>Số lượng yêu cầu</th>
          <th>Tồn kho trước khi cấp</th><th>{canIssue ? "Xác nhận cấp" : "Đã cấp"}</th><th>Còn thiếu</th>
        </tr></thead>
        <tbody>{rows.map(item => <tr key={item.itemId}>
          <td data-label="Tên vật tư">{item.name}{item.extra && <button className="remove-extra" disabled={busy}
            aria-label={`Bỏ ${item.name}`} onClick={() => {
              setExtras(extras.filter(extra => extra.itemId !== item.itemId));
              setEdited(current => {
                const next = { ...current };
                delete next[item.itemId];
                return next;
              });
            }}>×</button>}</td>
          <td data-label="Đơn vị">{item.unit}</td>
          <td data-label="Số lượng yêu cầu">{item.extra ? <input type="number" aria-label={`Số lượng ${item.name}`} min="1"
            value={item.requested || ""} disabled={busy} onChange={event => {
              const requested = Math.max(0, Math.trunc(Number(event.target.value)));
              setExtras(extras.map(extra => extra.itemId === item.itemId ? { ...extra, requested } : extra));
              edit(item.itemId, String(Math.floor(Math.min(requested, item.availableQty))));
            }} /> : item.requested}
            {canIssue && item.issued > 0 && <small>Đã cấp {item.issued}</small>}
          </td>
          <td data-label="Tồn kho trước khi cấp">{item.balance}
            {(canApprove || canIssue) && item.balance !== item.availableQty && <small>Có thể cấp {item.availableQty}</small>}
          </td>
          <td className="issue-confirmation" data-label={canIssue ? "Xác nhận cấp" : "Đã cấp"}>{canIssue ? <>
            <div className="initial-quantity">
              <button aria-label={`Giảm ${item.name}`} disabled={busy || item.quantity <= 0}
                onClick={() => edit(item.itemId, String(Math.max(0, round(item.quantity - 1))))}>−</button>
              <input type="number" min={0} max={item.maximum} step={1}
                aria-label={`Xác nhận cấp ${item.name}`} aria-invalid={item.invalid}
                value={item.value} disabled={busy || !item.maximum}
                onChange={e => edit(item.itemId, e.target.value)} />
              <button aria-label={`Tăng ${item.name}`} disabled={busy || item.quantity >= item.maximum}
                onClick={() => edit(item.itemId, String(Math.min(item.maximum, round(item.quantity + 1))))}>+</button>
            </div>
            {item.invalid && <small role="alert">Nhập số nguyên từ 0 đến {item.maximum}</small>}
          </> : item.issued}</td>
          <td data-label="Còn thiếu" className={item.missing > 0 ? "short" : ""}>{item.missing}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {canIssue && !rows.some(row => row.quantity > 0) &&
      <p role="status">Cần ít nhất một vật tư có số lượng cấp lớn hơn 0 để xuất kho.</p>}
    {confirming && <ConfirmPopup title={pending ? "Duyệt yêu cầu vật tư" : "Xác nhận cấp vật tư"} className="initial-issue-confirm"
      pending={busy} disabled={busy || !ready} cancel={() => setConfirming(false)} confirm={save}>
      {pending ?
        <ul>{rows.map(l => <li key={l.itemId}>{l.name} · Xin {l.requested} {l.unit}
          {l.requested > l.availableQty && <strong> · Kho chỉ còn {l.availableQty} {l.unit} có thể cấp</strong>}</li>)}</ul>
      : <>
        <p>Xuất cho {history.requester}</p>
        <ul>{rows.filter(l => l.quantity > 0).map(l =>
          <li key={l.itemId}>{l.name} · {l.quantity} {l.unit}</li>)}</ul>
        {rows.some(l => l.missing > 0) && <p>Phần còn thiếu sẽ được giữ lại để cấp tiếp.</p>}
      </>}
    </ConfirmPopup>}
  </section>;
}
