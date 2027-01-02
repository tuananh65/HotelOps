import { useEffect, useState, type ReactNode } from "react";
import { auditTime } from "./date-display";
import { timestamp, type Row } from "./api";
import { Badge, Dialog, Empty, Pager, State, useQuery, personName } from "./ui";
import { useAuth } from "./auth";
import PageTitle from "./page-title";
import { documentNumber, materialStatusLabel } from "./inventory-document-model";
import "./material-request-history.css";

const eventLabels: Record<string,string> = { CREATED:"Tạo yêu cầu", LINE_SAVED:"Cập nhật vật tư", SUBMIT:"Gửi thủ kho duyệt", APPROVE:"Thủ kho duyệt", REJECT:"Từ chối", "REQUEST-INFORMATION":"Yêu cầu bổ sung thông tin", CANCEL:"Hủy yêu cầu", CLOSE:"Đóng phần còn lại", POST:"Ghi sổ kho", ISSUE_CONFIRMED:"Thủ kho xác nhận cấp", RECEIVED:"Nhân viên đã nhận đủ", DERIVED:"Tạo phiếu liên quan", ROOM_ALLOCATION_TARGET:"Ghi mục tiêu cấp phòng" };

export function MaterialRejection({ history }: { history?: Row }) {
  const rejection = history?.rejection ?? history?.events?.find((event: Row) => event.eventType === "REJECT");
  if (!rejection) return null;
  const title = rejection.actor ? `Thủ kho ${rejection.actor} từ chối` : "Thủ kho từ chối";
  return <p>{[title, timestamp(rejection.occurredAt), rejection.reason].filter(Boolean).join(" · ")}</p>;
}

/** Steps of one request; the API only returns them to people allowed to see who did what. */
export function MaterialEvents({ events }: { events?: Row[] }) {
  if (!events?.length) return null;
  return <section aria-label="Lịch sử xử lý"><h4>Lịch sử xử lý</h4>{events.map((e: Row) => <p key={e.documentEventId}>{[eventLabels[e.eventType?.toUpperCase()] || "Cập nhật chứng từ", e.actor, auditTime(e.occurredAt), e.reason].filter(Boolean).join(" · ")}</p>)}</section>;
}

function requestKind(d: Row) {
  if (d.room) return `Cấp đồ dùng phòng ${d.room}`;
  if (d.workRequest) return "Vật tư bảo trì";
  if (d.initial) return "Vật tư đầu ca";
  return d.initial === false ? "Bổ sung vật tư giữa ca" : "Vật tư cá nhân";
}
const requestState = (d: Row) => <Badge value={d.status} text={materialStatusLabel(d.status, d, true)}/>;

/** Items received together are one delivery, so its time and receiver are written once. */
function deliveries(lines: Row[]) {
  const groups = new Map<string, { time: string; actor: string; items: string[] }>();
  for (const line of lines)
    for (const r of [...(line.receipts || []), ...(line.reusableReceipts || [])] as Row[]) {
      const time = auditTime(r.occurredAt), actor = personName(r.actor, r.actorUserId);
      const group = groups.get(`${time}|${actor}`) || { time, actor, items: [] };
      group.items.push(`${line.name || line.code} ${r.quantity}`);
      groups.set(`${time}|${actor}`, group);
    }
  return [...groups.values()];
}

function MaterialRequestDetail({ request: d, close }: { request: Row; close: () => void }) {
  const lines: Row[] = d.lines || [];
  const received = deliveries(lines);
  const returns = lines.flatMap(line => [...(line.balanceReturns || []), ...(line.custodyReturns || [])].map((r: Row): Row => ({ ...r, item: line.name || line.code })));
  const columns: [string, string, (line: Row) => ReactNode][] = [
    ["Yêu cầu", "requested", i => i.requested ?? 0],
    ["Duyệt", "approved", i => i.approved ?? "—"],
    ["Xuất", "issued", i => i.issued ?? 0],
    ...(lines.some(i => i.outstanding > 0) ? [["Còn cấp", "outstanding", (i: Row) => i.outstanding ?? 0] as [string, string, (line: Row) => ReactNode]] : []),
    ...(lines.some(i => i.received != null) ? [["Nhận", "received", (i: Row) => i.received ?? "—"] as [string, string, (line: Row) => ReactNode]] : []),
    ...(lines.some(i => i.awaitingReceipt > 0) ? [["Chờ nhận", "awaiting", (i: Row) => i.awaitingReceipt ?? 0] as [string, string, (line: Row) => ReactNode]] : []),
  ];
  const facts: [string, ReactNode][] = [
    ["Trạng thái", requestState(d)],
    ["Ngày tạo", d.createdAt && timestamp(d.createdAt)],
    ["Kho cấp", d.warehouse],
    // The start-of-shift reason is the same sentence on every request and repeats its type.
    ["Lý do", !d.initial && d.reason],
    ["Người duyệt", d.approvedAt && [d.approver, timestamp(d.approvedAt)].filter(Boolean).join(" · ")],
    ...(d.issues || []).map((i: Row): [string, ReactNode] => ["Đã xuất", [i.issuer, timestamp(i.postedAt)].filter(Boolean).join(" · ")]),
    ...received.map((r): [string, ReactNode] => ["Đã nhận", <>
      {[r.actor, r.time].filter(Boolean).join(" · ")}
      {received.length > 1 && <small>{r.items.join(", ")} (đơn vị cơ sở)</small>}
    </>]),
  ];
  return <Dialog className="request-history-detail" title={`${documentNumber(d)} · ${requestKind(d)}`} close={close}>
    <dl>{facts.filter(([, value]) => value).map(([name, value], index) => <div key={index}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    {d.status === "REJECTED" && <MaterialRejection history={d} />}
    {!!lines.length && <table className="request-history-lines">
      <thead><tr><th>Vật tư</th>{columns.map(([name, key]) => <th key={key}>{name}</th>)}</tr></thead>
      <tbody>{lines.map(i => <tr key={i.lineId || i.itemId}>
        <td>{i.name || i.code}{i.unit && <small> ({i.unit})</small>}</td>
        {columns.map(([, key, value]) => <td key={key}>{value(i)}</td>)}
      </tr>)}</tbody>
    </table>}
    {!!returns.length && <details><summary>Hoàn trả từ số dư chung, có thể gồm nhiều yêu cầu</summary>
      {returns.map((r, index) => <p key={index}>{[`${r.item}: đã xác nhận trả ${r.quantity} đơn vị cơ sở`, r.actor, auditTime(r.occurredAt), r.reason].filter(Boolean).join(" · ")}</p>)}
    </details>}
    <MaterialEvents events={d.events} />
  </Dialog>;
}

/** The employee's own material requests, newest first. */
export default function MaterialRequestHistory() {
  const { branch } = useAuth();
  const [page, setPage] = useState(1), [revision, refresh] = useState(0), [selected, setSelected] = useState(0);
  useEffect(() => {
    const reload = () => refresh(n => n + 1);
    window.addEventListener("compact:materials-changed", reload);
    window.addEventListener("compact:notification-change", reload);
    return () => {
      window.removeEventListener("compact:materials-changed", reload);
      window.removeEventListener("compact:notification-change", reload);
    };
  }, []);
  const query = useQuery(`requests/materials?branchId=${branch}&page=${page}`, revision);
  const rows: Row[] = query.data?.items || [];
  const detail = rows.find(d => d.documentId === selected);
  return <>
    <PageTitle><h1>Lịch sử yêu cầu</h1></PageTitle>
    <State {...query} retry={() => refresh(n => n + 1)}>
      {!!rows.length && <table className="request-history">
        <thead><tr><th>Mã phiếu</th><th>Loại đơn</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
        <tbody>{rows.map(d => <tr key={d.documentId}>
          <td>{documentNumber(d)}</td>
          <td>{requestKind(d)}</td>
          <td>{requestState(d)}</td>
          <td><button type="button" aria-label={`Xem chi tiết ${documentNumber(d)}`} onClick={() => setSelected(d.documentId)}>Chi tiết</button></td>
        </tr>)}</tbody>
      </table>}
      {!rows.length && <Empty>Chưa có yêu cầu vật tư cá nhân.</Empty>}
      <Pager page={page} total={query.data?.total || 0} pageSize={20} onPage={setPage}/>
    </State>
    {detail && <MaterialRequestDetail request={detail} close={() => setSelected(0)}/>}
  </>;
}
