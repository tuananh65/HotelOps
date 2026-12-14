import { useEffect, useRef, useState } from "react";
import { useAuth } from "./auth";
import { action, api, ApiError, dateKey, message, timestamp } from "./api";
import { AlertPopup } from "./alert-popup";
import { ConfirmPopup, Dialog, State, useQuery } from "./ui";
import {
  acknowledgeMaterialReminder,
  activeHousekeepingShift,
  consumeMaterialRequestOpening,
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
  const canRequestMaterials = can("MR_VIEW") && can("MR_CREATE");
  const branchRoles = profile.roles.filter(
    (role) => role.branchId === null || role.branchId === branch,
  );
  const onlyHousekeeping =
    branchRoles.length > 0 &&
    branchRoles.every((role) => role.code === "HK_STAFF");
  const [open, setOpen] = useState(false),
    [confirm, setConfirm] = useState(false);
  const [revision, refresh] = useState(0),
    [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [materialRevision, refreshMaterials] = useState(0);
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
  const shift = activeHousekeepingShift(query.data);
  const materialKey = shift
    ? materialReminderKey(userId, branch, shift.assignmentId)
    : "";
  const remindMaterials =
    canRequestMaterials &&
    !!materialKey &&
    !materialReminderAcknowledged(materialKey);
  const remindEnd = isShiftClosingSoon(query.data);
  useEffect(() => {
    setOpen(false);
    setConfirm(false);
    setError("");
  }, [branch, userId]);
  useEffect(() => setConfirm(false), [shift?.assignmentId]);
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
  useEffect(() => {
    if (!query.data || !consumeMaterialRequestOpening(userId, branch)) return;
    if (materialKey && canRequestMaterials) {
      acknowledgeMaterialReminder(materialKey);
      refreshMaterials((n) => n + 1);
    }
  }, [
    query.data,
    materialRevision,
    materialKey,
    userId,
    branch,
    canRequestMaterials,
  ]);
  const showClose = () => {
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
      setConfirm(false);
      window.dispatchEvent(new Event("compact:shift-required"));
    } catch (e) {
      setError(message(e));
    } finally {
      locked.current = false;
      setPending(false);
      refresh((n) => n + 1);
    }
  }
  return (
    <>
      {(onlyHousekeeping || shift) && can("ATTENDANCE_RECORD") && (
        <button onClick={showClose}>Kết thúc ca</button>
      )}
      {remindEnd && (
        <AlertPopup
          tone="error"
          persistent
          aria-label="Nhắc kết thúc ca"
          onAction={showClose}
        >
          <p>
            <strong>Đã đến lúc chuẩn bị kết thúc ca.</strong>
          </p>
          <p>
            Hoàn tất công việc và bấm thông báo này để kết thúc ca. Nhắc nhở sẽ
            còn hiển thị đến khi ca kết thúc thành công.
          </p>
        </AlertPopup>
      )}
      {remindMaterials && (
        <AlertPopup
          tone="warning"
          persistent
          aria-label="Vật tư đầu ca"
          onAction={openMaterialRequest}
        >
          <p>
            <strong>Mở yêu cầu vật tư đầu ca.</strong>
          </p>
          <p>
            Bấm thông báo này hoặc nút yêu cầu vật tư để mở biểu mẫu cho ca{" "}
            {shift?.name}.
          </p>
        </AlertPopup>
      )}
      {open && (
        <Dialog
          title="Kết thúc ca"
          className="confirmation-popup"
          close={() => {
            if (!pending) {
              setOpen(false);
              setConfirm(false);
            }
          }}
        >
          <State {...query} retry={() => refresh((n) => n + 1)}>
            {shift ? (
              <>
                <p>
                  <strong>{shift.name}</strong> · Từ{" "}
                  {timestamp(shift.startedAt)}
                </p>
                {shift.canEnd ? (
                  <button
                    className="primary"
                    disabled={pending}
                    onClick={() => setConfirm(true)}
                  >
                    Xác nhận kết thúc ca
                  </button>
                ) : (
                  <p role="status">
                    {shift.endBlockedReason
                      ? message(new ApiError(409, shift.endBlockedReason))
                      : "Hãy hoàn tất công việc đang thực hiện trước khi kết thúc ca."}
                  </p>
                )}
              </>
            ) : (
              <p>Không có ca đang hoạt động cần kết thúc.</p>
            )}
            {(query.data?.pendingReconciliations ?? []).map(
              (item: { assignmentId: number; name: string }) => (
                <p key={item.assignmentId} role="status">
                  {item.name}: còn vật tư cần đối soát với thủ kho. Kết thúc ca
                  không tự hoàn trả vật tư.
                </p>
              ),
            )}
          </State>
          {error && <AlertPopup tone="error">{error}</AlertPopup>}
        </Dialog>
      )}
      {confirm && (
        <ConfirmPopup
          title="Xác nhận kết thúc ca"
          pending={pending}
          disabled={!shift?.canEnd}
          cancel={() => setConfirm(false)}
          confirm={endShift}
        >
          <p>
            Ghi nhận giờ kết thúc thực tế; yêu cầu bổ sung chưa cấp sẽ dừng. Vật
            tư còn giữ được giữ nguyên để đối soát và hoàn trả có xác nhận của
            thủ kho.
          </p>
          {error && <AlertPopup tone="error">{error}</AlertPopup>}
        </ConfirmPopup>
      )}
    </>
  );
}
