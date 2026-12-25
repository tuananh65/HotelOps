import { AlertPopup } from "./alert-popup";
import PageTitle from "./page-title";
import { useEffect, useRef, useState } from "react";
import { fields, message, type Row } from "./api";
import ReceptionRoomBoard, {
  StayDialog,
  type StayRequest,
  applyRoomAction,
  reserved,
  stayActions,
} from "./reception-room-board";
import { useAuth } from "./auth";
import { canViewDetailHistory } from "./detail-history";
import {
  Badge,
  ConfirmationActions,
  Dialog,
  Empty,
  History,
  Pager,
  State,
  useQuery,
  label,
} from "./ui";
import { useCatalogRows } from "./use-catalog-rows";
import { pmsIntegrated } from "./pms-mode";
import { SlidersHorizontal } from "lucide-react";
import "./room-actions.css";
import RoomOperationalDetail from "./room-operational-detail";
export default function Rooms({
  readScope,
  housekeeping = false,
}: {
  readScope?: number;
  housekeeping?: boolean;
}) {
  const { branch, can, profile } = useAuth();
  const showHistory = canViewDetailHistory(profile.roles, branch, readScope);
  const operationsManager = readScope === undefined && can("ROOM_VIEW") && profile.roles.some(r => r.code === "OPERATION_MANAGER" && (r.branchId === branch || r.branchId === null));
  const [typeFilter, setTypeFilter] = useState("");
  const [capacity, setCapacity] = useState("");
  const [roomActions, setRoomActions] = useState(false);
  const [stayRequest, setStayRequest] = useState<StayRequest | null>(null);
  const previousBranch=useRef(branch);
  useEffect(() => {
    if (previousBranch.current === branch) return;
    setSelected(null);
    setRoomActions(false);
    setStayRequest(null);
    setFloor("");
    setTypeFilter("");
    setCapacity("");
    setPage(1);
    previousBranch.current = branch;
  }, [branch]);
  const [revision, bump] = useState(0),
    [selected, setSelected] = useState<number | null>(
      readScope !== undefined || housekeeping || operationsManager
        ? Number(
            new URLSearchParams(location.hash.split("?")[1]).get("room"),
          ) || null
        : null,
    ),
    [search, setSearch] = useState(""),
    [group, setGroup] = useState("ALL"),
    [page, setPage] = useState(1),
    [command, setCommand] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [notice, setNotice] = useState("");
  const [filters, setFilters] = useState(false),
    [floor, setFloor] = useState("");
  useEffect(() => {
    if (command || pending || stayRequest) return;
    const timer = window.setInterval(() => bump((x) => x + 1), 30000);
    return () => window.clearInterval(timer);
  }, [command, pending, stayRequest]);
  // Stays change outside this app (PMS), so room statuses are re-read often and
  // as soon as the tab is shown again.
  const [live, tick] = useState(0);
  useEffect(() => {
    if (command || pending || stayRequest) return;
    const refresh = () => {
      if (!document.hidden) tick((x) => x + 1);
    };
    const timer = window.setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [command, pending, stayRequest]);
  const [table, setTable] = useState(false),
    [cleanliness, setCleanliness] = useState(""),
    [occupancy, setOccupancy] = useState(""),
    [blocked, setBlocked] = useState("");
  const workflow = useQuery(
    selected && housekeeping ? `rooms/${selected}/workflow` : null,
    revision,
  );
  const query = useQuery<Row[]>(
      readScope !== undefined
        ? `insights/owner/rooms?${readScope ? `branchId=${readScope}` : ""}`
        : `rooms?branchId=${branch}`,
      revision,
      true,
      live,
    ),
    room = query.data?.find((r) => r.roomId === selected),
    history = useQuery(selected && (!operationsManager || roomActions) ? `rooms/${selected}/history` : null, revision);
  const roomTypes = useCatalogRows(
    readScope === undefined && !housekeeping ? "room-types" : null,
    branch,
    revision,
  );
  const catalog = new Map(roomTypes.data?.map((t) => [t.roomTypeId, t]));
  const roomType = (r: Row) => ({
    name: r.roomTypeName || catalog.get(r.roomTypeId)?.name,
    capacity: r.capacity ?? catalog.get(r.roomTypeId)?.capacity,
  });
  const typeName = (name?: string) =>
    name
      ? {
          standard: "Tiêu chuẩn",
          suite: "Phòng cao cấp",
          deluxe: "Cao cấp",
          superior: "Nâng cao",
        }[name.toLowerCase()] || name
      : "Chưa có thông tin";
  const links = useQuery(
    selected && readScope !== undefined && can("INCIDENT_VIEW")
      ? `insights/owner/room-links/${selected}`
      : null,
  );
  const roomInfo = (r: Row) => {
    const type = roomType(r);
    return (
      <div className="room-facts">
        <span>
          Hạng phòng: <strong>{typeName(type?.name)}</strong>
        </span>
        <span>
          Sức chứa:{" "}
          <strong>
            {type?.capacity != null
              ? `${type.capacity} người`
              : "Chưa có thông tin"}
          </strong>
        </span>
      </div>
    );
  };
  const status = (r: Row) =>
    reserved(r)
      ? "RESERVED"
      : r.isOccupied
        ? "OCCUPIED"
        : reception &&
            [
              "PENDING_CLEANING",
              "PENDING_INSPECTION",
              "REWORK_REQUIRED",
              "CLEANING_IN_PROGRESS",
            ].includes(r.readiness)
          ? "NEEDS_CLEANING"
          : r.readiness;
  const reception = profile.roles.some(
    (r) =>
      r.code === "RECEPTION" && (r.branchId === branch || r.branchId === null),
  );
  const stayDesk = reception && !pmsIntegrated;
  const receptionBoard = reception && readScope === undefined && !housekeeping;
  const branchName = profile.branches.find((b) => b.branchId === branch)?.name;
  const allowed = room && stayDesk ? stayActions(room, can) : null;
  const staff =
    profile.roles.length > 0 &&
    profile.roles
      .filter((r) => r.branchId === null || r.branchId === branch)
      .every((r) => r.code === "HK_STAFF");
  const category = (r: Row) =>
    reserved(r)
      ? "RESERVED"
      : r.isOccupied
        ? "OCCUPIED"
        : r.readiness === "READY"
          ? "READY"
          : r.readiness === "BLOCKED"
            ? "BLOCKED"
            : "TO_SERVICE";
  const matchesGroup = (r: Row, value: string) =>
    value === "ALL" ||
    (value === "BLOCKED"
      ? r.isBlocked || r.readiness === "BLOCKED"
      : category(r) === value);
  const rooms = query.data ?? [];
  const matchingRooms = rooms.filter(
    (r) =>
      r.code.toLowerCase().includes(search.toLowerCase()) &&
      (!floor || r.locationId === Number(floor)) &&
      (!capacity || roomType(r).capacity === Number(capacity)) &&
      (!typeFilter || r.roomTypeId === Number(typeFilter)) &&
      (!cleanliness || (r.cleaningStatus || "NONE") === cleanliness) &&
      (!occupancy || r.isOccupied === (occupancy === "occupied")) &&
      (!blocked || r.isBlocked === (blocked === "blocked")),
  );
  const filteredRooms = matchingRooms.filter((r) => matchesGroup(r, group));
  const countRooms = receptionBoard ? matchingRooms : rooms;
  const pageSize = 15;
  const pages = Math.max(1, Math.ceil(filteredRooms.length / pageSize));
  const currentPage = Math.min(page, pages);
  const pageRooms = filteredRooms.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  async function submit(form: HTMLFormElement) {
    if (!room || pending) return;
    setPending(true);
    setError("");
    const f = new FormData(form);
    const target = query.data?.find(
      (r) => r.roomId === Number(f.get("target")),
    );
    try {
      await applyRoomAction(room, command, {
        reason: f.get("reason") || null,
        targetRoomId: target?.roomId,
        targetRowVersion: target?.rowVersion,
      });
      setCommand("");
      setNotice("Đã cập nhật phòng.");
      bump((x) => x + 1);
    } catch (e) {
      setError(message(e));
      bump((x) => x + 1);
    } finally {
      setPending(false);
    }
  }
  if (operationsManager && selected && !roomActions) return <RoomOperationalDetail key={`${branch}:${selected}`} roomId={selected} close={() => setSelected(null)}
    actions={(can("ROOM_BLOCK_MANAGE") || can("CLEANING_ASSIGN") || stayDesk) ? <button onClick={() => setRoomActions(true)}>Thao tác phòng</button> : undefined} />;
  function resetFilters() {
    setSearch("");
    setFloor("");
    setCapacity("");
    setTypeFilter("");
    setCleanliness("");
    setOccupancy("");
    setBlocked("");
    setGroup("ALL");
    setPage(1);
  }
  const floors = new Map<number, string>();
  const capacities = new Set<number>();
  const types = new Map<number, string>();
  for (const r of rooms) {
    const type = roomType(r);
    if (r.locationId != null) {
      const prefix = r.branchName ? `${r.branchName} · ` : "";
      floors.set(r.locationId, prefix + (r.floor || r.locationId));
    }
    if (type.capacity > 0) capacities.add(type.capacity);
    if (r.roomTypeId != null && type.name)
      types.set(r.roomTypeId, receptionBoard ? typeName(type.name) : type.name);
  }
  const floorFilter = (
    <label>
      {receptionBoard ? "Tầng" : "Tầng / khu vực"}
      <select
        value={floor}
        onChange={(e) => {
          setFloor(e.target.value);
          setPage(1);
        }}
      >
        <option value="">Tất cả tầng</option>
        {[...floors]
          .sort((a, b) => a[1].localeCompare(b[1], "vi", { numeric: true }))
          .map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
      </select>
    </label>
  );
  const capacityFilter = (
    <label>
      Sức chứa
      <select
        value={capacity}
        onChange={(e) => {
          setCapacity(e.target.value);
          setPage(1);
        }}
      >
        <option value="">Tất cả</option>
        {[...capacities]
          .sort((a, b) => a - b)
          .map((size) => (
            <option key={size} value={size}>
              {size} người
            </option>
          ))}
      </select>
    </label>
  );
  const roomTypeFilter = (
    <label>
      {receptionBoard ? "Hạng phòng" : "Loại phòng"}
      <select
        value={typeFilter}
        onChange={(e) => {
          setTypeFilter(e.target.value);
          setPage(1);
        }}
      >
        <option value="">
          {receptionBoard ? "Tất cả hạng" : "Tất cả loại phòng"}
        </option>
        {[...types].map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <div className="page-heading">
        <PageTitle>
          <h1>Tình trạng phòng</h1>
        </PageTitle>
      </div>
      <div className={`toolbar filters room-board-filters${receptionBoard ? " reception-filters" : ""}`}>
        <label className="search">
          Tìm phòng
          <input
            placeholder="Số phòng…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        {receptionBoard && (
          <>
            {floorFilter}
            {capacityFilter}
            {roomTypeFilter}
            <button onClick={resetFilters}>Xóa bộ lọc</button>
          </>
        )}
        {(readScope !== undefined || housekeeping) && (
          <button aria-expanded={filters} onClick={() => setFilters(!filters)}>
            <SlidersHorizontal size={16} /> Bộ lọc
          </button>
        )}
        {housekeeping && (
          <button aria-pressed={table} onClick={() => setTable(!table)}>
            {table ? "Xem dạng ô" : "Xem dạng bảng"}
          </button>
        )}
        <div className="tabs" aria-label="Lọc phòng">
          {[
            ["ALL", "Tất cả"],
            ["READY", "Sẵn sàng"],
            ["RESERVED", "Đã đặt"],
            ["OCCUPIED", "Có khách"],
            ["TO_SERVICE", reception ? "Cần dọn dẹp" : "Cần phục vụ"],
            ["BLOCKED", "Bảo trì"],
          ].map(([v, n]) => (
            <button
              key={v}
              data-state={v}
              aria-pressed={group === v}
              onClick={() => {
                setGroup(v);
                setPage(1);
              }}
            >
              {n}{" "}
              <span>
                {countRooms.filter((r) => matchesGroup(r, v)).length}
              </span>
            </button>
          ))}
        </div>
      </div>
      {((operationsManager && !receptionBoard) || ((readScope !== undefined || housekeeping) && filters)) && (
        <div className="toolbar filters">
          {roomTypeFilter}
          {floorFilter}
          {housekeeping && (
            <>
              <label>
                Vệ sinh
                <select
                  value={cleanliness}
                  onChange={(e) => {
                    setCleanliness(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả</option>
                  {Array.from(
                    new Set(query.data?.map((r) => r.cleaningStatus || "NONE")),
                  ).map((s) => (
                    <option key={s} value={s}>
                      {s === "NONE" ? "Chưa có công việc" : label(s)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Có khách
                <select
                  value={occupancy}
                  onChange={(e) => {
                    setOccupancy(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả</option>
                  <option value="occupied">Có khách</option>
                  <option value="vacant">Trống</option>
                </select>
              </label>
              <label>
                Bảo trì
                <select
                  value={blocked}
                  onChange={(e) => {
                    setBlocked(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả</option>
                  <option value="blocked">Bảo trì</option>
                  <option value="clear">Không bảo trì</option>
                </select>
              </label>
            </>
          )}
          <button onClick={resetFilters}>Đặt lại</button>
        </div>
      )}
      {notice && <AlertPopup tone="success">{notice}</AlertPopup>}
      {roomTypes.error && (
        <AlertPopup>
          Chưa tải được hạng phòng và sức chứa.{" "}
          <button onClick={() => bump((x) => x + 1)}>Thử lại</button>
        </AlertPopup>
      )}
      <State {...query} retry={() => bump((x) => x + 1)}>
        {receptionBoard ? (
          <ReceptionRoomBoard
            key={JSON.stringify([branch, search, floor, capacity, typeFilter, group, cleanliness, occupancy, blocked])}
            rooms={filteredRooms}
            pageRooms={pageRooms}
            total={rooms.length}
            category={category}
            status={status}
            branchName={branchName}
            describe={(r) => {
              const type = roomType(r);
              return [
                type.name && typeName(type.name),
                r.floor,
                type.capacity && `${type.capacity} người`,
              ].filter(Boolean).join(" · ");
            }}
            open={(r) => {
              setSelected(r.roomId);
              setCommand("");
              setError("");
            }}
            startRequest={setStayRequest}
          />
        ) : table && housekeeping ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Phòng</th>
                  <th>Tầng</th>
                  <th>Hạng phòng</th>
                  <th>Có khách</th>
                  <th>Vệ sinh / vận hành</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {pageRooms.map((r) => (
                  <tr key={r.roomId}>
                    <td>{r.code}</td>
                    <td>{r.floor}</td>
                    <td>
                      {typeName(r.roomTypeName)} · {r.capacity} người
                    </td>
                    <td>{r.isOccupied ? "Có khách" : "Trống"}</td>
                    <td>
                      <Badge value={r.readiness} />
                      {r.isBlocked && " · Bảo trì"}
                    </td>
                    <td>
                      <button
                        onClick={() => {
                          setSelected(r.roomId);
                          setCommand("");
                          setError("");
                        }}
                      >
                        Chi tiết
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="room-grid room-board-grid">
            {pageRooms.map((r) => (
              <button
                key={r.roomId}
                className={`room-tile ${category(r).toLowerCase()}`}
                onClick={() => {
                  setSelected(r.roomId);
                  setCommand("");
                  setError("");
                }}
              >
                <span>Phòng</span>
                <strong>{r.code}</strong>
                {readScope !== undefined && (
                  <small>
                    {r.branchName} · {r.floor}
                  </small>
                )}
                <Badge value={status(r)} />
                {(r.isOccupied || reserved(r)) && r.readiness !== "READY" && (
                  <Badge value={r.readiness} />
                )}
                {roomInfo(r)}
              </button>
            ))}
          </div>
        )}
        {!filteredRooms.length && (
          <Empty>
            <p>Không tìm thấy phòng phù hợp.</p>
            {!receptionBoard && (search || group !== "ALL") && (
              <button onClick={resetFilters}>Xóa bộ lọc</button>
            )}
          </Empty>
        )}
        <nav className="room-pagination" aria-label="Phân trang phòng">
          <span aria-live="polite">
            {filteredRooms.length ? (currentPage - 1) * pageSize + 1 : 0}–
            {Math.min(currentPage * pageSize, filteredRooms.length)} /{" "}
            {filteredRooms.length} phòng · Trang {currentPage} / {pages}
          </span>
          <Pager
            page={currentPage}
            total={filteredRooms.length}
            pageSize={pageSize}
            onPage={setPage}
          />
        </nav>
      </State>
      {stayRequest && receptionBoard && (
        <StayDialog
          request={stayRequest}
          close={() => setStayRequest(null)}
          refresh={(result) => {
            setNotice(result);
            bump((n) => n + 1);
          }}
        />
      )}
      {selected && room && (
        <Dialog
          className="room-drawer"
          title={`Phòng ${room.code}`}
          close={() => {
            if (!pending) { if (operationsManager) setRoomActions(false); else setSelected(null); }
          }}
        >
          <div className="status-actions">
            <Badge value={status(room)} />
            {(room.isOccupied || reserved(room)) &&
              room.readiness !== "READY" && <Badge value={room.readiness} />}
            {staff && can("CLEANING_VIEW") && (
              <a
                className="button-link"
                href={`#work?kind=CLEANING&search=${encodeURIComponent(room.code)}`}
              >
                Việc dọn phòng & checklist của tôi
              </a>
            )}
            {allowed?.reserve && (
                <button
                  className="primary"
                  onClick={() => setCommand("reserve")}
                >
                  Đặt phòng
                </button>
              )}
            {stayDesk &&
              room.canOperate === true &&
              reserved(room) &&
              can("ROOM_CHECKIN") && (
                <>
                  <button
                    className="primary"
                    disabled={!allowed?.["check-in"]}
                    onClick={() => setCommand("check-in")}
                  >
                    Khách đến nhận phòng
                  </button>
                  <button
                    className="room-action-cancel"
                    disabled={!allowed?.["cancel-reservation"]}
                    onClick={() => setCommand("cancel-reservation")}
                  >
                    Hủy đặt phòng
                  </button>
                </>
              )}
            {allowed?.["check-out"] && (
                <button
                  className="primary"
                  onClick={() => setCommand("check-out")}
                >
                  Trả phòng
                </button>
              )}
            {stayDesk &&
              room.canOperate === true &&
              (room.isOccupied || reserved(room)) &&
              can("ROOM_OCCUPANCY_MOVE") && (
                <button
                  className="room-action-move"
                  onClick={() => setCommand("move")}
                >
                  Chuyển phòng
                </button>
              )}
            {can("ROOM_BLOCK_MANAGE") && (
              <button
                disabled={history.loading || !!history.error || pending}
                onClick={() =>
                  setCommand(
                    fields(history.data?.blocks).some((b) => !b.releasedAt)
                      ? "unblock"
                      : "block",
                  )
                }
              >
                {fields(history.data?.blocks).some((b) => !b.releasedAt)
                  ? "Gỡ chặn phòng"
                  : "Chặn phòng"}
              </button>
            )}
            {can("CLEANING_ASSIGN") &&
              !room.isOccupied &&
              ["DIRTY", "PENDING_CLEANING"].includes(room.readiness) && (
                <a
                  className="button-link"
                  href={`#work?kind=CLEANING&room=${room.roomId}&create=1`}
                >
                  Tạo việc dọn phòng
                </a>
              )}
            {can("IR_CREATE") &&
              (!reception || room.canOperate === true) &&
              !profile.roles.some(
                (r) =>
                  r.code === "OPERATION_MANAGER" &&
                  (r.branchId === branch || r.branchId === null),
              ) && (
                <a
                  className="button-link"
                  href={`#room-issues?room=${room.roomId}&create=1`}
                >
                  Báo sự cố
                </a>
              )}
          </div>
          {reception && room.canOperate !== true && (
            <p role="status">
              Bạn cần được phân ca và đang trong giờ làm việc để thay đổi trạng
              thái phòng. Liên hệ quản lý vận hành nếu cần kiểm tra phân ca.
            </p>
          )}
          {housekeeping && (
            <p>
              Vệ sinh:{" "}
              <Badge value={room.cleaningStatus || "Chưa có công việc"} /> ·
              Kiểm tra:{" "}
              <Badge
                value={room.inspectionStatus || "Chưa có phiếu kiểm tra"}
              />
            </p>
          )}
          {housekeeping && (
            <>
              <State {...workflow} retry={() => bump((x) => x + 1)}>
                {[
                  ["cleaning", "Công việc vệ sinh"],
                  ["inspections", "Kiểm tra gần nhất"],
                  ["incidents", "Sự cố liên quan"],
                ].map(
                  ([key, title]) =>
                    workflow.data?.[key] && (
                      <section key={key}>
                        <h3>{title}</h3>
                        {workflow.data[key].map((w: Row) => (
                          <a
                            className="overview-task"
                            key={w.workId}
                            href={`#work?kind=${w.kind}&id=${w.workId}`}
                          >
                            {w.title} <Badge value={w.status} />
                          </a>
                        ))}
                        {!workflow.data[key].length && <Empty />}
                      </section>
                    ),
                )}
              </State>
            </>
          )}
          {readScope !== undefined && (
            <>
              <p>
                Công việc vệ sinh:{" "}
                <Badge
                  value={room.cleaningStatus || "Chưa có công việc hiện tại"}
                />
              </p>
              <p>
                Kiểm tra:{" "}
                <Badge value={room.inspectionStatus || "Chưa có kết quả"} />
              </p>
              <p>
                Mức sẵn sàng: <Badge value={room.readiness} /> ·{" "}
                {room.isBlocked ? "Bảo trì" : "Không bảo trì"}
              </p>
              <h3>Sự cố liên quan</h3>
              <State {...links}>
                {links.data?.map((w: Row) => (
                  <a
                    className="overview-task"
                    key={w.workId}
                    href={`#work?kind=INCIDENT&id=${w.workId}`}
                  >
                    {w.title} · <Badge value={w.status} />
                  </a>
                ))}
                {!links.data?.length && <Empty />}
              </State>
            </>
          )}
          {command && (
            <Dialog
              title="Xác nhận thao tác phòng"
              className="confirmation-popup"
              close={() => {
                if (!pending) setCommand("");
              }}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit(e.currentTarget);
                }}
              >
                <h3>
                  {command === "reserve"
                    ? "Xác nhận đặt phòng"
                    : command === "cancel-reservation"
                      ? "Xác nhận hủy đặt phòng"
                      : command === "check-in"
                        ? "Xác nhận nhận phòng"
                        : command === "check-out"
                          ? "Xác nhận trả phòng"
                          : command === "block"
                            ? "Xác nhận chặn phòng"
                            : command === "unblock"
                              ? "Xác nhận gỡ chặn"
                              : "Chọn phòng chuyển đến"}
                </h3>
                {command === "move" && (
                  <label>
                    Phòng sẵn sàng
                    <select name="target" required defaultValue="">
                      <option value="" disabled>
                        Chọn phòng
                      </option>
                      {query.data
                        ?.filter(
                          (r) =>
                            !r.isOccupied &&
                            !reserved(r) &&
                            r.readiness === "READY" &&
                            r.roomId !== room.roomId,
                        )
                        .map((r) => (
                          <option key={r.roomId} value={r.roomId}>
                            {r.code}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {["move", "block", "unblock"].includes(command) && (
                  <label>
                    Ghi chú / lý do
                    <textarea
                      name="reason"
                      maxLength={2000}
                      required={["move", "block", "unblock"].includes(command)}
                    />
                  </label>
                )}
                <p className="hint">
                  {command === "check-out"
                    ? "Hệ thống sẽ giao việc và báo cho nhân viên đang trực tầng. Nếu thiếu người trực, phòng sẽ chờ điều phối. Chỉ nhận khách mới sau khi kiểm tra đạt."
                    : command === "move"
                      ? reserved(room)
                        ? "Khách chưa vào ở: phòng nguồn trở về sẵn sàng, phòng đích chuyển sang đã đặt."
                        : "Khách đã sử dụng: phòng nguồn chuyển sang cần dọn, phòng đích chuyển sang có khách."
                      : command === "reserve"
                        ? "Phòng được giữ cho khách, chưa ghi nhận khách đã vào ở."
                        : command === "cancel-reservation"
                          ? "Khách chưa sử dụng phòng. Hủy đặt sẽ đưa phòng về sẵn sàng."
                          : "Thao tác sẽ được ghi vào lịch sử phòng."}
                </p>
                <ConfirmationActions
                  pending={pending}
                  cancel={() => setCommand("")}
                />
                {error && <AlertPopup>{error}</AlertPopup>}
              </form>
            </Dialog>
          )}
          {error && !command && <AlertPopup>{error}</AlertPopup>}
          {showHistory && <h3>Thông tin và lịch sử phòng</h3>}
          <State {...history}>
            {history.data?.canViewAssets && (
              <>
                <h3>Tài sản cố định</h3>
                {history.data.assets.length === 0 ? (
                  <p>Chưa có tài sản đang sử dụng trong phòng.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Tài sản</th>
                        <th>Mã</th>
                        <th>Loại</th>
                        <th>Tình trạng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.data.assets.map((a: Row) => (
                        <tr key={a.assetId}>
                          <td>{a.name}</td>
                          <td>{a.assetCode}</td>
                          <td>{a.typeName || "Chưa phân loại"}</td>
                          <td>
                            <Badge value={a.conditionCode} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {history.data.assetQuantities.map((a: Row, index: number) => (
                  <p key={index}>
                    {a.typeName || "Chưa phân loại"} · {label(a.conditionCode)}:{" "}
                    {a.quantity}
                  </p>
                ))}
              </>
            )}
            {history.data?.canViewSupplies && (
              <>
                <h3>Vật tư tái sử dụng trong phòng</h3>
                <p>
                  Số lượng theo vị trí thực tế; không phải tồn có thể cấp của
                  kho. Hàng chờ đối soát chưa được xác nhận sử dụng.
                </p>
                {history.data.reusableItems.length === 0 ? (
                  <p>Chưa có vị trí vật tư được ghi nhận.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Vật tư</th>
                        <th>Nhóm</th>
                        <th>Tình trạng</th>
                        <th>Số lượng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.data.reusableItems.map((p: Row) => (
                        <tr key={p.positionId}>
                          <td>{p.name}</td>
                          <td>{p.category || "Chưa phân loại"}</td>
                          <td>
                            <Badge value={p.status} />
                          </td>
                          <td>{p.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <p>
                  Vật tư tiêu hao được theo dõi qua chứng từ và vật tư nhân viên
                  giữ; không suy ra tồn tiêu hao trong phòng.
                </p>
              </>
            )}
            {showHistory && (
              <>
                <h3>Sự kiện phòng</h3>
                <History rows={fields(history.data?.events)} />
              </>
            )}
          </State>
        </Dialog>
      )}
    </>
  );
}
