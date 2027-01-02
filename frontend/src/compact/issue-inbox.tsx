import type { ReactNode } from "react";
import { timestamp, type Row } from "./api";
import { completion, issueTitle, Severity } from "./incident-fields";
import { Badge, Empty, Pager, State, type useQuery } from "./ui";
import "./housekeeping-workspace.css";

export const issueQueues = [
  ["all", "Tất cả"],
  ["waiting", "Chờ tiếp nhận"],
  ["doing", "Đang xử lý"],
  ["inspection", "Chờ kiểm tra"],
  ["done", "Lịch sử"],
];

/** One incident list for the maintenance and housekeeping leads. */
export default function IssueInbox({
  label, query, refresh, queue, onQueue, search, onSearch, page, onPage, empty, notice, notes, status, actions,
}: {
  label: string;
  query: ReturnType<typeof useQuery<any>>;
  refresh: () => void;
  queue: string;
  /** Omit on pages that show a single queue. */
  onQueue?: (queue: string) => void;
  search: string;
  onSearch: (search: string) => void;
  page: number;
  onPage: (page: number) => void;
  empty: string;
  notice?: ReactNode;
  notes?: (row: Row) => ReactNode;
  status: (row: Row) => string;
  actions: (row: Row) => ReactNode;
}) {
  return (
    <>
      <div className="maintenance-filters">
      {onQueue && <div
        className="tabs housekeeping-tabs"
        role="group"
        aria-label={label}
      >
        {issueQueues.map(([key, name]) => {
          const count = query.data?.counts
            ?.filter((c: Row) => key === "all" ? c.queue !== "done" : c.queue === key)
            .reduce((n: number, c: Row) => n + c.count, 0);
          return (
            <button
              key={key}
              aria-pressed={queue === key}
              onClick={() => onQueue(key)}
            >
              {name} {count != null && <b>{count}</b>}
            </button>
          );
        })}
      </div>}
        <input
          type="search"
          aria-label="Tìm sự cố / phòng"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Tìm sự cố hoặc số phòng…"
        />
      </div>
      {notice}
      <State {...query} retry={refresh}>
        <div className="table-scroll">
          <table className="mobile-records">
            <thead>
              <tr>
                <th>Sự cố</th>
                <th>Phòng</th>
                <th>Trạng thái</th>
                <th>Mức độ</th>
                <th>Thời gian phát sinh</th>
                <th>Thời gian hoàn thành</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {query.data?.items?.map((r: Row) => (
                <tr key={r.workId}>
                  <td data-label="Sự cố">{issueTitle(r)}
                    {notes?.(r)}
                  </td>
                  <td data-label="Phòng">{r.room}</td>
                  <td data-label="Trạng thái">
                    <Badge value={status(r)} />
                  </td>
                  <td data-label="Mức độ"><Severity row={r} /></td>
                  <td data-label="Thời gian phát sinh">{r.createdAt ? timestamp(r.createdAt) : "—"}</td>
                  <td data-label="Thời gian hoàn thành">{completion(r)}</td>
                  <td data-label="Thao tác">
                    {actions(r)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!query.data?.items?.length && (
          <Empty>{empty}</Empty>
        )}
        <Pager page={page} total={query.data?.total || 0} onPage={onPage} />
      </State>
    </>
  );
}
