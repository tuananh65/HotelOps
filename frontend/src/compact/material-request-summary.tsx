import { timestamp, type Row } from "./api";
import { instant } from "./date-display";
import { label, personName } from "./ui";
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

export default function MaterialRequestSummary({ row }: {row: Row}) {
  const minutes = Math.max(0, Math.floor((Date.now() - waitStart(row)) / 60000));
  const type = row.receivingRoomId ? "Cấp phòng" : row.initial === true ? "Đầu ca"
    : row.initial === false ? "Bổ sung giữa ca" : "Yêu cầu vật tư";
  return <>
    <strong>{documentNumber(row)} · {personName(row.requester, row.createdBy)}</strong>
    <small>{[type, row.shiftName, row.floor, row.room && `Phòng ${row.room}`].filter(Boolean).join(" · ")}</small>
    <small>
      {row.submittedAt ? "Gửi " : "Tạo "}{timestamp(row.submittedAt || row.createdAt)}
      {row.status === "PENDING_APPROVAL" && !!waitStart(row) &&
        ` · Chờ ${minutes >= 60 ? Math.floor(minutes / 60) + " giờ " : ""}${minutes % 60} phút`}
    </small>
    {row.rejectedBy && <small>Thủ kho {row.rejectedBy} từ chối · {timestamp(row.rejectedAt)} · {row.rejectionReason}</small>}
  </>;
}
