import { useRef, useState, type ReactNode } from "react";
import { api, timestamp, type Row } from "./api";
import { AlertPopup } from "./alert-popup";
import { ConfirmationActions, Dialog, State, useQuery } from "./ui";
import {
  supplyMessage,
  supplyQuantity,
  type SupplyBalance,
} from "./supply-api";

type Handover = {
  documentId: number;
  documentNo: string;
  postedAt: string;
  lines: {
    lineId: number;
    itemId: number;
    issued: number;
    received: number;
    outstanding: number;
  }[];
};
type MaterialReturn = {
  returnId: number;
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
const conditions: Record<string, string> = {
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
  path,
  body,
  children,
  close,
  saved,
}: {
  title: string;
  path: string;
  body: (data: FormData) => object;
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
          if (locked.current) return;
          payload.current ??= {
            ...body(new FormData(event.currentTarget)),
            operationKey: crypto.randomUUID(),
          };
          locked.current = true;
          setPending(true);
          setSubmitted(true);
          setError("");
          try {
            await api(path, payload.current);
            saved();
          } catch (err) {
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
        <ConfirmationActions pending={pending} cancel={close} />
      </form>
      {error && <AlertPopup>{error}</AlertPopup>}
    </Dialog>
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
  const [selected, setSelected] = useState<Handover | null>(null);
  const query = useQuery<Handover[]>(
    `supplies/handovers?branchId=${branch}`,
    revision + refresh,
  );
  const options = useQuery(`workspace/options?branchId=${branch}`);
  const name = (id: number) =>
    options.data?.items?.find((item: Row) => item.itemId === id)?.name ||
    `Vật tư ${id}`;
  return (
    <section>
      <h3>Vật tư chờ nhận thực tế</h3>
      <p>
        Kiểm đếm trước khi xác nhận. Chỉ số lượng thực nhận mới
        được dùng; nhập theo đơn vị cơ sở.
      </p>
      <button type="button" onClick={() => setRefresh((n) => n + 1)}>
        Tải lại bàn giao
      </button>
      <State {...query} retry={() => setRefresh((n) => n + 1)}>
        {(query.data || []).map((row) => (
          <details key={row.documentId}>
            <summary>
              Phiếu xuất #{row.documentId} · {timestamp(row.postedAt)}
            </summary>
            <div className="table-scroll">
              <table>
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
                      <td>{name(line.itemId)}</td>
                      <td>{supplyQuantity(line.issued)}</td>
                      <td>{supplyQuantity(line.received)}</td>
                      <td>{supplyQuantity(line.outstanding)}</td>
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
        {!query.data?.length && <p>Không còn phiếu chờ nhận.</p>}
      </State>
      {selected && (
        <MaterialAction
          title={`Nhận vật tư · #${selected.documentId}`}
          path={`supplies/handovers/${selected.documentId}/receive`}
          close={() => setSelected(null)}
          saved={() => {
            setSelected(null);
            setRefresh((n) => n + 1);
            saved();
          }}
          body={(data) => ({
            lines: selected.lines.map((line) => ({
              lineId: line.lineId,
              quantity: Number(data.get(`line-${line.lineId}`)),
            })),
            discrepancyReason: String(data.get("reason") || "").trim() || null,
          })}
        >
          {selected.lines.map((line) => (
            <label key={line.lineId}>
              {name(line.itemId)} · Chưa nhận {supplyQuantity(line.outstanding)}
              <input
                aria-label={`Thực nhận ${name(line.itemId)}`}
                name={`line-${line.lineId}`}
                type="number"
                min={0}
                max={line.outstanding}
                step="0.0001"
                defaultValue={line.outstanding === 0 ? 0 : undefined}
                required
              />
            </label>
          ))}
          <label>
            Lý do chênh lệch (bắt buộc khi chưa nhận đủ)
            <textarea name="reason" maxLength={1000} />
          </label>
        </MaterialAction>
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
              min="0.0001"
              step="0.0001"
              max={balance.remaining - balance.reserved}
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
        {Object.entries(conditions)
          .filter(([code]) => initial === "GOOD" || code !== "GOOD")
          .map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
      </select>
    </label>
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
  const query = useQuery<MaterialReturn[]>(
    `supplies/returns?branchId=${branch}`,
    revision + refresh,
  );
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
                    : "Chờ đếm · còn " + supplyQuantity(row.quantity - row.confirmed)}</td>
                  <td data-label="Tình trạng đề nghị">{conditions[row.condition] || row.condition}</td>
                  <td data-label="Lý do">{row.reason}</td>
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
              min="0.0001"
              step="0.0001"
              max={selected.quantity - selected.confirmed}
              required
            />
          </label>
          <Condition initial={selected.condition} />
        </MaterialAction>
      )}
    </details>
  );
}
