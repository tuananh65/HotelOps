import { useState } from "react";
import { timestamp, type Row } from "./api";
import { instant } from "./date-display";
import { matchesDocumentNumber, searchText } from "./inventory-search";
import { conditions, outstandingReturn, returnShift, ShiftReturnCount, type MaterialReturn } from "./material-handovers";
import { supplyQuantity } from "./supply-api";
import { Badge, Dialog, personName } from "./ui";

export type ReturnTicket = {
  /** Returns have no stock document until they are counted, so they carry their own code. */
  number: string;
  createdAt?: string;
  rows: MaterialReturn[];
};

export const returnStatuses: Record<string, string> = {
  RETURN_PENDING: "Chờ nhận trả vật tư",
  RETURN_DONE: "Đã xử lý trả vật tư",
};

/** Everything handed back at the end of one shift is one ticket; other returns stand alone. */
export function returnTickets(returns: MaterialReturn[]) {
  const tickets = new Map<string, ReturnTicket>();
  for (const row of returns) {
    const key = row.shiftName
      ? [row.userId, row.assignmentId ?? "", row.shiftName, row.workDate].join(":")
      : String(row.returnId);
    const ticket = tickets.get(key);
    if (ticket) ticket.rows.push(row);
    else tickets.set(key, { number: "", rows: [row] });
  }
  for (const ticket of tickets.values()) {
    const first = ticket.rows.reduce((a, b) => a.returnId < b.returnId ? a : b);
    ticket.number = `TV-${first.returnId}`;
    ticket.createdAt = first.createdAt;
  }
  return [...tickets.values()];
}

const openRows = (ticket: ReturnTicket) =>
  ticket.rows.filter(row => row.canConfirm && outstandingReturn(row) > 0);

function returnState(ticket: ReturnTicket): [string, string] {
  if (openRows(ticket).length)
    return ticket.rows.some(row => row.confirmed > 0)
      ? ["PARTIALLY_RECEIVED", "Đã nhận một phần"]
      : ["PENDING_RECEIPT", "Chờ nhận trả"];
  return ticket.rows.some(row => outstandingReturn(row) > 0)
    ? ["CLOSED", "Đã đóng theo ca"]
    : ["COMPLETED", "Đã nhận đủ"];
}

const sender = (ticket: ReturnTicket) => personName(ticket.rows[0].employee, ticket.rows[0].userId);
const returnReason = (row: MaterialReturn) =>
  row.shiftName ? `Trả cuối ca · ${returnShift(row)}` : row.reason;

/** The list names only the department; shift, date and items are in the ticket. */
const returnSummary = (row: MaterialReturn) =>
  row.shiftName ? `Trả cuối ca - ${row.shiftName.split("•")[0].trim()}` : `${row.reason} · ${row.itemName} (${supplyQuantity(row.quantity)})`;

export type MaterialRow = { document: Row } | { ticket: ReturnTicket };

/** Puts returns between the requests, in the order chosen for the list. */
export function mergeReturns(documents: Row[], tickets: ReturnTicket[], filter: {
  search: string; status: string; sort: string; from: string; to: string;
}): MaterialRow[] {
  const term = searchText(filter.search);
  const from = filter.from ? new Date(`${filter.from}T00:00:00`).getTime() : -Infinity;
  const to = filter.to ? new Date(`${filter.to}T23:59:59.999`).getTime() : Infinity;
  const time = (value?: string) => value ? instant(value) : 0;
  const shown = tickets.filter(ticket => {
    if (filter.status && filter.status !== (openRows(ticket).length ? "RETURN_PENDING" : "RETURN_DONE")) return false;
    const created = time(ticket.createdAt);
    if (created < from || created > to) return false;
    return !term || matchesDocumentNumber(term, undefined, ticket.number) ||
      [sender(ticket), "Trả vật tư", ...ticket.rows.flatMap(row => [row.itemName, returnReason(row)])]
        .some(text => searchText(text).includes(term));
  });
  const rows: MaterialRow[] = [...documents.map(document => ({ document })), ...shown.map(ticket => ({ ticket }))];
  const created = (row: MaterialRow) => time("ticket" in row ? row.ticket.createdAt : row.document.createdAt);
  // Sorting is stable, so equal rows keep the order the server gave them.
  if (filter.sort === "latest") return rows.sort((a, b) => created(b) - created(a));
  if (filter.sort === "oldest") return rows.sort((a, b) => created(a) - created(b));
  if (filter.sort === "waiting") {
    const waiting = (row: MaterialRow) =>
      "ticket" in row ? openRows(row.ticket).length > 0 : row.document.status === "PENDING_APPROVAL";
    const since = (row: MaterialRow) => "ticket" in row ? created(row) : time(row.document.submittedAt || row.document.createdAt);
    return rows.sort((a, b) => Number(waiting(b)) - Number(waiting(a)) || since(a) - since(b));
  }
  return rows;
}

export function ReturnTicketRow({ ticket, stock = false, open }: {
  ticket: ReturnTicket;
  /** Use the columns of the stock documents instead of those of the requests. */
  stock?: boolean;
  open: () => void;
}) {
  const [status, text] = returnState(ticket);
  return (
    <tr>
      {stock ? <>
        <td data-label="Mã phiếu">{ticket.number}</td>
        <td data-label="Chứng từ"><strong>{returnSummary(ticket.rows[0])}</strong><small>{sender(ticket)}</small></td>
      </> : <>
        <td data-label="Mã chứng từ"><strong>{ticket.number}</strong></td>
        <td data-label="Yêu cầu">Trả vật tư</td>
        <td data-label="Người gửi">{sender(ticket)}</td>
        <td data-label="Nội dung">{returnSummary(ticket.rows[0])}</td>
      </>}
      <td data-label="Trạng thái"><Badge value={status} text={text} /></td>
      <td data-label="Ngày tạo">{timestamp(ticket.createdAt)}</td>
      <td data-label="Thao tác" className="document-list-actions">
        <button onClick={open}>Chi tiết</button>
      </td>
    </tr>
  );
}

export function ReturnTicketDialog({ ticket, close, saved }: {
  ticket: ReturnTicket;
  close: () => void;
  saved: () => void;
}) {
  const [counting, setCounting] = useState<MaterialReturn[] | null>(null);
  const [status, text] = returnState(ticket);
  const waiting = openRows(ticket);
  return (
    <Dialog title={`Trả vật tư ${ticket.number}`} className="room-drawer inventory-document" close={close}>
      <div className="toolbar status-actions">
        <Badge value={status} text={text} />
        {waiting.length > 0 && (
          <button className="primary" onClick={() => setCounting(waiting)}>Xác nhận nhận trả</button>
        )}
      </div>
      <p>{[sender(ticket), returnReason(ticket.rows[0]), timestamp(ticket.createdAt)].filter(Boolean).join(" · ")}</p>
      <div className="table-scroll">
        <table className="mobile-records">
          <thead>
            <tr>
              <th>Vật tư</th>
              <th>Đề nghị trả</th>
              <th>Đã nhận</th>
              <th>Còn lại</th>
              <th>Tình trạng</th>
            </tr>
          </thead>
          <tbody>
            {ticket.rows.map(row => (
              <tr key={row.returnId}>
                <td data-label="Vật tư">{row.itemName}</td>
                <td data-label="Đề nghị trả">{supplyQuantity(row.quantity)}</td>
                <td data-label="Đã nhận">{supplyQuantity(row.confirmed)}</td>
                <td data-label="Còn lại">{supplyQuantity(outstandingReturn(row))}</td>
                <td data-label="Tình trạng"><Badge value={row.condition} text={conditions[row.condition]} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {counting && <ShiftReturnCount rows={counting} close={() => { setCounting(null); saved(); }} />}
    </Dialog>
  );
}
