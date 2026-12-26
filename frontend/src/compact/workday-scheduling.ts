import { ApiError, dateKey, message, type Row } from "./api";

export const audienceKey = (shift: Row) =>
  `${shift.departmentId}:${shift.roleId}`;

export function shiftAudiences(shifts: Row[]) {
  const groups = new Map<string, string>();
  for (const shift of shifts)
    groups.set(audienceKey(shift), `${shift.role} · ${shift.department}`);
  return [...groups].sort((a, b) => a[1].localeCompare(b[1], "vi"));
}

export function workdayContext(branch: number) {
  const params = new URLSearchParams(location.hash.split("?")[1]);
  if (params.get("branch") !== String(branch)) return {};
  const date = params.get("date") ?? "";
  return {
    audience: params.get("audience") ?? "",
    date:
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      dateKey(new Date(`${date}T12:00:00`)) === date
        ? date
        : undefined,
    history: params.get("history") === "1",
  };
}

export function workdayParams(
  branch: number,
  date: string,
  audience: string,
  history: boolean,
) {
  const params = new URLSearchParams({
    branch: String(branch),
    date,
    audience,
  });
  if (history) params.set("history", "1");
  return params;
}

export const housekeepingStarts = [0, 480, 960];

const shiftNameKey = (name: string) =>
  name.trim().normalize().toLocaleLowerCase("vi");

export const shiftWithHours = (shift: Row) =>
  `${shift.name.trim()} (${shiftTime(shift.startMinute)}–${shiftTime(shift.endMinute)})`;

// Older templates may share a name. Keep the saved names and IDs intact.
export function scheduleLabels(shifts: Row[]) {
  const counts = new Map<string, number>();
  for (const shift of shifts) {
    const key = shiftNameKey(shift.name);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return new Map<number, string>(
    shifts.map((s) => [
      s.shiftId,
      counts.get(shiftNameKey(s.name)) === 1 ? s.name : shiftWithHours(s),
    ]),
  );
}

export function shiftConfigurationConflicts(
  shifts: Row[],
  labels?: Map<number, string>,
) {
  const active = shifts.filter((s) => s.isActive);
  const conflicts: string[] = [];
  const key = (s: Row) => shiftNameKey(labels?.get(s.shiftId) ?? s.name);
  active.forEach((a, index) => {
    for (const b of active.slice(index + 1)) {
      if (key(a) === key(b))
        conflicts.push(
          shiftWithHours(a) + " trùng tên với " + shiftWithHours(b),
        );
      if (audienceKey(a) !== audienceKey(b)) continue;
      if (
        [-1440, 0, 1440].some(
          (offset) =>
            a.startMinute < b.endMinute + offset &&
            b.startMinute + offset < a.endMinute,
        )
      )
        conflicts.push(shiftWithHours(a) + " trùng " + shiftWithHours(b));
    }
  });
  return conflicts;
}

export function protectedCycles(shifts: Row[]) {
  const groups = new Map<string, Row[]>();
  for (const shift of shifts) {
    if (!shift.isActive || shift.roleCode !== "HK_STAFF") continue;
    const key = audienceKey(shift);
    const group = groups.get(key) ?? [];
    group.push(shift);
    groups.set(key, group);
  }
  const complete = new Set<string>();
  for (const [key, group] of groups) {
    if (
      group.length === housekeepingStarts.length &&
      housekeepingStarts.every((start) =>
        group.some(
          (s) => s.startMinute === start && s.endMinute === start + 480,
        ),
      )
    )
      complete.add(key);
  }
  return complete;
}

export type CalendarMarker = {
  date: string;
  name: string;
  kind: string;
  source: string;
};
export type WorkdayCalendar = { markers: CalendarMarker[]; notice: string };
export const shiftTime = (minutes: number) => {
  const clock = minutes % 1440;
  return `${String(Math.floor(clock / 60)).padStart(2, "0")}:${String(clock % 60).padStart(2, "0")}${minutes >= 1440 ? " (ngày hôm sau)" : ""}`;
};

export function assignmentTouchesDate(
  workDate: string,
  endMinute: number,
  date: string,
) {
  if (workDate === date) return true;
  if (endMinute <= 1440) return false;
  const next = new Date(`${workDate}T12:00:00`);
  next.setDate(next.getDate() + 1);
  return dateKey(next) === date;
}

export function monthDates(date: string, today: string): string[] {
  const first = new Date(`${date.slice(0, 7)}-01T12:00:00`);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return Array.from({ length: last }, (_, i) =>
    dateKey(new Date(first.getFullYear(), first.getMonth(), i + 1, 12)),
  ).filter((day) => day >= today);
}
export function weekDates(date: string, today: string): string[] {
  const first = new Date(`${date}T12:00:00`);
  first.setDate(first.getDate() - ((first.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) =>
    dateKey(
      new Date(first.getFullYear(), first.getMonth(), first.getDate() + i, 12),
    ),
  ).filter((day) => day >= today);
}
export type HourWarning = {
  period: "DAY" | "WEEK";
  from: string;
  to: string;
  existingMinutes: number;
  addedMinutes: number;
  totalMinutes: number;
  limitMinutes: number;
};
export const hoursText = (minutes: number) =>
  `${Math.floor(minutes / 60)} giờ${minutes % 60 ? ` ${minutes % 60} phút` : ""}`;

export const housekeepingCycleRequired =
  "Cần đủ ba ca 8 giờ để phân lịch mới. Trong Cấu hình ca, chọn Nhân viên buồng phòng rồi chọn Cấu hình 3 ca.";

const errors: Record<string, string> = {
  HOUSEKEEPING_CYCLE_INVALID:
    "Cần đủ ba ca buồng phòng từ 00:00–08:00, 08:00–16:00 và 16:00–00:00 ngày hôm sau.",
  SHIFT_CONFIGURATION_CHANGED:
    "Mẫu ca buồng phòng đã thay đổi. Tải lại mẫu ca, kiểm tra danh sách thay thế rồi xác nhận lại.",
  HOUSEKEEPING_CYCLE_REQUIRED: housekeepingCycleRequired,
  HOUSEKEEPING_FLOORS_UNAVAILABLE:
    "Chi nhánh chưa có tầng hoạt động để phân công.",
  HOUSEKEEPING_FLOOR_ORDER_INVALID:
    "Cần khai báo số tầng duy nhất cho các tầng hoạt động trước khi phân ca.",
  HOUSEKEEPING_FLOOR_PAIR_INVALID:
    "Cặp tầng không còn hợp lệ. Tải lại và chọn cặp tầng trong chi nhánh.",
  HOUSEKEEPING_FLOOR_ASSIGNMENTS_REQUIRED:
    "Chọn một cặp tầng cho mỗi nhân viên để áp dụng cho các ngày đã tích.",
  HOUSEKEEPING_FLOOR_PAIR_OCCUPIED:
    "Cặp tầng đã có người phụ trách trong ca này ở ít nhất một ngày đã chọn. Hãy chọn cặp khác hoặc bỏ tích ngày trùng.",
  FLOOR_ASSIGNMENT_OUT_OF_SELECTION:
    "Phân tầng phải thuộc đúng nhân viên/ngày đang phân ca.",
  FLOOR_ASSIGNMENT_DUPLICATE:
    "Mỗi nhân viên/ngày chỉ được có một cặp tầng trong ca này.",
  FLOOR_ASSIGNMENTS_HOUSEKEEPING_ONLY:
    "Chỉ phân cặp tầng cho ca nhân viên buồng phòng hoặc bảo trì.",
  PREVIOUS_SHIFT_HOUSEKEEPING_ONLY:
    "Chỉ chọn ca liền trước khi cấu hình ca buồng phòng.",
  SHIFT_DATES_REQUIRED: "Chọn từ 1 đến 31 ngày để phân ca.",
  SHIFT_DUPLICATE_DATES: "Danh sách ngày có ngày bị lặp.",
  SHIFT_ONE_MONTH_REQUIRED: "Chọn các ngày trong cùng một tháng.",
  SHIFT_ONE_MONTH_OR_WEEK_REQUIRED:
    "Chọn các ngày trong cùng một tuần hoặc một tháng.",
  SHIFT_HOURS_CONFIRMATION_REQUIRED:
    "Lịch vượt giới hạn giờ áp dụng cho đối tượng, hoặc số giờ đã thay đổi. Hãy xem lại cảnh báo và xác nhận trước khi lưu.",
  SHIFT_ROLE_DEPARTMENT_MISMATCH:
    "Đối tượng không thuộc bộ phận đã chọn hoặc không còn nhân viên đủ điều kiện. Hãy chọn lại.",
  SHIFT_EMPLOYEES_REQUIRED: "Chọn từ 1 đến 100 nhân viên, không trùng người.",
  SHIFT_HOLIDAY_ACKNOWLEDGEMENT_REQUIRED:
    "Xác nhận đã xem các mốc lễ trong những ngày phân ca.",
  SHIFT_NAME_EXISTS: "Tên ca đã được dùng trong chi nhánh. Hãy chọn tên khác.",
  SHIFT_NAME_REQUIRED: "Nhập tên ca, tối đa 150 ký tự.",
  INVALID_SHIFT_DEFINITION:
    "Giờ kết thúc phải sau giờ bắt đầu, thời lượng tối đa 24 giờ; chọn ngày hôm sau cho ca qua đêm. Sức chứa từ 1 đến 100.",
  SHIFT_HISTORY_DEFINITION_LOCKED:
    "Ca đã có lịch sử: giữ bộ phận, đối tượng và giờ ca. Hãy tạo ca mới nếu cần thay đổi.",
  SHIFT_DEPARTMENT_INVALID: "Bộ phận phải đang hoạt động trong chi nhánh này.",
  SHIFT_ROLE_INVALID: "Đối tượng phải đang hoạt động và có quyền ghi nhận ca.",
  SHIFT_HAS_OPEN_ASSIGNMENTS:
    "Ca còn phân công chưa kết thúc. Hãy xử lý các phân công trước khi ngừng ca hoặc thay thế bộ 3 ca; lịch hiện tại chưa được thay đổi.",
  SHIFT_CAPACITY_BELOW_ASSIGNED:
    "Sức chứa mới thấp hơn số người đã phân trong một ngày.",
  SHIFT_DEFINITION_EXISTS: "Đã có ca cùng bộ phận, đối tượng và khung giờ.",
  SHIFT_EMPLOYEE_NOT_ELIGIBLE:
    "Có người không còn đủ điều kiện hoặc trùng lịch tất cả ngày đã chọn. Hãy kiểm tra lại danh sách.",
  SHIFT_CONFLICTS_CHANGED:
    "Lịch đã thay đổi. Hãy kiểm tra lại các ngày trùng trước khi xác nhận phân ca.",
};
export const workdayMessage = (error: unknown) =>
  error instanceof ApiError && errors[error.code]
    ? errors[error.code]
    : message(error);
