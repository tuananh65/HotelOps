import { useEffect, useState } from "react";
import { instant } from "./date-display";
import { type Row, timestamp } from "./api";
import { useAuth } from "./auth";
import { Badge, Empty, Pager, State, useQuery } from "./ui";
import CleaningDispatchBoard from "./cleaning-dispatch-board";
import type { WaitingRoom } from "./cleaning-dispatch";
const groups = [
  ["all", "Tất cả", []],
  ["rooms", "Phòng cần dọn", ["PENDING_CLEANING"]],
  ["assigned", "Đã giao", ["ASSIGNED", "PENDING_ACCEPTANCE", "ACCEPTED"]],
  ["doing", "Đang dọn", ["IN_PROGRESS", "ON_HOLD"]],
  [
    "inspect",
    "Chờ kiểm tra",
    ["PENDING_INSPECTION", "PENDING_INSPECTION_SC", "PENDING_INSPECTION_DL"],
  ],
  ["incidents", "Kiểm tra phòng gặp sự cố", ["INCIDENT_INSPECTION"]],
  ["rework", "Cần dọn lại", ["REWORK_REQUIRED"]],
] as const;

function overdueLabel(row: Row, now: number) {
  if (!row.dueAt || ["PENDING_INSPECTION", "REWORK_REQUIRED", "PENDING_REINSPECTION"].includes(row.status))
    return "";
  const elapsed = now - instant(row.dueAt);
  if (!Number.isFinite(elapsed) || elapsed <= 0) return "";
  const minutes = Math.floor(elapsed / 60000);
  if (!minutes) return "Quá hạn dưới 1 phút";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  return [
    "Quá hạn",
    days && `${days} ngày`,
    hours && `${hours} giờ`,
    minutes % 60 && `${minutes % 60} phút`,
  ].filter(Boolean).join(" ");
}

export default function CleaningQueue({
  revision,
  open,
  create,
  search,
  sort = "due",
  onSort,
  onSearch,
  refresh,
  dispatch,
}: {
  revision: number;
  open: (row: Row, support?: boolean) => void;
  create: (room: Row) => void;
  search: string;
  sort?: string;
  onSort?: (value: string) => void;
  onSearch?: (value: string) => void;
  refresh?: number;
  dispatch: (room: WaitingRoom, support: boolean) => void;
}) {
  const { branch, can } = useAuth();
  const [floor, setFloor] = useState("");
  const [board, setBoard] = useState(false);
  const [queue, setQueue] = useState("all"),
    [page, setPage] = useState(1),
    [retry, bump] = useState(0);
  const query = useQuery(
    `work/cleaning-queue?branchId=${branch}&queue=${queue}&page=${page}&search=${encodeURIComponent(search)}&sort=${sort}${floor ? "&floorId=" + floor : ""}`,
    revision + retry,
    true,
    refresh,
  );
  useEffect(() => setPage(1), [search, sort, branch]);
  useEffect(() => { setFloor(""); setBoard(false); }, [branch]);
  const rooms = new Map<number | string, Row>();
  const now = Date.now();
  for (const row of query.data?.items ?? []) {
    const key = row.roomId ?? `work-${row.workId}`;
    const previous = rooms.get(key);
    if (!previous || (row.workId && (!previous.workId || row.workId > previous.workId)))
      rooms.set(key, { ...row, overdueLabel: overdueLabel(row, now) });
  }
  const alerts: Row[] = query.data?.overloadAlerts ?? [];
  const branchTime = (value: string) => timestamp(value, false, query.data?.timeZone);
  return (
    <section aria-label="Điều phối buồng phòng">
      {alerts.length > 0 && (
        <div role="status" className="cleaning-overload">
          <strong>Phòng quá hạn hoặc có nguy cơ trễ giờ trả đồ</strong>
          <ul>
            {alerts.map(({ assignee, floors, workload, deadlines }) => (
              <li key={workload.assigneeUserId}>
                <strong>{[assignee, floors].filter(Boolean).join(" · ")}</strong>
                {workload.cutoffAt && ` · Trả đồ lúc ${branchTime(workload.cutoffAt)}`}
                {deadlines?.map((item: Row) => (
                  <div key={item.workId}>
                    Phòng {item.room}
                    {item.dueAt && ` · ${item.overdue ? "Quá hạn" : "Hạn"} ${branchTime(item.dueAt)}`}
                  </div>
                ))}
              </li>
            ))}
          </ul>
          Có thể gọi nhân viên tầng khác hỗ trợ các phòng chưa bắt đầu.
        </div>
      )}
      <div
        className="tabs housekeeping-tabs"
        role="group"
        aria-label="Lọc hàng đợi"
      >
        {groups.map(([key, name, statuses]) => {
          const count = key === "rework" && query.data?.reworkCount != null
            ? query.data.reworkCount
            : query.data?.counts
                ?.filter((r: Row) => key === "all" || (statuses as readonly string[]).includes(r.status))
                .reduce((sum: number, r: Row) => sum + r.count, 0);
          return (
            <button
              key={key}
              aria-pressed={queue === key}
              onClick={() => {
                setQueue(key);
                setBoard(false);
                setPage(1);
              }}
            >
              {name} {count != null && <b>{count}</b>}
            </button>
          );
        })}
      </div>
      <div className="housekeeping-filter-panel">
        <label>
          Tìm phòng / công việc
          <input
            type="search"
            value={search}
            placeholder="Số phòng hoặc tên công việc…"
            onChange={(e) => onSearch?.(e.target.value)}
          />
        </label>
        {!board && <label>
          Tầng
          <select value={floor} onChange={(e) => { setFloor(e.target.value); setPage(1); }}>
            <option value="">Tất cả các tầng</option>
            {query.data?.floors?.map((item: Row) => (
              <option key={item.locationId} value={item.locationId}>{item.name}</option>
            ))}
          </select>
        </label>}
        {onSort && !board && (
          <label>
            Sắp xếp công việc
            <select value={sort} onChange={(e) => onSort(e.target.value)}>
              <option value="due">Hạn gần nhất, quá hạn trước</option>
              <option value="latest">Mới nhất</option>
              <option value="title">Tên công việc</option>
            </select>
          </label>
        )}
        {queue === "all" && (
          <button type="button" aria-pressed={board} onClick={() => {
            setPage(1);
            setFloor("");
            setBoard(!board);
          }}>{board ? "Danh sách phòng" : "Điều phối theo cặp tầng"}</button>
        )}
      </div>
      {board ? (
        <CleaningDispatchBoard
          revision={revision}
          search={search}
          dispatch={dispatch}
        />
      ) : (
        <State {...query} retry={() => bump((n) => n + 1)}>
          <div className="table-scroll">
            <table className="mobile-records">
              <thead>
                <tr>
                  <th>Phòng</th>
                  <th>Người dọn</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(rooms.values()).map((r) => (
                  <tr key={r.isRoom ? `room-${r.roomId}` : `work-${r.workId}`}>
                    <td data-label="Phòng">
                      <strong>Phòng {r.room}</strong>
                      {r.kind === "REWORK" && !r.afterRepair && <small className="cleaning-round">Lượt dọn lại</small>}
                      {r.status === "REWORK_REQUIRED" && <small className="cleaning-round">Lượt dọn gốc đã kết thúc</small>}
                      {r.floor && <small>{r.floor}</small>}
                      {r.supportFloors && <small><strong>Hỗ trợ khác tầng</strong> · Phụ trách {r.supportFloors}</small>}
                      {r.overdueLabel && <strong className="queue-overdue">{r.overdueLabel}</strong>}
                      <small>
                        {r.isRoom
                          ? [r.roomType, r.capacity != null && `${r.capacity} người`].filter(Boolean).join(" · ")
                          : [r.title, r.dueAt && `hạn ${branchTime(r.dueAt)}`].filter(Boolean).join(" · ")}
                      </small>
                    </td>
                    <td data-label="Người dọn">
                      {r.assignee || "Chưa giao"}
                      {r.workload && (!r.overdueLabel || r.workload.remainingMinutes > 0) && (
                        <small className={r.workload.overCapacity ? "queue-overdue" : undefined}>
                          Tổng còn {r.workload.remainingMinutes} phút
                          {!r.overdueLabel && r.workload.expectedEndAt && ` · Dự kiến xong ${branchTime(r.workload.expectedEndAt)}`}
                        </small>
                      )}
                    </td>
                    <td data-label="Trạng thái">
                      {r.afterRepair && <Badge value="REWORK_REQUIRED" text="Dọn dẹp lại" />}
                      <Badge
                        value={
                          r.inspectionVariant
                            ? `Chờ kiểm tra - ${r.inspectionVariant.toLowerCase()}`
                            : r.hasRoomIssue &&
                                [
                                  "PENDING_INSPECTION",
                                  "REWORK_REQUIRED",
                                ].includes(r.status)
                              ? "Kiểm tra phòng gặp sự cố"
                              : r.kind === "REWORK" && r.status === "PENDING_ACCEPTANCE" && !r.assignee
                                ? "PENDING_ASSIGNMENT" : r.status
                        }
                      />
                    </td>
                    <td data-label="Thao tác">
                      {r.workload?.canTransfer && can("CLEANING_ASSIGN") && (
                        <button type="button" className="primary" onClick={() => open(r, true)}>
                          Hỗ trợ dọn phòng
                        </button>
                      )}
                      <button
                        className={
                          [
                            "PENDING_CLEANING",
                            "PENDING_ASSIGNMENT",
                            "PENDING_INSPECTION",
                            "REWORK_REQUIRED",
                          ].includes(r.status)
                            ? "primary"
                            : ""
                        }
                        disabled={r.isRoom && !can("CLEANING_ASSIGN")}
                        onClick={() =>
                          r.isRoom ? create({ ...r, code: r.room }) : open(r)
                        }
                      >
                        {r.isRoom
                          ? "Tạo yêu cầu"
                          : r.inspectionVariant
                            ? "Kiểm tra"
                            : r.status === "PENDING_ASSIGNMENT" || (r.kind === "REWORK" && r.status === "PENDING_ACCEPTANCE" && !r.assignee)
                              ? "Phân công"
                              : r.status === "PENDING_INSPECTION"
                                ? "Kiểm tra"
                                : r.status === "REWORK_REQUIRED"
                                  ? "Xử lý dọn lại"
                                  : "Xem chi tiết"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!query.data?.items?.length && (
            <Empty>Hàng đợi trống. Không có phòng ở nhóm này.</Empty>
          )}
          <Pager page={page} total={query.data?.total || 0} onPage={setPage} />
        </State>
      )}
    </section>
  );
}
