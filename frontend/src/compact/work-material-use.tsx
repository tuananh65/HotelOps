import { useEffect, useRef, useState, type RefObject } from "react";
import { api, ApiError } from "./api";
import { AlertPopup } from "./alert-popup";
import { State, useQuery } from "./ui";
import WorkMaterialRequests, { awaitingReceipt, materialsHandedOver, type WorkRequest } from "./work-material-requests";
import { supplyMessage, supplyQuantity } from "./supply-api";
import { MaterialAction } from "./material-handovers";
import { wholeStep } from "./whole-number";

type Materials = {
  branchId: number;
  items: { itemId: number; name: string; unit: string; categoryCode: string }[];
  requests: WorkRequest[];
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

function MaintenanceRequest({ workId, items, request, close, saved }: {
  workId: number;
  items: Materials["items"];
  /** Saved draft or returned request being corrected. */
  request?: WorkRequest;
  close: () => void;
  saved: () => void;
}) {
  const [quantities, setQuantities] = useState<Record<number, number | "">>(() =>
    Object.fromEntries((request?.lines ?? []).map(line => [line.itemId, line.quantity])));
  const materials = items.filter(item => item.categoryCode === "MAINTENANCE");
  const lines = materials.map(({ itemId }) => ({ itemId, quantity: Number(quantities[itemId] ?? 0) }))
    .filter(line => line.quantity > 0);
  const invalid = materials.some(({ itemId }) => {
    const value = quantities[itemId] ?? 0;
    return value === "" || !Number.isSafeInteger(value) || value < 0;
  });
  return (
    <MaterialAction
      title={request ? `Sửa yêu cầu #${request.documentId}` : "Yêu cầu vật tư cho công việc"}
      path={`supplies/work/${workId}/requests${request ? `/${request.documentId}` : ""}`}
      method={request ? "PUT" : "POST"}
      confirmLabel="Gửi yêu cầu"
      secondaryLabel={request ? "Lưu" : "Lưu nháp"}
      disabled={invalid || lines.length === 0}
      body={(_, draft) => request
        ? { rowVersion: request.rowVersion, lines, submit: !draft }
        : draft ? { lines, draft } : { lines }}
      close={close}
      saved={saved}
    >
      {request?.status === "NEEDS_INFORMATION" && request.note && <p role="status"><strong>Cần bổ sung:</strong> {request.note}</p>}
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
  const [requesting, setRequesting] = useState<WorkRequest | true | null>(null);
  const requests = query.data?.requests ?? [];
  const latest = requests[0];
  const body = useRef<HTMLDivElement>(null);
  // Whatever moved last is listed first, so bring it back into view when it moves.
  const step = latest ? `${latest.documentId}:${latest.status}` : "";
  useEffect(() => { body.current?.scrollTo?.({ top: 0 }); }, [step]);
  const waiting = requests.some(row => ["PENDING_APPROVAL", "APPROVED", "PARTIALLY_ISSUED"].includes(row.status));
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => {
      // Never refresh underneath someone who is filling in a form.
      if (document.visibilityState === "visible" && !document.activeElement?.matches("input, textarea, select"))
        setRevision(n => n + 1);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [waiting]);
  const [additional, setAdditional] = useState(draft.additional);
  const refresh = () => { setRevision(n => n + 1); saved(); };
  // Counting use only makes sense for goods in hand: nothing is shown before the first handover.
  const handedOver = query.data?.confirmed || requests.some(materialsHandedOver);
  const holding = !!query.data?.holdings?.length || requests.some(awaitingReceipt);
  const usage = <State {...query} retry={() => setRevision(n => n + 1)}>
    {query.data?.confirmed && !additional ? <><p>Đã ghi nhận vật tư cho công việc này.</p><button type="button" data-cleaning-continuation={canContinueAfterShift ? "true" : undefined} onClick={() => { draft.payload = null; setSubmitted(false); draft.additional = true; draft.values = {}; setValues({}); setAdditional(true); }}>Ghi nhận sử dụng phát sinh</button></> : query.data && <form data-cleaning-continuation={canContinueAfterShift ? "true" : undefined} onSubmit={async event => {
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
            <input name={`room-${row.itemId}`} type="number" min="0" step={1} value={values[`room-${row.itemId}`] ?? "0"} onChange={event => change(`room-${row.itemId}`, event.target.value)} required />
          </label>)}
          {query.data.holdings.map(row => <label key={row.balanceId}>
            {row.itemName} · Khả dụng {supplyQuantity(row.available)} · Thực dùng
            <input name={`use-${row.balanceId}`} aria-label={`Thực dùng ${row.itemName}`} type="number" min="0" max={row.available} step={wholeStep(row.available)} value={values[`use-${row.balanceId}`] ?? "0"} onChange={event => change(`use-${row.balanceId}`, event.target.value)} required />
          </label>)}
          {!query.data.holdings.length && <p>Chưa có vật tư tiêu hao đã nhận. Nếu công việc cần vật tư, gửi yêu cầu và xác nhận nhận trước khi sử dụng.</p>}
          <label>{additional ? "Lý do sử dụng phát sinh" : "Ghi chú"}<textarea name="note" maxLength={1000} value={values.note ?? ""} onChange={event => change("note", event.target.value)} required={additional} /></label>
        </fieldset>
        <button type="submit" disabled={pending}>{pending ? "Đang ghi nhận…" : submitted ? "Thử lại cùng nội dung" : "Xác nhận sử dụng"}</button>
      </form>}
  </State>;
  return <section className="panel work-materials">
    <header className="work-materials-heading">
      {!requestOnly && <h3>Vật tư thực tế sử dụng</h3>}
      {query.data && <button type="button" onClick={() => setRequesting(true)}>Yêu cầu vật tư cho công việc</button>}
    </header>
    <div className="work-materials-body" ref={body} tabIndex={requests.length ? 0 : undefined} role="region" aria-label="Tiến độ yêu cầu vật tư">
      {requests.length > 0 && <WorkMaterialRequests requests={requests} edit={setRequesting} refresh={refresh} workId={workId} />}
      {!requestOnly && query.data && (handedOver
        ? usage
        : holding && <details className="work-materials-holding"><summary>Vật tư đang giữ</summary>{usage}</details>)}
      {!query.data && <State {...query} retry={() => setRevision(n => n + 1)}>{null}</State>}
      {!!query.error && !!query.data && (requestOnly || !(handedOver || holding)) && <State {...query} retry={() => setRevision(n => n + 1)}>{null}</State>}
    </div>
    {requesting && <MaintenanceRequest
      workId={workId}
      items={query.data?.items ?? []}
      request={requesting === true ? undefined : requesting}
      close={() => setRequesting(null)}
      saved={() => { setRequesting(null); refresh(); }}
    />}
    {error && <AlertPopup>{error}</AlertPopup>}
  </section>;
}
