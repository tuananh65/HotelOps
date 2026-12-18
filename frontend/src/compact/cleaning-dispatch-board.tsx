import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { Empty, State, useQuery } from "./ui";
import {
  canAssist,
  dispatchTime,
  dispatchReason,
  type DispatchBoard,
  type WaitingRoom,
} from "./cleaning-dispatch";
import "./workday.css";

export default function CleaningDispatchBoard({
  revision,
  personal = false,
  search = "",
  dispatch,
  openWork,
}: {
  revision: number;
  personal?: boolean;
  search?: string;
  dispatch?: (room: WaitingRoom, support: boolean) => void;
  openWork?: (id: number) => void;
}) {
  const { branch, can } = useAuth();
  const [tick, refresh] = useState(0);
  const query = useQuery<DispatchBoard>(
    `work/cleaning-dispatch-board?branchId=${branch}&personal=${personal}`,
    revision + tick,
  );
  useEffect(() => {
    const timer = window.setInterval(() => refresh((n) => n + 1), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const data = query.data;
  const roomMatches = (room: WaitingRoom) =>
    `${room.code} ${room.name}`
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase());
  const roomList = (rooms: WaitingRoom[]) => (
    <ul className="dispatch-room-list">
      {rooms.filter(roomMatches).map((room) => (
        <li key={`${room.roomId}-${room.workId ?? "room"}`}>
          <div>
            <strong>Phòng {room.code}</strong>
            <small>
              {room.durationMinutes} phút
              {room.estimatedDuration
                ? " · ước tính dự báo, chọn lại khi giao"
                : ""}
            </small>
            {room.expectedStartAt && (
              <small>
                Dự báo: {dispatchTime(room.expectedStartAt, data!.timeZone)} →{" "}
                {dispatchTime(room.expectedEndAt, data!.timeZone)}
              </small>
            )}
            {room.overCapacity && <small>Vượt khả năng xử lý trong ca</small>}
            {room.reason && <small>{dispatchReason(room.reason)}</small>}
          </div>
          {!personal && dispatch && (
            <div className="actions">
              <button
                type="button"
                disabled={!can("CLEANING_ASSIGN")}
                onClick={() => dispatch(room, false)}
              >
                Giao phòng
              </button>
              {canAssist(room) && (
                <button
                  type="button"
                  disabled={!can("CLEANING_ASSIGN")}
                  onClick={() => dispatch(room, true)}
                >
                  Hỗ trợ dọn phòng
                </button>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
  return (
    <section
      className="cleaning-dispatch-board"
      aria-label={
        personal ? "Phòng chờ của tầng phụ trách" : "Điều phối theo cặp tầng"
      }
    >
      <State {...query} retry={() => refresh((n) => n + 1)}>
        {personal && (
          <div className="dispatch-personal-slots">
            {[
              ["Đang thực hiện", data?.currentWorkId],
              ["Công việc tiếp theo", data?.nextWorkId],
            ].map(([title, id]) => (
              <section className="panel" key={String(title)}>
                <h3>{title}</h3>
                {id ? (
                  <button type="button" onClick={() => openWork?.(Number(id))}>
                    Mở công việc
                  </button>
                ) : (
                  <p>Chưa có công việc.</p>
                )}
              </section>
            ))}
          </div>
        )}
        <h3>
          {personal ? "Phòng chờ của tầng phụ trách" : "Hàng chờ theo cặp tầng"}
        </h3>
        <p className="hint">
          {personal
            ? "Chỉ tham khảo. Giám sát giao từng phòng; phòng chờ chưa phải công việc của bạn."
            : "Dự báo theo tải đầy đủ của từng người; không tự giao hoặc giữ phòng."}
        </p>
        {data?.overlapActive && (
          <p role="status">
            Đang trong khoảng giao ca 60 phút; xét nhân viên cả hai ca còn đủ
            thời gian hoàn thành trước mốc bàn giao.
          </p>
        )}
        {data?.groups.filter((group) => personal || group.waitingRooms.some(roomMatches)).map((group) => (
          <section className="panel dispatch-floor-group" key={group.key}>
            <h3>
              {group.label} · {group.waitingRooms.length} phòng chờ
            </h3>
            {!personal && (
              <>
                <p>
                  {group.overloadedCount
                    ? `${group.overloadedCount} phòng vượt khả năng xử lý`
                    : "Chưa có phòng vượt khả năng xử lý theo dự báo"}
                </p>
                {!group.staff.length && (
                  <p>Chưa có nhân viên phụ trách đang trong ca.</p>
                )}
                <ul className="dispatch-staff-list">
                  {group.staff.map((person) => (
                    <li key={person.workdayAssignmentId}>
                      <strong>{person.fullName}</strong> · {person.shiftName} (
                      {dispatchTime(person.shiftStartAt, data.timeZone)}–
                      {dispatchTime(person.shiftEndAt, data.timeZone)})
                      <small>
                        {person.isBusy ? "Đang bận" : "Đang rảnh"}
                        {person.nextWorkId
                          ? " · đã có việc tiếp theo"
                          : " · kiểm tra khả năng nhận thêm theo phòng và thời lượng"}
                      </small>
                      {person.unavailableReason && (
                        <small>
                          {dispatchReason(person.unavailableReason)}
                        </small>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {roomList(group.waitingRooms)}
            {!group.waitingRooms.filter(roomMatches).length && (
              <Empty>Không có phòng chờ phù hợp.</Empty>
            )}
          </section>
        ))}
        {data && !personal && data.groups.length > 0 &&
          !data.groups.some((group) => group.waitingRooms.some(roomMatches)) &&
          !data.unmappedRooms.some(roomMatches) && <Empty>Không có phòng chờ phù hợp.</Empty>}
        {!data?.groups.length && (
          <Empty>
            {personal
              ? "Chưa có cặp tầng phụ trách trong ca hiện tại."
              : "Chưa có cặp tầng để điều phối."}
          </Empty>
        )}
        {data?.unmappedRooms.some(roomMatches) && (
          <section className="panel">
            <h3>Phòng chưa xác định được cặp tầng</h3>
            <p>Cần kiểm tra cấu trúc tầng trước khi điều phối.</p>
            {roomList(data.unmappedRooms)}
          </section>
        )}
      </State>
    </section>
  );
}
