import { ApiError, message, timestamp } from "./api";
import { AlertPopup } from "./alert-popup";
import "./material-returns.css";
import type { ActiveShift } from "./shift-reminders";
import { ConfirmPopup, label } from "./ui";

export function ShiftBlockers({ shift, navigate }: { shift: ActiveShift; navigate?: () => void }) {
  return (
    <div role="status">
      <p>{shift.endBlockedReason ? message(new ApiError(409, shift.endBlockedReason))
        : "Hãy hoàn tất công việc đang thực hiện trước khi kết thúc ca."}</p>
      {!!shift.blockingWork?.length && <p>Việc còn dở ({shift.blockingWork.length}). Mở việc để đề nghị bàn giao nếu đủ điều kiện. Với việc đã bắt đầu, báo giám sát để được hỗ trợ.</p>}
      {shift.blockingWork?.map((work) => (
        <p key={work.workId}>
          <a onClick={navigate} href={`#${["CLEANING", "REWORK"].includes(work.kind) ? "cleaning" : "work"}?kind=${work.kind}&id=${work.workId}`}>
            {work.room && `Phòng ${work.room} · `}{work.title}
          </a>
          {" · "}{work.waitingHandover ? "Đang chờ bàn giao" : label(work.status)}
        </p>
      ))}
    </div>
  );
}

export function ShiftEndConfirmation({ shift, pending, cancel, confirm, navigate, error }: {
  shift: ActiveShift;
  pending: boolean;
  cancel: () => void;
  confirm: () => void;
  navigate?: () => void;
  error: string;
}) {
  return (
    <ConfirmPopup title="Xác nhận kết thúc ca" pending={pending} disabled={!shift.canEnd} cancel={cancel} confirm={confirm}>
      <p><strong>{shift.name}</strong>{timestamp(shift.startedAt) && ` · Bắt đầu ${timestamp(shift.startedAt)}`}</p>
      {shift.canEnd ? (
        <>
          <p>Kết thúc khi xác nhận · Hiện tại {timestamp(new Date().toISOString())}</p>
          <p>Việc còn dở · {shift.blockingWork?.length ?? 0}</p>
          {!!shift.heldItems?.length && (
            <table className="shift-held-items">
              <thead>
                <tr><th>Vật tư đang giữ ({shift.heldItems.length})</th><th>Số lượng</th></tr>
              </thead>
              <tbody>{shift.heldItems.map((item, index) => (
                <tr key={index}>
                  <td>{item.name}{item.status === "DIRTY" ? " (bẩn)" : item.status === "DAMAGED" ? " (hỏng)" : ""}</td>
                  <td>{item.quantity}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </>
      ) : <ShiftBlockers shift={shift} navigate={navigate || cancel} />}
      {error && <AlertPopup tone="error">{error}</AlertPopup>}
    </ConfirmPopup>
  );
}
