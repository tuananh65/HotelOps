import { createPortal } from "react-dom";
import "./shift-notices.css";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./auth";
import { action, api, dateKey, message } from "./api";
import { ShiftBlockers, ShiftEndConfirmation } from "./shift-end-confirmation";
import { AlertPopup } from "./alert-popup";
import { Dialog, State, useQuery } from "./ui";
import {
  acknowledgeMaterialReminder,
  activeHousekeepingShift,
  isShiftClosingSoon,
  materialReminderAcknowledged,
  materialReminderKey,
  materialRequestOpenedEvent,
  openMaterialRequest,
  type WorkdaySnapshot,
} from "./shift-reminders";

// Shift closure remains available after scheduled hours, outside the work calendar.
export default function ShiftClose() {
  const { branch, profile, can } = useAuth();
  const userId = profile.user.fields.userId;
  const canRead =
    !!branch && (can("ATTENDANCE_RECORD") || can("SHIFT_MANAGE", false));
  const canRequestMaterials = can("MR_VIEW") && can("MR_CREATE", true) && can("IR_CREATE", true) &&
    !profile.roles.some(role => role.code === "OPERATION_MANAGER" && (role.branchId === branch || role.branchId === null));
  const branchRoles = profile.roles.filter(
    (role) => role.branchId === null || role.branchId === branch,
  );
  const onlyHousekeeping =
    branchRoles.length > 0 &&
    branchRoles.every((role) => role.code === "HK_STAFF");
  const [open, setOpen] = useState(false);
  const [ended, setEnded] = useState<number>();
  const [revision, refresh] = useState(0),
    [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [, refreshMaterials] = useState(0);
  // The endpoint always returns the actor's active shift and server clock,
  // independently of the selected calendar week. Keep the path stable overnight.
  const [calendarDate] = useState(dateKey);
  const locked = useRef(false);
  const query = useQuery<WorkdaySnapshot>(
    canRead ? `workday?branchId=${branch}&date=${calendarDate}` : null,
    0,
    false,
    revision,
  );
  const active = activeHousekeepingShift(query.data);
  const shift = active?.assignmentId === ended ? undefined : active;
  const materialKey = shift
    ? materialReminderKey(userId, branch, shift.assignmentId)
    : "";
  const remindMaterials =
    canRequestMaterials &&
    !!materialKey &&
    !materialReminderAcknowledged(materialKey);
  const remindEnd = !!shift && isShiftClosingSoon(query.data);
  useEffect(() => {
    setOpen(false);
    setEnded(undefined);
    setError("");
  }, [branch, userId]);

  useEffect(() => {
    if (!canRead) return;
    const reload = () => refresh((n) => n + 1);
    const timer = setInterval(reload, 15000);
    window.addEventListener("focus", reload);
    window.addEventListener("compact:shift-required", reload);
    window.addEventListener("compact:notification-change", reload);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", reload);
      window.removeEventListener("compact:shift-required", reload);
      window.removeEventListener("compact:notification-change", reload);
    };
  }, [canRead]);
  useEffect(() => {
    const changed = () => refreshMaterials((n) => n + 1);
    window.addEventListener(materialRequestOpenedEvent, changed);
    window.addEventListener("storage", changed);
    return () => {
      window.removeEventListener(materialRequestOpenedEvent, changed);
      window.removeEventListener("storage", changed);
    };
  }, []);
  const showClose = () => {
    setError("");
    setOpen(true);
    refresh((n) => n + 1);
  };
  async function endShift() {
    if (locked.current || !shift?.canEnd) return;
    locked.current = true;
    setPending(true);
    setError("");
    try {
      await api(
        `workday/assignments/${shift.assignmentId}/end`,
        action(shift.rowVersion),
      );
      setEnded(shift.assignmentId);
      setOpen(false);
      window.dispatchEvent(new Event("compact:shift-required"));
    } catch (e) {
      setError(message(e));
    } finally {
      locked.current = false;
      setPending(false);
      refresh((n) => n + 1);
    }
  }
  const notices = (
    <div className="shift-notices">
      {remindEnd && (
        <button aria-label="Nhắc kết thúc ca" onClick={showClose}>
          Chuẩn bị kết thúc ca · Kiểm tra việc và trả vật tư
        </button>
      )}
      {remindMaterials && (
        <div className="shift-material-notice">
          <span>Vật tư đầu ca · {shift?.name}</span>
          <button aria-label="Vật tư đầu ca" onClick={openMaterialRequest}>Xem</button>
          <button aria-label="Đóng nhắc vật tư đầu ca" onClick={() => {
            acknowledgeMaterialReminder(materialKey);
            refreshMaterials(n => n + 1);
          }}>Đóng</button>
        </div>
      )}
    </div>
  );
  const outlet = document.getElementById("shift-notices");
  return (
    <>
      {(onlyHousekeeping || shift) && can("ATTENDANCE_RECORD") && (
        <button onClick={showClose}>Kết thúc ca</button>
      )}
      {(remindEnd || remindMaterials) && (outlet ? createPortal(notices, outlet) : notices)}
      {open && !shift?.canEnd && (
        <Dialog title="Kết thúc ca" className="confirmation-popup" close={() => setOpen(false)}>
          <State {...query} retry={() => refresh(n => n + 1)}>
            {shift ? <ShiftBlockers shift={shift} navigate={() => setOpen(false)} />
              : <p>Không có ca đang hoạt động cần kết thúc.</p>}
            {query.data?.pendingReconciliations?.map(item => (
              <p key={item.assignmentId}>{item.name} · Đang chờ thủ kho kiểm đếm.</p>
            ))}
          </State>
          {error && <AlertPopup tone="error">{error}</AlertPopup>}
        </Dialog>
      )}
      {open && shift?.canEnd && (
        <ShiftEndConfirmation
          shift={shift}
          pending={pending}
          cancel={() => setOpen(false)}
          confirm={endShift}
          error={error}
        />
      )}
    </>
  );
}
