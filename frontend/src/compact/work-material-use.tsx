import { useRef, useState, type RefObject } from "react";
import { api, ApiError } from "./api";
import { AlertPopup } from "./alert-popup";
import { Badge, State, useQuery } from "./ui";
import { supplyMessage, supplyQuantity, type SupplyAllocation } from "./supply-api";
import MaterialHandovers, { MaterialAction, MaterialReturns, RequestMaterialReturn } from "./material-handovers";

type Materials = {
  branchId: number;
  items: { itemId: number; name: string; unit: string; categoryCode: string }[];
  requests: {
    documentId: number;
    reason?: string;
    status: string;
    lines?: { lineId: number; name: string; quantity: number; unit: string }[];
  }[];
  confirmed: boolean;
  holdings: { balanceId: number; itemId: number; itemName: string; available: number }[];
  requirements: { itemId: number; quantity: number }[];
};

export type WorkMaterialDraft = {
  workId: number;
  values: Record<string, string>;
  additional: boolean;
  payload: object | null;
};

function MaintenanceRequest({ workId, items, close, saved }: {
  workId: number;
  items: Materials["items"];
  close: () => void;
  saved: () => void;
}) {
  const [quantities, setQuantities] = useState<Record<number, number | "">>({});
  const materials = items.filter(item => item.categoryCode === "MAINTENANCE");
  const lines = materials.map(({ itemId }) => ({ itemId, quantity: Number(quantities[itemId] ?? 0) }))
    .filter(line => line.quantity > 0);
  const invalid = materials.some(({ itemId }) => {
    const value = quantities[itemId] ?? 0;
    return value === "" || !Number.isSafeInteger(value) || value < 0;
  });
  return (
    <MaterialAction
      title="Yêu cầu vật tư cho công việc"
      path={`supplies/work/${workId}/requests`}
      confirmLabel="Gửi yêu cầu"
      disabled={invalid || lines.length === 0}
      body={() => ({ lines })}
      close={close}
      saved={saved}
    >
      {!materials.length && <p>Chi nhánh chưa có vật tư bảo trì khả dụng.</p>}
      {materials.map(({ itemId, name, unit }) => {
        const quantity = quantities[itemId] ?? 0;
        const change = (value: number | "") => setQuantities(current => ({ ...current, [itemId]: value }));
        return (
          <div key={itemId} className="maintenance-material-row">
            <div>{name}<small>{unit}</small></div>
            <div className="completion-quantity">
              <button type="button" aria-label={`Giảm ${name}`} disabled={!quantity || quantity < 1}
                onClick={() => change(Number(quantity) - 1)}>−</button>
              <input type="number" inputMode="numeric" min={0} step={1} required
                aria-label={`Số lượng ${name}`} value={quantity}
                onChange={event => change(event.target.value === "" ? "" : event.target.valueAsNumber)} />
              <button type="button" aria-label={`Tăng ${name}`}
                onClick={() => change(Number(quantity) + 1)}>+</button>
            </div>
          </div>
        );
      })}
    </MaterialAction>
  );
}

export default function WorkMaterialUse({ workId, saved, requestOnly = false, canContinueAfterShift = false, draftRef }: {
  workId: number;
  saved: () => void;
  requestOnly?: boolean;
  canContinueAfterShift?: boolean;
  draftRef?: RefObject<WorkMaterialDraft | null>;
}) {
  // The work drawer owns this ref so a detail refresh cannot discard typed use
  // or an uncertain submission. It is scoped to one work item, never persisted.
  const localDraft = useRef<WorkMaterialDraft | null>(null);
  const storage = draftRef ?? localDraft;
  if (storage.current?.workId !== workId)
    storage.current = { workId, values: {}, additional: false, payload: null };
  const draft = storage.current;
  const [values, setValues] = useState(draft.values);
  const change = (name: string, value: string) => {
    draft.values = { ...draft.values, [name]: value };
    setValues(draft.values);
  };
  const [revision, setRevision] = useState(0);
  const query = useQuery<Materials>(`supplies/work/${workId}/materials`, revision);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(draft.payload !== null);
  const [error, setError] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [additional, setAdditional] = useState(draft.additional);
  const refresh = () => { setRevision(n => n + 1); saved(); };
  return <section className="panel">
    {!requestOnly && <h3>Vật tư thực tế sử dụng</h3>}
    {query.data && <>
      <button type="button" onClick={() => setRequesting(true)}>Yêu cầu vật tư cho công việc</button>
      {(query.data.requests || []).map(row => (
        <div key={row.documentId}>
          <p>{row.reason?.trim() || "Yêu cầu vật tư công việc"} · <Badge value={row.status} /></p>
          {!!row.lines?.length && <ul>{row.lines.map(line => (
            <li key={line.lineId}>{line.name} · Yêu cầu {supplyQuantity(line.quantity)} {line.unit}</li>
          ))}</ul>}
        </div>
      ))}
      {requesting && <MaintenanceRequest
        workId={workId}
        items={query.data.items ?? []}
        close={() => setRequesting(false)}
        saved={() => { setRequesting(false); refresh(); }}
      />}
      {!requestOnly && query.data.branchId && <WorkCustody branch={query.data.branchId} revision={revision} saved={refresh} />}
    </>}
    <State {...query} retry={() => setRevision(n => n + 1)}>
      {!requestOnly && (query.data?.confirmed && !additional ? <><p>Đã ghi nhận vật tư cho công việc này.</p><button type="button" data-cleaning-continuation={canContinueAfterShift ? "true" : undefined} onClick={() => { draft.payload = null; setSubmitted(false); draft.additional = true; draft.values = {}; setValues({}); setAdditional(true); }}>Ghi nhận sử dụng phát sinh</button></> : query.data && <form data-cleaning-continuation={canContinueAfterShift ? "true" : undefined} onSubmit={async event => {
        event.preventDefault();
        if (busy.current || query.loading || query.error) return;
        if (!draft.payload && Object.entries(draft.values).some(([name, value]) => {
          if (!name.startsWith("use-") || Number(value) <= 0) return false;
          const holding = query.data!.holdings.find(row => `use-${row.balanceId}` === name);
          return !holding || Number(value) > holding.available;
        })) {
          setError("Số dư vật tư đã thay đổi. Kiểm tra lại lượng thực dùng trước khi xác nhận.");
          return;
        }
        const data = new FormData(event.currentTarget);
        draft.payload ??= {
          operationKey: crypto.randomUUID(),
          lines: query.data!.holdings.map(row => ({ balanceId: row.balanceId, quantity: Number(data.get(`use-${row.balanceId}`)) })).filter(row => row.quantity > 0),
          roomUsableQuantities: query.data!.requirements.map(row => ({ itemId: row.itemId, quantity: Number(data.get(`room-${row.itemId}`)) })),
          note: String(data.get("note") || "").trim() || null,
          ...(additional ? { additional: true } : {}),
        };
        busy.current = true; setPending(true); setSubmitted(true); setError("");
        try {
          await api(`supplies/work/${workId}/use`, draft.payload);
          draft.payload = null; draft.additional = false; draft.values = {}; setValues({}); setSubmitted(false); setAdditional(false); setRevision(n => n + 1); saved();
        } catch (err) {
          setError(supplyMessage(err));
          if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408) { draft.payload = null; setSubmitted(false); }
        }
        finally { busy.current = false; setPending(false); }
      }}>
        <p>Nhập lượng đã dùng từ vật tư đã nhận, theo đơn vị cơ sở. Nếu không dùng vật tư, giữ lượng bằng 0 và xác nhận.</p>
        <fieldset disabled={pending || submitted}>
          {query.data.requirements.map(row => <label key={row.itemId}>
            {query.data!.holdings.find(h => h.itemId === row.itemId)?.itemName || query.data!.items.find(i => i.itemId === row.itemId)?.name || "Chưa có tên vật tư"} · Định mức {supplyQuantity(row.quantity)} · Còn dùng được tại phòng
            <input name={`room-${row.itemId}`} type="number" min="0" step="0.0001" value={values[`room-${row.itemId}`] ?? "0"} onChange={event => change(`room-${row.itemId}`, event.target.value)} required />
          </label>)}
          {query.data.holdings.map(row => <label key={row.balanceId}>
            {row.itemName} · Khả dụng {supplyQuantity(row.available)} · Thực dùng
            <input name={`use-${row.balanceId}`} aria-label={`Thực dùng ${row.itemName}`} type="number" min="0" max={row.available} step="0.0001" value={values[`use-${row.balanceId}`] ?? "0"} onChange={event => change(`use-${row.balanceId}`, event.target.value)} required />
          </label>)}
          {!query.data.holdings.length && <p>Chưa có vật tư tiêu hao đã nhận. Nếu công việc cần vật tư, gửi yêu cầu và xác nhận nhận trước khi sử dụng.</p>}
          <label>{additional ? "Lý do sử dụng phát sinh" : "Ghi chú"}<textarea name="note" maxLength={1000} value={values.note ?? ""} onChange={event => change("note", event.target.value)} required={additional} /></label>
        </fieldset>
        <button type="submit" disabled={pending}>{pending ? "Đang ghi nhận…" : submitted ? "Thử lại cùng nội dung" : "Xác nhận sử dụng"}</button>
      </form>)}
    </State>
    {error && <AlertPopup>{error}</AlertPopup>}
  </section>;
}

function WorkCustody({ branch, revision, saved }: { branch: number; revision: number; saved: () => void }) {
  const allocations = useQuery<SupplyAllocation[]>(`supplies/allocations?branchId=${branch}`, revision);
  return <details><summary>Nhận và trả vật tư cá nhân</summary>
    <MaterialHandovers branch={branch} revision={revision} saved={saved} />
    <State {...allocations} retry={saved}>{allocations.data?.filter(a => a.status !== "CLOSED").flatMap(a => a.items).map(balance => <p key={balance.balanceId}>{balance.name} · Còn giữ {supplyQuantity(balance.remaining)} <RequestMaterialReturn balance={balance} saved={saved} /></p>)}</State>
    <MaterialReturns branch={branch} revision={revision} />
  </details>;
}
