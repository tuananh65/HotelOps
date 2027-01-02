import { useState } from "react";
import { ApiError, message, type Row } from "./api";
import { AlertPopup } from "./alert-popup";
import { useAuth } from "./auth";
import { applyRoomAction, reserved } from "./reception-room-board";
import { ConfirmationActions, Dialog, Empty, State, useQuery } from "./ui";

const moveErrors: Record<string, string> = {
  ACTIVE_ROOM_WORK_BLOCKS_DEPARTURE:
    "Phòng đang có việc dọn hoặc kiểm tra chưa xong nên chưa chuyển được.",
  ROOM_NOT_READY: "Phòng vừa chọn không còn sẵn sàng. Chọn phòng khác.",
  ROOM_NOT_OCCUPIED: "Phòng không còn khách để chuyển.",
  STALE_ROW_VERSION: "Tình trạng phòng vừa thay đổi. Kiểm tra lại rồi chọn phòng.",
};

/** Lets the receptionist on duty move the guest out of a room with an open issue. */
export default function RoomIssueMove({
  roomId,
  issueTitle,
  onMoved,
}: {
  roomId: number;
  issueTitle: string;
  onMoved: (notice: string) => void;
}) {
  const { branch, can } = useAuth();
  const allowed = can("ROOM_OCCUPANCY_MOVE");
  const [revision, bump] = useState(0);
  const [open, setOpen] = useState(false);
  const [targetId, setTargetId] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const query = useQuery<Row[]>(allowed ? `rooms?branchId=${branch}` : null, revision);
  const room = query.data?.find((r) => r.roomId === roomId);
  if (!room?.isOccupied || room.canOperate !== true) return null;
  const choices = query.data!.filter(
    (r) =>
      r.roomId !== roomId &&
      r.roomTypeId === room.roomTypeId &&
      r.readiness === "READY" &&
      !r.isOccupied &&
      !reserved(r),
  );
  const target = choices.find((r) => r.roomId === targetId);

  async function submit() {
    if (!room || !target || pending) return;
    setPending(true);
    setError("");
    try {
      await applyRoomAction(room, "move", {
        reason: `Chuyển phòng do sự cố: ${issueTitle}`,
        targetRoomId: target.roomId,
        targetRowVersion: target.rowVersion,
      });
      setOpen(false);
      onMoved(`Đã chuyển khách từ phòng ${room.code} sang phòng ${target.code}.`);
    } catch (e) {
      setError((e instanceof ApiError && moveErrors[e.code]) || message(e));
    } finally {
      setPending(false);
      bump((n) => n + 1);
    }
  }

  return (
    <>
      <button
        type="button"
        className="primary"
        onClick={() => {
          setTargetId(null);
          setError("");
          setOpen(true);
          bump((n) => n + 1);
        }}
      >
        Chuyển phòng
      </button>
      {open && (
        <Dialog
          title={`Chuyển phòng ${room.code}`}
          className="stay-confirmation"
          closeDisabled={pending}
          close={() => setOpen(false)}
        >
          <State {...query} retry={() => bump((n) => n + 1)}>
            {choices.length ? (
              <fieldset className="room-move-choices" disabled={pending}>
                <legend>Phòng sẵn sàng cùng hạng</legend>
                {choices.map((r) => (
                  <label key={r.roomId}>
                    <input
                      type="radio"
                      name="move-target"
                      checked={targetId === r.roomId}
                      onChange={() => setTargetId(r.roomId)}
                    />
                    <span>
                      <strong>Phòng {r.code}</strong>
                      {r.floor && <small>{r.floor}</small>}
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : (
              <Empty>Không còn phòng cùng hạng đang sẵn sàng.</Empty>
            )}
          </State>
          {error && <AlertPopup tone="error">{error}</AlertPopup>}
          <ConfirmationActions
            confirmLabel="Chuyển phòng"
            pending={pending}
            disabled={!target}
            confirm={submit}
            cancel={() => setOpen(false)}
          />
        </Dialog>
      )}
    </>
  );
}
