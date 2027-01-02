import { useEffect, useState } from "react";
import { timestamp, type Row } from "./api";
import { instant } from "./date-display";
import { detailText } from "./detail-text";
import "./material-request-summary.css";
import { Badge, label, personName } from "./ui";
import { documentNumber } from "./inventory-document-model";

const statuses = ["PENDING_APPROVAL", "APPROVED", "PARTIALLY_ISSUED", "FULLY_ISSUED", "COMPLETED",
  "NEEDS_INFORMATION", "DRAFT", "REJECTED", "CANCELLED", "REMAINDER_CLOSED"];

export function materialStatusFilter(kind: string) {
  const value = new URLSearchParams(location.hash.split("?")[1]).get("status") || "";
  return kind === "MATERIAL_REQUEST" && statuses.includes(value) ? value : "";
}

export function MaterialStatuses() {
  return statuses.map(status => <option key={status} value={status}>{label(status)}</option>);
}

export function waitStart(row: Row) {
  const time = row.submittedAt || row.createdAt;
  return time ? instant(time) : 0;
}

const requestType = (row: Row) => row.receivingRoomId ? "Cấp phòng" : row.initial === true ? "Đầu ca"
  : row.initial === false ? "Bổ sung giữa ca" : row.workRequest ? "Vật tư bảo trì" : "Yêu cầu vật tư";

/** How long a request has waited for approval; nothing once it is decided. */
function RequestWait({ row }: { row: Row }) {
  const started = waitStart(row);
  const waiting = row.status === "PENDING_APPROVAL" && !!started;
  const due = started + 4 * 60 * 60000;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!waiting) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 60000);
    const remaining = due - Date.now();
    const deadline = remaining > 0 ? window.setTimeout(tick, remaining) : undefined;
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(deadline);
    };
  }, [waiting, due]);
  if (!waiting) return null;
  const minutes = Math.max(0, Math.floor((now - started) / 60000));
  return <>
    <small>Chờ {minutes >= 60 ? Math.floor(minutes / 60) + " giờ " : ""}{minutes % 60} phút</small>
    <small>
      {now >= due && <><Badge value="OVERDUE" />{" "}</>}
      Hạn duyệt {timestamp(new Date(due).toISOString())}
    </small>
  </>;
}

function RequestRejection({ row }: { row: Row }) {
  return row.rejectedBy
    ? <small>Thủ kho {row.rejectedBy} từ chối · {timestamp(row.rejectedAt)} · {row.rejectionReason}</small>
    : null;
}

export function MaterialRequestHeadings() {
  return <><th>Mã chứng từ</th><th>Yêu cầu</th><th>Người gửi</th><th>Nội dung</th></>;
}

/** One column per fact, in the order of MaterialRequestHeadings. */
export function MaterialRequestCells({ row }: { row: Row }) {
  const reason = detailText(row.reason);
  const place = [row.shiftName, row.floor, row.room && `Phòng ${row.room}`]
    .filter(part => part && !reason?.includes(part)).join(" · ");
  return <>
    <td data-label="Mã chứng từ"><strong>{documentNumber(row)}</strong></td>
    <td data-label="Yêu cầu">{requestType(row)}</td>
    <td data-label="Người gửi">{personName(row.requester, row.createdBy)}</td>
    <td data-label="Nội dung">{[reason, place].filter(Boolean).join(" · ") || "—"}</td>
  </>;
}

/** Waiting time and rejection belong with the status they explain. */
export function MaterialRequestStatusNote({ row }: { row: Row }) {
  return <><RequestWait row={row} /><RequestRejection row={row} /></>;
}

export default function MaterialRequestSummary({ row, titled = false }: {row: Row; titled?: boolean}) {
  return <>
    {!titled && <strong>{documentNumber(row)} · {personName(row.requester, row.createdBy)}</strong>}
    <small>{[requestType(row), !titled && row.shiftName, row.floor, row.room && `Phòng ${row.room}`].filter(Boolean).join(" · ")}</small>
    <small>{row.submittedAt ? "Gửi " : "Tạo "}{timestamp(row.submittedAt || row.createdAt)}</small>
    <RequestWait row={row} />
    <RequestRejection row={row} />
  </>;
}
