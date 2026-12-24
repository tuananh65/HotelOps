import { useEffect, useState } from "react";
import { timestamp, type Row } from "./api";
import { instant } from "./date-display";
import { Badge, label, personName } from "./ui";
import { documentNumber } from "./inventory-document-model";

const statuses = ["PENDING_APPROVAL", "APPROVED", "PARTIALLY_ISSUED", "FULLY_ISSUED",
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

export default function MaterialRequestSummary({ row, titled = false }: {row: Row; titled?: boolean}) {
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
  const minutes = Math.max(0, Math.floor((now - started) / 60000));
  const type = row.receivingRoomId ? "Cấp phòng" : row.initial === true ? "Đầu ca"
    : row.initial === false ? "Bổ sung giữa ca" : "Yêu cầu vật tư";
  return <>
    {!titled && <strong>{documentNumber(row)} · {personName(row.requester, row.createdBy)}</strong>}
    <small>{[type, !titled && row.shiftName, row.floor, row.room && `Phòng ${row.room}`].filter(Boolean).join(" · ")}</small>
    <small>
      {row.submittedAt ? "Gửi " : "Tạo "}{timestamp(row.submittedAt || row.createdAt)}
      {waiting &&
        ` · Chờ ${minutes >= 60 ? Math.floor(minutes / 60) + " giờ " : ""}${minutes % 60} phút`}
    </small>
    {waiting && <small>
      {now >= due && <><Badge value="OVERDUE" />{" "}</>}
      Hạn duyệt {timestamp(new Date(due).toISOString())}
    </small>}
    {row.rejectedBy && <small>Thủ kho {row.rejectedBy} từ chối · {timestamp(row.rejectedAt)} · {row.rejectionReason}</small>}
  </>;
}
