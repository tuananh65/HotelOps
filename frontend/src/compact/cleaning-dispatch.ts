import { displayTime } from "./date-display";

export function cleaningStatus(kind: string, status: string) {
  return (kind === "CLEANING" || kind === "REWORK") && status === "CANCELLED"
    ? "Đã đóng"
    : status;
}

export function isCleaningRoomConflict(code: string) {
  return [
    "ROOM_NO_LONGER_NEEDS_CLEANING", "ROOM_UNAVAILABLE", "CLEANING_ALREADY_ACTIVE",
    "HOUSEKEEPING_WORK_ALREADY_ACTIVE", "STALE_ROW_VERSION", "ROOM_CYCLE_NO_LONGER_CURRENT",
    "CONCURRENCY_CONFLICT",
  ].includes(code);
}

export type FloorPair = {
  key: string;
  label: string;
  firstFloorLocationId: number;
  secondFloorLocationId: number | null;
  floors: { locationId: number; name: string; floorNumber: number | null }[];
};
export type DispatchCandidate = {
  userId: number;
  employeeCode: string;
  fullName: string;
  workdayAssignmentId: number;
  shiftId: number;
  shiftName: string;
  shiftStartAt: string;
  shiftEndAt: string;
  floorPair: FloorPair;
  isBusy: boolean;
  currentWorkId: number | null;
  nextWorkId: number | null;
  queuedCount: number;
  expectedStartAt: string | null;
  expectedEndAt: string | null;
  remainingMinutes: number;
  isSupport: boolean;
  unavailableReason?: string | null;
};
export type DispatchResult = {
  durationMinutes?: number;
  returnBufferMinutes?: number;
  candidates: DispatchCandidate[];
  excludedCandidates?: (Pick<DispatchCandidate, "userId" | "employeeCode" | "fullName"> & {
    code: string;
    message: string;
  })[];
  rejectionReasons: { code: string; message: string; count: number }[];
  serverNow: string;
  timeZone: string;
  canRequestAssistance: boolean;
};
export type WaitingRoom = {
  roomId: number;
  code: string;
  name: string;
  workId: number | null;
  parentWorkId?: number | null;
  kind: string;
  queueEnteredAt: string;
  durationMinutes: number;
  estimatedDuration: boolean;
  overCapacity: boolean;
  canRequestAssistance: boolean;
  reason: string | null;
  expectedStartAt: string | null;
  expectedEndAt: string | null;
};
export type DispatchBoard = {
  returnBufferMinutes?: number;
  groups: {
    key: string;
    label: string;
    firstFloorLocationId: number;
    secondFloorLocationId: number | null;
    staff: DispatchCandidate[];
    waitingRooms: WaitingRoom[];
    overloadedCount: number;
  }[];
  serverNow: string;
  timeZone: string;
  currentWorkId?: number | null;
  nextWorkId?: number | null;
  unmappedRooms: WaitingRoom[];
};
export function dispatchPath(context: {
  branchId: number;
  roomId?: number | null;
  workId?: number;
  parentWorkId?: number;
  support?: boolean;
}) {
  if (!context.roomId) return null;
  const query = new URLSearchParams({
    branchId: String(context.branchId),
    roomId: String(context.roomId),
    support: String(!!context.support),
  });
  if (context.workId) query.set("workId", String(context.workId));
  if (context.parentWorkId)
    query.set("parentWorkId", String(context.parentWorkId));
  return `work/cleaning-dispatch?${query}`;
}
export function canAssist(room: WaitingRoom) {
  return room.canRequestAssistance;
}
export const dispatchErrors: Record<string, string> = {
  CLEANING_LEGACY_OVERLOAD:
    "Nhân viên đang có nhiều việc chưa hoàn thành vượt giới hạn.",
  CLEANING_UNFINISHED_OVERDUE:
    "Công việc chưa hoàn thành đã quá hạn; chưa thể nhận thêm phòng.",
  CLEANING_ESTIMATE_UNKNOWN:
    "Công việc đang giao chưa có ước tính thời gian hợp lệ.",
  CLEANING_SUPPORT_DUTY_MISMATCH:
    "Nhân viên còn công việc ngoài phạm vi ca hoặc tầng hiện tại.",
  CLEANING_SHIFT_TIME_INSUFFICIENT:
    "Không đủ thời gian dọn xong trước giờ trả đồ cuối ca.",
  CLEANING_ROOM_FLOOR_UNKNOWN:
    "Phòng chưa thuộc cặp tầng hợp lệ trong cấu trúc khách sạn.",
  CLEANING_SUPPORT_ALREADY_ASSIGNED:
    "Nhân viên đã có một việc hỗ trợ chưa hoàn thành. Hãy chọn người khác.",
  CLEANING_PAIR_OVER_CAPACITY:
    "Nhân viên phụ trách tầng dự kiến dọn xong sau giờ trả đồ.",
  CLEANING_NO_ELIGIBLE_FLOOR_STAFF:
    "Chưa có nhân viên đủ quyền, đang trong ca và được phân cặp tầng phù hợp.",
  CLEANING_ASSIGNEE_UNAVAILABLE:
    "Nhân viên không còn đủ điều kiện. Hãy tải lại và chọn người khác.",
  CLEANING_ROOM_REQUIRED: "Chọn phòng trước khi tìm nhân viên.",
};
export const dispatchReason = (reason: string) =>
  dispatchErrors[reason] || reason;
export function dispatchTime(value: string | null, timeZone: string) {
  return value
    ? displayTime(value, false, timeZone)
    : "Chưa có ước tính hợp lệ";
}
