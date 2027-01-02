import { useRef, useState, type ReactNode } from "react";
import { action, api, ApiError, timestamp } from "./api";
import { AlertPopup } from "./alert-popup";
import { technicianMaterialLabels } from "./inventory-document-model";
import { MaterialReceipt, type Handover } from "./material-handovers";
import { supplyMessage, supplyQuantity } from "./supply-api";
import { Badge, ConfirmPopup, Dialog } from "./ui";

export type WorkRequest = {
  documentId: number;
  reason?: string;
  status: string;
  rowVersion?: string;
  changedAt?: string;
  changedBy?: string;
  /** Reason given with the last decision. */
  note?: string;
  lines?: { lineId: number; itemId: number; name: string; quantity: number; approved?: number | null; unit: string }[];
  handovers?: Handover[];
  /** Steps already taken, newest first. */
  history?: { id: number; type: string; at: string; reason?: string; actor?: string }[];
};

const outstanding = (request: WorkRequest) => request.handovers ?? [];
export const awaitingReceipt = (request: WorkRequest) => outstanding(request).length > 0;
/** Something from this request already reached the technician. */
export const materialsHandedOver = (request: WorkRequest) =>
  ["COMPLETED", "REMAINDER_CLOSED", "FULLY_ISSUED", "PARTIALLY_ISSUED"].includes(request.status) &&
  (!awaitingReceipt(request) || outstanding(request).some(row => row.lines.some(line => line.received > 0)));

// Requests received in full before the last step was recorded stay FULLY_ISSUED with nothing left to count.
const stage = (request: WorkRequest) =>
  request.status === "FULLY_ISSUED" && !awaitingReceipt(request) ? "COMPLETED" : request.status;

const steps: Record<string, string> = {
  CREATED: "DRAFT", SUBMIT: "PENDING_APPROVAL", "REQUEST-INFORMATION": "NEEDS_INFORMATION", APPROVE: "APPROVED",
  REJECT: "REJECTED", CANCEL: "CANCELLED", CLOSE: "REMAINDER_CLOSED", ISSUE_CONFIRMED: "FULLY_ISSUED", RECEIVED: "COMPLETED",
};
type Entry = { key: string; request: WorkRequest; status: string; at?: string; actor?: string; reason?: string; current: boolean };

/** One entry per status the request has been through; only the first one can still be acted on. */
function entries(request: WorkRequest): Entry[] {
  const taken = (request.history ?? []).filter(step => steps[step.type]);
  const past = taken
    // A request sent straight away was never a draft for the technician.
    .filter((step, index) => step.type !== "CREATED" || !index || Date.parse(taken[index - 1].at) - Date.parse(step.at) > 5000)
    .map(step => ({ key: `${request.documentId}:${step.id}`, request, status: steps[step.type], at: step.at, actor: step.actor, reason: step.reason, current: false }));
  const status = stage(request);
  const reached = past[0]?.status === status ? past.shift() : undefined;
  return [{ key: reached?.key ?? `${request.documentId}:${status}`, request, status, at: reached?.at ?? request.changedAt,
    actor: reached?.actor ?? request.changedBy, reason: request.note, current: true }, ...past];
}

const notices: Record<string, string> = {
  DRAFT: "Yêu cầu chưa được gửi cho thủ kho.",
  PENDING_APPROVAL: "Đã gửi thủ kho, đang chờ duyệt.",
  NEEDS_INFORMATION: "Thủ kho cần bạn bổ sung rồi gửi lại.",
  APPROVED: "Thủ kho đã duyệt và đang soạn hàng.",
  PARTIALLY_ISSUED: "Kho đã cấp một phần, phần còn lại đang chờ.",
  FULLY_ISSUED: "Kho đã cấp vật tư. Kiểm đếm rồi xác nhận đã nhận.",
  COMPLETED: "Bạn đã nhận đủ vật tư.",
  REJECTED: "Thủ kho đã từ chối yêu cầu.",
  CANCELLED: "Yêu cầu đã huỷ.",
  REMAINDER_CLOSED: "Thủ kho đã đóng phần chưa cấp.",
};

/** Every status change of the job's requests, newest first; the buttons sit on the current status of each request. */
export default function WorkMaterialRequests({ workId, requests, edit, refresh }: {
  workId: number;
  requests: WorkRequest[];
  edit: (request: WorkRequest) => void;
  refresh: () => void;
}) {
  const [command, setCommand] = useState<{ type: "submit" | "cancel"; request: WorkRequest; payload: object } | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [receiving, setReceiving] = useState<Handover | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const viewed = requests.find(request => request.documentId === viewing);

  async function run(next: NonNullable<typeof command>) {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setError("");
    try {
      if (next.type === "submit")
        await api(`supplies/work/${workId}/requests/${next.request.documentId}`, next.payload, "PUT");
      else await api(`documents/${next.request.documentId}/actions/cancel`, next.payload);
      setCommand(null);
      refresh();
    } catch (err) {
      setError(supplyMessage(err));
      // A refused command needs the current state; an uncertain one is retried with the same key.
      if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408) {
        setCommand(null);
        refresh();
      }
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  const submit = (request: WorkRequest) => {
    const next = command?.type === "submit" && command.request.documentId === request.documentId ? command
      : { type: "submit" as const, request, payload: action(request.rowVersion ?? "", { submit: true }) };
    setCommand(next);
    void run(next);
  };
  const cancel = (request: WorkRequest) => {
    setError("");
    setCommand({ type: "cancel", request, payload: action(request.rowVersion ?? "", { reason: "Nhân viên huỷ yêu cầu vật tư" }) });
  };
  const view = (request: WorkRequest) => <button type="button" onClick={() => setViewing(request.documentId)}>Xem</button>;

  function buttons(request: WorkRequest): ReactNode {
    const status = stage(request);
    if (["DRAFT", "NEEDS_INFORMATION"].includes(status)) return <>
      <button type="button" className="primary" disabled={pending} onClick={() => submit(request)}>
        {status === "DRAFT" ? "Gửi yêu cầu" : "Gửi lại"}
      </button>
      <button type="button" disabled={pending} onClick={() => edit(request)}>Sửa</button>
      <button type="button" className="work-action-danger" disabled={pending} onClick={() => cancel(request)}>Huỷ</button>
    </>;
    if (status === "PENDING_APPROVAL")
      return <button type="button" className="work-action-danger" disabled={pending} onClick={() => cancel(request)}>Huỷ yêu cầu</button>;
    if (awaitingReceipt(request)) return <>
      {outstanding(request).map(handover => (
        <button key={handover.documentId} type="button" className="primary" onClick={() => setReceiving(handover)}>
          Xác nhận đã nhận{outstanding(request).length > 1 && ` · phiếu #${handover.documentId}`}
        </button>
      ))}
      {status !== "FULLY_ISSUED" && view(request)}
    </>;
    return ["REJECTED", "CANCELLED"].includes(status) ? null : view(request);
  }

  const timeline = requests.flatMap(entries).sort((a, b) => Date.parse(b.at ?? "") - Date.parse(a.at ?? "") || 0);
  return <>
    {timeline.map(({ key, request, status, at, actor, reason, current }, index) => {
      const actions = current && buttons(request);
      const explained = ["REJECTED", "NEEDS_INFORMATION", "CANCELLED", "REMAINDER_CLOSED"].includes(status) && reason;
      return (
        <article key={key} className={`work-material-request${index ? "" : " is-latest"}${current ? "" : " is-past"}`} aria-label={`Yêu cầu #${request.documentId} · ${technicianMaterialLabels[status]}`}>
          <div className="work-material-request-status">
            <Badge value={status} text={technicianMaterialLabels[status]} />
            <small>{[`Yêu cầu #${request.documentId}`, at && timestamp(at), actor].filter(Boolean).join(" · ")}</small>
          </div>
          {(current || explained) && <p role={index ? undefined : "status"}>{current && notices[status]}{explained && <> <strong>Lý do:</strong> {explained}</>}</p>}
          {actions && <div className="toolbar">{actions}</div>}
          {current && !!request.lines?.length && <ul>{request.lines.map(line => (
            <li key={line.lineId}>{line.name} · Yêu cầu {supplyQuantity(line.quantity)} {line.unit}</li>
          ))}</ul>}
        </article>
      );
    })}
    {command?.type === "cancel" && (
      <ConfirmPopup title="Huỷ yêu cầu vật tư" pending={pending} cancel={() => { if (!locked.current) setCommand(null); }} confirm={() => void run(command)}>
        <p>Huỷ yêu cầu #{command.request.documentId}? Thủ kho sẽ không xử lý yêu cầu này nữa.</p>
      </ConfirmPopup>
    )}
    {error && <AlertPopup>{error}</AlertPopup>}
    {receiving && <MaterialReceipt handover={receiving} prefill
      reload={() => { setReceiving(null); refresh(); }}
      close={() => setReceiving(null)}
      saved={() => { setReceiving(null); refresh(); }} />}
    {viewed && (
      <Dialog title={`Yêu cầu vật tư #${viewed.documentId}`} close={() => setViewing(null)}>
        <p><Badge value={stage(viewed)} text={technicianMaterialLabels[stage(viewed)]} /> {notices[stage(viewed)]}</p>
        {viewed.changedAt && <p>Cập nhật {timestamp(viewed.changedAt)}{viewed.changedBy && ` · ${viewed.changedBy}`}</p>}
        <div className="table-scroll">
          <table className="mobile-records">
            <thead><tr><th>Vật tư</th><th>Yêu cầu</th><th>Được duyệt</th></tr></thead>
            <tbody>{viewed.lines?.map(line => (
              <tr key={line.lineId}>
                <td data-label="Vật tư">{line.name}<small>{line.unit}</small></td>
                <td data-label="Yêu cầu">{supplyQuantity(line.quantity)}</td>
                <td data-label="Được duyệt">{line.approved == null ? "—" : supplyQuantity(line.approved)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Dialog>
    )}
  </>;
}
