import { useState } from "react";
import { auditTime } from "./date-display";
import { timestamp, type Row } from "./api";
import { Badge, Empty, Pager, State, useQuery, itemName, personName } from "./ui";
import { documentNumber, initialIssueLabel } from "./inventory-document-model";

const eventLabels: Record<string,string> = { CREATED:"Tạo yêu cầu", LINE_SAVED:"Cập nhật vật tư", SUBMIT:"Gửi thủ kho duyệt", APPROVE:"Thủ kho duyệt", REJECT:"Từ chối", "REQUEST-INFORMATION":"Yêu cầu bổ sung thông tin", CANCEL:"Hủy yêu cầu", CLOSE:"Đóng phần còn lại", POST:"Ghi sổ kho", DERIVED:"Tạo phiếu liên quan", ROOM_ALLOCATION_TARGET:"Ghi mục tiêu cấp phòng" };

export function MaterialRejection({ history }: { history?: Row }) {
  const rejection = history?.rejection ?? history?.events?.find((event: Row) => event.eventType === "REJECT");
  if (!rejection) return null;
  const title = rejection.actor ? `Thủ kho ${rejection.actor} từ chối` : "Thủ kho từ chối";
  return <p>{[title, timestamp(rejection.occurredAt), rejection.reason].filter(Boolean).join(" · ")}</p>;
}

export function MaterialHistoryEntry({ request: d }: { request: Row }) {
  return <article className="panel">
    <h3>{documentNumber(d)} · <Badge value={d.status} text={initialIssueLabel(d.status, d.initial)}/></h3>
    <p>{[d.room ? `Cấp đồ dùng phòng ${d.room}` : "Vật tư cá nhân", d.requester, d.department, d.warehouse].filter(Boolean).join(" · ")}</p>
    {(d.reason || d.createdAt) && <p>{[d.reason, timestamp(d.createdAt)].filter(Boolean).join(" · ")}</p>}
    {d.approvedAt && <p>{d.approver && `Người duyệt: ${d.approver} · `}{timestamp(d.approvedAt)}</p>}
    {d.status === "REJECTED" && <MaterialRejection history={d} />}
    {(d.lines || []).map((i: Row) => <div key={i.lineId || i.itemId}>
      <p>
        {itemName(i.name, i.code, i.itemId)}{i.unit && ` (${i.unit})`}: Yêu cầu {i.requested ?? 0}
        {(i.approved != null || !["REJECTED", "CANCELLED"].includes(d.status)) && (
          <> · Được duyệt {i.approved ?? "Chờ duyệt"}</>
        )}
        {" · "}Đã xuất {i.issued ?? 0} · Còn được cấp {i.outstanding ?? 0}
        {i.received != null && <> · Thực nhận {i.received}</>}
        {i.received != null && i.awaitingReceipt != null && <> · Chờ nhận {i.awaitingReceipt}</>}
      </p>
      {[...(i.receipts || []), ...(i.reusableReceipts || [])].map((r: Row, index) => <small key={index}>{[`Nhận ${r.quantity} đơn vị cơ sở`, auditTime(r.occurredAt), personName(r.actor, r.actorUserId)].filter(Boolean).join(" · ")}</small>)}
      {!!(i.balanceReturns?.length || i.custodyReturns?.length) && <details><summary>Hoàn trả từ số dư chung, có thể gồm nhiều yêu cầu</summary>
        {[...(i.balanceReturns || []), ...(i.custodyReturns || [])].map((r: Row, index) => <p key={index}>{[`Đã xác nhận trả ${r.quantity} đơn vị cơ sở`, r.actor, auditTime(r.occurredAt), r.reason].filter(Boolean).join(" · ")}</p>)}
      </details>}
    </div>)}
    {(d.issues || []).map((i: Row) => <p key={i.documentId}>{[`Phiếu xuất ${documentNumber(i)}`, i.issuer, timestamp(i.postedAt)].filter(Boolean).join(" · ")}</p>)}
    {!!d.events?.length && <details><summary>Lịch sử xử lý</summary>{d.events.map((e: Row) => <p key={e.documentEventId}>{[eventLabels[e.eventType?.toUpperCase()] || "Cập nhật chứng từ", e.actor, auditTime(e.occurredAt), e.reason].filter(Boolean).join(" · ")}</p>)}</details>}
  </article>;
}

export default function MaterialRequestHistory({ branch, revision }: { branch: number; revision: number }) {
  const [open, setOpen] = useState(false), [page, setPage] = useState(1), [retry, refresh] = useState(0);
  const query = useQuery(open ? `documents/material-history?branchId=${branch}&page=${page}` : null, revision + retry, false);
  return <details onToggle={e => setOpen(e.currentTarget.open)}><summary>Lịch sử yêu cầu và cấp phát</summary>
    <State {...query} retry={() => refresh(n => n + 1)}>
      {query.data?.items?.map((d: Row) => <MaterialHistoryEntry key={d.documentId} request={d}/>)}
      {!query.data?.items?.length && <Empty>Chưa có yêu cầu trong phạm vi được xem.</Empty>}
      <Pager page={page} total={query.data?.total || 0} pageSize={20} onPage={setPage}/>
    </State>
  </details>;
}
