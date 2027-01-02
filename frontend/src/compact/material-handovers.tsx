import { remainderRange, wholeStep } from "./whole-number";
import { useRef, useState, type ReactNode } from "react";
import { api, ApiError, timestamp, type Row } from "./api";
import "./material-returns.css";
import { AlertPopup } from "./alert-popup";
import { useAuth } from "./auth";
import { calendarDate } from "./date-display";
import { Badge, ConfirmationActions, Dialog, State, useQuery } from "./ui";
import {
  supplyMessage,
  supplyQuantity,
  type SupplyBalance,
} from "./supply-api";

export type Handover = {
  documentId: number;
  documentNo: string;
  sourceDocumentId?: number;
  postedAt: string;
  lines: {
    lineId: number;
    itemId: number;
    itemName?: string;
    issued: number;
    received: number;
    outstanding: number;
  }[];
};
export type MaterialReturn = {
  returnId: number;
  createdAt?: string;
  assignmentId?: number | null;
  shiftName?: string | null;
  workDate?: string | null;
  positionId?: number | null;
  balanceId: number;
  quantity: number;
  confirmed: number;
  condition: string;
  reason: string;
  userId: number;
  employee?: string;
  itemName: string;
  shiftClosed?: boolean;
  canConfirm: boolean;
};
export const conditions: Record<string, string> = {
  GOOD: "Tốt",
  DAMAGED: "Hỏng",
  DIRTY: "Bẩn",
  EXPIRED: "Hết hạn",
  QUARANTINED: "Cách ly",
};

// Freeze the complete request after first submission: an uncertain response must
// be retried with the same key AND quantities. Each successful form is unmounted.
export function MaterialAction({
  title,
  confirmLabel,
  path,
  body,
  validate,
  onReceiptConflict,
  disabled = false,
  method = "POST",
  secondaryLabel,
  children,
  close,
  saved,
}: {
  title: string;
  confirmLabel?: string;
  method?: "POST" | "PUT";
  /** Second way to submit the same form, such as saving a draft. */
  secondaryLabel?: string;
  path: string;
  body: (data: FormData, secondary: boolean) => object;
  validate?: (data: FormData) => string | undefined;
  onReceiptConflict?: () => void;
  disabled?: boolean;
  children: ReactNode;
  close: () => void;
  saved: () => void;
}) {
  const payload = useRef<object | null>(null);
  const locked = useRef(false);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog
      title={title}
      close={() => {
        if (!locked.current) close();
      }}
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (locked.current || (disabled && !payload.current)) return;
          if (!payload.current) {
            const data = new FormData(event.currentTarget);
            const problem = validate?.(data);
            if (problem) {
              setError(problem);
              return;
            }
            const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
            payload.current = { ...body(data, submitter?.value === "secondary"), operationKey: crypto.randomUUID() };
          }
          locked.current = true;
          setPending(true);
          setSubmitted(true);
          setError("");
          try {
            await api(path, payload.current, method);
            saved();
          } catch (err) {
            if (onReceiptConflict && err instanceof ApiError && err.status === 409 &&
                err.code === "RECEIPT_EXCEEDS_OUTSTANDING") {
              payload.current = null;
              setSubmitted(false);
              onReceiptConflict();
              setError("Số lượng chưa nhận đã thay đổi. Kiểm tra lại từng dòng trước khi xác nhận.");
              return;
            }
            if (err instanceof ApiError && [400, 422].includes(err.status)) {
              payload.current = null;
              setSubmitted(false);
            }
            setError(supplyMessage(err));
          } finally {
            locked.current = false;
            setPending(false);
          }
        }}
      >
        <fieldset disabled={submitted || pending}>{children}</fieldset>
        {submitted && (
          <p>
            Thử lại giữ nguyên số lượng và mã yêu cầu. Nếu đóng khi chưa rõ kết
            quả, tải lại danh sách để kiểm tra trước khi tạo yêu cầu khác.
          </p>
        )}
        <ConfirmationActions confirmLabel={confirmLabel} pending={pending} disabled={disabled && !submitted} cancel={close}>
          {secondaryLabel && !submitted && (
            <button type="submit" value="secondary" disabled={pending || disabled}>{secondaryLabel}</button>
          )}
        </ConfirmationActions>
      </form>
      {error && <AlertPopup>{error}</AlertPopup>}
    </Dialog>
  );
}

function ReceiptQuantity({ line, name, prefill, reasonRef }: {
  line: Handover["lines"][number];
  name: string;
  prefill: boolean;
  reasonRef: (element: HTMLTextAreaElement | null) => void;
}) {
  const [edited, setEdited] = useState<string>();
  const [reason, setReason] = useState("");
  const initial = prefill || line.outstanding === 0 ? line.outstanding : "";
  const quantity = edited ?? initial;
  return (
    <>
      <label>
        {name} · Chưa nhận {supplyQuantity(line.outstanding)}
        <input
          aria-label={`Thực nhận ${name}`}
          name={`line-${line.lineId}`}
          type="number"
          min={0}
          max={line.outstanding}
          step={wholeStep(line.outstanding)}
          value={quantity}
          onChange={event => setEdited(event.target.value)}
          required
        />
      </label>
      {quantity !== "" && Number(quantity) < line.outstanding && (
        <label>
          Lý do chênh lệch · {name} (bắt buộc)
          <textarea ref={reasonRef} name="reason" maxLength={2000} value={reason}
            onChange={event => setReason(event.target.value)} />
        </label>
      )}
    </>
  );
}

export function MaterialReceipt({ handover, name = (line) => line.itemName || "Chưa có tên vật tư", prefill, loading = false, failed = false, reload, close, saved }: {
  handover: Handover;
  name?: (line: Handover["lines"][number]) => string;
  prefill: boolean;
  loading?: boolean;
  failed?: boolean;
  reload: () => void;
  close: () => void;
  saved: () => void;
}) {
  const reasons = useRef(new Map<number, HTMLTextAreaElement>());
  return (
    <MaterialAction
      title={`Nhận vật tư · #${handover.documentId}`}
      path={`supplies/handovers/${handover.documentId}/receive`}
      onReceiptConflict={reload}
      disabled={loading || failed}
      validate={(data) => {
        const short = handover.lines.find(line =>
          Number(data.get(`line-${line.lineId}`)) < line.outstanding &&
          !reasons.current.get(line.lineId)?.value.trim(),
        );
        if (short) {
          reasons.current.get(short.lineId)?.focus();
          return `Vui lòng nhập lý do chênh lệch vì chưa nhận đủ ${name(short)}.`;
        }
      }}
      close={close}
      saved={saved}
      body={(data) => {
        const multiple = reasons.current.size > 1;
        const lines = handover.lines.map(({ lineId }) => {
          const quantity = Number(data.get(`line-${lineId}`));
          const discrepancyReason = reasons.current.get(lineId)?.value.trim();
          return multiple && discrepancyReason
            ? { lineId, quantity, discrepancyReason }
            : { lineId, quantity };
        });
        return { lines, discrepancyReason: multiple ? null : String(data.get("reason") || "").trim() || null };
      }}
    >
      {loading && <p role="status">Đang tải lại số lượng chưa nhận…</p>}
      {failed && (
        <button type="button" onClick={reload}>
          Tải lại số lượng chưa nhận
        </button>
      )}
      {handover.lines.map((line) => (
        <ReceiptQuantity
          key={`${line.lineId}-${line.outstanding === 0}`}
          line={line}
          name={name(line)}
          prefill={prefill}
          reasonRef={element => {
            if (element) reasons.current.set(line.lineId, element);
            else reasons.current.delete(line.lineId);
          }}
        />
      ))}
    </MaterialAction>
  );
}

export default function MaterialHandovers({
  branch,
  revision = 0,
  saved,
}: {
  branch: number;
  revision?: number;
  saved: () => void;
}) {
  const [refresh, setRefresh] = useState(0);
  const [opened, setSelected] = useState<Handover | null>(null);
  const { profile } = useAuth();
  const housekeeping = profile.roles.some(role => role.branchId === branch && role.code === "HK_STAFF");
  const query = useQuery<Handover[]>(
    `supplies/handovers?branchId=${branch}`,
    revision + refresh,
  );
  const missingNames = query.data?.some(row => row.lines.some(line => !line.itemName));
  const options = useQuery(missingNames ? `workspace/options?branchId=${branch}` : null);
  // Keep the form mounted during a failed refresh so valid counts and the reason survive.
  const selected = query.data
    ? query.data.find(row => row.documentId === opened?.documentId)
    : opened;
  const name = (line: Handover["lines"][number]) =>
    line.itemName || options.data?.items?.find((item: Row) => item.itemId === line.itemId)?.name ||
    "Chưa có tên vật tư";
  const handovers = (query.data || []).filter(
    row => !housekeeping || row.lines.some(line => line.outstanding > 0),
  );
  if (housekeeping && !handovers.length && !selected && !query.error) return null;
  return (
    <section>
      {!housekeeping && (
        <>
          <h3>Vật tư chờ nhận thực tế</h3>
          <p>
            Kiểm đếm trước khi xác nhận. Chỉ số lượng thực nhận mới
            được dùng; nhập theo đơn vị cơ sở.
          </p>
          <button type="button" onClick={() => setRefresh((n) => n + 1)}>
            Tải lại bàn giao
          </button>
        </>
      )}
      <State {...query} loading={!housekeeping && query.loading} retry={() => setRefresh((n) => n + 1)}>
        {handovers.map((row) => (
          <details key={row.documentId}>
            <summary>
              Phiếu xuất #{row.documentId} · {timestamp(row.postedAt)}
            </summary>
            <div className="table-scroll">
              <table className="request-stock">
                <thead>
                  <tr>
                    <th>Vật tư</th>
                    <th>Kho đã xuất</th>
                    <th>Đã nhận</th>
                    <th>Chưa nhận</th>
                  </tr>
                </thead>
                <tbody>
                  {row.lines.map((line) => (
                    <tr key={line.lineId}>
                      <td>{name(line)}</td>
                      <td data-label="Kho đã xuất">{supplyQuantity(line.issued)}</td>
                      <td data-label="Đã nhận">{supplyQuantity(line.received)}</td>
                      <td data-label="Chưa nhận">{supplyQuantity(line.outstanding)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {row.lines.some((line) => line.outstanding > 0) && (
              <button type="button" onClick={() => setSelected(row)}>
                Xác nhận thực nhận
              </button>
            )}
          </details>
        ))}
        {!housekeeping && !handovers.length && <p>Không còn phiếu chờ nhận.</p>}
      </State>
      {selected && (
        <MaterialReceipt
          key={selected.documentId}
          handover={selected}
          name={name}
          prefill={housekeeping}
          loading={query.loading}
          failed={!!query.error}
          reload={() => setRefresh((n) => n + 1)}
          close={() => setSelected(null)}
          saved={() => {
            setSelected(null);
            setRefresh((n) => n + 1);
            saved();
          }}
        />
      )}
    </section>
  );
}

export function RequestMaterialReturn({
  balance,
  saved,
}: {
  balance: SupplyBalance;
  saved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  return (
    <>
      <button
        type="button"
        disabled={balance.remaining - balance.reserved <= 0}
        onClick={() => setOpen(true)}
      >
        Đề nghị trả
      </button>
      {notice && <span role="status">{notice}</span>}
      {open && (
        <MaterialAction
          title={`Đề nghị trả · ${balance.name}`}
          path="supplies/returns"
          close={() => setOpen(false)}
          saved={() => {
            setOpen(false);
            setNotice("Đã gửi, chờ thủ kho xác nhận nhận trả.");
            saved();
          }}
          body={(data) => ({
            balanceId: balance.balanceId,
            quantity: Number(data.get("quantity")),
            condition: data.get("condition"),
            reason: String(data.get("reason") || "").trim(),
          })}
        >
          <p>
            Đề nghị chưa làm giảm số đang giữ hoặc tăng tồn kho. Thủ kho xác
            nhận số lượng và tình trạng thực nhận. Số lượng theo đơn vị cơ sở.
          </p>
          <label>
            Số lượng trả
            <input
              name="quantity"
              type="number"
              {...remainderRange(balance.remaining - balance.reserved)}
              required
            />
          </label>
          <Condition />
          <label>
            Lý do trả
            <textarea name="reason" required maxLength={1000} />
          </label>
        </MaterialAction>
      )}
    </>
  );
}

export function RequestReusableReturn({ branch, item, saved }: {
  branch: number;
  item: { positionId: number; name: string; status: string; quantity: number };
  saved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const options = useQuery(`workspace/options?branchId=${branch}`);
  return <>
    <button type="button" onClick={() => setOpen(true)} disabled={item.quantity <= 0}>Đề nghị trả</button>
    {open && <MaterialAction title={`Trả đồ tái sử dụng · ${item.name}`} path="supplies/returns" close={() => setOpen(false)} saved={() => { setOpen(false); saved(); }} body={data => ({
      balanceId: 0, positionId: item.positionId, warehouseId: Number(data.get("warehouse")),
      quantity: Number(data.get("quantity")), condition: String(data.get("condition")), reason: String(data.get("reason") || "").trim(),
    })}>
      <label>Kho nhận<select name="warehouse" required defaultValue=""><option value="">Chọn kho</option>{(options.data?.warehouses || []).map((w: Row) => <option key={w.warehouseId} value={w.warehouseId}>{w.name}</option>)}</select></label>
      <label>Số lượng trả<input name="quantity" type="number" min="1" step="1" max={item.quantity} required /></label>
      <Condition initial={item.status === "STAFF_HOLDING" ? "GOOD" : item.status} />
      <label>Lý do<textarea name="reason" required maxLength={1000} /></label>
    </MaterialAction>}
  </>;
}

function Condition({ initial = "GOOD" }: { initial?: string }) {
  return (
    <label>
      Tình trạng
      <select name="condition" defaultValue={initial}>
        <ConditionOptions initial={initial} />
      </select>
    </label>
  );
}

const ConditionOptions = ({ initial }: { initial: string }) =>
  Object.entries(conditions)
    .filter(([code]) => initial === "GOOD" || code !== "GOOD")
    .map(([code, label]) => <option key={code} value={code}>{label}</option>);

export const outstandingReturn = (row: MaterialReturn) =>
  Number((row.quantity - row.confirmed).toFixed(4));

export const returnShift = (row: MaterialReturn) =>
  [row.shiftName, calendarDate(row.workDate)].filter(Boolean).join(" · ");

export function ShiftReturnCount({ rows, close }: {
  rows: MaterialReturn[];
  close: () => void;
}) {
  const locked = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<number[]>([]);
  const [uncertain, setUncertain] = useState(false);
  const [counted, setCounted] = useState(false);
  const attempt = useRef<FormData | null>(null);
  const [keys] = useState(() => new Map(rows.map(row => [row.returnId, crypto.randomUUID()])));
  function dismiss() {
    if (!locked.current) close();
  }
  return (
    <Dialog title={rows[0].shiftName ? "Phiếu kiểm kê cuối ca" : "Nhận trả vật tư"} className="return-count" close={dismiss}>
      <dl>
        <div><dt>Nhân viên</dt><dd>{rows[0].employee || "Nhân viên #" + rows[0].userId}</dd></div>
        {rows[0].shiftName && <div><dt>Ca làm</dt><dd>{rows[0].shiftName}</dd></div>}
        {rows[0].workDate && <div><dt>Ngày</dt><dd>{calendarDate(rows[0].workDate)}</dd></div>}
      </dl>
      <form onSubmit={async event => {
        event.preventDefault();
        if (locked.current || !counted) return;
        const data = attempt.current ?? new FormData(event.currentTarget);
        const counts = rows.filter(row => !saved.includes(row.returnId) && Number(data.get(`qty-${row.returnId}`)) > 0);
        if (!counts.length) {
          setError("Nhập số lượng thực nhận cho ít nhất một vật tư.");
          return;
        }
        locked.current = true;
        setPending(true);
        setError("");
        try {
          // Each line commits independently. Resume on the first unconfirmed line.
          for (const row of counts) {
            await api(`supplies/returns/${row.returnId}/confirm`, {
              operationKey: keys.get(row.returnId),
              quantity: Number(data.get(`qty-${row.returnId}`)),
              condition: String(data.get(`condition-${row.returnId}`)),
            });
            setSaved(ids => [...ids, row.returnId]);
          }
          close();
        } catch (err) {
          if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408) {
            attempt.current = null;
            setUncertain(false);
            setCounted(false);
          } else {
            attempt.current = data;
            setUncertain(true);
          }
          setError(supplyMessage(err));
        } finally {
          locked.current = false;
          setPending(false);
        }
      }}>
        <table>
          <thead><tr><th>Tên</th><th>Trả</th><th>Thực nhận</th><th>Tình trạng</th></tr></thead>
          <tbody onChange={() => setCounted(false)}>
            {rows.map(row => {
              const left = outstandingReturn(row);
              const locked = pending || uncertain || saved.includes(row.returnId);
              return (
                <tr key={row.returnId}>
                  <td>{row.itemName}{saved.includes(row.returnId) && <small>Đã ghi nhận</small>}</td>
                  <td>{supplyQuantity(left)}</td>
                  <td>
                    <input type="number" name={`qty-${row.returnId}`} aria-label={`Thực nhận ${row.itemName}`}
                      required min={0} step={wholeStep(left)} max={left} defaultValue={left} disabled={locked} />
                  </td>
                  <td>
                    <select name={`condition-${row.returnId}`} aria-label={`Tình trạng ${row.itemName}`}
                      defaultValue={row.condition} disabled={locked}>
                      <ConditionOptions initial={row.condition} />
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <label className="return-count-check">
          <input type="checkbox" required checked={counted} disabled={pending || uncertain}
            onChange={event => setCounted(event.target.checked)} />
          Tôi đã kiểm đếm thực tế và kiểm tra tình trạng tất cả vật tư ghi nhận lần này.
        </label>
        {uncertain && <p role="status">Chưa rõ kết quả. Thử lại sẽ giữ nguyên số lượng và mã thao tác.</p>}
        <ConfirmationActions pending={pending} disabled={!counted} cancel={dismiss} />
      </form>
      {error && <AlertPopup>{error}</AlertPopup>}
    </Dialog>
  );
}

export function MaterialReturns({
  branch,
  revision = 0,
  storekeeper = false,
}: {
  branch: number;
  revision?: number;
  storekeeper?: boolean;
}) {
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<MaterialReturn | null>(null);
  const [batch, setBatch] = useState<MaterialReturn[] | null>(null);
  const query = useQuery<MaterialReturn[]>(
    `supplies/returns?branchId=${branch}`,
    revision + refresh,
  );
  const groups = new Map<string, MaterialReturn[]>();
  if (storekeeper) {
    for (const row of query.data || []) {
      if (!row.assignmentId || !row.canConfirm || row.shiftClosed || row.confirmed >= row.quantity) continue;
      const key = `${row.userId}:${row.assignmentId}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(row);
    }
  }
  return (
    <details className="panel">
      <summary>
        {storekeeper
          ? "Nhận trả vật tư từ nhân viên"
          : "Đề nghị trả vật tư của tôi"}
      </summary>
      <p>
        Đã đề nghị và đã nhận trả là hai số lượng riêng. Chỉ xác nhận thực nhận
        mới ghi hoàn kho.
      </p>
      <button type="button" onClick={() => setRefresh((n) => n + 1)}>
        Tải lại đề nghị trả
      </button>
      <State {...query} retry={() => setRefresh((n) => n + 1)}>
        {Array.from(groups, ([key, rows]) => rows.length > 1 && (
          <button key={key} type="button" onClick={() => setBatch(rows)}>
            Xác nhận nhận đủ tất cả · {rows[0].employee || "Nhân viên #" + rows[0].userId} · {returnShift(rows[0])} ({rows.length})
          </button>
        ))}
        <div className="table-scroll">
          <table className="mobile-records">
            <thead>
              <tr>
                <th>Vật tư</th>
                <th>Đề nghị</th>
                <th>Đã nhận trả</th>
                <th>Kiểm đếm</th>
                <th>Tình trạng đề nghị</th>
                <th>Lý do</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {(query.data || []).map((row) => (
                <tr key={row.returnId}>
                  <td data-label="Vật tư">{row.itemName}{storekeeper && <small>{row.employee || "Nhân viên #" + row.userId}</small>}</td>
                  <td data-label="Đề nghị">{supplyQuantity(row.quantity)}</td>
                  <td data-label="Đã nhận trả">{supplyQuantity(row.confirmed)}</td>
                  <td data-label="Kiểm đếm">{row.shiftClosed ? "Đã đóng theo ca" : row.confirmed >= row.quantity
                    ? "Đã nhận đủ"
                    : "Chờ đếm · còn " + supplyQuantity(outstandingReturn(row))}</td>
                  <td data-label="Tình trạng đề nghị"><Badge value={row.condition} text={conditions[row.condition]} /></td>
                  <td data-label="Lý do">{row.shiftName ? `Trả cuối ca · ${returnShift(row)}` : row.reason}</td>
                  <td data-label="Thao tác">
                    {storekeeper &&
                      row.canConfirm &&
                      row.confirmed < row.quantity && (
                        <button type="button" onClick={() => setSelected(row)}>
                          Xác nhận nhận trả
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!query.data?.length && <p>Chưa có đề nghị trả vật tư.</p>}
      </State>
      {batch && <ShiftReturnCount rows={batch} close={() => {
        setBatch(null);
        setRefresh(n => n + 1);
      }} />}
      {selected && (
        <MaterialAction
          title={`Xác nhận nhận trả · ${selected.itemName}`}
          path={`supplies/returns/${selected.returnId}/confirm`}
          close={() => setSelected(null)}
          saved={() => {
            setSelected(null);
            setRefresh((n) => n + 1);
          }}
          body={(data) => ({
            quantity: Number(data.get("quantity")),
            condition: data.get("condition"),
          })}
        >
          <p>
            Xác nhận lượng nhận lần này theo đơn vị cơ sở; có thể nhận một phần.
            Đồ bẩn, hỏng, hết hạn hoặc cách ly không được đưa vào tồn khả dụng.
          </p>
          <label>
            Số lượng thực nhận
            <input
              name="quantity"
              type="number"
              {...remainderRange(outstandingReturn(selected))}
              required
            />
          </label>
          <Condition initial={selected.condition} />
        </MaterialAction>
      )}
    </details>
  );
}
