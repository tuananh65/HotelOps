export const materialRequestCreateRoute =
  "#requests?tab=materials&kind=MATERIAL_REQUEST&create=1";
export const materialRequestOpenedEvent = "compact:material-request-opened";
export const openMaterialRequestEvent = "compact:open-material-request";

export type ActiveShift = {
  assignmentId: number;
  shiftId: number;
  branchId: number;
  name: string;
  workDate: string;
  status: string;
  startedAt: string;
  rowVersion: string;
  canEnd: boolean;
  endBlockedReason?: string | null;
};
export type WorkdaySnapshot = {
  today: string;
  currentMinute: number;
  active?: ActiveShift | null;
  shifts: {
    shiftId: number;
    roleCode: string;
    startMinute: number;
    endMinute: number;
  }[];
  pendingReconciliations?: { assignmentId: number; name: string }[];
};

export function activeHousekeepingShift(snapshot?: WorkdaySnapshot) {
  const active = snapshot?.active;
  return active?.status === "WORKING" &&
    snapshot?.shifts.some(
      (shift) =>
        shift.shiftId === active.shiftId && shift.roleCode === "HK_STAFF",
    )
    ? active
    : undefined;
}

// Compare branch-local calendar minutes supplied by the server. UTC here is
// only a date ordinal, so the browser's timezone cannot move the reminder.
export function isShiftClosingSoon(snapshot?: WorkdaySnapshot) {
  const active = activeHousekeepingShift(snapshot);
  const shift = snapshot?.shifts.find(
    (item) => item.shiftId === active?.shiftId,
  );
  if (!snapshot || !active || !shift) return false;
  const endMinute =
    shift.endMinute <= shift.startMinute
      ? shift.endMinute + 1440
      : shift.endMinute;
  const current =
    Date.parse(`${snapshot.today}T00:00:00Z`) / 60000 + snapshot.currentMinute;
  const end = Date.parse(`${active.workDate}T00:00:00Z`) / 60000 + endMinute;
  return (
    Number.isFinite(current) && Number.isFinite(end) && current >= end - 15
  );
}

const acknowledged = new Set<string>();
const pendingOpenings = new Set<string>();
const scopeKey = (userId: number, branchId: number) => `${userId}:${branchId}`;
export const materialReminderKey = (
  userId: number,
  branchId: number,
  assignmentId: number,
) => `compact:initial-materials:${scopeKey(userId, branchId)}:${assignmentId}`;

export function materialReminderAcknowledged(key: string) {
  if (acknowledged.has(key)) return true;
  try {
    return localStorage.getItem(key) === "opened";
  } catch {
    return false;
  }
}

export function acknowledgeMaterialReminder(key: string) {
  acknowledged.add(key);
  try {
    localStorage.setItem(key, "opened");
  } catch {
    // Restricted storage still remembers the opening for this app session.
  }
}

export function openMaterialRequest() {
  location.hash = materialRequestCreateRoute;
  // The same route may already be open with its create dialog closed.
  window.dispatchEvent(new Event(openMaterialRequestEvent));
}

export function materialRequestFormOpened(userId: number, branchId: number) {
  pendingOpenings.add(scopeKey(userId, branchId));
  window.dispatchEvent(new Event(materialRequestOpenedEvent));
}

// Consume only after a workday snapshot arrives. Opening a form while the
// global shift read is pending must acknowledge that shift too.
export function consumeMaterialRequestOpening(
  userId: number,
  branchId: number,
) {
  const key = scopeKey(userId, branchId);
  const opened = pendingOpenings.has(key);
  pendingOpenings.delete(key);
  return opened;
}
