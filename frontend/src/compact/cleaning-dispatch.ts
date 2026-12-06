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
  expectedStartAt: string | null;
  expectedEndAt: string | null;
  remainingMinutes: number;
  isSupport: boolean;
  unavailableReason?: string | null;
};
export type DispatchResult = {
  candidates: DispatchCandidate[];
  rejectionReasons: { code: string; message: string; count: number }[];
  serverNow: string;
  timeZone: string;
  overlapActive: boolean;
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
  groups: {
    key: string;
    label: string;
    firstFloorLocationId: number;
    secondFloorLocationId: number | null;
    staff: DispatchCandidate[];
    waitingRooms: WaitingRoom[];
    overloadedCount: number;
  }[];
  overlapActive: boolean;
  serverNow: string;
  timeZone: string;
  currentWorkId?: number | null;
  nextWorkId?: number | null;
  unmappedRooms: WaitingRoom[];
};
export function dispatchPath(context: {
  branchId: number;
  roomId?: number | null;
  durationMinutes: number;
  workId?: number;
  parentWorkId?: number;
  support?: boolean;
}) {
  if (!context.roomId || ![20, 25, 30].includes(context.durationMinutes))
    return null;
  const query = new URLSearchParams({
    branchId: String(context.branchId),
    roomId: String(context.roomId),
    durationMinutes: String(context.durationMinutes),
    support: String(!!context.support),
  });
  if (context.workId) query.set("workId", String(context.workId));
  if (context.parentWorkId)
    query.set("parentWorkId", String(context.parentWorkId));
  return `work/cleaning-dispatch?${query}`;
}
export function canAssist(room: WaitingRoom, overlapActive: boolean) {
  return !overlapActive && room.overCapacity && room.canRequestAssistance;
}
export const dispatchErrors: Record<string, string> = {
  CLEANING_LEGACY_OVERLOAD:
    "Nhân viên đang có nhiều việc chưa hoàn thành vượt giới hạn.",
  CLEANING_UNFINISHED_OVERDUE:
    "Công việc chưa hoàn thành đã quá hạn; chưa thể nhận thêm phòng.",
  CLEANING_ESTIMATE_UNKNOWN:
    "Công việc đang giao chưa có ước tính thời gian hợp lệ.",
  CLEANING_NEXT_SLOT_FULL:
    "Nhân viên đã có một công việc tiếp theo, kể cả việc đã nhận.",
  CLEANING_SHIFT_TIME_INSUFFICIENT:
    "Không đủ thời gian hoàn thành trước 10 phút bàn giao cuối ca.",
  CLEANING_ROOM_FLOOR_UNKNOWN:
    "Phòng chưa thuộc cặp tầng hợp lệ trong cấu trúc khách sạn.",
  CLEANING_OVERLAP_WAIT:
    "Đang trong 60 phút giao ca; chỉ điều phối trong cặp tầng.",
  CLEANING_SUPPORT_NOT_REQUIRED:
    "Phòng không thuộc phần hàng chờ vượt khả năng của cặp tầng. Hãy tải lại ứng viên.",
  CLEANING_PAIR_OVER_CAPACITY:
    "Phòng chưa thể hoàn thành trước mốc bàn giao với nhân sự hiện tại của cặp tầng.",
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
    ? new Intl.DateTimeFormat("vi-VN", {
        timeZone,
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(value))
    : "Chưa có ước tính hợp lệ";
}
