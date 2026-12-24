import { useEffect, useRef, useState } from "react";
import { LogIn, LogOut } from "lucide-react";
import { action, api, message, type Row } from "./api";
import { Badge, ConfirmationActions, Dialog } from "./ui";
import { useAuth } from "./auth";
import { pmsIntegrated } from "./pms-mode";
import "./reception-room-board.css";

const titles = {
  reserve: "Đặt phòng",
  "cancel-reservation": "Hủy đặt phòng",
  "check-in": "Check in",
  "check-out": "Check out",
};
type StayAction = keyof typeof titles;
export type StayRequest = { command: StayAction; rooms: Row[]; bulk: boolean };

export const reserved = (room: Row) =>
  room.isReserved || room.operationalStatus === "RESERVED";

export function stayActions(room: Row, can: (permission: string) => boolean) {
  const onDuty = !pmsIntegrated && room.canOperate === true;
  const ready = onDuty && can("ROOM_CHECKIN") && room.readiness === "READY";
  return {
    reserve: ready && !room.isOccupied && !reserved(room),
    "cancel-reservation": ready && reserved(room),
    "check-in": ready && reserved(room),
    "check-out": onDuty && can("ROOM_CHECKOUT") && room.isOccupied,
  };
}

export function applyRoomAction(room: Row, command: string, extra: Row = {}) {
  return api(
    `rooms/${room.roomId}/actions/${command}`,
    action(room.rowVersion, { reason: null, ...extra }),
  );
}

export function StayDialog({
  request,
  close,
  refresh,
}: {
  request: StayRequest;
  close: () => void;
  refresh: (notice: string) => void;
}) {
  const { rooms, command, bulk } = request;
  const title = titles[command];
  const [selected, setSelected] = useState<number[]>([]);
  const targets = bulk
    ? rooms.filter((r) => selected.includes(r.roomId))
    : rooms;
  const [progress, setProgress] = useState<number | null>(null);
  const [failures, setFailures] = useState<Map<number, string>>(new Map());
  const pending = progress !== null;
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function submit() {
    if (pending || !targets.length) return;
    setProgress(0);
    const errors = new Map<number, string>();
    // Each room has its own version, operation key and transactional stay change.
    for (const [index, room] of targets.entries()) {
      if (!mounted.current) return;
      try {
        await applyRoomAction(room, command);
      } catch (error) {
        errors.set(room.roomId, message(error));
      }
      if (!mounted.current) return;
      setProgress(index + 1);
    }
    setProgress(null);
    if (errors.size) {
      setFailures(errors);
      refresh("");
    } else {
      close();
      refresh(
        `${title} thành công cho ${bulk ? targets.length + " phòng" : "phòng " + rooms[0].code}.`,
      );
    }
  }

  return (
    <Dialog
      title={bulk ? title + " hàng loạt" : `${title} · Phòng ${rooms[0].code}`}
      className="stay-confirmation"
      closeDisabled={pending}
      close={close}
    >
      {failures.size ? (
        <div role="alert">
          <strong>
            Thành công {targets.length - failures.size}/{targets.length} phòng
          </strong>
          <ul>
            {targets.map((r) => (
              <li key={r.roomId}>
                Phòng {r.code}: {failures.get(r.roomId) ?? "Thành công"}
              </li>
            ))}
          </ul>
          <button onClick={close}>Quay lại bảng phòng</button>
        </div>
      ) : (
        <>
          {bulk && (
            <fieldset disabled={pending}>
              <legend>
                Phòng đủ điều kiện theo bộ lọc trên tất cả các trang
              </legend>
              <label>
                <input
                  type="checkbox"
                  checked={targets.length === rooms.length}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked ? rooms.map((r) => r.roomId) : [],
                    )
                  }
                />
                Chọn tất cả ({rooms.length})
              </label>
              <div className="stay-choices">
                {rooms.map((room) => (
                  <label key={room.roomId}>
                    <input
                      type="checkbox"
                      checked={selected.includes(room.roomId)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, room.roomId]
                            : selected.filter((id) => id !== room.roomId),
                        )
                      }
                    />
                    Phòng {room.code}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <p aria-live="polite">
            {pending
              ? `Đã xử lý ${progress}/${targets.length} phòng…`
              : bulk
                ? `Đã chọn ${targets.length} phòng${targets.length ? " · " + targets.map((r) => r.code).join(", ") : ""}`
                : `Xác nhận ${title.toLowerCase()} cho phòng ${rooms[0].code}?`}
          </p>
          {command === "check-out" && (
            <p>
              Phòng trả sẽ chuyển sang cần dọn. Hệ thống giao việc cho nhân viên
              trực tầng hoặc chuyển sang chờ điều phối.
            </p>
          )}
          <ConfirmationActions
            pending={pending}
            disabled={!targets.length}
            confirm={submit}
            cancel={close}
          />
        </>
      )}
    </Dialog>
  );
}

export default function ReceptionRoomBoard({
  rooms,
  pageRooms,
  total,
  branchName,
  describe,
  status,
  category,
  open,
  startRequest,
}: {
  rooms: Row[];
  pageRooms: Row[];
  total: number;
  branchName?: string;
  describe: (room: Row) => string;
  status: (room: Row) => string;
  category: (room: Row) => string;
  open: (room: Row) => void;
  startRequest: (request: StayRequest) => void;
}) {
  const { can } = useAuth();
  const checkIn = rooms.filter((r) => stayActions(r, can)["check-in"]);
  const checkOut = rooms.filter((r) => stayActions(r, can)["check-out"]);
  return (
    <>
      <div className="reception-bulk">
        <span>
          {rooms.length} / {total} phòng
        </span>
        {!pmsIntegrated && can("ROOM_CHECKIN") && (
          <button
            disabled={!checkIn.length}
            onClick={() =>
              startRequest({ command: "check-in", rooms: checkIn, bulk: true })
            }
          >
            <LogIn aria-hidden="true" /> Check in hàng loạt
          </button>
        )}
        {!pmsIntegrated && can("ROOM_CHECKOUT") && (
          <button
            disabled={!checkOut.length}
            onClick={() =>
              startRequest({
                command: "check-out",
                rooms: checkOut,
                bulk: true,
              })
            }
          >
            <LogOut aria-hidden="true" /> Check out hàng loạt
          </button>
        )}
      </div>
      <div className="reception-grid">
        {pageRooms.map((room) => {
          const allowed = stayActions(room, can);
          const book = reserved(room) ? "cancel-reservation" : "reserve";
          const start = (command: StayAction) =>
            startRequest({ command, rooms: [room], bulk: false });
          return (
            <article
              className="reception-card"
              data-state={category(room)}
              key={room.roomId}
              aria-label={`Phòng ${room.code}`}
            >
              <div className="reception-card-main">
                <button className="room-tile" onClick={() => open(room)}>
                  <span className="sr-only">Phòng</span>
                  <strong>{room.code}</strong>
                  {room.turnoverNo != null && (
                    <span className="room-turnover">
                      Lượt {room.turnoverNo}
                    </span>
                  )}
                  <span className="room-description">
                    {describe(room)}
                    {branchName && <span>{branchName}</span>}
                  </span>
                  <span className="room-badges">
                    <Badge value={status(room)} />
                    {(room.isOccupied || reserved(room)) &&
                      room.readiness !== "READY" && (
                        <Badge value={room.readiness} />
                      )}
                  </span>
                </button>
                {allowed[book] && (
                  <button className="room-booking" onClick={() => start(book)}>
                    {titles[book]}
                  </button>
                )}
              </div>
              {!pmsIntegrated && (
                <div className="stay-actions">
                  <button
                    className="primary"
                    disabled={!allowed["check-in"]}
                    onClick={() => start("check-in")}
                  >
                    <LogIn aria-hidden="true" /> Check in
                  </button>
                  <button
                    disabled={!allowed["check-out"]}
                    onClick={() => start("check-out")}
                  >
                    <LogOut aria-hidden="true" /> Check out
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}
