import { useRef, useState } from "react";
import { api, ApiError, message, timestamp, type Row } from "./api";
import { useAuth } from "./auth";
import { Dialog, State, useQuery } from "./ui";
import { AlertPopup } from "./alert-popup";

// A failed response may follow a committed transaction. Freeze the exact payload/key until
// a definite response; deliberate correction after a 4xx starts a new operation.
function useSubmission() {
  const lock = useRef(false), payload = useRef<Row | null>(null);
  const [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [error, setError] = useState("");
  async function send(path: string, body: Row, saved: (result: Row) => void) {
    if (lock.current) return;
    lock.current = true; setPending(true); setError("");
    payload.current ??= { ...body, operationKey: crypto.randomUUID() };
    try { const result = await api(path, payload.current); payload.current = null; setUncertain(false); saved(result); }
    catch (e) {
      setError(message(e));
      if (e instanceof ApiError && e.status < 500) { payload.current = null; setUncertain(false); }
      else setUncertain(true);
    } finally { lock.current = false; setPending(false); }
  }
  return { pending, uncertain, error, send };
}

export function Bf04Create({ close, saved }: { close: () => void; saved: (id: number) => void }) {
  const { branch } = useAuth(); const submit = useSubmission();
  const [requirementKey] = useState(() => crypto.randomUUID());
  const [warehouse, setWarehouse] = useState("");
  const [selected, setSelected] = useState<Record<number, boolean>>({}), [quantities, setQuantities] = useState<Record<number, string>>({});
  const [link, setLink] = useState(""); const [revision, refresh] = useState(0);
  const options = useQuery(`workspace/options?branchId=${branch}`, revision, false);
  const rows: Row[] = options.data?.items || [];
  const ids = rows.filter(r => selected[r.itemId]).map(r => r.itemId as number);
  const similar = useQuery(warehouse && ids.length ? `requests/replenishments/similar?branchId=${branch}&warehouseId=${warehouse}&${ids.map(id => `itemIds=${id}`).join("&")}` : null, revision, false);
  const candidates: Row[] = similar.data || [];
  const linked = candidates.find(r => String(r.workId) === link);
  const frozen = submit.pending || submit.uncertain;
  return <Dialog className="request-dialog request-create-dialog" title="Yêu cầu bổ sung hàng cho kho" close={() => !submit.pending && close()}>
    <form onSubmit={e => {
      e.preventDefault(); const form = new FormData(e.currentTarget);
      void submit.send("requests/replenishments", { branchId: branch, warehouseId: Number(warehouse), requirementKey,
        items: ids.map(itemId => ({ itemId, quantity: Number(quantities[itemId]) })), supplierName: form.get("supplierName"), reason: form.get("reason"),
        sourceDemandDocumentId: form.get("sourceDemand") ? Number(form.get("sourceDemand")) : null,
        linkToWorkId: linked?.workId ?? null, linkRowVersion: linked?.rowVersion ?? null, independentReason: form.get("independentReason") || null,
      }, result => saved(result.request.workId));
    }}>
      <p>Thủ kho lập nhu cầu, theo dõi giao hàng và ghi nhận lượng thực tế được chấp nhận. Tạo yêu cầu chưa tăng tồn kho.</p>
      <State {...options} retry={() => refresh(n => n + 1)}>
        <fieldset disabled={frozen}>
          <label>Kho nhận<select aria-label="Kho nhận" required value={warehouse} onChange={e => { setWarehouse(e.target.value); setLink(""); }}><option value="">Chọn kho</option>{(options.data?.warehouses || []).map((r: Row) => <option key={r.warehouseId} value={r.warehouseId}>{r.name}</option>)}</select></label>
          <label>Nhà cung cấp / nguồn hàng<input name="supplierName" required maxLength={200} /></label>
          <label>Mã chứng từ nhu cầu vật tư đã duyệt (nếu có)<input name="sourceDemand" type="number" min={1} step={1} /></label>
          <div className="request-item-picker">
            {rows.map(r => <div className="request-picker-row" key={r.itemId}>
              <label className="request-item-choice"><input type="checkbox" aria-label={`Chọn ${r.name}`} checked={!!selected[r.itemId]} onChange={e => { setSelected(s => ({ ...s, [r.itemId]: e.target.checked })); setLink(""); }} /><span>{r.name}<small>{r.unit || "Đơn vị cơ sở"}</small></span></label>
              <label className="request-item-quantity">Số lượng<input aria-label={`Số lượng ${r.name}`} type="number" min={0.0001} step={0.0001} disabled={!selected[r.itemId]} required={!!selected[r.itemId]} value={quantities[r.itemId] ?? ""} onChange={e => setQuantities(q => ({ ...q, [r.itemId]: e.target.value }))} /></label>
            </div>)}
          </div>
          {!!similar.error && <AlertPopup tone="error">{message(similar.error)}<button type="button" onClick={() => refresh(n => n + 1)}>Thử lại</button></AlertPopup>}
          {candidates.length > 0 && <section className="panel" aria-label="Yêu cầu tương tự đang mở">
            <h3>Yêu cầu tương tự đang mở</h3>
            <label>Cách xử lý nhu cầu<select aria-label="Cách xử lý nhu cầu" required value={link} onChange={e => setLink(e.target.value)}><option value="">Chọn cách xử lý</option><option value="independent">Tạo yêu cầu cho nhu cầu độc lập</option>{candidates.map(r => <option key={r.workId} value={r.workId}>Liên kết {r.number} · {r.supplierName || "Nguồn chưa ghi"}</option>)}</select></label>
            {linked && <p>Liên kết để theo dõi cùng nhu cầu; giữ nguyên lượng yêu cầu hiện có. Còn chờ: {linked.outstanding.map((i: Row) => `${rows.find(r => r.itemId === i.itemId)?.name || i.itemId}: ${i.quantity}`).join("; ")}</p>}
            {link === "independent" && <label>Lý do đây là nhu cầu độc lập<textarea name="independentReason" required maxLength={2000} /></label>}
          </section>}
          <label>Lý do yêu cầu<textarea name="reason" required maxLength={2000} /></label>
        </fieldset>
        {submit.error && <AlertPopup tone="error">{submit.error}</AlertPopup>}
        {submit.uncertain && <p role="status">Chưa rõ kết quả. Thử lại giữ nguyên yêu cầu; nếu đóng, kiểm tra lịch sử trước khi tạo mới.</p>}
        <button className="primary" disabled={submit.pending || !ids.length || options.loading || similar.loading || !!similar.error || candidates.length > 0 && !link}>{submit.pending ? "Đang gửi…" : submit.uncertain ? "Thử lại cùng yêu cầu" : linked ? "Liên kết nhu cầu" : "Gửi yêu cầu"}</button>
      </State>
    </form>
  </Dialog>;
}

export function Bf04History({ detail }: { detail: Row }) {
  const context = detail.replenishment;
  if (!context) return null;
  return <section aria-label="Giao hàng bổ sung kho" className="panel">
    <p>Nguồn hàng: {context.supplierName}</p>
    {context.plan && <p>Dự kiến giao: {String(context.plan.expectedOn).split("-").reverse().join("/")} · {context.plan.items.map((i: Row) => `${detail.items.find((r: Row) => r.itemId === i.itemId)?.name}: ${i.quantity}`).join("; ")}</p>}
    <h3>Lịch sử kiểm hàng</h3>
    {!context.deliveries.length && <p>Chưa ghi nhận chuyến giao.</p>}
    {context.deliveries.map((delivery: Row) => <article key={delivery.identity}>
      <strong>{delivery.deliveryReference} · {delivery.supplierName}</strong><p>{timestamp(delivery.at)} · Nhân viên {delivery.receiverId}{delivery.receiptId ? ` · Phiếu nhập ${delivery.receiptId}` : " · Không nhập kho"}</p>
      {delivery.lines.map((line: Row) => <p key={line.requestedItemId}>{detail.items.find((r: Row) => r.itemId === line.requestedItemId)?.name} · Giao {line.deliveredQuantity} · Nhận {line.acceptedQuantity} · Từ chối {line.rejectedQuantity} · {conditions[line.condition] || line.condition}{line.deliveredItemId !== line.requestedItemId ? ` · Giao sai vật tư (${line.deliveredItemId})` : ""}{line.acceptExcess ? " · Đã xác nhận nhận dư" : ""}{line.reason ? ` · ${line.reason}` : ""}</p>)}
    </article>)}
  </section>;
}
const conditions: Record<string, string> = { GOOD: "Đạt — đã kiểm", DAMAGED: "Hỏng", EXPIRED: "Hết hạn", DIRTY: "Bẩn", UNVERIFIED: "Chưa xác minh" };

export function Bf04Command({ detail, command, close, saved }: { detail: Row; command: string; close: () => void; saved: () => void }) {
  const { branch } = useAuth(); const submit = useSubmission();
  const [amounts, setAmounts] = useState<Record<number, Row>>({});
  const [revision, refresh] = useState(0);
  const options = useQuery(command === "receive" ? `workspace/options?branchId=${branch}` : null, revision, false);
  const planning = command === "delivery-plan", receiving = command === "receive";
  const title = planning ? "Cập nhật kế hoạch giao hàng" : receiving ? "Kiểm hàng và ghi nhận thực nhận" : command === "claim" ? "Nhận xử lý" : "Trả về hàng đợi";
  const update = (id: number, key: string, value: unknown) => setAmounts(old => ({ ...old, [id]: { ...old[id], [key]: value } }));
  return <Dialog className="request-dialog" title={title} close={() => !submit.pending && close()}>
    <form onSubmit={e => {
      e.preventDefault(); const form = new FormData(e.currentTarget); const base: Row = { rowVersion: detail.request.rowVersion, reason: form.get("reason") || null };
      const body = planning ? { ...base, supplierName: form.get("supplierName"), expectedOn: form.get("expectedOn"), items: detail.items.map((i: Row) => ({ itemId: i.itemId, quantity: Number(form.get(`qty-${i.itemId}`)) })).filter((i: Row) => i.quantity > 0) }
        : receiving ? { ...base, items: [], supplierName: form.get("supplierName"), note: form.get("reason") || null, deliveryReference: form.get("deliveryReference"),
          deliveryLines: detail.items.map((i: Row) => { const a = amounts[i.itemId] || {}; return { requestedItemId: i.itemId, deliveredItemId: Number(a.actual ?? i.itemId), deliveredQuantity: Number(a.delivered || 0), acceptedQuantity: Number(a.accepted || 0), rejectedQuantity: Number(a.delivered || 0) - Number(a.accepted || 0), condition: a.condition || "UNVERIFIED", acceptExcess: !!a.excess, reason: a.reason || null }; }).filter((i: Row) => i.deliveredQuantity > 0) } : base;
      void submit.send(`requests/${detail.request.workId}/${planning ? "delivery-plan" : receiving ? "receive" : `actions/${command}`}`, body, saved);
    }}>
      <fieldset disabled={submit.pending || submit.uncertain}>
        {(planning || receiving) && <label>Nhà cung cấp / nguồn hàng<input name="supplierName" required maxLength={200} defaultValue={detail.replenishment.supplierName} readOnly={receiving} /></label>}
        {planning && <><p>Kế hoạch giao chưa làm tăng tồn kho.</p><label>Ngày dự kiến giao<input name="expectedOn" type="date" required defaultValue={detail.replenishment.plan?.expectedOn || ""} /></label></>}
        {receiving && <><label>Mã chuyến giao của nhà cung cấp<input name="deliveryReference" required maxLength={100} /></label><p>Ghi lượng giao và lượng chấp nhận sau kiểm tra. Hàng bị từ chối được lưu vào lịch sử kiểm hàng, không nhập kho.</p>{!!options.error && <AlertPopup tone="error">{message(options.error)}<button type="button" onClick={() => refresh(n => n + 1)}>Thử lại</button></AlertPopup>}</>}
        {(planning || receiving) && detail.items.map((i: Row) => {
          const remaining = Math.max(0, i.requestedQuantity - i.receivedQuantity), a = amounts[i.itemId] || {};
          return <section className="panel" key={i.itemId}><strong>{i.name} · Còn chờ {remaining}</strong>
            {planning ? <label>Lượng dự kiến<input name={`qty-${i.itemId}`} type="number" min={0} max={remaining} step={0.0001} required defaultValue={remaining} /></label> : <>
              <label>Vật tư thực giao<select aria-label={`Vật tư thực giao ${i.name}`} value={a.actual ?? i.itemId} onChange={e => update(i.itemId, "actual", e.target.value)}><option value={i.itemId}>{i.name}</option>{(options.data?.items || []).filter((r: Row) => r.itemId !== i.itemId).map((r: Row) => <option key={r.itemId} value={r.itemId}>{r.name}</option>)}</select></label>
              <label>Lượng giao<input aria-label={`Lượng giao ${i.name}`} type="number" min={0} step={0.0001} value={a.delivered ?? "0"} onChange={e => update(i.itemId, "delivered", e.target.value)} /></label>
              <label>Tình trạng<select aria-label={`Tình trạng ${i.name}`} value={a.condition || "UNVERIFIED"} onChange={e => update(i.itemId, "condition", e.target.value)}>{Object.entries(conditions).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
              <label>Lượng chấp nhận<input aria-label={`Lượng chấp nhận ${i.name}`} type="number" min={0} max={Number(a.delivered || 0)} step={0.0001} value={a.accepted ?? "0"} onChange={e => update(i.itemId, "accepted", e.target.value)} /></label>
              <p>Lượng từ chối: {Number(a.delivered || 0) - Number(a.accepted || 0)}</p>
              {Number(a.accepted || 0) > remaining && <label className="request-item-choice"><input type="checkbox" checked={!!a.excess} required onChange={e => update(i.itemId, "excess", e.target.checked)} />Xác nhận nhận dư {Number(a.accepted) - remaining}</label>}
              <label>Lý do chênh lệch / nhận dư<textarea aria-label={`Lý do kiểm hàng ${i.name}`} maxLength={2000} value={a.reason || ""} onChange={e => update(i.itemId, "reason", e.target.value)} /></label>
            </>}
          </section>;
        })}
        <label>Ghi chú<textarea name="reason" maxLength={2000} /></label>
      </fieldset>
      {submit.error && <AlertPopup tone="error">{submit.error}</AlertPopup>}
      {submit.uncertain && <p role="status">Chưa rõ kết quả. Thử lại giữ nguyên dữ liệu và mã thao tác; kiểm tra lịch sử trước khi tạo chuyến giao khác.</p>}
      <div className="actions"><button type="button" disabled={submit.pending} onClick={close}>Đóng</button><button className="primary" disabled={submit.pending || receiving && (options.loading || !!options.error)}>{submit.pending ? "Đang lưu…" : submit.uncertain ? "Thử lại cùng dữ liệu" : receiving ? "Xác nhận kiểm hàng" : "Xác nhận"}</button></div>
    </form>
  </Dialog>;
}
